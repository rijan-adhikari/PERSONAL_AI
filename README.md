# DEV-RIJAN AI

A private personal AI workspace: Vercel hosts the global web interface, Neon stores conversations and knowledge metadata, and a Debian laptop runs local inference through Ollama.

## Architecture

- **Web:** Next.js App Router deployed on Vercel
- **Database:** Neon PostgreSQL with pgvector
- **Inference:** Ollama running on the Debian laptop
- **Worker:** Python process polls Neon for jobs using PostgreSQL row locks
- **Access:** Single-owner password login with signed, HTTP-only session cookie

## Current features

- Password-gated workspace
- Chat request queue in Neon
- Job status polling from the browser
- Debian worker using local Ollama
- Health endpoint for database connectivity

## Environment variables

Web deployment (Vercel):
- `DATABASE_URL` — Neon connection string (server-side only)
- `APP_PASSWORD` — owner login password
- `AUTH_SECRET` — long random session-signing secret

Debian worker:
- `DATABASE_URL` — same Neon connection string
- `OLLAMA_BASE_URL` — defaults to `http://127.0.0.1:11434`
- `OLLAMA_MODEL` — defaults to `qwen3:1.7b`
- `WORKER_POLL_SECONDS` — defaults to 2

## Local web development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Debian worker

See [worker/README.md](worker/README.md).

## Roadmap

- [x] Neon schema and pgvector extension
- [x] Password-gated owner session
- [x] Chat queue and polling API
- [x] Debian Ollama worker
- [ ] Knowledge ingestion, chunking and retrieval
- [ ] Conversation history browser
- [ ] Model routing and optional cloud provider
- [ ] Voice interface

Never commit environment files, database URLs, API keys or private documents. The repository should be private because this application is intended for personal use.
