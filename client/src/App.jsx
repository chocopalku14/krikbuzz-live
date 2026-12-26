import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status });
  return data;
}

const loadSession = () => { try { return JSON.parse(localStorage.getItem('kb_session')) || null; } catch { return null; } };
const saveSession = (s) => {
  try { if (s) localStorage.setItem('kb_session', JSON.stringify(s)); else localStorage.removeItem('kb_session'); } catch { /* storage unavailable */ }
};

function AuthForm({ onDone }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = mode === 'signup' ? form : { email: form.email, password: form.password };
      const data = await api(`/auth/${mode}`, { method: 'POST', body: payload });
      onDone({ token: data.token, user: data.user });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>{mode === 'login' ? 'Log in to predict and chat' : 'Create your account'}</h2>
      {mode === 'signup' && (
        <label>Name<input value={form.name} onChange={set('name')} required autoComplete="name" /></label>
      )}
      <label>Email<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
      <label>Password<input type="password" value={form.password} onChange={set('password')} required minLength={6}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Sign up'}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
      </div>
    </form>
  );
}

function Scoreboard({ last, status }) {
  if (!last) return <section className="card"><p>Waiting for the first ball…</p></section>;
  const s = last.score;
  return (
    <section className="card" aria-label="Scoreboard">
      <p className="muted">{last.battingTeam} batting · Innings {last.innings} · <span className={`pill ${status}`}>{status}</span></p>
      <p className="big" aria-live="polite">{s.runs}/{s.wickets} <small>({s.overs} ov)</small></p>
      <p className="muted">Run rate {Number(s.runRate).toFixed(2)}</p>
    </section>
  );
}

const chip = (b) => (b.wicket ? 'W' : b.extra === 'wide' ? 'Wd' : b.extra === 'noball' ? 'Nb' : String(b.runs));

