import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, query, where, orderBy, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db, isDemoMode } from '../firebase'
import { SEED_PACKAGES, SEED_RULES, SEED_SERVICES } from './seedData'

export const COL = {
  users: 'users',
  clients: 'clients',
  audits: 'audits',
  packages: 'packages',
  services: 'services',
  rules: 'rules',
  quotations: 'quotations',
  payments: 'payments',
  settings: 'settings',
  auditLogs: 'auditLogs',
}

const requireDb = () => {
  if (!db) throw new Error('Firebase is not configured. Add your config to .env (see README).')
  return db
}

const DEMO_STORAGE_PREFIX = 'sales-web-app-demo-'
const DEMO_COLLECTIONS = {
  packages: SEED_PACKAGES,
  services: SEED_SERVICES,
  rules: SEED_RULES,
}

const isOldSampleCatalogue = (name, items) => {
  if (!Array.isArray(items)) return false
  if (name === 'packages') {
    const signature = items.map((item) => `${item.id}|${item.name}|${item.price}|${(item.services || []).map((s) => `${s.serviceId}:${s.qty}:${s.unitPrice}`).join(',')}`).sort().join(';')
    return signature === [
      'pkg-dominate|Dominate|75000|svc-social-audit:1:5000,svc-content-calendar:1:3000,svc-reels:16:2500,svc-creative:20:800,svc-community:1:8000,svc-meta-ads:1:10000,svc-google-ads:1:10000,svc-gbp-setup:1:7500,svc-gbp-posts:1:5000',
      'pkg-growth|Growth Pro|35000|svc-social-audit:1:5000,svc-content-calendar:1:3000,svc-reels:8:2500,svc-creative:12:800,svc-meta-ads:1:10000,svc-gbp-posts:1:5000',
      'pkg-starter|Starter Growth|15000|svc-social-audit:1:5000,svc-content-calendar:1:3000,svc-creative:8:800,svc-gbp-setup:1:7500',
    ].sort().join(';')
  }
  if (name === 'services') {
    const legacyIds = ['svc-social-audit', 'svc-content-calendar', 'svc-reels', 'svc-creative', 'svc-community', 'svc-meta-ads', 'svc-google-ads', 'svc-gbp-setup', 'svc-gbp-posts', 'svc-seo-basic', 'svc-website', 'svc-landing', 'svc-photography']
    return items.length === legacyIds.length && items.every((item) => legacyIds.includes(item.id))
  }
  if (name === 'rules') {
    const legacyIds = ['rule-no-website', 'rule-no-gbp', 'rule-no-ads', 'rule-low-social', 'rule-goal-sales', 'rule-goal-leads', 'rule-goal-footfall', 'rule-goal-brand', 'rule-high-budget', 'rule-low-budget']
    return items.length === legacyIds.length && items.every((item) => legacyIds.includes(item.id))
  }
  return false
}

const getDemoCollection = (name) => {
  const key = `${DEMO_STORAGE_PREFIX}${name}`
  const saved = localStorage.getItem(key)
  if (saved !== null) {
    const items = JSON.parse(saved)
    if (isOldSampleCatalogue(name, items)) {
      const updated = DEMO_COLLECTIONS[name]
      saveDemoCollection(name, updated)
      return updated
    }
    return items
  }
  const initial = DEMO_COLLECTIONS[name] || []
  localStorage.setItem(key, JSON.stringify(initial))
  return initial
}

const saveDemoCollection = (name, items) => {
  localStorage.setItem(`${DEMO_STORAGE_PREFIX}${name}`, JSON.stringify(items))
}

