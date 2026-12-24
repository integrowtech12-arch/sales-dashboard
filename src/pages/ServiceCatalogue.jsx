import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useData } from '../context/DataContext'
import { useAuth } from '../context/AuthContext'
import { Icon } from '../components/icons'
import { COL, deleteDocById, getOne, saveDoc } from '../lib/firestore'
import { logAudit } from '../lib/auditLog'
import {
  CATALOG_CONTACT,
  GROWTH_PACKAGES,
  SERVICE_CATEGORIES,
  SERVICES,
  matchesServiceSearch,
  serviceCategoryLabel,
} from '../lib/catalogData'

const PROCESS_STEPS = [
  { step: '01', title: 'Understand your business', text: 'We learn your goals, customers and current online presence.', icon: 'target' },
  { step: '02', title: 'Free digital audit', text: 'Quick scores for social, Google and website with clear gaps.', icon: 'barChart' },
  { step: '03', title: 'Recommend a plan', text: 'Pick a ready-made package or build a custom mix of services.', icon: 'layers' },
  { step: '04', title: 'Launch & grow', text: 'We execute, report progress and keep improving your results.', icon: 'rocket' },
]

const ICON_OPTIONS = [
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'mapPin', label: 'Location / Google' },
  { value: 'share', label: 'Social share' },
  { value: 'cart', label: 'E-commerce cart' },
  { value: 'briefcase', label: 'Briefcase / HR' },
  { value: 'code', label: 'Code / Website' },
  { value: 'camera', label: 'Camera / Shoot' },
  { value: 'palette', label: 'Palette / Design' },
  { value: 'search', label: 'Search / SEO' },
  { value: 'star', label: 'Star' },
  { value: 'megaphone', label: 'Megaphone / Ads' },
  { value: 'zap', label: 'Zap / Automation' },
  { value: 'globe', label: 'Globe' },
  { value: 'rocket', label: 'Rocket' },
  { value: 'target', label: 'Target' },
  { value: 'shield', label: 'Shield' },
  { value: 'trendUp', label: 'Growth trend' },
  { value: 'layers', label: 'Layers' },
]

const TONE_OPTIONS = [
  { value: 'indigo', label: 'Indigo' },
  { value: 'violet', label: 'Violet' },
  { value: 'rose', label: 'Rose' },
  { value: 'amber', label: 'Amber' },
  { value: 'sky', label: 'Sky' },
  { value: 'emerald', label: 'Emerald' },
  { value: 'fuchsia', label: 'Fuchsia' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'slate', label: 'Slate' },
  { value: 'blue', label: 'Blue' },
  { value: 'green', label: 'Green' },
]

const EMPTY_SERVICE_FORM = {
  name: '',
  category: 'google',
  icon: 'sparkles',
  tone: 'indigo',
  badge: '',
  tagline: '',
  description: '',
  priceFrom: '',
  unit: '',
  features: '',
  tags: '',
}

