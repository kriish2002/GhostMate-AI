import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { SimulatorModal } from './components/SimulatorModal';
import { ApprovalsQueue } from './components/ApprovalsQueue';

import { LiveChatPage } from './pages/LiveChatPage';
import { ContactsPage } from './pages/ContactsPage';
import { PersonalityPage } from './pages/PersonalityPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { SettingsPage } from './pages/SettingsPage';

import {
  Contact,
  Conversation,
  Message,
  AISettings,
  AnalyticsData,
  AuditLog
} from './types';
import { api } from './services/api';
import { useWebSocket } from './hooks/useWebSocket';

export function App() {
  const [activeTab, setActiveTab] = useState<string>('chat');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [aiSettings, setAiSettings] = useState<AISettings | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [pendingMessages, setPendingMessages] = useState<Message[]>([]);
  
  const [selectedContactId, setSelectedContactId] = useState<number | null>(null);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Load all initial data
  const loadData = useCallback(async () => {
    try {
      const [cList, convList, settingsData, analyticsData, logs, approvals] = await Promise.all([
        api.getContacts(),
        api.getConversations(),
        api.getAISettings(),
        api.getAnalytics(),
        api.getAuditLogs(),
        api.getPendingApprovals()
      ]);

      setContacts(cList);
      setConversations(convList);
      setAiSettings(settingsData);
      setAnalytics(analyticsData);
      setAuditLogs(logs);
      setPendingMessages(approvals || []);

      if (cList.length > 0 && selectedContactId === null) {
        setSelectedContactId(cList[0].id);
      }
    } catch (e) {
      console.error('Failed to load application data', e);
    } finally {
      setLoading(false);
    }
  }, [selectedContactId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle live WebSocket incoming events
  const handleWebSocketMessage = useCallback((event: any) => {
    console.log('[App] WebSocket event received:', event);
    if (
      event.type === 'new_message' ||
      event.type === 'ai_replied' ||
      event.type === 'delivery_failed' ||
      event.type === 'approval_required' ||
      event.type === 'message_approved' ||
      event.type === 'message_rejected' ||
      event.type === 'settings_updated' ||
      event.type === 'emergency_stop_toggled' ||
      event.type === 'conversation_state_changed' ||
      event.type === 'conversation_cleared' ||
      event.type === 'contact_created' ||
      event.type === 'contact_updated' ||
      event.type === 'contact_deleted' ||
      event.type === 'contact_block_toggled' ||
      event.type === 'snapchat_session_updated' ||
      event.type === 'platform_connected'
    ) {
      loadData();
    }
  }, [loadData]);

  const { isConnected: wsConnected } = useWebSocket(handleWebSocketMessage);

  const handleEmergencyStopToggle = async () => {
    try {
      const res = await api.toggleEmergencyStop();
      if (aiSettings) {
        setAiSettings({ ...aiSettings, emergency_stop: res.emergency_stop });
      }
      loadData();
    } catch (e) {
      console.error('Failed to toggle emergency stop', e);
    }
  };

  const handleModeChange = async (mode: 'off' | 'assisted' | 'autonomous') => {
    try {
      const updated = await api.updateAISettings({ operating_mode: mode });
      setAiSettings(updated);
      loadData();
    } catch (e) {
      console.error('Failed to change mode', e);
    }
  };

  const handleSelectConversation = (contactId: number) => {
    setSelectedContactId(contactId);
    setActiveTab('chat');
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0b0f17] text-zinc-100 select-none">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        pendingApprovalsCount={pendingMessages.length}
        aiSettings={aiSettings}
        onEmergencyStopToggle={handleEmergencyStopToggle}
      />

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <Header
          wsConnected={wsConnected}
          aiSettings={aiSettings}
          onOpenSimulator={() => setIsSimulatorOpen(true)}
          pendingApprovalsCount={pendingMessages.length}
          onModeChange={handleModeChange}
          onEmergencyStopToggle={handleEmergencyStopToggle}
        />

        {/* Page Content Container */}
        <main className="flex-1 overflow-y-auto p-6 bg-[#0b0f17]">
          {loading ? (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500 font-mono">
              Loading GhostMate AI Chat Assistant...
            </div>
          ) : (
            <>
              {activeTab === 'chat' && (
                <LiveChatPage
                  contacts={contacts}
                  conversations={conversations}
                  selectedContactId={selectedContactId}
                  onSelectContact={(id) => setSelectedContactId(id)}
                  aiSettings={aiSettings}
                  onRefreshData={loadData}
                  onOpenSimulator={() => setIsSimulatorOpen(true)}
                />
              )}

              {activeTab === 'contacts' && (
                <ContactsPage
                  contacts={contacts}
                  onRefreshData={loadData}
                  onSelectContact={handleSelectConversation}
                  onNavigateToChat={() => setActiveTab('chat')}
                />
              )}

              {activeTab === 'approvals' && (
                <div className="max-w-4xl space-y-4">
                  <ApprovalsQueue
                    pendingMessages={pendingMessages}
                    contacts={contacts}
                    onActionComplete={loadData}
                  />
                </div>
              )}

              {activeTab === 'personality' && (
                <PersonalityPage
                  aiSettings={aiSettings}
                  onRefreshData={loadData}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsPage
                  stats={analytics}
                  auditLogs={auditLogs}
                />
              )}

              {activeTab === 'integrations' && (
                <IntegrationsPage />
              )}

              {activeTab === 'settings' && (
                <SettingsPage
                  aiSettings={aiSettings}
                  onRefreshData={loadData}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Chat Simulator Modal for Instant Testing */}
      <SimulatorModal
        isOpen={isSimulatorOpen}
        onClose={() => setIsSimulatorOpen(false)}
        contacts={contacts}
        onMessageSimulated={loadData}
      />
    </div>
  );
}

export default App;
