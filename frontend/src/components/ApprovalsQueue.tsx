import React, { useState } from 'react';
import { ShieldAlert, Check, X, Edit2, Send, Bot, Clock, AlertTriangle } from 'lucide-react';
import { Message, Contact } from '../types';
import { api } from '../services/api';

interface ApprovalsQueueProps {
  pendingMessages: Message[];
  contacts?: Contact[];
  onActionComplete: () => void;
}

export const ApprovalsQueue: React.FC<ApprovalsQueueProps> = ({
  pendingMessages,
  contacts = [],
  onActionComplete,
}) => {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editedText, setEditedText] = useState<string>('');
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [lastActionResult, setLastActionResult] = useState<{ id: number; error?: string } | null>(null);

  if (pendingMessages.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-zinc-900/30 border border-zinc-800/80 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
          <Check className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-zinc-200">No Messages Awaiting Approval</h4>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto">
            All outgoing messages are either delivered or operating autonomously under active safety filters.
          </p>
        </div>
      </div>
    );
  }

  const handleApprove = async (msg: Message) => {
    setLoadingId(msg.id);
    setLastActionResult(null);
    try {
      const content = editingId === msg.id ? editedText : undefined;
      const res = await api.handleApproval(msg.id, 'approve', content);
      if (res.status === 'failed' && res.error) {
        setLastActionResult({ id: msg.id, error: res.error });
      }
      setEditingId(null);
      onActionComplete();
    } catch (e: any) {
      console.error('Approval failed', e);
      setLastActionResult({ id: msg.id, error: e?.message || 'Approval dispatch failed' });
    } finally {
      setLoadingId(null);
    }
  };

  const handleReject = async (msgId: number) => {
    setLoadingId(msgId);
    setLastActionResult(null);
    try {
      await api.handleApproval(msgId, 'reject');
      setEditingId(null);
      onActionComplete();
    } catch (e: any) {
      console.error('Rejection failed', e);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            Human Approval Queue ({pendingMessages.length})
          </h3>
          <p className="text-xs text-zinc-500">
            Messages queued in Assisted Mode or flagged by Safety Gating (financial, OTP, legal)
          </p>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 font-semibold">
          High-Risk Safeguard Active
        </span>
      </div>

      <div className="grid gap-3">
        {pendingMessages.map((msg) => {
          const contact = contacts.find((c) => c.id === msg.contact_id);
          const contactName = contact?.display_name || `Contact #${msg.contact_id}`;
          const contactIdentifier = contact?.contact_identifier || '';
          const platform = contact?.platform || msg.platform || 'mock';

          return (
            <div
              key={msg.id}
              className="p-4 rounded-xl bg-[#0f1422] border border-amber-500/40 shadow-lg space-y-3 transition-all"
            >
              {/* Header */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-zinc-100">{contactName}</span>
                  <span className="text-zinc-500 font-mono text-[11px]">@{contactIdentifier}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 capitalize">
                    {platform}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {msg.sensitivity_reason || 'Assisted Mode Review'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-zinc-500 font-mono text-[11px]">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>

              {/* Suggested Message Body */}
              <div>
                <div className="text-[11px] font-semibold text-zinc-400 mb-1 flex items-center gap-1">
                  <Bot className="w-3 h-3 text-indigo-400" />
                  <span>AI Suggested Reply:</span>
                </div>

                {editingId === msg.id ? (
                  <textarea
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    rows={3}
                    className="w-full p-3 rounded-xl bg-zinc-950 border border-amber-500/60 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                  />
                ) : (
                  <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 text-xs text-zinc-200 leading-relaxed font-sans">
                    {msg.content}
                  </div>
                )}
              </div>

              {/* Delivery failure warning if previous attempt failed */}
              {lastActionResult?.id === msg.id && lastActionResult.error && (
                <div className="p-2.5 rounded-lg bg-red-950/40 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Delivery failed: {lastActionResult.error}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  {editingId === msg.id ? (
                    <button
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold"
                    >
                      Cancel Edit
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingId(msg.id);
                        setEditedText(msg.content);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-all"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit Response</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    disabled={loadingId === msg.id}
                    onClick={() => handleReject(msg.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-red-950/40 text-zinc-400 hover:text-red-300 text-xs font-semibold transition-all border border-zinc-700/60"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>

                  <button
                    disabled={loadingId === msg.id}
                    onClick={() => handleApprove(msg)}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 active:scale-95"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{editingId === msg.id ? 'Save & Deliver' : 'Approve & Deliver'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