export default function ServiceCatalogue() {
  const [params, setParams] = useSearchParams()
  const auth = useAuth()
  const { services: storedServices, refresh } = useData()
  const requestedCategory = params.get('cat')
  const activeCategory = SERVICE_CATEGORIES.some((c) => c.id === requestedCategory) ? requestedCategory : 'all'
  const [query, setQuery] = useState('')
  const [detail, setDetail] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_SERVICE_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [addedServices, setAddedServices] = useState([])
  const [hiddenIds, setHiddenIds] = useState([])
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notice, setNotice] = useState('')

  // Remember built-in services the user has removed from the catalogue.
  useEffect(() => {
    let active = true
    getOne(COL.settings, 'catalogueHidden')
      .then((doc) => {
        if (active && Array.isArray(doc?.ids)) setHiddenIds(doc.ids)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Merge catalogue services stored in Firestore/demo storage with the built-in catalogue.
  const allServices = useMemo(() => {
    const hidden = new Set(hiddenIds)
    const seen = new Set()
    const custom = [...addedServices, ...(storedServices || [])].filter((service) => {
      if (!service?.id || service.catalogue !== true) return false
      if (seen.has(service.id)) return false
      seen.add(service.id)
      return !SERVICES.some((base) => base.id === service.id)
    })
    return [...custom, ...SERVICES.filter((service) => !hidden.has(service.id))]
  }, [addedServices, storedServices, hiddenIds])

  const setActiveCategory = (id) => {
    const next = new URLSearchParams(params)
    if (id === 'all') next.delete('cat')
    else next.set('cat', id)
    setParams(next, { replace: true })
  }

  const clearFilters = () => {
    setQuery('')
    setActiveCategory('all')
  }

  const filtered = useMemo(
    () =>
      allServices.filter(
        (service) =>
          (activeCategory === 'all' || service.category === activeCategory) &&
          matchesServiceSearch(service, query),
      ),
    [allServices, activeCategory, query],
  )

  const countFor = (id) => (id === 'all' ? allServices.length : allServices.filter((s) => s.category === id).length)

  const openAddForm = () => {
    setForm(EMPTY_SERVICE_FORM)
    setFormError('')
    setNotice('')
    setAddOpen(true)
  }

  const closeAddForm = () => {
    if (saving) return
    setAddOpen(false)
    setFormError('')
  }

  const updateField = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }))
  }

  const handleAddService = async (event) => {
    event.preventDefault()
    const name = form.name.trim()
    const tagline = form.tagline.trim()
    const description = form.description.trim()
    const features = form.features
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    if (!name || !tagline || !description) {
      setFormError('Please fill in the service name, tagline and description.')
      return
    }
    if (features.length === 0) {
      setFormError('Add at least one inclusion under “What’s included”.')
      return
    }
    if (form.priceFrom !== '' && Number(form.priceFrom) < 0) {
      setFormError('Starting price cannot be negative.')
      return
    }

    setSaving(true)
    setFormError('')
    try {
      const manualTags = form.tags
        .split(',')
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean)
      const derivedTags = [name, tagline]
        .join(' ')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 2)

      const payload = {
        name,
        category: form.category,
        icon: form.icon,
        tone: form.tone,
        badge: form.badge.trim(),
        tagline,
        description,
        features,
        priceFrom: form.priceFrom === '' ? null : Number(form.priceFrom),
        unit: form.unit.trim(),
        tags: [...new Set([...manualTags, ...derivedTags])],
        catalogue: true,
      }

      const saved = await saveDoc(COL.services, null, payload)
      const record = { ...payload, id: saved?.id || `catalogue-${Date.now()}` }
      await logAudit(auth, {
        action: 'created',
        entity: 'Service',
        entityId: record.id,
        summary: `Added service “${name}” to the catalogue`,
        details: `${serviceCategoryLabel(form.category)}${payload.priceFrom != null ? ` · from ${payload.priceFrom}` : ''}${payload.unit ? ` · ${payload.unit}` : ''}`,
      })
      setAddedServices((current) => [record, ...current])
      if (refresh) refresh()

      // Make sure the newly added service is visible straight away.
      setQuery('')
      const next = new URLSearchParams(params)
      next.delete('cat')
      setParams(next, { replace: true })

      setAddOpen(false)
      setForm(EMPTY_SERVICE_FORM)
      setNotice(`“${name}” was added to the service catalogue.`)
    } catch (error) {
      setFormError(error?.message || 'Could not add the service. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteService = async () => {
    if (!pendingDelete) return
    const target = pendingDelete
    setDeleting(true)
    setDeleteError('')
    try {
      if (SERVICES.some((service) => service.id === target.id)) {
        const nextHidden = [...new Set([...hiddenIds, target.id])]
        await saveDoc(COL.settings, 'catalogueHidden', { ids: nextHidden })
        setHiddenIds(nextHidden)
      } else {
        await deleteDocById(COL.services, target.id)
        setAddedServices((current) => current.filter((service) => service.id !== target.id))
        if (refresh) refresh()
      }
      await logAudit(auth, {
        action: 'deleted',
        entity: 'Service',
        entityId: target.id,
        summary: `Deleted service “${target.name}” from the catalogue`,
      })
      if (detail?.id === target.id) setDetail(null)
      setPendingDelete(null)
      setNotice(`“${target.name}” was deleted from the service catalogue.`)
    } catch (error) {
      setDeleteError(error?.message || 'Could not delete the service. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  // Auto-dismiss the success notice.
  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 4500)
    return () => window.clearTimeout(timer)
  }, [notice])

  // Close dialogs on Escape and lock background scrolling while one is open.
  useEffect(() => {
    if (!detail && !addOpen && !pendingDelete) return undefined
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      if (pendingDelete) {
        if (!deleting) {
          setPendingDelete(null)
          setDeleteError('')
        }
      } else if (addOpen) {
        if (!saving) {
          setAddOpen(false)
          setFormError('')
        }
      } else {
        setDetail(null)
      }
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [detail, addOpen, saving, pendingDelete, deleting])

  return (
    <div className="catalogue-page pb-6">
      <section id="catalogue-services" className="catalogue-services">
        <div className="catalogue-topbar">
          <button type="button" className="catalogue-add-btn" onClick={openAddForm}>
            <Icon name="plus" size={17} /> Add Service
          </button>
          <label className="catalogue-search">
            <Icon name="search" size={17} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search services"
              aria-label="Search services"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                <Icon name="x" size={15} />
              </button>
            )}
          </label>
        </div>

        {notice && (
          <p className="catalogue-notice" role="status">
            <Icon name="check" size={15} /> {notice}
          </p>
        )}

        <div className="catalogue-heading">
          <div>
            <h1>Service Catalogue</h1>
            <p>Explore our services and grow your business</p>
          </div>
        </div>

        <div className="catalogue-filters" role="group" aria-label="Filter by service category">
          {SERVICE_CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              className={activeCategory === category.id ? 'is-active' : ''}
              aria-pressed={activeCategory === category.id}
              onClick={() => setActiveCategory(category.id)}
            >
              {category.label} <span>{countFor(category.id)}</span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="catalogue-empty">
            <Icon name="search" size={24} />
            <h3>No services match “{query}”</h3>
            <p>Try another keyword or browse all services.</p>
            <button type="button" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        ) : (
          <div className="catalogue-grid">
            {filtered.map((service) => (
              <article key={service.id} id={service.id} className="catalogue-card" data-tone={service.tone}>
                <button
                  type="button"
                  className="catalogue-delete-btn"
                  aria-label={`Delete ${service.name}`}
                  title="Delete service"
                  onClick={() => {
                    setDeleteError('')
                    setPendingDelete(service)
                  }}
                >
                  <Icon name="x" size={14} />
                </button>
                <div className="catalogue-card-top">
                  <span className="catalogue-icon">
                    <Icon name={service.icon} size={23} />
                  </span>
                  <span className="catalogue-category">{serviceCategoryLabel(service.category)}</span>
                  {service.badge && <span className="catalogue-badge">{service.badge}</span>}
                </div>
                <h3>{service.name}</h3>
                <p className="catalogue-tagline">{service.tagline}</p>
                <div className="catalogue-card-foot">
                  <button type="button" className="catalogue-details" onClick={() => setDetail(service)}>
                    Details <Icon name="arrowRight" size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Growth packages */}
      <section id="packages" className="cat-packages">
        <div className="cat-section-head">
          <div>
            <p className="cat-kicker">Ready-made growth plans</p>
            <h2>Packages that fit your goals</h2>
          </div>
          <p className="cat-section-note">
            Pick a package to start a quotation, or mix individual services in the Package Builder.
          </p>
        </div>
        <div className="pkg-grid">
          {GROWTH_PACKAGES.map((pkg) => (
            <article key={pkg.id} className={`pkg-card tone-${pkg.tone} ${pkg.featured ? 'is-featured' : ''}`}>
              <div className="pkg-top">
                <span className="pkg-icon">
                  <Icon name={pkg.icon} size={21} />
                </span>
                {pkg.badge && <span className="pkg-badge">{pkg.badge}</span>}
              </div>
              <h3>{pkg.name}</h3>
              <p className="pkg-tagline">{pkg.tagline}</p>
              <p className="pkg-list-label">What’s included</p>
              <ul className="pkg-features">
                {pkg.features.map((feature) => (
                  <li key={feature}>
                    <Icon name="check" size={14} /> {feature}
                  </li>
                ))}
              </ul>
              {pkg.note && (
                <p className="pkg-note">
                  <Icon name="star" size={13} /> {pkg.note}
                </p>
              )}
              <Link to="/quotation-generator" className="pkg-cta">
                Start quotation <Icon name="arrowRight" size={15} />
              </Link>
            </article>
          ))}
        </div>
        <p className="pkg-disclaimer">
          * All package prices are subject to terms &amp; conditions. GST extra as applicable.
        </p>
      </section>

      {/* How it works */}
      <section className="cat-process">
        <div className="cat-section-head">
          <div>
            <p className="cat-kicker">How we work</p>
            <h2>From first visit to real growth</h2>
          </div>
        </div>
        <div className="process-grid">
          {PROCESS_STEPS.map((item) => (
            <div key={item.step} className="process-card">
              <span className="process-step">{item.step}</span>
              <span className="process-icon">
                <Icon name={item.icon} size={20} />
              </span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contact strip */}
      <section className="cat-contact">
        <div className="cat-contact-copy">
          <h2>Ready to grow your business?</h2>
          <p>Talk to the IntegrowTech team for a free consultation and the right plan for your goals.</p>
        </div>
        <div className="cat-contact-links">
          <a href={`tel:${CATALOG_CONTACT.phone.replace(/\s+/g, '')}`} className="cat-contact-link">
            <span>
              <Icon name="phone" size={18} />
            </span>
            <div>
              <small>Call us</small>
              <b>{CATALOG_CONTACT.phone}</b>
            </div>
          </a>
          <a href={CATALOG_CONTACT.url} target="_blank" rel="noreferrer" className="cat-contact-link">
            <span>
              <Icon name="globe" size={18} />
            </span>
            <div>
              <small>Visit our website</small>
              <b>{CATALOG_CONTACT.website}</b>
            </div>
          </a>
        </div>
      </section>

      {/* Add service dialog */}
      {addOpen && (
        <div className="cat-modal-backdrop" role="presentation" onClick={closeAddForm}>
          <div
            className="cat-modal service-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-service-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="cat-modal-close" onClick={closeAddForm} aria-label="Close add service form">
              <Icon name="x" size={19} />
            </button>
            <div className="service-form-head">
              <span className="service-form-head-icon">
                <Icon name="plus" size={21} />
              </span>
              <div>
                <h2 id="add-service-title">Add Service</h2>
                <p>Enter the service details and it will appear in the catalogue right away.</p>
              </div>
            </div>
            <form className="service-form" onSubmit={handleAddService} noValidate>
              <div className="service-form-grid">
                <label className="service-field service-field-wide">
                  <span>Service name <i>*</i></span>
                  <input
                    type="text"
                    value={form.name}
                    onChange={updateField('name')}
                    placeholder="e.g. WhatsApp Marketing"
                    autoFocus
                  />
                </label>

                <label className="service-field">
                  <span>Category <i>*</i></span>
                  <select value={form.category} onChange={updateField('category')}>
                    {SERVICE_CATEGORIES.filter((category) => category.id !== 'all').map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="service-field">
                  <span>Icon</span>
                  <select value={form.icon} onChange={updateField('icon')}>
                    {ICON_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="service-field service-field-wide">
                  <span>Tagline <i>*</i></span>
                  <input
                    type="text"
                    value={form.tagline}
                    onChange={updateField('tagline')}
                    placeholder="One-line summary shown on the card"
                  />
                </label>

                <label className="service-field service-field-wide">
                  <span>Description <i>*</i></span>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={updateField('description')}
                    placeholder="Explain what the service includes and why it helps."
                  />
                </label>

                <label className="service-field">
                  <span>Starting price (₹)</span>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={form.priceFrom}
                    onChange={updateField('priceFrom')}
                    placeholder="e.g. 5000"
                  />
                </label>

                <label className="service-field">
                  <span>Billing unit</span>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={updateField('unit')}
                    placeholder="e.g. per month, one-time setup"
                  />
                </label>

                <label className="service-field">
                  <span>Badge <small>Optional</small></span>
                  <input
                    type="text"
                    value={form.badge}
                    onChange={updateField('badge')}
                    placeholder="e.g. Most requested"
                  />
                </label>

                <label className="service-field">
                  <span>Accent colour</span>
                  <select value={form.tone} onChange={updateField('tone')}>
                    {TONE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="service-field service-field-wide">
                  <span>
                    What’s included <i>*</i> <small>One item per line</small>
                  </span>
                  <textarea
                    rows={4}
                    value={form.features}
                    onChange={updateField('features')}
                    placeholder={'Feature one\nFeature two\nFeature three'}
                  />
                </label>

                <label className="service-field service-field-wide">
                  <span>
                    Search tags <small>Optional, comma separated</small>
                  </span>
                  <input
                    type="text"
                    value={form.tags}
                    onChange={updateField('tags')}
                    placeholder="e.g. whatsapp, marketing, automation"
                  />
                </label>
              </div>

              {formError && (
                <p className="service-form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="service-form-actions">
                <button type="button" className="service-btn-ghost" onClick={closeAddForm} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="service-btn-primary" disabled={saving}>
                  {saving ? (
                    'Adding…'
                  ) : (
                    <>
                      <Icon name="plus" size={16} /> Add Service
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      {pendingDelete && (
        <div
          className="cat-modal-backdrop"
          role="presentation"
          onClick={() => {
            if (deleting) return
            setPendingDelete(null)
            setDeleteError('')
          }}
        >
          <div
            className="cat-modal service-delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-service-title"
            aria-describedby="delete-service-desc"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="cat-modal-close"
              onClick={() => {
                if (deleting) return
                setPendingDelete(null)
                setDeleteError('')
              }}
              aria-label="Close delete confirmation"
            >
              <Icon name="x" size={19} />
            </button>
            <span className="service-delete-icon">
              <Icon name="x" size={22} />
            </span>
            <h2 id="delete-service-title">Delete service?</h2>
            <p id="delete-service-desc">
              “{pendingDelete.name}” will be removed from the service catalogue. This can’t be undone.
            </p>
            {deleteError && (
              <p className="service-form-error" role="alert">
                {deleteError}
              </p>
            )}
            <div className="service-delete-actions">
              <button
                type="button"
                className="service-btn-ghost"
                onClick={() => {
                  setPendingDelete(null)
                  setDeleteError('')
                }}
                disabled={deleting}
              >
                Cancel
              </button>
              <button type="button" className="service-btn-danger" onClick={handleDeleteService} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete Service'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Service detail dialog */}
      {detail && (
        <div className="cat-modal-backdrop" role="presentation" onClick={() => setDetail(null)}>
          <div
            className="cat-modal catalogue-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="svc-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="cat-modal-close" onClick={() => setDetail(null)} aria-label="Close details">
              <Icon name="x" size={19} />
            </button>
            <div className="catalogue-modal-content" data-tone={detail.tone}>
              <div className="catalogue-modal-art" aria-hidden="true">
                <span className="catalogue-modal-orbit orbit-one" />
                <span className="catalogue-modal-orbit orbit-two" />
                <span className="catalogue-modal-art-icon">
                  <Icon name={detail.icon} size={52} />
                </span>
              </div>
              <div className="catalogue-modal-info">
                <span className="catalogue-modal-category">{serviceCategoryLabel(detail.category)}</span>
                <h2 id="svc-modal-title">{detail.name}</h2>
                <p className="catalogue-modal-tagline">{detail.tagline}</p>
                <div className="catalogue-modal-columns">
                  <section>
                    <h3>Why Choose Us?</h3>
                    <p className="cat-modal-desc">{detail.description}</p>
                  </section>
                  <section>
                    <h3>What’s Included?</h3>
                    <ul className="cat-modal-features">
                      {(detail.features || []).map((feature) => (
                        <li key={feature}>
                          <Icon name="check" size={15} /> {feature}
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
                <div className="catalogue-modal-foot">
                  <Link to="/quotation-generator" className="catalogue-get-started">
                    Get Started <Icon name="arrowRight" size={16} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
