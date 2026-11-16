import React, { useState } from 'react';
import { Contact } from '../types';
import { api } from '../services/api';
import {
  Plus,
  Search,
  User,
  Shield,
  Globe,
  MessageSquare,
  Trash2,
  Edit3,
  Check,
  ShieldBan,
  Clock,
  Sparkles,
  Phone,
  Sliders,
  CheckCircle2,
  X
} from 'lucide-react';

interface ContactsPageProps {
  contacts: Contact[];
  onRefreshData: () => void;
  onSelectContact: (id: number) => void;
  onNavigateToChat: () => void;
}

export const ContactsPage: React.FC<ContactsPageProps> = ({
  contacts,
  onRefreshData,
  onSelectContact,
  onNavigateToChat,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPlatform, setFilterPlatform] = useState<string>('all');
  const [isCreating, setIsCreating] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);

  const [formState, setFormState] = useState<{
    display_name: string;
    contact_identifier: string;
    phone_or_handle: string;
    platform: string;
    operating_mode: 'inherit' | 'autonomous' | 'assisted' | 'off';
    preferred_language: string;
    preferred_personality: string;
    custom_instructions: string;
    notes: string;
  }>({
    display_name: '',
    contact_identifier: '',
    phone_or_handle: '',
    platform: 'whatsapp',
    operating_mode: 'inherit',
    preferred_language: 'auto',
    preferred_personality: 'inherit',
    custom_instructions: '',
    notes: '',
  });

  const handleOpenCreate = () => {
    setFormState({
      display_name: '',
      contact_identifier: '',
      phone_or_handle: '',
      platform: 'whatsapp',
      operating_mode: 'inherit',
      preferred_language: 'auto',
      preferred_personality: 'inherit',
      custom_instructions: '',
      notes: '',
    });
    setEditingContact(null);
    setIsCreating(true);
  };

  const handleOpenEdit = (contact: Contact) => {
    setEditingContact(contact);
    setFormState({
      display_name: contact.display_name,
      contact_identifier: contact.contact_identifier,
      phone_or_handle: contact.phone_or_handle || '',
      platform: contact.platform,
      operating_mode: contact.operating_mode,
      preferred_language: contact.preferred_language,
      preferred_personality: contact.preferred_personality,
      custom_instructions: contact.custom_instructions || '',
      notes: contact.notes || '',
    });
    setIsCreating(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.display_name || !formState.contact_identifier) return;

    try {
      if (editingContact) {
        await api.updateContact(editingContact.id, formState as any);
      } else {
        await api.createContact(formState as any);
      }
      setIsCreating(false);
      setEditingContact(null);
      onRefreshData();
    } catch (e) {
      console.error('Failed to save contact', e);
    }
  };

  const handleDelete = async (contact: Contact) => {
    if (window.confirm(`Delete contact ${contact.display_name} and wipe message history?`)) {
      try {
        await api.deleteContact(contact.id);
        onRefreshData();
      } catch (e) {
        console.error('Delete failed', e);
      }
    }
  };

  const handleToggleBlock = async (contactId: number) => {
    try {
      await api.toggleBlockContact(contactId);
      onRefreshData();
    } catch (e) {
      console.error('Block toggle failed', e);
    }
  };

  const handleQuickModeChange = async (contactId: number, mode: string) => {
    try {
      await api.updateContact(contactId, { operating_mode: mode as any });
      onRefreshData();
    } catch (e) {
      console.error('Failed to update mode', e);
    }
  };

  const filtered = contacts.filter((c) => {
    const matchesSearch =
      c.display_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.contact_identifier.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.phone_or_handle && c.phone_or_handle.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesPlatform = filterPlatform === 'all' || c.platform === filterPlatform;
    return matchesSearch && matchesPlatform;
  });

  return (
    <div className="space-y-6">
      {/* Top Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-zinc-100 tracking-tight">Contact Management Dashboard</h2>
          <p className="text-xs text-zinc-400">
            Maintain independent conversation contexts, automation policies, and custom AI instructions for each person.
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Contact</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search contacts by name, handle, phone number..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Platform Filter */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs">
          {['all', 'whatsapp', 'snapchat', 'mock'].map((p) => (
            <button
              key={p}
              onClick={() => setFilterPlatform(p)}
              className={`px-3 py-1.5 rounded-lg capitalize font-semibold transition-all ${
                filterPlatform === p
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Contact Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((contact) => {
          const isBlocked = contact.is_blocked;
          const isPaused = contact.is_paused;
          const isTakeover = contact.is_takeover;

          return (
            <div
              key={contact.id}
              className={`p-5 rounded-2xl border transition-all space-y-4 ${
                isBlocked
                  ? 'bg-red-950/15 border-red-900/40'
                  : 'bg-[#0f1422] border-zinc-800/80 hover:border-zinc-700/80 shadow-md'
              }`}
            >
              {/* Card Header: Avatar, Name, Platform */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-emerald-500 flex items-center justify-center font-bold text-sm text-white shadow-md">
                    {contact.display_name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                      <span>{contact.display_name}</span>
                      {isBlocked && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-red-500/20 text-red-300">
                          Blocked
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-zinc-400 font-mono mt-0.5">
                      {contact.phone_or_handle || `@${contact.contact_identifier}`}
                    </p>
                  </div>
                </div>

                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border uppercase ${
                  contact.platform === 'whatsapp'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : contact.platform === 'snapchat'
                    ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                    : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                }`}>
                  {contact.platform}
                </span>
              </div>

              {/* Status and Mode Metadata */}
              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/60 text-xs">
                <div>
                  <span className="text-zinc-500 text-[11px] block">Automation Mode:</span>
                  <select
                    value={contact.operating_mode}
                    onChange={(e) => handleQuickModeChange(contact.id, e.target.value)}
                    className="mt-1 bg-transparent font-semibold capitalize text-zinc-200 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="inherit" className="bg-zinc-900">Inherit</option>
                    <option value="autonomous" className="bg-zinc-900">Autonomous</option>
                    <option value="assisted" className="bg-zinc-900">Assisted</option>
                    <option value="off" className="bg-zinc-900">Off</option>
                  </select>
                </div>

                <div>
                  <span className="text-zinc-500 text-[11px] block">Preferred Lang:</span>
                  <span className="mt-1 block font-mono capitalize text-indigo-300 text-xs font-semibold">
                    {contact.preferred_language || 'Auto'}
                  </span>
                </div>

                <div>
                  <span className="text-zinc-500 text-[11px] block">Personality:</span>
                  <span className="mt-1 block font-mono capitalize text-purple-300 text-xs font-semibold">
                    {contact.preferred_personality || 'Inherit'}
                  </span>
                </div>

                <div>
                  <span className="text-zinc-500 text-[11px] block">Last Interaction:</span>
                  <span className="mt-1 block text-zinc-400 text-xs font-mono">
                    {contact.last_interaction
                      ? new Date(contact.last_interaction).toLocaleDateString([], { month: 'short', day: 'numeric' })
                      : 'Never'}
                  </span>
                </div>
              </div>

              {/* Custom AI Instructions */}
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                  Custom AI Instructions:
                </span>
                <p className="text-xs text-zinc-300 bg-zinc-900/40 p-2.5 rounded-xl border border-zinc-800/50 line-clamp-2 leading-relaxed">
                  {contact.custom_instructions || contact.notes || 'No custom instructions defined. Follows global persona.'}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-800/60 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggleBlock(contact.id)}
                    className={`p-2 rounded-lg border transition-all ${
                      isBlocked
                        ? 'bg-zinc-800 text-emerald-400 border-zinc-700'
                        : 'bg-zinc-800 hover:bg-red-950/40 text-zinc-400 hover:text-red-400 border-zinc-700/60'
                    }`}
                    title={isBlocked ? 'Unblock from automation' : 'Block contact from automation'}
                  >
                    <ShieldBan className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleOpenEdit(contact)}
                    className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700/60 transition-all"
                    title="Edit contact settings & rules"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleDelete(contact)}
                    className="p-2 rounded-lg bg-zinc-800 hover:bg-red-950/40 text-zinc-400 hover:text-red-300 border border-zinc-700/60 transition-all"
                    title="Delete contact"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  onClick={() => {
                    onSelectContact(contact.id);
                    onNavigateToChat();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 font-semibold border border-indigo-500/30 transition-all active:scale-95"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Open Chat</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Create / Edit Contact */}
      {isCreating && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#0f1422] border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <User className="w-4 h-4 text-indigo-400" />
                <span>{editingContact ? 'Edit Contact & Automation Rules' : 'Add New Contact'}</span>
              </h3>
              <button
                onClick={() => setIsCreating(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-zinc-400">Display Name *</label>
                  <input
                    type="text"
                    required
                    value={formState.display_name}
                    onChange={(e) => setFormState({ ...formState, display_name: e.target.value })}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-zinc-400">Unique Identifier / ID *</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingContact}
                    value={formState.contact_identifier}
                    onChange={(e) => setFormState({ ...formState, contact_identifier: e.target.value })}
                    placeholder="e.g. 919876543210"
                    className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-zinc-400">Phone or Handle</label>
                  <input
                    type="text"
                    value={formState.phone_or_handle}
                    onChange={(e) => setFormState({ ...formState, phone_or_handle: e.target.value })}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-zinc-400">Platform</label>
                  <select
                    value={formState.platform}
                    onChange={(e) => setFormState({ ...formState, platform: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-indigo-500 capitalize"
                  >
                    <option value="whatsapp">WhatsApp (Cloud API)</option>
                    <option value="snapchat">Snapchat (Compliance)</option>
                    <option value="mock">Mock Simulator</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-zinc-400">Automation Mode</label>
                  <select
                    value={formState.operating_mode}
                    onChange={(e) => setFormState({ ...formState, operating_mode: e.target.value as any })}
                    className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-indigo-500 capitalize"
                  >
                    <option value="inherit">Inherit Global</option>
                    <option value="autonomous">Autonomous (Auto-Reply)</option>
                    <option value="assisted">Assisted (Review First)</option>
                    <option value="off">Off (Manual Only)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-zinc-400">Preferred Personality</label>
                  <select
                    value={formState.preferred_personality}
                    onChange={(e) => setFormState({ ...formState, preferred_personality: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-indigo-500 capitalize"
                  >
                    <option value="inherit">Inherit Global</option>
                    <option value="casual">Casual & Chill</option>
                    <option value="friendly">Friendly & Warm</option>
                    <option value="funny">Funny & Witty</option>
                    <option value="professional">Professional</option>
                    <option value="romantic">Romantic & Sweet</option>
                    <option value="short_direct">Short & Direct</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-zinc-400">Contact-Specific AI Instructions</label>
                <textarea
                  value={formState.custom_instructions}
                  onChange={(e) => setFormState({ ...formState, custom_instructions: e.target.value })}
                  rows={2}
                  placeholder="Instructions for the AI when chatting with this specific person (e.g. Always text in Hinglish, never discuss office work)."
                  className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-md shadow-indigo-600/20 active:scale-95"
                >
                  {editingContact ? 'Save Changes' : 'Create Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
