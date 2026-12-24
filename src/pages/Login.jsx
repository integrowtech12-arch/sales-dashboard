import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { BRAND } from '../config'
import { Button, Field, inputCls } from '../components/ui'
import { Icon } from '../components/icons'
import { isDemoMode } from '../firebase'
import { DEMO_ACCOUNTS } from '../lib/demoAuth'
import integrowtechLogo from '../assets/integrowtech-logo.png'

export default function Login() {
  const { login, configured } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email, password)
      nav('/')
    } catch (err) {
      const message = err.message || 'Could not sign in'
      setError(message.toLowerCase().includes('invalid') ? 'Invalid ID or password' : message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-glow a" />
      <div className="login-glow b" />
      <div className="login-wrap">
        <div className="login-brand">
          <span className="login-logo">
            <img src={integrowtechLogo} alt="IntegrowTech" />
          </span>
          <p className="login-tag">{BRAND.tagline}</p>
        </div>
        <div className="login-card">
          <span className="login-eyebrow">
            <Icon name="sparkles" size={13} /> Sales workspace
          </span>
          <h1>Welcome back</h1>
          <p className="login-sub">Sign in to manage leads, services and quotations.</p>

          <form onSubmit={submit} className="mt-5 space-y-4">
            {!configured && (
              <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                Firebase is not configured yet. Add your credentials to <code>.env</code> — see README.
              </div>
            )}
            <Field label="Email / User ID">
              <input
                className={inputCls}
                type="email"
                required
                placeholder="you@integrowtech.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
              />
            </Field>
            <Field label="Password">
              <input
                className={inputCls}
                type="password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </Field>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full py-3" disabled={busy || !configured}>
              {busy ? 'Signing in…' : 'Sign in'}
              {!busy && <Icon name="arrowRight" size={16} />}
            </Button>
          </form>
          {isDemoMode && (
            <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-gray-600">
              <p className="mb-2 font-semibold text-indigo-700">Demo accounts — tap to fill</p>
              <div className="space-y-2">
                {Object.entries(DEMO_ACCOUNTS).map(([key, account]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => { setEmail(account.email); setPassword(account.password); setError('') }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-indigo-100 bg-white px-3 py-2 text-left transition hover:border-indigo-300"
                  >
                    <span>
                      <b className="block text-gray-900">{account.role === 'admin' ? 'Admin' : 'Salesperson'}</b>
                      <span>{account.email} · {account.password}</span>
                    </span>
                    <span className="rounded-md bg-indigo-50 px-2 py-1 font-semibold text-indigo-700">Use</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="login-divider">
            <span>Sales team access only</span>
          </div>
          <p className="login-help">Contact your admin for an account or password reset.</p>
          <div className="login-contact">
            <a href="tel:+918788928766">
              <Icon name="phone" size={14} /> +91 87889 28766
            </a>
            <a href="https://www.integrowtech.in" target="_blank" rel="noreferrer">
              <Icon name="globe" size={14} /> www.integrowtech.in
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
