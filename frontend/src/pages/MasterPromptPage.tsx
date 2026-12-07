import React, { useState } from 'react';
import { Copy, Download, Check, Sparkles } from 'lucide-react';

export const MasterPromptPage: React.FC<{ promptText: string }> = ({ promptText }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(promptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (format: 'txt' | 'md') => {
    const blob = new Blob([promptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MASTER_PROMPT_${Date.now()}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wordCount = promptText.trim().split(/\s+/).filter(Boolean).length;
  const charCount = promptText.length;

  return (
    <div className="p-4 max-w-5xl mx-auto space-y-4">
      {/* Top Bar with Word Count & Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900 p-4 rounded-2xl border border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="text-amber-400" size={22} /> Master Prompt Studio
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Words: <span className="text-slate-200 font-semibold">{wordCount}</span> | Characters: <span className="text-slate-200 font-semibold">{charCount}</span>
          </p>
        </div>

        {/* Action Buttons: Designed for Big Touch Targets */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={handleCopy}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-3 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-medium rounded-xl transition"
          >
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? 'Copied!' : 'Copy Prompt'}
          </button>
          <button
            onClick={() => handleDownload('md')}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-3 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 border border-slate-700 font-medium rounded-xl transition"
          >
            <Download size={18} /> .MD
          </button>
        </div>
      </div>

      {/* Editor & Viewer Canvas */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <textarea
          readOnly
          value={promptText}
          className="w-full h-[65vh] bg-slate-950 border border-slate-800 text-slate-100 font-mono text-sm p-4 rounded-xl focus:outline-none resize-none leading-relaxed"
          placeholder="No Master Prompt generated yet. Run an analysis first."
        />
      </div>
    </div>
  );
};
