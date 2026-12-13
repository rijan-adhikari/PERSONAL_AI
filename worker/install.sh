#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG_DIR="$HOME/.config/dev-rijan-ai"
ENV_FILE="$CONFIG_DIR/worker.env"
SERVICE_FILE="/etc/systemd/system/dev-rijan-ai-worker.service"
MODEL="${OLLAMA_MODEL:-qwen3:1.7b}"

echo "DEV-RIJAN AI Debian worker installer"
echo "Project: $PROJECT_DIR"
echo "Model:   $MODEL"
echo

command -v python3 >/dev/null || { echo "python3 is required"; exit 1; }
command -v ollama >/dev/null || { echo "Ollama is not installed. Install Ollama first: https://ollama.com"; exit 1; }
command -v systemctl >/dev/null || { echo "systemd is required for always-on mode"; exit 1; }

read -r -s -p "Paste the Neon connection string (input hidden): " DATABASE_URL
echo
[[ "$DATABASE_URL" == postgresql://* || "$DATABASE_URL" == postgres://* ]] || { echo "That does not look like a PostgreSQL URL."; exit 1; }

mkdir -p "$CONFIG_DIR"
chmod 700 "$CONFIG_DIR"
{
  printf 'DATABASE_URL=%s\n' "$DATABASE_URL"
  printf 'OLLAMA_BASE_URL=http://127.0.0.1:11434\n'
  printf 'OLLAMA_MODEL=%s\n' "$MODEL"
  printf 'WORKER_POLL_SECONDS=2\n'
  printf 'WORKER_ID=%s\n' "$(hostname)"
} > "$ENV_FILE"
chmod 600 "$ENV_FILE"
unset DATABASE_URL

python3 -m venv "$PROJECT_DIR/.venv"
"$PROJECT_DIR/.venv/bin/pip" install --upgrade pip
"$PROJECT_DIR/.venv/bin/pip" install -r "$PROJECT_DIR/worker/requirements.txt"

if ! ollama list | awk 'NR>1 {print $1}' | grep -qx "$MODEL"; then
  ollama pull "$MODEL"
fi

sudo tee "$SERVICE_FILE" >/dev/null <<UNIT
[Unit]
Description=DEV-RIJAN AI local inference worker
After=network-online.target ollama.service
Wants=network-online.target

[Service]
Type=simple
User=$(id -un)
WorkingDirectory=$PROJECT_DIR
EnvironmentFile=$ENV_FILE
ExecStart=$PROJECT_DIR/.venv/bin/python $PROJECT_DIR/worker/worker.py
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT

sudo systemctl daemon-reload
sudo systemctl enable --now dev-rijan-ai-worker
echo
echo "Worker service installed and started."
echo "Check status: sudo systemctl status dev-rijan-ai-worker"
echo "View logs:    journalctl -u dev-rijan-ai-worker -f"
