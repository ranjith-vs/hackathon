import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Zap, Send, CheckCircle, Loader2, Code2, Bot, Wrench,
  Globe, Brain, ChevronRight, Sparkles, Terminal, Eye,
  Play, RotateCcw, AlertCircle
} from 'lucide-react'

const VITOS_API = 'http://localhost:8000'

const BUILD_STEPS = [
  { icon: Brain, label: 'Analyzing requirements', color: 'text-indigo-400' },
  { icon: Wrench, label: 'Discovering tools', color: 'text-purple-400' },
  { icon: Globe, label: 'Mapping API endpoints', color: 'text-cyan-400' },
  { icon: Code2, label: 'Defining tool schemas', color: 'text-green-400' },
  { icon: Bot, label: 'Configuring browser agent', color: 'text-orange-400' },
  { icon: Terminal, label: 'Writing system prompt', color: 'text-pink-400' },
  { icon: Zap, label: 'Finalizing agent', color: 'text-yellow-400' },
]

const EXAMPLE_PROMPTS = [
  {
    title: 'Refund Agent',
    prompt: 'Create a refund agent for QuickBasket e-commerce platform. It should verify order details, check refund eligibility based on return policies, confirm with customer before processing, and handle refunds for delivered orders within the return window.',
  },
  {
    title: 'Order Tracking Agent',
    prompt: 'Build an order tracking agent for QuickBasket that can look up order status, provide estimated delivery dates, escalate to support for delayed orders, and handle customer queries about shipping.',
  },
  {
    title: 'Cancellation Agent',
    prompt: 'Create an order cancellation agent that checks if orders are eligible for cancellation (only before dispatch), processes the cancellation request, initiates refund if payment was made, and updates the customer.',
  },
]

