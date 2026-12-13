# Debian AI worker

Run this on the Debian laptop after setting up Ollama and downloading the model.

```bash
sudo apt update
sudo apt install -y python3-venv python3-pip git
git clone https://github.com/rijan-adhikari/PERSONAL_AI.git ~/DEV-RIJAN-AI
cd ~/DEV-RIJAN-AI
python3 -m venv .venv
. .venv/bin/activate
pip install -r worker/requirements.txt
ollama pull qwen3:1.7b
```

Create `.env` from `.env.example` and set DATABASE_URL to the Neon connection string.
Keep that file private (it is gitignored). Then run:

```bash
python worker/worker.py
```

The worker claims queued jobs using PostgreSQL row locks and `SKIP LOCKED`,
calls the local Ollama API, and writes responses back to Neon. It does not expose
Ollama or any laptop port to the public internet.