function Feed({ balls }) {
  return (
    <section className="card">
      <h2>Ball by ball</h2>
      {!balls.length ? <p>No balls yet.</p> : (
        <ul className="feed" aria-live="polite">
          {[...balls].reverse().slice(0, 30).map((b) => (
            <li key={b.seq}>
              <span className={`chip c${chip(b)}`} aria-label={`result ${chip(b)}`}>{chip(b)}</span>
              <div>
                <strong>{b.over - 1}.{b.ballInOver}</strong> {b.bowler} to {b.batter}
                <div className="muted">{b.commentary || '…'}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Predict({ token, tick, onExpire }) {
  const [info, setInfo] = useState(null);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try { setInfo(await api('/matches/demo/predictions', { token })); }
    catch (e) { if (e.status === 401) onExpire(); else setMsg(e.message); }
  }, [token, onExpire]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load, tick]);

  async function pick(over, bucket) {
    setMsg('');
    try {
      await api('/matches/demo/predictions', { method: 'POST', token, body: { innings: info.innings, over, bucket } });
      setMsg(`Saved: over ${over} → ${bucket} runs`);
      load();
    } catch (e) { setMsg(e.message); }
  }

  return (
    <section className="card">
      <h2>Predict the next over</h2>
      {!info ? <p>Loading…</p> : !info.openOvers.length ? <p>No over is open right now. Wait for the next one.</p> : (
        info.openOvers.map((over) => (
          <div key={over} className="row" role="group" aria-label={`Predict runs in over ${over}`}>
            <strong>Over {over}:</strong>
            {['0-5', '6-10', '11+'].map((b) => <button key={b} onClick={() => pick(over, b)}>{b}</button>)}
          </div>
        ))
      )}
      <p aria-live="polite" className="muted">{msg}</p>
      {info && info.mine.length > 0 && (
        <p className="muted">Your latest: {info.mine.slice(-4).map((p) => `ov${p.over} ${p.bucket}${p.scored ? ` (${p.points} pts)` : ''}`).join(' · ')}</p>
      )}
    </section>
  );
}

function Leaderboard({ tick }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    const load = () => api('/matches/demo/leaderboard')
      .then((d) => { if (alive) { setRows(d.leaderboard); setError(''); } })
      .catch(() => alive && setError('Could not load the leaderboard.'));
    load();
    const t = setInterval(load, 15000);
    return () => { alive = false; clearInterval(t); };
  }, [tick]);
  return (
    <section className="card">
      <h2>Leaderboard</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows ? <p>Loading…</p> : !rows.length ? <p>No scored predictions yet.</p> : (
        <ol className="board">
          {rows.slice(0, 10).map((r) => <li key={r.userId}><span>{r.rank}. {r.name}</span><strong>{r.points} pts</strong></li>)}
        </ol>
      )}
    </section>
  );
}

function Chat({ token, messages, onExpire }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const box = useRef(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [messages]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setError('');
    try {
      await api('/matches/demo/chat', { method: 'POST', token, body: { text } });
      setText('');
    } catch (err) {
      if (err.status === 401) onExpire();
      else if (err.status === 422) setError('Your message was blocked by moderation.');
      else if (err.status === 429) setError('Slow down: 5 messages per 10 seconds.');
      else setError(err.message);
    }
  }

  return (
    <section className="card">
      <h2>Fan chat</h2>
      <ul className="chat" ref={box} aria-live="polite">
        {!messages.length && <li className="muted">No messages yet. Say hello!</li>}
        {messages.map((m) => <li key={m.id}><strong>{m.name}:</strong> {m.text}</li>)}
      </ul>
      <form onSubmit={send} className="row">
        <label style={{ flex: 1, margin: 0 }}>
          <span className="muted">Message</span>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} />
        </label>
        <button>Send</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

function Ask() {
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const Recognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

  async function ask(text, speak) {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const a = (await api('/matches/demo/ask', { method: 'POST', body: { question: text } })).answer;
      setAnswer(a);
      if (speak && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(a));
      }
    } catch (err) {
      setAnswer(err.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    ask(q, false);
  }

  function listen() {
    const r = new Recognition();
    r.lang = 'en-IN';
    r.interimResults = false;
    r.onstart = () => { setListening(true); setVoiceNote('Listening… ask your question.'); };
    r.onerror = (e) => setVoiceNote(e.error === 'not-allowed' ? 'Microphone permission was denied.' : 'I could not hear you. Please try again.');
    r.onend = () => setListening(false);
    r.onresult = (e) => {
      const t = e.results[0][0].transcript;
      setQ(t);
      setVoiceNote(`Heard: "${t}"`);
      ask(t, true);
    };
    r.start();
  }

  return (
    <section className="card">
      <h2>Ask the match</h2>
      <form onSubmit={submit} className="row">
        <label style={{ flex: 1, margin: 0 }}>
          <span className="muted">Try: Who is the top scorer?</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} />
        </label>
        <button disabled={busy}>{busy ? 'Thinking…' : 'Ask'}</button>
        {Recognition && (
          <button type="button" onClick={listen} disabled={busy || listening} aria-label="Ask with your voice">
            {listening ? 'Listening…' : '🎤 Speak'}
          </button>
        )}
      </form>
      {!Recognition && <p className="muted">Voice questions need a browser with speech recognition, such as Chrome.</p>}
      <p className="muted" aria-live="polite">{voiceNote}</p>
      <p aria-live="polite">{answer}</p>
    </section>
  );
}

export default function App() {
  const [session, setSession] = useState(loadSession);
  const [balls, setBalls] = useState([]);
  const [chat, setChat] = useState([]);
  const [status, setStatus] = useState('connecting');
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [tick, setTick] = useState(0);
  const lastSeq = useRef(0);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
      const on = () => setOnline(true);
      const off = () => setOnline(false);
      window.addEventListener('online', on);
      window.addEventListener('offline', off);
      return () => {
        window.removeEventListener('online', on);
        window.removeEventListener('offline', off);
      };
    }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [m, c] = await Promise.all([api('/matches/demo'), api('/matches/demo/chat')]);
        if (cancelled) return;
        setBalls(m.recent);
        setChat(c.messages);
        lastSeq.current = m.recent.length ? m.recent[m.recent.length - 1].seq : 0;
        setReady(true);
      } catch {
        if (!cancelled) setLoadError('Could not load the match. Please refresh the page.');
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    let ws;
    let timer;
    let closed = false;
    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      // on reconnect we send the last seq we saw, and the server replays what we missed
      ws = new WebSocket(`${proto}://${window.location.host}/ws?matchId=demo&since=${lastSeq.current}`);
      ws.onopen = () => setStatus('live');
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === 'ball') {
          lastSeq.current = Math.max(lastSeq.current, m.seq);
          setBalls((p) => [...p.filter((b) => b.seq !== m.seq), m].sort((a, b) => a.seq - b.seq).slice(-60));
        } else if (m.type === 'commentary') {
          setBalls((p) => p.map((b) => (b.seq === m.seq ? { ...b, commentary: m.text } : b)));
        } else if (m.type === 'chat') {
          setChat((p) => (p.some((x) => x.id === m.id) ? p : [...p, m].slice(-100)));
        } else if (m.type === 'over_scored') {
          setTick((t) => t + 1);
        }
      };
      ws.onclose = () => {
        if (closed) return;
        setStatus('reconnecting');
        timer = setTimeout(connect, 1000);
      };
    };
    connect();
    return () => { closed = true; clearTimeout(timer); if (ws) ws.close(); };
  }, [ready]);

  const login = (s) => { saveSession(s); setSession(s); };
  const logout = useCallback(() => { saveSession(null); setSession(null); }, []);

  return (
    <div className="app">
      <header>
        <h1>Krikbuzz Live</h1>
        {session && <div className="row"><span>{session.user.name}</span><button className="link" onClick={logout}>Log out</button></div>}
      </header>
      {!online && <p className="error" role="status">You are offline. Showing the last saved scorecard.</p>}
      {loadError && <p className="error" role="alert">{loadError}</p>}
      {!ready && !loadError && <p>Loading match…</p>}
      {ready && (
        <main>
          <Scoreboard last={balls[balls.length - 1]} status={status} />
          <Feed balls={balls} />
          {session ? <Predict token={session.token} tick={tick} onExpire={logout} /> : <AuthForm onDone={login} />}
          <Leaderboard tick={tick} />
          {session && <Chat token={session.token} messages={chat} onExpire={logout} />}
          <Ask />
        </main>
      )}
    </div>
  );
}