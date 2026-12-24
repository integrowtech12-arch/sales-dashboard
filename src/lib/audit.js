// Audit scoring engine: produces 0-10 scores per channel plus plain-language gaps.
// Input: the `social`, `google`, `website` sub-objects collected in the New Client form.

const clamp = (n) => Math.max(0, Math.min(10, Math.round(n * 10) / 10))

export function scoreSocial(social = {}) {
  const gaps = []
  let score = 0

  const hasSocial = Boolean(social.instagram || social.facebook)
  if (!hasSocial) {
    gaps.push('No Instagram or Facebook page linked')
  } else {
    score += 3
    const followers = Number(social.followers) || 0
    if (followers >= 10000) score += 2
    else if (followers >= 1000) score += 1.5
    else if (followers > 0) score += 1
    else gaps.push('Follower count not recorded')

    const freq = social.postingFrequency || 'none'
    if (freq === 'daily') score += 2.5
    else if (freq === '3-4/week') score += 2
    else if (freq === 'weekly') score += 1
    else if (freq === 'occasionally') score += 0.5
    else gaps.push('Posting is irregular or not happening')

    if (social.adsRunning === 'yes' || social.adsRunning === true) score += 2.5
    else gaps.push('No paid ads running')
  }

  return { score: clamp(score), gaps }
}

export function scoreGoogle(g = {}) {
  const gaps = []
  let score = 0

  if (g.gbpClaimed === 'yes' || g.gbpClaimed === true) {
    score += 4
    const rating = Number(g.rating) || 0
    if (rating >= 4.5) score += 2
    else if (rating >= 4) score += 1.5
    else if (rating > 0) { score += 1; gaps.push(`Google rating is low (${rating})`) }
    else gaps.push('No Google rating yet')

    const reviews = Number(g.reviewCount) || 0
    if (reviews >= 50) score += 2
    else if (reviews >= 10) score += 1.5
    else if (reviews > 0) score += 1
    else gaps.push('Very few Google reviews')

    const photos = Number(g.photoCount) || 0
    if (photos >= 10) score += 1
    else if (photos > 0) score += 0.5
    else gaps.push('No photos on Google Business Profile')

    if (g.posts === 'yes' || g.posts === true) score += 1
    else gaps.push('No Google posts being published')
  } else {
    gaps.push('Google Business Profile not claimed')
    // Give partial credit for rating/reviews only if they exist anyway
    const rating = Number(g.rating) || 0
    const reviews = Number(g.reviewCount) || 0
    if (rating > 0) score += 1
    if (reviews > 0) score += 1
  }

  return { score: clamp(score), gaps }
}

export function scoreWebsite(w = {}) {
  const gaps = []
  let score = 0
  if (w.hasWebsite === 'yes' || w.hasWebsite === true) {
    score += 5
    if (w.link) score += 5
    else gaps.push('Website link missing')
  } else {
    gaps.push('No website')
  }
  return { score: clamp(score), gaps }
}

export function runAudit(client) {
  const social = scoreSocial(client.social)
  const google = scoreGoogle(client.google)
  const website = scoreWebsite(client.website)
  const overall = Math.round(((social.score + google.score + website.score) / 30) * 100)
  return {
    social: social.score,
    google: google.score,
    website: website.score,
    overall,
    gaps: [...social.gaps, ...google.gaps, ...website.gaps],
    channelGaps: { social: social.gaps, google: google.gaps, website: website.gaps },
  }
}
