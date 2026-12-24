import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useData } from '../context/DataContext'
import { useAuth } from '../context/AuthContext'
import { getAll, saveDoc, updateDocById, deleteDocById, COL } from '../lib/firestore'
import { logAudit } from '../lib/auditLog'
import { initializeApp } from 'firebase/app'
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth'
import { isDemoMode } from '../firebase'
import { BRAND, fmtMoney } from '../config'
import { Badge, Button, Card, Field, inputCls, Spinner } from '../components/ui'
import { Icon } from '../components/icons'

const OPS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'contains', 'bool']
const PROFILE_FIELDS = ['goal', 'category', 'city', 'budgetMin', 'budgetMax', 'socialScore', 'googleScore', 'websiteScore', 'overallScore', 'adsRunning', 'gbpClaimed', 'hasWebsite', 'followers', 'postingFrequency']

function Tabs({ tabs, active, setActive }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto rounded-lg bg-gray-100 p-1">
      {tabs.map((t) => (
        <button key={t} onClick={() => setActive(t)}
          className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold ${active === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
          {t}
        </button>
      ))}
    </div>
  )
}

/* ---------------- Services ---------------- */
function ServicesTab({ services, refresh }) {
  const auth = useAuth()
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', category: '', unit: 'job', unitPrice: 0, hasAdSpend: false })

  const start = (s) => { setEditing(s?.id || 'new'); setForm(s ? { name: s.name, category: s.category || '', unit: s.unit || 'job', unitPrice: s.unitPrice || 0, hasAdSpend: !!s.hasAdSpend } : { name: '', category: '', unit: 'job', unitPrice: 0, hasAdSpend: false }) }

  const save = async () => {
    if (!form.name) return
    let entityId = editing
    if (editing === 'new') {
      const ref = await saveDoc(COL.services, null, form)
      entityId = ref?.id || ''
    } else {
      await updateDocById(COL.services, editing, form)
    }
    await logAudit(auth, {
      action: editing === 'new' ? 'created' : 'updated',
      entity: 'Service',
      entityId,
      summary: `${editing === 'new' ? 'Added' : 'Updated'} service “${form.name}”`,
      details: `${fmtMoney(form.unitPrice)} · unit ${form.unit || 'job'}`,
    })
    setEditing(null); refresh()
  }

  const remove = async (service) => {
    if (!confirm(`Delete service “${service.name}”?`)) return
    await deleteDocById(COL.services, service.id)
    await logAudit(auth, {
      action: 'deleted',
      entity: 'Service',
      entityId: service.id,
      summary: `Deleted service “${service.name}”`,
    })
    refresh()
  }

  return (
    <div>
      <div className="mb-3 flex justify-end"><Button onClick={() => start(null)}>+ Add service</Button></div>
      {editing !== null && (
        <Card className="mb-3 border-indigo-300">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Name"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Category"><input className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="social / ads / google…" /></Field>
            <Field label="Unit"><input className={inputCls} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="month / video / job…" /></Field>
            <Field label={`Price (${BRAND.currency})`}><input type="number" min="0" className={inputCls} value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} /></Field>
            <label className="col-span-2 flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.hasAdSpend} onChange={(e) => setForm({ ...form, hasAdSpend: e.target.checked })} /> Includes ad spend handling
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <Button onClick={save}>Save</Button>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </Card>
      )}
      <div className="space-y-2">
        {services.map((s) => (
          <Card key={s.id} className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-900">{s.name}</div>
              <div className="text-xs text-gray-500">{s.unit || 'job'} · {fmtMoney(s.unitPrice)}</div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => start(s)}>Edit</Button>
              <Button variant="danger" onClick={() => remove(s)}>Del</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Packages ---------------- */
function PackagesTab({ packages, services, refresh }) {
  const auth = useAuth()
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', description: '', price: 0, active: true, services: [] })

  const start = (p) => setEditing(p ? p.id : 'new') || setForm(p ? { name: p.name, description: p.description || '', price: p.price || 0, active: p.active !== false, services: p.services || [] } : { name: '', description: '', price: 0, active: true, services: [] })

  const save = async () => {
    if (!form.name) return
    let entityId = editing
    if (editing === 'new') {
      const ref = await saveDoc(COL.packages, null, form)
      entityId = ref?.id || ''
    } else {
      await updateDocById(COL.packages, editing, form)
    }
    await logAudit(auth, {
      action: editing === 'new' ? 'created' : 'updated',
      entity: 'Package',
      entityId,
      summary: `${editing === 'new' ? 'Added' : 'Updated'} package “${form.name}”`,
      details: `${fmtMoney(form.price)} · ${(form.services || []).length} service(s)`,
    })
    setEditing(null); refresh()
  }

  const remove = async (pkg) => {
    if (!confirm(`Delete package “${pkg.name}”?`)) return
    await deleteDocById(COL.packages, pkg.id)
    await logAudit(auth, {
      action: 'deleted',
      entity: 'Package',
      entityId: pkg.id,
      summary: `Deleted package “${pkg.name}”`,
    })
    refresh()
  }

  const toggleService = (s) => {
    const exists = form.services.some((x) => x.serviceId === s.id)
    setForm({
      ...form,
      services: exists
        ? form.services.filter((x) => x.serviceId !== s.id)
        : [...form.services, { serviceId: s.id, name: s.name, qty: 1, unitPrice: s.unitPrice, unit: s.unit }],
    })
  }

  return (
    <div>
      <div className="mb-3 flex justify-end"><Button onClick={() => start(null)}>+ Add package</Button></div>
      {editing !== null && (
        <Card className="mb-3 border-indigo-300">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Field label="Package name"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label={`Price (${BRAND.currency})`}><input type="number" min="0" className={inputCls} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></Field>
            <div className="sm:col-span-2"><Field label="Description"><input className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field></div>
          </div>
          <div className="mt-3">
            <div className="mb-1 text-sm font-semibold text-gray-700">Included services</div>
            <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
              {services.map((s) => {
                const inc = form.services.find((x) => x.serviceId === s.id)
                return (
                  <label key={s.id} className="flex items-center gap-2 rounded border border-gray-200 px-2 py-1.5 text-sm">
                    <input type="checkbox" checked={!!inc} onChange={() => toggleService(s)} />
                    <span className="flex-1">{s.name}</span>
                    {inc && <input type="number" min="1" className="w-14 rounded border border-gray-300 px-1 py-0.5 text-xs" value={inc.qty}
                      onChange={(e) => setForm({ ...form, services: form.services.map((x) => x.serviceId === s.id ? { ...x, qty: Number(e.target.value) } : x) })} />}
                  </label>
                )
              })}
            </div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active
          </label>
          <div className="mt-3 flex gap-2">
            <Button onClick={save}>Save</Button>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </Card>
      )}
      <div className="space-y-2">
        {packages.map((p) => (
          <Card key={p.id} className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-900">{p.name} {p.active === false && <Badge tone="gray">inactive</Badge>}</div>
              <div className="text-xs text-gray-500">{fmtMoney(p.price)} · {(p.services || []).length} services</div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => start(p)}>Edit</Button>
              <Button variant="danger" onClick={() => remove(p)}>Del</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Rules ---------------- */
function RulesTab({ rules, packages, refresh }) {
  const auth = useAuth()
  const [editing, setEditing] = useState(null)
  const blank = { name: '', packageId: '', boost: 10, priority: 0, active: true, conditions: [] }
  const start = (r) => { setEditing(r ? r.id : 'new'); setForm(r ? JSON.parse(JSON.stringify(r)) : JSON.parse(JSON.stringify(blank))) }
  const [form, setForm] = useState(blank)

  const save = async () => {
    if (!form.name || !form.packageId) return
    const data = { ...form, conditions: form.conditions.filter((c) => c.field && c.op) }
    let entityId = editing
    if (editing === 'new') {
      const ref = await saveDoc(COL.rules, null, data)
      entityId = ref?.id || ''
    } else {
      await updateDocById(COL.rules, editing, data)
    }
    await logAudit(auth, {
      action: editing === 'new' ? 'created' : 'updated',
      entity: 'Rule',
      entityId,
      summary: `${editing === 'new' ? 'Added' : 'Updated'} recommendation rule “${data.name}”`,
      details: `${data.conditions.length} condition(s) · boost ${data.boost}`,
    })
    setEditing(null); refresh()
  }

  const remove = async (rule) => {
    if (!confirm(`Delete rule “${rule.name}”?`)) return
    await deleteDocById(COL.rules, rule.id)
    await logAudit(auth, {
      action: 'deleted',
      entity: 'Rule',
      entityId: rule.id,
      summary: `Deleted recommendation rule “${rule.name}”`,
    })
    refresh()
  }

  const setCond = (i, patch) => setForm({ ...form, conditions: form.conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)) })

  return (
    <div>
      <div className="mb-1 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
        Each rule adds <b>boost</b> points to a package when ALL its conditions match the client's profile. Higher total wins → "Recommended".
      </div>
      <div className="mb-3 flex justify-end"><Button onClick={() => start(null)}>+ Add rule</Button></div>
      {editing !== null && (
        <Card className="mb-3 border-indigo-300">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="sm:col-span-2"><Field label="Rule name"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. No website -> Growth" /></Field></div>
            <Field label="Package">
              <select className={inputCls} value={form.packageId} onChange={(e) => setForm({ ...form, packageId: e.target.value })}>
                <option value="">Select…</option>
                {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Boost"><input type="number" className={inputCls} value={form.boost} onChange={(e) => setForm({ ...form, boost: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-700">Conditions (AND)</span>
              <Button variant="ghost" onClick={() => setForm({ ...form, conditions: [...form.conditions, { field: 'goal', op: 'eq', value: '' }] })}>+ condition</Button>
            </div>
            {form.conditions.map((c, i) => (
              <div key={i} className="mb-2 grid grid-cols-[1fr_90px_1fr_auto] items-end gap-2">
                <Field label="Field">
                  <select className={inputCls} value={c.field} onChange={(e) => setCond(i, { field: e.target.value })}>
                    {PROFILE_FIELDS.map((f) => <option key={f}>{f}</option>)}
                  </select>
                </Field>
                <Field label="Op">
                  <select className={inputCls} value={c.op} onChange={(e) => setCond(i, { op: e.target.value })}>
                    {OPS.map((o) => <option key={o}>{o}</option>)}
                  </select>
                </Field>
                <Field label="Value">
                  <input className={inputCls} value={c.value} onChange={(e) => setCond(i, { value: e.target.value })} placeholder="yes / leads / 50000…" />
                </Field>
                <button type="button" className="pb-2 text-red-600" onClick={() => setForm({ ...form, conditions: form.conditions.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
            {form.conditions.length === 0 && <p className="text-xs text-gray-400">No conditions = always applies.</p>}
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active
          </label>
          <div className="mt-3 flex gap-2">
            <Button onClick={save}>Save</Button>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </Card>
      )}
      <div className="space-y-2">
        {rules.map((r) => (
          <Card key={r.id} className="flex items-center justify-between">
            <div>
              <div className="font-medium text-gray-900">{r.name} {r.active === false && <Badge tone="gray">off</Badge>}</div>
              <div className="text-xs text-gray-500">
                → {packages.find((p) => p.id === r.packageId)?.name || r.packageId} · boost {r.boost} · {(r.conditions || []).length} condition(s)
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => start(r)}>Edit</Button>
              <Button variant="danger" onClick={() => remove(r)}>Del</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Users ---------------- */
function UsersTab() {
  const auth = useAuth()
  const [users, setUsers] = useState([])
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'sales' })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const load = async () => setUsers(await getAll(COL.users))
  useEffect(() => { load() }, [])

  const create = async () => {
    setErr(''); setMsg('')
    const email = form.email.trim().toLowerCase()
    if (!email || !form.password || form.password.length < 6) { setErr('Email + password (min 6 chars) required.'); return }
    if (users.some((u) => (u.email || '').trim().toLowerCase() === email)) { setErr('An account with this email already exists.'); return }
    try {
      const name = form.name.trim() || email.split('@')[0]
      const userData = { name, email, role: form.role }
      let entityId = ''
      if (isDemoMode) {
        const ref = await saveDoc(COL.users, null, { ...userData, demoPassword: form.password })
        entityId = ref?.id || ''
      } else {
        // Secondary app instance so the admin stays signed in.
        const cfg = { apiKey: import.meta.env.VITE_FIREBASE_API_KEY, authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID, appId: import.meta.env.VITE_FIREBASE_APP_ID }
        const sec = initializeApp(cfg, `signup-${Date.now()}`)
        const secAuth = getAuth(sec)
        const cred = await createUserWithEmailAndPassword(secAuth, email, form.password)
        entityId = cred.user.uid
        await saveDoc(COL.users, cred.user.uid, userData)
        await signOut(secAuth)
      }
      await logAudit(auth, {
        action: 'created',
        entity: 'User',
        entityId,
        summary: `Created ${form.role} account for ${email}`,
        details: `Name: ${name} · Role: ${form.role}`,
      })
      setMsg(`Account created for ${email}`)
      setForm({ name: '', email: '', password: '', role: 'sales' })
      load()
    } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <Card className="mb-3">
        <h3 className="mb-1 font-semibold text-gray-900">Create salesperson / admin account</h3>
        <p className="mb-3 text-xs text-gray-500">Share the login ID and password with the salesperson — they sign in on their own device and see only the clients they add.</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Field label="Name"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Priya Sharma" /></Field>
          <Field label="Login ID / Email"><input className={inputCls} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="priya@integrowtech.in" /></Field>
          <Field label="Password"><input className={inputCls} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Min 6 characters" /></Field>
          <Field label="Role">
            <select className={inputCls} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="sales">Sales</option><option value="admin">Admin</option>
            </select>
          </Field>
        </div>
        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
        {msg && <p className="mt-2 text-sm text-emerald-700">{msg}</p>}
        <Button className="mt-3" onClick={create}>Create account</Button>
      </Card>
      <div className="space-y-2">
        {users.map((u) => (
          <Card key={u.id} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate font-medium text-gray-900">{u.name || u.email}</div>
              <div className="truncate text-xs text-gray-500">{u.email}</div>
            </div>
            <Badge tone={u.role === 'admin' ? 'indigo' : 'gray'}>{u.role || 'sales'}</Badge>
          </Card>
        ))}
        {users.length === 0 && <Card><p className="py-4 text-center text-sm text-gray-500">No accounts yet.</p></Card>}
      </div>
    </div>
  )
}

/* ---------------- Audit Logs ---------------- */
const ACTION_TONES = { created: 'green', updated: 'indigo', deleted: 'red' }
const ENTITY_ICONS = { Client: 'users', Quotation: 'fileText', Payment: 'creditCard', Service: 'grid', Package: 'layers', Rule: 'sparkles', User: 'userPlus' }

function formatAuditTime(value) {
  if (!value) return '—'
  const date = value?.toDate ? value.toDate() : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function AuditLogsTab() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actor, setActor] = useState('all')
  const [action, setAction] = useState('all')
  const [q, setQ] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const items = await getAll(COL.auditLogs)
      items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      setLogs(items)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const actors = Array.from(new Map(logs.map((log) => [log.actorId || log.actorEmail, { id: log.actorId || log.actorEmail, name: log.actorName || log.actorEmail || 'Unknown', role: log.actorRole || 'user' }])).values())
  const actions = [...new Set(logs.map((log) => log.action).filter(Boolean))]
  const filtered = logs.filter((log) => {
    if (actor !== 'all' && (log.actorId || log.actorEmail) !== actor) return false
    if (action !== 'all' && log.action !== action) return false
    if (!q.trim()) return true
    const hay = `${log.actorName || ''} ${log.actorEmail || ''} ${log.action || ''} ${log.entity || ''} ${log.summary || ''} ${log.details || ''}`.toLowerCase()
    return hay.includes(q.trim().toLowerCase())
  })

  return (
    <div>
      <Card className="mb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-bold text-gray-900">Audit logs</h2>
            <p className="mt-1 text-xs text-gray-500">Every change made by admins and salespeople — who did it, what changed and when. Visible to admins only.</p>
          </div>
          <Button variant="secondary" onClick={load} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</Button>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input className={inputCls} placeholder="Search summary, person, detail…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className={inputCls} value={actor} onChange={(e) => setActor(e.target.value)} aria-label="Filter by user">
            <option value="all">All users</option>
            {actors.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.role})</option>)}
          </select>
          <select className={inputCls} value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filter by action">
            <option value="all">All actions</option>
            {actions.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
      </Card>
      {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? <Spinner /> : filtered.length === 0 ? (
        <Card><p className="py-6 text-center text-sm text-gray-500">No audit log entries found.</p></Card>
      ) : (
        <>
          <p className="mb-2 text-xs text-gray-500">Showing {filtered.length} of {logs.length} entries</p>
          <div className="space-y-2">
            {filtered.map((log) => (
              <Card key={log.id} className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon name={ENTITY_ICONS[log.entity] || 'history'} size={17} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={ACTION_TONES[log.action] || 'gray'}>{log.action || 'updated'}</Badge>
                      <span className="text-sm font-semibold text-gray-900">{log.summary || `${log.entity || 'Record'} ${log.action || 'updated'}`}</span>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                      {log.actorName || 'Unknown user'}{log.actorEmail ? ` · ${log.actorEmail}` : ''} · {log.actorRole || 'user'}
                      {log.entity ? ` · ${log.entity}` : ''}
                    </p>
                    {log.details && <p className="mt-1 break-words text-sm text-gray-600">{log.details}</p>}
                  </div>
                </div>
                <time className="shrink-0 text-right text-xs text-gray-500">{formatAuditTime(log.createdAt)}</time>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export default function Admin() {
  const { packages, services, rules, loading, refresh } = useData()
  const [params] = useSearchParams()
  const [tab, setTab] = useState(params.get('tab') === 'audit' ? 'Audit Logs' : 'Packages')
  useEffect(() => {
    if (params.get('tab') === 'audit') setTab('Audit Logs')
  }, [params])
  if (loading) return <Spinner />
  return (
    <div className="pb-4">
      <h1 className="mb-3 text-xl font-bold text-gray-900">Admin Panel</h1>
      <Tabs tabs={['Packages', 'Services', 'Rules', 'Users', 'Audit Logs']} active={tab} setActive={setTab} />
      {tab === 'Packages' && <PackagesTab packages={packages} services={services} refresh={refresh} />}
      {tab === 'Services' && <ServicesTab services={services} refresh={refresh} />}
      {tab === 'Rules' && <RulesTab rules={rules} packages={packages} refresh={refresh} />}
      {tab === 'Users' && <UsersTab />}
      {tab === 'Audit Logs' && <AuditLogsTab />}
    </div>
  )
}
