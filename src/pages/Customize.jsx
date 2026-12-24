import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getOne, getAll, saveDoc, COL } from '../lib/firestore'
import { logAudit } from '../lib/auditLog'
import { useData } from '../context/DataContext'
import { useAuth } from '../context/AuthContext'
import { calculateQuote } from '../lib/pricing'
import { BRAND, fmtMoney } from '../config'
import { Button, Card, Field, inputCls, Spinner } from '../components/ui'

let itemKey = 0
const key = () => `i${++itemKey}_${Date.now()}`

export default function Customize() {
  const { id, packageId } = useParams()
  const nav = useNavigate()
  const { services } = useData()
  const auth = useAuth()
  const { user, profile, isAdmin } = auth
  const [client, setClient] = useState(null)
  const [pkg, setPkg] = useState(null)
  const [items, setItems] = useState([])
  const [adSpend, setAdSpend] = useState(0)
  const [adminPct, setAdminPct] = useState(0)
  const [discountPct, setDiscountPct] = useState(0)
  const [gstPct, setGstPct] = useState(0)
  const [customizeEnabled, setCustomizeEnabled] = useState(false)
  const [quoteDetails, setQuoteDetails] = useState({
    title: '',
    subtitle: '',
    scopeEntities: 1,
    servicePeriod: '',
    preparedByName: '',
    executiveSummary: '',
    serviceScope: '',
    paymentTerms: '50% advance and 50% after 45 days.',
    validityDays: 15,
  })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    (async () => {
      try {
        const [c, all] = await Promise.all([getOne(COL.clients, id), getAll('packages')])
        if (!c) { setError('Client not found'); return }
        if (!isAdmin && c.salesId !== user.uid) { setError('You do not have access to this client.'); return }
        const p = all.find((x) => x.id === packageId)
        setClient(c); setPkg(p)
        if (p) {
          let pendingSelection = null
          try { pendingSelection = JSON.parse(localStorage.getItem('sales-app-quote-selection') || 'null') } catch { pendingSelection = null }
          const serviceNames = (p.services || []).map((s) => `${s.name}${s.qty > 1 ? ` × ${s.qty}` : ''}`)
          const category = c?.category || 'business'
          const servicePeriod = p.billing === 'per month' ? '1 month' : p.billing === 'all services for 1 year' ? '1 year' : 'As agreed'
          setQuoteDetails({
            title: `${p.name} Package`,
            subtitle: `Digital growth services for ${category}`,
            scopeEntities: 1,
            servicePeriod,
            preparedByName: profile?.name || 'Sales Executive',
            executiveSummary: `Thank you for giving us the opportunity to present this quotation. We have created a focused ${p.name} package for ${c?.businessName || 'your'} ${category} business. This package combines ${serviceNames.join(', ')} for a period of ${servicePeriod}.`,
            serviceScope: serviceNames.join('\n'),
            paymentTerms: '50% advance and 50% after 45 days.',
            validityDays: 15,
          })
          const packageItems = (p.services || []).map((s) => ({
            key: key(), serviceId: s.serviceId, name: s.name, qty: s.qty || 1,
            unitPrice: s.unitPrice ?? 0, unit: s.unit || 'job', kind: s.kind || 'service',
            hasAdSpend: s.hasAdSpend, adSpendPct: s.adSpendPct || 0,
          }))
          if (pendingSelection?.items?.length) {
            setCustomizeEnabled(true)
            setAdminPct(pendingSelection.serviceTotal ? (pendingSelection.admin / pendingSelection.serviceTotal * 100) : 0)
            setGstPct(pendingSelection.gst ? (pendingSelection.gst / (pendingSelection.serviceTotal + pendingSelection.admin) * 100) : 0)
            setItems([...packageItems, ...pendingSelection.items.map((item) => ({ key: key(), name: item.name, qty: 1, unitPrice: item.price, kind: 'service' }))])
            localStorage.removeItem('sales-app-quote-selection')
          } else setItems(packageItems)
        }
      } catch (e) { setError(e.message) } finally { setLoading(false) }
    })()
  }, [id, packageId, profile?.name, isAdmin, user.uid])

  const totals = useMemo(() => {
    if (!customizeEnabled) {
      const packagePrice = Number(pkg?.price) || 0
      return {
        serviceTotal: packagePrice,
        adSpend: 0,
        adminCost: 0,
        subtotal: packagePrice,
        discount: 0,
        discountPct: 0,
        total: packagePrice,
      }
    }
    const quote = calculateQuote({ items, discountPct, adSpend, adminPct, gstPct })
    return quote
  }, [customizeEnabled, pkg, items, discountPct, adSpend, adminPct, gstPct])

  const update = (k, patch) => setItems((xs) => xs.map((x) => (x.key === k ? { ...x, ...patch } : x)))
  const remove = (k) => setItems((xs) => xs.filter((x) => x.key !== k))
  const addService = (serviceId) => {
    const s = services.find((x) => x.id === serviceId)
    if (!s) return
    setItems((xs) => [...xs, { key: key(), serviceId: s.id, name: s.name, qty: 1, unitPrice: s.unitPrice, unit: s.unit, kind: 'service', hasAdSpend: s.hasAdSpend, adSpendPct: s.adSpendPct || 0 }])
  }
  const addCustom = () => setItems((xs) => [...xs, { key: key(), name: '', qty: 1, unitPrice: 0, unit: '', kind: 'custom' }])

  const save = async () => {
    setBusy(true); setError('')
    try {
      const q = {
        clientId: id,
        packageId,
        packageName: pkg?.name,
        pricingMode: customizeEnabled ? 'custom' : 'package',
        packagePrice: Number(pkg?.price) || 0,
        quoteDetails,
        salesId: user.uid,
        salesName: profile?.name || user.email,
        items: items.filter((i) => i.name),
        adSpend: customizeEnabled ? Number(adSpend) || 0 : 0,
        adminPct: customizeEnabled ? Number(adminPct) || 0 : 0,
        discountPct: customizeEnabled ? Number(discountPct) || 0 : 0,
        gstPct: customizeEnabled ? Number(gstPct) || 0 : 0,
        totals,
        status: 'Draft',
        createdAt: new Date().toISOString(),
      }
      const ref = await saveDoc(COL.quotations, null, q)
      await saveDoc(COL.clients, id, { status: 'Quotation sent' })
      await logAudit(auth, {
        action: 'created',
        entity: 'Quotation',
        entityId: ref.id,
        summary: `Created quotation for “${client?.businessName || 'client'}” · ${pkg?.name || 'package'}`,
        details: `${fmtMoney(totals.total)} · ${customizeEnabled ? 'Custom pricing' : 'Package price'}`,
      })
      await logAudit(auth, {
        action: 'updated',
        entity: 'Client',
        entityId: id,
        summary: `Client “${client?.businessName || 'client'}” status changed to Quotation sent`,
      })
      nav(`/quotations/${ref.id}`)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  if (loading) return <Spinner />
  if (!client) return (
    <div className="py-10 text-center">
      <p className="mb-3 text-red-600">{error || 'Client not found.'}</p>
      <button onClick={() => nav(-1)} className="text-sm font-medium text-indigo-600">← Back</button>
    </div>
  )

  const availableServices = services.filter((s) => !items.some((i) => i.serviceId === s.id))

  return (
    <div className="pb-4">
      <button onClick={() => nav(-1)} className="mb-2 text-sm font-medium text-indigo-600">← Back</button>
      <h1 className="text-xl font-bold text-gray-900">Customize — {pkg?.name}</h1>
      <p className="mb-4 text-sm text-gray-500">{client?.businessName}</p>

      <Card className="mb-4 border-indigo-100 bg-indigo-50/50">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-indigo-600" checked={customizeEnabled} onChange={(e) => setCustomizeEnabled(e.target.checked)} />
          <span>
            <span className="block text-sm font-bold text-gray-900">Customize this package (optional)</span>
            <span className="mt-1 block text-xs leading-relaxed text-gray-600">
              Leave this off to use the listed package price of {fmtMoney(pkg?.price)}. Turn it on to edit services, add costs, or apply a discount.
            </span>
          </span>
        </label>
      </Card>

      {customizeEnabled && <Card className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">Services</h2>
          <select className={`${inputCls} w-auto text-xs`} value="" onChange={(e) => e.target.value && addService(e.target.value)}>
            <option value="">+ Add service…</option>
            {availableServices.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          {items.length === 0 && <p className="text-sm text-gray-400">No services yet — add from the package or catalogue.</p>}
          {items.map((it) => (
            <div key={it.key} className="rounded-lg border border-gray-200 p-2.5">
              {it.kind === 'custom' ? (
                <input className={`${inputCls} mb-2`} placeholder="Custom line item" value={it.name} onChange={(e) => update(it.key, { name: e.target.value })} />
              ) : (
                <div className="mb-1 text-sm font-medium text-gray-800">{it.name}</div>
              )}
              <div className="grid grid-cols-3 gap-2">
                <Field label="Qty">
                  <input type="number" min="0" className={inputCls} value={it.qty} onChange={(e) => update(it.key, { qty: Number(e.target.value) })} />
                </Field>
                <Field label={`Rate (${BRAND.currency})`}>
                  <input type="number" min="0" className={inputCls} value={it.unitPrice} onChange={(e) => update(it.key, { unitPrice: Number(e.target.value) })} />
                </Field>
                <div className="flex items-end">
                  <span className="text-sm font-semibold text-gray-900">{fmtMoney(it.qty * it.unitPrice)}</span>
                </div>
              </div>
              <button type="button" onClick={() => remove(it.key)} className="mt-1 text-xs font-medium text-red-600">Remove</button>
            </div>
          ))}
        </div>
        <button type="button" onClick={addCustom} className="mt-2 text-sm font-medium text-indigo-600">+ Add custom line</button>
      </Card>}

      {customizeEnabled && <Card className="mb-4">
        <h2 className="mb-3 text-sm font-bold text-gray-900">Costs & Discount</h2>
        <div className="grid grid-cols-3 gap-2">
          <Field label={`Ad spend/mo (${BRAND.currency})`}>
            <input type="number" min="0" className={inputCls} value={adSpend} onChange={(e) => setAdSpend(e.target.value)} />
          </Field>
          <Field label="Admin cost %">
            <input type="number" min="0" max="100" className={inputCls} value={adminPct} onChange={(e) => setAdminPct(e.target.value)} />
          </Field>
          <Field label="GST %">
            <input type="number" min="0" max="100" className={inputCls} value={gstPct} onChange={(e) => setGstPct(e.target.value)} />
          </Field>
          <Field label="Discount %">
            <input type="number" min="0" max="100" className={inputCls} value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} />
          </Field>
        </div>
      </Card>}

      <Card className="mb-4">
        <h2 className="mb-3 text-sm font-bold text-gray-900">Quotation details</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quotation title">
            <input className={inputCls} value={quoteDetails.title} onChange={(e) => setQuoteDetails({ ...quoteDetails, title: e.target.value })} />
          </Field>
          <Field label="Subtitle">
            <input className={inputCls} value={quoteDetails.subtitle} onChange={(e) => setQuoteDetails({ ...quoteDetails, subtitle: e.target.value })} />
          </Field>
          <Field label="Business entities">
            <input type="number" min="1" className={inputCls} value={quoteDetails.scopeEntities} onChange={(e) => setQuoteDetails({ ...quoteDetails, scopeEntities: e.target.value })} />
          </Field>
          <Field label="Service period">
            <input className={inputCls} placeholder="e.g. 1 month" value={quoteDetails.servicePeriod} onChange={(e) => setQuoteDetails({ ...quoteDetails, servicePeriod: e.target.value })} />
          </Field>
          <Field label="Prepared by (sales executive)">
            <input className={inputCls} value={quoteDetails.preparedByName} onChange={(e) => setQuoteDetails({ ...quoteDetails, preparedByName: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Executive summary">
              <textarea className={`${inputCls} min-h-24`} value={quoteDetails.executiveSummary} onChange={(e) => setQuoteDetails({ ...quoteDetails, executiveSummary: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Scope of services (one item per line)">
              <textarea className={`${inputCls} min-h-32`} value={quoteDetails.serviceScope} onChange={(e) => setQuoteDetails({ ...quoteDetails, serviceScope: e.target.value })} />
            </Field>
          </div>
          <Field label="Payment terms">
            <input className={inputCls} value={quoteDetails.paymentTerms} onChange={(e) => setQuoteDetails({ ...quoteDetails, paymentTerms: e.target.value })} />
          </Field>
          <Field label="Quotation validity (days)">
            <input type="number" min="1" className={inputCls} value={quoteDetails.validityDays} onChange={(e) => setQuoteDetails({ ...quoteDetails, validityDays: e.target.value })} />
          </Field>
        </div>
      </Card>

      {/* Live totals */}
      <Card className="mb-4 bg-indigo-50">
        <div className="space-y-1 text-sm">
          <div className="flex justify-between text-gray-600"><span>{customizeEnabled ? 'Services' : `${pkg?.name} package`}</span><span>{fmtMoney(totals.serviceTotal)}</span></div>
          {totals.adSpend > 0 && <div className="flex justify-between text-gray-600"><span>Ad spend</span><span>{fmtMoney(totals.adSpend)}</span></div>}
          {totals.adminCost > 0 && <div className="flex justify-between text-gray-600"><span>Admin cost</span><span>{fmtMoney(totals.adminCost)}</span></div>}
          {totals.gst > 0 && <div className="flex justify-between text-gray-600"><span>GST {gstPct}%</span><span>{fmtMoney(totals.gst)}</span></div>}
          <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{fmtMoney(totals.subtotal)}</span></div>
          {totals.discount > 0 && <div className="flex justify-between text-gray-600"><span>Discount {totals.discountPct}%</span><span>-{fmtMoney(totals.discount)}</span></div>}
          <div className="flex justify-between border-t border-indigo-200 pt-2 text-lg font-bold text-indigo-800">
            <span>Total</span><span>{fmtMoney(totals.total)}</span>
          </div>
        </div>
      </Card>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <Button className="w-full py-3 text-base" disabled={busy || items.filter((i) => i.name).length === 0} onClick={save}>
        {busy ? 'Saving…' : 'Generate Quotation →'}
      </Button>
    </div>
  )
}
