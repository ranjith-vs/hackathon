import { Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Zap, Database, ExternalLink } from 'lucide-react'

const navItems = [
  { path: '/', label: 'Agent Builder', icon: Zap },
  { path: '/registry', label: 'Agent Registry', icon: Database },
]

export default function Navbar() {
  const { pathname } = useLocation()

  return (
    <nav className="glass border-b border-vitos-border sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 group">
          <div className="relative">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-vitos-indigo to-vitos-purple flex items-center justify-center shadow-neon group-hover:shadow-neon-purple transition-all">
              <Zap size={18} className="text-white" />
            </div>
            <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-vitos-cyan rounded-full animate-pulse" />
          </div>
          <div>
            <h1 className="text-base font-bold text-gradient leading-none">Vitos</h1>
            <p className="text-[10px] text-gray-500 leading-none mt-0.5">In Parallel Universe</p>
          </div>
        </Link>

        {/* Nav items */}
        <div className="flex items-center gap-1">
          {navItems.map(({ path, label, icon: Icon }) => {
            const active = pathname === path
            return (
              <Link key={path} to={path}>
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'text-white'
                      : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="nav-active"
                      className="absolute inset-0 bg-gradient-to-r from-vitos-indigo/20 to-vitos-purple/20 border border-vitos-indigo/30 rounded-xl"
                    />
                  )}
                  <Icon size={14} className="relative z-10" />
                  <span className="relative z-10">{label}</span>
                </motion.div>
              </Link>
            )
          })}
        </div>

        {/* QuickBasket link */}
        <a
          href="http://localhost:3001"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-gray-400 hover:text-gray-200 border border-vitos-border hover:border-vitos-indigo/40 transition-all"
        >
          <div className="w-4 h-4 bg-orange-500 rounded flex items-center justify-center text-white text-[8px] font-bold">QB</div>
          QuickBasket
          <ExternalLink size={10} />
        </a>
      </div>
    </nav>
  )
}