const newDemoId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`

export const getAll = async (name) => {
  if (isDemoMode) return getDemoCollection(name)
  const d = requireDb()
  const snap = await getDocs(collection(d, name))
  return snap.docs.map((x) => ({ id: x.id, ...x.data() }))
}

export const getOne = async (name, id) => {
  if (isDemoMode) return getDemoCollection(name).find((item) => item.id === id) || null
  const d = requireDb()
  const snap = await getDoc(doc(d, name, id))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export const saveDoc = async (name, id, data) => {
  if (isDemoMode) {
    const items = getDemoCollection(name)
    const itemId = id || newDemoId()
    const index = items.findIndex((item) => item.id === itemId)
    const item = { ...(index >= 0 ? items[index] : {}), ...data, id: itemId, updatedAt: new Date().toISOString() }
    if (index >= 0) items[index] = item
    else items.push({ ...item, createdAt: new Date().toISOString() })
    saveDemoCollection(name, items)
    return { id: itemId }
  }
  const d = requireDb()
  if (id) await setDoc(doc(d, name, id), { ...data, updatedAt: serverTimestamp() }, { merge: true })
  else return addDoc(collection(d, name), { ...data, createdAt: serverTimestamp() })
}

export const updateDocById = async (name, id, data) => {
  if (isDemoMode) {
    const items = getDemoCollection(name)
    const index = items.findIndex((item) => item.id === id)
    if (index < 0) throw new Error(`Cannot update missing ${name} record "${id}".`)
    items[index] = { ...items[index], ...data, updatedAt: new Date().toISOString() }
    saveDemoCollection(name, items)
    return
  }
  const d = requireDb()
  await updateDoc(doc(d, name, id), { ...data, updatedAt: serverTimestamp() })
}

export const deleteDocById = async (name, id) => {
  if (isDemoMode) {
    saveDemoCollection(name, getDemoCollection(name).filter((item) => item.id !== id))
    return
  }
  const d = requireDb()
  await deleteDoc(doc(d, name, id))
}

export const deleteClientById = async (clientId, uid, isAdmin) => {
  if (!isAdmin && !uid) throw new Error('A signed-in user is required to delete a client.')

  if (isDemoMode) {
    const quotes = getDemoCollection(COL.quotations)
    const clientQuotes = quotes.filter((quote) => quote.clientId === clientId && (isAdmin || quote.salesId === uid))
    const quoteIds = new Set(clientQuotes.map((quote) => quote.id))
    saveDemoCollection(COL.quotations, quotes.filter((quote) => !quoteIds.has(quote.id)))
    await Promise.all([
      deleteDocById(COL.audits, clientId),
      deleteDocById(COL.clients, clientId),
    ])
    return
  }

  const d = requireDb()
  const quoteQuery = isAdmin
    ? query(collection(d, COL.quotations), where('clientId', '==', clientId))
    : query(collection(d, COL.quotations), where('salesId', '==', uid))
  const quoteSnapshot = await getDocs(quoteQuery)
  const quoteRefs = quoteSnapshot.docs
    .filter((quote) => isAdmin || quote.data().clientId === clientId)
    .map((quote) => quote.ref)
  const refs = [...quoteRefs, doc(d, COL.audits, clientId), doc(d, COL.clients, clientId)]

  for (let index = 0; index < refs.length; index += 450) {
    const batch = writeBatch(d)
    refs.slice(index, index + 450).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
}

export const getClientsForUser = async (uid, isAdmin) => {
  if (isDemoMode) {
    const clients = await getAll(COL.clients)
    return isAdmin ? clients : clients.filter((client) => client.salesId === uid)
  }
  const d = requireDb()
  const q = isAdmin
    ? query(collection(d, COL.clients), orderBy('createdAt', 'desc'))
    : query(collection(d, COL.clients), where('salesId', '==', uid), orderBy('createdAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map((x) => ({ id: x.id, ...x.data() }))
}

export const getSalesRecordsForUser = async (name, uid, isAdmin) => {
  if (isDemoMode) {
    const records = await getAll(name)
    return isAdmin ? records : records.filter((record) => record.salesId === uid)
  }
  const d = requireDb()
  const q = isAdmin
    ? query(collection(d, name), orderBy('createdAt', 'desc'))
    : query(collection(d, name), where('salesId', '==', uid), orderBy('createdAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map((x) => ({ id: x.id, ...x.data() }))
}
