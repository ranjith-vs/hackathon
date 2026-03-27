import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import CustomerDashboard from './pages/CustomerDashboard'
import SupportPortal from './pages/SupportPortal'
import SupportLogin from './pages/SupportLogin'
import { useState } from 'react'

function SupportRoute() {
  const [token, setToken] = useState(() => sessionStorage.getItem('qb_support_token'))

  if (!token) return <SupportLogin onLogin={(t) => { sessionStorage.setItem('qb_support_token', t); setToken(t) }} />
  return <SupportPortal onLogout={() => { sessionStorage.removeItem('qb_support_token'); setToken(null) }} />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CustomerDashboard />} />
        <Route path="/support" element={<SupportRoute />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}
