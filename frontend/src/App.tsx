import React, { useState, useEffect, useRef } from 'react';
import { 
  Globe, Database, Key, Terminal, MessageSquare, 
  Sparkles, Send, Zap, Bot, Play, CheckCircle2, AlertTriangle, Loader2, Lock, Unlock
} from 'lucide-react';

const BACKEND_URL = 'https://ai-recher.onrender.com';

type ActiveTab = 'agent' | 'master_prompt' | 'console' | 'ai_chat' | 'api_slots';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('agent');
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking');

  // URL & Credentials State
  const [targetUrl, setTargetUrl] = useState('https://triplestrikeesportspointtabil.xyz/');
  const [useAuth, setUseAuth] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');

  // Agent State
  const [isAgentRunning, setIsAgentRunning] = useState(false);
  const [agentStatus, setAgentStatus] = useState<string>('IDLE');
  const [runId, setRunId] = useState<string>('');
  const [agentActions, setAgentActions] = useState<Array<any>>([]);
  const [needsHumanAlert, setNeedsHumanAlert] = useState(false);

  // Live Console Logs
  const [logs, setLogs] = useState<Array<{ id: string; time: string; stage: string; message: string; type: string }>>([
    { id: '1', time: new Date().toLocaleTimeString(), stage: 'SYSTEM', message: 'Assisted Auto-Login Agent Ready.', type: 'success' }
  ]);
  const consoleBottomRef = useRef<HTMLDivElement>(null);

  // 30 API Slots
  const [selectedSlot, setSelectedSlot] = useState<number>(1);
  const [apiSlots, setApiSlots] = useState<Record<number, { provider: string; key: string }>>(() => {
    const saved = localStorage.getItem('ai_engine_api_slots');
    return saved ? JSON.parse(saved) : { 1: { provider: 'Google Gemini', key: '' } };
  });
  const [inputKey, setInputKey] = useState('');

  // AI Chat Messages
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; engine?: string }>>([
    { sender: 'ai', text: 'হ্যালো! অটো-লগইন ইঞ্জিন প্রস্তুত। পাসওয়ার্ড সুরক্ষিত সাইটের ভেতর ঢুকেও পয়েন্ট টেবিল অ্যানালাইসিস করা যাবে।' }
  ]);
  const [isAiReplying, setIsAiReplying] = useState(false);

  // Master Prompt State
  const [copied, setCopied] = useState(false);
  const [promptText, setPromptText] = useState('# MASTER PROMPT STUDIO\n\nRun the agent to inspect internal dashboards and generate complete code.');

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/health`)
      .then(res => res.json())
      .then(data => {
        if (data.database === 'connected') setBackendStatus('connected');
        else setBackendStatus('error');
      })
      .catch(() => setBackendStatus('error'));
  }, []);

  const addLog = (stage: string, message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    setLogs(prev => [...prev, { id: Math.random().toString(), time: new Date().toLocaleTimeString(), stage, message, type }]);
    setTimeout(() => consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  // LAUNCH AGENT (WITH AUTO-LOGIN)
  const handleLaunchAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUrl.trim()) return alert('অনুগ্রহ করে সাইটের লিঙ্ক দিন!');

    setIsAgentRunning(true);
    setAgentStatus('STARTING');
    setAgentActions([]);
    setNeedsHumanAlert(false);

    addLog('AGENT_START', `Target: ${targetUrl} (Auth Assistance: ${useAuth ? 'ACTIVE' : 'OFF'})`, 'info');

    try {
      const payload: any = { startUrl: targetUrl.trim() };
      if (useAuth && authEmail && authPassword) {
        payload.authCredentials = { email: authEmail, password: authPassword };
        addLog('AUTH', 'Credentials provided. Robot will log in automatically.', 'info');
      }

      const startRes = await fetch(`${BACKEND_URL}/api/agent/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const startData = await startRes.json();

      if (startData.error) throw new Error(startData.error);

      const currentRunId = startData.id;
      setRunId(currentRunId);
      setAgentStatus('RUNNING');
      addLog('AGENT_RUNNING', `Agent Run ID: ${currentRunId}. Robot is now exploring inside...`, 'info');

      // Auto-Polling Loop
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch(`${BACKEND_URL}/api/agent/status/${currentRunId}`);
          const statusData = await statusRes.json();

          setAgentStatus(statusData.status);

          if (statusData.actions && statusData.actions.length > 0) {
            setAgentActions(statusData.actions);
          }

          if (statusData.status === 'needs_human') {
            setNeedsHumanAlert(true);
            addLog('HUMAN_REQUIRED', 'Agent paused: OTP or email code verification needed.', 'warn');
          }

          if (statusData.status === 'succeeded') {
            clearInterval(pollInterval);
            setIsAgentRunning(false);
            addLog('AGENT_SUCCEEDED', `Exploration finished! Generating full specification...`, 'success');

            const activeKey = apiSlots[1]?.key || '';
            const synthRes = await fetch(`${BACKEND_URL}/api/agent/synthesize`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                url: targetUrl,
                actions: statusData.actions || [],
                data: statusData.data || {},
                apiKey: activeKey
              })
            });
            const synthData = await synthRes.json();
            setPromptText(synthData.masterPrompt);
            alert('ভেতরের ড্যাশবোর্ড স্ক্যান সম্পন্ন হয়েছে! Master Prompt ট্যাবে গিয়ে পয়েন্ট টেবিল ও আসল কোড দেখুন।');
          }

          if (['failed', 'timed_out', 'stopped'].includes(statusData.status)) {
            clearInterval(pollInterval);
            setIsAgentRunning(false);
            addLog('AGENT_STOPPED', `Agent stopped: ${statusData.status}`, 'error');
          }
        } catch (pollErr: any) {
          console.error('Polling error:', pollErr);
        }
      }, 3500);

    } catch (err: any) {
      setIsAgentRunning(false);
      setAgentStatus('ERROR');
      addLog('AGENT_ERROR', err.message, 'error');
      alert(`Agent Error: ${err.message}`);
    }
  };

  // SEND MESSAGE
  const handleSendAiMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatMessages(prev => [...prev, { sender: 'user', text: msg }]);
    setChatInput('');
    setIsAiReplying(true);

    try {
      const activeKey = apiSlots[1]?.key || '';
      const response = await fetch(`${BACKEND_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, apiKey: activeKey })
      });
      const data = await response.json();
      setChatMessages(prev => [...prev, { sender: 'ai', text: data.reply || data.error, engine: data.engine }]);
    } catch (err: any) {
      setChatMessages(prev => [...prev, { sender: 'ai', text: `⚠️ Error: ${err.message}` }]);
    } finally {
      setIsAiReplying(false);
    }
  };

  const handleSaveApiSlot = () => {
    if (!inputKey.trim()) return alert('Please enter an API Key');
    const updated = { ...apiSlots, [selectedSlot]: { provider: 'Google Gemini', key: inputKey } };
    setApiSlots(updated);
    localStorage.setItem('ai_engine_api_slots', JSON.stringify(updated));
    setInputKey('');
    alert(`Slot #${selectedSlot} saved!`);
  };

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', padding: '12px' }}>
      
      {/* Header */}
      <header style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '40px', height: '40px', background: '#10b981', color: '#020617', fontWeight: 900, borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Bot size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.1rem', margin: 0, color: '#ffffff' }}>Auto-Login AI Agent</h1>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Protected Dashboard & Point Table Explorer</span>
          </div>
        </div>

        <div style={{ background: '#020617', border: '1px solid #334155', borderRadius: '20px', padding: '6px 14px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: backendStatus === 'connected' ? '#10b981' : '#f43f5e' }} />
          <span style={{ color: backendStatus === 'connected' ? '#10b981' : '#f43f5e', fontWeight: 600 }}>
            {backendStatus === 'connected' ? 'Neon DB: Active' : 'Connecting API...'}
          </span>
        </div>
      </header>

      {/* Tabs */}
      <nav style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '16px' }}>
        {[
          { id: 'agent', label: '🤖 Auto-Login Agent' },
          { id: 'master_prompt', label: '📄 Master Prompt' },
          { id: 'console', label: `📟 Live Console (${logs.length})` },
          { id: 'ai_chat', label: '💬 AI Chat' },
          { id: 'api_slots', label: '🔑 API Slots' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as ActiveTab)}
            style={{
              padding: '10px 16px', borderRadius: '12px', fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap',
              background: activeTab === tab.id ? '#10b981' : '#1e293b',
              color: activeTab === tab.id ? '#020617' : '#94a3b8',
              border: activeTab === tab.id ? 'none' : '1px solid #334155', cursor: 'pointer'
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* TAB 1: AGENT RUNNER */}
      {activeTab === 'agent' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
            <h3 style={{ fontSize: '1rem', color: '#10b981', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Bot size={20} /> Deep Dashboard & Point Table Crawler
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 14px 0' }}>
              লগইন পেজ পার হয়ে ভেতরের আসল ড্যাশবোর্ড ও পয়েন্ট টেবিল দেখতে নিচে লগইন তথ্য দিন।
            </p>

            <form onSubmit={handleLaunchAgent} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Target Website URL</label>
                <input
                  type="url"
                  required
                  value={targetUrl}
                  onChange={e => setTargetUrl(e.target.value)}
                  style={{ width: '100%', background: '#020617', border: '1px solid #334155', padding: '12px', borderRadius: '8px', color: '#ffffff', marginTop: '4px', outline: 'none' }}
                />
              </div>

              {/* Toggle to Enable Assisted Auto-Login */}
              <div style={{ background: '#020617', border: '1px solid #334155', borderRadius: '10px', padding: '12px' }}>
                <div 
                  onClick={() => setUseAuth(!useAuth)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                >
                  <span style={{ fontSize: '0.85rem', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                    {useAuth ? <Unlock size={18} className="text-emerald-400" /> : <Lock size={18} className="text-amber-400" />}
                    লগইন পেজ পার হয়ে ভেতরে ঢুকতে চান? (Assisted Auto-Login)
                  </span>
                  <input type="checkbox" checked={useAuth} onChange={() => {}} style={{ cursor: 'pointer' }} />
                </div>

                {useAuth && (
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid #1e293b', paddingTop: '12px' }}>
                    <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: 0 }}>
                      * রোবট নিজে এই আইডি-পাসওয়ার্ড দিয়ে লগইন করে ভেতরের পয়েন্ট টেবিল স্ক্যান করবে।
                    </p>
                    <input
                      type="text"
                      required={useAuth}
                      placeholder="Login Email (e.g. user@gmail.com)"
                      value={authEmail}
                      onChange={e => setAuthEmail(e.target.value)}
                      style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', padding: '10px', borderRadius: '8px', color: '#ffffff', outline: 'none' }}
                    />
                    <input
                      type="password"
                      required={useAuth}
                      placeholder="Login Password"
                      value={authPassword}
                      onChange={e => setAuthPassword(e.target.value)}
                      style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', padding: '10px', borderRadius: '8px', color: '#ffffff', outline: 'none' }}
                    />
                  </div>
                )}
              </div>

              <button 
                type="submit" 
                disabled={isAgentRunning}
                style={{ background: '#10b981', color: '#020617', padding: '14px', borderRadius: '10px', fontWeight: 700, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                {isAgentRunning ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
                {isAgentRunning ? 'রোবট লগইন করে ভেতরের ড্যাশবোর্ড দেখছে... (ফোন রেখে দিন)' : 'Launch Auto-Login Agent'}
              </button>
            </form>

            {agentStatus !== 'IDLE' && (
              <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#020617', padding: '10px 14px', borderRadius: '8px', border: '1px solid #334155' }}>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Target: {targetUrl}</span>
                <span style={{ 
                  fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px', borderRadius: '12px',
                  background: agentStatus === 'succeeded' ? '#064e3b' : agentStatus === 'running' ? '#1e3a8a' : '#78350f',
                  color: agentStatus === 'succeeded' ? '#34d399' : agentStatus === 'running' ? '#60a5fa' : '#fbbf24'
                }}>
                  STATUS: {agentStatus.toUpperCase()}
                </span>
              </div>
            )}
          </div>

          {needsHumanAlert && (
            <div style={{ background: '#451a03', border: '1px solid #d97706', padding: '16px', borderRadius: '12px' }}>
              <h4 style={{ color: '#fbbf24', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={18} /> Email Verification / OTP Needed
              </h4>
              <p style={{ fontSize: '0.8rem', color: '#fef3c7', margin: 0 }}>
                লগইনের জন্য ইমেইল কোড বা ভেরিফিকেশন চাওয়া হয়েছে।
              </p>
            </div>
          )}

          {/* Live Action History Log */}
          {agentActions.length > 0 && (
            <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
              <h4 style={{ margin: '0 0 12px 0', color: '#38bdf8', fontSize: '0.9rem' }}>
                ⚡ রোবটের নেওয়া লাইভ পদক্ষেপসমূহ ({agentActions.length} টি সম্পন্ন):
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto' }}>
                {agentActions.map((act, i) => (
                  <div key={i} style={{ background: '#020617', border: '1px solid #334155', padding: '10px 14px', borderRadius: '8px', fontSize: '0.8rem', lineHeight: '1.4' }}>
                    <div style={{ color: '#10b981', fontWeight: 600 }}>Step {i + 1}: {act.action || act.type || 'Action Executed'}</div>
                    <div style={{ color: '#e2e8f0', marginTop: '2px' }}>{act.description || act.target || JSON.stringify(act)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

      {/* TAB 2: MASTER PROMPT STUDIO */}
      {activeTab === 'master_prompt' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', color: '#ffffff' }}>Master Prompt Specification</h3>
            <button
              onClick={() => { navigator.clipboard.writeText(promptText); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              style={{ background: '#10b981', color: '#020617', padding: '6px 14px', borderRadius: '8px', border: 'none', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <textarea
            value={promptText}
            onChange={e => setPromptText(e.target.value)}
            style={{ width: '100%', height: '420px', background: '#020617', border: '1px solid #334155', borderRadius: '10px', color: '#38bdf8', padding: '14px', fontFamily: 'monospace', fontSize: '0.85rem', outline: 'none' }}
          />
        </div>
      )}

      {/* TAB 3: LIVE CONSOLE */}
      {activeTab === 'console' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.9rem', color: '#38bdf8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Terminal size={18} /> Real-Time Telemetry Feed
            </span>
            <button 
              onClick={() => setLogs([])}
              style={{ background: '#7f1d1d', color: '#fecaca', padding: '6px 12px', borderRadius: '8px', border: 'none', fontSize: '0.75rem', cursor: 'pointer' }}
            >
              Clear
            </button>
          </div>
          <div style={{ height: '360px', overflowY: 'auto', background: '#000000', padding: '12px', borderRadius: '10px', fontFamily: 'monospace', fontSize: '0.8rem' }}>
            {logs.map(log => (
              <div key={log.id} style={{ marginBottom: '6px' }}>
                <span style={{ color: '#64748b' }}>[{log.time}]</span> <span style={{ color: '#10b981' }}>[{log.stage}]</span> <span style={{ color: log.type === 'error' ? '#f43f5e' : log.type === 'success' ? '#34d399' : '#f8fafc' }}>{log.message}</span>
              </div>
            ))}
            <div ref={consoleBottomRef} />
          </div>
        </div>
      )}

      {/* TAB 4: AI CHAT */}
      {activeTab === 'ai_chat' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ height: '360px', overflowY: 'auto', background: '#020617', border: '1px solid #334155', borderRadius: '12px', padding: '14px', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {chatMessages.map((msg, i) => (
              <div key={i} style={{ alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start', background: msg.sender === 'user' ? '#10b981' : '#1e293b', color: msg.sender === 'user' ? '#000000' : '#f8fafc', padding: '10px 14px', borderRadius: '12px', maxWidth: '85%', fontSize: '0.85rem' }}>
                {msg.text}
              </div>
            ))}
            {isAiReplying && <div style={{ color: '#10b981', fontSize: '0.8rem' }}>AI উত্তর লিখছে...</div>}
          </div>
          <form onSubmit={handleSendAiMessage} style={{ display: 'flex', gap: '8px' }}>
            <input type="text" placeholder="যেকোনো প্রশ্ন লিখুন..." value={chatInput} onChange={e => setChatInput(e.target.value)} style={{ flex: 1, background: '#020617', border: '1px solid #334155', color: '#ffffff', padding: '12px', borderRadius: '10px' }} />
            <button type="submit" disabled={isAiReplying} style={{ background: '#10b981', color: '#020617', padding: '12px 22px', borderRadius: '10px', fontWeight: 700, border: 'none' }}><Send size={16} /></button>
          </form>
        </div>
      )}

      {/* TAB 5: API SLOTS */}
      {activeTab === 'api_slots' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <h3 style={{ fontSize: '1rem', color: '#ffffff', margin: '0 0 10px 0' }}>API Slots Configuration</h3>
          <input type="password" placeholder="Paste Gemini API Key" value={inputKey} onChange={e => setInputKey(e.target.value)} style={{ width: '100%', background: '#020617', border: '1px solid #334155', color: '#ffffff', padding: '10px', borderRadius: '8px', marginBottom: '10px' }} />
          <button onClick={handleSaveApiSlot} style={{ background: '#10b981', color: '#020617', padding: '10px 20px', borderRadius: '8px', fontWeight: 700, border: 'none' }}>Save Key</button>
        </div>
      )}

    </div>
  );
}
