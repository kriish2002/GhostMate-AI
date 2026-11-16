import React, { useState, useEffect, useRef } from 'react';
import {
  Contact,
  Conversation,
  Message,
  AISettings
} from '../types';
import { api } from '../services/api';
import {
  Send,
  UserCheck,
  Pause,
  Play,
  Trash2,
  Download,
  Info,
  ShieldAlert,
  Bot,
  User,
  CheckCircle,
  Clock,
  Sparkles,
  Search,
  MessageSquare,
  AlertTriangle,
  Check,
  X,
  Edit2,
  ShieldBan,
  Save,
  Radio,
  Sliders
} from 'lucide-react';

interface LiveChatPageProps {
  contacts: Contact[];
  conversations: Conversation[];
  selectedContactId: number | null;
  onSelectContact: (id: number) => void;
  aiSettings: AISettings | null;
  onRefreshData: () => void;
  onOpenSimulator: () => void;
}

export const LiveChatPage: React.FC<LiveChatPageProps> = ({
  contacts,
  conversations,
  selectedContactId,
  onSelectContact,
  aiSettings,
  onRefreshData,
  onOpenSimulator,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [sendAsMode, setSendAsMode] = useState<'contact' | 'owner'>('owner');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showContactDetails, setShowContactDetails] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  
  // Per-contact settings editor in drawer
  const [instructionsDraft, setInstructionsDraft] = useState<string>('');
  const [personalityDraft, setPersonalityDraft] = useState<string>('inherit');
  const [languageDraft, setLanguageDraft] = useState<string>('auto');
  const [modeDraft, setModeDraft] = useState<string>('inherit');
  const [isSavingContact, setIsSavingContact] = useState<boolean>(false);

  // Inline approval editing
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editingContent, setEditingContent] = useState<string>('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeContact = contacts.find((c) => c.id === selectedContactId) || contacts[0];

  useEffect(() => {
    if (activeContact) {
      loadMessages(activeContact.id);
      setInstructionsDraft(activeContact.custom_instructions || '');
      setPersonalityDraft(activeContact.preferred_personality || 'inherit');
      setLanguageDraft(activeContact.preferred_language || 'auto');
      setModeDraft(activeContact.operating_mode || 'inherit');
    }
  }, [activeContact?.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadMessages = async (contactId: number) => {
    try {
      const data = await api.getMessages(contactId);
      setMessages(data);
    } catch (e) {
      console.error('Failed to load messages', e);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSend = async () => {
    if (!inputText.trim() || !activeContact) return;
    const text = inputText.trim();
    setInputText('');
    setLoading(true);

    try {
      if (sendAsMode === 'contact') {
        // Simulate incoming message from this contact
        await api.sendIncomingChat({
          contact_identifier: activeContact.contact_identifier,
          message: text,
          sender_name: activeContact.display_name,
          platform: activeContact.platform,
        });
      } else {
        // Owner manual message send
        await api.sendManualMessage(activeContact.id, text);
      }
      await loadMessages(activeContact.id);
      onRefreshData();
    } catch (e) {
      console.error('Failed to send message', e);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveInline = async (msg: Message, customContent?: string) => {
    try {
      await api.handleApproval(msg.id, 'approve', customContent);
      setEditingMsgId(null);
      await loadMessages(activeContact.id);
      onRefreshData();
    } catch (e) {
      console.error('Inline approval failed', e);
    }
  };

  const handleRejectInline = async (msgId: number) => {
    try {
      await api.handleApproval(msgId, 'reject');
      setEditingMsgId(null);
      await loadMessages(activeContact.id);
      onRefreshData();
    } catch (e) {
      console.error('Inline rejection failed', e);
    }
  };

  const handleSaveContactSettings = async () => {
    if (!activeContact) return;
    setIsSavingContact(true);
    try {
      await api.updateContact(activeContact.id, {
        custom_instructions: instructionsDraft,
        preferred_personality: personalityDraft,
        preferred_language: languageDraft,
        operating_mode: modeDraft as any,
      });
      onRefreshData();
    } catch (e) {
      console.error('Failed to update contact settings', e);
    } finally {
      setIsSavingContact(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!activeContact) return;
    try {
      await api.toggleBlockContact(activeContact.id);
      onRefreshData();
    } catch (e) {
      console.error('Failed to toggle block status', e);
    }
  };

  const handleToggleTakeover = async () => {
    if (!activeContact) return;
    try {
      await api.toggleTakeover(activeContact.id);
      onRefreshData();
    } catch (e) {
      console.error('Takeover toggle failed', e);
    }
  };

  const handleTogglePause = async () => {
    if (!activeContact) return;
    try {
      if (activeContact.is_paused) {
        await api.resumeConversation(activeContact.id);
      } else {
        await api.pauseConversation(activeContact.id);
      }
      onRefreshData();
    } catch (e) {
      console.error('Pause/resume toggle failed', e);
    }
  };

  const handleClearHistory = async () => {
    if (!activeContact) return;
    if (window.confirm(`Clear all conversation memory for ${activeContact.display_name}?`)) {
      try {
        await api.deleteConversation(activeContact.id);
        setMessages([]);
        onRefreshData();
      } catch (e) {
        console.error('Delete conversation failed', e);
      }
    }
  };

  const handleExport = async () => {
    if (!activeContact) return;
    try {
      const data = await api.exportConversation(activeContact.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ghostmate_chat_${activeContact.contact_identifier}.json`;
      a.click();
    } catch (e) {
      console.error('Export failed', e);
    }
  };

  const filteredContacts = contacts.filter((c) =>
    c.display_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.contact_identifier.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-[calc(100vh-6.5rem)] rounded-2xl bg-[#0e131f] border border-zinc-800/80 overflow-hidden shadow-2xl">
      {/* Column 1: Contacts & Conversations Directory */}
      <div className="w-72 border-r border-zinc-800/80 flex flex-col bg-[#0b0f17]/90">
        <div className="p-3.5 border-b border-zinc-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">Conversations</span>
            <span className="text-[11px] font-mono text-zinc-500">{contacts.length}</span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-900/60 p-2 space-y-1">
          {filteredContacts.map((c) => {
            const isSelected = activeContact?.id === c.id;
            return (
              <div
                key={c.id}
                onClick={() => onSelectContact(c.id)}
                className={`p-3 rounded-xl cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-indigo-600/15 border border-indigo-500/30'
                    : 'hover:bg-zinc-800/40 border border-transparent'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold truncate ${isSelected ? 'text-indigo-200' : 'text-zinc-200'}`}>
                    {c.display_name}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 capitalize">
                    {c.platform}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-zinc-500 mt-1">
                  <span className="truncate">{c.phone_or_handle || `@${c.contact_identifier}`}</span>
                  <div className="flex items-center gap-1">
                    {c.is_blocked && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 font-mono">
                        Blocked
                      </span>
                    )}
                    {c.is_takeover && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-mono">
                        Takeover
                      </span>
                    )}
                    {c.is_paused && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 font-mono">
                        Paused
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Column 2: Live Message Stream & Interactive Bubble Controls */}
      <div className="flex-1 flex flex-col bg-[#0e131f]">
        {/* Top Action Bar */}
        {activeContact && (
          <div className="h-16 px-5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-500 via-purple-500 to-teal-500 flex items-center justify-center font-bold text-xs text-white shadow-md">
                {activeContact.display_name.charAt(0)}
              </div>
              <div>
                <div className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                  <span>{activeContact.display_name}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 capitalize border border-zinc-700/50">
                    {activeContact.platform}
                  </span>
                  {activeContact.is_blocked && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-red-950/60 text-red-400 border border-red-800/60">
                      Automation Blocked
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                  <span className="font-mono">{activeContact.phone_or_handle || `@${activeContact.contact_identifier}`}</span>
                  <span>•</span>
                  <span className={`font-medium ${
                    activeContact.is_blocked
                      ? 'text-red-400'
                      : activeContact.is_takeover
                      ? 'text-amber-400'
                      : activeContact.is_paused
                      ? 'text-zinc-500'
                      : 'text-emerald-400'
                  }`}>
                    {activeContact.is_blocked
                      ? 'Blocked'
                      : activeContact.is_takeover
                      ? 'Manual Takeover'
                      : activeContact.is_paused
                      ? 'Paused'
                      : `Mode: ${activeContact.operating_mode}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Top Toolbar Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleTakeover}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                  activeContact.is_takeover
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border-zinc-700/60'
                }`}
                title="Take manual control over this conversation"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{activeContact.is_takeover ? 'Release Takeover' : 'Takeover'}</span>
              </button>

              <button
                onClick={handleTogglePause}
                className={`p-2 rounded-lg text-xs font-semibold transition-all border ${
                  activeContact.is_paused
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border-zinc-700/60'
                }`}
                title={activeContact.is_paused ? 'Resume AI auto-reply' : 'Pause AI auto-reply'}
              >
                {activeContact.is_paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>

              <button
                onClick={handleExport}
                className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700/60 text-xs transition-all"
                title="Export conversation transcript (JSON)"
              >
                <Download className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={handleClearHistory}
                className="p-2 rounded-lg bg-zinc-800 hover:bg-red-950/40 text-zinc-400 hover:text-red-300 border border-zinc-700/60 text-xs transition-all"
                title="Wipe conversation history"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setShowContactDetails(!showContactDetails)}
                className={`p-2 rounded-lg border text-xs transition-all ${
                  showContactDetails
                    ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400 border-zinc-700/60'
                }`}
                title="Toggle contact rules & settings panel"
              >
                <Sliders className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-zinc-500">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-zinc-300">No messages yet with {activeContact?.display_name}</h4>
                <p className="text-xs text-zinc-500 max-w-sm">
                  Send a message below or simulate an incoming message in English, Hindi, or Hinglish!
                </p>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isContact = msg.sender_type === 'contact';
              const isAI = msg.sender_type === 'ai';
              const isUser = msg.sender_type === 'user';
              const isQueued = msg.status === 'queued_approval';
              const isFailed = msg.status === 'failed';

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isContact ? 'items-start' : 'items-end'}`}
                >
                  {/* Sender Metadata */}
                  <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 mb-1 px-1">
                    {isContact && <span className="font-semibold text-zinc-300">{activeContact?.display_name}</span>}
                    {isAI && (
                      <span className="font-semibold text-indigo-400 flex items-center gap-1">
                        <Bot className="w-3 h-3" /> GhostMate AI
                      </span>
                    )}
                    {isUser && (
                      <span className="font-semibold text-purple-400 flex items-center gap-1">
                        <User className="w-3 h-3" /> You (Owner)
                      </span>
                    )}
                    <span>•</span>
                    <span className="font-mono text-zinc-500">
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {msg.detected_language && msg.detected_language !== 'unknown' && (
                      <span className="font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 capitalize">
                        {msg.detected_language}
                      </span>
                    )}
                  </div>

                  {/* Message Bubble */}
                  <div
                    className={`max-w-lg p-3.5 rounded-2xl text-xs leading-relaxed transition-all ${
                      isContact
                        ? 'bg-zinc-800/90 text-zinc-100 rounded-tl-sm border border-zinc-700/60'
                        : isAI
                        ? isQueued
                          ? 'bg-[#181829] text-amber-100 border-2 border-amber-500/60 rounded-tr-sm shadow-lg'
                          : isFailed
                          ? 'bg-red-950/40 text-red-200 border border-red-500/50 rounded-tr-sm'
                          : 'bg-indigo-600 text-white rounded-tr-sm shadow-md shadow-indigo-600/15'
                        : 'bg-purple-600 text-white rounded-tr-sm shadow-md shadow-purple-600/15'
                    }`}
                  >
                    {/* Header for queued suggestions */}
                    {isQueued && (
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-amber-500/30 text-[11px] font-bold text-amber-300">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                          AI Suggested Reply
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300">
                          {msg.sensitivity_reason || 'Requires Approval'}
                        </span>
                      </div>
                    )}

                    {/* Inline Editor if editing */}
                    {editingMsgId === msg.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editingContent}
                          onChange={(e) => setEditingContent(e.target.value)}
                          rows={3}
                          className="w-full p-2.5 rounded-lg bg-zinc-950 border border-amber-500 text-xs text-white focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => setEditingMsgId(null)}
                            className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleApproveInline(msg, editingContent)}
                            className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                          >
                            Save & Deliver
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>{msg.content}</div>
                    )}

                    {/* Delivery failure details */}
                    {isFailed && msg.error_message && (
                      <div className="mt-2 pt-2 border-t border-red-500/30 text-[11px] text-red-300 flex items-start gap-1.5 font-mono">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
                        <span>{msg.error_message}</span>
                      </div>
                    )}

                    {/* Interactive Approve & Reject Buttons on Queued Bubbles */}
                    {isQueued && editingMsgId !== msg.id && (
                      <div className="mt-3 pt-2.5 border-t border-amber-500/30 flex items-center justify-between gap-2">
                        <button
                          onClick={() => {
                            setEditingMsgId(msg.id);
                            setEditingContent(msg.content);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 text-[11px] font-semibold transition-all border border-zinc-700/60"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleRejectInline(msg.id)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900/80 hover:bg-red-950/60 text-zinc-400 hover:text-red-300 text-[11px] font-semibold transition-all border border-zinc-700/60"
                          >
                            <X className="w-3 h-3" />
                            <span>Reject</span>
                          </button>

                          <button
                            onClick={() => handleApproveInline(msg)}
                            className="flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-all shadow-sm active:scale-95"
                          >
                            <Check className="w-3 h-3" />
                            <span>Approve & Deliver</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bubble Footer status badge */}
                  <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-zinc-400">
                    {msg.status === 'sent' && isAI && (
                      <span className="text-zinc-400 flex items-center gap-1 font-mono">
                        <CheckCircle className="w-3 h-3 text-emerald-400" /> Delivered • {msg.latency_ms}ms
                      </span>
                    )}
                    {msg.status === 'failed' && (
                      <span className="text-red-400 flex items-center gap-1 font-mono">
                        <AlertTriangle className="w-3 h-3" /> Delivery Failed
                      </span>
                    )}
                    {msg.status === 'rejected' && (
                      <span className="text-zinc-500 font-mono">
                        Rejected by owner
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer Bar */}
        <div className="p-4 border-t border-zinc-800/80 bg-zinc-950/50 space-y-2.5">
          {/* Mode Switch & Presets */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-400 font-medium">Composer Mode:</span>
              <button
                type="button"
                onClick={() => setSendAsMode('owner')}
                className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  sendAsMode === 'owner'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Send as You (Owner)
              </button>
              <button
                type="button"
                onClick={() => setSendAsMode('contact')}
                className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  sendAsMode === 'contact'
                    ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Simulate {activeContact?.display_name || 'Contact'}
              </button>
            </div>

            <button
              onClick={onOpenSimulator}
              className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Incoming Test Presets</span>
            </button>
          </div>

          {/* Input & Action */}
          <div className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder={
                sendAsMode === 'contact'
                  ? `Type incoming message from ${activeContact?.display_name} (e.g. Kya kr rha hai?)...`
                  : `Type outgoing message directly as owner to ${activeContact?.display_name}...`
              }
              className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
            />
            <button
              onClick={handleSend}
              disabled={loading || !inputText.trim()}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs text-white transition-all flex items-center gap-1.5 shadow-md active:scale-95 disabled:opacity-50 ${
                sendAsMode === 'owner'
                  ? 'bg-purple-600 hover:bg-purple-500 shadow-purple-600/20'
                  : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/20'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </div>
        </div>
      </div>

      {/* Column 3: Contact Intelligence, Memory & Rules Drawer */}
      {showContactDetails && activeContact && (
        <div className="w-80 border-l border-zinc-800/80 bg-[#0b0f17]/95 p-5 space-y-5 overflow-y-auto">
          <div className="space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Contact Rules & Memory</h3>
            <p className="text-[11px] text-zinc-500">Contact-specific personality and automation rules</p>
          </div>

          {/* Quick Info Card */}
          <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-500">Platform:</span>
              <span className="font-mono text-zinc-200 capitalize">{activeContact.platform}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Identifier:</span>
              <span className="font-mono text-zinc-300 text-[11px] truncate">{activeContact.phone_or_handle || `@${activeContact.contact_identifier}`}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Last Active:</span>
              <span className="font-mono text-zinc-400 text-[11px]">
                {activeContact.last_interaction ? new Date(activeContact.last_interaction).toLocaleTimeString() : 'Never'}
              </span>
            </div>
          </div>

          {/* Per-Contact Operating Mode */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-400 block">Operating Mode Override</label>
            <select
              value={modeDraft}
              onChange={(e) => setModeDraft(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 capitalize"
            >
              <option value="inherit">Inherit Global Mode ({aiSettings?.operating_mode})</option>
              <option value="autonomous">Autonomous (Auto-respond safe messages)</option>
              <option value="assisted">Assisted (Always queue for approval)</option>
              <option value="off">Off (Disable AI for this contact)</option>
            </select>
          </div>

          {/* Per-Contact Personality */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-400 block">Preferred Personality</label>
            <select
              value={personalityDraft}
              onChange={(e) => setPersonalityDraft(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 capitalize"
            >
              <option value="inherit">Inherit Global ({aiSettings?.personality})</option>
              <option value="casual">Casual & Chill</option>
              <option value="friendly">Friendly & Warm</option>
              <option value="funny">Funny & Witty</option>
              <option value="professional">Professional & Crisp</option>
              <option value="romantic">Romantic & Sweet</option>
              <option value="short_direct">Short & Direct</option>
            </select>
          </div>

          {/* Per-Contact Language */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-400 block">Preferred Language</label>
            <select
              value={languageDraft}
              onChange={(e) => setLanguageDraft(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 capitalize"
            >
              <option value="auto">Auto-detect per message</option>
              <option value="hinglish">Hinglish (Colloquial)</option>
              <option value="hindi">Hindi (Devanagari)</option>
              <option value="english">English</option>
              <option value="mixed">Mixed Hindi-English</option>
            </select>
          </div>

          {/* Per-Contact Custom Instructions */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-400 block">Contact-Specific AI Instructions</label>
            <textarea
              value={instructionsDraft}
              onChange={(e) => setInstructionsDraft(e.target.value)}
              rows={3}
              placeholder="e.g. College buddy. Be super casual. Never commit to morning meetings."
              className="w-full p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Save Button */}
          <button
            onClick={handleSaveContactSettings}
            disabled={isSavingContact}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 active:scale-95 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSavingContact ? 'Saving...' : 'Save Contact Rules'}</span>
          </button>

          {/* Block / Exclude Contact */}
          <div className="pt-2 border-t border-zinc-800/80">
            <button
              onClick={handleToggleBlock}
              className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-all border ${
                activeContact.is_blocked
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-emerald-400 border-zinc-700'
                  : 'bg-red-950/30 hover:bg-red-950/60 text-red-400 border-red-800/40'
              }`}
            >
              <ShieldBan className="w-3.5 h-3.5" />
              <span>{activeContact.is_blocked ? 'Unblock Contact' : 'Block Contact from Automation'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
