export interface Contact {
  id: number;
  contact_identifier: string;
  display_name: string;
  platform: 'whatsapp' | 'snapchat' | 'mock' | string;
  phone_or_handle?: string;
  avatar_url?: string;
  is_ai_enabled: boolean;
  is_paused: boolean;
  is_blocked: boolean;
  is_takeover: boolean;
  operating_mode: 'inherit' | 'autonomous' | 'assisted' | 'off';
  preferred_language: 'auto' | 'english' | 'hindi' | 'hinglish' | 'mixed' | string;
  preferred_personality: 'inherit' | 'friendly' | 'funny' | 'professional' | 'casual' | 'romantic' | 'short_direct' | 'custom' | string;
  custom_instructions?: string;
  notes?: string;
  last_interaction?: string;
  created_at?: string;
}

export interface Conversation {
  id: number;
  contact_id: number;
  contact?: Contact;
  status: string;
  unread_count: number;
  total_messages: number;
  last_message_at: string;
  created_at: string;
}

export interface Message {
  id: number;
  conversation_id: number;
  contact_id: number;
  sender_type: 'contact' | 'ai' | 'user';
  content: string;
  detected_language?: string;
  confidence_score?: number;
  status: 'received' | 'queued_approval' | 'approved' | 'rejected' | 'sent' | 'failed';
  error_message?: string;
  platform?: string;
  platform_message_id?: string;
  is_sensitive: boolean;
  sensitivity_reason?: string;
  latency_ms: number;
  tokens_used: number;
  created_at: string;
}

export interface AISettings {
  id?: number;
  global_ai_enabled: boolean;
  operating_mode: 'off' | 'assisted' | 'autonomous';
  personality: 'friendly' | 'funny' | 'professional' | 'casual' | 'romantic' | 'short_direct' | 'custom';
  custom_system_prompt?: string;
  response_length: 'short' | 'medium' | 'detailed';
  model_name: string;
  quiet_hours_enabled: boolean;
  quiet_hours_start: string;
  quiet_hours_end: string;
  sensitive_approval_required: boolean;
  disclose_ai_responses: boolean;
  emergency_stop: boolean;
  updated_at?: string;
}

export interface AnalyticsData {
  total_contacts: number;
  total_conversations: number;
  total_messages: number;
  messages_received: number;
  ai_replies_generated: number;
  manual_takeover_messages: number;
  sensitive_escalations: number;
  pending_approvals: number;
  language_distribution: Record<string, number>;
  avg_latency_ms: number;
  active_sessions: number;
}

export interface AuditLog {
  id: number;
  event_type: string;
  actor: string;
  details?: string;
  timestamp: string;
}

export interface AdapterStatus {
  platform: string;
  name: string;
  official: boolean;
  configured: boolean;
  status: string;
  supports_incoming_webhooks: boolean;
  supports_outgoing_messages: boolean;
  notes?: string;
  phone_number_id?: string;
  api_version?: string;
  available_snap_kits?: string[];
  unsupported_capabilities?: string[];
  policy_restriction?: string;
}

export interface SnapchatPlatformStatus {
  platform: string;
  name?: string;
  official?: boolean;
  configured?: boolean;
  client_id_configured?: boolean;
  client_secret_configured?: boolean;
  client_id?: string;
  redirect_uri?: string;
  scope?: string;
  login_kit_supported: boolean;
  creative_kit_supported: boolean;
  personal_dm_supported: boolean;
  supports_outgoing_messages: boolean;
  supports_incoming_webhooks: boolean;
  session?: {
    is_connected: boolean;
    display_name?: string | null;
    avatar_url?: string | null;
    external_id?: string | null;
    connected_at?: string | null;
  };
  capabilities?: {
    name: string;
    supported: boolean;
    description: string;
  }[];
  terms_of_service_notice?: string;
}

export interface CreativeKitShareResult {
  platform: string;
  feature: string;
  official: boolean;
  share_destination: string;
  web_share_url: string;
  deep_link: string;
  caption: string;
  attachment_url: string;
  instructions: string;
}
