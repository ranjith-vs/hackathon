"""
QuickBasket Mock Support Portal API
Runs on port 8001
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta
import random

app = FastAPI(title="QuickBasket API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Mock Data ────────────────────────────────────────────────────────────────

CUSTOMERS = {
    "C001": {
        "id": "C001",
        "name": "Ranjith",
        "email": "ranjith@email.com",
        "phone": "+91 98765 43210",
        "initials": "RK",
        "loyalty_tier": "Gold",
        "member_since": "2021-06-15",
    },
    "C002": {
        "id": "C002",
        "name": "Priya Sharma",
        "email": "priya.sharma@email.com",
        "phone": "+91 87654 32109",
        "initials": "PS",
        "loyalty_tier": "Silver",
        "member_since": "2022-03-20",
    },
}

ORDERS = {
    "QB-1001": {
        "order_id": "QB-1001",
        "customer_id": "C001",
        "product": "Nike Air Max 270",
        "category": "Footwear",
        "amount": 7999,
        "status": "Delivered",
        "delivery_date": (datetime.now() - timedelta(days=3)).strftime("%Y-%m-%d"),
        "order_date": (datetime.now() - timedelta(days=8)).strftime("%Y-%m-%d"),
        "refund_eligible": True,
        "refund_status": None,
        "image_emoji": "👟",
        "return_window_days": 15,
        "ineligibility_reason": None,
        "payment_method": "Credit Card",
    },
    "QB-1002": {
        "order_id": "QB-1002",
        "customer_id": "C001",
        "product": "Apple AirPods Pro",
        "category": "Electronics",
        "amount": 24999,
        "status": "In Transit",
        "delivery_date": None,
        "order_date": (datetime.now() - timedelta(days=2)).strftime("%Y-%m-%d"),
        "refund_eligible": False,
        "refund_status": None,
        "image_emoji": "🎧",
        "return_window_days": 10,
        "ineligibility_reason": "Order is still in transit",
        "payment_method": "UPI",
    },
    "QB-1003": {
        "order_id": "QB-1003",
        "customer_id": "C001",
        "product": "Samsung 27\" Monitor",
        "category": "Electronics",
        "amount": 18499,
        "status": "Delivered",
        "delivery_date": (datetime.now() - timedelta(days=8)).strftime("%Y-%m-%d"),
        "order_date": (datetime.now() - timedelta(days=12)).strftime("%Y-%m-%d"),
        "refund_eligible": True,
        "refund_status": None,
        "image_emoji": "🖥️",
        "return_window_days": 10,
        "ineligibility_reason": None,
        "payment_method": "Net Banking",
    },
    "QB-1004": {
        "order_id": "QB-1004",
        "customer_id": "C002",
        "product": "Bosch Coffee Maker",
        "category": "Appliances",
        "amount": 4299,
        "status": "Delivered",
        "delivery_date": (datetime.now() - timedelta(days=22)).strftime("%Y-%m-%d"),
        "order_date": (datetime.now() - timedelta(days=26)).strftime("%Y-%m-%d"),
        "refund_eligible": False,
        "refund_status": None,
        "image_emoji": "☕",
        "return_window_days": 10,
        "ineligibility_reason": "Return window has expired (22 days since delivery)",
        "payment_method": "Cash on Delivery",
    },
    "QB-1005": {
        "order_id": "QB-1005",
        "customer_id": "C002",
        "product": "Levi's 511 Slim Jeans",
        "category": "Clothing",
        "amount": 2999,
        "status": "Delivered",
        "delivery_date": (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d"),
        "order_date": (datetime.now() - timedelta(days=5)).strftime("%Y-%m-%d"),
        "refund_eligible": True,
        "refund_status": None,
        "image_emoji": "👖",
        "return_window_days": 15,
        "ineligibility_reason": None,
        "payment_method": "UPI",
    },
}

REFUNDS = {}

# ─── Endpoints ────────────────────────────────────────────────────────────────

# ─── Auth ─────────────────────────────────────────────────────────────────────

SUPPORT_CREDENTIALS = {
    "support@quickbasket.com": "QB@support123",
}

class LoginRequest(BaseModel):
    username: str
    password: str

@app.post("/api/auth/login")
def login(request: LoginRequest):
    expected = SUPPORT_CREDENTIALS.get(request.username)
    if not expected or expected != request.password:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    return {
        "success": True,
        "token": "qb-support-session-token",
        "user": {"username": request.username, "role": "support_agent", "name": "Support Agent"},
    }

@app.get("/api/auth/verify")
def verify_token(token: str = ""):
    if token == "qb-support-session-token":
        return {"valid": True, "user": {"username": "support@quickbasket.com", "role": "support_agent"}}
    raise HTTPException(status_code=401, detail="Invalid token")


# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "QuickBasket API", "port": 8001}

@app.get("/api/orders")
def list_orders():
    return list(ORDERS.values())

@app.get("/api/orders/{order_id}")
def get_order(order_id: str):
    order_id = order_id.upper()
    if order_id not in ORDERS:
        raise HTTPException(status_code=404, detail=f"Order {order_id} not found")
    order = ORDERS[order_id].copy()
    order["customer"] = CUSTOMERS.get(order["customer_id"])
    return order

@app.get("/api/customers/{customer_id}")
def get_customer(customer_id: str):
    if customer_id not in CUSTOMERS:
        raise HTTPException(status_code=404, detail="Customer not found")
    return CUSTOMERS[customer_id]

@app.get("/api/customers/{customer_id}/orders")
def get_customer_orders(customer_id: str):
    orders = [o for o in ORDERS.values() if o["customer_id"] == customer_id]
    return orders

@app.get("/api/refunds")
def list_refunds():
    return list(REFUNDS.values())


# ─── P1 Direct API (intentionally "unavailable" to force browser agent demo) ─

class DirectRefundRequest(BaseModel):
    order_id: str
    reason: str
    amount: Optional[float] = None

@app.post("/api/refunds/direct")
def process_refund_direct(request: DirectRefundRequest):
    """
    P1 endpoint — simulates an internal API that is temporarily unavailable.
    This forces fallthrough to P3 browser agent for demo purposes.
    """
    raise HTTPException(
        status_code=503,
        detail="Refund API is temporarily unavailable. Please use alternative channel."
    )


# ─── Support Portal API (used by browser agent via QuickBasket support portal UI) ─

class RefundRequest(BaseModel):
    order_id: str
    reason: str
    amount: Optional[float] = None
    agent_name: Optional[str] = "Support Agent"

@app.post("/api/refunds")
def process_refund(request: RefundRequest):
    order_id = request.order_id.upper()
    if order_id not in ORDERS:
        raise HTTPException(status_code=404, detail="Order not found")

    order = ORDERS[order_id]
    if not order["refund_eligible"]:
        raise HTTPException(
            status_code=400,
            detail=f"Order not eligible for refund: {order['ineligibility_reason']}"
        )

    if order["refund_status"] == "Refunded":
        raise HTTPException(status_code=400, detail="Refund already processed for this order")

    refund_id = f"RF-{order_id}-{int(datetime.now().timestamp())}"

    # Determine timeline based on payment method
    timelines = {
        "Credit Card": "5-7 business days",
        "Debit Card": "5-7 business days",
        "UPI": "3-5 business days",
        "Net Banking": "3-5 business days",
        "Cash on Delivery": "7-10 business days",
        "QuickBasket Wallet": "Instant",
    }
    payment_method = order.get("payment_method", "Credit Card")
    timeline = timelines.get(payment_method, "5-7 business days")

    refund = {
        "refund_id": refund_id,
        "order_id": order_id,
        "product": order["product"],
        "amount": request.amount or order["amount"],
        "reason": request.reason,
        "status": "Processed",
        "payment_method": payment_method,
        "expected_credit": timeline,
        "processed_by": request.agent_name,
        "processed_at": datetime.now().isoformat(),
    }

    REFUNDS[refund_id] = refund
    ORDERS[order_id]["refund_status"] = "Refunded"
    ORDERS[order_id]["refund_eligible"] = False

    return refund
