import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getOne, updateDocById, deleteDocById, COL } from '../lib/firestore'
import { logAudit } from '../lib/auditLog'
import { useAuth } from '../context/AuthContext'
import { calculateQuote } from '../lib/pricing'
import { generateQuotationPdf } from '../lib/pdf'
import quotationLogo from '../assets/integrowtech-logo.png'
import { BRAND, fmtMoney } from '../config'
import { Badge, Button, Card, Field, inputCls, Spinner, STATUSES } from '../components/ui'

const defaultQuoteDetails = (quote, client) => {
  const serviceNames = (quote.items || []).map((item) => `${item.name}${item.qty > 1 ? ` × ${item.qty}` : ''}`)
  return {
    title: quote.quoteDetails?.title || `${quote.packageName || 'Service'} Package`,
    subtitle: quote.quoteDetails?.subtitle || '',
    scopeEntities: quote.quoteDetails?.scopeEntities ?? 1,
    servicePeriod: quote.quoteDetails?.servicePeriod || 'As agreed',
    preparedByName: quote.quoteDetails?.preparedByName || quote.salesName || 'Sales Executive',
    executiveSummary: quote.quoteDetails?.executiveSummary || `Thank you for giving us the opportunity to present this quotation. We have prepared the ${quote.packageName || 'service'} proposal for ${client?.businessName || 'your business'}.`,
    serviceScope: quote.quoteDetails?.serviceScope || serviceNames.join('\n'),
    paymentTerms: quote.quoteDetails?.paymentTerms || '50% advance and 50% after 45 days.',
    validityDays: Number(quote.quoteDetails?.validityDays) || 15,
  }
}

const formatDate = (date) => new Date(date).toLocaleDateString('en-IN')

const getQuoteDates = (createdAt, validityDays) => {
  const issued = new Date(createdAt)
  const expiry = new Date(issued)
  expiry.setDate(expiry.getDate() + (Number(validityDays) || 15))
  return {
    issueDate: issued.toLocaleDateString('en-IN'),
    validUntil: expiry.toLocaleDateString('en-IN'),
  }
}

