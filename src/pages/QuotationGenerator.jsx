import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { getClientsForUser } from '../lib/firestore'
import { BRAND, fmtMoney } from '../config'
import { Button, Card, Spinner } from '../components/ui'

export default function QuotationGenerator() {
  const nav = useNavigate()
  const { user, isAdmin } = useAuth()
  const { packages, loading: packagesLoading } = useData()
  const [clients, setClients] = useState([])
  const [selectedClientId, setSelectedClientId] = useState('')
  const [clientsLoading, setClientsLoading] = useState(true)
  const [error, setError] = useState('')
  const [serviceSelection, setServiceSelection] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sales-app-quote-selection') || 'null') } catch { return null }
  })

  useEffect(() => {
    (async () => {
      try {
        const clientList = await getClientsForUser(user.uid, isAdmin)
        setClients(clientList.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')))
      } catch (e) {
        setError(e.message)
      } finally {
        setClientsLoading(false)
      }
    })()
  }, [user.uid, isAdmin])

  if (clientsLoading || packagesLoading) return <Spinner />

  const selectedClient = clients.find((client) => client.id === selectedClientId)

  return (
    <div className="pb-4">
      <div className="mb-5">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Quotation workspace</p>
        <h1 className="font-heading text-2xl font-bold text-gray-900">Quotation Generator</h1>
        <p className="mt-1 text-sm text-gray-500">Choose an existing client and build a quotation without starting a new client visit.</p>
      </div>

      {serviceSelection?.items?.length > 0 && <Card className="mb-5 border-indigo-100 bg-indigo-50/50"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-gray-900">Service selection ready</h2><p className="mt-1 text-xs text-gray-600">{serviceSelection.items.map((item) => item.name).join(' · ')} · {fmtMoney(serviceSelection.total, BRAND.currency)} incl. admin and GST</p></div><button className="text-xs font-semibold text-gray-500" onClick={() => { localStorage.removeItem('sales-app-quote-selection'); setServiceSelection(null) }}>Clear selection</button></div></Card>}

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <Card className="mb-5">
        <label htmlFor="quotation-client" className="mb-2 block text-sm font-bold text-gray-900">1. Select a client</label>
        {clients.length === 0 ? (
          <p className="text-sm text-gray-500">No clients available yet. Add a client before creating a quotation.</p>
        ) : (
          <select
            id="quotation-client"
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            value={selectedClientId}
            onChange={(event) => setSelectedClientId(event.target.value)}
          >
            <option value="">Choose a client…</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.businessName} · {client.ownerName}
              </option>
            ))}
          </select>
        )}
      </Card>

      {selectedClient && (
        <section>
          <div className="mb-3">
            <h2 className="font-heading text-lg font-bold text-gray-900">2. Choose a package</h2>
            <p className="mt-1 text-sm text-gray-500">The existing quotation editor will let you customize services, terms, pricing, and generate the PDF.</p>
          </div>
          {packages.length === 0 ? (
            <Card><p className="text-sm text-gray-500">No packages configured yet. Ask an admin to add packages.</p></Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {packages.map((pkg) => (
                <Card key={pkg.id} className="flex h-full flex-col">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-[0.15em] text-gray-500">IntegrowTech</span>
                    <span className="text-xs text-gray-500">{pkg.services?.length || 0} services</span>
                  </div>
                  <h3 className="font-heading text-lg font-bold text-gray-900">{pkg.name}</h3>
                  <p className="mt-1 min-h-10 text-sm text-gray-500">{pkg.description}</p>
                  <p className="my-4 text-2xl font-bold text-indigo-700">{fmtMoney(pkg.price, BRAND.currency)}</p>
                  <ul className="mb-5 flex-1 space-y-1 text-sm text-gray-600">
                    {(pkg.services || []).map((service) => (
                      <li key={service.serviceId || service.name}>{service.name}{service.qty > 1 ? ` × ${service.qty}` : ''}</li>
                    ))}
                  </ul>
                  <Button onClick={() => nav(`/clients/${selectedClient.id}/customize/${pkg.id}`)} className="w-full">
                    Build quotation
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
