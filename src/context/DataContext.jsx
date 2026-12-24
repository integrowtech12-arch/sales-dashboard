import { createContext, useContext, useEffect, useState } from 'react'
import { getAll } from '../lib/firestore'

const DataCtx = createContext(null)

export function DataProvider({ children }) {
  const [packages, setPackages] = useState([])
  const [services, setServices] = useState([])
  const [rules, setRules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refresh = async () => {
    try {
      const [p, s, r] = await Promise.all([getAll('packages'), getAll('services'), getAll('rules')])
      setPackages(p)
      setServices(s)
      setRules(r)
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { refresh() }, [])

  return (
    <DataCtx.Provider value={{ packages, services, rules, loading, error, refresh }}>
      {children}
    </DataCtx.Provider>
  )
}

export const useData = () => useContext(DataCtx)
