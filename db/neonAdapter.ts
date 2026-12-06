/**
 * Neon PostgreSQL & Neon Object Storage Integration Layer
 * -----------------------------------------------------------------------------
 * Provides an explicit connection configuration check and parameterized SQL
 * helpers ready to bind to Neon (`DATABASE_URL`) and Neon Object Storage
 * without creating any cloud resources automatically.
 */

export interface NeonConnectionConfig {
  databaseUrl: string | null;
  objectStorageBucket: string | null;
  objectStorageEndpoint: string | null;
}

export function getNeonConfigFromEnv(env: NodeJS.ProcessEnv = process.env): NeonConnectionConfig {
  return {
    databaseUrl: env.DATABASE_URL?.trim() || null,
    objectStorageBucket: env.NEON_OBJECT_STORAGE_BUCKET?.trim() || null,
    objectStorageEndpoint: env.NEON_OBJECT_STORAGE_ENDPOINT?.trim() || null,
  };
}

export function isNeonDatabaseConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const cfg = getNeonConfigFromEnv(env);
  return Boolean(cfg.databaseUrl && cfg.databaseUrl.startsWith('postgres'));
}

export function isNeonObjectStorageConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const cfg = getNeonConfigFromEnv(env);
  return Boolean(cfg.objectStorageBucket && cfg.objectStorageEndpoint);
}

/**
 * Reference parameterized SQL statements matching db/schema.sql.
 * Used when binding Neon Functions / serverless driver to PostgreSQL.
 */
export const NEON_SQL_QUERIES = {
  findClientCredentialByAccessId: `
    SELECT c.id AS client_id, c.display_name, c.status AS client_status,
           cred.id AS credential_id, cred.secret_hash, cred.status AS credential_status, cred.expires_at
    FROM sanad.client_access_credentials cred
    JOIN sanad.clients c ON c.id = cred.client_id
    WHERE cred.access_id = $1
    LIMIT 1;
  `,
  revokeActiveCredentialsForClient: `
    UPDATE sanad.client_access_credentials
    SET status = 'revoked', revoked_at = NOW()
    WHERE client_id = $1 AND status = 'active';
  `,
  insertRequestStatusHistory: `
    INSERT INTO sanad.request_status_history (
      request_id, from_status_id, to_status_id, changed_by_admin_id, changed_by_client_id, note
    ) VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *;
  `,
  convertGeneralConversationStep1CreateRequest: `
    INSERT INTO sanad.service_requests (
      reference_number, client_id, service_id, status_id, title, description
    ) VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *;
  `,
  convertGeneralConversationStep3Link: `
    UPDATE sanad.conversations
    SET type = 'request', request_id = $2, updated_at = NOW()
    WHERE id = $1 AND client_id = $3 AND type = 'general'
    RETURNING *;
  `,
  insertAuditLog: `
    INSERT INTO sanad.audit_logs (
      actor_type, actor_id, action, target_type, target_id, metadata, ip_address
    ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
    RETURNING *;
  `,
} as const;
