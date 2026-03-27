import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import AgentBuilder from './pages/AgentBuilder'
import AgentRegistry from './pages/AgentRegistry'
import ParticleBackground from './components/ParticleBackground'

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-vitos-bg relative overflow-x-hidden">
        <ParticleBackground />
        <div className="relative z-10">
          <Navbar />
          <Routes>
            <Route path="/" element={<AgentBuilder />} />
            <Route path="/registry" element={<AgentRegistry />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  )
}
