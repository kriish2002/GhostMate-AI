import {
  Contact,
  Conversation,
  Message,
  AISettings,
  AnalyticsData,
  AuditLog,
  AdapterStatus,
  SnapchatPlatformStatus,
  CreativeKitShareResult
} from '../types';

const API_BASE = '/api';

export const api = {
  // Contacts
  getContacts: async (): Promise<Contact[]> => {
    const res = await fetch(`${API_BASE}/contacts`);
    return res.json();
  },
  
  createContact: async (data: Partial<Contact>): Promise<Contact> => {
    const res = await fetch(`${API_BASE}/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  updateContact: async (contactId: number, data: Partial<Contact>): Promise<Contact> => {
    const res = await fetch(`${API_BASE}/contacts/${contactId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  deleteContact: async (contactId: number): Promise<{ success: boolean; message: string }> => {
    const res = await fetch(`${API_BASE}/contacts/${contactId}`, {
      method: 'DELETE',
    });
    return res.json();
  },

  toggleBlockContact: async (contactId: number): Promise<{ success: boolean; is_blocked: boolean }> => {
    const res = await fetch(`${API_BASE}/contacts/${contactId}/block`, {
      method: 'POST',
    });
    return res.json();
  },

  // Conversations
  getConversations: async (): Promise<Conversation[]> => {
    const res = await fetch(`${API_BASE}/conversations`);
    return res.json();
  },

  getMessages: async (contactId: number): Promise<Message[]> => {
    const res = await fetch(`${API_BASE}/messages/${contactId}`);
    return res.json();
  },

  pauseConversation: async (contactId: number) => {
    const res = await fetch(`${API_BASE}/conversations/${contactId}/pause`, { method: 'POST' });
    return res.json();
  },

  resumeConversation: async (contactId: number) => {
    const res = await fetch(`${API_BASE}/conversations/${contactId}/resume`, { method: 'POST' });
    return res.json();
  },

  toggleTakeover: async (contactId: number) => {
    const res = await fetch(`${API_BASE}/conversations/${contactId}/takeover`, { method: 'POST' });
    return res.json();
  },

  deleteConversation: async (contactId: number) => {
    const res = await fetch(`${API_BASE}/conversations/${contactId}`, { method: 'DELETE' });
    return res.json();
  },

  exportConversation: async (contactId: number) => {
    const res = await fetch(`${API_BASE}/analytics/export/${contactId}`);
    return res.json();
  },

  // Chat
  sendIncomingChat: async (payload: {
    contact_identifier: string;
    message: string;
    sender_name?: string;
    platform?: string;
  }) => {
    const res = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  sendManualMessage: async (contactId: number, content: string) => {
    const res = await fetch(`${API_BASE}/chat/manual-send?contact_id=${contactId}&content=${encodeURIComponent(content)}`, {
      method: 'POST',
    });
    return res.json();
  },

  // Approvals
  getPendingApprovals: async (): Promise<Message[]> => {
    const res = await fetch(`${API_BASE}/approvals`);
    return res.json();
  },

  handleApproval: async (messageId: number, action: 'approve' | 'reject' | 'edit_and_approve', editedContent?: string) => {
    const res = await fetch(`${API_BASE}/approvals/${messageId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, edited_content: editedContent }),
    });
    return res.json();
  },

  // AI & Modes
  getAISettings: async (): Promise<AISettings> => {
    const res = await fetch(`${API_BASE}/ai/settings`);
    return res.json();
  },

  updateAISettings: async (data: Partial<AISettings>): Promise<AISettings> => {
    const res = await fetch(`${API_BASE}/ai/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  toggleEmergencyStop: async (): Promise<{ success: boolean; emergency_stop: boolean; message: string }> => {
    const res = await fetch(`${API_BASE}/ai/emergency-stop`, { method: 'POST' });
    return res.json();
  },

  getPersonalities: async () => {
    const res = await fetch(`${API_BASE}/ai/personalities`);
    return res.json();
  },

  testGenerateAI: async (payload: {
    contact_id: number;
    user_prompt?: string;
    personality_override?: string;
    language_override?: string;
  }) => {
    const res = await fetch(`${API_BASE}/ai/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  // Analytics & Audits
  getAnalytics: async (): Promise<AnalyticsData> => {
    const res = await fetch(`${API_BASE}/analytics`);
    return res.json();
  },

  getAuditLogs: async (limit: number = 60): Promise<AuditLog[]> => {
    const res = await fetch(`${API_BASE}/analytics/audit-logs?limit=${limit}`);
    return res.json();
  },

  // Messaging Platform Adapters
  getAdapters: async (): Promise<{ adapters: AdapterStatus[] }> => {
    const res = await fetch(`${API_BASE}/platform/adapters`);
    return res.json();
  },

  verifyWhatsApp: async (): Promise<{ valid: boolean; details: string }> => {
    const res = await fetch(`${API_BASE}/platform/whatsapp/verify`);
    return res.json();
  },

  // Snapchat Snap Kit Official Endpoints
  getSnapchatStatus: async (): Promise<SnapchatPlatformStatus> => {
    const res = await fetch(`${API_BASE}/platform/snapchat-status`);
    return res.json();
  },

  getSnapchatLoginUrl: async (state?: string): Promise<{
    login_url: string | null;
    raw_auth_url: string;
    client_id_configured: boolean;
    client_secret_configured: boolean;
    redirect_uri: string;
    scope: string;
    state: string;
  }> => {
    const query = state ? `?state=${encodeURIComponent(state)}` : '';
    const res = await fetch(`${API_BASE}/platform/snapchat/login/url${query}`);
    return res.json();
  },

  disconnectSnapchat: async (): Promise<{ success: boolean; message: string }> => {
    const res = await fetch(`${API_BASE}/platform/snapchat/disconnect`, {
      method: 'POST',
    });
    return res.json();
  },

  shareCreativeKit: async (payload: { content: string; attachment_url?: string; caption?: string }): Promise<CreativeKitShareResult> => {
    const res = await fetch(`${API_BASE}/platform/snapchat/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
};
