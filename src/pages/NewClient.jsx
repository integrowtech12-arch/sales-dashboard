import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { saveDoc, COL } from '../lib/firestore'
import { logAudit } from '../lib/auditLog'
import { runAudit } from '../lib/audit'
import { BRAND } from '../config'
import { Button, Card, Field, inputCls, GOALS, CATEGORIES } from '../components/ui'

const yesNo = [
  { v: 'yes', l: 'Yes' },
  { v: 'no', l: 'No' },
]

function YesNo({ value, onChange }) {
  return (
    <div className="flex gap-2">
      {yesNo.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${value === o.v ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-300 bg-white text-gray-600'}`}>
          {o.l}
        </button>
      ))}
    </div>
  )
}

function Section({ title, children }) {
  return (
    <Card className="mb-4">
      <h2 className="mb-3 text-base font-bold text-gray-900">{title}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </Card>
  )
}

const empty = {
  businessName: '', ownerName: '', phone: '', email: '', city: '', category: '',
  goal: '', budgetMin: '', budgetMax: '',
  social: { instagram: '', facebook: '', followers: '', postingFrequency: 'weekly', adsRunning: 'no' },
  google: { gbpClaimed: 'no', rating: '', reviewCount: '', photoCount: '', posts: 'no' },
  website: { hasWebsite: 'no', link: '' },
}

export default function NewClient() {
  const auth = useAuth()
  const { user, profile } = auth
  const nav = useNavigate()
  const [f, setF] = useState(empty)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k, v) => setF((s) => ({ ...s, [k]: v }))
  const setN = (sec, k, v) => setF((s) => ({ ...s, [sec]: { ...s[sec], [k]: v } }))

  const submit = async (e) => {
    e.preventDefault()
    if (!f.businessName || !f.ownerName || !f.phone) { setError('Business name, owner name and phone are required.'); return }
    setBusy(true); setError('')
    try {
      const client = {
        ...f,
        budget: { min: Number(f.budgetMin) || 0, max: Number(f.budgetMax) || 0 },
        salesId: user.uid,
        salesName: profile?.name || user.email,
        status: 'New',
      }
      const ref = await saveDoc(COL.clients, null, client)
      const clientId = ref.id
      const audit = runAudit(client)
      await saveDoc(COL.audits, clientId, { clientId, ...audit })
      await logAudit(auth, {
        action: 'created',
        entity: 'Client',
        entityId: clientId,
        summary: `Added client “${f.businessName}”`,
        details: `${f.ownerName || 'Owner'} · ${f.phone || ''}${f.city ? ` · ${f.city}` : ''}`,
      })
      nav(`/clients/${clientId}/packages`)
    } catch (err) {
      setError(err.message)
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="pb-4">
      <h1 className="mb-1 text-xl font-bold text-gray-900">New Client Visit</h1>
      <p className="mb-4 text-sm text-gray-500">Fill this in during the client meeting. Takes ~2 minutes on mobile.</p>

      <Section title="Business Details">
        <Field label="Business name *"><input className={inputCls} required value={f.businessName} onChange={(e) => set('businessName', e.target.value)} /></Field>
        <Field label="Owner name *"><input className={inputCls} required value={f.ownerName} onChange={(e) => set('ownerName', e.target.value)} /></Field>
        <Field label="Phone *"><input className={inputCls} required type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="Email"><input className={inputCls} type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="City / Area"><input className={inputCls} value={f.city} onChange={(e) => set('city', e.target.value)} /></Field>
        <Field label="Business category">
          <select className={inputCls} value={f.category} onChange={(e) => set('category', e.target.value)}>
            <option value="">Select…</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Main goal">
          <select className={inputCls} value={f.goal} onChange={(e) => set('goal', e.target.value)}>
            <option value="">Select…</option>
            {GOALS.map((g) => <option key={g} value={g}>{g[0].toUpperCase() + g.slice(1)}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Budget min (${BRAND.currency})`}><input className={inputCls} type="number" min="0" value={f.budgetMin} onChange={(e) => set('budgetMin', e.target.value)} /></Field>
          <Field label={`Budget max (${BRAND.currency})`}><input className={inputCls} type="number" min="0" value={f.budgetMax} onChange={(e) => set('budgetMax', e.target.value)} /></Field>
        </div>
      </Section>

      <Section title="Social Media">
        <Field label="Instagram link"><input className={inputCls} placeholder="instagram.com/…" value={f.social.instagram} onChange={(e) => setN('social', 'instagram', e.target.value)} /></Field>
        <Field label="Facebook link"><input className={inputCls} placeholder="facebook.com/…" value={f.social.facebook} onChange={(e) => setN('social', 'facebook', e.target.value)} /></Field>
        <Field label="Total followers"><input className={inputCls} type="number" min="0" value={f.social.followers} onChange={(e) => setN('social', 'followers', e.target.value)} /></Field>
        <Field label="Posting frequency">
          <select className={inputCls} value={f.social.postingFrequency} onChange={(e) => setN('social', 'postingFrequency', e.target.value)}>
            <option value="daily">Daily</option>
            <option value="3-4/week">3–4 times a week</option>
            <option value="weekly">Weekly</option>
            <option value="occasionally">Occasionally</option>
            <option value="none">Not posting</option>
          </select>
        </Field>
        <Field label="Ads running?">
          <YesNo value={f.social.adsRunning} onChange={(v) => setN('social', 'adsRunning', v)} />
        </Field>
      </Section>

      <Section title="Google Business Profile">
        <Field label="GBP claimed?">
          <YesNo value={f.google.gbpClaimed} onChange={(v) => setN('google', 'gbpClaimed', v)} />
        </Field>
        <Field label="Google rating (0–5)"><input className={inputCls} type="number" step="0.1" min="0" max="5" value={f.google.rating} onChange={(e) => setN('google', 'rating', e.target.value)} /></Field>
        <Field label="Review count"><input className={inputCls} type="number" min="0" value={f.google.reviewCount} onChange={(e) => setN('google', 'reviewCount', e.target.value)} /></Field>
        <Field label="Photo count"><input className={inputCls} type="number" min="0" value={f.google.photoCount} onChange={(e) => setN('google', 'photoCount', e.target.value)} /></Field>
        <Field label="Posts published?">
          <YesNo value={f.google.posts} onChange={(v) => setN('google', 'posts', v)} />
        </Field>
      </Section>

      <Section title="Website">
        <Field label="Has a website?">
          <YesNo value={f.website.hasWebsite} onChange={(v) => setN('website', 'hasWebsite', v)} />
        </Field>
        {f.website.hasWebsite === 'yes' && (
          <Field label="Website link"><input className={inputCls} placeholder="https://…" value={f.website.link} onChange={(e) => setN('website', 'link', e.target.value)} /></Field>
        )}
      </Section>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <Button type="submit" className="w-full py-3 text-base" disabled={busy}>
        {busy ? 'Saving…' : 'Save & Get Recommendations →'}
      </Button>
    </form>
  )
}
