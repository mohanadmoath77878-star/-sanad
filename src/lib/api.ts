import type {
  AuditLog,
  BrandIdentity,
  Client,
  ClientNotification,
  CmsPage,
  CmsPageSection,
  CmsTextEntry,
  CmsTextGroup,
  ContentEntry,
  Conversation,
  Locale,
  MediaAsset,
  MediaCategory,
  Message,
  PlatformSettings,
  RequestStatus,
  RequestStatusHistory,
  Service,
  ServiceRequest,
  ServiceSection,
  ServiceType,
  StoredFile,
} from '../domain/types';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number
  ) {
    super(message);
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  headers.set('X-Requested-With', 'SANAD-SPA');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || 'REQUEST_FAILED', data.message || 'Request failed', res.status);
  }
  return data as T;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export interface ServiceTypeWithTranslations extends ServiceType {
  translations: Record<Locale, { name: string; description: string }>;
}

export interface SectionWithTranslations extends ServiceSection {
  translations: Record<Locale, { name: string; description: string }>;
}

export interface ServiceWithTranslations extends Service {
  translations: Record<
    Locale,
    { title: string; summary: string; content: string; requirements: string; deliverables: string }
  >;
}

export interface StatusWithTranslations extends RequestStatus {
  translations: Record<Locale, string>;
}

export interface PublicBootstrapData {
  settings: PlatformSettings;
  brandIdentity: BrandIdentity;
  mediaAssets: MediaAsset[];
  serviceTypes: ServiceTypeWithTranslations[];
  sections: SectionWithTranslations[];
  services: ServiceWithTranslations[];
  statuses: StatusWithTranslations[];
  cmsPages: CmsPage[];
  cmsPageSections: CmsPageSection[];
  cmsTexts: CmsTextEntry[];
  contentEntries: ContentEntry[];
}

export interface SystemStatusData {
  databaseMode: 'neon_postgres' | 'in_memory_preview';
  objectStorageMode: 'neon_object_storage' | 'in_memory_private_vault';
  neonConfigured: boolean;
  storageConfigured: boolean;
  adminInitialized: boolean;
  envAdminConfigured: boolean;
}

export interface ClientWorkspaceData {
  client: Client;
  requests: Array<ServiceRequest & { history: RequestStatusHistory[] }>;
  conversations: Array<Conversation & { messages: Message[] }>;
  files: StoredFile[];
  notifications: ClientNotification[];
}

export interface AdminOverviewData {
  admin: { id: string; displayName: string; email: string; mfaEnabled: boolean };
  summary: {
    totalClients: number;
    activeClients: number;
    totalRequests: number;
    openRequests: number;
    generalInquiries: number;
    totalFiles: number;
    storageUsedBytes: number;
    storageQuotaBytes: number;
  };
  clients: Array<Client & { activeAccessId: string | null; requestCount: number }>;
  serviceTypes: ServiceTypeWithTranslations[];
  sections: SectionWithTranslations[];
  services: ServiceWithTranslations[];
  statuses: StatusWithTranslations[];
  requests: Array<ServiceRequest & { clientName: string; history: RequestStatusHistory[] }>;
  conversations: Array<Conversation & { clientName: string; messages: Message[] }>;
  files: Array<StoredFile & { clientName: string }>;
  settings: PlatformSettings;
  brandIdentity: BrandIdentity;
  mediaAssets: MediaAsset[];
  cmsPages: CmsPage[];
  cmsPageSections: CmsPageSection[];
  cmsTexts: CmsTextEntry[];
  contentEntries: ContentEntry[];
  auditLogs: AuditLog[];
}

