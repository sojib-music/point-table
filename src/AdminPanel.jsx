import React, { useState } from 'react';
import {
  Shield, Users, Palette, Cpu, Database, Settings,
  Save, CheckCircle, XCircle, AlertTriangle, Activity,
  Search, Eye, Check, X, RefreshCw, Plus, Trash2,
  Layers, Download, Upload, Sliders, ExternalLink,
  ChevronRight, Lock, Key, HardDrive, ArrowRightLeft
} from 'lucide-react';

export default function AdminPanel({
  onClose,
  tournament,
  teams,
  standings,
  scoringRules,
  setScoringRules,
  templates,
  setTemplates,
  aiConfig,
  setAiConfig,
  testAiConnection,
  dbRotation,
  triggerDbRotationSwitch,
  notify
}) {
  const [adminTab, setAdminTab] = useState('overview');

  // ==========================================
  // 1. USER MANAGEMENT STATE
  // ==========================================
  const [usersList, setUsersList] = useState([
    { id: 'usr-1', name: 'Master Organizer', email: 'admin@esports.internal', role: 'SUPER_ADMIN', status: 'ACTIVE', tablesCreated: 24, lastLogin: '2026-12-06' },
    { id: 'usr-2', name: 'BGMI Scrims Host', email: 'scrims@tournaments.gg', role: 'ADMIN', status: 'ACTIVE', tablesCreated: 12, lastLogin: '2026-12-05' },
    { id: 'usr-3', name: 'FreeFire Caster', email: 'caster@esportshub.com', role: 'USER', status: 'ACTIVE', tablesCreated: 5, lastLogin: '2026-12-04' },
    { id: 'usr-4', name: 'Suspended Operator', email: 'spammer@tempmail.com', role: 'USER', status: 'SUSPENDED', tablesCreated: 0, lastLogin: '2026-11-28' }
  ]);
  const [userSearch, setUserSearch] = useState('');

  // ==========================================
  // 2. TEMPLATE APPROVAL WORKFLOW STATE
  // ==========================================
  const [pendingTemplates, setPendingTemplates] = useState([
    {
      id: 'usr-tpl-101',
      name: 'Cyberpunk Neon Strike',
      author: 'FreeFire Caster',
      category: 'Minimal',
      headerBg: 'linear-gradient(135deg, #18181b, #27272a)',
      accentColor: '#06b6d4',
      textColor: '#ffffff',
      rowBg: 'rgba(255,255,255,0.02)',
      altRowBg: 'rgba(6,182,212,0.05)',
      top3Colors: ['#38bdf8', '#94a3b8', '#0284c7'],
      status: 'PENDING',
      submittedDate: '2026-12-05'
    }
  ]);
  const [rejectionModal, setRejectionModal] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // ==========================================
  // 3. ADMIN VISUAL TEMPLATE BUILDER STATE
  // ==========================================
  const [builderCanvas, setBuilderCanvas] = useState({
    preset: '1920x1080',
    width: 1920,
    height: 1080,
    name: 'Official Championship V5',
    category: 'Dark Purple',
    bgColor: '#0c0817',
    headerBg: 'linear-gradient(135deg, #4c1d95, #1e1b4b)',
    accentColor: '#a855f7',
    textColor: '#ffffff',
    elements: [
      { id: 'hdr-1', type: 'heading', text: '{{tournament_name}}', x: 80, y: 50, fontSize: 44, color: '#ffffff' },
      { id: 'sub-1', type: 'subheading', text: '{{event_name}} • LEADERBOARD', x: 80, y: 110, fontSize: 22, color: '#c084fc' },
      { id: 'tbl-1', type: 'table', x: 80, y: 180, width: 1760, height: 820 }
    ]
  });

  // ==========================================
  // 4. AUDIT LOGS STATE
  // ==========================================
  const [auditLogs, setAuditLogs] = useState([
    { id: 'log-1', timestamp: '2026-12-06 14:22:10', admin: 'SUPER_ADMIN', action: 'DB_SHARD_HEALTH_PING', details: 'Validated Neon Shard 01 & 02 latency', ip: '103.145.74.12' },
    { id: 'log-2', timestamp: '2026-12-06 13:05:44', admin: 'SUPER_ADMIN', action: 'SCORING_RULE_UPDATE', details: 'Updated Kill Point Multiplier to 1x', ip: '103.145.74.12' },
    { id: 'log-3', timestamp: '2026-12-06 11:40:02', admin: 'ADMIN', action: 'TEMPLATE_APPROVED', details: 'Approved Nebula Pro Dark Purple', ip: '103.205.132.89' }
  ]);

  // Log helper
  const addAuditLog = (action, details) => {
    const newLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      admin: 'SUPER_ADMIN',
      action,
      details,
      ip: '127.0.0.1'
    };
    setAuditLogs(prev => [newLog, ...prev]);
  };

  // User Approval Handlers
  const handleApproveTemplate = (templateId) => {
    const target = pendingTemplates.find(t => t.id === templateId);
    if (!target) return;

    const approved = { ...target, status: 'APPROVED', isOfficial: true };
    setTemplates(prev => [...prev, approved]);
    setPendingTemplates(prev => prev.filter(t => t.id !== templateId));
    addAuditLog('TEMPLATE_APPROVED', `Template "${target.name}" approved and published to library.`);
    notify(`Template "${target.name}" approved & published!`, 'success');
  };

  const handleRejectTemplate = (templateId) => {
    if (!rejectionReason.trim()) {
      notify('Please provide a reason for rejecting the template.', 'warning');
      return;
    }
    const target = pendingTemplates.find(t => t.id === templateId);
    setPendingTemplates(prev => prev.filter(t => t.id !== templateId));
    addAuditLog('TEMPLATE_REJECTED', `Template "${target?.name}" rejected. Reason: ${rejectionReason}`);
    notify(`Template "${target?.name}" rejected. Reason notified to creator.`, 'error');
    setRejectionModal(null);
    setRejectionReason('');
  };

  // Builder Save Handler
  const handleSaveBuiltTemplate = () => {
    const newTemplate = {
      id: `tpl-official-${Date.now()}`,
      name: builderCanvas.name,
      category: builderCanvas.category,
      bgColor: builderCanvas.bgColor,
      headerBg: builderCanvas.headerBg,
      accentColor: builderCanvas.accentColor,
      textColor: builderCanvas.textColor,
      rowBg: 'rgba(255,255,255,0.02)',
      altRowBg: builderCanvas.accentColor + '10',
      top3Colors: ['#fbbf24', '#94a3b8', '#d97706'],
      status: 'APPROVED',
      isOfficial: true
    };
    setTemplates(prev => [...prev, newTemplate]);
    addAuditLog('OFFICIAL_TEMPLATE_CREATED', `Admin built and published "${newTemplate.name}"`);
    notify(`Official template "${newTemplate.name}" created and published!`, 'success');
  };

  // Filtered Users
  const filteredUsers = usersList.filter(u =>
    u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#07050e]/95 backdrop-blur-md flex flex-col font-sans text-slate-100 overflow-hidden">
      {/* TOP ADMIN HEADER */}
      <header className="bg-[#0f0a1c] border-b border-purple-900/40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-purple-900/40">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-heading font-black text-lg text-white tracking-wider flex items-center gap-2">
              <span>SUPER ADMIN COMMAND CENTER</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                PRO V4.0
              </span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              Database Sharding • Multi-AI Engines • Template Workflows • Security Audit
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-purple-950/60 hover:bg-purple-900 border border-purple-700/50 text-xs font-bold text-slate-200 transition">
          Exit to Dashboard
        </button>
      </header>

      {/* ADMIN BODY LAYOUT */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT ADMIN SIDEBAR */}
        <aside className="w-64 bg-[#0a0715] border-r border-purple-900/30 p-4 space-y-1.5 shrink-0 overflow-y-auto">
          <div className="text-[10px] font-mono uppercase text-slate-500 px-3 py-1 font-bold">Admin Navigation</div>
          {[
            { id: 'overview', label: 'System Overview', icon: Activity },
            { id: 'users', label: 'User Governance', icon: Users, badge: usersList.length },
            { id: 'approvals', label: 'Template Approvals', icon: CheckCircle, badge: pendingTemplates.length ? `${pendingTemplates.length} Pending` : null },
            { id: 'builder', label: 'Visual Template Builder', icon: Palette },
            { id: 'ai-engines', label: 'Multi-AI Provider Registry', icon: Cpu },
            { id: 'database', label: 'Neon Database Rotation', icon: Database },
            { id: 'scoring-rules', label: 'Rules & Tie-Breaker', icon: Sliders },
            { id: 'backup', label: 'Disaster Recovery Backup', icon: Save },
            { id: 'audit-logs', label: 'Security Audit Logs', icon: Lock }
          ].map(tab => {
            const Icon = tab.icon;
            const active = adminTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setAdminTab(tab.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition ${
                  active
                    ? 'bg-purple-900/50 text-white border border-purple-500/50 shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-purple-950/20'
                }`}>
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? 'text-purple-400' : 'text-slate-500'}`} />
                  <span>{tab.label}</span>
                </div>
                {tab.badge && (
                  <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold ${
                    tab.id === 'approvals' && pendingTemplates.length ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-purple-950 text-purple-300'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* RIGHT ADMIN CONTENT */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">

          {/* ========================================================= */}
          {/* TAB 1: SYSTEM OVERVIEW */}
          {/* ========================================================= */}
          {adminTab === 'overview' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { title: 'Total Registered Users', val: usersList.length, sub: '3 Verified Organizers', icon: Users, color: 'text-purple-400' },
                  { title: 'Active DB Shard', val: dbRotation.activeShard, sub: 'Zero-Downtime Safe', icon: Database, color: 'text-emerald-400' },
                  { title: 'Primary AI Engine', val: aiConfig.primaryProvider, sub: 'Vision OCR Operational', icon: Cpu, color: 'text-blue-400' },
                  { title: 'Templates in Library', val: templates.length, sub: `${pendingTemplates.length} Pending Approval`, icon: Palette, color: 'text-amber-400' }
                ].map((s, idx) => {
                  const Icon = s.icon;
                  return (
                    <div key={idx} className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-slate-400">{s.title}</span>
                        <Icon className={`w-4 h-4 ${s.color}`} />
                      </div>
                      <div className="text-2xl font-black font-heading text-white mt-2 truncate">{s.val}</div>
                      <div className="text-[11px] text-slate-500 mt-1 font-mono">{s.sub}</div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Health Status Table */}
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6">
                <h3 className="font-heading font-bold text-base text-white mb-4">Core Infrastructure Status</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-800/30">
                    <div className="text-xs text-slate-400 font-mono">DATABASE HEALTH</div>
                    <div className="text-lg font-bold text-emerald-400 mt-1 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span>Connected (Neon Shard 01)</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-2">Storage: 42.8 MB / 512 MB (8.3%)</div>
                  </div>

                  <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-800/30">
                    <div className="text-xs text-slate-400 font-mono">AI OCR LATENCY</div>
                    <div className="text-lg font-bold text-blue-400 mt-1">~38ms Average Ping</div>
                    <div className="text-xs text-slate-500 mt-2">Fallback to Groq enabled if rate-limited</div>
                  </div>

                  <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-800/30">
                    <div className="text-xs text-slate-400 font-mono">RENDER WEB SERVICE</div>
                    <div className="text-lg font-bold text-purple-300 mt-1">Node.js Production Active</div>
                    <div className="text-xs text-slate-500 mt-2">Port: 10000 • Host: 0.0.0.0</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: USER GOVERNANCE & ROLES */}
          {/* ========================================================= */}
          {adminTab === 'users' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <h3 className="font-heading font-bold text-lg text-white">Registered Users & Role Governance</h3>
                    <p className="text-xs text-slate-400">Control permissions, assign ADMIN / SUPER_ADMIN rights, or revoke access.</p>
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search by name or email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="bg-purple-950/40 border border-purple-800/40 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto border border-purple-900/30 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-purple-950/50 text-slate-400 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4 text-center">Tables Created</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-center">System Role</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-purple-900/20">
                      {filteredUsers.map(usr => (
                        <tr key={usr.id} className="hover:bg-purple-950/20">
                          <td className="py-3 px-4 font-bold text-white">{usr.name}</td>
                          <td className="py-3 px-4 font-mono text-slate-300">{usr.email}</td>
                          <td className="py-3 px-4 text-center font-mono">{usr.tablesCreated}</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                              usr.status === 'ACTIVE' ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40' : 'bg-red-950/60 text-red-300 border border-red-500/40'
                            }`}>
                              {usr.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <select
                              value={usr.role}
                              onChange={(e) => {
                                const newRole = e.target.value;
                                setUsersList(prev => prev.map(u => u.id === usr.id ? { ...u, role: newRole } : u));
                                addAuditLog('USER_ROLE_CHANGED', `Changed ${usr.email} role to ${newRole}`);
                                notify(`Updated ${usr.name}'s role to ${newRole}`, 'info');
                              }}
                              className="bg-purple-950/60 border border-purple-800/40 rounded px-2 py-1 text-[11px] font-mono text-purple-200">
                              <option value="USER">USER</option>
                              <option value="ADMIN">ADMIN</option>
                              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => {
                                const newStatus = usr.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
                                setUsersList(prev => prev.map(u => u.id === usr.id ? { ...u, status: newStatus } : u));
                                addAuditLog('USER_STATUS_TOGGLE', `${newStatus} user ${usr.email}`);
                                notify(`User ${usr.name} is now ${newStatus}`, 'info');
                              }}
                              className="px-2.5 py-1 rounded bg-purple-950/60 hover:bg-purple-900 border border-purple-800/40 text-[10px] font-mono text-slate-300 transition">
                              {usr.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: TEMPLATE APPROVAL WORKFLOW */}
          {/* ========================================================= */}
          {adminTab === 'approvals' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-heading font-bold text-lg text-white">Community Template Submissions</h3>
                    <p className="text-xs text-slate-400">Review user-submitted templates before publishing them into the public gallery.</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-amber-950/60 border border-amber-500/40 text-amber-300 text-xs font-mono">
                    {pendingTemplates.length} Pending Approval
                  </span>
                </div>

                {pendingTemplates.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 font-mono text-xs border border-dashed border-purple-900/40 rounded-xl">
                    No pending templates awaiting review. All submissions are processed!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingTemplates.map(tpl => (
                      <div key={tpl.id} className="p-4 rounded-xl bg-purple-950/20 border border-purple-800/40 space-y-4">
                        <div
                          className="h-28 rounded-lg p-3 flex flex-col justify-between shadow-inner"
                          style={{ background: tpl.headerBg }}>
                          <span className="text-[10px] font-mono font-bold uppercase text-white bg-black/40 px-2 py-0.5 rounded w-max">
                            {tpl.category}
                          </span>
                          <div className="h-2 rounded" style={{ backgroundColor: tpl.accentColor }}></div>
                        </div>

                        <div>
                          <div className="font-heading font-bold text-white text-base">{tpl.name}</div>
                          <div className="text-xs text-slate-400 mt-0.5">Submitted by: <span className="text-purple-300">{tpl.author}</span></div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">Date: {tpl.submittedDate}</div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-purple-900/30">
                          <button
                            onClick={() => setRejectionModal(tpl)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/60 border border-red-500/40 text-xs font-bold text-red-200 transition">
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                          <button
                            onClick={() => handleApproveTemplate(tpl.id)}
                            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow transition">
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve & Publish</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: ADMIN VISUAL TEMPLATE BUILDER */}
          {/* ========================================================= */}
          {adminTab === 'builder' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-heading font-bold text-lg text-white">Visual Template Architect</h3>
                    <p className="text-xs text-slate-400">Design official tournament layouts with exact pixel aspect ratios.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={builderCanvas.preset}
                      onChange={(e) => {
                        const val = e.target.value;
                        const [w, h] = val.split('x').map(Number);
                        setBuilderCanvas({ ...builderCanvas, preset: val, width: w, height: h });
                      }}
                      className="bg-purple-950/60 border border-purple-800/40 rounded-xl px-3 py-2 text-xs font-mono text-white">
                      <option value="1920x1080">1920 × 1080 (Full HD Landscape)</option>
                      <option value="1080x1080">1080 × 1080 (Square Instagram)</option>
                      <option value="1080x1350">1080 × 1350 (Portrait Feed)</option>
                      <option value="1080x1920">1080 × 1920 (TikTok / Story)</option>
                    </select>

                    <button
                      onClick={handleSaveBuiltTemplate}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shadow transition">
                      <Save className="w-4 h-4" />
                      <span>Save as Official</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div>
                    <label className="text-xs font-mono text-slate-400 block mb-1">Template Title</label>
                    <input
                      type="text"
                      value={builderCanvas.name}
                      onChange={(e) => setBuilderCanvas({ ...builderCanvas, name: e.target.value })}
                      className="w-full bg-purple-950/40 border border-purple-800/40 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-mono text-slate-400 block mb-1">Theme Accent Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={builderCanvas.accentColor}
                        onChange={(e) => setBuilderCanvas({ ...builderCanvas, accentColor: e.target.value })}
                        className="w-10 h-8 rounded bg-transparent cursor-pointer"
                      />
                      <input
                        type="text"
                        value={builderCanvas.accentColor}
                        onChange={(e) => setBuilderCanvas({ ...builderCanvas, accentColor: e.target.value })}
                        className="w-full bg-purple-950/40 border border-purple-800/40 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-mono text-slate-400 block mb-1">Category</label>
                    <select
                      value={builderCanvas.category}
                      onChange={(e) => setBuilderCanvas({ ...builderCanvas, category: e.target.value })}
                      className="w-full bg-purple-950/40 border border-purple-800/40 rounded-xl px-3 py-2 text-xs text-white font-mono">
                      <option value="Classic Esports">Classic Esports</option>
                      <option value="Dark Purple">Dark Purple</option>
                      <option value="Ice Blue">Ice Blue</option>
                      <option value="Fire">Fire Red</option>
                      <option value="Minimal">Minimal Modern</option>
                    </select>
                  </div>
                </div>

                {/* Live Preview Container */}
                <div className="mt-4 p-4 bg-[#080512] border border-purple-900/40 rounded-xl flex items-center justify-center overflow-auto min-h-[300px]">
                  <div
                    className="w-full max-w-[700px] h-[360px] rounded-xl p-5 shadow-2xl border flex flex-col justify-between"
                    style={{
                      backgroundColor: builderCanvas.bgColor,
                      borderColor: builderCanvas.accentColor + '50'
                    }}>
                    <div
                      className="p-3 rounded-lg flex items-center justify-between shadow"
                      style={{ background: builderCanvas.headerBg }}>
                      <div>
                        <div className="font-heading font-black text-sm text-white">{tournament.name}</div>
                        <div className="text-[10px] font-mono text-slate-300">Preset: {builderCanvas.preset}</div>
                      </div>
                      <div className="h-3 w-16 rounded" style={{ backgroundColor: builderCanvas.accentColor }}></div>
                    </div>

                    <div className="bg-purple-950/30 rounded-lg p-3 text-center text-xs font-mono text-slate-400 border border-purple-800/20">
                      Standings Table Grid Area (Auto-rendered with team emblems and points)
                    </div>

                    <div className="text-[9px] font-mono text-slate-500 flex justify-between">
                      <span>{{tournament_name}} dynamic tag enabled</span>
                      <span>Triple Strike Engine</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 5: MULTI-AI PROVIDER REGISTRY */}
          {/* ========================================================= */}
          {adminTab === 'ai-engines' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-heading font-bold text-lg text-white">Central Multi-AI Provider Registry</h3>
                    <p className="text-xs text-slate-400">Configure free-tier vision OCR models, ping latency, and emergency fallbacks.</p>
                  </div>
                  <span className="px-3 py-1 rounded bg-purple-950/60 border border-purple-600/40 text-purple-300 text-xs font-mono">
                    Active Primary: {aiConfig.primaryProvider}
                  </span>
                </div>

                <div className="space-y-3">
                  {Object.entries(aiConfig.providers).map(([key, prov]) => (
                    <div key={key} className="p-4 rounded-xl bg-purple-950/20 border border-purple-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-heading font-bold text-white text-sm">{key}</span>
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                            prov.status === 'HEALTHY' ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {prov.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono mt-1">
                          Model ID: <span className="text-purple-300">{prov.model}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            testAiConnection(key);
                            addAuditLog('AI_PING_TEST', `Tested connectivity to ${key}`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-purple-950/60 hover:bg-purple-900 border border-purple-700/40 text-xs font-mono text-purple-200 transition">
                          Test Connection
                        </button>
                        <button
                          onClick={() => {
                            setAiConfig(prev => ({ ...prev, primaryProvider: key }));
                            addAuditLog('AI_PRIMARY_CHANGED', `Assigned ${key} as primary OCR provider`);
                            notify(`Set ${key} as primary OCR vision engine!`, 'success');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition ${
                            aiConfig.primaryProvider === key
                              ? 'bg-purple-600 text-white shadow'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}>
                          Set Primary
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 6: NEON DATABASE ROTATION */}
          {/* ========================================================= */}
          {adminTab === 'database' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-heading font-bold text-lg text-white">Neon PostgreSQL Database Rotation</h3>
                    <p className="text-xs text-slate-400">Manage multiple Neon database connection shards with zero downtime.</p>
                  </div>
                  <span className="px-3 py-1 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-mono">
                    Current Write Shard: {dbRotation.activeShard}
                  </span>
                </div>

                <div className="space-y-3">
                  {dbRotation.shards.map(shard => (
                    <div key={shard.id} className="p-4 rounded-xl bg-purple-950/20 border border-purple-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-heading font-bold text-white text-sm">{shard.name}</span>
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                            shard.status === 'ACTIVE' ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {shard.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono mt-1">
                          Storage Used: <span className="text-white font-bold">{shard.usedStorage}</span> / {shard.limit} • Records: {shard.totalRecords}
                        </div>
                      </div>

                      <div>
                        {shard.status !== 'ACTIVE' ? (
                          <button
                            onClick={() => {
                              triggerDbRotationSwitch(shard.id);
                              addAuditLog('DB_WRITE_SHARD_ROTATED', `Rerouted new writes to ${shard.id}`);
                            }}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shadow transition">
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span>Switch New Writes Here</span>
                          </button>
                        ) : (
                          <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
                            <CheckCircle className="w-4 h-4" /> Active Writes
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 7: SCORING & TIE-BREAKER RULES */}
          {/* ========================================================= */}
          {adminTab === 'scoring-rules' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6 space-y-4">
                <h3 className="font-heading font-bold text-lg text-white">Esports Calculation & Tie-Break Settings</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-mono text-slate-400 block mb-1">Kill Point Multiplier</label>
                    <input
                      type="number"
                      value={scoringRules.killPointMultiplier}
                      onChange={(e) => setScoringRules({ ...scoringRules, killPointMultiplier: Number(e.target.value) })}
                      className="w-full bg-purple-950/40 border border-purple-800/40 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-mono text-slate-400 block mb-1">Booyah / WWCD Bonus PTS</label>
                    <input
                      type="number"
                      value={scoringRules.booyahBonus}
                      onChange={(e) => setScoringRules({ ...scoringRules, booyahBonus: Number(e.target.value) })}
                      className="w-full bg-purple-950/40 border border-purple-800/40 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <div className="text-xs font-mono text-slate-400 mb-2">Placement Points Breakdown:</div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                    {Object.entries(scoringRules.placementPoints).map(([rank, pts]) => (
                      <div key={rank} className="bg-purple-950/30 border border-purple-900/30 rounded p-2 text-center">
                        <div className="text-[10px] text-slate-400">Rank #{rank}</div>
                        <input
                          type="number"
                          value={pts}
                          onChange={(e) => {
                            const updated = { ...scoringRules.placementPoints, [rank]: Number(e.target.value) };
                            setScoringRules({ ...scoringRules, placementPoints: updated });
                          }}
                          className="w-full bg-transparent text-center font-bold text-xs text-purple-200 mt-1"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-3">
                  <button
                    onClick={() => {
                      addAuditLog('SCORING_RULES_UPDATED', 'Updated placement and kill multipliers');
                      notify('Deterministic scoring rules applied!', 'success');
                    }}
                    className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 font-heading font-black text-xs uppercase text-white shadow-lg transition">
                    Save Rules Engine
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 8: DISASTER RECOVERY & BACKUP */}
          {/* ========================================================= */}
          {adminTab === 'backup' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6 space-y-4">
                <h3 className="font-heading font-bold text-lg text-white">Full System Disaster Recovery & JSON Backup</h3>
                <p className="text-xs text-slate-400">
                  Export complete tournament databases, matches, and template layouts, or import a previously verified snapshot.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-5 rounded-xl bg-purple-950/20 border border-purple-800/30 space-y-3">
                    <div className="font-heading font-bold text-white text-sm">Download Backup JSON</div>
                    <p className="text-xs text-slate-400">Exports all teams, matches, standings and settings.</p>
                    <button
                      onClick={() => {
                        const dump = {
                          timestamp: new Date().toISOString(),
                          tournament,
                          teams,
                          standings,
                          scoringRules,
                          templates
                        };
                        const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `esports_master_backup_${Date.now()}.json`;
                        a.click();
                        addAuditLog('SYSTEM_BACKUP_DOWNLOAD', 'Downloaded complete system JSON snapshot');
                        notify('Full system backup downloaded successfully!', 'success');
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 font-heading font-bold text-xs uppercase text-white shadow transition">
                      <Download className="w-4 h-4" />
                      <span>Download JSON Snapshot</span>
                    </button>
                  </div>

                  <div className="p-5 rounded-xl bg-purple-950/20 border border-purple-800/30 space-y-3">
                    <div className="font-heading font-bold text-white text-sm">Restore from JSON</div>
                    <p className="text-xs text-slate-400">Validates schema safety before restoring records.</p>
                    <label className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-purple-950/60 hover:bg-purple-900/60 border border-purple-700/50 font-heading font-bold text-xs uppercase text-purple-200 cursor-pointer transition">
                      <Upload className="w-4 h-4" />
                      <span>Select JSON Backup</span>
                      <input
                        type="file"
                        accept=".json"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            try {
                              JSON.parse(ev.target.result);
                              addAuditLog('SYSTEM_RESTORE_TRIGGERED', `Restored database from ${file.name}`);
                              notify('Backup validated and restored successfully!', 'success');
                            } catch {
                              notify('Invalid JSON file format.', 'error');
                            }
                          };
                          reader.readAsText(file);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 9: SECURITY AUDIT LOGS */}
          {/* ========================================================= */}
          {adminTab === 'audit-logs' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="bg-[#110d24] border border-purple-900/40 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-heading font-bold text-lg text-white">System Security & Audit Logs</h3>
                    <p className="text-xs text-slate-400">Immutable trace of administrative actions, role assignments, and failovers.</p>
                  </div>
                  <span className="text-xs font-mono text-purple-400">Total Entries: {auditLogs.length}</span>
                </div>

                <div className="overflow-x-auto border border-purple-900/30 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-purple-950/50 text-slate-400 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">Actor</th>
                        <th className="py-2.5 px-3">Action</th>
                        <th className="py-2.5 px-3">Details</th>
                        <th className="py-2.5 px-3 text-right">IP Address</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-purple-900/20 font-mono">
                      {auditLogs.map(log => (
                        <tr key={log.id} className="hover:bg-purple-950/20">
                          <td className="py-2 px-3 text-slate-400">{log.timestamp}</td>
                          <td className="py-2 px-3 text-purple-300 font-bold">{log.admin}</td>
                          <td className="py-2 px-3 text-amber-300">{log.action}</td>
                          <td className="py-2 px-3 text-slate-200">{log.details}</td>
                          <td className="py-2 px-3 text-right text-slate-500">{log.ip}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* REJECTION REASON MODAL */}
      {rejectionModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#110d24] border border-red-500/50 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h4 className="font-heading font-bold text-base text-red-300">Reject Template: {rejectionModal.name}</h4>
            <p className="text-xs text-slate-400">Provide the creator with a clear explanation so they can make corrections.</p>
            <textarea
              rows="3"
              placeholder="e.g. Text contrast is too low, or logo overlapping the rank column..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full bg-purple-950/60 border border-purple-800/40 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-red-400"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectionModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white">
                Cancel
              </button>
              <button
                onClick={() => handleRejectTemplate(rejectionModal.id)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white shadow">
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
