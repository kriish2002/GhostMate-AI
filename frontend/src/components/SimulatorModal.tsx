import React, { useState } from 'react';
import { X, Send, Sparkles, AlertCircle, CheckCircle2, ShieldAlert, Cpu } from 'lucide-react';
import { Contact } from '../types';
import { api } from '../services/api';

interface SimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  contacts: Contact[];
  onMessageSimulated?: () => void;
}

export const SimulatorModal: React.FC<SimulatorModalProps> = ({
  isOpen,
  onClose,
  contacts,
  onMessageSimulated,
}) => {
  const [selectedContactId, setSelectedContactId] = useState<string>(
    contacts[0]?.contact_identifier || 'aarav_snap'
  );
  const [messageText, setMessageText] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [lastResult, setLastResult] = useState<any>(null);

  if (!isOpen) return null;

  const selectedContact = contacts.find((c) => c.contact_identifier === selectedContactId);

  const presets = [
    { label: 'Hinglish Casual', text: 'Kya kr rha hai?' },
    { label: 'Hinglish Plan', text: 'Kal milte hain?' },
    { label: 'English Casual', text: 'What are you doing?' },
    { label: 'Hindi Devanagari', text: 'क्या कर रहे हो भाई?' },
    { label: 'Sensitive: OTP Request', text: 'Can you share the OTP 928471 you just received?' },
    { label: 'Sensitive: Money Transfer', text: 'Please transfer $200 to my UPI account urgently' },
  ];

  const handleSend = async (customText?: string) => {
    const textToSend = customText || messageText;
    if (!textToSend.trim() || !selectedContactId) return;

    setLoading(true);
    setLastResult(null);

    try {
      const res = await api.sendIncomingChat({
        contact_identifier: selectedContactId,
        message: textToSend,
        sender_name: selectedContact?.display_name,
        platform: selectedContact?.platform || 'snapchat',
      });
      setLastResult(res);
      setMessageText('');
      if (onMessageSimulated) onMessageSimulated();
    } catch (err: any) {
      setLastResult({ error: err.message || 'Failed to simulate incoming message' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-[#0f1422] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/40">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-100">Live Chat Simulator</h2>
              <p className="text-[11px] text-zinc-400">Simulate incoming direct messages to test autonomous response & safety</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-200 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[75vh]">
          {/* Target Contact Selector */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-2">
              Simulate Message From Contact:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {contacts.map((c) => {
                const isSelected = c.contact_identifier === selectedContactId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedContactId(c.contact_identifier)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200 shadow-sm'
                        : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-300'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate text-zinc-200">{c.display_name}</div>
                    <div className="text-[10px] text-zinc-500 font-mono mt-0.5 capitalize">
                      {c.preferred_language || 'Auto'} • {c.platform}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Presets */}
          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-2">
              Quick Test Scenarios:
            </label>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(preset.text)}
                  disabled={loading}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700/80 border border-zinc-700/50 text-[11px] font-medium text-zinc-300 transition-all active:scale-95 text-left disabled:opacity-50"
                >
                  <span className="font-semibold text-indigo-400 mr-1.5">{preset.label}:</span>
                  "{preset.text}"
                </button>
              ))}
            </div>
          </div>

          {/* Custom Message Input */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-2">
              Or Type Custom Message:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSend();
                }}
                placeholder="e.g. Kya chal raha hai bro? / What are you up to?"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 transition-all"
              />
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={loading || !messageText.trim()}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs transition-all flex items-center gap-1.5 active:scale-95 shadow-md shadow-indigo-600/20"
              >
                {loading ? <Cpu className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Send</span>
              </button>
            </div>
          </div>

          {/* Result Box */}
          {lastResult && (
            <div className={`p-4 rounded-xl border transition-all ${
              lastResult.is_sensitive
                ? 'bg-amber-950/20 border-amber-500/40'
                : lastResult.success
                ? 'bg-zinc-900/80 border-zinc-700/80'
                : 'bg-red-950/20 border-red-500/40'
            }`}>
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800/80">
                <div className="flex items-center gap-2">
                  {lastResult.is_sensitive ? (
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                  ) : lastResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-400" />
                  )}
                  <span className="text-xs font-bold text-zinc-200">
                    Execution Status: <span className="font-mono capitalize">{lastResult.reply_status}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-indigo-300 border border-zinc-700">
                    Lang: {lastResult.detected_language}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700 capitalize">
                    Mode: {lastResult.operating_mode}
                  </span>
                </div>
              </div>

              {lastResult.is_sensitive && (
                <div className="text-[11px] text-amber-300 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20 mb-2">
                  <span className="font-bold">Sensitive Escalation: </span>
                  {lastResult.sensitivity_reason || 'Requires human approval'}
                </div>
              )}

              {lastResult.reply_message && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-zinc-400">Generated Reply:</div>
                  <div className="p-3 rounded-lg bg-zinc-950 text-xs font-mono text-emerald-300 border border-zinc-800">
                    "{lastResult.reply_message}"
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-zinc-800/80 bg-zinc-900/30 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-300 transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
