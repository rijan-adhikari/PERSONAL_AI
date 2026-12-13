# Debian AI worker

This worker runs on the Debian laptop and connects outbound to Neon. It does not expose Ollama or a laptop port to the public internet.

## Install as an always-on service

Clone the repository and run the installer:

```bash
sudo apt update
sudo apt install -y git python3-venv python3-pip
git clone https://github.com/rijan-adhikari/PERSONAL_AI.git ~/PERSONAL_AI
cd ~/PERSONAL_AI
bash worker/install.sh
```

The installer:
- asks for the Neon connection string with hidden terminal input;
- stores it in `~/.config/dev-rijan-ai/worker.env` with owner-only permissions;
- creates a Python virtual environment;
- installs the worker dependencies;
- downloads `qwen3:1.7b` if it is not already installed;
- creates and enables a systemd service so the worker starts after reboot.

Get the connection string from the Neon console for project `dev-rijan-ai-db`, database `devrijanai`, branch `main`. Do not paste it into GitHub, commit it, or share it in screenshots.

## Service management

```bash
sudo systemctl status dev-rijan-ai-worker
journalctl -u dev-rijan-ai-worker -f
sudo systemctl restart dev-rijan-ai-worker
```

The worker updates `worker_instances` in Neon. The web health endpoint reports it online when a heartbeat has been received in the last 45 seconds.

## Manual run

If you do not want systemd yet, install dependencies from the repository root and export the same environment variables before running `python worker/worker.py`.