export default function AgentBuilder() {
  const [prompt, setPrompt] = useState('')
  const [platformName, setPlatformName] = useState('QuickBasket')
  const [platformUrl, setPlatformUrl] = useState('http://localhost:3001/support')
  const [building, setBuilding] = useState(false)
  const [buildSteps, setBuildSteps] = useState([])
  const [progress, setProgress] = useState(0)
  const [builtAgent, setBuiltAgent] = useState(null)
  const [error, setError] = useState('')
  const [showConfig, setShowConfig] = useState(false)
  const [viewJson, setViewJson] = useState(false)
  const wsRef = useRef(null)
  const textareaRef = useRef(null)

  const buildAgent = () => {
    if (!prompt.trim() || building) return
    setBuilding(true)
    setBuildSteps([])
    setProgress(0)
    setBuiltAgent(null)
    setError('')

    const wsId = `build-${Date.now()}`
    const ws = new WebSocket(`${VITOS_API.replace('http', 'ws')}/ws/build/${wsId}`)
    wsRef.current = ws

    ws.onopen = () => {
      ws.send(JSON.stringify({
        prompt,
        platform_name: platformName,
        platform_url: platformUrl,
      }))
    }

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data)
      if (data.type === 'step') {
        setProgress(data.progress)
        setBuildSteps(prev => [...prev, { step: data.step, done: false }])
        // Mark previous steps done
        setBuildSteps(prev => prev.map((s, i) => i < prev.length - 1 ? { ...s, done: true } : s))
      } else if (data.type === 'complete') {
        setProgress(100)
        setBuildSteps(prev => prev.map(s => ({ ...s, done: true })))
        setBuiltAgent(data.agent)
        setBuilding(false)
      } else if (data.type === 'error') {
        setError(data.message)
        setBuilding(false)
      }
    }

    ws.onerror = () => {
      setError('Connection failed. Is the Vitos backend running on port 8000?')
      setBuilding(false)
    }
    ws.onclose = () => {
      if (building) setBuilding(false)
    }
  }

  const reset = () => {
    wsRef.current?.close()
    setBuilding(false)
    setBuildSteps([])
    setProgress(0)
    setBuiltAgent(null)
    setError('')
    setViewJson(false)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) buildAgent()
  }

  return (
    <div className="min-h-screen py-10 px-6">
      <div className="max-w-5xl mx-auto">

        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <motion.div
            animate={{ rotate: [0, 5, -5, 0] }}
            transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-vitos-indigo to-vitos-purple shadow-neon mb-5"
          >
            <Sparkles size={30} className="text-white" />
          </motion.div>
          <h1 className="text-5xl font-bold text-gradient mb-3">Agent Builder</h1>
          <p className="text-gray-400 text-lg max-w-xl mx-auto">
            Describe your support use case. Vitos will architect and deploy an intelligent agent in seconds.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Input Panel */}
          <div className="lg:col-span-2 space-y-4">

            {/* Example prompts */}
            {!building && !builtAgent && (
              <div className="flex gap-2 flex-wrap">
                {EXAMPLE_PROMPTS.map(ex => (
                  <motion.button
                    key={ex.title}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => { setPrompt(ex.prompt); textareaRef.current?.focus() }}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium glass border-vitos-border text-gray-300 hover:text-vitos-cyan hover:border-vitos-cyan/30 transition-all"
                  >
                    ✨ {ex.title}
                  </motion.button>
                ))}
              </div>
            )}

            {/* Main input */}
            <motion.div
              className="glass rounded-2xl overflow-hidden"
              animate={building ? { borderColor: ['rgba(99,102,241,0.2)', 'rgba(168,85,247,0.4)', 'rgba(99,102,241,0.2)'] } : {}}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              <div className="p-1">
                <textarea
                  ref={textareaRef}
                  value={prompt}
                  onChange={e => setPrompt(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={building}
                  placeholder="Describe the support agent you want to create...&#10;&#10;e.g. 'Create a refund agent for QuickBasket that checks order eligibility, confirms with customer, and processes refunds'"
                  className="w-full bg-transparent text-gray-100 placeholder-gray-600 text-sm leading-relaxed p-4 outline-none resize-none min-h-[140px]"
                  rows={6}
                />
              </div>

              {/* Config toggle */}
              <div className="px-4 pb-2">
                <button
                  onClick={() => setShowConfig(!showConfig)}
                  className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1 transition-colors"
                >
                  <ChevronRight size={12} className={`transition-transform ${showConfig ? 'rotate-90' : ''}`} />
                  Platform config
                </button>
                <AnimatePresence>
                  {showConfig && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden mt-2"
                    >
                      <div className="grid grid-cols-2 gap-3 pb-2">
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Platform Name</label>
                          <input
                            value={platformName}
                            onChange={e => setPlatformName(e.target.value)}
                            className="w-full bg-vitos-bg border border-vitos-border rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-vitos-indigo/50"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">Support Portal URL</label>
                          <input
                            value={platformUrl}
                            onChange={e => setPlatformUrl(e.target.value)}
                            className="w-full bg-vitos-bg border border-vitos-border rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-vitos-indigo/50"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Actions bar */}
              <div className="px-4 pb-4 flex items-center justify-between border-t border-vitos-border pt-3">
                <span className="text-xs text-gray-600">
                  {building ? 'Building agent...' : `${prompt.length} chars · ⌘+Enter to build`}
                </span>
                <div className="flex gap-2">
                  {(building || builtAgent) && (
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={reset}
                      className="flex items-center gap-2 px-3 py-2 text-xs rounded-xl border border-vitos-border text-gray-400 hover:text-gray-200 transition-colors"
                    >
                      <RotateCcw size={12} />
                      Reset
                    </motion.button>
                  )}
                  <motion.button
                    onClick={buildAgent}
                    disabled={!prompt.trim() || building}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-xl bg-gradient-to-r from-vitos-indigo to-vitos-purple text-white disabled:opacity-40 disabled:cursor-not-allowed shadow-neon hover:shadow-neon-purple transition-all"
                  >
                    {building ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Zap size={14} />
                    )}
                    {building ? 'Building...' : 'Build Agent'}
                    {!building && <Send size={12} />}
                  </motion.button>
                </div>
              </div>
            </motion.div>

            {/* Error */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass rounded-xl p-4 flex items-start gap-3 border-red-500/20"
              >
                <AlertCircle size={16} className="text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-300">{error}</p>
              </motion.div>
            )}

            {/* Build progress */}
            <AnimatePresence>
              {building && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="glass rounded-2xl p-5"
                >
                  {/* Progress bar */}
                  <div className="mb-4">
                    <div className="flex justify-between text-xs text-gray-500 mb-2">
                      <span>Building agent architecture</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="h-1.5 bg-vitos-border rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-vitos-indigo via-vitos-purple to-vitos-cyan rounded-full"
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                  </div>

                  {/* Steps */}
                  <div className="space-y-2">
                    {buildSteps.map((step, i) => {
                      const StepIcon = BUILD_STEPS[i % BUILD_STEPS.length].icon
                      const color = BUILD_STEPS[i % BUILD_STEPS.length].color
                      return (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="flex items-center gap-3 text-sm"
                        >
                          {step.done ? (
                            <CheckCircle size={14} className="text-vitos-green flex-shrink-0" />
                          ) : (
                            <Loader2 size={14} className={`animate-spin flex-shrink-0 ${color}`} />
                          )}
                          <span className={step.done ? 'text-gray-500' : 'text-gray-200'}>
                            {step.step}
                          </span>
                        </motion.div>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Built Agent Preview */}
            <AnimatePresence>
              {builtAgent && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="glass rounded-2xl overflow-hidden"
                >
                  {/* Success header */}
                  <div className="bg-gradient-to-r from-vitos-indigo/20 to-vitos-purple/20 border-b border-vitos-border p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-vitos-green/20 rounded-xl flex items-center justify-center">
                        <CheckCircle size={16} className="text-vitos-green" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">Agent Created Successfully</p>
                        <p className="text-xs text-gray-400">{builtAgent.name}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setViewJson(!viewJson)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-vitos-border text-gray-400 hover:text-gray-200 hover:border-vitos-indigo/30 transition-all"
                    >
                      {viewJson ? <Eye size={12} /> : <Code2 size={12} />}
                      {viewJson ? 'Preview' : 'View JSON'}
                    </button>
                  </div>

                  {viewJson ? (
                    <pre className="p-4 text-xs text-gray-300 font-mono overflow-auto max-h-96 leading-relaxed">
                      {JSON.stringify(builtAgent, null, 2)}
                    </pre>
                  ) : (
                    <AgentPreview agent={builtAgent} />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Info Panel */}
          <div className="space-y-4">
            <div className="glass rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-gradient mb-4">How it works</h3>
              <div className="space-y-3">
                {[
                  { step: '01', label: 'Describe', desc: 'Write your support use case in plain English' },
                  { step: '02', label: 'Architect', desc: 'GPT-4o designs the agent with tools & policies' },
                  { step: '03', label: 'Deploy', desc: 'Agent saved and ready for voice activation' },
                  { step: '04', label: 'Execute', desc: 'P1→P2→P3 fallback for guaranteed resolution' },
                ].map(({ step, label, desc }) => (
                  <div key={step} className="flex gap-3">
                    <span className="text-xs font-mono text-vitos-indigo font-bold flex-shrink-0 mt-0.5">{step}</span>
                    <div>
                      <p className="text-xs font-semibold text-gray-200">{label}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-gray-300 mb-3">Resolution Tiers</h3>
              <div className="space-y-2">
                {[
                  { tier: 'P1', label: 'Internal API', color: 'bg-blue-500/20 text-blue-300 border-blue-500/20', desc: 'Direct API call — fastest' },
                  { tier: 'P2', label: 'Smart Script', color: 'bg-purple-500/20 text-purple-300 border-purple-500/20', desc: 'Integuru-generated script' },
                  { tier: 'P3', label: 'Browser Agent', color: 'bg-orange-500/20 text-orange-300 border-orange-500/20', desc: 'browser-use automation' },
                ].map(({ tier, label, color, desc }) => (
                  <div key={tier} className="flex items-center gap-3">
                    <span className={`px-2 py-0.5 rounded-lg text-xs font-bold border ${color}`}>{tier}</span>
                    <div>
                      <p className="text-xs font-medium text-gray-300">{label}</p>
                      <p className="text-[10px] text-gray-500">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-gray-600 mt-3 border-t border-vitos-border pt-3">
                P3 auto-generates a P2 script via Integuru for faster future runs.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function AgentPreview({ agent }) {
  return (
    <div className="p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
          style={{ backgroundColor: `${agent.color}20` }}
        >
          {agent.icon || '🤖'}
        </div>
        <div>
          <h3 className="font-semibold text-white">{agent.name}</h3>
          <p className="text-xs text-gray-400">{agent.id}</p>
        </div>
        <span className="ml-auto px-2 py-0.5 bg-vitos-green/20 text-vitos-green border border-vitos-green/20 rounded-full text-xs">
          Active
        </span>
      </div>

      <p className="text-sm text-gray-300 leading-relaxed">{agent.description}</p>

      {/* Intents */}
      {agent.trigger_intents?.length > 0 && (
        <div>
          <p className="text-xs text-gray-500 mb-2">Trigger Intents</p>
          <div className="flex flex-wrap gap-1.5">
            {agent.trigger_intents.slice(0, 6).map(intent => (
              <span key={intent} className="px-2 py-0.5 bg-vitos-indigo/10 border border-vitos-indigo/20 text-vitos-cyan rounded-lg text-xs">
                {intent}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Tools */}
      {agent.tools?.length > 0 && (
        <div>
          <p className="text-xs text-gray-500 mb-2">Tools ({agent.tools.length})</p>
          <div className="space-y-1.5">
            {agent.tools.map(tool => (
              <div key={tool.id || tool.name} className="flex items-center gap-2 bg-vitos-bg/50 rounded-lg p-2">
                <Wrench size={11} className="text-vitos-purple flex-shrink-0" />
                <span className="text-xs text-gray-200 font-mono">{tool.name || tool.id}</span>
                <span className="ml-auto text-[10px] text-gray-500">{tool.type}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2 pt-2">
        <a
          href="/registry"
          className="flex items-center gap-1.5 px-4 py-2 text-xs rounded-xl bg-gradient-to-r from-vitos-indigo/20 to-vitos-purple/20 border border-vitos-indigo/30 text-vitos-cyan hover:border-vitos-cyan/40 transition-all font-medium"
        >
          <Eye size={11} />
          View in Registry
        </a>
      </div>
    </div>
  )
}
