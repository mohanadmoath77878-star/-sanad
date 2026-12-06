import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Download,
  FileArchive,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Send,
  Upload,
  User,
} from 'lucide-react';
import type { Client, Locale } from '../domain/types';
import {
  api,
  ApiError,
  fileToBase64,
  type ClientWorkspaceData,
  type PublicBootstrapData,
} from '../lib/api';
import type { UiDictionary } from '../lib/i18n';

export type ClientTab = 'overview' | 'requests' | 'conversations' | 'files' | 'notifications' | 'profile';

interface ClientWorkspaceProps {
  locale: Locale;
  dict: UiDictionary;
  bootstrap: PublicBootstrapData;
  initialTab?: ClientTab;
  onClientUpdated: (client: Client | null) => void;
  onLocaleChange: (locale: Locale) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ClientWorkspace: React.FC<ClientWorkspaceProps> = ({
  locale,
  dict,
  bootstrap,
  initialTab = 'overview',
  onClientUpdated,
  onLocaleChange,
}) => {
  const [tab, setTab] = useState<ClientTab>(initialTab);
  const [workspace, setWorkspace] = useState<ClientWorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  // Forms state
  const [newReqServiceId, setNewReqServiceId] = useState<string>('');
  const [newReqTitle, setNewReqTitle] = useState('');
  const [newReqDesc, setNewReqDesc] = useState('');
  const [generalSubject, setGeneralSubject] = useState('');
  const [generalBody, setGeneralBody] = useState('');
  const [chatMessage, setChatMessage] = useState('');
  const [uploadContext, setUploadContext] = useState<string>(''); // "req:<id>" or "conv:<id>"
  const [profileName, setProfileName] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getClientWorkspace();
      setWorkspace(data);
      setProfileName(data.client.displayName);
      setSelectedConversationId((prev) => prev || data.conversations[0]?.id || null);
      setUploadContext((prev) => {
        if (prev) return prev;
        if (data.requests[0]) return `req:${data.requests[0].id}`;
        if (data.conversations[0]) return `conv:${data.conversations[0].id}`;
        return '';
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onClientUpdated(null);
      } else {
        setError(err instanceof ApiError ? err.message : 'Failed to load workspace');
      }
    } finally {
      setLoading(false);
    }
  }, [onClientUpdated]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const statusMap = new Map(bootstrap.statuses.map((s) => [s.id, s]));
  const serviceMap = new Map(bootstrap.services.map((s) => [s.id, s]));

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setActionNotice(null);
    setBusy(true);
    try {
      const created = await api.createClientRequest({
        serviceId: newReqServiceId || null,
        title: newReqTitle,
        description: newReqDesc,
      });
      setNewReqTitle('');
      setNewReqDesc('');
      setNewReqServiceId('');
      setSelectedRequestId(created.request.id);
      setActionNotice(
        locale === 'ar'
          ? `تم إنشاء الطلب ${created.request.referenceNumber} وفتح محادثة مخصصة له.`
          : `Request ${created.request.referenceNumber} created with its dedicated conversation.`
      );
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create request');
    } finally {
      setBusy(false);
    }
  };

  const handleStartGeneralInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const created = await api.startGeneralConversation({
        subject: generalSubject,
        initialMessage: generalBody,
      });
      setGeneralSubject('');
      setGeneralBody('');
      setSelectedConversationId(created.conversation.id);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to start conversation');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (conversationId: string) => {
    if (!chatMessage.trim()) return;
    setError(null);
    setBusy(true);
    try {
      await api.sendClientMessage(conversationId, chatMessage);
      setChatMessage('');
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send message');
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (file: File | undefined, targetOverride?: { requestId?: string | null; conversationId?: string | null }) => {
    if (!file) return;
    setError(null);
    setActionNotice(null);
    setBusy(true);
    try {
      let requestId: string | null = targetOverride?.requestId ?? null;
      let conversationId: string | null = targetOverride?.conversationId ?? null;
      if (!targetOverride && uploadContext) {
        if (uploadContext.startsWith('req:')) requestId = uploadContext.slice(4);
        else if (uploadContext.startsWith('conv:')) conversationId = uploadContext.slice(5);
      }
      const contentBase64 = await fileToBase64(file);
      await api.uploadClientFile({
        requestId,
        conversationId,
        originalName: file.name,
        mimeType: file.type || 'application/octet-stream',
        contentBase64,
      });
      setActionNotice(locale === 'ar' ? `تم رفع الملف "${file.name}" بنجاح.` : `Uploaded "${file.name}".`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAuthorizedDownload = async (fileId: string, filename: string) => {
    setError(null);
    try {
      const { downloadUrl } = await api.authorizeFileDownload(fileId, 'client');
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Download authorization failed');
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setActionNotice(null);
    setBusy(true);
    try {
      const res = await api.updateClientProfile({ displayName: profileName, preferredLocale: locale });
      onClientUpdated(res.client);
      setActionNotice(locale === 'ar' ? 'تم تحديث الملف الشخصي.' : 'Profile updated.');
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update profile');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await api.logoutClient();
    onClientUpdated(null);
  };

  if (loading && !workspace) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-[#525B6C]">
        {dict.loadingLabel}
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-red-700">
        {error || dict.emptyStateDefault}
      </div>
    );
  }

  const selectedRequest = workspace.requests.find((r) => r.id === selectedRequestId) || null;
  const selectedConversation =
    workspace.conversations.find((c) => c.id === selectedConversationId) || workspace.conversations[0] || null;

  const navItems: Array<{ id: ClientTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: dict.clientTabs.overview, icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'requests', label: dict.clientTabs.requests, icon: <FolderOpen className="h-4 w-4" /> },
    { id: 'conversations', label: dict.clientTabs.conversations, icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'files', label: dict.clientTabs.files, icon: <FileArchive className="h-4 w-4" /> },
    { id: 'notifications', label: dict.clientTabs.notifications, icon: <Bell className="h-4 w-4" /> },
    { id: 'profile', label: dict.clientTabs.profile, icon: <User className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-4 lg:col-span-3 lg:self-start">
          <div className="border-b border-[#DDD6CA] pb-4">
            <p className="text-xs text-[#525B6C]">{locale === 'ar' ? 'حساب العميل' : 'Client Account'}</p>
            <p className="mt-1 truncate text-base font-bold text-[var(--color-sanad-navy)]">{workspace.client.displayName}</p>
          </div>

          <nav className="mt-4 space-y-1" aria-label="Client workspace navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSelectedRequestId(null);
                  setError(null);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[var(--color-sanad-navy)] text-white'
                    : 'text-[#525B6C] hover:bg-white hover:text-[var(--color-sanad-navy)]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="mt-6 border-t border-[#DDD6CA] pt-4">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{dict.signOutBtn}</span>
            </button>
          </div>
        </aside>

        {/* Main Viewport */}
        <section className="space-y-6 lg:col-span-9">
          {error ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          ) : null}
          {actionNotice ? (
            <div className="rounded-lg border border-[#15803D]/30 bg-[#15803D]/5 px-4 py-3 text-xs font-medium text-[#15803D]">
              {actionNotice}
            </div>
          ) : null}

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.clientTabs.requests}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {workspace.requests.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.clientTabs.conversations}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {workspace.conversations.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.clientTabs.files}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {workspace.files.length}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6">
                <div className="flex items-center justify-between gap-4 border-b border-[#DDD6CA] pb-4">
                  <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">{dict.clientTabs.requests}</h2>
                  <button
                    type="button"
                    onClick={() => setTab('requests')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-sanad-accent)] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'طلب جديد' : 'New Request'}</span>
                  </button>
                </div>

                {workspace.requests.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[#525B6C]">{dict.emptyStateDefault}</p>
                ) : (
                  <div className="divide-y divide-[#DDD6CA]">
                    {workspace.requests.slice(0, 5).map((req) => {
                      const st = statusMap.get(req.statusId);
                      return (
                        <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setTab('requests');
                                setSelectedRequestId(req.id);
                              }}
                              className="text-sm font-bold text-[var(--color-sanad-navy)] hover:text-[var(--color-sanad-accent)]"
                            >
                              {req.title}
                            </button>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-[#525B6C]">
                              <span className="font-mono tabular-nums">{req.referenceNumber}</span>
                              <span aria-hidden="true">·</span>
                              <span>{new Date(req.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US')}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-sanad-navy)]">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-xs"
                              style={{ backgroundColor: st?.colorHex || '#14213D' }}
                            />
                            <span>{st?.translations[locale] || '-'}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'requests' && !selectedRequest && (
            <div className="space-y-6">
              {/* Create New Request Form */}
              <form onSubmit={handleCreateRequest} className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4">
                <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
                  {locale === 'ar' ? 'إنشاء طلب خدمة جديد' : 'Create New Service Request'}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="req-service" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                      {locale === 'ar' ? 'الخدمة (اختياري)' : 'Service (Optional)'}
                    </label>
                    <select
                      id="req-service"
                      value={newReqServiceId}
                      onChange={(e) => setNewReqServiceId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-sm text-[var(--color-sanad-navy)]"
                    >
                      <option value="">{locale === 'ar' ? 'طلب مخصص / بدون خدمة محددة' : 'Custom / General Request'}</option>
                      {bootstrap.services.map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {svc.translations[locale].title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="req-title" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                      {locale === 'ar' ? 'عنوان الطلب' : 'Request Title'}
                    </label>
                    <input
                      id="req-title"
                      type="text"
                      required
                      value={newReqTitle}
                      onChange={(e) => setNewReqTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-sm text-[var(--color-sanad-navy)]"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="req-desc" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                    {locale === 'ar' ? 'وصف الطلب والمتطلبات' : 'Request Description & Requirements'}
                  </label>
                  <textarea
                    id="req-desc"
                    rows={3}
                    required
                    value={newReqDesc}
                    onChange={(e) => setNewReqDesc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-sm text-[var(--color-sanad-navy)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[var(--color-sanad-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[#E85A0C]"
                >
                  {locale === 'ar' ? 'إرسال الطلب' : 'Submit Request'}
                </button>
              </form>

              {/* Requests List */}
              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6">
                <h2 className="border-b border-[#DDD6CA] pb-3 text-base font-bold text-[var(--color-sanad-navy)]">
                  {dict.clientTabs.requests}
                </h2>
                {workspace.requests.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[#525B6C]">{dict.emptyStateDefault}</p>
                ) : (
                  <div className="divide-y divide-[#DDD6CA]">
                    {workspace.requests.map((req) => {
                      const st = statusMap.get(req.statusId);
                      const svc = req.serviceId ? serviceMap.get(req.serviceId) : null;
                      return (
                        <div key={req.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                          <div>
                            <button
                              type="button"
                              onClick={() => setSelectedRequestId(req.id)}
                              className="text-sm font-bold text-[var(--color-sanad-navy)] hover:text-[var(--color-sanad-accent)]"
                            >
                              {req.title}
                            </button>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#525B6C]">
                              <span className="font-mono tabular-nums">{req.referenceNumber}</span>
                              {svc ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{svc.translations[locale].title}</span>
                                </>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-sanad-navy)]">
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-xs"
                                style={{ backgroundColor: st?.colorHex || '#14213D' }}
                              />
                              <span>{st?.translations[locale] || '-'}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedRequestId(req.id)}
                              className="rounded-md border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-sanad-navy)] hover:border-[var(--color-sanad-navy)]"
                            >
                              {locale === 'ar' ? 'فتح التفاصيل' : 'Open Details'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'requests' && selectedRequest && (
            <div className="space-y-6">
              <button
                type="button"
                onClick={() => setSelectedRequestId(null)}
                className="text-sm font-semibold text-[#525B6C] hover:text-[var(--color-sanad-navy)]"
              >
                {locale === 'ar' ? '← العودة إلى طلباتي' : '← Back to My Requests'}
              </button>

              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DDD6CA] pb-4">
                  <div>
                    <p className="font-mono text-xs tabular-nums text-[#525B6C]">
                      {selectedRequest.referenceNumber}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-[var(--color-sanad-navy)]">{selectedRequest.title}</h2>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-sanad-navy)]">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-xs"
                      style={{ backgroundColor: statusMap.get(selectedRequest.statusId)?.colorHex || '#14213D' }}
                    />
                    <span>{statusMap.get(selectedRequest.statusId)?.translations[locale] || ''}</span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#525B6C]">{selectedRequest.description}</p>

                {/* Status History */}
                <div className="border-t border-[#DDD6CA] pt-4">
                  <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">
                    {locale === 'ar' ? 'سجل تغييرات الحالة' : 'Status History'}
                  </h3>
                  <div className="mt-3 space-y-2">
                    {selectedRequest.history.map((h) => {
                      const toSt = statusMap.get(h.toStatusId);
                      return (
                        <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2.5 text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block h-2 w-2 rounded-xs"
                              style={{ backgroundColor: toSt?.colorHex || '#14213D' }}
                            />
                            <span className="font-semibold text-[var(--color-sanad-navy)]">
                              {toSt?.translations[locale] || ''}
                            </span>
                            {h.note ? <span className="text-[#525B6C]">— {h.note}</span> : null}
                          </div>
                          <span className="font-mono tabular-nums text-[#525B6C]">
                            {new Date(h.createdAt).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Request Files & Upload */}
                <div className="border-t border-[#DDD6CA] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">
                      {locale === 'ar' ? 'ملفات هذا الطلب' : 'Request Files'}
                    </h3>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-sanad-navy)]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-sanad-navy)] hover:border-[var(--color-sanad-navy)]">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'رفع ملف للطلب' : 'Upload File'}</span>
                      <input
                        type="file"
                        className="sr-only"
                        onChange={(e) => handleFileUpload(e.target.files?.[0], { requestId: selectedRequest.id })}
                      />
                    </label>
                  </div>

                  <div className="mt-3 space-y-2">
                    {workspace.files.filter((f) => f.requestId === selectedRequest.id).length === 0 ? (
                      <p className="text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
                    ) : (
                      workspace.files
                        .filter((f) => f.requestId === selectedRequest.id)
                        .map((f) => (
                          <div key={f.id} className="flex items-center justify-between rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-xs">
                            <div>
                              <p className="font-semibold text-[var(--color-sanad-navy)]">{f.originalName}</p>
                              <p className="text-[#525B6C] tabular-nums">{formatBytes(f.sizeBytes)}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAuthorizedDownload(f.id, f.originalName)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-sanad-accent)] hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{locale === 'ar' ? 'تنزيل' : 'Download'}</span>
                            </button>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                {/* Linked Conversation shortcut */}
                {(() => {
                  const linkedConv = workspace.conversations.find((c) => c.requestId === selectedRequest.id);
                  if (!linkedConv) return null;
                  return (
                    <div className="border-t border-[#DDD6CA] pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedConversationId(linkedConv.id);
                          setTab('conversations');
                        }}
                        className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-xs font-semibold text-white"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'فتح محادثة الطلب' : 'Open Request Conversation'}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {tab === 'conversations' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-4">
                <form onSubmit={handleStartGeneralInquiry} className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[var(--color-sanad-navy)]">
                    {locale === 'ar' ? 'استفسار عام جديد' : 'New General Inquiry'}
                  </p>
                  <input
                    type="text"
                    required
                    value={generalSubject}
                    onChange={(e) => setGeneralSubject(e.target.value)}
                    placeholder={dict.subjectLabel}
                    className="w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    required
                    value={generalBody}
                    onChange={(e) => setGeneralBody(e.target.value)}
                    placeholder={dict.messageLabel}
                    className="w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg bg-[var(--color-sanad-accent)] py-1.5 text-xs font-semibold text-white"
                  >
                    {dict.sendInquiryBtn}
                  </button>
                </form>

                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-3 space-y-1.5">
                  {workspace.conversations.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
                  ) : (
                    workspace.conversations.map((conv) => {
                      const linkedReq = conv.requestId
                        ? workspace.requests.find((r) => r.id === conv.requestId)
                        : null;
                      return (
                        <button
                          key={conv.id}
                          type="button"
                          onClick={() => setSelectedConversationId(conv.id)}
                          className={`w-full rounded-lg border px-3 py-2.5 text-start transition-colors ${
                            selectedConversation?.id === conv.id
                              ? 'border-[var(--color-sanad-navy)] bg-white'
                              : 'border-transparent hover:bg-white'
                          }`}
                        >
                          <p className="truncate text-xs font-bold text-[var(--color-sanad-navy)]">{conv.subject}</p>
                          <p className="mt-0.5 text-[11px] text-[#525B6C]">
                            {conv.type === 'general'
                              ? locale === 'ar'
                                ? 'استفسار عام'
                                : 'General Inquiry'
                              : linkedReq?.referenceNumber || 'Request'}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 lg:col-span-8">
                {!selectedConversation ? (
                  <p className="py-12 text-center text-sm text-[#525B6C]">{dict.emptyStateDefault}</p>
                ) : (
                  <div className="flex h-full flex-col justify-between space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD6CA] pb-3">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">{selectedConversation.subject}</h3>
                        <p className="text-xs text-[#525B6C]">
                          {selectedConversation.type === 'general'
                            ? locale === 'ar'
                              ? 'محادثة استفسار عام (قابلة للتحويل إلى طلب رسمي من الإدارة)'
                              : 'General inquiry (convertible to official request by admin)'
                            : `${locale === 'ar' ? 'مرتبطة بالطلب:' : 'Linked Request:'} ${
                                workspace.requests.find((r) => r.id === selectedConversation.requestId)?.referenceNumber || ''
                              }`}
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-sanad-navy)]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'إرفاق ملف' : 'Attach File'}</span>
                        <input
                          type="file"
                          className="sr-only"
                          onChange={(e) =>
                            handleFileUpload(e.target.files?.[0], {
                              conversationId: selectedConversation.id,
                              requestId: selectedConversation.requestId,
                            })
                          }
                        />
                      </label>
                    </div>

                    <div className="max-h-80 space-y-3 overflow-y-auto py-2">
                      {selectedConversation.messages.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
                      ) : (
                        selectedConversation.messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`max-w-[85%] rounded-lg border px-4 py-2.5 text-sm ${
                              msg.senderRole === 'client'
                                ? 'ms-auto border-[var(--color-sanad-navy)] bg-[var(--color-sanad-navy)] text-white'
                                : 'me-auto border-[#DDD6CA] bg-white text-[var(--color-sanad-navy)]'
                            }`}
                          >
                            <p className="text-[11px] opacity-75">
                              {msg.senderRole === 'client'
                                ? workspace.client.displayName
                                : locale === 'ar'
                                ? 'الإدارة'
                                : 'Administration'}
                            </p>
                            <p className="mt-1 whitespace-pre-line">{msg.body}</p>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex items-center gap-2 border-t border-[#DDD6CA] pt-3">
                      <input
                        type="text"
                        value={chatMessage}
                        onChange={(e) => setChatMessage(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSendMessage(selectedConversation.id);
                          }
                        }}
                        placeholder={locale === 'ar' ? 'اكتب رسالتك هنا...' : 'Write your message...'}
                        className="flex-1 rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-sm text-[var(--color-sanad-navy)]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSendMessage(selectedConversation.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-sm font-semibold text-white"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'إرسال' : 'Send'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'files' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DDD6CA] pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--color-sanad-navy)]">{dict.clientTabs.files}</h2>
                    <p className="mt-1 text-xs text-[#525B6C]">
                      {locale === 'ar'
                        ? 'ملفاتك محفوظة في مساحة تخزين خاصة ومقسمة حسب كل طلب ومحادثة.'
                        : 'Your files are stored in private storage, organized per request and conversation.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={locale === 'ar' ? 'اختر الطلب أو المحادثة' : 'Select request or conversation'}
                      value={uploadContext}
                      onChange={(e) => setUploadContext(e.target.value)}
                      className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs text-[var(--color-sanad-navy)]"
                    >
                      {workspace.requests.map((r) => (
                        <option key={r.id} value={`req:${r.id}`}>
                          {r.referenceNumber} — {r.title}
                        </option>
                      ))}
                      {workspace.conversations
                        .filter((c) => c.type === 'general')
                        .map((c) => (
                          <option key={c.id} value={`conv:${c.id}`}>
                            {locale === 'ar' ? 'استفسار عام:' : 'Inquiry:'} {c.subject}
                          </option>
                        ))}
                    </select>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--color-sanad-accent)] px-4 py-2 text-xs font-semibold text-white">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'رفع ملف' : 'Upload File'}</span>
                      <input
                        type="file"
                        className="sr-only"
                        disabled={!uploadContext || busy}
                        onChange={(e) => handleFileUpload(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>

                {workspace.files.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[#525B6C]">{dict.emptyStateDefault}</p>
                ) : (
                  <div className="mt-4 divide-y divide-[#DDD6CA]">
                    {workspace.files.map((f) => {
                      const req = f.requestId ? workspace.requests.find((r) => r.id === f.requestId) : null;
                      return (
                        <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <div>
                            <p className="text-sm font-semibold text-[var(--color-sanad-navy)]">{f.originalName}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#525B6C]">
                              <span className="font-mono tabular-nums">{formatBytes(f.sizeBytes)}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {req
                                  ? `${req.referenceNumber} (${req.title})`
                                  : locale === 'ar'
                                  ? 'محادثة استفسار عام'
                                  : 'General Inquiry'}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAuthorizedDownload(f.id, f.originalName)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-sanad-navy)] hover:border-[var(--color-sanad-navy)]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{locale === 'ar' ? 'تنزيل آمن' : 'Authorized Download'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6">
              <h2 className="border-b border-[#DDD6CA] pb-3 text-base font-bold text-[var(--color-sanad-navy)]">
                {dict.clientTabs.notifications}
              </h2>
              {workspace.notifications.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#525B6C]">{dict.emptyStateDefault}</p>
              ) : (
                <div className="divide-y divide-[#DDD6CA]">
                  {workspace.notifications.map((n) => (
                    <div key={n.id} className="py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[var(--color-sanad-navy)]">
                          {locale === 'ar' ? n.titleAr : n.titleEn}
                        </p>
                        <span className="font-mono text-xs tabular-nums text-[#525B6C]">
                          {new Date(n.createdAt).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#525B6C]">
                        {locale === 'ar' ? n.bodyAr : n.bodyEn}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleProfileSave} className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4">
              <h2 className="border-b border-[#DDD6CA] pb-3 text-base font-bold text-[var(--color-sanad-navy)]">
                {dict.clientTabs.profile}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="profile-name" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                    {dict.clientNameLabel}
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    required
                    minLength={2}
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-sm text-[var(--color-sanad-navy)]"
                  />
                </div>
                <div>
                  <label htmlFor="profile-locale" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                    {locale === 'ar' ? 'اللغة المفضلة' : 'Preferred Language'}
                  </label>
                  <select
                    id="profile-locale"
                    value={locale}
                    onChange={(e) => onLocaleChange(e.target.value as Locale)}
                    className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-sm text-[var(--color-sanad-navy)]"
                  >
                    <option value="ar">العربية (RTL)</option>
                    <option value="en">English (LTR)</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[var(--color-sanad-navy)] px-5 py-2 text-sm font-semibold text-white"
              >
                {locale === 'ar' ? 'حفظ التعديلات' : 'Save Changes'}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
