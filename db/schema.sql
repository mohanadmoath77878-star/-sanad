-- ============================================================================
-- SANAD PLATFORM — PostgreSQL / Neon Database Schema (Schema: sanad)
-- Includes Core Operations (19 tables) + Full CMS, Media Vault, Service Types,
-- Dynamic Pages/Blocks, Independent Bilingual Copy, and Brand Identity.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS sanad;

-- Shared immutability trigger function
CREATE OR REPLACE FUNCTION sanad.prevent_immutable_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table %.% is append-only and cannot be modified or deleted', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$;

-- 1. Single Admin Account
CREATE TABLE sanad.admin_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key BOOLEAN NOT NULL DEFAULT TRUE UNIQUE CHECK (singleton_key = TRUE),
  display_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret_encrypted TEXT,
  failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Admin Sessions
CREATE TABLE sanad.admin_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES sanad.admin_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  mfa_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_admin_sessions_admin ON sanad.admin_sessions(admin_id, expires_at);

-- 3. Clients
CREATE TABLE sanad.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) >= 2),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'archived')),
  notes_internal TEXT,
  preferred_locale TEXT NOT NULL DEFAULT 'ar' CHECK (preferred_locale IN ('ar', 'en')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_clients_status ON sanad.clients(status);

-- 4. Client Access Credentials
CREATE TABLE sanad.client_access_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES sanad.clients(id) ON DELETE CASCADE,
  access_id TEXT NOT NULL UNIQUE CHECK (char_length(access_id) >= 22),
  secret_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  issued_by_admin_id UUID REFERENCES sanad.admin_accounts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_client_single_active_credential
  ON sanad.client_access_credentials(client_id)
  WHERE status = 'active';
CREATE INDEX idx_client_credentials_access_id ON sanad.client_access_credentials(access_id);

-- 5. Client Sessions
CREATE TABLE sanad.client_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES sanad.clients(id) ON DELETE CASCADE,
  credential_id UUID NOT NULL REFERENCES sanad.client_access_credentials(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_client_sessions_client ON sanad.client_sessions(client_id, expires_at);

-- 6. CMS Media Library (Private/Authorized Object Storage for images, logos, covers)
CREATE TABLE sanad.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN ('logo', 'hero', 'background', 'section', 'service', 'page', 'general')),
  title TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  object_storage_key TEXT NOT NULL UNIQUE,
  sha256_checksum TEXT NOT NULL,
  alt_ar TEXT NOT NULL DEFAULT '',
  alt_en TEXT NOT NULL DEFAULT '',
  is_system_protected BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by_admin_id UUID REFERENCES sanad.admin_accounts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Service Types (Dynamic classifications)
CREATE TABLE sanad.service_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  icon_name TEXT NOT NULL DEFAULT 'Layers',
  media_asset_id UUID REFERENCES sanad.media_assets(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT 'visible' CHECK (visibility IN ('visible', 'hidden', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sanad.service_type_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_type_id UUID NOT NULL REFERENCES sanad.service_types(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ar', 'en')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  UNIQUE (service_type_id, locale)
);

-- 8. Service Sections (nested parent-child hierarchy + media + icon)
CREATE TABLE sanad.service_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_section_id UUID REFERENCES sanad.service_sections(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  icon_name TEXT NOT NULL DEFAULT 'FolderKanban',
  media_asset_id UUID REFERENCES sanad.media_assets(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT 'visible' CHECK (visibility IN ('visible', 'hidden', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (parent_section_id IS NULL OR parent_section_id <> id)
);

CREATE TABLE sanad.service_section_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES sanad.service_sections(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ar', 'en')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  UNIQUE (section_id, locale)
);

-- 9. Services (NO pricing or fixed execution duration columns)
CREATE TABLE sanad.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES sanad.service_sections(id) ON DELETE RESTRICT,
  service_type_id UUID REFERENCES sanad.service_types(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  icon_name TEXT NOT NULL DEFAULT 'FileText',
  media_asset_id UUID REFERENCES sanad.media_assets(id) ON DELETE SET NULL,
  image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT 'visible' CHECK (visibility IN ('visible', 'hidden', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_services_section ON sanad.services(section_id, sort_order);

CREATE TABLE sanad.service_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES sanad.services(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ar', 'en')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  content TEXT NOT NULL,
  requirements TEXT NOT NULL DEFAULT '',
  deliverables TEXT NOT NULL DEFAULT '',
  UNIQUE (service_id, locale)
);

-- 10. Dynamic Request Statuses
CREATE TABLE sanad.request_statuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  color_hex TEXT NOT NULL CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_final BOOLEAN NOT NULL DEFAULT FALSE,
  is_default_initial BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_single_default_initial_status
  ON sanad.request_statuses(is_default_initial)
  WHERE is_default_initial = TRUE;

CREATE TABLE sanad.request_status_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status_id UUID NOT NULL REFERENCES sanad.request_statuses(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ar', 'en')),
  label TEXT NOT NULL,
  UNIQUE (status_id, locale)
);

-- 11. Service Requests
CREATE TABLE sanad.service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number TEXT NOT NULL UNIQUE,
  client_id UUID NOT NULL REFERENCES sanad.clients(id) ON DELETE RESTRICT,
  service_id UUID REFERENCES sanad.services(id) ON DELETE SET NULL,
  status_id UUID NOT NULL REFERENCES sanad.request_statuses(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, client_id)
);
CREATE INDEX idx_requests_client ON sanad.service_requests(client_id, created_at DESC);

-- 12. Request Status History (immutable)
CREATE TABLE sanad.request_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES sanad.service_requests(id) ON DELETE RESTRICT,
  from_status_id UUID REFERENCES sanad.request_statuses(id) ON DELETE RESTRICT,
  to_status_id UUID NOT NULL REFERENCES sanad.request_statuses(id) ON DELETE RESTRICT,
  changed_by_admin_id UUID REFERENCES sanad.admin_accounts(id) ON DELETE RESTRICT,
  changed_by_client_id UUID REFERENCES sanad.clients(id) ON DELETE RESTRICT,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (changed_by_admin_id IS NOT NULL AND changed_by_client_id IS NULL)
    OR (changed_by_admin_id IS NULL AND changed_by_client_id IS NOT NULL)
  )
);
CREATE INDEX idx_status_history_request ON sanad.request_status_history(request_id, created_at ASC);

CREATE TRIGGER trg_immutable_request_status_history
  BEFORE UPDATE OR DELETE ON sanad.request_status_history
  FOR EACH ROW EXECUTE FUNCTION sanad.prevent_immutable_mutation();

-- 13. Conversations
CREATE TABLE sanad.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES sanad.clients(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('general', 'request')),
  request_id UUID,
  subject TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, client_id),
  FOREIGN KEY (request_id, client_id)
    REFERENCES sanad.service_requests(id, client_id)
    ON DELETE RESTRICT,
  CHECK (
    (type = 'general' AND request_id IS NULL)
    OR (type = 'request' AND request_id IS NOT NULL)
  )
);
CREATE INDEX idx_conversations_client ON sanad.conversations(client_id, updated_at DESC);

-- 14. Messages
CREATE TABLE sanad.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL,
  client_id UUID NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('client', 'admin')),
  sender_client_id UUID REFERENCES sanad.clients(id) ON DELETE RESTRICT,
  sender_admin_id UUID REFERENCES sanad.admin_accounts(id) ON DELETE RESTRICT,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (conversation_id, client_id)
    REFERENCES sanad.conversations(id, client_id)
    ON DELETE RESTRICT,
  CHECK (
    (sender_role = 'client' AND sender_client_id = client_id AND sender_admin_id IS NULL)
    OR (sender_role = 'admin' AND sender_admin_id IS NOT NULL AND sender_client_id IS NULL)
  )
);
CREATE INDEX idx_messages_conversation ON sanad.messages(conversation_id, created_at ASC);

-- 15. Private Files Vault
CREATE TABLE sanad.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES sanad.clients(id) ON DELETE RESTRICT,
  request_id UUID,
  conversation_id UUID,
  message_id UUID REFERENCES sanad.messages(id) ON DELETE SET NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  object_storage_key TEXT NOT NULL UNIQUE,
  sha256_checksum TEXT NOT NULL,
  uploaded_by_client_id UUID REFERENCES sanad.clients(id) ON DELETE RESTRICT,
  uploaded_by_admin_id UUID REFERENCES sanad.admin_accounts(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (request_id, client_id)
    REFERENCES sanad.service_requests(id, client_id)
    ON DELETE RESTRICT,
  FOREIGN KEY (conversation_id, client_id)
    REFERENCES sanad.conversations(id, client_id)
    ON DELETE RESTRICT,
  CHECK (request_id IS NOT NULL OR conversation_id IS NOT NULL),
  CHECK (
    (uploaded_by_client_id IS NOT NULL AND uploaded_by_admin_id IS NULL AND uploaded_by_client_id = client_id)
    OR (uploaded_by_client_id IS NULL AND uploaded_by_admin_id IS NOT NULL)
  )
);
CREATE INDEX idx_files_client_request ON sanad.files(client_id, request_id, created_at DESC);

-- 16. CMS Pages & Page Sections
CREATE TABLE sanad.cms_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  is_core_protected BOOLEAN NOT NULL DEFAULT FALSE,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_by_admin_id UUID REFERENCES sanad.admin_accounts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sanad.cms_page_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES sanad.cms_pages(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ar', 'en')),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  UNIQUE (page_id, locale)
);

CREATE TABLE sanad.cms_page_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES sanad.cms_pages(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL,
  section_type TEXT NOT NULL CHECK (section_type IN ('hero', 'workflow', 'featured_services', 'faq_list', 'rich_text', 'cta_banner', 'legal_notice', 'custom_block')),
  is_core_protected BOOLEAN NOT NULL DEFAULT FALSE,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  media_asset_id UUID REFERENCES sanad.media_assets(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (page_id, section_key)
);

CREATE TABLE sanad.cms_page_section_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_section_id UUID NOT NULL REFERENCES sanad.cms_page_sections(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ar', 'en')),
  title TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  cta_label TEXT NOT NULL DEFAULT '',
  UNIQUE (page_section_id, locale)
);

-- 17. Platform Settings & Visual Brand Identity
CREATE TABLE sanad.platform_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  updated_by_admin_id UUID REFERENCES sanad.admin_accounts(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. Independent Bilingual Content & UI Strings
CREATE TABLE sanad.content_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_key TEXT NOT NULL,
  content_group TEXT NOT NULL DEFAULT 'general',
  locale TEXT NOT NULL CHECK (locale IN ('ar', 'en')),
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  updated_by_admin_id UUID REFERENCES sanad.admin_accounts(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (entry_key, locale)
);

-- 19. Unified Audit Logs (immutable)
CREATE TABLE sanad.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('admin', 'client', 'system')),
  actor_id UUID,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_created ON sanad.audit_logs(created_at DESC);

CREATE TRIGGER trg_immutable_audit_logs
  BEFORE UPDATE OR DELETE ON sanad.audit_logs
  FOR EACH ROW EXECUTE FUNCTION sanad.prevent_immutable_mutation();
