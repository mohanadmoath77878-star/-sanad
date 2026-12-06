import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Download,
  FileText,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Lock,
  LogOut,
  MessageSquare,
  Palette,
  RefreshCw,
  Settings,
  Shield,
  Sliders,
  Tags,
  Type as TypeIcon,
  Upload,
  Users,
} from 'lucide-react';
import type { Locale } from '../domain/types';
import { api, ApiError, fileToBase64, type AdminOverviewData, type SystemStatusData } from '../lib/api';
import type { UiDictionary } from '../lib/i18n';
import {
  SectionsManagerPanel,
  ServicesManagerPanel,
  ServiceTypesManagerPanel,
} from './admin/AdminCatalogCmsTab';
import { MediaLibraryPanel, PagesManagerPanel } from './admin/AdminPagesAndMediaTab';
import {
  BrandIdentityPanel,
  LanguagesManagerPanel,
  SiteSettingsPanel,
  TextsManagerPanel,
} from './admin/AdminTextsBrandSettingsTab';
import { ConfirmModal } from './admin/ConfirmModal';

export type AdminTab =
  | 'dashboard'
  | 'pages'
  | 'media'
  | 'services'
  | 'serviceTypes'
  | 'sections'
  | 'texts'
  | 'branding'
  | 'languages'
  | 'settings'
  | 'clients'
  | 'requests'
  | 'statuses'
  | 'conversations'
  | 'files'
  | 'security'
  | 'audit';

