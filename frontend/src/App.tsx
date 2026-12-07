import React, { useState, useEffect, useRef } from 'react';
import { 
  Globe, Database, Key, Terminal, MessageSquare, 
  Sparkles, Send, Zap, MousePointerClick, CheckCircle
} from 'lucide-react';

const BACKEND_URL = 'https://ai-recher.onrender.com';

type ActiveTab = 'browser' | 'master_prompt' | 'console' | 'ai_chat' | 'api_slots';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('browser');
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking');

  // Autonomous Robot State
  const [targetUrl, setTargetUrl] = useState('https://www.techxzone.shop/');
  const [isRobotRunning, setIsRobotRunning] = useState(false);
  const [currentActionLog, setCurrentActionLog] = useState('');
  const [testedButtons, setTestedButtons] = useState<Array<{ buttonText: string; observedAction: string }>>([]);

  // Live Console Logs
  const [logs, setLogs] = useState<Array<{ id: string; time: string; stage: string; message: string; type: string }>>([
    { id: '1', time: new Date().toLocaleTimeString(), stage: 'SYSTEM', message: 'Browserless Cloud Worker Ready.', type: 'success' }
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
    { sender: 'ai', text: 'হ্যালো! ব্রাউজারলেস রোবট ও অটো-ফেইলওভার ইঞ্জিন প্রস্তুত।' }
  ]);
  const [isAiReplying, setIsAiReplying] = useState(false);

  // Master Prompt State
  const [copied, setCopied] = useState(false);
  const [promptText, setPromptText] = useState('# MASTER PROMPT STUDIO\n\nClick "Start Autonomous Button-by-Button Explorer" to physically test website buttons.');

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

  // TRIGGER 1-BY-1 REAL BUTTON CLICKS ON BROWSERLESS
  const handleStartRobot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUrl) return;

    setIsRobotRunning(true);
    setTestedButtons([]);
    addLog('ROBOT_START', `Connecting to Browserless Cloud Chromium for: ${targetUrl}`, 'info');
    setCurrentActionLog('🤖 রোবট ব্রাউজারলেস ক্লাউডে ক্রোমিয়াম চালু করছে...');

    try {
      const activeKey = apiSlots[1]?.key || '';
      const res = await fetch(`${BACKEND_URL}/api/research`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl, apiKey: activeKey })
      });
      const data = await res.json();

      if (data.error) throw new Error(data.error);

      setTestedButtons(data.testedActions || []);
      setPromptText(data.masterPrompt);
      addLog('ROBOT_COMPLETE', `Successfully tested ${data.testedActions?.length || 0} buttons physically.`, 'success');
      setCurrentActionLog(`✅ সম্পন্ন! রোবট ${data.testedActions?.length || 0}টি বাটনে নিজে নিজে ক্লিক করে সব কাজ যাচাই করেছে।`);
      alert('রোবট সব বাটনে নিজে ক্লিক করে ফিচার যাচাই করেছে! Master Prompt ট্যাবে গিয়ে আসল রেজাল্ট দেখুন।');
    } catch (err: any) {
      addLog('ROBOT_FAILED', err.message, 'error');
      setCurrentActionLog('❌ ব্রাউজার রোবট কানেকশনে ত্রুটি হয়েছে।');
      alert(`Robot Error: ${err.message}`);
    } finally {
      setIsRobotRunning(false);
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
      
      {/* Top Header */}
      <header style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '40px', height: '40px', background: '#10b981', color: '#020617', fontWeight: 900, borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MousePointerClick size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.1rem', margin: 0, color: '#ffffff' }}>Autonomous Robot Clicker</h1>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Browserless Cloud Chromium Agent</span>
          </div>
        </div>

        <div style={{ background: '#020617', border: '1px solid #334155', borderRadius: '20px', padding: '6px 14px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: backendStatus === 'connected' ? '#10b981' : '#f43f5e' }} />
          <span style={{ color: backendStatus === 'connected' ? '#10b981' : '#f43f5e', fontWeight: 600 }}>
            {backendStatus === 'connected' ? 'Neon DB: Active' : 'Connecting API...'}
          </span>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '16px' }}>
        {[
          { id: 'browser', label: '🤖 Robot Button Clicker' },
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

      {/* TAB 1: 1-BY-1 REAL BUTTON CLICKER */}
      {activeTab === 'browser' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
            <h3 style={{ fontSize: '1rem', color: '#10b981', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MousePointerClick size={18} /> Autonomous 1-by-1 Button Interactor
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 12px 0' }}>
              ফোন ছোঁয়ার দরকার নেই—রোবট Browserless-এ সাইট খুলে প্রতিটি বাটনে নিজে ক্লিক করে কী অ্যাকশন হয় তা পরীক্ষা করবে।
            </p>

            <form onSubmit={handleStartRobot} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input
                type="url"
                required
                value={targetUrl}
                onChange={e => setTargetUrl(e.target.value)}
                style={{ width: '100%', background: '#020617', border: '1px solid #334155', padding: '12px', borderRadius: '10px', color: '#ffffff', outline: 'none' }}
              />
              <button 
                type="submit" 
                disabled={isRobotRunning}
                style={{ background: '#10b981', color: '#020617', padding: '14px', borderRadius: '10px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
              >
                {isRobotRunning ? 'রোবট একে একে বাটনে ক্লিক করছে... (ফোন রেখে দিন)' : 'Start Autonomous Button-by-Button Explorer'}
              </button>
            </form>

            {currentActionLog && (
              <div style={{ marginTop: '12px', padding: '10px 14px', background: '#020617', border: '1px solid #10b981', borderRadius: '8px', color: '#34d399', fontSize: '0.85rem' }}>
                {currentActionLog}
              </div>
            )}
          </div>

          {/* Real Clicked Buttons Table */}
          {testedButtons.length > 0 && (
            <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
              <h4 style={{ margin: '0 0 12px 0', color: '#38bdf8', fontSize: '0.9rem' }}>
                🖱️ রোবট যেসব বাটনে নিজে ক্লিক করে পরীক্ষা করেছে ({testedButtons.length} টি):
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {testedButtons.map((btn, idx) => (
                  <div key={idx} style={{ background: '#020617', border: '1px solid #334155', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', color: '#ffffff', fontWeight: 600 }}>🔘 "{btn.buttonText}"</span>
                    <span style={{ fontSize: '0.75rem', color: '#34d399', background: '#064e3b', padding: '3px 8px', borderRadius: '6px' }}>{btn.observedAction}</span>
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
        <div style={{ background: '#020617', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ height: '360px', overflowY: 'auto', background: '#000000', padding: '12px', borderRadius: '10px', fontFamily: 'monospace', fontSize: '0.8rem' }}>
            {logs.map(log => (
              <div key={log.id} style={{ marginBottom: '6px' }}>
                <span style={{ color: '#64748b' }}>[{log.time}]</span> <span style={{ color: '#10b981' }}>[{log.stage}]</span> <span style={{ color: '#f8fafc' }}>{log.message}</span>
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
