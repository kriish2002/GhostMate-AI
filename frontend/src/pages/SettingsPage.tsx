import React, { useState } from 'react';
import { AISettings } from '../types';
import { api } from '../services/api';
import { Settings, ShieldAlert, Cpu, Power, AlertTriangle, Check, Sparkles } from 'lucide-react';

interface SettingsPageProps {
  aiSettings: AISettings | null;
  onRefreshData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  aiSettings,
  onRefreshData,
}) => {
  const [formData, setFormData] = useState<Partial<AISettings>>({
    global_ai_enabled: aiSettings?.global_ai_enabled ?? true,
    operating_mode: aiSettings?.operating_mode || 'autonomous',
    model_name: aiSettings?.model_name || 'gemini-2.5-flash',
    sensitive_approval_required: aiSettings?.sensitive_approval_required ?? true,
    emergency_stop: aiSettings?.emergency_stop ?? false,
    disclose_ai_responses: aiSettings?.disclose_ai_responses ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.updateAISettings(formData);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      onRefreshData();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-400" />
          Autonomous System Control & Settings
        </h2>
        <p className="text-xs text-zinc-400">
          Global autonomous operating mode, Gemini model selection, safety escalation rules, and emergency kill switches.
        </p>
      </div>

      {/* Global AI Switch */}
      <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
              <Power className="w-4 h-4 text-emerald-400" />
              Global AI Autonomous Switch
            </span>
            <p className="text-xs text-zinc-400">
              When disabled, GhostMate stops all automated text generation and stays completely silent.
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={formData.global_ai_enabled}
              onChange={(e) => setFormData({ ...formData, global_ai_enabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
          </label>
        </div>
      </div>

      {/* Operating Mode Selector (Mode 1, Mode 2, Mode 3) */}
      <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
          Autonomous Operating Mode (3 Modes)
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'off',
              title: 'Mode 1: OFF',
              badge: 'Manual Only',
              desc: 'AI does not generate or send replies automatically.',
            },
            {
              id: 'assisted',
              title: 'Mode 2: ASSISTED',
              badge: 'Approval Required',
              desc: 'AI drafts replies in background and waits for human one-click approval.',
            },
            {
              id: 'autonomous',
              title: 'Mode 3: AUTONOMOUS',
              badge: 'Fully Automated',
              desc: 'AI processes and sends natural replies automatically via verified adapter.',
            },
          ].map((mode) => {
            const isSelected = formData.operating_mode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setFormData({ ...formData, operating_mode: mode.id as any })}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200 shadow-md'
                    : 'bg-zinc-900/40 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-200">{mode.title}</span>
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                    {mode.badge}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">{mode.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Gemini Model Selection */}
      <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          Google Gemini Model Selection
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', desc: 'Ultra-fast, lowest latency, optimal for real-time mobile chatting.' },
            { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', desc: 'Deep reasoning, advanced nuances and multi-turn complex context.' },
            { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', desc: 'High speed, reliable fallback architecture.' },
            { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', desc: 'High capability model for intensive context recall.' },
          ].map((m) => {
            const isSelected = formData.model_name === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setFormData({ ...formData, model_name: m.id })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                    : 'bg-zinc-900/40 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-200 font-mono">{m.name}</div>
                <div className="text-[11px] text-zinc-500 mt-0.5">{m.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sensitive Message Safety Filter Toggle */}
      <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 flex items-center justify-between">
        <div className="space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            Mandatory Sensitive-Message Approval Gate
          </span>
          <p className="text-xs text-zinc-400 max-w-lg">
            Automatically intercepts and escalates messages involving OTPs, passwords, bank accounts, financial transfers, and medical/legal emergencies for human review before sending.
          </p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={formData.sensitive_approval_required}
            onChange={(e) => setFormData({ ...formData, sensitive_approval_required: e.target.checked })}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
        </label>
      </div>

      {/* Emergency Kill Switch */}
      <div className={`p-5 rounded-2xl border transition-all ${
        formData.emergency_stop
          ? 'bg-red-950/40 border-red-500 shadow-xl'
          : 'bg-[#111726]/80 border-zinc-800/80'
      }`}>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Emergency Stop (Global Killswitch)
            </span>
            <p className="text-xs text-zinc-400 max-w-lg">
              Instantly halts all automated replies across all contacts and adapters. No messages will be dispatched until turned off.
            </p>
          </div>
          <button
            onClick={() => setFormData({ ...formData, emergency_stop: !formData.emergency_stop })}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md ${
              formData.emergency_stop
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-red-600/30 hover:bg-red-600/40 text-red-300 border border-red-500/50'
            }`}
          >
            {formData.emergency_stop ? 'Deactivate Killswitch' : 'Engage Emergency Stop'}
          </button>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all active:scale-95 disabled:opacity-50"
        >
          {saved ? <Check className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          <span>{saving ? 'Saving...' : saved ? 'Saved Successfully!' : 'Save System Settings'}</span>
        </button>
      </div>
    </div>
  );
};
