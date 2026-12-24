export const inputCls =
  'w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10'

export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-gray-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  )
}

export function Button({ children, variant = 'primary', className = '', type = 'button', ...props }) {
  const styles = {
    primary:
      'bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/25 hover:-translate-y-px hover:shadow-indigo-500/35 hover:brightness-105 active:translate-y-0 active:brightness-95',
    secondary:
      'border border-gray-300 bg-white text-gray-700 shadow-sm hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700',
    danger: 'bg-red-600 text-white shadow-sm shadow-red-500/20 hover:bg-red-700',
    ghost: 'text-indigo-600 hover:bg-indigo-50',
  }
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant] || styles.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-gray-200 bg-white p-4 shadow-[0_10px_34px_-24px_rgba(49,46,129,0.45)] sm:p-5 ${className}`}
    >
      {children}
    </div>
  )
}

export function Badge({ children, tone = 'gray' }) {
  const tones = {
    gray: 'bg-gray-100 text-gray-700 ring-gray-200',
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-700 ring-amber-200',
    red: 'bg-red-50 text-red-700 ring-red-200',
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    violet: 'bg-violet-50 text-violet-700 ring-violet-200',
    sky: 'bg-sky-50 text-sky-700 ring-sky-200',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${tones[tone] || tones.gray}`}
    >
      {children}
    </span>
  )
}

export function ScoreRing({ label, score }) {
  const pct = Math.min(100, Math.max(0, score * 10))
  const color = score >= 7 ? 'text-emerald-600' : score >= 4 ? 'text-amber-600' : 'text-red-600'
  const stroke = score >= 7 ? '#059669' : score >= 4 ? '#D97706' : '#DC2626'
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-16 w-16">
        <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--line, #E5E7EB)" strokeWidth="3" />
          <circle
            cx="18"
            cy="18"
            r="15.9"
            fill="none"
            stroke={stroke}
            strokeWidth="3"
            strokeDasharray={`${pct} 100`}
            strokeLinecap="round"
          />
        </svg>
        <span className={`absolute inset-0 flex items-center justify-center text-lg font-bold ${color}`}>{score}</span>
      </div>
      <span className="mt-1 text-xs font-medium text-gray-600">{label}</span>
    </div>
  )
}

export function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-indigo-100 border-t-indigo-600" />
    </div>
  )
}

export const STATUS_TONES = {
  Sent: 'indigo',
  'Follow-up': 'amber',
  Won: 'green',
  Lost: 'red',
}
export const STATUSES = ['Sent', 'Follow-up', 'Won', 'Lost']

export const GOALS = ['leads', 'footfall', 'brand awareness', 'sales']
export const CATEGORIES = [
  'Retail / Shop',
  'Restaurant / Food',
  'Healthcare / Clinic',
  'Education / Coaching',
  'Real Estate',
  'Salon / Beauty',
  'Fitness / Gym',
  'E-commerce',
  'Services / B2B',
  'Other',
]
