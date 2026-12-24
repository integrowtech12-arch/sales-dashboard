import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Button } from '../components/ui'
import { Icon } from '../components/icons'

const catalog = [
  {
    name: 'Digital Marketing',
    base: 12000,
    icon: 'megaphone',
    tone: 'rose',
    description: 'Campaigns, content and boosting that bring leads.',
    addons: [
      ['Extra reels', 1000],
      ['Meta ads management', 5000],
      ['Ad spend', 5000],
      ['Face model', 2000],
      ['Content calendar', 1500],
    ],
  },
  {
    name: 'Google Business Profile',
    base: 25000,
    icon: 'mapPin',
    tone: 'indigo',
    description: 'Profile setup, verification and local visibility.',
    addons: [
      ['Review management', 2000],
      ['Monthly posts', 1500],
      ['Q&A handling', 1000],
    ],
  },
  {
    name: 'Website Development',
    base: 8000,
    icon: 'code',
    tone: 'sky',
    description: 'Fast, responsive and SEO-friendly websites.',
    addons: [
      ['Domain', 1000],
      ['Hosting', 2500],
      ['SEO setup', 5000],
      ['Extra pages', 1500],
    ],
  },
  {
    name: 'E-commerce Solutions',
    base: 25000,
    icon: 'cart',
    tone: 'amber',
    description: 'Online store setup and marketplace onboarding.',
    addons: [
      ['Product uploads', 3000],
      ['Shopify setup', 8000],
      ['Meesho setup', 4000],
    ],
  },
  {
    name: 'Photoshoot & Video Production',
    base: 8000,
    icon: 'camera',
    tone: 'fuchsia',
    description: 'Photos, videos and reels for your brand.',
    addons: [
      ['Shoot day', 6000],
      ['Editing', 3000],
      ['Short-form reels', 2000],
    ],
  },
  {
    name: 'Automation Solutions',
    base: 12000,
    icon: 'zap',
    tone: 'cyan',
    description: 'WhatsApp, CRM and follow-up automations.',
    addons: [
      ['WhatsApp automation', 6000],
      ['CRM setup', 8000],
      ['Review auto-reply', 3000],
    ],
  },
]

const currency = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`

export default function ServiceStudio() {
  const [selected, setSelected] = useState({})
  const [adminPct, setAdminPct] = useState(10)
  const [gstPct, setGstPct] = useState(18)

  const items = useMemo(
    () =>
      catalog.flatMap((s) =>
        selected[s.name]
          ? [
              { name: s.name, price: s.base },
              ...s.addons.filter((a) => selected[`${s.name}:${a[0]}`]).map((a) => ({ name: a[0], price: a[1] })),
            ]
          : [],
      ),
    [selected],
  )

  const serviceTotal = items.reduce((sum, item) => sum + item.price, 0)
  const admin = (serviceTotal * adminPct) / 100
  const gst = ((serviceTotal + admin) * gstPct) / 100
  const total = serviceTotal + admin + gst
  const selectedCount = catalog.filter((s) => selected[s.name]).length

  const saveAndGo = (send = false) => {
    localStorage.setItem(
      'sales-app-quote-selection',
      JSON.stringify({ items, serviceTotal, admin, gst, total, send }),
    )
    window.location.href = '/quotation-generator'
  }

  return (
    <div className="studio-page pb-6">
      <section className="studio-hero">
        <div>
          <p className="cat-kicker">Services &amp; sales</p>
          <h1>Package Builder</h1>
          <p>Pick services, add optional add-ons and adjust costs to build a tailored quotation for your client.</p>
        </div>
        <Link to="/services" className="cat-btn ghost-light">
          <Icon name="grid" size={16} /> Browse service catalogue
        </Link>
      </section>

      <div className="studio-grid">
        <div className="studio-services">
          {catalog.map((service) => {
            const active = !!selected[service.name]
            return (
              <article
                key={service.name}
                className={`studio-service-card ${active ? 'is-selected' : ''}`}
                data-tone={service.tone}
              >
                <label className="studio-service-head">
                  <span className="studio-service-icon">
                    <Icon name={service.icon} size={21} />
                  </span>
                  <span className="studio-service-info">
                    <b>{service.name}</b>
                    <small>{service.description}</small>
                    <em>
                      {currency(service.base)} <span>base service</span>
                    </em>
                  </span>
                  <span className={`studio-check ${active ? 'is-checked' : ''}`}>
                    <Icon name={active ? 'check' : 'plus'} size={15} />
                  </span>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={active}
                    onChange={(e) => setSelected({ ...selected, [service.name]: e.target.checked })}
                  />
                </label>
                {active && (
                  <div className="studio-addons">
                    <p>Optional add-ons</p>
                    {service.addons.map(([name, price]) => {
                      const key = `${service.name}:${name}`
                      const on = !!selected[key]
                      return (
                        <label key={name} className={`studio-addon ${on ? 'is-on' : ''}`}>
                          <span className="studio-addon-name">
                            <span className="studio-addon-box">{on && <Icon name="check" size={11} />}</span>
                            {name}
                          </span>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={on}
                            onChange={(e) => setSelected({ ...selected, [key]: e.target.checked })}
                          />
                          <b>{currency(price)}</b>
                        </label>
                      )
                    })}
                  </div>
                )}
              </article>
            )
          })}
        </div>

        <Card className="quote-total-card studio-summary">
          <div className="studio-summary-head">
            <span className="studio-summary-icon">
              <Icon name="fileText" size={20} />
            </span>
            <div>
              <h2>Live quotation</h2>
              <p>{selectedCount ? `${selectedCount} service${selectedCount > 1 ? 's' : ''} selected` : 'Choose a service to begin'}</p>
            </div>
          </div>
          <div className="studio-items">
            {items.length === 0 ? (
              <p className="studio-empty">
                <Icon name="layers" size={18} /> Your selected services and add-ons will appear here.
              </p>
            ) : (
              items.map((item, i) => (
                <div key={`${item.name}-${i}`} className="studio-item">
                  <span>{item.name}</span>
                  <b>{currency(item.price)}</b>
                </div>
              ))
            )}
          </div>
          <label className="pricing-input">
            <span>Admin cost %</span>
            <input type="number" min="0" value={adminPct} onChange={(e) => setAdminPct(+e.target.value)} />
          </label>
          <label className="pricing-input">
            <span>GST %</span>
            <input type="number" min="0" value={gstPct} onChange={(e) => setGstPct(+e.target.value)} />
          </label>
          <div className="studio-totals">
            <div>
              <span>Services</span>
              <b>{currency(serviceTotal)}</b>
            </div>
            <div>
              <span>Admin cost ({adminPct}%)</span>
              <b>{currency(admin)}</b>
            </div>
            <div>
              <span>GST ({gstPct}%)</span>
              <b>{currency(gst)}</b>
            </div>
            <div className="studio-grand-total">
              <span>Total</span>
              <b>{currency(total)}</b>
            </div>
          </div>
          <Button className="mt-4 w-full" disabled={!items.length} onClick={() => saveAndGo()}>
            Generate Quotation <Icon name="arrowRight" size={16} />
          </Button>
          <Button variant="secondary" className="mt-2 w-full" disabled={!items.length} onClick={() => saveAndGo(true)}>
            <Icon name="send" size={15} /> Send Proposal
          </Button>
        </Card>
      </div>
    </div>
  )
}
