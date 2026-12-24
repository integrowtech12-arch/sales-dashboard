import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { getClientsForUser, getSalesRecordsForUser, COL } from '../lib/firestore'
import { fmtMoney } from '../config'
import { SERVICES } from '../lib/catalogData'

const QUICK_ACTIONS = [
  { title: 'New Client', detail: 'Add a new client', to: '/clients/new', icon: 'userPlus', tone: 'violet' },
  { title: 'Quotation Generator', detail: 'Create a quote', to: '/quotation-generator', icon: 'fileText', tone: 'indigo' },
  { title: 'Send Proposal', detail: 'Share with client', to: '/quotation-generator', icon: 'send', tone: 'sky' },
  { title: 'Schedule Follow-up', detail: 'Set a reminder', to: '/history', icon: 'calendar', tone: 'amber' },
  { title: 'Service Catalogue', detail: 'View all services', to: '/services', icon: 'grid', tone: 'emerald' },
  { title: 'Package Builder', detail: 'Create custom plan', to: '/package-builder', icon: 'layers', tone: 'rose' },
]

const FEATURED_SERVICE_IDS = ['gmb', 'social', 'ecommerce', 'talentbizz', 'website', 'photoshoot']

const ago = (value) => {
  if (!value) return 'recently'
  const date = value?.toDate ? value.toDate() : new Date(value)
  const mins = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000))
  if (mins < 60) return `${mins} min ago`
  if (mins < 1440) return `${Math.floor(mins / 60)} hr ago`
  return `${Math.floor(mins / 1440)} days ago`
}

