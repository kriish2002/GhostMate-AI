import React, { useState } from 'react';
import { Contact, Message } from '../types';
import { api } from '../services/api';
import { Brain, Download, Trash2, ShieldCheck, Database, HardDrive, Lock } from 'lucide-react';

interface MemoryPageProps {
  contacts: Contact[];
  onRefreshData: () => void;
}

export const MemoryPage: React.FC<MemoryPageProps> = ({
  contacts,
  onRefreshData,
}) => {
  const [selectedContactId, setSelectedContactId] = useState<number>(contacts[0]?.id || 1);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const selectedContact = contacts.find((c) => c.id === selectedContactId) || contacts[0];

  const handleFetchMessages = async (cid: number) => {
    setSelectedContactId(cid);
    setLoading(true);
    try {
      const data = await api.getMessages(cid);
      setMessages(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    if (!selectedContact) return;
    try {
      const data = await api.exportConversation(selectedContact.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ghostmate_export_${selectedContact.contact_identifier}.json`;
      a.click();
    } catch (e) {
      console.error(e);
    }
  };

  const handleClear = async () => {
    if (!selectedContact) return;
    if (window.confirm(`Are you sure you want to delete all messages for ${selectedContact.display_name}?`)) {
      try {
        await api.deleteConversation(selectedContact.id);
        setMessages([]);
        onRefreshData();
      } catch (e) {
        console.error(e);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
          <Brain className="w-5 h-5 text-indigo-400" />
          Persistent Memory & Context Engine
        </h2>
        <p className="text-xs text-zinc-400">
          Contact-wise isolated conversation storage, fact memory, context window controls, and export tools.
        </p>
      </div>

      {/* Security Banner */}
      <div className="p-4 rounded-xl bg-[#111726] border border-emerald-500/30 flex items-center gap-3">
        <Lock className="w-5 h-5 text-emerald-400 shrink-0" />
        <div className="text-xs">
          <span className="font-bold text-emerald-300">Strict Memory Isolation Guaranteed: </span>
          <span className="text-zinc-400">
            Each contact's context window is strictly isolated in SQLite. Contact A's chat history is never injected into Contact B's session.
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Contact Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
            Contacts in Memory
          </label>
          <div className="rounded-2xl bg-[#111726]/80 border border-zinc-800/80 p-2 space-y-1">
            {contacts.map((c) => {
              const isSelected = c.id === selectedContact?.id;
              return (
                <button
                  key={c.id}
                  onClick={() => handleFetchMessages(c.id)}
                  className={`w-full p-2.5 rounded-xl text-left transition-all ${
                    isSelected
                      ? 'bg-indigo-600/20 border border-indigo-500/40 text-indigo-200'
                      : 'hover:bg-zinc-800/40 text-zinc-400'
                  }`}
                >
                  <div className="text-xs font-semibold text-zinc-200">{c.display_name}</div>
                  <div className="text-[10px] text-zinc-500 font-mono">@{c.contact_identifier}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Contact Memory Transcript & Tools */}
        <div className="md:col-span-2 space-y-4">
          {selectedContact && (
            <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800/60">
                <div>
                  <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                    <Database className="w-4 h-4 text-indigo-400" />
                    Memory Bank: {selectedContact.display_name}
                  </h3>
                  <p className="text-[11px] text-zinc-500 font-mono">@{selectedContact.contact_identifier} • Platform: {selectedContact.platform}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExport}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 border border-zinc-700 transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>

                  <button
                    onClick={handleClear}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-xs font-semibold text-red-300 border border-red-500/30 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Messages</span>
                  </button>
                </div>
              </div>

              {/* Facts / Notes */}
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-1 text-xs">
                <span className="font-semibold text-zinc-400">Context Notes & Key Preferences:</span>
                <p className="text-zinc-300 font-sans">
                  {selectedContact.notes || 'No custom facts recorded.'}
                </p>
              </div>

              {/* Message transcript list */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-zinc-400">
                  Cached Conversation Turns ({messages.length}):
                </span>
                <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                  {messages.length === 0 ? (
                    <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/40 text-center text-xs text-zinc-500">
                      Click the contact above or start a chat to view cached turns.
                    </div>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800/60 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between text-[10px] text-zinc-500">
                          <span className="font-mono uppercase font-semibold text-indigo-300">
                            {m.sender_type === 'contact' ? selectedContact.display_name : 'GhostMate AI'}
                          </span>
                          <span className="font-mono">
                            {new Date(m.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-zinc-200 font-mono text-[11px] leading-relaxed">
                          {m.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