export const api = {
  getSystemStatus: () => requestJson<SystemStatusData>('/api/system/status'),
  getPublicBootstrap: () => requestJson<PublicBootstrapData>('/api/public/bootstrap'),

  // Client auth & workspace
  getClientSession: () => requestJson<{ authenticated: boolean; client: Client | null }>('/api/client/session'),
  registerClient: (body: { displayName: string; preferredLocale: Locale }) =>
    requestJson<{
      client: Client;
      accessId: string;
      oneTimeSecretCode: string;
      expiresAt: string | null;
    }>('/api/client/register', { method: 'POST', body: JSON.stringify(body) }),
  loginClient: (body: { accessId: string; secretCode: string }) =>
    requestJson<{ authenticated: boolean; client: Client }>('/api/client/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logoutClient: () => requestJson<{ ok: boolean }>('/api/client/logout', { method: 'POST' }),
  updateClientProfile: (body: { displayName?: string; preferredLocale?: Locale }) =>
    requestJson<{ client: Client }>('/api/client/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  getClientWorkspace: () => requestJson<ClientWorkspaceData>('/api/client/workspace'),
  createClientRequest: (body: { serviceId?: string | null; title: string; description: string }) =>
    requestJson<{ request: ServiceRequest; conversation: Conversation }>('/api/client/requests', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  startGeneralConversation: (body: { subject: string; initialMessage: string }) =>
    requestJson<{ conversation: Conversation; message: Message | null }>('/api/client/conversations/general', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  sendClientMessage: (conversationId: string, body: string) =>
    requestJson<{ message: Message }>(`/api/client/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  uploadClientFile: (body: {
    requestId?: string | null;
    conversationId?: string | null;
    originalName: string;
    mimeType: string;
    contentBase64: string;
  }) =>
    requestJson<{ file: StoredFile }>('/api/client/files', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  authorizeFileDownload: (fileId: string, role: 'client' | 'admin') =>
    requestJson<{ downloadUrl: string; expiresInSeconds: number }>(`/api/files/${fileId}/authorize-download`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  // Admin auth & console
  getAdminSession: () =>
    requestJson<{
      initialized: boolean;
      authenticated: boolean;
      admin: { id: string; displayName: string; email: string; mfaEnabled: boolean } | null;
    }>('/api/admin/session'),
  bootstrapAdmin: (body: { displayName: string; email: string; password: string; enableMfa: boolean }) =>
    requestJson<{
      admin: { id: string; displayName: string; email: string; mfaEnabled: boolean };
      totpSecret: string | null;
    }>('/api/admin/bootstrap', { method: 'POST', body: JSON.stringify(body) }),
  loginAdmin: (body: { email: string; password: string; totpCode?: string }) =>
    requestJson<{
      authenticated: boolean;
      admin: { id: string; displayName: string; email: string; mfaEnabled: boolean };
    }>('/api/admin/login', { method: 'POST', body: JSON.stringify(body) }),
  logoutAdmin: () => requestJson<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),
  configureAdminMfa: (body: { enable: boolean; verificationCode?: string }) =>
    requestJson<{ mfaEnabled: boolean; pendingTotpSecret: string | null }>('/api/admin/mfa', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getAdminOverview: (searchQuery = '') =>
    requestJson<AdminOverviewData>(`/api/admin/overview?q=${encodeURIComponent(searchQuery)}`),
  getAdminClientDetail: (clientId: string) =>
    requestJson<{
      client: Client;
      credentials: Array<{ id: string; accessId: string; status: string; createdAt: string; revokedAt: string | null }>;
      requests: ServiceRequest[];
      files: StoredFile[];
    }>(`/api/admin/clients/${clientId}`),
  reissueClientCredential: (clientId: string) =>
    requestJson<{ credentialId: string; accessId: string; oneTimeSecretCode: string; expiresAt: string | null }>(
      `/api/admin/clients/${clientId}/reissue-credential`,
      { method: 'POST' }
    ),
  updateClientStatus: (clientId: string, body: { status: 'active' | 'suspended' | 'archived'; notesInternal?: string }) =>
    requestJson<{ client: Client }>(`/api/admin/clients/${clientId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  upsertSection: (body: unknown) =>
    requestJson('/api/admin/sections', { method: 'POST', body: JSON.stringify(body) }),
  deleteSection: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/sections/${id}`, { method: 'DELETE' }),
  upsertServiceType: (body: unknown) =>
    requestJson<{ serviceType: ServiceType }>('/api/admin/service-types', { method: 'POST', body: JSON.stringify(body) }),
  deleteServiceType: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/service-types/${id}`, { method: 'DELETE' }),
  upsertService: (body: unknown) =>
    requestJson('/api/admin/services', { method: 'POST', body: JSON.stringify(body) }),
  moveService: (serviceId: string, targetSectionId: string) =>
    requestJson<{ service: Service }>(`/api/admin/services/${serviceId}/move`, {
      method: 'POST',
      body: JSON.stringify({ targetSectionId }),
    }),
  deleteService: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/services/${id}`, { method: 'DELETE' }),
  upsertStatus: (body: unknown) =>
    requestJson('/api/admin/statuses', { method: 'POST', body: JSON.stringify(body) }),
  changeRequestStatus: (requestId: string, body: { toStatusId: string; note?: string }) =>
    requestJson(`/api/admin/requests/${requestId}/status`, { method: 'POST', body: JSON.stringify(body) }),
  sendAdminMessage: (conversationId: string, body: string) =>
    requestJson<{ message: Message }>(`/api/admin/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  convertConversationToRequest: (
    conversationId: string,
    body: { serviceId?: string | null; title: string; description: string }
  ) =>
    requestJson<{ request: ServiceRequest; conversation: Conversation }>(
      `/api/admin/conversations/${conversationId}/convert`,
      { method: 'POST', body: JSON.stringify(body) }
    ),
  uploadAdminFile: (body: {
    clientId: string;
    requestId?: string | null;
    conversationId?: string | null;
    originalName: string;
    mimeType: string;
    contentBase64: string;
  }) => requestJson<{ file: StoredFile }>('/api/admin/files', { method: 'POST', body: JSON.stringify(body) }),

  // CMS Media, Pages, Page Sections, Texts, Branding & Settings
  uploadMediaAsset: (body: {
    category: MediaCategory;
    title: string;
    originalName: string;
    mimeType: string;
    contentBase64: string;
    altTextAr: string;
    altTextEn: string;
  }) => requestJson<{ asset: MediaAsset }>('/api/admin/media', { method: 'POST', body: JSON.stringify(body) }),
  updateMediaAsset: (
    id: string,
    body: { title?: string; category?: MediaCategory; altTextAr?: string; altTextEn?: string }
  ) => requestJson<{ asset: MediaAsset }>(`/api/admin/media/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  replaceMediaAsset: (
    id: string,
    body: { originalName: string; mimeType: string; contentBase64: string }
  ) =>
    requestJson<{ asset: MediaAsset }>(`/api/admin/media/${id}/replace`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteMediaAsset: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/media/${id}`, { method: 'DELETE' }),

  upsertCmsPage: (body: unknown) =>
    requestJson<{ page: CmsPage }>('/api/admin/pages', { method: 'POST', body: JSON.stringify(body) }),
  deleteCmsPage: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/pages/${id}`, { method: 'DELETE' }),
  upsertCmsPageSection: (body: unknown) =>
    requestJson<{ section: CmsPageSection }>('/api/admin/page-sections', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reorderCmsPageSections: (pageId: string, orderedSectionIds: string[]) =>
    requestJson<{ sections: CmsPageSection[] }>(`/api/admin/pages/${pageId}/reorder`, {
      method: 'POST',
      body: JSON.stringify({ orderedSectionIds }),
    }),
  deleteCmsPageSection: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/page-sections/${id}`, { method: 'DELETE' }),

  upsertCmsText: (body: {
    key: string;
    group?: CmsTextGroup;
    description?: string;
    locale?: Locale;
    value?: string;
    ar?: string;
    en?: string;
  }) => requestJson<{ entry: CmsTextEntry }>('/api/admin/texts', { method: 'PUT', body: JSON.stringify(body) }),
  bulkUpdateCmsTexts: (
    updates: Array<{
      key: string;
      group?: CmsTextGroup;
      description?: string;
      locale?: Locale;
      value?: string;
      ar?: string;
      en?: string;
    }>
  ) =>
    requestJson<{ entries: CmsTextEntry[] }>('/api/admin/texts', {
      method: 'PUT',
      body: JSON.stringify({ updates }),
    }),

  updateBrandIdentity: (body: Partial<BrandIdentity>) =>
    requestJson<{ brandIdentity: BrandIdentity }>('/api/admin/brand', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  resetBrandIdentity: () =>
    requestJson<{ brandIdentity: BrandIdentity }>('/api/admin/brand/reset', { method: 'POST' }),

  updateSettings: (body: Partial<PlatformSettings>) =>
    requestJson<{ settings: PlatformSettings }>('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(body) }),
  upsertContent: (body: { entryKey: string; locale: Locale; title: string; body: string }) =>
    requestJson('/api/admin/content', { method: 'POST', body: JSON.stringify(body) }),
};

