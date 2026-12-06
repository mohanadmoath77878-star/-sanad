export type Locale = 'ar' | 'en';

export type ClientStatus = 'active' | 'suspended' | 'archived';
export type CredentialStatus = 'active' | 'revoked' | 'expired';
export type VisibilityStatus = 'visible' | 'hidden' | 'archived';
export type ConversationType = 'general' | 'request';
export type SenderRole = 'client' | 'admin';
export type AuditActorType = 'admin' | 'client' | 'system';

export type MediaCategory = 'logo' | 'hero' | 'background' | 'section' | 'service' | 'page' | 'general';

export type CmsPageSectionType =
  | 'hero'
  | 'workflow'
  | 'featured_services'
  | 'faq_list'
  | 'rich_text'
  | 'cta_banner'
  | 'legal_notice'
  | 'custom_block';

export type CmsTextGroup =
  | 'hero'
  | 'nav'
  | 'cards'
  | 'buttons'
  | 'contact'
  | 'faq'
  | 'footer'
  | 'alerts'
  | 'legal'
  | 'auth'
  | 'services';

export interface AdminAccount {
  id: string;
  singletonKey: true;
  displayName: string;
  email: string;
  passwordHash: string;
  mfaEnabled: boolean;
  mfaSecret: string | null;
  failedAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSession {
  id: string;
  adminId: string;
  tokenHash: string;
  mfaVerified: boolean;
  ipAddress: string;
  userAgent: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface Client {
  id: string;
  displayName: string;
  status: ClientStatus;
  notesInternal: string;
  preferredLocale: Locale;
  createdAt: string;
  updatedAt: string;
}

export interface ClientAccessCredential {
  id: string;
  clientId: string;
  accessId: string;
  secretHash: string;
  status: CredentialStatus;
  expiresAt: string | null;
  revokedAt: string | null;
  issuedByAdminId: string | null;
  createdAt: string;
}

export interface ClientSession {
  id: string;
  clientId: string;
  credentialId: string;
  tokenHash: string;
  ipAddress: string;
  userAgent: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface MediaAsset {
  id: string;
  category: MediaCategory;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  objectStorageKey: string;
  sha256Checksum: string;
  url: string;
  altText: Record<Locale, string>;
  isSystemProtected: boolean;
  uploadedByAdminId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceType {
  id: string;
  slug: string;
  iconName: string;
  mediaAssetId: string | null;
  imageUrl: string | null;
  sortOrder: number;
  visibility: VisibilityStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceTypeTranslation {
  id: string;
  serviceTypeId: string;
  locale: Locale;
  name: string;
  description: string;
}

export interface ServiceSection {
  id: string;
  parentSectionId: string | null;
  slug: string;
  iconName: string;
  mediaAssetId: string | null;
  imageUrl: string | null;
  sortOrder: number;
  visibility: VisibilityStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceSectionTranslation {
  id: string;
  sectionId: string;
  locale: Locale;
  name: string;
  description: string;
}

export interface Service {
  id: string;
  sectionId: string;
  serviceTypeId: string | null;
  slug: string;
  iconName: string;
  mediaAssetId: string | null;
  sortOrder: number;
  visibility: VisibilityStatus;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceTranslation {
  id: string;
  serviceId: string;
  locale: Locale;
  title: string;
  summary: string;
  content: string;
  requirements: string;
  deliverables: string;
}

export interface RequestStatus {
  id: string;
  code: string;
  colorHex: string;
  sortOrder: number;
  isActive: boolean;
  isFinal: boolean;
  isDefaultInitial: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RequestStatusTranslation {
  id: string;
  statusId: string;
  locale: Locale;
  label: string;
}

export interface ServiceRequest {
  id: string;
  referenceNumber: string;
  clientId: string;
  serviceId: string | null;
  statusId: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface RequestStatusHistory {
  id: string;
  requestId: string;
  fromStatusId: string | null;
  toStatusId: string;
  changedByAdminId: string | null;
  changedByClientId: string | null;
  note: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  clientId: string;
  type: ConversationType;
  requestId: string | null;
  subject: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  clientId: string;
  senderRole: SenderRole;
  senderClientId: string | null;
  senderAdminId: string | null;
  body: string;
  createdAt: string;
}

export interface StoredFile {
  id: string;
  clientId: string;
  requestId: string | null;
  conversationId: string | null;
  messageId: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  objectStorageKey: string;
  sha256Checksum: string;
  uploadedByClientId: string | null;
  uploadedByAdminId: string | null;
  createdAt: string;
}

export interface CmsPage {
  id: string;
  slug: string;
  isCoreProtected: boolean;
  isVisible: boolean;
  sortOrder: number;
  translations: Record<Locale, { title: string; subtitle: string; seoDescription: string }>;
  updatedAt: string;
}

export interface CmsPageSection {
  id: string;
  pageId: string;
  sectionKey: string;
  sectionType: CmsPageSectionType;
  isCoreProtected: boolean;
  isVisible: boolean;
  sortOrder: number;
  mediaAssetId: string | null;
  imageUrl: string | null;
  translations: Record<Locale, { title: string; subtitle: string; body: string; ctaLabel: string }>;
  updatedAt: string;
}

export interface CmsTextEntry {
  key: string;
  group: CmsTextGroup;
  description: string;
  ar: string;
  en: string;
  updatedAt: string;
}

export interface BrandIdentity {
  logoMediaId: string | null;
  logoUrl: string | null;
  heroBackgroundMediaId: string | null;
  heroBackgroundUrl: string | null;
  faviconUrl: string | null;
  canvasColor: string;
  surfaceColor: string;
  navyColor: string;
  accentColor: string;
  arabicFont: string;
  latinFont: string;
  baseFontSizePx: number;
  defaultIconStyle: string;
  introTextAr: string;
  introTextEn: string;
  updatedAt: string;
}

export interface PlatformSettings {
  platformNameAr: string;
  platformNameEn: string;
  taglineAr: string;
  taglineEn: string;
  supportNoteAr: string;
  supportNoteEn: string;
  credentialExpiryDays: number | null;
  maxFileSizeMb: number;
  maxTotalStorageMb: number;
  allowArchives: boolean;
  allowedExtensions: string[];
  updatedAt: string;
}

export interface ContentEntry {
  id: string;
  entryKey: string;
  locale: Locale;
  title: string;
  body: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorType: AuditActorType;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, string | number | boolean | null>;
  ipAddress: string;
  createdAt: string;
}

export interface ClientNotification {
  id: string;
  clientId: string;
  kind: 'status_change' | 'admin_message' | 'file_received';
  requestId: string | null;
  conversationId: string | null;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  createdAt: string;
}
