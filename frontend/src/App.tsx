import React, { useState, useEffect, useRef } from 'react';
import {
  Terminal, Send, Bot, Play, AlertTriangle, Loader2, Lock, Unlock,
  Download, Copy, Check, Layers, History, Trash2, Eye, RefreshCw
} from 'lucide-react';

const BACKEND_URL = 'https://ai-recher.onrender.com';

type ActiveTab = 'agent' | 'master_prompt' | 'history' | 'console' | 'ai_chat' | 'api_slots';
interface HistoryItem { id: string; targetUrl: string; masterPrompt: string; actionsCount: number; engineUsed: string; createdAt: string; }
type Log = { id: string; time: string; stage: string; message: string; type: string };

const C = { bg: '#0b0a1a', card: '#15132b', line: '#2e2a55', accent: '#8b5cf6', text: '#f5f3ff', muted: '#a5a1c9', cyan: '#22d3ee', ok: '#34d399', bad: '#fb7185', warn: '#fbbf24' };
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 16 };
const box: React.CSSProperties = { background: C.bg, border: `1px solid ${C.line}`, borderRadius: 10, padding: 12 };
const field: React.CSSProperties = { ...box, width: '100%', color: C.text, outline: 'none', boxSizing: 'border-box' };
const btn: React.CSSProperties = { background: 'linear-gradient(135deg,#8b5cf6,#6366f1)', color: '#fff', padding: '10px 14px', borderRadius: 10, border: 'none', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 };
const ghost: React.CSSProperties = { ...btn, background: C.line };
const danger: React.CSSProperties = { ...btn, background: '#881337' };
const row: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center' };
const col: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
const small: React.CSSProperties = { fontSize: '0.78rem', color: C.muted };
const BN: Record<string, string> = { goto: 'পেজ খুলছে', click: 'বাটনে ক্লিক করছে', type: 'ফর্মে লিখছে', text: 'পেজের লেখা পড়ছে', snapshot: 'পেজের অবস্থা দেখছে', scroll: 'স্ক্রল করছে', waitForSelector: 'লোড হওয়ার অপেক্ষা করছে', back: 'আগের পেজে যাচ্ছে' };
const explain = (act: any) => act.commands?.length
  ? act.commands.map((c: any) => `${BN[c.method] || c.method}${c.url ? ` (${c.url})` : ''}`).join(' → ')
  : act.tool?.includes('scraper') ? 'পেজ থেকে তথ্য সংগ্রহ করছে' : 'কাজ করছে';
const loadLogs = (): Log[] => {
  try {
    const saved = localStorage.getItem('ai_engine_logs');
    if (saved) return JSON.parse(saved);
  } catch { /* ignore broken storage */ }
  return [{ id: '1', time: new Date().toLocaleTimeString(), stage: 'SYSTEM', message: 'Platform Ready.', type: 'success' }];
};
const words = (t: string) => (t || '').trim().split(/\s+/).filter(Boolean).length;

