import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getClientsForUser, getAll, deleteClientById, deleteDocById, COL } from '../lib/firestore'
import { logAudit } from '../lib/auditLog'
import { useAuth } from '../context/AuthContext'
import { fmtMoney } from '../config'
import { Badge, Button, Card, inputCls, Spinner, STATUS_TONES, STATUSES } from '../components/ui'

export default function History() {
  const auth = useAuth()
  const { user, isAdmin } = auth
  const nav = useNavigate()
  const [clients, setClients] = useState([])
  const [quotations, setQuotations] = useState([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const [deletingQuoteId, setDeletingQuoteId] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    (async () => {
      try {
        const [cs, qs] = await Promise.all([getClientsForUser(user.uid, isAdmin), getAll(COL.quotations)])
        setClients(cs)
        setQuotations(isAdmin ? qs : qs.filter((x) => x.salesId === user.uid))
      } finally { setLoading(false) }
    })()
  }, [user.uid, isAdmin])

  const latestQuote = (cid) => quotations.filter((x) => x.clientId === cid).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0]

  const deleteClient = async (client) => {
    const confirmed = window.confirm(`Delete ${client.businessName} and its quotations? This cannot be undone.`)
    if (!confirmed) return
    setDeletingId(client.id)
    setError('')
    try {
      await deleteClientById(client.id, user.uid, isAdmin)
      await logAudit(auth, {
        action: 'deleted',
        entity: 'Client',
        entityId: client.id,
        summary: `Deleted client “${client.businessName}” and linked quotations`,
        details: `${client.ownerName || 'Owner'} · ${client.phone || ''}${client.city ? ` · ${client.city}` : ''}`,
      })
      setClients((current) => current.filter((item) => item.id !== client.id))
      setQuotations((current) => current.filter((quote) => quote.clientId !== client.id))
    } catch (e) {
      setError(`Could not delete ${client.businessName}: ${e.message}`)
    } finally {
      setDeletingId(null)
    }
  }

  const deleteQuote = async (quote) => {
    if (!window.confirm('Delete this quotation? This cannot be undone.')) return
    setDeletingQuoteId(quote.id)
    setError('')
    try {
      await deleteDocById(COL.quotations, quote.id)
      await logAudit(auth, {
        action: 'deleted',
        entity: 'Quotation',
        entityId: quote.id,
        summary: `Deleted quotation for “${quote.packageName || 'client'}”`,
        details: quote.clientId ? `Client record: ${quote.clientId}` : '',
      })
      setQuotations((current) => current.filter((item) => item.id !== quote.id))
    } catch (e) {
      setError(`Could not delete the quotation: ${e.message}`)
    } finally {
      setDeletingQuoteId(null)
    }
  }

  const filtered = useMemo(() => clients.filter((c) => {
    const hay = `${c.businessName} ${c.ownerName} ${c.phone} ${c.city}`.toLowerCase()
    if (q && !hay.includes(q.toLowerCase())) return false
    if (status && c.status !== status && !(status === 'New' && !c.status)) return false
    return true
  }), [clients, q, status])

  if (loading) return <Spinner />

  return (
    <div className="pb-4">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Clients & Quotations</h1>
        <Button onClick={() => nav('/clients/new')}>+ New</Button>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <input className={inputCls} placeholder="Search name / phone / city…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['New', ...STATUSES].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {filtered.length === 0 && <Card><p className="py-6 text-center text-sm text-gray-500">No clients yet. Tap "+ New" to log a visit.</p></Card>}

      <div className="space-y-2">
        {filtered.map((c) => {
          const qt = latestQuote(c.id)
          const tone = STATUS_TONES[c.status] || 'gray'
          return (
            <Card key={c.id} className="cursor-pointer" >
              <div onClick={() => nav(`/clients/${c.id}/packages`)} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold text-gray-900">{c.businessName}</span>
                    <Badge tone={tone}>{c.status || 'New'}</Badge>
                  </div>
                  <div className="mt-0.5 truncate text-sm text-gray-500">{c.ownerName} · {c.city || '—'} · {c.category || ''}</div>
                  {qt && <div className="mt-0.5 text-xs text-gray-500">Quote: {fmtMoney(qt.totals?.total)} · {new Date(qt.createdAt).toLocaleDateString('en-IN')}</div>}
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-2">
                  {qt && (
                    <>
                      <button onClick={(e) => { e.stopPropagation(); nav(`/quotations/${qt.id}`) }}
                        className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
                        View quote
                      </button>
                      <button type="button" disabled={deletingQuoteId === qt.id}
                        onClick={(e) => { e.stopPropagation(); deleteQuote(qt) }}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50">
                        {deletingQuoteId === qt.id ? 'Deleting…' : 'Delete quote'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={deletingId === c.id}
                    onClick={(e) => { e.stopPropagation(); deleteClient(c) }}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deletingId === c.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
