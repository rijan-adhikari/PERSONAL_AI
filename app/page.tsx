"use client";

import { useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };
export default function Home() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Checking system");
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  async function check() {
    const r = await fetch("/api/auth/session");
    const j = await r.json();
    setAuthed(Boolean(j.authenticated));
  }
  useEffect(() => { check().catch(() => setAuthed(false)); }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function login(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (!r.ok) { setError("Access denied. Check your password."); return; }
    setAuthed(true); setPassword("");
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt || busy) return;
    setInput(""); setError("");
    setMessages(m => [...m, { role: "user", content: prompt }]);
    setBusy(true); setStatus("Queueing request");
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: prompt, conversationId }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not queue request");
      setConversationId(j.conversationId);
      setStatus("Waiting for your Debian AI worker");
      let done = false;
      for (let i = 0; i < 180 && !done; i++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        const poll = await fetch("/api/jobs/" + j.jobId);
        const result = await poll.json();
        if (result.status === "completed") {
          setMessages(m => [...m, { role: "assistant", content: result.answer || "The worker completed without a text response." }]);
          done = true;
        } else if (result.status === "failed") throw new Error(result.error || "AI worker failed");
        else setStatus(result.status === "running" ? "Thinking on Debian laptop" : "Waiting for your Debian AI worker");
      }
      if (!done) throw new Error("The worker has not responded yet. Your request remains in the queue.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unexpected error"); }
    finally { setBusy(false); setStatus("Ready"); }
  }

  if (authed === null) return <main className="center"><div className="panel">INITIALIZING DEV-RIJAN AI…</div></main>;
  if (!authed) return <main className="center"><form className="login panel" onSubmit={login}><div className="brand"><span>DEV</span>-RIJAN <b>AI</b></div><p>PRIVATE INTELLIGENCE SYSTEM</p><label>Access password</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} autoFocus required/><button>Unlock workspace</button>{error && <small className="error">{error}</small>}</form></main>;

  return <main className="shell">
    <header><div className="brand"><span>DEV</span>-RIJAN <b>AI</b></div><div className="live"><i/> PRIVATE WORKSPACE</div><button className="ghost" onClick={async()=>{await fetch("/api/auth/logout",{method:"POST"});setAuthed(false);}}>Lock</button></header>
    <section className="hero"><div className="eyebrow">PERSONAL INTELLIGENCE / 001</div><h1>Your knowledge.<br/><em>One intelligence.</em></h1><p>Connected to your Debian AI core. Your conversations and personal knowledge stay under your control.</p></section>
    <section className="chat panel">
      <div className="chathead"><div><b>JARVIS CORE</b><small>LOCAL MODEL · REMOTE INTERFACE</small></div><span className="state">{busy ? "PROCESSING" : "STANDBY"}</span></div>
      <div className="messages">{messages.length === 0 && <div className="empty"><div className="orb">◉</div><b>What are we working on?</b><p>Ask about your projects, notes, documents or anything you want to reason through.</p></div>}
        {messages.map((m,i)=><div className={"message "+m.role} key={i}><small>{m.role === "user" ? "YOU" : "DEV-RIJAN AI"}</small><div>{m.content}</div></div>)}
        {busy && <div className="thinking"><i/> {status}</div>}<div ref={bottom}/>
      </div>
      <form className="composer" onSubmit={send}><textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="Message DEV-RIJAN AI…" rows={2} disabled={busy}/><button disabled={busy || !input.trim()}>{busy ? "…" : "SEND ↗"}</button></form>
      {error && <div className="error notice">{error}</div>}
    </section>
    <footer><span>DEV-RIJAN AI / PRIVATE INSTANCE</span><span>LOCAL INFERENCE · NEON MEMORY</span></footer>
  </main>;
}