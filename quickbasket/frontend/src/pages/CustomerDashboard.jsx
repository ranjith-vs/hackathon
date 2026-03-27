import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import {
  ShoppingBag, Mic, MicOff, Phone, PhoneOff, Package,
  RefreshCw, CheckCircle, AlertCircle, Clock, Loader2,
  ChevronRight, Volume2, Zap, Brain, Globe, Bot
} from 'lucide-react'

const QB_API = 'http://localhost:8001'
const VITOS_WS = 'ws://localhost:8000/ws/voice'
const CUSTOMER_ID = 'C001'
const AGENT_ID = 'quickbasket-refund-agent'

const TIER_INFO = {
  P1: { label: 'Internal API', icon: Zap, color: 'blue' },
  P2: { label: 'Smart Script', icon: Brain, color: 'purple' },
  P3: { label: 'Browser Agent', icon: Globe, color: 'orange' },
}

export default function CustomerDashboard() {
  const [customer, setCustomer] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [callActive, setCallActive] = useState(false)
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [agentSpeaking, setAgentSpeaking] = useState(false)
  const [sessionId, setSessionId] = useState(null)
  const [events, setEvents] = useState([])
  const [tierStatus, setTierStatus] = useState({})
  const [currentStep, setCurrentStep] = useState('')
  const [callPhase, setCallPhase] = useState('idle') // idle, connecting, active, ended

  const wsRef = useRef(null)
  const recognitionRef = useRef(null)
  const eventsEndRef = useRef(null)
  const synthRef = useRef(window.speechSynthesis)
  const voiceRef = useRef(null)

  // Pick the best female voice once voices are loaded
  useEffect(() => {
    const pickVoice = () => {
      const voices = synthRef.current.getVoices()
      if (!voices.length) return

      // Priority order: sweet/natural female voices on macOS/Chrome
      const preferred = [
        'Samantha',   // macOS — warm, natural American female
        'Karen',      // macOS Australian female
        'Moira',      // macOS Irish female
        'Tessa',      // macOS South African female
        'Victoria',   // macOS female
        'Veena',      // macOS Indian female
      ]

      let picked = null
      for (const name of preferred) {
        picked = voices.find(v => v.name === name)
        if (picked) break
      }

      // Fallback: any en-US or en female voice
      if (!picked) {
        picked = voices.find(v =>
          /female/i.test(v.name) && /en[-_]?(US|GB|AU)/i.test(v.lang)
        )
      }
      // Fallback: any en female
      if (!picked) {
        picked = voices.find(v => /female/i.test(v.name))
      }
      // Fallback: any en-US
      if (!picked) {
        picked = voices.find(v => v.lang === 'en-US')
      }

      voiceRef.current = picked || null
    }

    // Voices load asynchronously on some browsers
    pickVoice()
    synthRef.current.onvoiceschanged = pickVoice
  }, [])

  // Load data
  useEffect(() => {
    Promise.all([
      axios.get(`${QB_API}/api/customers/${CUSTOMER_ID}`),
      axios.get(`${QB_API}/api/customers/${CUSTOMER_ID}/orders`),
    ]).then(([custRes, ordersRes]) => {
      setCustomer(custRes.data)
      setOrders(ordersRes.data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [callActive])

  // Auto-scroll events
  useEffect(() => {
    eventsEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [events])

  const addEvent = useCallback((event) => {
    setEvents(prev => [...prev, { ...event, id: Date.now() + Math.random() }])
  }, [])

  // Speak text using Web Speech API — sweet female voice
  const speak = useCallback((text) => {
    synthRef.current.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = 0.9     // slightly slower — warmer feel
    utterance.pitch = 1.15   // slightly higher pitch — sweeter tone
    utterance.volume = 1.0
    if (voiceRef.current) utterance.voice = voiceRef.current
    utterance.onstart = () => setAgentSpeaking(true)
    utterance.onend = () => setAgentSpeaking(false)
    synthRef.current.speak(utterance)
  }, [])

  // Setup speech recognition
  const setupRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return null

    const recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = 'en-US'

    recognition.onresult = (e) => {
      const text = Array.from(e.results).map(r => r[0].transcript).join('')
      setTranscript(text)
      if (e.results[e.results.length - 1].isFinal) {
        setTranscript('')
        addEvent({ type: 'user', text })
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'user_message', text }))
        }
      }
    }
    recognition.onend = () => setListening(false)
    recognition.onerror = () => setListening(false)
    return recognition
  }, [addEvent])

  // Handle incoming WS events
  const handleWsEvent = useCallback((data) => {
    switch (data.type) {
      case 'session_started':
        setSessionId(data.session_id)
        setCallPhase('active')
        addEvent({ type: 'agent', text: 'Hello! I\'m your QuickBasket AI assistant. How can I help you today?' })
        speak('Hello! I\'m your QuickBasket AI assistant. How can I help you today?')
        break

      case 'thinking':
        setCurrentStep(data.step)
        break

      case 'agent_message':
        setCurrentStep('')
        addEvent({ type: 'agent', text: data.text })
        if (data.should_speak) speak(data.text)
        break

      case 'tier_update':
        setTierStatus(prev => ({
          ...prev,
          [data.tier]: { status: data.status, message: data.message }
        }))
        addEvent({ type: 'tier', tier: data.tier, message: data.message, status: data.status })
        break

      case 'tier_success':
        setTierStatus(prev => ({
          ...prev,
          [data.tier]: { ...prev[data.tier], status: 'success' }
        }))
        break

      case 'browser_launched':
      case 'browser_action':
        addEvent({ type: 'browser', message: data.message })
        break

      case 'integuru_generating':
      case 'integuru_done':
        addEvent({ type: 'integuru', message: data.message })
        break

      case 'escalated':
        setCallPhase('escalated')
        addEvent({ type: 'escalated', text: data.message })
        speak(data.message)
        break

      case 'error':
        addEvent({ type: 'error', text: data.message })
        break
    }
  }, [addEvent, speak])

  // Start call
  const startCall = useCallback(() => {
    setCallPhase('connecting')
    setEvents([])
    setTierStatus({})
    setCurrentStep('')

    const ws = new WebSocket(`${VITOS_WS}/${Date.now()}`)
    wsRef.current = ws

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: 'start_session',
        agent_id: AGENT_ID,
        customer_id: CUSTOMER_ID,
      }))
    }

    ws.onmessage = (e) => {
      try {
        handleWsEvent(JSON.parse(e.data))
      } catch {}
    }

    ws.onclose = () => {
      if (callPhase !== 'ended') setCallPhase('ended')
    }

    ws.onerror = () => {
      addEvent({ type: 'error', text: 'Connection failed. Is the Vitos backend running?' })
      setCallPhase('idle')
    }

    setCallActive(true)
    const rec = setupRecognition()
    recognitionRef.current = rec
  }, [handleWsEvent, setupRecognition, addEvent])

  // End call
  const endCall = useCallback(() => {
    synthRef.current.cancel()
    recognitionRef.current?.stop()
    wsRef.current?.send(JSON.stringify({ type: 'end_session' }))
    wsRef.current?.close()
    setCallActive(false)
    setListening(false)
    setCallPhase('idle')
    setCurrentStep('')
    setTierStatus({})
  }, [])

  // Toggle mic
  const toggleMic = useCallback(() => {
    if (!recognitionRef.current) return
    if (listening) {
      recognitionRef.current.stop()
      setListening(false)
    } else {
      recognitionRef.current.start()
      setListening(true)
    }
  }, [listening])

  const getStatusColor = (status) => {
    if (status === 'success') return 'text-green-600 bg-green-50 border-green-200'
    if (status === 'failed') return 'text-red-500 bg-red-50 border-red-200'
    if (status === 'trying') return 'text-blue-600 bg-blue-50 border-blue-200'
    if (status === 'skipped') return 'text-gray-400 bg-gray-50 border-gray-200'
    return 'text-gray-600 bg-gray-50 border-gray-200'
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="animate-spin text-orange-500" size={40} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-blue-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-orange-400 to-orange-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-md">
              QB
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">QuickBasket</h1>
              <p className="text-xs text-gray-500">Shop Smarter, Live Better</p>
            </div>
          </div>
          {customer && (
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-gray-800">{customer.name}</p>
                <p className="text-xs text-orange-500">{customer.loyalty_tier} Member</p>
              </div>
              <div className="w-10 h-10 bg-gradient-to-br from-orange-400 to-red-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                {customer.initials}
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Orders Section */}
        <div className="lg:col-span-2 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-1">Your Orders</h2>
            <p className="text-gray-500 text-sm">Track and manage your recent purchases</p>
          </div>

          <div className="space-y-3">
            {orders.map((order) => (
              <motion.div
                key={order.order_id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl flex items-center justify-center text-2xl flex-shrink-0">
                    {order.image_emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-gray-900 truncate">{order.product}</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{order.order_id} · {order.category}</p>
                      </div>
                      <div className="text-right flex-shrink-0 ml-4">
                        <p className="font-bold text-gray-900">₹{order.amount.toLocaleString('en-IN')}</p>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium mt-1 ${
                          order.status === 'Delivered' ? 'bg-green-100 text-green-700' :
                          order.status === 'In Transit' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-600'
                        }`}>
                          {order.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 mt-2">
                      {order.delivery_date && (
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <Clock size={11} /> Delivered {order.delivery_date}
                        </span>
                      )}
                      {order.refund_status === 'Refunded' ? (
                        <span className="text-xs text-green-600 flex items-center gap-1 font-medium">
                          <CheckCircle size={11} /> Refunded
                        </span>
                      ) : order.refund_eligible ? (
                        <span className="text-xs text-orange-600 flex items-center gap-1">
                          <RefreshCw size={11} /> Eligible for refund
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 flex items-center gap-1">
                          <AlertCircle size={11} /> {order.ineligibility_reason || 'Not refundable'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Voice Assistant Section */}
        <div className="space-y-4">
          {/* Call Card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-6 text-white">
              <div className="flex items-center gap-2 mb-4">
                <Bot size={20} />
                <span className="font-semibold text-sm">QuickBasket AI Support</span>
              </div>

              {/* Mic button */}
              <div className="flex justify-center my-6">
                {!callActive ? (
                  <motion.button
                    onClick={startCall}
                    whileTap={{ scale: 0.95 }}
                    className="relative group"
                  >
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                      className="absolute inset-0 bg-white rounded-full opacity-20"
                    />
                    <div className="relative w-20 h-20 bg-white bg-opacity-20 backdrop-blur rounded-full flex items-center justify-center border-2 border-white border-opacity-40 hover:bg-opacity-30 transition-all">
                      <Phone size={32} className="text-white" />
                    </div>
                    <p className="text-white text-sm font-medium mt-3 text-center opacity-90">
                      {callPhase === 'connecting' ? 'Connecting...' : 'Start Call'}
                    </p>
                  </motion.button>
                ) : (
                  <div className="flex flex-col items-center gap-4">
                    {/* Mic toggle */}
                    <motion.button
                      onClick={toggleMic}
                      whileTap={{ scale: 0.95 }}
                      className="relative"
                    >
                      {listening && (
                        <motion.div
                          animate={{ scale: [1, 1.4, 1], opacity: [0.6, 0, 0.6] }}
                          transition={{ repeat: Infinity, duration: 1.5 }}
                          className="absolute inset-0 bg-white rounded-full"
                        />
                      )}
                      <div className={`relative w-16 h-16 rounded-full flex items-center justify-center border-2 border-white border-opacity-50 transition-all ${
                        listening ? 'bg-white bg-opacity-30' : 'bg-white bg-opacity-20'
                      }`}>
                        {listening ? <Mic size={24} className="text-white" /> : <MicOff size={24} className="text-white opacity-70" />}
                      </div>
                    </motion.button>

                    {/* End call */}
                    <button
                      onClick={endCall}
                      className="flex items-center gap-2 bg-red-500 bg-opacity-80 hover:bg-opacity-100 text-white px-4 py-2 rounded-full text-sm font-medium transition-all"
                    >
                      <PhoneOff size={14} />
                      End Call
                    </button>
                  </div>
                )}
              </div>

              {/* Status */}
              <div className="text-center text-sm text-white text-opacity-80">
                {callPhase === 'idle' && 'Tap to speak with AI assistant'}
                {callPhase === 'connecting' && 'Connecting to AI agent...'}
                {callPhase === 'active' && (
                  listening ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-2 h-2 bg-red-300 rounded-full animate-pulse" />
                      Listening...
                    </span>
                  ) : agentSpeaking ? (
                    <span className="flex items-center justify-center gap-2">
                      <Volume2 size={14} />
                      Agent speaking...
                    </span>
                  ) : currentStep ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 size={14} className="animate-spin" />
                      {currentStep}
                    </span>
                  ) : 'Tap mic to speak'
                )}
              </div>

              {/* Live transcript */}
              {transcript && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-3 bg-white bg-opacity-20 rounded-xl px-3 py-2 text-white text-sm text-center italic"
                >
                  "{transcript}"
                </motion.div>
              )}
            </div>

            {/* Tier Status */}
            {Object.keys(tierStatus).length > 0 && (
              <div className="p-4 border-t border-gray-50">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                  Resolution Strategy
                </p>
                <div className="space-y-2">
                  {['P1', 'P2', 'P3'].map(tier => {
                    const info = TIER_INFO[tier]
                    const status = tierStatus[tier]
                    if (!status) return null
                    const Icon = info.icon
                    return (
                      <motion.div
                        key={tier}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs ${getStatusColor(status.status)}`}
                      >
                        {status.status === 'trying' && <Loader2 size={12} className="animate-spin flex-shrink-0" />}
                        {status.status === 'success' && <CheckCircle size={12} className="flex-shrink-0" />}
                        {status.status === 'failed' && <AlertCircle size={12} className="flex-shrink-0" />}
                        {status.status === 'skipped' && <ChevronRight size={12} className="flex-shrink-0" />}
                        <div>
                          <span className="font-semibold">{tier}: {info.label}</span>
                          <p className="opacity-80 text-xs">{status.message}</p>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Conversation */}
          {events.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
              <div className="p-4 border-b border-gray-50 flex items-center justify-between">
                <h3 className="font-semibold text-gray-800 text-sm">Conversation</h3>
                <span className="text-xs text-gray-400">{events.length} events</span>
              </div>
              <div className="p-4 space-y-3 max-h-80 overflow-y-auto scrollbar-thin">
                <AnimatePresence>
                  {events.map((event) => (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      {event.type === 'user' && (
                        <div className="flex justify-end">
                          <div className="bg-orange-500 text-white rounded-2xl rounded-tr-sm px-3 py-2 text-sm max-w-[85%]">
                            {event.text}
                          </div>
                        </div>
                      )}
                      {event.type === 'agent' && (
                        <div className="flex items-start gap-2">
                          <div className="w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                            <Bot size={12} className="text-gray-600" />
                          </div>
                          <div className="bg-gray-50 rounded-2xl rounded-tl-sm px-3 py-2 text-sm text-gray-700 max-w-[85%]">
                            {event.text}
                          </div>
                        </div>
                      )}
                      {event.type === 'tier' && (
                        <div className="flex items-center gap-2 text-xs text-gray-500 py-1">
                          <div className="flex-1 h-px bg-gray-100" />
                          <span className={`px-2 py-0.5 rounded-full border ${getStatusColor(event.status)}`}>
                            {event.tier}: {event.message}
                          </span>
                          <div className="flex-1 h-px bg-gray-100" />
                        </div>
                      )}
                      {event.type === 'browser' && (
                        <div className="flex items-center gap-2 text-xs text-purple-600 bg-purple-50 rounded-lg px-3 py-2">
                          <Globe size={12} className="flex-shrink-0" />
                          {event.message}
                        </div>
                      )}
                      {event.type === 'integuru' && (
                        <div className="flex items-center gap-2 text-xs text-indigo-600 bg-indigo-50 rounded-lg px-3 py-2">
                          <Brain size={12} className="flex-shrink-0" />
                          {event.message}
                        </div>
                      )}
                      {(event.type === 'error' || event.type === 'escalated') && (
                        <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
                          <AlertCircle size={12} className="flex-shrink-0" />
                          {event.text || event.message}
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
                <div ref={eventsEndRef} />
              </div>
            </div>
          )}

          {/* Quick help */}
          {!callActive && (
            <div className="bg-orange-50 rounded-2xl border border-orange-100 p-4">
              <p className="text-xs font-semibold text-orange-700 mb-2">Try asking:</p>
              <div className="space-y-1">
                {[
                  '"I want a refund for order QB-1001"',
                  '"What\'s my order status?"',
                  '"Help me return my Nike shoes"',
                ].map((hint, i) => (
                  <p key={i} className="text-xs text-orange-600 italic">{hint}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
