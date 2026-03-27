#!/bin/bash
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║         VITOS — Agents as a Service Platform                 ║"
echo "║              + QuickBasket Demo Environment                  ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Load .env
if [ -f "$ROOT/.env" ]; then
    export $(grep -v '^#' "$ROOT/.env" | xargs)
fi

if [ -z "$OPENAI_API_KEY" ] || [ "$OPENAI_API_KEY" = "your_openai_api_key_here" ]; then
    echo "⚠️  OPENAI_API_KEY not set in .env"
    echo "   Edit $ROOT/.env and add your key"
    echo ""
fi

# Install Python deps if needed
install_python_deps() {
    local dir=$1
    local name=$2
    if [ ! -d "$dir/.venv" ]; then
        echo "📦 Installing Python deps for $name..."
        cd "$dir"
        python3 -m venv .venv 2>/dev/null || true
        source .venv/bin/activate
        pip install -q -r requirements.txt
        deactivate
        cd "$ROOT"
    fi
}

# Install npm deps if needed
install_npm_deps() {
    local dir=$1
    local name=$2
    if [ ! -d "$dir/node_modules" ]; then
        echo "📦 Installing npm deps for $name..."
        cd "$dir"
        npm install --silent
        cd "$ROOT"
    fi
}

echo "🔧 Setting up dependencies..."
install_python_deps "$ROOT/quickbasket/backend" "QuickBasket Backend"
install_python_deps "$ROOT/vitos/backend" "Vitos Backend"
install_npm_deps "$ROOT/quickbasket/frontend" "QuickBasket Frontend"
install_npm_deps "$ROOT/vitos/frontend" "Vitos Frontend"

echo ""
echo "🚀 Starting all services..."
echo ""

# Start QuickBasket Backend
cd "$ROOT/quickbasket/backend"
source .venv/bin/activate 2>/dev/null || source "$ROOT/quickbasket/backend/.venv/bin/activate" 2>/dev/null || true
python -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload > "$ROOT/logs/quickbasket-backend.log" 2>&1 &
QB_BACKEND_PID=$!
deactivate 2>/dev/null || true
echo "  ✅ QuickBasket Backend  → http://localhost:8001  (PID: $QB_BACKEND_PID)"

# Start Vitos Backend
cd "$ROOT/vitos/backend"
# Add parent paths for browser-use and integuru
export PYTHONPATH="$ROOT/browser-use:$ROOT/Integuru:$PYTHONPATH"
source .venv/bin/activate 2>/dev/null || source "$ROOT/vitos/backend/.venv/bin/activate" 2>/dev/null || true
pip install -q browser-use 2>/dev/null || true  # ensure browser-use installed
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload > "$ROOT/logs/vitos-backend.log" 2>&1 &
VITOS_BACKEND_PID=$!
deactivate 2>/dev/null || true
echo "  ✅ Vitos Backend        → http://localhost:8000  (PID: $VITOS_BACKEND_PID)"

# Start QuickBasket Frontend
cd "$ROOT/quickbasket/frontend"
npm run dev > "$ROOT/logs/quickbasket-frontend.log" 2>&1 &
QB_FRONTEND_PID=$!
echo "  ✅ QuickBasket Customer  → http://localhost:3001  (PID: $QB_FRONTEND_PID)"
echo "  ✅ QuickBasket Support   → http://localhost:3001/support"

# Start Vitos Frontend
cd "$ROOT/vitos/frontend"
npm run dev > "$ROOT/logs/vitos-frontend.log" 2>&1 &
VITOS_FRONTEND_PID=$!
echo "  ✅ Vitos Platform       → http://localhost:3000  (PID: $VITOS_FRONTEND_PID)"

cd "$ROOT"

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "  🌟  VITOS PLATFORM          http://localhost:3000"
echo "      Build & manage agents"
echo ""
echo "  🛒  QUICKBASKET CUSTOMER    http://localhost:3001"
echo "      Customer voice interface"
echo ""
echo "  🎧  QUICKBASKET SUPPORT     http://localhost:3001/support"
echo "      Support portal (browser agent target)"
echo ""
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "📋 Demo Flow:"
echo "   1. Open Vitos (3000) → Build a 'Refund Agent' for QuickBasket"
echo "   2. Open QuickBasket Customer (3001) → Start voice call"
echo "   3. Say: 'I want a refund for order QB-1001'"
echo "   4. Confirm when agent asks → Watch P1→P3 execution"
echo "   5. Browser auto-opens QuickBasket Support Portal"
echo "   6. Integuru generates P2 script in background"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Save PIDs
echo "$QB_BACKEND_PID $VITOS_BACKEND_PID $QB_FRONTEND_PID $VITOS_FRONTEND_PID" > "$ROOT/.pids"

# Wait and cleanup on exit
cleanup() {
    echo ""
    echo "🛑 Stopping all services..."
    kill $QB_BACKEND_PID $VITOS_BACKEND_PID $QB_FRONTEND_PID $VITOS_FRONTEND_PID 2>/dev/null
    rm -f "$ROOT/.pids"
    echo "Done."
}
trap cleanup EXIT INT TERM

wait
