import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import {
  Database, Bot, Wrench, Zap, Globe, Brain, CheckCircle,
  Trash2, RefreshCw, ChevronRight, Clock, Activity,
  Code2, Eye, ExternalLink, AlertCircle, Loader2, Play
} from 'lucide-react'

const VITOS_API = 'http://localhost:8000'

const TIER_COLORS = {
  P1: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  P2: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
  P3: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
}

export default function AgentRegistry() {
  const [agents, setAgents] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedAgent, setSelectedAgent] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [error, setError] = useState('')
  const [viewJson, setViewJson] = useState(false)

  const fetchAgents = () => {
    setLoading(true)
    axios.get(`${VITOS_API}/api/agents`)
      .then(res => {
        setAgents(res.data)
        if (res.data.length > 0 && !selectedAgent) {
          setSelectedAgent(res.data[0])
        }
      })
      .catch(() => setError('Failed to load agents. Is the Vitos backend running?'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchAgents() }, [])

  const deleteAgent = async (agentId) => {
    if (!window.confirm('Delete this agent?')) return
    setDeleting(agentId)
    try {
      await axios.delete(`${VITOS_API}/api/agents/${agentId}`)
      setAgents(prev => prev.filter(a => a.id !== agentId))
      if (selectedAgent?.id === agentId) setSelectedAgent(null)
    } catch {
      setError('Failed to delete agent')
    } finally {
      setDeleting(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3 text-gray-400">
          <Loader2 className="animate-spin" size={20} />
          <span>Loading agent registry...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen py-10 px-6">
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-8"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-vitos-purple/20 to-vitos-indigo/20 border border-vitos-purple/20 flex items-center justify-center">
              <Database size={22} className="text-vitos-purple" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gradient">Agent Registry</h1>
              <p className="text-gray-500 text-sm">{agents.length} agents deployed</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={fetchAgents}
              className="p-2 rounded-xl glass text-gray-400 hover:text-gray-200 transition-colors"
            >
              <RefreshCw size={16} />
            </button>
            <a
              href="/"
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-vitos-indigo to-vitos-purple text-white text-sm font-medium shadow-neon"
            >
              <Zap size={14} />
              Build New Agent
            </a>
          </div>
        </motion.div>

        {error && (
          <div className="glass rounded-xl p-4 mb-6 flex items-center gap-3 border-red-500/20">
            <AlertCircle size={16} className="text-red-400" />
            <p className="text-sm text-red-300">{error}</p>
          </div>
        )}

        {agents.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="glass rounded-2xl p-16 text-center"
          >
            <Bot size={48} className="text-gray-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-300 mb-2">No agents yet</h3>
            <p className="text-gray-500 mb-6">Build your first agent to get started</p>
            <a
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-vitos-indigo to-vitos-purple text-white font-medium shadow-neon"
            >
              <Zap size={16} />
              Build an Agent
            </a>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Agent List */}
            <div className="lg:col-span-2 space-y-2">
              <AnimatePresence>
                {agents.map((agent, i) => (
                  <motion.div
                    key={agent.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => { setSelectedAgent(agent); setViewJson(false) }}
                    className={`glass rounded-2xl p-4 cursor-pointer transition-all hover:border-vitos-indigo/30 ${
                      selectedAgent?.id === agent.id
                        ? 'border-vitos-indigo/40 shadow-neon'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                        style={{ backgroundColor: `${agent.color || '#6366f1'}15` }}
                      >
                        {agent.icon || '🤖'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-white text-sm truncate">{agent.name}</h3>
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 ml-2 ${
                            agent.status === 'active' ? 'bg-vitos-green' : 'bg-gray-500'
                          }`} />
                        </div>
                        <p className="text-xs text-gray-500 truncate mt-0.5">{agent.description}</p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="text-[10px] text-gray-600 font-mono">{agent.id}</span>
                          {agent.tools?.length > 0 && (
                            <span className="text-[10px] text-gray-600">{agent.tools.length} tools</span>
                          )}
                          {agent.integuru_scripts && Object.keys(agent.integuru_scripts).length > 0 && (
                            <span className="text-[10px] text-vitos-purple font-medium">P2 ready</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Agent Detail */}
            <div className="lg:col-span-3">
              <AnimatePresence mode="wait">
                {selectedAgent ? (
                  <motion.div
                    key={selectedAgent.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="glass rounded-2xl overflow-hidden"
                  >
                    {/* Header */}
                    <div className="bg-gradient-to-r from-vitos-indigo/10 to-vitos-purple/10 border-b border-vitos-border p-5">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
                            style={{ backgroundColor: `${selectedAgent.color || '#6366f1'}20` }}
                          >
                            {selectedAgent.icon || '🤖'}
                          </div>
                          <div>
                            <h2 className="text-lg font-bold text-white">{selectedAgent.name}</h2>
                            <p className="text-xs text-gray-500 font-mono">{selectedAgent.id} · v{selectedAgent.version || '1.0.0'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setViewJson(!viewJson)}
                            className="p-2 rounded-lg border border-vitos-border text-gray-400 hover:text-gray-200 hover:border-vitos-indigo/30 transition-all text-xs"
                          >
                            {viewJson ? <Eye size={14} /> : <Code2 size={14} />}
                          </button>
                          <button
                            onClick={() => deleteAgent(selectedAgent.id)}
                            disabled={deleting === selectedAgent.id}
                            className="p-2 rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-all"
                          >
                            {deleting === selectedAgent.id
                              ? <Loader2 size={14} className="animate-spin" />
                              : <Trash2 size={14} />
                            }
                          </button>
                        </div>
                      </div>
                    </div>

                    {viewJson ? (
                      <pre className="p-5 text-xs text-gray-300 font-mono overflow-auto max-h-[500px] leading-relaxed">
                        {JSON.stringify(selectedAgent, null, 2)}
                      </pre>
                    ) : (
                      <div className="p-5 space-y-5">
                        {/* Status badges */}
                        <div className="flex flex-wrap gap-2">
                          <span className="flex items-center gap-1.5 px-2.5 py-1 bg-vitos-green/10 border border-vitos-green/20 text-vitos-green rounded-lg text-xs font-medium">
                            <Activity size={10} />
                            {selectedAgent.status || 'active'}
                          </span>
                          {selectedAgent.platform && (
                            <span className="px-2.5 py-1 bg-orange-500/10 border border-orange-500/20 text-orange-300 rounded-lg text-xs">
                              {selectedAgent.platform}
                            </span>
                          )}
                          {selectedAgent.confirmation_required && (
                            <span className="px-2.5 py-1 bg-yellow-500/10 border border-yellow-500/20 text-yellow-300 rounded-lg text-xs">
                              Confirmation required
                            </span>
                          )}
                          {Object.keys(selectedAgent.integuru_scripts || {}).length > 0 && (
                            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-purple-500/10 border border-purple-500/20 text-purple-300 rounded-lg text-xs">
                              <Brain size={10} />
                              P2 script available
                            </span>
                          )}
                        </div>

                        {/* Description */}
                        <p className="text-sm text-gray-300 leading-relaxed">{selectedAgent.description}</p>

                        {/* Created */}
                        {selectedAgent.created_at && (
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <Clock size={11} />
                            Created {new Date(selectedAgent.created_at).toLocaleDateString()}
                          </div>
                        )}

                        {/* Intents */}
                        {selectedAgent.trigger_intents?.length > 0 && (
                          <div>
                            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Trigger Intents</p>
                            <div className="flex flex-wrap gap-1.5">
                              {selectedAgent.trigger_intents.map(intent => (
                                <span key={intent} className="px-2 py-0.5 bg-vitos-indigo/10 border border-vitos-indigo/20 text-vitos-cyan rounded-lg text-xs">
                                  {intent}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Tools */}
                        {selectedAgent.tools?.length > 0 && (
                          <div>
                            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Tools</p>
                            <div className="space-y-2">
                              {selectedAgent.tools.map(tool => (
                                <div
                                  key={tool.id || tool.name}
                                  className="bg-vitos-bg/50 rounded-xl p-3 border border-vitos-border"
                                >
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="text-sm font-mono text-gray-200 font-medium">{tool.name || tool.id}</span>
                                    <div className="flex items-center gap-1.5">
                                      {tool.tier && tool.tier.split('_').map(t => (
                                        <span key={t} className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${TIER_COLORS[t] || TIER_COLORS.P1}`}>
                                          {t}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                  <p className="text-xs text-gray-400">{tool.description}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Browser config */}
                        {selectedAgent.browser_agent_config?.enabled && (
                          <div className="bg-orange-500/5 border border-orange-500/20 rounded-xl p-3">
                            <div className="flex items-center gap-2 mb-1">
                              <Globe size={12} className="text-orange-400" />
                              <span className="text-xs font-semibold text-orange-300">Browser Agent (P3)</span>
                            </div>
                            <p className="text-xs text-gray-400 font-mono">
                              {selectedAgent.browser_agent_config.target_url}
                            </p>
                            {selectedAgent.browser_agent_config.har_capture && (
                              <p className="text-[10px] text-orange-400/70 mt-1">HAR capture enabled → auto-generates P2 script</p>
                            )}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex gap-3 pt-2 border-t border-vitos-border">
                          <a
                            href="http://localhost:3001"
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-2 px-4 py-2 text-xs rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-300 hover:bg-orange-500/20 transition-all font-medium"
                          >
                            <ExternalLink size={11} />
                            Test on QuickBasket
                          </a>
                        </div>
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="glass rounded-2xl p-16 text-center"
                  >
                    <ChevronRight size={32} className="text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-500">Select an agent to view details</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