interface AdminConsoleProps {
  locale: Locale;
  dict: UiDictionary;
  onCatalogUpdated: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({ locale, dict, onCatalogUpdated }) => {
  const [sessionState, setSessionState] = useState<{
    loading: boolean;
    initialized: boolean;
    authenticated: boolean;
  }>({ loading: true, initialized: false, authenticated: false });

  // Auth / Bootstrap state
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupMfa, setSetupMfa] = useState(false);
  const [setupTotpReveal, setSetupTotpReveal] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginTotp, setLoginTotp] = useState('');

  // Admin Workspace state
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusData | null>(null);
  const [searchClients, setSearchClients] = useState('');
  const [selectedClientDetail, setSelectedClientDetail] = useState<Awaited<
    ReturnType<typeof api.getAdminClientDetail>
  > | null>(null);
  const [reissuedReveal, setReissuedReveal] = useState<{
    clientName: string;
    accessId: string;
    oneTimeSecretCode: string;
  } | null>(null);

  // Request status update
  const [statusUpdateTargetId, setStatusUpdateTargetId] = useState<string>('');
  const [statusUpdateNote, setStatusUpdateNote] = useState<string>('');
  const [activeRequestDetailId, setActiveRequestDetailId] = useState<string | null>(null);

  // Conversation reply & convert
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [adminReply, setAdminReply] = useState('');
  const [convertTitle, setConvertTitle] = useState('');
  const [convertDesc, setConvertDesc] = useState('');
  const [convertServiceId, setConvertServiceId] = useState('');

  // Status form
  const [newStatusCode, setNewStatusCode] = useState('');
  const [newStatusColor, setNewStatusColor] = useState('#14213D');
  const [newStatusOrder, setNewStatusOrder] = useState(10);
  const [newStatusFinal, setNewStatusFinal] = useState(false);
  const [newStatusAr, setNewStatusAr] = useState('');
  const [newStatusEn, setNewStatusEn] = useState('');

  // File upload & security limits drafts
  const [uploadTargetRequestId, setUploadTargetRequestId] = useState('');
  const [securityLimitsDraft, setSecurityLimitsDraft] = useState({
    maxFileSizeMb: 15,
    maxTotalStorageMb: 250,
    allowArchives: true,
  });
  const [mfaSecretReveal, setMfaSecretReveal] = useState<string | null>(null);
  const [disableMfaCode, setDisableMfaCode] = useState('');

  // Confirm modal state
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  }>({
    open: false,
    title: '',
    description: '',
    onConfirm: async () => {},
  });

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSessionAndData = useCallback(async () => {
    try {
      const [sess, sys] = await Promise.all([api.getAdminSession(), api.getSystemStatus()]);
      setSystemStatus(sys);
      setSessionState({
        loading: false,
        initialized: sess.initialized,
        authenticated: sess.authenticated,
      });
      if (sess.authenticated) {
        const data = await api.getAdminOverview(searchClients);
        setOverview(data);
        setSecurityLimitsDraft({
          maxFileSizeMb: data.settings.maxFileSizeMb,
          maxTotalStorageMb: data.settings.maxTotalStorageMb,
          allowArchives: data.settings.allowArchives,
        });
        setSelectedConvId((prev) => prev || data.conversations[0]?.id || null);
      }
    } catch (err) {
      setSessionState((prev) => ({ ...prev, loading: false }));
      setError(err instanceof ApiError ? err.message : 'Failed to verify admin session');
    }
  }, [searchClients]);

  useEffect(() => {
    loadSessionAndData();
  }, [loadSessionAndData]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.bootstrapAdmin({
        displayName: setupName,
        email: setupEmail,
        password: setupPassword,
        enableMfa: setupMfa,
      });
      if (res.totpSecret) {
        setSetupTotpReveal(res.totpSecret);
        setLoginEmail(setupEmail);
      }
      await loadSessionAndData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Admin setup failed');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.loginAdmin({
        email: loginEmail,
        password: loginPassword,
        totpCode: loginTotp || undefined,
      });
      setLoginPassword('');
      setLoginTotp('');
      await loadSessionAndData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Admin login failed');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await api.logoutAdmin();
    setOverview(null);
    await loadSessionAndData();
  };

  const runAction = async (fn: () => Promise<void>, successMessage?: string) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await fn();
      if (successMessage) setNotice(successMessage);
      await loadSessionAndData();
      await onCatalogUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  const requestConfirm = (opts: { title: string; description: string; onConfirm: () => Promise<void> }) => {
    setConfirmState({ open: true, ...opts });
  };

  if (sessionState.loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-[#525B6C]">
        {dict.loadingLabel}
      </div>
    );
  }

  // First-Run Single Admin Claim Form
  if (!sessionState.initialized) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-sanad-accent)]">
            <Shield className="h-4 w-4" aria-hidden="true" />
            <span>{locale === 'ar' ? 'إعداد حساب المدير الوحيد' : 'First-Run Single Admin Setup'}</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'تهيئة حساب المدير' : 'Initialize Administrator Account'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#525B6C]">
            {locale === 'ar'
              ? 'تسمح منصة سَنَد بحساب مدير واحد فقط. بعد إتمام هذه الخطوة يُقفل مسار التأسيس تلقائيًا.'
              : 'SANAD permits strictly one administrator account. This setup route locks automatically once claimed.'}
          </p>

          <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-setup-name" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                {locale === 'ar' ? 'اسم المدير' : 'Admin Name'}
              </label>
              <input
                id="admin-setup-name"
                type="text"
                required
                minLength={2}
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-sm text-[var(--color-sanad-navy)]"
              />
            </div>
            <div>
              <label htmlFor="admin-setup-email" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                {locale === 'ar' ? 'البريد الإلكتروني للمدير' : 'Admin Email'}
              </label>
              <input
                id="admin-setup-email"
                type="email"
                required
                dir="ltr"
                value={setupEmail}
                onChange={(e) => setSetupEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-sm text-[var(--color-sanad-navy)]"
              />
            </div>
            <div>
              <label htmlFor="admin-setup-password" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                {locale === 'ar' ? 'كلمة المرور (8 أحرف فأكثر)' : 'Password (min 8 chars)'}
              </label>
              <input
                id="admin-setup-password"
                type="password"
                required
                minLength={8}
                dir="ltr"
                value={setupPassword}
                onChange={(e) => setSetupPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-sm text-[var(--color-sanad-navy)]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--color-sanad-navy)]">
              <input type="checkbox" checked={setupMfa} onChange={(e) => setSetupMfa(e.target.checked)} />
              <span>{locale === 'ar' ? 'تفعيل التحقق الثنائي (MFA TOTP)' : 'Enable Two-Factor Authentication (MFA TOTP)'}</span>
            </label>

            {error ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[var(--color-sanad-navy)] py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              {busy ? dict.loadingLabel : locale === 'ar' ? 'اعتماد حساب المدير' : 'Create Single Admin Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Admin Login Form
  if (!sessionState.authenticated || !overview) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-sanad-navy)]">
            <Lock className="h-4 w-4 text-[var(--color-sanad-accent)]" aria-hidden="true" />
            <span>{locale === 'ar' ? 'دخول الإدارة المعزول' : 'Isolated Admin Authentication'}</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[var(--color-sanad-navy)]">{dict.navAdmin}</h1>

          {setupTotpReveal ? (
            <div className="mt-4 space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-bold">
                {locale === 'ar' ? 'مفتاح MFA السري (احفظه في تطبيق المصادقة):' : 'MFA TOTP Secret (save in authenticator app):'}
              </p>
              <p className="font-mono" dir="ltr">
                {setupTotpReveal}
              </p>
            </div>
          ) : null}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-login-email" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                {locale === 'ar' ? 'البريد الإلكتروني' : 'Email'}
              </label>
              <input
                id="admin-login-email"
                type="email"
                required
                dir="ltr"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-login-password" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                {locale === 'ar' ? 'كلمة المرور' : 'Password'}
              </label>
              <input
                id="admin-login-password"
                type="password"
                required
                dir="ltr"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-login-totp" className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                {locale === 'ar' ? 'رمز MFA (إن كان مفعلاً)' : 'MFA Code (if enabled)'}
              </label>
              <input
                id="admin-login-totp"
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={loginTotp}
                onChange={(e) => setLoginTotp(e.target.value)}
                placeholder="123456"
                className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 font-mono text-sm"
              />
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[var(--color-sanad-navy)] py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              {busy ? dict.loadingLabel : locale === 'ar' ? 'تسجيل دخول المدير' : 'Admin Sign In'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const statusMap = new Map(overview.statuses.map((s) => [s.id, s]));
  const selectedConv = overview.conversations.find((c) => c.id === selectedConvId) || overview.conversations[0] || null;
  const activeRequestDetail = overview.requests.find((r) => r.id === activeRequestDetailId) || null;

  const cmsNavItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: dict.adminTabs.dashboard, icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> },
    { id: 'pages', label: dict.adminTabs.pages, icon: <LayoutTemplate className="h-4 w-4" aria-hidden="true" /> },
    { id: 'media', label: dict.adminTabs.media, icon: <ImageIcon className="h-4 w-4" aria-hidden="true" /> },
    { id: 'services', label: dict.adminTabs.services, icon: <Layers className="h-4 w-4" aria-hidden="true" /> },
    { id: 'serviceTypes', label: dict.adminTabs.serviceTypes, icon: <Tags className="h-4 w-4" aria-hidden="true" /> },
    { id: 'sections', label: dict.adminTabs.sections, icon: <FolderKanban className="h-4 w-4" aria-hidden="true" /> },
    { id: 'texts', label: dict.adminTabs.texts, icon: <TypeIcon className="h-4 w-4" aria-hidden="true" /> },
    { id: 'branding', label: dict.adminTabs.branding, icon: <Palette className="h-4 w-4" aria-hidden="true" /> },
    { id: 'languages', label: dict.adminTabs.languages, icon: <Globe className="h-4 w-4" aria-hidden="true" /> },
    { id: 'settings', label: dict.adminTabs.settings, icon: <Settings className="h-4 w-4" aria-hidden="true" /> },
  ];

  const opsNavItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'clients', label: dict.adminTabs.clients, icon: <Users className="h-4 w-4" aria-hidden="true" /> },
    { id: 'requests', label: dict.adminTabs.requests, icon: <FolderKanban className="h-4 w-4" aria-hidden="true" /> },
    { id: 'statuses', label: dict.adminTabs.statuses, icon: <Sliders className="h-4 w-4" aria-hidden="true" /> },
    { id: 'conversations', label: dict.adminTabs.conversations, icon: <MessageSquare className="h-4 w-4" aria-hidden="true" /> },
    { id: 'files', label: dict.adminTabs.files, icon: <FileText className="h-4 w-4" aria-hidden="true" /> },
    { id: 'security', label: dict.adminTabs.security, icon: <Shield className="h-4 w-4" aria-hidden="true" /> },
    { id: 'audit', label: dict.adminTabs.audit, icon: <Activity className="h-4 w-4" aria-hidden="true" /> },
  ];

  const renderNavBtn = (item: { id: AdminTab; label: string; icon: React.ReactNode }) => (
    <button
      key={item.id}
      type="button"
      onClick={() => {
        setTab(item.id);
        setError(null);
        setNotice(null);
      }}
      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
        tab === item.id
          ? 'bg-[var(--color-sanad-navy)] text-white'
          : 'text-[#525B6C] hover:bg-white hover:text-[var(--color-sanad-navy)]'
      }`}
    >
      {item.icon}
      <span>{item.label}</span>
    </button>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-4 lg:col-span-3 lg:self-start">
          <div className="border-b border-[#DDD6CA] pb-4">
            <p className="text-xs font-semibold text-[var(--color-sanad-accent)]">
              {locale === 'ar' ? 'الإدارة الوحيدة ونظام CMS' : 'Single Admin & CMS Control'}
            </p>
            <p className="mt-1 truncate text-base font-bold text-[var(--color-sanad-navy)]">
              {overview.admin.displayName}
            </p>
            <p className="truncate text-xs text-[#525B6C]" dir="ltr">
              {overview.admin.email}
            </p>
          </div>

          <nav className="mt-4 space-y-4" aria-label="Admin navigation">
            <div>
              <p className="mb-1.5 px-2 text-[11px] font-bold text-[#525B6C]">
                {locale === 'ar' ? 'نظام إدارة المحتوى (CMS)' : 'CMS Control'}
              </p>
              <div className="space-y-1">{cmsNavItems.map(renderNavBtn)}</div>
            </div>

            <div className="border-t border-[#DDD6CA] pt-3">
              <p className="mb-1.5 px-2 text-[11px] font-bold text-[#525B6C]">
                {locale === 'ar' ? 'العمليات والأمان' : 'Operations & Security'}
              </p>
              <div className="space-y-1">{opsNavItems.map(renderNavBtn)}</div>
            </div>
          </nav>

          <div className="mt-6 border-t border-[#DDD6CA] pt-4">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{dict.signOutBtn}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <section className="space-y-6 lg:col-span-9">
          {error ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          ) : null}
          {notice ? (
            <div className="rounded-lg border border-[#15803D]/30 bg-[#15803D]/5 px-4 py-3 text-xs font-medium text-[#15803D]">
              {notice}
            </div>
          ) : null}

          {tab === 'dashboard' && (
            <div className="space-y-6">
              {/* Storage Honesty Banner */}
              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-2">
                <p className="text-xs font-bold text-[var(--color-sanad-navy)]">
                  {locale === 'ar' ? 'حالة التخزين وقاعدة البيانات' : 'Database & Storage Status'}
                </p>
                <p className="text-xs leading-relaxed text-[#525B6C]">
                  {systemStatus?.neonConfigured
                    ? locale === 'ar'
                      ? 'متصل بقاعدة بيانات Neon PostgreSQL. جميع التعديلات محفوظة بشكل دائم.'
                      : 'Connected to Neon PostgreSQL. Changes persist permanently.'
                    : locale === 'ar'
                    ? 'تعمل هذه البيئة حاليًا على محرك المعاينة في الذاكرة (In-Memory) — التغييرات تظهر مباشرة على الموقع وتستمر طوال الجلسة الحالية، ويلزم ربط متغيرات DATABASE_URL و NEON_OBJECT_STORAGE لاحقًا للحفظ الدائم عبر إعادة تشغيل الخادم.'
                    : 'Currently running on the in-memory preview engine: edits update the live site immediately during this session, while Neon PostgreSQL (DATABASE_URL) & Neon Object Storage env vars are required for persistence across server restarts.'}
                </p>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.adminTabs.pages}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {overview.cmsPages.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.adminTabs.services}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {overview.services.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.adminTabs.media}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {overview.mediaAssets.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.adminTabs.clients}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {overview.summary.totalClients}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.adminTabs.requests}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {overview.summary.totalRequests}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{locale === 'ar' ? 'استفسارات عامة' : 'General Inquiries'}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {overview.summary.generalInquiries}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                  <p className="text-xs text-[#525B6C]">{dict.adminTabs.files}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[var(--color-sanad-navy)]">
                    {overview.summary.totalFiles}
                  </p>
                </div>
              </div>

              {/* Storage Quota */}
              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-sanad-navy)]">
                  <span>{locale === 'ar' ? 'استهلاك التخزين الخاص' : 'Private Storage Quota Usage'}</span>
                  <span className="font-mono tabular-nums">
                    {formatBytes(overview.summary.storageUsedBytes)} / {formatBytes(overview.summary.storageQuotaBytes)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#DDD6CA]">
                  <div
                    className="h-full bg-[var(--color-sanad-accent)]"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (overview.summary.storageUsedBytes / Math.max(1, overview.summary.storageQuotaBytes)) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'pages' && (
            <PagesManagerPanel
              locale={locale}
              overview={overview}
              busy={busy}
              runAction={runAction}
              onRequestConfirm={requestConfirm}
            />
          )}

          {tab === 'media' && (
            <MediaLibraryPanel
              locale={locale}
              overview={overview}
              busy={busy}
              runAction={runAction}
              onRequestConfirm={requestConfirm}
            />
          )}

          {tab === 'services' && (
            <ServicesManagerPanel
              locale={locale}
              overview={overview}
              busy={busy}
              runAction={runAction}
              onRequestConfirm={requestConfirm}
            />
          )}

          {tab === 'serviceTypes' && (
            <ServiceTypesManagerPanel
              locale={locale}
              overview={overview}
              busy={busy}
              runAction={runAction}
              onRequestConfirm={requestConfirm}
            />
          )}

          {tab === 'sections' && (
            <SectionsManagerPanel
              locale={locale}
              overview={overview}
              busy={busy}
              runAction={runAction}
              onRequestConfirm={requestConfirm}
            />
          )}

          {tab === 'texts' && (
            <TextsManagerPanel locale={locale} overview={overview} busy={busy} runAction={runAction} />
          )}

          {tab === 'branding' && (
            <BrandIdentityPanel
              locale={locale}
              overview={overview}
              busy={busy}
              runAction={runAction}
              onRequestConfirm={requestConfirm}
            />
          )}

          {tab === 'languages' && (
            <LanguagesManagerPanel locale={locale} overview={overview} busy={busy} runAction={runAction} />
          )}

          {tab === 'settings' && (
            <SiteSettingsPanel locale={locale} overview={overview} busy={busy} runAction={runAction} />
          )}

          {tab === 'clients' && (
            <div className="space-y-4">
              {reissuedReveal ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-2">
                  <p className="text-xs font-bold text-amber-900">
                    {locale === 'ar'
                      ? `تم إصدار اعتماد بديل للعميل "${reissuedReveal.clientName}" وإلغاء الاعتماد السابق (يُعرض الرمز مرة واحدة فقط):`
                      : `Replacement credential issued for "${reissuedReveal.clientName}" and previous revoked (shown once):`}
                  </p>
                  <div className="font-mono text-xs tabular-nums text-[var(--color-sanad-navy)]" dir="ltr">
                    <div>Access ID: {reissuedReveal.accessId}</div>
                    <div>Secret Code: {reissuedReveal.oneTimeSecretCode}</div>
                  </div>
                </div>
              ) : null}

              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">{dict.adminTabs.clients}</h2>
                  <input
                    type="search"
                    value={searchClients}
                    onChange={(e) => setSearchClients(e.target.value)}
                    placeholder={locale === 'ar' ? 'ابحث بالاسم أو access_id...' : 'Search name or access_id...'}
                    className="w-full max-w-xs rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs"
                  />
                </div>

                {overview.clients.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
                ) : (
                  <div className="divide-y divide-[#DDD6CA]">
                    {overview.clients.map((c) => (
                      <div key={c.id} className="space-y-3 py-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-bold text-[var(--color-sanad-navy)]">{c.displayName}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#525B6C]">
                              <span className="font-mono tabular-nums">{c.activeAccessId || '-'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{c.status}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {c.requestCount} {locale === 'ar' ? 'طلبات' : 'requests'}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                runAction(async () => {
                                  const res = await api.reissueClientCredential(c.id);
                                  setReissuedReveal({
                                    clientName: c.displayName,
                                    accessId: res.accessId,
                                    oneTimeSecretCode: res.oneTimeSecretCode,
                                  });
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#DDD6CA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--color-sanad-navy)]"
                            >
                              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{locale === 'ar' ? 'إصدار رمز بديل' : 'Reissue Credential'}</span>
                            </button>

                            {c.status === 'active' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    () => api.updateClientStatus(c.id, { status: 'suspended' }).then(() => {}),
                                    locale === 'ar' ? 'تم إيقاف العميل' : 'Client suspended'
                                  )
                                }
                                className="rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700"
                              >
                                {locale === 'ar' ? 'إيقاف' : 'Suspend'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    () => api.updateClientStatus(c.id, { status: 'active' }).then(() => {}),
                                    locale === 'ar' ? 'تمت إعادة تفعيل العميل' : 'Client reactivated'
                                  )
                                }
                                className="rounded-md border border-[#15803D]/30 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#15803D]"
                              >
                                {locale === 'ar' ? 'تفعيل' : 'Reactivate'}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={async () => {
                                if (selectedClientDetail?.client.id === c.id) {
                                  setSelectedClientDetail(null);
                                  return;
                                }
                                const detail = await api.getAdminClientDetail(c.id);
                                setSelectedClientDetail(detail);
                              }}
                              className="rounded-md border border-[#DDD6CA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#525B6C]"
                            >
                              {selectedClientDetail?.client.id === c.id
                                ? locale === 'ar'
                                  ? 'إغلاق'
                                  : 'Close'
                                : locale === 'ar'
                                ? 'التفاصيل'
                                : 'Inspect'}
                            </button>
                          </div>
                        </div>

                        {selectedClientDetail?.client.id === c.id ? (
                          <div className="rounded-lg border border-[#DDD6CA] bg-white p-4 text-xs space-y-2">
                            <p className="font-bold text-[var(--color-sanad-navy)]">
                              {locale === 'ar' ? 'سجل اعتمادات الدخول (الرموز السرية مخفية)' : 'Access Credentials History'}
                            </p>
                            {selectedClientDetail.credentials.map((cred) => (
                              <div key={cred.id} className="flex justify-between font-mono text-[11px] text-[#525B6C]">
                                <span>
                                  {cred.accessId} ({cred.status})
                                </span>
                                <span>{new Date(cred.createdAt).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}</span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'requests' && (
            <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4">
              <h2 className="border-b border-[#DDD6CA] pb-3 text-base font-bold text-[var(--color-sanad-navy)]">
                {dict.adminTabs.requests}
              </h2>
              {overview.requests.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
              ) : (
                <div className="space-y-4">
                  {overview.requests.map((req) => {
                    const currentStatus = statusMap.get(req.statusId);
                    const isExpanded = activeRequestDetail?.id === req.id;
                    return (
                      <div key={req.id} className="rounded-lg border border-[#DDD6CA] bg-white p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-[var(--color-sanad-navy)]">{req.title}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#525B6C]">
                              <span className="font-mono tabular-nums">{req.referenceNumber}</span>
                              <span aria-hidden="true">·</span>
                              <span>{req.clientName}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-sanad-navy)]">
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-xs"
                                style={{ backgroundColor: currentStatus?.colorHex || '#14213D' }}
                              />
                              <span>{currentStatus?.translations[locale] || ''}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveRequestDetailId(isExpanded ? null : req.id);
                                setStatusUpdateTargetId(req.statusId);
                              }}
                              className="rounded-md border border-[#DDD6CA] px-3 py-1 text-xs font-semibold text-[var(--color-sanad-navy)]"
                            >
                              {isExpanded
                                ? locale === 'ar'
                                  ? 'إغلاق'
                                  : 'Close'
                                : locale === 'ar'
                                ? 'إدارة الحالة والسجل'
                                : 'Manage Status'}
                            </button>
                          </div>
                        </div>

                        {isExpanded ? (
                          <div className="space-y-4 border-t border-[#DDD6CA] pt-3">
                            <div className="flex flex-wrap items-end gap-2">
                              <div>
                                <label className="block text-[11px] font-semibold text-[#525B6C]">
                                  {locale === 'ar' ? 'الحالة الجديدة' : 'New Status'}
                                </label>
                                <select
                                  value={statusUpdateTargetId}
                                  onChange={(e) => setStatusUpdateTargetId(e.target.value)}
                                  className="mt-1 rounded-lg border border-[#DDD6CA] bg-[var(--color-sanad-surface)] px-3 py-1.5 text-xs"
                                >
                                  {overview.statuses
                                    .filter((s) => s.isActive)
                                    .map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {s.translations[locale]}
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <div className="flex-1">
                                <label className="block text-[11px] font-semibold text-[#525B6C]">
                                  {locale === 'ar' ? 'ملاحظة التغيير (تُسجل في السجل)' : 'Transition Note'}
                                </label>
                                <input
                                  type="text"
                                  value={statusUpdateNote}
                                  onChange={(e) => setStatusUpdateNote(e.target.value)}
                                  className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-[var(--color-sanad-surface)] px-3 py-1.5 text-xs"
                                />
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  runAction(async () => {
                                    await api.changeRequestStatus(req.id, {
                                      toStatusId: statusUpdateTargetId,
                                      note: statusUpdateNote,
                                    });
                                    setStatusUpdateNote('');
                                  }, locale === 'ar' ? 'تم تحديث حالة الطلب وتسجيل التاريخ' : 'Request status updated')
                                }
                                className="rounded-lg bg-[var(--color-sanad-navy)] px-4 py-1.5 text-xs font-semibold text-white"
                              >
                                {locale === 'ar' ? 'تحديث الحالة' : 'Apply Status'}
                              </button>
                            </div>

                            <div className="space-y-1.5">
                              <p className="text-xs font-bold text-[var(--color-sanad-navy)]">
                                {locale === 'ar' ? 'سجل الحالات غير القابل للتعديل' : 'Immutable Status History'}
                              </p>
                              {req.history.map((h) => (
                                <div key={h.id} className="flex justify-between text-xs text-[#525B6C]">
                                  <span>
                                    {statusMap.get(h.toStatusId)?.translations[locale]} {h.note ? `— ${h.note}` : ''}
                                  </span>
                                  <span className="font-mono tabular-nums">
                                    {new Date(h.createdAt).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'statuses' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await api.upsertStatus({
                      code: newStatusCode,
                      colorHex: newStatusColor,
                      sortOrder: Number(newStatusOrder),
                      isActive: true,
                      isFinal: newStatusFinal,
                      translations: { ar: newStatusAr, en: newStatusEn },
                    });
                    setNewStatusCode('');
                    setNewStatusAr('');
                    setNewStatusEn('');
                  }, locale === 'ar' ? 'تم حفظ الحالة الديناميكية' : 'Dynamic status saved');
                }}
                className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4"
              >
                <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
                  {locale === 'ar' ? 'إضافة حالة طلب ديناميكية' : 'Create Dynamic Request Status'}
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <input
                    type="text"
                    required
                    value={newStatusCode}
                    onChange={(e) => setNewStatusCode(e.target.value)}
                    placeholder="code_key"
                    dir="ltr"
                    className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 font-mono text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newStatusAr}
                    onChange={(e) => setNewStatusAr(e.target.value)}
                    placeholder={locale === 'ar' ? 'الاسم بالعربية' : 'Arabic Label'}
                    className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newStatusEn}
                    onChange={(e) => setNewStatusEn(e.target.value)}
                    placeholder={locale === 'ar' ? 'الاسم بالإنجليزية' : 'English Label'}
                    dir="ltr"
                    className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Status color"
                      value={newStatusColor}
                      onChange={(e) => setNewStatusColor(e.target.value)}
                      className="h-9 w-12 rounded border border-[#DDD6CA] bg-white p-0.5"
                    />
                    <input
                      type="number"
                      aria-label="Sort order"
                      value={newStatusOrder}
                      onChange={(e) => setNewStatusOrder(Number(e.target.value))}
                      className="w-20 rounded-lg border border-[#DDD6CA] bg-white px-2 py-2 text-xs tabular-nums"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-[var(--color-sanad-navy)]">
                    <input type="checkbox" checked={newStatusFinal} onChange={(e) => setNewStatusFinal(e.target.checked)} />
                    <span>{locale === 'ar' ? 'حالة نهائية' : 'Final Status'}</span>
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-[var(--color-sanad-accent)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    {locale === 'ar' ? 'إضافة الحالة' : 'Save Status'}
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 divide-y divide-[#DDD6CA]">
                {overview.statuses.map((st) => (
                  <div key={st.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-block h-3 w-3 rounded-xs" style={{ backgroundColor: st.colorHex }} />
                      <span className="text-sm font-bold text-[var(--color-sanad-navy)]">
                        {st.translations.ar} / {st.translations.en}
                      </span>
                      <span className="font-mono text-xs text-[#525B6C]">({st.code})</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span>{st.isFinal ? (locale === 'ar' ? 'نهائية' : 'Final') : (locale === 'ar' ? 'نشطة' : 'Intermediate')}</span>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            api
                              .upsertStatus({
                                id: st.id,
                                code: st.code,
                                colorHex: st.colorHex,
                                sortOrder: st.sortOrder,
                                isActive: !st.isActive,
                                isFinal: st.isFinal,
                                isDefaultInitial: st.isDefaultInitial,
                                translations: st.translations,
                              })
                              .then(() => {})
                          )
                        }
                        className="rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[var(--color-sanad-navy)]"
                      >
                        {st.isActive ? (locale === 'ar' ? 'تعطيل' : 'Disable') : (locale === 'ar' ? 'تفعيل' : 'Enable')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'conversations' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-3 space-y-1.5 lg:col-span-4">
                {overview.conversations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
                ) : (
                  overview.conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedConvId(c.id)}
                      className={`w-full rounded-lg border px-3 py-2.5 text-start ${
                        selectedConv?.id === c.id ? 'border-[var(--color-sanad-navy)] bg-white' : 'border-transparent hover:bg-white'
                      }`}
                    >
                      <p className="truncate text-xs font-bold text-[var(--color-sanad-navy)]">{c.subject}</p>
                      <p className="mt-0.5 text-[11px] text-[#525B6C]">
                        {c.clientName} · {c.type === 'general' ? (locale === 'ar' ? 'استفسار عام' : 'General') : (locale === 'ar' ? 'طلب رسمي' : 'Request')}
                      </p>
                    </button>
                  ))
                )}
              </div>

              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4 lg:col-span-8">
                {!selectedConv ? (
                  <p className="py-10 text-center text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD6CA] pb-3">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">{selectedConv.subject}</h3>
                        <p className="text-xs text-[#525B6C]">{selectedConv.clientName}</p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-sanad-navy)]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'رفع ملف للعميل' : 'Send File'}</span>
                        <input
                          type="file"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            runAction(async () => {
                              const contentBase64 = await fileToBase64(f);
                              await api.uploadAdminFile({
                                clientId: selectedConv.clientId,
                                conversationId: selectedConv.id,
                                requestId: selectedConv.requestId,
                                originalName: f.name,
                                mimeType: f.type || 'application/octet-stream',
                                contentBase64,
                              });
                            }, locale === 'ar' ? 'تم رفع الملف في المحادثة' : 'File uploaded');
                          }}
                        />
                      </label>
                    </div>

                    {selectedConv.type === 'general' ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          runAction(async () => {
                            await api.convertConversationToRequest(selectedConv.id, {
                              serviceId: convertServiceId || null,
                              title: convertTitle,
                              description: convertDesc,
                            });
                            setConvertTitle('');
                            setConvertDesc('');
                          }, locale === 'ar' ? 'تم تحويل المحادثة العامة إلى طلب رسمي داخل معاملة ذرية واحدة' : 'Converted general inquiry to official request');
                        }}
                        className="rounded-lg border border-[var(--color-sanad-accent)]/40 bg-white p-4 space-y-2.5"
                      >
                        <p className="text-xs font-bold text-[var(--color-sanad-accent)]">
                          {locale === 'ar' ? 'تحويل المحادثة العامة إلى طلب رسمي (Transaction)' : 'Convert General Inquiry to Official Request'}
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            required
                            value={convertTitle}
                            onChange={(e) => setConvertTitle(e.target.value)}
                            placeholder={locale === 'ar' ? 'عنوان الطلب الرسمي' : 'Official Request Title'}
                            className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
                          />
                          <select
                            value={convertServiceId}
                            onChange={(e) => setConvertServiceId(e.target.value)}
                            className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
                          >
                            <option value="">{locale === 'ar' ? 'بدون خدمة محددة' : 'No specific service'}</option>
                            {overview.services.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.translations[locale].title}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input
                          type="text"
                          required
                          value={convertDesc}
                          onChange={(e) => setConvertDesc(e.target.value)}
                          placeholder={locale === 'ar' ? 'وصف نطاق العمل المتفق عليه' : 'Agreed scope description'}
                          className="w-full rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="rounded-lg bg-[var(--color-sanad-accent)] px-4 py-1.5 text-xs font-semibold text-white"
                        >
                          {locale === 'ar' ? 'تحويل إلى طلب رسمي' : 'Convert to Request'}
                        </button>
                      </form>
                    ) : null}

                    <div className="max-h-72 space-y-2.5 overflow-y-auto">
                      {selectedConv.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`max-w-[85%] rounded-lg border px-3.5 py-2 text-xs ${
                            m.senderRole === 'admin'
                              ? 'ms-auto border-[var(--color-sanad-navy)] bg-[var(--color-sanad-navy)] text-white'
                              : 'me-auto border-[#DDD6CA] bg-white text-[var(--color-sanad-navy)]'
                          }`}
                        >
                          <p className="opacity-75">
                            {m.senderRole === 'admin' ? overview.admin.displayName : selectedConv.clientName}
                          </p>
                          <p className="mt-1">{m.body}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 border-t border-[#DDD6CA] pt-3">
                      <input
                        type="text"
                        value={adminReply}
                        onChange={(e) => setAdminReply(e.target.value)}
                        placeholder={locale === 'ar' ? 'رد الإدارة...' : 'Admin reply...'}
                        className="flex-1 rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(async () => {
                            await api.sendAdminMessage(selectedConv.id, adminReply);
                            setAdminReply('');
                          })
                        }
                        className="rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-xs font-semibold text-white"
                      >
                        {locale === 'ar' ? 'إرسال' : 'Send'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {tab === 'files' && (
            <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD6CA] pb-3">
                <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">{dict.adminTabs.files}</h2>
                {overview.requests.length > 0 ? (
                  <div className="flex items-center gap-2">
                    <select
                      value={uploadTargetRequestId || overview.requests[0].id}
                      onChange={(e) => setUploadTargetRequestId(e.target.value)}
                      className="rounded-lg border border-[#DDD6CA] bg-white px-2.5 py-1.5 text-xs"
                    >
                      {overview.requests.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.referenceNumber} ({r.clientName})
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--color-sanad-navy)] px-3 py-1.5 text-xs font-semibold text-white">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'رفع لطلب' : 'Upload to Request'}</span>
                      <input
                        type="file"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          const targetReqId = uploadTargetRequestId || overview.requests[0]?.id;
                          const targetReq = overview.requests.find((r) => r.id === targetReqId);
                          if (!f || !targetReq) return;
                          runAction(async () => {
                            const contentBase64 = await fileToBase64(f);
                            await api.uploadAdminFile({
                              clientId: targetReq.clientId,
                              requestId: targetReq.id,
                              originalName: f.name,
                              mimeType: f.type || 'application/octet-stream',
                              contentBase64,
                            });
                          }, locale === 'ar' ? 'تم رفع الملف في مساحة الطلب' : 'File uploaded to request');
                        }}
                      />
                    </label>
                  </div>
                ) : null}
              </div>

              {overview.files.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
              ) : (
                <div className="divide-y divide-[#DDD6CA]">
                  {overview.files.map((f) => (
                    <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                      <div>
                        <p className="font-bold text-[var(--color-sanad-navy)]">{f.originalName}</p>
                        <p className="text-[#525B6C] tabular-nums">
                          {f.clientName} · {formatBytes(f.sizeBytes)} · SHA256:{f.sha256Checksum.slice(0, 12)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const { downloadUrl } = await api.authorizeFileDownload(f.id, 'admin');
                          const a = document.createElement('a');
                          a.href = downloadUrl;
                          a.download = f.originalName;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[var(--color-sanad-navy)]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'تنزيل' : 'Download'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4">
                <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
                  {locale === 'ar' ? 'المصادقة الثنائية للمدير (MFA TOTP)' : 'Admin MFA Configuration'}
                </h2>
                <p className="text-xs text-[#525B6C]">
                  {locale === 'ar' ? 'الحالة الحالية:' : 'Current status:'}{' '}
                  <strong>{overview.admin.mfaEnabled ? 'Enabled' : 'Disabled'}</strong>
                </p>

                {mfaSecretReveal ? (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <p className="font-bold">TOTP Secret (save once):</p>
                    <p className="font-mono" dir="ltr">
                      {mfaSecretReveal}
                    </p>
                  </div>
                ) : null}

                {!overview.admin.mfaEnabled ? (
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        const res = await api.configureAdminMfa({ enable: true });
                        setMfaSecretReveal(res.pendingTotpSecret);
                      }, locale === 'ar' ? 'تم تفعيل MFA للمدير' : 'Admin MFA enabled')
                    }
                    className="rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    {locale === 'ar' ? 'تفعيل MFA للمدير' : 'Enable MFA'}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={disableMfaCode}
                      onChange={(e) => setDisableMfaCode(e.target.value)}
                      placeholder="6-digit TOTP"
                      dir="ltr"
                      className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          () => api.configureAdminMfa({ enable: false, verificationCode: disableMfaCode }).then(() => {}),
                          locale === 'ar' ? 'تم تعطيل MFA' : 'MFA disabled'
                        )
                      }
                      className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700"
                    >
                      {locale === 'ar' ? 'تعطيل MFA' : 'Disable MFA'}
                    </button>
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      api
                        .updateSettings({
                          maxFileSizeMb: Number(securityLimitsDraft.maxFileSizeMb),
                          maxTotalStorageMb: Number(securityLimitsDraft.maxTotalStorageMb),
                          allowArchives: securityLimitsDraft.allowArchives,
                        })
                        .then(() => {}),
                    locale === 'ar' ? 'تم تحديث حدود الملفات والتخزين' : 'File & storage quotas updated'
                  );
                }}
                className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-4"
              >
                <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
                  {locale === 'ar' ? 'حدود الملفات والتخزين' : 'File & Storage Limits'}
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                      {locale === 'ar' ? 'أقصى حجم للملف الواحد (MB)' : 'Max File Size (MB)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={securityLimitsDraft.maxFileSizeMb}
                      onChange={(e) =>
                        setSecurityLimitsDraft({ ...securityLimitsDraft, maxFileSizeMb: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--color-sanad-navy)]">
                      {locale === 'ar' ? 'سقف التخزين الإجمالي (MB)' : 'Total Storage Quota (MB)'}
                    </label>
                    <input
                      type="number"
                      min={10}
                      value={securityLimitsDraft.maxTotalStorageMb}
                      onChange={(e) =>
                        setSecurityLimitsDraft({ ...securityLimitsDraft, maxTotalStorageMb: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs tabular-nums"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-[var(--color-sanad-navy)]">
                  <input
                    type="checkbox"
                    checked={securityLimitsDraft.allowArchives}
                    onChange={(e) =>
                      setSecurityLimitsDraft({ ...securityLimitsDraft, allowArchives: e.target.checked })
                    }
                  />
                  <span>{locale === 'ar' ? 'السماح برفع ملفات الأرشيف (ZIP / RAR)' : 'Allow archive uploads (ZIP / RAR)'}</span>
                </label>
                <button type="submit" disabled={busy} className="rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-xs font-semibold text-white">
                  {locale === 'ar' ? 'حفظ الحدود' : 'Save Limits'}
                </button>
              </form>
            </div>
          )}

          {tab === 'audit' && (
            <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 space-y-3">
              <div className="flex items-center justify-between border-b border-[#DDD6CA] pb-3">
                <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">{dict.adminTabs.audit}</h2>
                <button
                  type="button"
                  onClick={() => loadSessionAndData()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#525B6C] hover:text-[var(--color-sanad-navy)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locale === 'ar' ? 'تحديث' : 'Refresh'}</span>
                </button>
              </div>
              {overview.auditLogs.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#525B6C]">{dict.emptyStateDefault}</p>
              ) : (
                <div className="divide-y divide-[#DDD6CA]">
                  {overview.auditLogs.map((log) => (
                    <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                      <div>
                        <span className="font-mono font-semibold text-[var(--color-sanad-navy)]">{log.action}</span>
                        <span className="ms-2 text-[#525B6C]">
                          {log.actorType} · {log.targetType}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-[#525B6C]">
                        {new Date(log.createdAt).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <ConfirmModal
        open={confirmState.open}
        locale={locale}
        title={confirmState.title}
        description={confirmState.description}
        busy={busy}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
        onConfirm={async () => {
          const fn = confirmState.onConfirm;
          setConfirmState((prev) => ({ ...prev, open: false }));
          await fn();
        }}
      />
    </div>
  );
};
