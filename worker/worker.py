import json
import os
import time
import socket
import traceback
from datetime import datetime, timezone

import psycopg
import requests
from psycopg.rows import dict_row

DATABASE_URL = os.environ["DATABASE_URL"]
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:1.7b")
POLL_SECONDS = float(os.getenv("WORKER_POLL_SECONDS", "2"))
WORKER_ID = os.getenv("WORKER_ID", socket.gethostname())

SYSTEM_PROMPT = """You are DEV-RIJAN AI, a precise personal AI assistant.
You run locally on the owner's Debian laptop. Be useful, technically accurate,
and transparent about uncertainty. Do not claim to have accessed files,
the internet, or tools unless their contents were supplied to you.
The user's personal knowledge retrieval will be added to this context later."""

def connect():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row, autocommit=False)

def heartbeat(conn):
    conn.execute("""
        INSERT INTO worker_instances (worker_id, model_id, status, last_seen)
        VALUES (%s, %s, 'online', now())
        ON CONFLICT (worker_id) DO UPDATE
        SET model_id=EXCLUDED.model_id, status='online', last_seen=now()
    """, (WORKER_ID, OLLAMA_MODEL))

def claim_job(conn):
    with conn.transaction():
        row = conn.execute("""
            SELECT id, user_id, conversation_id, request_payload
            FROM ai_jobs
            WHERE status = 'queued' AND job_type = 'chat'
            ORDER BY created_at
            FOR UPDATE SKIP LOCKED
            LIMIT 1
        """).fetchone()
        if not row:
            return None
        conn.execute("""
            UPDATE ai_jobs SET status='running',
              attempt_count=attempt_count+1, started_at=now()
            WHERE id=%s
        """, (row["id"],))
        conn.execute("""
            INSERT INTO ai_job_events (job_id,event_type,payload)
            VALUES (%s,'worker_started',%s::jsonb)
        """, (row["id"], json.dumps({"worker": WORKER_ID, "model": OLLAMA_MODEL})))
        return row

def generate(conn, job):
    history = conn.execute("""
        SELECT role, content FROM messages
        WHERE conversation_id=%s AND role IN ('user','assistant')
        ORDER BY created_at DESC LIMIT 16
    """, (job["conversation_id"],)).fetchall()
    history.reverse()
    conn.commit()
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages.extend({"role": r["role"], "content": r["content"]} for r in history)
    response = requests.post(
        f"{OLLAMA_BASE_URL}/api/chat",
        json={"model": OLLAMA_MODEL, "messages": messages, "stream": False,
              "options": {"temperature": 0.55, "num_ctx": 4096}},
        timeout=300,
    )
    response.raise_for_status()
    answer = response.json().get("message", {}).get("content", "").strip()
    if not answer:
        raise RuntimeError("Ollama returned an empty response")
    return answer

def process(conn, job):
    try:
        answer = generate(conn, job)
        with conn.transaction():
            conn.execute("""
                INSERT INTO messages (conversation_id,role,content,model_id)
                VALUES (%s,'assistant',%s,%s)
            """, (job["conversation_id"], answer, OLLAMA_MODEL))
            conn.execute("""
                UPDATE ai_jobs SET status='completed',
                  result_payload=%s::jsonb, completed_at=now(), error_message=NULL
                WHERE id=%s
            """, (json.dumps({"answer": answer, "model": OLLAMA_MODEL}), job["id"]))
            conn.execute("""
                INSERT INTO ai_job_events (job_id,event_type,payload)
                VALUES (%s,'worker_completed',%s::jsonb)
            """, (job["id"], json.dumps({"worker": WORKER_ID, "model": OLLAMA_MODEL})))
        print(f"[{datetime.now(timezone.utc).isoformat()}] completed {job['id']}")
    except Exception as exc:
        traceback.print_exc()
        with conn.transaction():
            conn.execute("""
                UPDATE ai_jobs SET status='failed', error_message=%s,
                  completed_at=now()
                WHERE id=%s
            """, (str(exc)[:2000], job["id"]))
            conn.execute("""
                INSERT INTO ai_job_events (job_id,event_type,payload)
                VALUES (%s,'worker_failed',%s::jsonb)
            """, (job["id"], json.dumps({"worker": WORKER_ID, "error": str(exc)[:1000]})))

def main():
    print(f"DEV-RIJAN AI worker online | model={OLLAMA_MODEL} | worker={WORKER_ID}")
    while True:
        try:
            with connect() as conn:
                heartbeat(conn)
                conn.commit()
                job = claim_job(conn)
                conn.commit()
                if job:
                    process(conn, job)
                else:
                    time.sleep(POLL_SECONDS)
        except KeyboardInterrupt:
            print("Worker stopping.")
            break
        except Exception:
            traceback.print_exc()
            time.sleep(max(POLL_SECONDS, 5))

if __name__ == "__main__":
    main()
