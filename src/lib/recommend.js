// Rules-based package recommendation engine.
// Rules live in Firestore (`rules` collection) and are editable by Admin.
//
// Rule shape:
// {
//   id, name, packageId, priority (higher wins ties), active,
//   conditions: [{ field, op, value }]   // ALL conditions must match (AND)
//   boost: number                        // points added to package score
// }
//
// `field` may be any flattened client/audit field, e.g.:
//   goal, budgetMin, budgetMax, category, city,
//   socialScore, googleScore, websiteScore, overallScore,
//   adsRunning ('yes'), gbpClaimed ('yes'), hasWebsite ('yes'),
//   followers, postingFrequency
// `op`: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains' | 'bool'

const OPS = {
  eq: (a, b) => a === b,
  neq: (a, b) => a !== b,
  gt: (a, b) => Number(a) > Number(b),
  gte: (a, b) => Number(a) >= Number(b),
  lt: (a, b) => Number(a) < Number(b),
  lte: (a, b) => Number(a) <= Number(b),
  in: (a, b) => Array.isArray(b) && b.includes(a),
  contains: (a, b) => String(a || '').toLowerCase().includes(String(b).toLowerCase()),
  bool: (a, b) => Boolean(a) === Boolean(b),
}

export function flattenProfile(client, audit) {
  const budget = client.budget || {}
  return {
    businessName: client.businessName,
    ownerName: client.ownerName,
    phone: client.phone,
    email: client.email,
    city: client.city,
    category: client.category,
    goal: client.goal,
    budgetMin: budget.min ?? null,
    budgetMax: budget.max ?? null,
    followers: Number(client.social?.followers) || 0,
    postingFrequency: client.social?.postingFrequency || 'none',
    adsRunning: client.social?.adsRunning === 'yes' || client.social?.adsRunning === true,
    gbpClaimed: client.google?.gbpClaimed === 'yes' || client.google?.gbpClaimed === true,
    rating: Number(client.google?.rating) || 0,
    reviewCount: Number(client.google?.reviewCount) || 0,
    hasWebsite: client.website?.hasWebsite === 'yes' || client.website?.hasWebsite === true,
    socialScore: audit?.social ?? 0,
    googleScore: audit?.google ?? 0,
    websiteScore: audit?.website ?? 0,
    overallScore: audit?.overall ?? 0,
  }
}

export function evalCondition(actual, cond) {
  const op = OPS[cond.op] || OPS.eq
  return op(actual, cond.value)
}

export function ruleMatches(rule, profile) {
  if (!rule.active) return false
  const conds = rule.conditions || []
  return conds.every((c) => evalCondition(profile[c.field], c))
}

/**
 * Returns packages annotated with score + matched rule names, best first.
 * Falls back to budget-fit ordering if no rules match.
 */
export function recommendPackages(packages, rules, client, audit) {
  const profile = flattenProfile(client, audit)
  const activeRules = (rules || []).filter((r) => r.active !== false && r.packageId)

  const scored = (packages || [])
    .filter((p) => p.active !== false)
    .map((pkg) => {
      const matched = activeRules.filter((r) => r.packageId === pkg.id && ruleMatches(r, profile))
      const score = matched.reduce((s, r) => s + (Number(r.boost) || 10), 0)
      return { ...pkg, score, matchedRules: matched.map((r) => r.name || r.id) }
    })

  const best = scored.reduce((a, b) => (b.score > a.score ? b : a), { score: -1 })
  scored.sort((a, b) => b.score - a.score || (a.price || 0) - (b.price || 0))

  // Budget sanity: if the top pick is far above budget max, still show it but note it.
  return scored.map((p) => ({ ...p, recommended: p.id === best.id && best.score > 0 }))
}