export default function Home() {
  const [hover, setHover] = useState(null)
  const [period, setPeriod] = useState('Last 6 Months')
  const { user, isAdmin } = useAuth()
  const [clients, setClients] = useState([])
  const [quotes, setQuotes] = useState([])
  const [payments, setPayments] = useState([])
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [cs, qs, ps] = await Promise.all([
          getClientsForUser(user.uid, isAdmin),
          getSalesRecordsForUser(COL.quotations, user.uid, isAdmin),
          getSalesRecordsForUser(COL.payments, user.uid, isAdmin),
        ])
        if (alive) {
          setClients(cs)
          setQuotes(qs)
          setPayments(ps)
        }
      } catch (e) {
        console.error('Dashboard data could not be loaded', e)
      } finally {
        if (alive) setDataLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [user.uid, isAdmin])

  useEffect(() => {
    setHover(null)
  }, [period])

  const kpis = [
    { label: 'Total Leads', value: clients.length, sub: 'all client records', icon: 'users', color: 'violet' },
    {
      label: 'Active Clients',
      value: clients.filter((c) => ['Won', 'Active'].includes(c.status)).length,
      sub: 'won or active',
      icon: 'shield',
      color: 'green',
    },
    {
      label: 'Pending Follow-ups',
      value: clients.filter((c) => c.status === 'Follow-up' || (c.followUpAt && !['Won', 'Lost'].includes(c.status))).length,
      sub: 'scheduled or pending',
      icon: 'bell',
      color: 'amber',
    },
    { label: 'Quotes Generated', value: quotes.length, sub: 'saved quotations', icon: 'fileText', color: 'blue' },
  ]

  const salesSeries = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const d = new Date()
        d.setMonth(d.getMonth() - (5 - i))
        const amount = quotes
          .filter((q) => {
            const at = q.createdAt?.toDate ? q.createdAt.toDate() : new Date(q.createdAt || 0)
            return at.getMonth() === d.getMonth() && at.getFullYear() === d.getFullYear()
          })
          .reduce((n, q) => n + Number(q.totals?.total || q.packagePrice || 0), 0)
        return { month: d.toLocaleString('en', { month: 'short' }), amount, label: fmtMoney(amount) }
      }),
    [quotes],
  )

  const recent = useMemo(
    () =>
      [
        ...clients.map((c) => ({
          id: `c-${c.id}`,
          title: `New lead · ${c.businessName}`,
          detail: `${c.ownerName || 'Client'}${c.city ? ` · ${c.city}` : ''}`,
          date: c.createdAt,
          tone: 'green',
          icon: 'userPlus',
        })),
        ...quotes.map((q) => ({
          id: `q-${q.id}`,
          title: `Quotation ${q.status === 'Draft' ? 'created' : 'sent'}`,
          detail: q.packageName || q.quoteDetails?.title || 'Client quotation',
          date: q.createdAt,
          tone: 'violet',
          icon: 'fileText',
        })),
        ...payments.map((p) => ({
          id: `p-${p.id}`,
          title: 'Payment received',
          detail: `${p.businessName || 'Client'} · ${fmtMoney(p.amount)}`,
          date: p.paidAt || p.createdAt,
          tone: 'green',
          icon: 'creditCard',
        })),
      ]
        .sort((a, b) => new Date(b.date?.toDate ? b.date.toDate() : b.date || 0) - new Date(a.date?.toDate ? a.date.toDate() : a.date || 0))
        .slice(0, 4),
    [clients, quotes, payments],
  )

  const chartMax = Math.max(...salesSeries.map((d) => d.amount), 1)
  const visibleSeries = period === 'This Month' ? salesSeries.slice(-1) : salesSeries
  const coords = visibleSeries.map((d, i) => {
    const n = visibleSeries.length
    const x = n === 1 ? 300 : 40 + i * (520 / (n - 1))
    const y = 198 - (d.amount / chartMax) * 156
    return { x, y, d }
  })
  const path = coords.map((p) => `${p.x},${p.y}`).join(' ')
  const periodTotal = visibleSeries.reduce((n, x) => n + x.amount, 0)
  const activeHover = hover !== null && coords[hover] ? coords[hover] : null

  const featuredServices = FEATURED_SERVICE_IDS.map((id) => SERVICES.find((s) => s.id === id)).filter(Boolean)

  return (
    <div className="dashboard-page home-page space-y-5 pb-4">
      {/* Hero */}
      <section className="home-hero">
        <div className="home-hero-glow a" />
        <div className="home-hero-glow b" />
        <div className="home-hero-copy">
          <span className="home-eyebrow">
            <Icon name="sparkles" size={14} /> Sales workspace
          </span>
          <h1>Hi! Ready for a client visit?</h1>
          <p>
            Log the visit, get a growth package recommendation and send a quotation — all from your phone.
          </p>
          <div className="home-hero-actions">
            <Link to="/management?view=pipeline" className="hero-btn primary">
              View Pipeline <Icon name="arrowRight" size={16} />
            </Link>
            <Link to="/clients/new" className="hero-btn ghost">
              <Icon name="plus" size={16} /> New Client
            </Link>
            <Link to="/services" className="hero-btn ghost">
              <Icon name="grid" size={16} /> Service Catalogue
            </Link>
          </div>
        </div>
        <div className="home-hero-art" aria-hidden="true">
          <span className="hero-ring r1" />
          <span className="hero-ring r2" />
          <div className="hero-float-card c1">
            <span className="hfc-icon tone-indigo">
              <Icon name="mapPin" size={19} />
            </span>
            <div>
              <b>Google Business Profile</b>
              <small>Get found on Maps &amp; Search</small>
            </div>
          </div>
          <div className="hero-float-card c2">
            <span className="hfc-icon tone-violet">
              <Icon name="briefcase" size={19} />
            </span>
            <div>
              <b>TalentBizz</b>
              <small>HR · Jobs · Attendance</small>
            </div>
          </div>
          <div className="hero-float-card c3">
            <span className="hfc-icon tone-amber">
              <Icon name="cart" size={19} />
            </span>
            <div>
              <b>E-commerce</b>
              <small>Store &amp; marketplace setup</small>
            </div>
          </div>
        </div>
      </section>

      {/* KPI cards */}
      <section aria-label="Sales performance" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((stat) => (
          <div key={stat.label} className="kpi-card">
            <div className={`kpi-icon ${stat.color}`}>
              <Icon name={stat.icon} size={22} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="kpi-label">{stat.label}</p>
              <p className="kpi-value">{dataLoading ? '—' : stat.value}</p>
              <p className="kpi-sub">{stat.sub}</p>
            </div>
            <span className="kpi-arrow" aria-hidden="true">
              <Icon name="arrowUpRight" size={16} />
            </span>
          </div>
        ))}
      </section>

      {/* Quick actions */}
      <section>
        <div className="home-section-head">
          <h2 className="section-title">
            <span className="section-icon">
              <Icon name="zap" size={17} />
            </span>
            Quick Actions
          </h2>
          <Link to="/services" className="section-link">
            Explore all services <Icon name="arrowRight" size={14} />
          </Link>
        </div>
        <div className="quick-grid">
          {QUICK_ACTIONS.map((action) => (
            <Link to={action.to} key={action.title} className="quick-card group">
              <span className={`quick-icon ${action.tone}`}>
                <Icon name={action.icon} size={20} />
              </span>
              <b>{action.title}</b>
              <small>{action.detail}</small>
            </Link>
          ))}
        </div>
      </section>

      {/* TalentBizz spotlight */}
      <section className="home-promo">
        <div className="home-promo-copy">
          <span className="home-promo-tag">
            <Icon name="sparkles" size={13} /> Our app · TalentBizz
          </span>
          <h2>HR, jobs &amp; attendance — in one app</h2>
          <p>Post jobs, hire candidates and track your team’s attendance every day from a single dashboard.</p>
          <div className="home-promo-actions">
            <Link to="/services?cat=talentbizz" className="promo-btn primary">
              Explore TalentBizz <Icon name="arrowRight" size={15} />
            </Link>
            <Link to="/quotation-generator" className="promo-btn ghost">
              Get a demo
            </Link>
          </div>
        </div>
        <div className="home-promo-art" aria-hidden="true">
          <div className="promo-mini">
            <span className="promo-mini-icon tone-violet">
              <Icon name="calendarCheck" size={18} />
            </span>
            <div>
              <b>Attendance</b>
              <small>Team marked present today</small>
            </div>
            <span className="promo-pill">Live</span>
          </div>
          <div className="promo-mini offset">
            <span className="promo-mini-icon tone-sky">
              <Icon name="briefcase" size={18} />
            </span>
            <div>
              <b>Jobs &amp; hiring</b>
              <small>Post a job · shortlist candidates</small>
            </div>
            <span className="promo-pill sky">HR</span>
          </div>
        </div>
      </section>

      {/* Services · Analytics · Activity */}
      <section className="dashboard-lower-grid">
        <div className="panel services-panel">
          <div className="home-section-head mb-4">
            <h2 className="section-title">
              <span className="section-icon">
                <Icon name="grid" size={17} />
              </span>
              Our Services
            </h2>
            <Link to="/services" className="section-link">
              View all <Icon name="arrowRight" size={14} />
            </Link>
          </div>
          <div className="service-tiles">
            {featuredServices.map((service) => (
              <Link to={`/services?cat=${service.category}`} key={service.id} className="service-tile" data-tone={service.tone}>
                <span className="service-tile-icon">
                  <Icon name={service.icon} size={19} />
                </span>
                <b>{service.name.replace('Google Business Profile (GMB)', 'Google Business Profile').replace('Photoshoot & Video Production', 'Photoshoot & Video').replace('Social Media Management', 'Social Media')}</b>
                <small>{service.tagline}</small>
                <span className="service-arrow">
                  <Icon name="arrowRight" size={14} />
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="panel analytics-panel">
          <div className="home-section-head mb-2">
            <h2 className="section-title">
              <span className="section-icon">
                <Icon name="trendUp" size={17} />
              </span>
              Sales Analytics
            </h2>
            <select className="period-select" value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option>This Month</option>
              <option>Last 6 Months</option>
              <option>This Year</option>
            </select>
          </div>
          <div className="chart-wrap">
            <div className="chart-ylabels">
              <span>{fmtMoney(chartMax)}</span>
              <span>{fmtMoney(Math.round(chartMax / 2))}</span>
              <span>₹0</span>
            </div>
            <div className="chart-area">
              <svg viewBox="0 0 600 230" preserveAspectRatio="none" className="sales-chart" onMouseLeave={() => setHover(null)}>
                <defs>
                  <linearGradient id="fillPurple" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#7c5cff" stopOpacity=".36" />
                    <stop offset="1" stopColor="#7c5cff" stopOpacity=".02" />
                  </linearGradient>
                  <linearGradient id="linePurple" x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0" stopColor="#6366f1" />
                    <stop offset="1" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
                {[42, 81, 120, 159, 198].map((y) => (
                  <line key={y} x1="0" x2="600" y1={y} y2={y} className="chart-grid" />
                ))}
                {coords.map((p) => (
                  <line key={p.x} x1={p.x} x2={p.x} y1="42" y2="198" className="chart-grid" />
                ))}
                <polygon points={`0,220 ${path} 600,220`} fill="url(#fillPurple)" />
                <polyline points={path} fill="none" stroke="url(#linePurple)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                {coords.map((p, i) => (
                  <g key={visibleSeries[i].month}>
                    <circle cx={p.x} cy={p.y} r={hover === i ? 9 : 6} fill="#fff" stroke="#6d5cf6" strokeWidth="3.5" />
                    <rect x={p.x - 30} y="0" width="60" height="225" fill="transparent" onMouseEnter={() => setHover(i)} />
                  </g>
                ))}
              </svg>
              <div className="chart-months">
                {visibleSeries.map((d) => (
                  <span key={d.month}>{d.month}</span>
                ))}
              </div>
              {activeHover && (
                <div
                  className="chart-tooltip"
                  style={{ left: `${Math.min(88, Math.max(12, (activeHover.x / 600) * 100))}%` }}
                >
                  <b>{fmtMoney(activeHover.d.amount)}</b>
                  <span>{activeHover.d.month} quotation value</span>
                </div>
              )}
            </div>
          </div>
          <p className="chart-note">
            {periodTotal
              ? `${fmtMoney(periodTotal)} in saved quotations for ${period.toLowerCase()}.`
              : 'No quotation value recorded for this period yet.'}
          </p>
        </div>

        <div className="panel activity-panel">
          <div className="home-section-head mb-4">
            <h2 className="section-title">
              <span className="section-icon">
                <Icon name="history" size={17} />
              </span>
              Recent Activity
            </h2>
            <Link to="/management?view=activity" className="section-link">
              View all <Icon name="arrowRight" size={14} />
            </Link>
          </div>
          <div className="activity-list">
            {recent.map((item) => (
              <div key={item.id} className="activity-item">
                <span className={`activity-dot ${item.tone}`}>
                  <Icon name={item.icon} size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <b>{item.title}</b>
                  <p>{item.detail}</p>
                </div>
                <small>{ago(item.date)}</small>
              </div>
            ))}
            {!recent.length && (
              <div className="activity-empty">
                <Icon name="history" size={22} />
                <p>Saved leads, quotes, and payments will appear here.</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
