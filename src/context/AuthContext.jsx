import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut as fbSignOut } from 'firebase/auth'
import { auth, db, isDemoMode, isFirebaseConfigured } from '../firebase'
import { doc, getDoc } from 'firebase/firestore'
import { COL, getAll } from '../lib/firestore'
import { demoLogin, ensureDemoAccounts } from '../lib/demoAuth'

const AuthCtx = createContext(null)
const DEMO_SESSION_KEY = 'sales-web-app-demo-session'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null) // { name, role, ... } from users/{uid}
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true

    // Demo mode: local accounts + session stored in this browser (no Firebase needed).
    if (isDemoMode) {
      ;(async () => {
        try {
          await ensureDemoAccounts()
          const raw = localStorage.getItem(DEMO_SESSION_KEY)
          if (raw) {
            const session = JSON.parse(raw)
            const users = await getAll(COL.users)
            const found = users.find((item) => item.id === session.uid)
            if (!found) {
              localStorage.removeItem(DEMO_SESSION_KEY)
            } else if (alive) {
              setUser({ uid: found.id, email: found.email })
              setProfile({
                id: found.id,
                name: found.name || found.email,
                email: found.email,
                role: found.role || 'sales',
              })
            }
          }
        } catch (error) {
          console.error('Could not restore demo session', error)
        } finally {
          if (alive) setLoading(false)
        }
      })()
      return () => {
        alive = false
      }
    }

    if (!auth) {
      setLoading(false)
      return undefined
    }
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u)
      if (u && db) {
        const snap = await getDoc(doc(db, COL.users, u.uid))
        setProfile(snap.exists() ? { id: snap.id, ...snap.data() } : { id: u.uid, email: u.email, role: 'sales' })
      } else {
        setProfile(null)
      }
      setLoading(false)
    })
    return unsub
  }, [])

  const login = async (email, password) => {
    if (isDemoMode) {
      const result = await demoLogin(email, password)
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ uid: result.user.uid }))
      setUser(result.user)
      setProfile(result.profile)
      return result.user
    }
    if (!auth) throw new Error('Firebase not configured')
    const cred = await signInWithEmailAndPassword(auth, email, password)
    return cred.user
  }

  const logout = async () => {
    if (isDemoMode) {
      localStorage.removeItem(DEMO_SESSION_KEY)
      setUser(null)
      setProfile(null)
      return
    }
    await fbSignOut(auth)
  }

  return (
    <AuthCtx.Provider value={{ user, profile, loading, login, logout, isAdmin: profile?.role === 'admin', configured: isFirebaseConfigured || isDemoMode }}>
      {children}
    </AuthCtx.Provider>
  )
}

export const useAuth = () => useContext(AuthCtx)
