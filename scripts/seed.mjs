// Seed Firestore with default services, packages and rules.
// Usage:  node --env-file=.env scripts/seed.mjs
// (Put your VITE_FIREBASE_* values in .env first — see README.)
import { initializeApp } from 'firebase/app'
import { getFirestore, collection, doc, setDoc, getDocs } from 'firebase/firestore'
import { SEED_SERVICES, SEED_PACKAGES, SEED_RULES } from '../src/lib/seedData.js'

const cfg = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
}
if (!cfg.apiKey) { console.error('Missing VITE_FIREBASE_* env vars. See .env.example'); process.exit(1) }

const app = initializeApp(cfg)
const db = getFirestore(app)

async function seed(name, items) {
  const snap = await getDocs(collection(db, name))
  if (snap.size > 0) { console.log(`${name}: already has ${snap.size} docs, skipping.`); return }
  for (const item of items) {
    const { id, ...rest } = item
    await setDoc(doc(db, name, id || `${name}-${Math.random().toString(36).slice(2, 8)}`), rest)
  }
  console.log(`${name}: seeded ${items.length} docs.`)
}

await seed('services', SEED_SERVICES)
await seed('packages', SEED_PACKAGES)
await seed('rules', SEED_RULES)
console.log('Done.')
process.exit(0)
