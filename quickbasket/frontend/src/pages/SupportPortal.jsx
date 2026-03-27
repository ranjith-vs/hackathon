/**
 * QuickBasket Support Portal
 * This page is used by support agents and is also the TARGET for the browser-use agent.
 * Designed with clear, automatable UI elements (explicit IDs for browser automation).
 */
import { useState, useEffect } from 'react'
import axios from 'axios'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Package, CheckCircle, AlertCircle, RefreshCw,
  ChevronLeft, User, Clock, Tag, CreditCard, X, Check, LogOut
} from 'lucide-react'

const QB_API = 'http://localhost:8001'

export default function SupportPortal({ onLogout }) {
  const [orders, setOrders] = useState([])
  const [filteredOrders, setFilteredOrders] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [refundDialogOpen, setRefundDialogOpen] = useState(false)
  const [refundReason, setRefundReason] = useState('')
  const [processing, setProcessing] = useState(false)
  const [successRefund, setSuccessRefund] = useState(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)

  useEffect(() => {
    axios.get(`${QB_API}/api/orders`).then(res => {
      setOrders(res.data)
      setFilteredOrders(res.data)
    })
  }, [])

  // Refetch after refund
  const refetchOrders = () => {
    axios.get(`${QB_API}/api/orders`).then(res => {
      setOrders(res.data)
      setFilteredOrders(res.data.filter(o =>
        !searchQuery || o.order_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.product.toLowerCase().includes(searchQuery.toLowerCase())
      ))
    })
  }

  const handleSearch = (e) => {
    const q = e.target.value
    setSearchQuery(q)
    if (!q) {
      setFilteredOrders(orders)
      return
    }
    setFilteredOrders(orders.filter(o =>
      o.order_id.toLowerCase().includes(q.toLowerCase()) ||
      o.product.toLowerCase().includes(q.toLowerCase()) ||
      o.customer_id.toLowerCase().includes(q.toLowerCase())
    ))
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    handleSearch({ target: { value: searchQuery } })
  }

  const selectOrder = (order) => {
    setSelectedOrder(order)
    setSuccessRefund(null)
    setError('')
  }

  const openRefundDialog = () => {
    setRefundReason('Customer requested refund')
    setRefundDialogOpen(true)
  }

  const processRefund = async () => {
    if (!selectedOrder || !refundReason) return
    setProcessing(true)
    setError('')
    try {
      const res = await axios.post(`${QB_API}/api/refunds`, {
        order_id: selectedOrder.order_id,
        reason: refundReason,
        amount: selectedOrder.amount,
        agent_name: 'Support Agent'
      })
      setSuccessRefund(res.data)
      setRefundDialogOpen(false)
      setToast({ type: 'success', message: `Refund ₹${selectedOrder.amount.toLocaleString('en-IN')} processed for ${selectedOrder.order_id}` })
      setTimeout(() => setToast(null), 5000)
      refetchOrders()
      // Update selected order
      setSelectedOrder(prev => ({ ...prev, refund_status: 'Refunded', refund_eligible: false }))
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to process refund')
    } finally {
      setProcessing(false)
    }
  }

  const getStatusBadge = (status) => {
    const map = {
      Delivered: 'bg-green-100 text-green-700 border-green-200',
      'In Transit': 'bg-blue-100 text-blue-700 border-blue-200',
      Cancelled: 'bg-red-100 text-red-700 border-red-200',
    }
    return map[status] || 'bg-gray-100 text-gray-700 border-gray-200'
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-slate-700 to-slate-900 rounded-lg flex items-center justify-center text-white font-bold text-sm">
              QB
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">QuickBasket Support Portal</h1>
              <p className="text-xs text-gray-500">Internal — Support Team Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center">
              <User size={14} className="text-slate-600" />
            </div>
            <span className="text-sm font-medium text-gray-700 hidden sm:block">Support Agent</span>
            {onLogout && (
              <button
                onClick={onLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-red-500 border border-slate-200 hover:border-red-200 rounded-lg transition-all"
              >
                <LogOut size={13} /> Logout
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-lg text-sm font-medium ${
              toast.type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
            }`}
          >
            {toast.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Orders List */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            {/* Search */}
            <div className="p-4 border-b border-gray-100">
              <form onSubmit={handleSearchSubmit}>
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    id="order-search"
                    type="text"
                    value={searchQuery}
                    onChange={handleSearch}
                    placeholder="Search order ID or product..."
                    className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-400 bg-gray-50"
                  />
                  <button
                    id="search-btn"
                    type="submit"
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 bg-orange-500 text-white rounded-lg text-xs font-medium hover:bg-orange-600"
                  >
                    Search
                  </button>
                </div>
              </form>
            </div>

            {/* Results */}
            <div className="divide-y divide-gray-50 max-h-[calc(100vh-250px)] overflow-y-auto">
              {filteredOrders.length === 0 ? (
                <div className="p-8 text-center text-gray-400">
                  <Package size={32} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm">No orders found</p>
                </div>
              ) : (
                filteredOrders.map(order => (
                  <div
                    key={order.order_id}
                    id={`order-row-${order.order_id}`}
                    className={`order-row p-4 cursor-pointer hover:bg-orange-50 transition-colors ${
                      selectedOrder?.order_id === order.order_id ? 'bg-orange-50 border-l-4 border-orange-400' : ''
                    }`}
                    onClick={() => selectOrder(order)}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{order.image_emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm text-gray-900">{order.order_id}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${getStatusBadge(order.status)}`}>
                            {order.status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 truncate mt-0.5">{order.product}</p>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs text-gray-400">{order.customer_id}</span>
                          <span className="text-sm font-bold text-gray-800">₹{order.amount.toLocaleString('en-IN')}</span>
                        </div>
                        {order.refund_status === 'Refunded' && (
                          <span className="inline-flex items-center gap-1 text-xs text-green-600 mt-1">
                            <CheckCircle size={10} /> Refunded
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Order Details */}
        <div className="lg:col-span-3">
          {!selectedOrder ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex items-center justify-center h-64">
              <div className="text-center text-gray-400">
                <Package size={40} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium">Select an order to view details</p>
              </div>
            </div>
          ) : (
            <motion.div
              key={selectedOrder.order_id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
            >
              {/* Order Header */}
              <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <span className="text-4xl">{selectedOrder.image_emoji}</span>
                    <div>
                      <h2 className="text-lg font-bold">{selectedOrder.product}</h2>
                      <p className="text-slate-300 text-sm">{selectedOrder.order_id} · {selectedOrder.category}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold">₹{selectedOrder.amount.toLocaleString('en-IN')}</p>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs border mt-1 ${getStatusBadge(selectedOrder.status)}`}>
                      {selectedOrder.status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Details */}
              <div className="p-6">
                <div className="grid grid-cols-2 gap-4 mb-6">
                  {[
                    { icon: User, label: 'Customer', value: selectedOrder.customer_id },
                    { icon: Tag, label: 'Order Date', value: selectedOrder.order_date || '—' },
                    { icon: Clock, label: 'Delivery Date', value: selectedOrder.delivery_date || 'Pending' },
                    { icon: CreditCard, label: 'Payment', value: selectedOrder.payment_method },
                    { icon: RefreshCw, label: 'Return Window', value: `${selectedOrder.return_window_days} days` },
                    {
                      icon: selectedOrder.refund_status === 'Refunded' ? CheckCircle : RefreshCw,
                      label: 'Refund Status',
                      value: selectedOrder.refund_status || 'Not Requested'
                    },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="bg-gray-50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-gray-500 text-xs mb-1">
                        <Icon size={12} />
                        {label}
                      </div>
                      <p className="text-sm font-semibold text-gray-800">{value}</p>
                    </div>
                  ))}
                </div>

                {/* Success Message */}
                {successRefund && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4"
                  >
                    <div className="flex items-center gap-2 text-green-700 font-semibold mb-1">
                      <CheckCircle size={16} />
                      Refund Processed Successfully
                    </div>
                    <p className="text-sm text-green-600">
                      Refund ID: <span className="font-mono">{successRefund.refund_id}</span>
                    </p>
                    <p className="text-sm text-green-600">
                      Amount: ₹{successRefund.amount.toLocaleString('en-IN')} · Expected in {successRefund.expected_credit}
                    </p>
                  </motion.div>
                )}

                {/* Error */}
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 flex items-center gap-2 text-red-600 text-sm">
                    <AlertCircle size={14} />
                    {error}
                  </div>
                )}

                {/* Ineligibility Reason */}
                {!selectedOrder.refund_eligible && !successRefund && selectedOrder.ineligibility_reason && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 flex items-center gap-2 text-amber-700 text-sm">
                    <AlertCircle size={14} />
                    {selectedOrder.ineligibility_reason}
                  </div>
                )}

                {/* Refund Button */}
                {selectedOrder.refund_eligible && selectedOrder.refund_status !== 'Refunded' && !successRefund && (
                  <button
                    id="process-refund-btn"
                    onClick={openRefundDialog}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold py-3 px-6 rounded-xl flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-lg"
                  >
                    <RefreshCw size={16} />
                    Process Refund — ₹{selectedOrder.amount.toLocaleString('en-IN')}
                  </button>
                )}

                {selectedOrder.refund_status === 'Refunded' && !successRefund && (
                  <div className="w-full bg-green-50 border border-green-200 text-green-700 font-semibold py-3 px-6 rounded-xl flex items-center justify-center gap-2">
                    <CheckCircle size={16} />
                    Refund Already Processed
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Refund Confirmation Dialog */}
      <AnimatePresence>
        {refundDialogOpen && selectedOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={(e) => e.target === e.currentTarget && setRefundDialogOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              id="refund-dialog"
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-5 text-white">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">Confirm Refund</h3>
                  <button onClick={() => setRefundDialogOpen(false)} className="opacity-70 hover:opacity-100">
                    <X size={20} />
                  </button>
                </div>
                <p className="text-orange-100 text-sm mt-1">Please review before proceeding</p>
              </div>

              <div className="p-5 space-y-4">
                <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Order</span>
                    <span className="font-semibold">{selectedOrder.order_id}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Product</span>
                    <span className="font-semibold">{selectedOrder.product}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Refund Amount</span>
                    <span className="font-bold text-orange-600 text-lg">₹{selectedOrder.amount.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                  <input
                    id="refund-reason"
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
                  />
                </div>

                {error && (
                  <div className="text-red-600 text-sm flex items-center gap-2">
                    <AlertCircle size={14} />
                    {error}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setRefundDialogOpen(false)}
                    className="flex-1 py-2.5 border border-gray-200 rounded-xl text-gray-700 font-medium text-sm hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    id="confirm-refund-btn"
                    onClick={processRefund}
                    disabled={processing || !refundReason}
                    className="flex-1 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl font-semibold text-sm hover:from-orange-600 hover:to-orange-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {processing ? (
                      <>
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Processing...
                      </>
                    ) : (
                      <>
                        <Check size={16} />
                        Confirm Refund
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
