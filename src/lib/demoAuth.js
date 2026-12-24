// Demo-mode accounts. These only exist in local development (VITE_DEMO_MODE).
// Production uses Firebase Authentication and never stores passwords in Firestore.
import { COL, getAll, saveDoc } from './firestore'

export const DEMO_ACCOUNTS = {
  admin: {
    id: 'demo-admin',
    name: 'IntegrowTech Admin',
    email: 'admin@integrowtech.in',
    role: 'admin',
    password: 'admin123',
  },
  sales: {
    id: 'demo-sales-1',
    name: 'Demo Salesperson',
    email: 'sales@integrowtech.in',
    role: 'sales',
    password: 'sales123',
  },
}

// Make sure the demo workspace always has a usable admin and salesperson login.
export const ensureDemoAccounts = async () => {
  const users = await getAll(COL.users)
  for (const account of Object.values(DEMO_ACCOUNTS)) {
    const existing = users.find((u) => (u.email || '').trim().toLowerCase() === account.email)
    if (!existing) {
      await saveDoc(COL.users, account.id, {
        name: account.name,
        email: account.email,
        role: account.role,
        demoPassword: account.password,
      })
    } else if (!existing.demoPassword) {
      await saveDoc(COL.users, existing.id, { demoPassword: account.password })
    }
  }
}

export const demoLogin = async (identifier, password) => {
  await ensureDemoAccounts()
  const users = await getAll(COL.users)
  const key = (identifier || '').trim().toLowerCase()
  const found = users.find(
    (u) => (u.email || '').trim().toLowerCase() === key || (u.id || '').toLowerCase() === key,
  )
  if (!found || !found.demoPassword || found.demoPassword !== password) {
    throw new Error('Invalid email or password')
  }
  return {
    user: { uid: found.id, email: found.email },
    profile: {
      id: found.id,
      name: found.name || found.email,
      email: found.email,
      role: found.role || 'sales',
    },
  }
}
