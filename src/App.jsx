import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { DataProvider } from './context/DataContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Home from './pages/Home'
import NewClient from './pages/NewClient'
import Packages from './pages/Packages'
import Customize from './pages/Customize'
import Quotation from './pages/Quotation'
import QuotationGenerator from './pages/QuotationGenerator'
import History from './pages/History'
import Admin from './pages/Admin'
import ServiceStudio from './pages/ServiceStudio'
import ServiceCatalogue from './pages/ServiceCatalogue'
import Management from './pages/Management'
import { Spinner } from './components/ui'

function Protected({ children, adminOnly = false }) {
  const { user, loading, isAdmin } = useAuth()
  if (loading) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>
  if (!user) return <Navigate to="/login" replace />
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />
  return children
}

function Shell() {
  return (
    <Protected>
      <DataProvider>
        <Layout />
      </DataProvider>
    </Protected>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginRoute />} />
          <Route element={<Shell />}>
            <Route path="/" element={<Home />} />
            <Route path="/clients/new" element={<NewClient />} />
            <Route path="/clients/:id/packages" element={<Packages />} />
            <Route path="/clients/:id/customize/:packageId" element={<Customize />} />
            <Route path="/quotation-generator" element={<QuotationGenerator />} />
            <Route path="/services" element={<ServiceCatalogue />} />
            <Route path="/package-builder" element={<ServiceStudio />} />
            <Route path="/management" element={<Management />} />
            <Route path="/quotations/:id" element={<Quotation />} />
            <Route path="/history" element={<History />} />
            <Route path="/admin" element={<Protected adminOnly><AdminInner /></Protected>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

function LoginRoute() {
  const { user, loading } = useAuth()
  if (loading) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>
  return user ? <Navigate to="/" replace /> : <Login />
}

function AdminInner() {
  return <Admin />
}