const loadSlots = (): Record<number, { provider: string; key: string }> => {
  try {
    const saved = localStorage.getItem('ai_engine_api_slots');
    if (saved) return JSON.parse(saved);
  } catch { /* ignore broken storage */ }
  return { 1: { provider: 'Google Gemini', key: '' } };
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('agent');
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking');
  const [targetUrl, setTargetUrl] = useState('');
  const [useAuth, setUseAuth] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [profileName, setProfileName] = useState('');
  const [authDomains, setAuthDomains] = useState('');
  const [testMode, setTestMode] = useState(false);
  const [isAgentRunning, setIsAgentRunning] = useState(false);
  const [agentStatus, setAgentStatus] = useState('IDLE');
  const [agentActions, setAgentActions] = useState<any[]>([]);
  const [human, setHuman] = useState<any>(null);
  const [coverage, setCoverage] = useState<any>(null);
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [logs, setLogs] = useState<Log[]>(loadLogs);
  const [agentSteps, setAgentSteps] = useState<string[]>([]);
  const runRef = useRef('');
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!isAgentRunning) return;
    const start = Date.now();
    setSeconds(0);
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [isAgentRunning]);
  const consoleBottomRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<number | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState(1);
  const [apiSlots, setApiSlots] = useState(loadSlots);
  const [inputKey, setInputKey] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ sender: 'user' | 'ai'; text: string }[]>([{ sender: 'ai', text: 'হ্যালো! যেকোনো সাইটের লিংক দিয়ে রিসার্চ করুন—সব ফলাফল স্বয়ংক্রিয়ভাবে History ট্যাবে সেভ থাকবে।' }]);
  const [isAiReplying, setIsAiReplying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [promptText, setPromptText] = useState('# MASTER REBUILD BLUEPRINT\n\nRun an inspection or select a previous scan from the History tab.');

  const activeKey = () => apiSlots[selectedSlot]?.key || apiSlots[1]?.key || '';

  const addLog = (stage: string, message: string, type = 'info') => {
    setLogs(prev => [...prev, { id: Math.random().toString(), time: new Date().toLocaleTimeString(), stage, message, type }]);
    setTimeout(() => consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const api = async (path: string, body?: unknown, method = body ? 'POST' : 'GET') => {
    const res = await fetch(`${BACKEND_URL}${path}`, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.reply || `Request failed (${res.status})`);
    return data;
  };

  useEffect(() => {
    try { localStorage.setItem('ai_engine_logs', JSON.stringify(logs.slice(-200))); } catch { /* storage full */ }
  }, [logs]);

  const refreshConsole = async () => {
    const id = runRef.current || localStorage.getItem('ai_engine_last_run');
    try {
      await api('/api/health');
      setBackendStatus('connected');
      if (!id) return addLog('REFRESH', 'Backend চালু আছে। কোনো run নেই।', 'success');
      const s = await api(`/api/agent/status/${id}`);
      if (s.actions?.length) setAgentActions(s.actions);
      setAgentSteps(s.steps || []);
      addLog('REFRESH', `Status: ${s.status} | পদক্ষেপ: ${s.actions?.length || 0}${s.steps?.length ? ` | ${s.steps[s.steps.length - 1]}` : ''}`);
    } catch (err: any) {
      addLog('REFRESH', err.message, 'error');
    }
  };

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const data = await api('/api/history');
      if (Array.isArray(data)) setHistoryList(data);
    } catch (err: any) {
      addLog('HISTORY', err.message, 'error');
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    api('/api/health').then(() => { setBackendStatus('connected'); fetchHistory(); }).catch(() => setBackendStatus('error'));
    return () => window.clearTimeout(pollRef.current);
  }, []);

  const handleDeleteHistory = async (id: string) => {
    if (!confirm('আপনি কি এটি স্থায়ীভাবে ডিলিট করতে চান?')) return;
    try {
      await api(`/api/history/${id}`, undefined, 'DELETE');
      setHistoryList(prev => prev.filter(item => item.id !== id));
      addLog('HISTORY', 'Deleted record from Neon Database.', 'warn');
    } catch (err: any) {
      alert('Delete failed: ' + err.message);
    }
  };

  const handleDownloadMd = (content: string, siteUrl: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${siteUrl.replace(/https?:\/\//, '').replace(/[^a-z0-9]/gi, '_')}_BLUEPRINT.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fail = (message: string) => {
    setIsAgentRunning(false);
    setAgentStatus('ERROR');
    setHuman(null);
    addLog('AGENT_ERROR', message, 'error');
    alert(`Agent Error: ${message}`);
  };

  const handleStop = async () => {
    const id = runRef.current;
    if (!id) return;
    try {
      await api(`/api/agent/run/${id}`, undefined, 'DELETE');
      runRef.current = '';
      window.clearTimeout(pollRef.current);
      setIsAgentRunning(false); setAgentStatus('stopped'); setHuman(null);
      addLog('AGENT_STOPPED', 'আপনি run থামিয়েছেন।', 'warn');
    } catch (err: any) {
      alert('Stop failed: ' + err.message);
    }
  };

  const rebuildLast = async () => {
    const id = localStorage.getItem('ai_engine_last_run');
    const url = localStorage.getItem('ai_engine_last_url') || targetUrl;
    if (!id) return alert('আগের কোনো run নেই।');
    setIsAgentRunning(true); setAgentStatus('succeeded');
    try {
      const s = await api(`/api/agent/status/${id}`);
      if (s.status !== 'succeeded') throw new Error(`Run status: ${s.status}`);
      const out = await api('/api/agent/synthesize', { url, actions: s.actions || [], data: s.data || {}, apiKey: activeKey() });
      setPromptText(out.masterPrompt); setCoverage(out.coverage); fetchHistory(); setActiveTab('master_prompt');
      setIsAgentRunning(false);
    } catch (err: any) {
      fail(err.message);
    }
  };

  const handleLaunchAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUrl.trim()) return alert('অনুগ্রহ করে সাইটের লিংক দিন!');
    const url = targetUrl.trim();
    runRef.current = '';
    setIsAgentRunning(true); setAgentStatus('STARTING'); setAgentActions([]); setHuman(null); setCoverage(null); setAgentSteps([]);
    addLog('AGENT_START', `Starting Full Feature Audit for: ${url}`);

    try {
      const payload: any = { startUrl: url, testMode };
      if (useAuth) {
        if (authEmail || authPassword) payload.authCredentials = { email: authEmail, password: authPassword };
        if (profileName.trim()) payload.profileName = profileName.trim();
        payload.authDomains = authDomains.split(',').map(d => d.trim()).filter(Boolean);
        addLog('AUTH', 'Login settings attached.');
      }
      const { id } = await api('/api/agent/start', payload);
      runRef.current = id;
      localStorage.setItem('ai_engine_last_run', id);
      localStorage.setItem('ai_engine_last_url', url);
      setAgentStatus('RUNNING');
      addLog('AGENT_RUNNING', `Cloud Agent Active (ID: ${id}). Auditing...`);

      let errors = 0;
      let asked = false;
      const poll = async () => {
        let s: any;
        try {
          s = await api(`/api/agent/status/${id}`);
          errors = 0;
        } catch (err: any) {
          if (runRef.current !== id) return;
          if (++errors >= 5) return fail(err.message);
          pollRef.current = window.setTimeout(poll, 3500);
          return;
        }
        if (runRef.current !== id) return;
        setAgentStatus(s.status);
        if (s.actions?.length) setAgentActions(s.actions);
        if (s.steps?.length) setAgentSteps(s.steps);
        setHuman(s.status === 'needs_human' ? s.humanRequest || {} : null);
        if (s.status === 'needs_human' && !asked) {
          asked = true;
          addLog('HUMAN_REQUIRED', 'Paused: Website requires manual login/OTP/Verification.', 'warn');
        }
        if (['failed', 'timed_out', 'stopped'].includes(s.status)) return fail(s.error || `Stopped with status: ${s.status}`);
        if (s.status !== 'succeeded') { pollRef.current = window.setTimeout(poll, 3500); return; }

        addLog('AGENT_SUCCEEDED', 'Inspection completed! Building blueprint...', 'success');
        try {
          const out = await api('/api/agent/synthesize', { url, actions: s.actions || [], data: s.data || {}, apiKey: activeKey() });
          setPromptText(out.masterPrompt);
          setCoverage(out.coverage);
          fetchHistory();
          setActiveTab('master_prompt');
          alert(out.saved ? 'স্ক্যান সম্পন্ন এবং Neon ডাটাবেজে সেভ হয়েছে!' : 'স্ক্যান সম্পন্ন, কিন্তু History-তে সেভ হয়নি। Blueprint ডাউনলোড করে রাখুন।');
          setIsAgentRunning(false);
        } catch (err: any) {
          fail(err.message);
        }
      };
      pollRef.current = window.setTimeout(poll, 3500);
    } catch (err: any) {
      fail(err.message);
    }
  };

  const handleSendAiMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatMessages(prev => [...prev, { sender: 'user', text: msg }]);
    setChatInput('');
    setIsAiReplying(true);
    try {
      const data = await api('/api/ai/chat', { message: msg, apiKey: activeKey() });
      setChatMessages(prev => [...prev, { sender: 'ai', text: data.reply }]);
    } catch (err: any) {
      setChatMessages(prev => [...prev, { sender: 'ai', text: `⚠️ Error: ${err.message}` }]);
    } finally {
      setIsAiReplying(false);
    }
  };

  const handleSaveApiSlot = () => {
    if (!inputKey.trim()) return alert('Please enter an API Key');
    const updated = { ...apiSlots, [selectedSlot]: { provider: 'Google Gemini', key: inputKey.trim() } };
    setApiSlots(updated);
    localStorage.setItem('ai_engine_api_slots', JSON.stringify(updated));
    setInputKey('');
    alert(`Slot #${selectedSlot} saved!`);
  };

  const tabs: [ActiveTab, string][] = [
    ['agent', '🤖 Full Site Inspector'], ['master_prompt', '📄 Rebuild Blueprint'], ['history', `📜 History (${historyList.length})`],
    ['console', `📟 Live Console (${logs.length})`], ['ai_chat', '💬 AI Chat'], ['api_slots', '🔑 API Slots']
  ];
  const online = backendStatus === 'connected';

  return (
    <div style={{ maxWidth: 920, margin: '0 auto', padding: 12, color: C.text }}>
      <style>{`body{background:${C.bg}} @keyframes spin{to{transform:rotate(360deg)}} .animate-spin{animation:spin 1s linear infinite} button:disabled{opacity:.6}`}</style>

      <header style={{ ...card, ...row, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ ...btn, width: 40, height: 40, padding: 0 }}><Layers size={24} /></div>
          <div>
            <h1 style={{ fontSize: '1.1rem', margin: 0 }}>AI Site Clone Architect</h1>
            <span style={small}>Persistent Neon History & Blueprint Engine</span>
          </div>
        </div>
        <span style={{ ...small, color: online ? C.ok : C.bad, fontWeight: 600 }}>
          ● {online ? 'Neon DB: Active' : backendStatus === 'checking' ? 'Connecting API...' : 'API Offline'}
        </span>
      </header>

      <nav style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 12, marginBottom: 16 }}>
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => { setActiveTab(id); if (id === 'history') fetchHistory(); }} style={{ ...(activeTab === id ? btn : ghost), whiteSpace: 'nowrap' }}>{label}</button>
        ))}
      </nav>

      {activeTab === 'agent' && (
        <div style={col}>
          <div style={card}>
            <h3 style={{ margin: '0 0 6px', color: C.accent, display: 'flex', gap: 6 }}><Bot size={20} /> 1-by-1 Feature & Rebuild Inspector</h3>
            <p style={small}>সাইটের লিংক দিন। রোবট পেজ ও বাটন পরীক্ষা করে প্রম্পট তৈরি করবে এবং History-তে সেভ রাখবে।</p>
            <form onSubmit={handleLaunchAgent} style={col}>
              <label style={small}>Target Website URL
                <input type="url" required placeholder="https://example.com" value={targetUrl} onChange={e => setTargetUrl(e.target.value)} style={{ ...field, marginTop: 4 }} />
              </label>
              <div style={box}>
                <label style={{ ...row, cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem' }}>
                  <span style={{ display: 'flex', gap: 8 }}>{useAuth ? <Unlock size={18} color={C.ok} /> : <Lock size={18} color={C.warn} />} লগইন প্রয়োজন? (Auto-Login)</span>
                  <input type="checkbox" checked={useAuth} onChange={() => setUseAuth(!useAuth)} />
                </label>
                {useAuth && (
                  <div style={{ ...col, marginTop: 12 }}>
                    <input placeholder="Login Email / Username" value={authEmail} onChange={e => setAuthEmail(e.target.value)} style={field} />
                    <input type="password" placeholder="Login Password" value={authPassword} onChange={e => setAuthPassword(e.target.value)} style={field} />
                    <input placeholder="Saved Profile Name (ঐচ্ছিক)" value={profileName} onChange={e => setProfileName(e.target.value)} style={field} />
                    <input placeholder="SSO domains, যেমন accounts.google.com (ঐচ্ছিক)" value={authDomains} onChange={e => setAuthDomains(e.target.value)} style={field} />
                  </div>
                )}
              </div>
              <label style={{ ...box, display: 'flex', gap: 8, fontSize: '0.85rem' }}>
                <input type="checkbox" checked={testMode} onChange={() => setTestMode(!testMode)} />
                Test Mode: রোবট নিজে TEST- ডাটা বানাবে (শুধু test account-এ)
              </label>
              <button type="submit" disabled={isAgentRunning} style={btn}>
                {isAgentRunning ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
                {isAgentRunning ? 'রোবট পরীক্ষা করছে...' : 'Start Full Site Inspection'}
              </button>
            </form>
            {!isAgentRunning && <button type="button" onClick={rebuildLast} style={{ ...ghost, width: '100%', marginTop: 10 }}>শেষ স্ক্যানের Blueprint আবার বানান</button>}
            {isAgentRunning && agentStatus !== 'succeeded' && (
              <div style={{ ...row, marginTop: 12 }}>
                <span style={small}>সময়: {Math.floor(seconds / 60)} মিনিট {seconds % 60} সেকেন্ড</span>
                <button type="button" onClick={handleStop} style={danger}>Stop</button>
              </div>
            )}
            {agentStatus !== 'IDLE' && (
              <div style={{ ...box, ...row, marginTop: 14 }}>
                <span style={{ ...small, wordBreak: 'break-all' }}>Target: {targetUrl}</span>
                <b style={{ fontSize: '0.75rem', color: agentStatus === 'succeeded' ? C.ok : C.cyan }}>STATUS: {agentStatus.toUpperCase()}</b>
              </div>
            )}
          </div>

          {human && (
            <div style={{ ...card, borderColor: C.warn }}>
              <h4 style={{ color: C.warn, margin: '0 0 8px', display: 'flex', gap: 6 }}><AlertTriangle size={18} /> Verification Needed</h4>
              <p style={small}>লগইন, OTP বা ক্যাপচা শেষ করে খোলা পেজে Done চাপুন।</p>
              {human.liveURL && <a href={human.liveURL} target="_blank" rel="noreferrer" style={{ color: C.cyan }}>Live Browser খুলুন</a>}
            </div>
          )}

          {agentSteps.length > 0 && (
            <div style={{ ...card, borderColor: C.cyan }}>
              <b style={{ color: C.cyan }}>🔴 রোবট এখন যা করছে</b>
              <p>{agentSteps[agentSteps.length - 1]}</p>
            </div>
          )}

          {agentActions.length > 0 && (
            <div style={card}>
              <h4 style={{ margin: '0 0 12px', color: C.cyan }}>⚡ রোবটের পদক্ষেপসমূহ ({agentActions.length} টি):</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 350, overflowY: 'auto' }}>
                {agentActions.map((act, i) => (
                  <div key={i} style={{ ...box, fontSize: '0.8rem', wordBreak: 'break-all' }}>
                    <b style={{ color: act.status === 'error' ? C.bad : C.accent }}>ধাপ {i + 1}{act.status === 'error' ? ' (ব্যর্থ)' : ''}</b>
                    <div>{explain(act)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'master_prompt' && (
        <div style={{ ...card, ...col }}>
          <div style={row}>
            <div>
              <h3 style={{ margin: 0 }}>Full Rebuild Blueprint</h3>
              <span style={small}>Words: {words(promptText)} | Characters: {promptText.length}</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => { navigator.clipboard.writeText(promptText); setCopied(true); setTimeout(() => setCopied(false), 2000); }} style={btn}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied!' : 'Copy'}</button>
              <button onClick={() => handleDownloadMd(promptText, targetUrl || 'website')} style={ghost}><Download size={14} /> Download .MD</button>
            </div>
          </div>
          {coverage && (
            <div style={{ ...box, ...small }}>
              Features: {coverage.total} | AI matched: {coverage.matchedByAI} | Appended: {coverage.appended.length} | Unvisited: {coverage.unvisited.length}
              {coverage.unvisited.length > 0 && <div style={{ color: C.warn }}>{coverage.unvisited.join(', ')}</div>}
            </div>
          )}
          <textarea value={promptText} onChange={e => setPromptText(e.target.value)} style={{ ...field, height: 440, color: C.cyan, fontFamily: 'monospace' }} />
        </div>
      )}

      {activeTab === 'history' && (
        <div style={{ ...card, ...col }}>
          <div style={row}>
            <h3 style={{ margin: 0, display: 'flex', gap: 6, fontSize: '1rem' }}><History size={18} color={C.ok} /> Saved Analyses History (Neon DB)</h3>
            <button onClick={fetchHistory} style={ghost}><RefreshCw size={14} className={loadingHistory ? 'animate-spin' : ''} /> Refresh</button>
          </div>
          {historyList.length === 0 && <div style={{ ...box, ...small, textAlign: 'center' }}>{loadingHistory ? 'হিস্ট্রি লোড হচ্ছে...' : 'এখনো কোনো হিস্ট্রি নেই। একটি ওয়েবসাইট স্ক্যান করুন!'}</div>}
          {historyList.map(item => (
            <div key={item.id} style={{ ...box, ...col }}>
              <div style={{ wordBreak: 'break-all' }}>
                <b style={{ color: C.cyan }}>{item.targetUrl}</b>
                <div style={small}>Date: {new Date(item.createdAt).toLocaleString()} | Steps: {item.actionsCount} | Words: {words(item.masterPrompt)}</div>
              </div>
              <div style={row}>
                <button onClick={() => { setPromptText(item.masterPrompt); setTargetUrl(item.targetUrl); setCoverage(null); setActiveTab('master_prompt'); }} style={{ ...btn, flex: 1 }}><Eye size={14} /> View Prompt</button>
                <button onClick={() => handleDownloadMd(item.masterPrompt, item.targetUrl)} style={{ ...ghost, flex: 1 }}><Download size={14} /> Download .MD</button>
                <button onClick={() => handleDeleteHistory(item.id)} style={danger} aria-label="Delete"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'console' && (
        <div style={{ ...card, ...col }}>
          <div style={row}>
            <b style={{ color: C.cyan, display: 'flex', gap: 6 }}><Terminal size={18} /> Real-Time Telemetry Feed</b>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={refreshConsole} style={ghost}><RefreshCw size={14} /> Refresh</button>
              <button onClick={() => setLogs([])} style={danger}>Clear</button>
            </div>
          </div>
          <div style={{ ...box, height: 360, overflowY: 'auto', fontFamily: 'monospace', fontSize: '0.8rem' }}>
            {logs.map(log => (
              <div key={log.id} style={{ marginBottom: 6 }}>
                <span style={{ color: C.muted }}>[{log.time}]</span> <span style={{ color: C.accent }}>[{log.stage}]</span> <span style={{ color: log.type === 'error' ? C.bad : log.type === 'success' ? C.ok : log.type === 'warn' ? C.warn : C.text }}>{log.message}</span>
              </div>
            ))}
            <div ref={consoleBottomRef} />
          </div>
        </div>
      )}

      {activeTab === 'ai_chat' && (
        <div style={{ ...card, ...col }}>
          <div style={{ ...box, ...col, height: 360, overflowY: 'auto' }}>
            {chatMessages.map((msg, i) => (
              <div key={i} style={{ alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start', background: msg.sender === 'user' ? C.accent : C.line, padding: '10px 14px', borderRadius: 12, maxWidth: '85%', fontSize: '0.85rem', whiteSpace: 'pre-wrap' }}>{msg.text}</div>
            ))}
            {isAiReplying && <div style={{ color: C.ok, fontSize: '0.8rem' }}>AI উত্তর লিখছে...</div>}
          </div>
          <form onSubmit={handleSendAiMessage} style={{ display: 'flex', gap: 8 }}>
            <input placeholder="যেকোনো প্রশ্ন লিখুন..." value={chatInput} onChange={e => setChatInput(e.target.value)} style={field} />
            <button type="submit" disabled={isAiReplying} style={btn}><Send size={16} /></button>
          </form>
        </div>
      )}

      {activeTab === 'api_slots' && (
        <div style={{ ...card, ...col }}>
          <h3 style={{ margin: 0 }}>API Slots Configuration</h3>
          <select value={selectedSlot} onChange={e => setSelectedSlot(Number(e.target.value))} style={field}>
            {Array.from({ length: 30 }, (_, i) => i + 1).map(n => <option key={n} value={n}>Slot #{n} {apiSlots[n]?.key ? '✓ saved' : ''}</option>)}
          </select>
          <input type="password" placeholder="Paste Gemini API Key" value={inputKey} onChange={e => setInputKey(e.target.value)} style={field} />
          <button onClick={handleSaveApiSlot} style={btn}>Save Key</button>
        </div>
      )}
    </div>
  );
}
