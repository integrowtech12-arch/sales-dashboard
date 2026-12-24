import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getOne, COL } from '../lib/firestore'
import { useData } from '../context/DataContext'
import { useAuth } from '../context/AuthContext'
import { recommendPackages } from '../lib/recommend'
import { fmtMoney, BRAND } from '../config'
import { Badge, Button, Card, ScoreRing, Spinner } from '../components/ui'

export default function Packages() {
  const { id } = useParams()
  const nav = useNavigate()
  const { user, isAdmin } = useAuth()
  const { packages, rules, loading: dataLoading } = useData()
  const [client, setClient] = useState(null)
  const [audit, setAudit] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    (async () => {
      try {
        const [c, a] = await Promise.all([getOne(COL.clients, id), getOne(COL.audits, id)])
        if (!c) { setError('Client not found'); return }
        if (!isAdmin && c.salesId !== user.uid) { setError('You do not have access to this client.'); return }
        setClient(c); setAudit(a)
      } catch (e) { setError(e.message) } finally { setLoading(false) }
    })()
  }, [id, user.uid, isAdmin])

  if (loading || dataLoading) return <Spinner />
  if (error) return <p className="py-10 text-center text-red-600">{error}</p>

  const recs = recommendPackages(packages, rules, client, audit)
  const recommended = recs.find((p) => p.recommended)
  const accents = {
    'pkg-silver': '#6b7280',
    'pkg-golden': '#d49a13',
    'pkg-monsoon': '#0b57c5',
    'pkg-platinum': '#3158c7',
  }

  return (
    <div className="pb-4">
      <button onClick={() => nav(-1)} className="mb-4 text-sm font-semibold text-indigo-600">← Back to client</button>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Package pricing</p>
          <h1 className="font-heading text-2xl font-bold text-gray-900">{client.businessName}</h1>
          <p className="mt-1 text-sm text-gray-500">{client.ownerName} · {client.city || 'Location not set'} · Goal: {client.goal || '—'}</p>
        </div>
        {recommended && <Badge tone="indigo">Best match: {recommended.name}</Badge>}
      </div>

      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-heading text-base font-bold text-gray-900">Digital audit snapshot</h2>
            <p className="mt-1 text-xs text-gray-500">Quick view of this client’s online presence</p>
          </div>
          <div className="flex gap-5 sm:gap-8">
            <ScoreRing label="Social" score={audit?.social ?? 0} />
            <ScoreRing label="Google" score={audit?.google ?? 0} />
            <ScoreRing label="Website" score={audit?.website ?? 0} />
          </div>
        </div>
        {(audit?.gaps || []).length > 0 && (
          <div className="mt-4 rounded-xl bg-gray-50 p-3">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gray-500">Opportunities</p>
            {(audit?.gaps || []).map((gap, index) => <p key={index} className="text-sm text-gray-700">• {gap}</p>)}
          </div>
        )}
      </Card>

      <div className="mb-4">
        <h2 className="font-heading text-xl font-bold text-gray-900">Choose a growth package</h2>
        <p className="mt-1 text-sm text-gray-500">Clear pricing and services, built around your client’s goals.</p>
      </div>
      {recs.length === 0 ? (
        <Card><p className="text-sm text-gray-500">No packages configured yet. Ask an admin to add packages.</p></Card>
      ) : (
        <div className="grid items-stretch gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {recs.map((pkg) => (
            <article key={pkg.id} className={`pricing-card rounded-2xl p-5 ${pkg.recommended ? 'ring-2 ring-indigo-500 ring-offset-2' : ''}`}
              style={{ '--package-accent': accents[pkg.id] || '#4f46e5' }}>
              <div className="mb-4 flex min-h-7 items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.15em] text-gray-500">IntegrowTech</span>
                {pkg.recommended && <Badge tone="indigo">Recommended</Badge>}
              </div>
              <h3 className="font-heading text-2xl font-bold text-gray-900">{pkg.name}</h3>
              <p className="mt-1 min-h-10 text-sm leading-relaxed text-gray-500">{pkg.description}</p>
              <div className="my-5 border-y border-gray-100 py-4">
                {pkg.originalPrice && <p className="mb-1 text-sm text-gray-400 line-through">{fmtMoney(pkg.originalPrice, BRAND.currency)}</p>}
                <p className="pricing-amount text-3xl font-bold text-gray-900">{fmtMoney(pkg.price, BRAND.currency)}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-gray-500">{pkg.billing || 'package price'}</p>
              </div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">
                {pkg.services?.length || 0} included services
              </p>
              <ul className="mb-5 flex-1 space-y-2.5">
                {(pkg.services || []).map((item) => (
                  <li key={item.serviceId || item.name} className="flex items-start gap-2 text-sm text-gray-700">
                    <span className="mt-0.5 font-bold text-indigo-600" aria-hidden="true">✓</span>
                    <span>{item.name}{item.qty > 1 ? <span className="font-mono text-xs text-gray-500"> × {item.qty}</span> : ''}</span>
                  </li>
                ))}
              </ul>
              {pkg.matchedRules?.length > 0 && <p className="mb-3 text-xs text-emerald-700">Matched: {pkg.matchedRules.join(', ')}</p>}
              <Button onClick={() => nav(`/clients/${id}/customize/${pkg.id}`)} className="mt-auto w-full">
                Select package <span aria-hidden="true">→</span>
              </Button>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