export default function Quotation() {
  const { id } = useParams()
  const nav = useNavigate()
  const auth = useAuth()
  const { user, isAdmin } = auth
  const [q, setQ] = useState(null)
  const [client, setClient] = useState(null)
  const [quoteDetails, setQuoteDetails] = useState(null)
  const [quoteDates, setQuoteDates] = useState({ issueDate: '', validUntil: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    (async () => {
      try {
        const quote = await getOne(COL.quotations, id)
        if (!quote) { setError('Quotation not found'); return }
        if (!isAdmin && quote.salesId !== user.uid) { setError('You do not have access to this quotation.'); return }
        const c = await getOne(COL.clients, quote.clientId)
        const details = defaultQuoteDetails(quote, c)
        const savedQuote = { ...quote, createdAt: quote.createdAt || new Date().toISOString() }
        setQ(savedQuote)
        setClient(c)
        setQuoteDetails(details)
        setQuoteDates(getQuoteDates(savedQuote.createdAt, details.validityDays))
      } catch (e) { setError(e.message) } finally { setLoading(false) }
    })()
  }, [id, user.uid, isAdmin])

  if (loading) return <Spinner />
  if (error) return <p className="py-10 text-center text-red-600">{error}</p>

  const totals = q.pricingMode === 'package'
    ? calculateQuote({ items: [{ kind: 'custom', qty: 1, unitPrice: q.packagePrice }] })
    : calculateQuote({
      items: q.items || [],
      adSpend: q.adSpend,
      adminPct: q.adminPct,
      discountPct: q.discountPct,
    })
  const quoteNo = q.quoteNo || `QT-${String(q.id).slice(0, 6).toUpperCase()}`
  const quoteDate = q.createdAt

  const edit = (field, value) => {
    setQuoteDetails((details) => ({ ...details, [field]: value }))
    if (field === 'validityDays') setQuoteDates(getQuoteDates(quoteDate, value))
    setSaved(false)
  }

  const saveChanges = async () => {
    setSaving(true)
    setError('')
    try {
      await updateDocById(COL.quotations, q.id, { quoteDetails })
      await logAudit(auth, {
        action: 'updated',
        entity: 'Quotation',
        entityId: q.id,
        summary: `Updated quotation details for “${client?.businessName || q.packageName || 'client'}”`,
        details: quoteDetails.title || '',
      })
      setSaved(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const setStatus = async (status) => {
    try {
      await updateDocById(COL.quotations, q.id, { status })
      setQ((current) => ({ ...current, status }))
      if (status !== 'Draft') await updateDocById(COL.clients, q.clientId, { status })
      await logAudit(auth, {
        action: 'updated',
        entity: 'Quotation',
        entityId: q.id,
        summary: `Changed quotation status to ${status} for “${client?.businessName || 'client'}”`,
        details: status !== 'Draft' ? `Client status also set to ${status}` : 'Quotation marked as draft',
      })
    } catch (e) {
      setError(e.message)
    }
  }

  const deleteQuotation = async () => {
    if (!window.confirm('Delete this quotation? This cannot be undone.')) return
    setDeleting(true)
    setError('')
    try {
      await deleteDocById(COL.quotations, q.id)
      await logAudit(auth, {
        action: 'deleted',
        entity: 'Quotation',
        entityId: q.id,
        summary: `Deleted quotation for “${client?.businessName || q.packageName || 'client'}”`,
      })
      nav('/history', { replace: true })
    } catch (e) {
      setError(`Could not delete the quotation: ${e.message}`)
    } finally {
      setDeleting(false)
    }
  }

  const download = () => {
    generateQuotationPdf({
      client,
      items: q.items || [],
      totals,
      pricingMode: q.pricingMode,
      packageName: q.packageName,
      packagePrice: q.packagePrice,
      quoteDetails,
      quoteNo,
      date: formatDate(quoteDate),
      salesName: q.salesName,
      currency: BRAND.currency,
      validUntil: quoteDates.validUntil,
    })
  }

  const waText = encodeURIComponent(`Quotation for ${client?.businessName}\nTotal: ${fmtMoney(totals.total)}\nValid until: ${quoteDates.validUntil}`)

  return (
    <div className="pb-4">
      <button onClick={() => nav(-1)} className="mb-2 text-sm font-medium text-indigo-600">← Back</button>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-bold text-gray-900">Quotation</h1>
          <p className="text-sm text-gray-500">{client?.businessName} · {q.packageName}</p>
        </div>
        <Badge tone={q.status === 'Won' ? 'green' : q.status === 'Lost' ? 'red' : q.status === 'Draft' ? 'gray' : 'indigo'}>{q.status}</Badge>
      </div>

      <Card className="mb-4">
        <h2 className="mb-3 font-heading text-base font-bold text-gray-900">Quotation details — edit before downloading</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quotation title">
            <input className={inputCls} value={quoteDetails.title} onChange={(e) => edit('title', e.target.value)} />
          </Field>
          <Field label="Subtitle">
            <input className={inputCls} value={quoteDetails.subtitle} onChange={(e) => edit('subtitle', e.target.value)} />
          </Field>
          <Field label="Business entities">
            <input type="number" min="1" className={inputCls} value={quoteDetails.scopeEntities} onChange={(e) => edit('scopeEntities', e.target.value)} />
          </Field>
          <Field label="Service period">
            <input className={inputCls} value={quoteDetails.servicePeriod} onChange={(e) => edit('servicePeriod', e.target.value)} />
          </Field>
          <Field label="Prepared by (sales executive)">
            <input className={inputCls} value={quoteDetails.preparedByName} onChange={(e) => edit('preparedByName', e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Executive summary">
              <textarea className={`${inputCls} min-h-24`} value={quoteDetails.executiveSummary} onChange={(e) => edit('executiveSummary', e.target.value)} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Scope of services (one item per line)">
              <textarea className={`${inputCls} min-h-32`} value={quoteDetails.serviceScope} onChange={(e) => edit('serviceScope', e.target.value)} />
            </Field>
          </div>
          <Field label="Payment terms">
            <input className={inputCls} value={quoteDetails.paymentTerms} onChange={(e) => edit('paymentTerms', e.target.value)} />
          </Field>
          <Field label="Quotation validity (days)">
            <input type="number" min="1" className={inputCls} value={quoteDetails.validityDays} onChange={(e) => edit('validityDays', e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card className="mb-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <div className="text-xs text-gray-500">Quotation #{quoteNo}</div>
          </div>
          <div className="text-right text-xs text-gray-500">
            <img src={quotationLogo} alt="IntegrowTech" className="mb-1 ml-auto w-36" />
            <div>Date: {quoteDates.issueDate}</div>
            <div>Valid until: {quoteDates.validUntil}</div>
          </div>
        </div>
        <h2 className="font-heading text-lg font-bold text-gray-900">QUOTATION</h2>
        <p className="mb-4 text-sm italic text-gray-500">{quoteDetails.title}{quoteDetails.subtitle ? ` — ${quoteDetails.subtitle}` : ''}</p>
        <div className="mb-4 grid gap-3 rounded-lg bg-gray-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-bold uppercase text-indigo-700">Prepared for</p>
            <p className="font-semibold text-gray-900">{client?.businessName}</p>
            <p className="text-gray-600">Scope: {quoteDetails.scopeEntities || 1} Business Entity</p>
            <p className="text-gray-600">{client?.ownerName}{client?.phone ? ` · ${client.phone}` : ''}</p>
          </div>
          <div>
            <p className="mb-1 text-xs font-bold uppercase text-indigo-700">Prepared by</p>
            <p className="font-semibold text-gray-900">IntegrowTech (Hemdip)</p>
            <p className="text-gray-600">{quoteDetails.preparedByName || 'Sales Team'}</p>
            <p className="text-gray-600">Date: {quoteDates.issueDate}</p>
          </div>
        </div>

        <h3 className="mb-2 border-b border-indigo-200 pb-1 font-heading font-bold text-indigo-900">1. Executive Summary</h3>
        <p className="mb-4 whitespace-pre-line text-sm leading-relaxed text-gray-700">{quoteDetails.executiveSummary}</p>

        <h3 className="mb-2 border-b border-indigo-200 pb-1 font-heading font-bold text-indigo-900">2. Scope of Services Included</h3>
        <ul className="mb-5 list-disc space-y-1 pl-5 text-sm text-gray-700">
          {quoteDetails.serviceScope.split('\n').filter(Boolean).map((service, index) => <li key={index}>{service}</li>)}
        </ul>

        <h3 className="mb-2 border-b border-indigo-200 pb-1 font-heading font-bold text-indigo-900">3. Commercial Summary & Pricing</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-indigo-900 text-left text-white">
                <th className="px-3 py-2">Sr. No.</th><th className="px-3 py-2">Service Package & Scope</th><th className="px-3 py-2 text-right">Cost</th>
              </tr>
            </thead>
            <tbody>
              {q.pricingMode === 'package' ? (
                <tr className="border-b border-gray-100">
                  <td className="px-3 py-2">1</td>
                  <td className="px-3 py-2">
                    <div className="font-semibold">{q.packageName}</div>
                    <ul className="mt-1 list-disc pl-5 text-xs text-gray-500">
                      {quoteDetails.serviceScope.split('\n').filter(Boolean).map((service, index) => <li key={index}>{service}</li>)}
                    </ul>
                  </td>
                  <td className="px-3 py-2 text-right">{fmtMoney(q.packagePrice)}</td>
                </tr>
              ) : (q.items || []).map((item, index) => (
                <tr key={index} className="border-b border-gray-100">
                  <td className="px-3 py-2">{index + 1}</td>
                  <td className="px-3 py-2">{item.name} {Number(item.qty) > 1 && <span className="text-gray-500">× {item.qty}</span>}</td>
                  <td className="px-3 py-2 text-right">{fmtMoney(Number(item.qty || 0) * Number(item.unitPrice || 0))}</td>
                </tr>
              ))}
              {totals.adSpend > 0 && <tr className="border-b border-gray-100"><td /><td className="px-3 py-2">Ad spend</td><td className="px-3 py-2 text-right">{fmtMoney(totals.adSpend)}</td></tr>}
              {totals.adminCost > 0 && <tr className="border-b border-gray-100"><td /><td className="px-3 py-2">Admin cost ({q.adminPct || 0}%)</td><td className="px-3 py-2 text-right">{fmtMoney(totals.adminCost)}</td></tr>}
              <tr className="border-t border-gray-200 font-semibold"><td /><td className="px-3 py-2">Subtotal</td><td className="px-3 py-2 text-right">{fmtMoney(totals.subtotal)}</td></tr>
              {totals.discount > 0 && <tr className="border-b border-gray-100"><td /><td className="px-3 py-2">Discount ({totals.discountPct}%)</td><td className="px-3 py-2 text-right">−{fmtMoney(totals.discount)}</td></tr>}
              <tr className="bg-indigo-50 font-bold text-indigo-900"><td className="px-3 py-3" colSpan="2">TOTAL · {quoteDetails.servicePeriod}</td><td className="px-3 py-3 text-right">{fmtMoney(totals.total)}</td></tr>
            </tbody>
          </table>
        </div>

        <h3 className="mb-2 mt-5 border-b border-indigo-200 pb-1 font-heading font-bold text-indigo-900">4. Terms & Payment Options</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
          <li>Scope: Applies to {quoteDetails.scopeEntities || 1} Business Entity.</li>
          <li>Applicable Taxes: GST extra as applicable.</li>
          <li>Validity: This quotation is valid for {quoteDetails.validityDays || 15} days from the date of issue.</li>
          <li>Payment Terms: {quoteDetails.paymentTerms}</li>
        </ul>
        <div className="mt-8 grid gap-8 text-sm sm:grid-cols-2">
          <div>
            <p className="font-semibold text-indigo-900">Accepted & Approved By (Client):</p>
            <div className="mt-10 border-b border-gray-400" />
            <p className="mt-2 text-gray-600">Authorized Signature</p>
            <p className="mt-1 text-gray-600">Date:</p>
          </div>
          <div>
            <p className="font-semibold text-indigo-900">Prepared & Submitted By:</p>
            <div className="mt-10 border-b border-gray-400" />
            <p className="mt-2 font-semibold text-gray-800">{quoteDetails.preparedByName || 'IntegrowTech Sales Team'}</p>
            <p className="mt-1 text-gray-600">Date: {quoteDates.issueDate}</p>
          </div>
        </div>
      </Card>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {saved && <p className="mb-3 text-sm text-emerald-700">Quotation details saved.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Button variant="secondary" onClick={saveChanges} disabled={saving}>{saving ? 'Saving…' : 'Save quotation'}</Button>
        <Button onClick={download}>⬇ Download PDF</Button>
        <a className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          href={`https://wa.me/${String(client?.phone || '').replace(/\D/g, '')}?text=${waText}`} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <Button variant="danger" onClick={deleteQuotation} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete quotation'}</Button>
      </div>

      <Card className="mt-4">
        <div className="mb-2 text-sm font-semibold text-gray-700">Update status</div>
        <div className="grid grid-cols-4 gap-2">
          {STATUSES.map((status) => (
            <button key={status} onClick={() => setStatus(status)}
              className={`rounded-lg border px-2 py-2 text-xs font-semibold ${q.status === status ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-300 text-gray-600'}`}>
              {status}
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}
