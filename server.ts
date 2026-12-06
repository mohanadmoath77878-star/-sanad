import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { isNeonDatabaseConfigured, isNeonObjectStorageConfigured } from './db/neonAdapter';
import { DomainError, SanadEngine } from './src/domain/sanadEngine';
import type { AdminAccount, Client, Locale } from './src/domain/types';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const CLIENT_COOKIE_NAME = 'sanad_client_sid';
const ADMIN_COOKIE_NAME = 'sanad_admin_sid';

const engine = new SanadEngine({
  signingSecret: process.env.SANAD_SESSION_SECRET || undefined,
});

// Optional env-configured initial admin bootstrap (never hardcodes a literal fallback password)
async function bootstrapEnvAdminIfConfigured(): Promise<void> {
  const envPass = process.env.SANAD_ADMIN_INITIAL_PASSWORD?.trim();
  if (envPass && !engine.hasAdminAccount()) {
    await engine.createSingleAdminAccount({
      displayName: 'مدير منصة سند',
      email: process.env.SANAD_ADMIN_EMAIL?.trim() || 'admin@sanad.sa',
      password: envPass,
      enableMfa: false,
    });
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  return req.secure || req.header('x-forwarded-proto') === 'https';
}

function setSecureSessionCookie(req: Request, res: Response, name: string, value: string, maxAgeMs: number): void {
  const https = isHttpsRequest(req);
  res.cookie(name, value, {
    httpOnly: true,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    ...(https ? { partitioned: true } : {}),
    path: '/',
    maxAge: maxAgeMs,
  });
}

function clearSecureSessionCookie(req: Request, res: Response, name: string): void {
  const https = isHttpsRequest(req);
  res.clearCookie(name, {
    httpOnly: true,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    ...(https ? { partitioned: true } : {}),
    path: '/',
  });
}

function verifyCsrfOriginOrHeader(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const requestedWith = req.header('x-requested-with');
  if (requestedWith === 'SANAD-SPA') {
    next();
    return;
  }
  const origin = req.header('origin');
  const host = req.header('x-forwarded-host') || req.header('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to reject
    }
  }
  res.status(403).json({ error: 'CSRF_CHECK_FAILED', message: 'Request origin verification failed.' });
}

function requireClient(req: Request): Client {
  const cookies = parseCookies(req.headers.cookie);
  const client = engine.resolveClientSession(cookies[CLIENT_COOKIE_NAME]);
  if (!client) {
    throw new DomainError('CLIENT_UNAUTHENTICATED', 'Client sign-in required.', 401);
  }
  return client;
}

function requireAdmin(req: Request): AdminAccount {
  const cookies = parseCookies(req.headers.cookie);
  const admin = engine.resolveAdminSession(cookies[ADMIN_COOKIE_NAME]);
  if (!admin) {
    throw new DomainError('ADMIN_UNAUTHENTICATED', 'Administrator sign-in required.', 401);
  }
  return admin;
}

function handleError(res: Response, err: unknown): void {
  if (err instanceof DomainError) {
    res.status(err.statusCode).json({ error: err.code, message: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  res.status(500).json({ error: 'INTERNAL_ERROR', message });
}

async function startServer(): Promise<void> {
  await bootstrapEnvAdminIfConfigured();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));

  // Basic security headers (do not set X-Frame-Options because AI Studio embeds in an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', verifyCsrfOriginOrHeader);

  // --------------------------------------------------------------------------
  // Public & System Endpoints
  // --------------------------------------------------------------------------
  app.get('/api/system/status', (_req, res) => {
    const neonDb = isNeonDatabaseConfigured();
    const neonStorage = isNeonObjectStorageConfigured();
    res.json({
      databaseMode: neonDb ? 'neon_postgres' : 'in_memory_preview',
      objectStorageMode: neonStorage ? 'neon_object_storage' : 'in_memory_private_vault',
      neonConfigured: neonDb,
      storageConfigured: neonStorage,
      adminInitialized: engine.hasAdminAccount(),
      envAdminConfigured: Boolean(process.env.SANAD_ADMIN_INITIAL_PASSWORD?.trim()),
    });
  });

  app.get('/api/public/bootstrap', (_req, res) => {
    res.json({
      settings: engine.getSettings(),
      brandIdentity: engine.getBrandIdentity(),
      mediaAssets: engine.listMediaAssets(),
      serviceTypes: engine.listServiceTypes(false),
      sections: engine.listSections(false),
      services: engine.listServices(false),
      statuses: engine.listStatuses(false),
      cmsPages: engine.listCmsPages(false),
      cmsPageSections: engine.listCmsPageSections(undefined, false),
      cmsTexts: engine.listCmsTexts(),
      contentEntries: engine.listContentEntries(),
    });
  });

  app.get('/api/media/:id', (req, res) => {
    const found = engine.readMediaBlob(req.params.id);
    if (!found) {
      res.status(404).json({ error: 'MEDIA_NOT_FOUND', message: 'Uploaded media asset not found.' });
      return;
    }
    res.setHeader('Content-Type', found.asset.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(found.buffer);
  });

  // --------------------------------------------------------------------------
  // Client Auth & Session
  // --------------------------------------------------------------------------
  app.get('/api/client/session', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const client = engine.resolveClientSession(cookies[CLIENT_COOKIE_NAME]);
    if (!client) {
      res.json({ authenticated: false, client: null });
      return;
    }
    res.json({ authenticated: true, client });
  });

  app.post('/api/client/register', async (req, res) => {
    try {
      const { displayName, preferredLocale } = req.body as {
        displayName?: string;
        preferredLocale?: Locale;
      };
      const result = await engine.registerClient({
        displayName: displayName || '',
        preferredLocale: preferredLocale === 'en' ? 'en' : 'ar',
        ipAddress: req.ip,
      });

      // Automatically authenticate newly registered client into secure HttpOnly session
      const auth = await engine.authenticateClient({
        accessId: result.accessId,
        secretCode: result.oneTimeSecretCode,
        ipAddress: req.ip,
        userAgent: req.header('user-agent') || 'browser',
      });
      setSecureSessionCookie(req, res, CLIENT_COOKIE_NAME, auth.sessionToken, 7 * 86_400_000);

      res.status(201).json({
        client: result.client,
        accessId: result.accessId,
        oneTimeSecretCode: result.oneTimeSecretCode,
        expiresAt: result.expiresAt,
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/client/login', async (req, res) => {
    try {
      const { accessId, secretCode, displayName } = req.body as {
        accessId?: string;
        secretCode?: string;
        displayName?: string;
      };
      const auth = await engine.authenticateClient({
        accessId,
        secretCode,
        displayName,
        ipAddress: req.ip,
        userAgent: req.header('user-agent') || 'browser',
      });
      setSecureSessionCookie(req, res, CLIENT_COOKIE_NAME, auth.sessionToken, 7 * 86_400_000);
      res.json({ authenticated: true, client: auth.client });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/client/logout', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[CLIENT_COOKIE_NAME]) {
      engine.revokeClientSession(cookies[CLIENT_COOKIE_NAME]);
    }
    clearSecureSessionCookie(req, res, CLIENT_COOKIE_NAME);
    res.json({ ok: true });
  });

  app.patch('/api/client/profile', (req, res) => {
    try {
      const client = requireClient(req);
      const { displayName, preferredLocale } = req.body as {
        displayName?: string;
        preferredLocale?: Locale;
      };
      const updated = engine.updateClientProfile(client.id, { displayName, preferredLocale });
      res.json({ client: updated });
    } catch (err) {
      handleError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // Client Workspace (Requests, Conversations, Files, Notifications)
  // --------------------------------------------------------------------------
  app.get('/api/client/workspace', (req, res) => {
    try {
      const client = requireClient(req);
      const requests = engine.listRequestsForClient(client.id).map((r) => ({
        ...r,
        history: engine.getRequestStatusHistory(r.id),
      }));
      const conversations = engine.listConversationsForClient(client.id).map((c) => ({
        ...c,
        messages: engine.getConversationMessages(c.id),
      }));
      const files = engine.listFilesForClient(client.id);
      const notifications = engine.listNotificationsForClient(client.id);
      res.json({ client, requests, conversations, files, notifications });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/client/requests', (req, res) => {
    try {
      const client = requireClient(req);
      const { serviceId, title, description } = req.body as {
        serviceId?: string | null;
        title?: string;
        description?: string;
      };
      const created = engine.createServiceRequest({
        clientId: client.id,
        serviceId: serviceId || null,
        title: title || '',
        description: description || '',
      });
      res.status(201).json(created);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.get('/api/client/requests/:id', (req, res) => {
    try {
      const client = requireClient(req);
      const request = engine.getRequestForClient(req.params.id, client.id);
      const history = engine.getRequestStatusHistory(request.id);
      const conversation = engine
        .listConversationsForClient(client.id)
        .find((c) => c.requestId === request.id) || null;
      const messages = conversation ? engine.getConversationMessages(conversation.id) : [];
      const files = engine.listFilesForClient(client.id).filter((f) => f.requestId === request.id);
      res.json({ request, history, conversation, messages, files });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/client/conversations/general', (req, res) => {
    try {
      const client = requireClient(req);
      const { subject, initialMessage } = req.body as { subject?: string; initialMessage?: string };
      const created = engine.startGeneralConversation({
        clientId: client.id,
        subject: subject || '',
        initialMessage: initialMessage || '',
      });
      res.status(201).json(created);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/client/conversations/:id/messages', (req, res) => {
    try {
      const client = requireClient(req);
      const { body } = req.body as { body?: string };
      const message = engine.sendMessage({
        conversationId: req.params.id,
        senderRole: 'client',
        actorId: client.id,
        body: body || '',
      });
      res.status(201).json({ message });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/client/files', (req, res) => {
    try {
      const client = requireClient(req);
      const { requestId, conversationId, originalName, mimeType, contentBase64 } = req.body as {
        requestId?: string | null;
        conversationId?: string | null;
        originalName?: string;
        mimeType?: string;
        contentBase64?: string;
      };
      if (!originalName || !contentBase64) {
        throw new DomainError('INVALID_FILE_PAYLOAD', 'File name and content are required.', 400);
      }
      const buffer = Buffer.from(contentBase64, 'base64');
      const file = engine.uploadFile({
        clientId: client.id,
        requestId: requestId || null,
        conversationId: conversationId || null,
        originalName,
        mimeType: mimeType || 'application/octet-stream',
        contentBuffer: buffer,
        uploadedByClientId: client.id,
      });
      res.status(201).json({ file });
    } catch (err) {
      handleError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // Private File Download Authorization & Temporary Signed Streaming
  // --------------------------------------------------------------------------
  app.post('/api/files/:id/authorize-download', (req, res) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const { role } = (req.body || {}) as { role?: 'client' | 'admin' };
      if (role === 'admin') {
        const admin = engine.resolveAdminSession(cookies[ADMIN_COOKIE_NAME]);
        if (!admin) throw new DomainError('ADMIN_UNAUTHENTICATED', 'Admin session required.', 401);
        const { token, expiresInSeconds } = engine.issueTemporaryFileDownloadToken({
          fileId: req.params.id,
          actorType: 'admin',
          actorId: admin.id,
        });
        res.json({ downloadUrl: `/api/files/${req.params.id}/download?actor=admin&token=${encodeURIComponent(token)}`, expiresInSeconds });
        return;
      }

      const client = engine.resolveClientSession(cookies[CLIENT_COOKIE_NAME]);
      if (!client) throw new DomainError('CLIENT_UNAUTHENTICATED', 'Client session required.', 401);
      const { token, expiresInSeconds } = engine.issueTemporaryFileDownloadToken({
        fileId: req.params.id,
        actorType: 'client',
        actorId: client.id,
      });
      res.json({ downloadUrl: `/api/files/${req.params.id}/download?actor=client&token=${encodeURIComponent(token)}`, expiresInSeconds });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.get('/api/files/:id/download', (req, res) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const token = String(req.query.token || '');
      const actor = req.query.actor === 'admin' ? 'admin' : 'client';

      let actorId: string;
      if (actor === 'admin') {
        const admin = engine.resolveAdminSession(cookies[ADMIN_COOKIE_NAME]);
        if (!admin) throw new DomainError('ADMIN_UNAUTHENTICATED', 'Admin session required.', 401);
        actorId = admin.id;
      } else {
        const client = engine.resolveClientSession(cookies[CLIENT_COOKIE_NAME]);
        if (!client) throw new DomainError('CLIENT_UNAUTHENTICATED', 'Client session required.', 401);
        actorId = client.id;
      }

      const { file, buffer } = engine.authorizeAndReadFileByToken({
        fileId: req.params.id,
        token,
        actorType: actor,
        actorId,
      });

      res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(buffer);
    } catch (err) {
      handleError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // Single Admin Bootstrap, Auth, MFA & Console Endpoints
  // --------------------------------------------------------------------------
  app.get('/api/admin/session', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const admin = engine.resolveAdminSession(cookies[ADMIN_COOKIE_NAME]);
    res.json({
      initialized: engine.hasAdminAccount(),
      authenticated: Boolean(admin),
      admin: admin
        ? { id: admin.id, displayName: admin.displayName, email: admin.email, mfaEnabled: admin.mfaEnabled }
        : null,
    });
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    try {
      if (process.env.SANAD_ADMIN_INITIAL_PASSWORD?.trim()) {
        throw new DomainError('BOOTSTRAP_LOCKED', 'Admin credentials are managed by environment configuration.', 403);
      }
      const { displayName, email, password, enableMfa } = req.body as {
        displayName?: string;
        email?: string;
        password?: string;
        enableMfa?: boolean;
      };
      const created = await engine.createSingleAdminAccount({
        displayName: displayName || '',
        email: email || '',
        password: password || '',
        enableMfa: Boolean(enableMfa),
        ipAddress: req.ip,
      });

      if (!created.totpSecret) {
        const auth = await engine.authenticateAdmin({
          email: email || '',
          password: password || '',
          ipAddress: req.ip,
          userAgent: req.header('user-agent') || 'browser',
        });
        setSecureSessionCookie(req, res, ADMIN_COOKIE_NAME, auth.sessionToken, 12 * 3600_000);
      }
      res.status(201).json(created);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/login', async (req, res) => {
    try {
      const { email, password, totpCode } = req.body as {
        email?: string;
        password?: string;
        totpCode?: string;
      };
      const auth = await engine.authenticateAdmin({
        email: email || '',
        password: password || '',
        totpCode,
        ipAddress: req.ip,
        userAgent: req.header('user-agent') || 'browser',
      });
      setSecureSessionCookie(req, res, ADMIN_COOKIE_NAME, auth.sessionToken, 12 * 3600_000);
      res.json({ authenticated: true, admin: auth.admin });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/logout', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[ADMIN_COOKIE_NAME]) {
      engine.revokeAdminSession(cookies[ADMIN_COOKIE_NAME]);
    }
    clearSecureSessionCookie(req, res, ADMIN_COOKIE_NAME);
    res.json({ ok: true });
  });

  app.post('/api/admin/mfa', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { enable, verificationCode } = req.body as { enable?: boolean; verificationCode?: string };
      const result = engine.configureAdminMfa({
        adminId: admin.id,
        enable: Boolean(enable),
        verificationCode,
      });
      res.json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.get('/api/admin/overview', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const summary = engine.getDashboardSummary();
      const clients = engine.listClientsForAdmin(String(req.query.q || ''));
      const sections = engine.listSections(true);
      const services = engine.listServices(true);
      const statuses = engine.listStatuses(true);
      const requests = engine.listAllRequestsForAdmin().map((r) => ({
        ...r,
        clientName: engine.getClientById(r.clientId)?.displayName || '',
        history: engine.getRequestStatusHistory(r.id),
      }));
      const conversations = engine.listAllConversationsForAdmin().map((c) => ({
        ...c,
        clientName: engine.getClientById(c.clientId)?.displayName || '',
        messages: engine.getConversationMessages(c.id),
      }));
      const files = engine.listAllFilesForAdmin().map((f) => ({
        ...f,
        clientName: engine.getClientById(f.clientId)?.displayName || '',
      }));
      const settings = engine.getSettings();
      const brandIdentity = engine.getBrandIdentity();
      const mediaAssets = engine.listMediaAssets();
      const serviceTypes = engine.listServiceTypes(true);
      const cmsPages = engine.listCmsPages(true);
      const cmsPageSections = engine.listCmsPageSections(undefined, true);
      const cmsTexts = engine.listCmsTexts();
      const contentEntries = engine.listContentEntries();
      const auditLogs = engine.getAuditLogs();

      res.json({
        admin: { id: admin.id, displayName: admin.displayName, email: admin.email, mfaEnabled: admin.mfaEnabled },
        summary,
        clients,
        serviceTypes,
        sections,
        services,
        statuses,
        requests,
        conversations,
        files,
        settings,
        brandIdentity,
        mediaAssets,
        cmsPages,
        cmsPageSections,
        cmsTexts,
        contentEntries,
        auditLogs,
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.get('/api/admin/clients/:id', (req, res) => {
    try {
      requireAdmin(req);
      const client = engine.getClientById(req.params.id);
      if (!client) throw new DomainError('CLIENT_NOT_FOUND', 'Client not found.', 404);
      res.json({
        client,
        credentials: engine.getAllCredentialsForClient(client.id),
        requests: engine.listRequestsForClient(client.id),
        files: engine.listFilesForClient(client.id),
      });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/clients/:id/reissue-credential', async (req, res) => {
    try {
      const admin = requireAdmin(req);
      const issued = await engine.reissueClientCredential({
        clientId: req.params.id,
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json(issued);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/admin/clients/:id/status', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { status, notesInternal } = req.body as {
        status?: 'active' | 'suspended' | 'archived';
        notesInternal?: string;
      };
      if (!status) throw new DomainError('INVALID_STATUS', 'Client status is required.', 400);
      const client = engine.updateClientStatus({
        clientId: req.params.id,
        status,
        adminId: admin.id,
        notesInternal,
        ipAddress: req.ip,
      });
      res.json({ client });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/sections', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const section = engine.upsertSection({ ...req.body, adminId: admin.id, ipAddress: req.ip });
      res.json({ section });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/services', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const service = engine.upsertService({ ...req.body, adminId: admin.id, ipAddress: req.ip });
      res.json({ service });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/statuses', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const status = engine.upsertRequestStatus({ ...req.body, adminId: admin.id, ipAddress: req.ip });
      res.json({ status });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/requests/:id/status', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { toStatusId, note } = req.body as { toStatusId?: string; note?: string };
      const updated = engine.changeRequestStatus({
        requestId: req.params.id,
        toStatusId: toStatusId || '',
        adminId: admin.id,
        note,
        ipAddress: req.ip,
      });
      res.json(updated);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/conversations/:id/messages', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { body } = req.body as { body?: string };
      const message = engine.sendMessage({
        conversationId: req.params.id,
        senderRole: 'admin',
        actorId: admin.id,
        body: body || '',
      });
      res.status(201).json({ message });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/conversations/:id/convert', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { serviceId, title, description } = req.body as {
        serviceId?: string | null;
        title?: string;
        description?: string;
      };
      const result = engine.convertGeneralConversationToRequest({
        conversationId: req.params.id,
        adminId: admin.id,
        serviceId: serviceId || null,
        title: title || '',
        description: description || '',
        ipAddress: req.ip,
      });
      res.status(201).json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/files', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { clientId, requestId, conversationId, originalName, mimeType, contentBase64 } = req.body as {
        clientId?: string;
        requestId?: string | null;
        conversationId?: string | null;
        originalName?: string;
        mimeType?: string;
        contentBase64?: string;
      };
      if (!clientId || !originalName || !contentBase64) {
        throw new DomainError('INVALID_FILE_PAYLOAD', 'Client, file name, and content are required.', 400);
      }
      const buffer = Buffer.from(contentBase64, 'base64');
      const file = engine.uploadFile({
        clientId,
        requestId: requestId || null,
        conversationId: conversationId || null,
        originalName,
        mimeType: mimeType || 'application/octet-stream',
        contentBuffer: buffer,
        uploadedByAdminId: admin.id,
      });
      res.status(201).json({ file });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/admin/settings', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const settings = engine.updateSettings({
        updates: req.body,
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json({ settings });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/admin/sections/:id', (req, res) => {
    try {
      const admin = requireAdmin(req);
      engine.deleteSection({ id: req.params.id, adminId: admin.id, ipAddress: req.ip });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/service-types', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const serviceType = engine.upsertServiceType({ ...req.body, adminId: admin.id, ipAddress: req.ip });
      res.json({ serviceType });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/admin/service-types/:id', (req, res) => {
    try {
      const admin = requireAdmin(req);
      engine.deleteServiceType({ id: req.params.id, adminId: admin.id, ipAddress: req.ip });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/services/:id/move', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { targetSectionId } = req.body as { targetSectionId?: string };
      const service = engine.moveServiceToSection({
        serviceId: req.params.id,
        targetSectionId: targetSectionId || '',
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json({ service });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/admin/services/:id', (req, res) => {
    try {
      const admin = requireAdmin(req);
      engine.deleteService({ id: req.params.id, adminId: admin.id, ipAddress: req.ip });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/media', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { category, title, originalName, mimeType, contentBase64, altTextAr, altTextEn } = req.body as {
        category?: 'logo' | 'hero' | 'background' | 'section' | 'service' | 'page' | 'general';
        title?: string;
        originalName?: string;
        mimeType?: string;
        contentBase64?: string;
        altTextAr?: string;
        altTextEn?: string;
      };
      if (!originalName || !mimeType || !contentBase64) {
        throw new DomainError('INVALID_MEDIA_PAYLOAD', 'Image file name, MIME type, and content are required.', 400);
      }
      const asset = engine.uploadMediaAsset({
        category: category || 'general',
        title: title || originalName,
        originalName,
        mimeType,
        contentBuffer: Buffer.from(contentBase64, 'base64'),
        altTextAr: altTextAr || title || originalName,
        altTextEn: altTextEn || title || originalName,
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.status(201).json({ asset });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/admin/media/:id', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const asset = engine.updateMediaAsset({
        id: req.params.id,
        ...req.body,
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json({ asset });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/media/:id/replace', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { originalName, mimeType, contentBase64 } = req.body as {
        originalName?: string;
        mimeType?: string;
        contentBase64?: string;
      };
      if (!originalName || !mimeType || !contentBase64) {
        throw new DomainError('INVALID_MEDIA_PAYLOAD', 'Replacement image file name, MIME type, and content are required.', 400);
      }
      const asset = engine.replaceMediaAssetBinary({
        id: req.params.id,
        originalName,
        mimeType,
        contentBuffer: Buffer.from(contentBase64, 'base64'),
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json({ asset });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/admin/media/:id', (req, res) => {
    try {
      const admin = requireAdmin(req);
      engine.deleteMediaAsset({ id: req.params.id, adminId: admin.id, ipAddress: req.ip });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/pages', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const page = engine.upsertCmsPage({ ...req.body, adminId: admin.id, ipAddress: req.ip });
      res.json({ page });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/admin/pages/:id', (req, res) => {
    try {
      const admin = requireAdmin(req);
      engine.deleteCmsPage({ id: req.params.id, adminId: admin.id, ipAddress: req.ip });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/page-sections', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const section = engine.upsertCmsPageSection({ ...req.body, adminId: admin.id, ipAddress: req.ip });
      res.json({ section });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/pages/:id/reorder', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { orderedSectionIds } = req.body as { orderedSectionIds?: string[] };
      const sections = engine.reorderCmsPageSections({
        pageId: req.params.id,
        orderedSectionIds: orderedSectionIds || [],
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json({ sections });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.delete('/api/admin/page-sections/:id', (req, res) => {
    try {
      const admin = requireAdmin(req);
      engine.deleteCmsPageSection({ id: req.params.id, adminId: admin.id, ipAddress: req.ip });
      res.json({ ok: true });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.put('/api/admin/texts', (req, res) => {
    try {
      const admin = requireAdmin(req);
      if (Array.isArray(req.body?.updates)) {
        const entries = engine.bulkUpdateCmsTexts({
          updates: req.body.updates,
          adminId: admin.id,
          ipAddress: req.ip,
        });
        res.json({ entries });
        return;
      }
      const entry = engine.upsertCmsText({
        ...req.body,
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json({ entry });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/admin/brand', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const brandIdentity = engine.updateBrandIdentity({
        updates: req.body,
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json({ brandIdentity });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/brand/reset', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const brandIdentity = engine.resetBrandIdentityToOfficial({
        adminId: admin.id,
        ipAddress: req.ip,
      });
      res.json({ brandIdentity });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.post('/api/admin/content', (req, res) => {
    try {
      const admin = requireAdmin(req);
      const { entryKey, locale, title, body } = req.body as {
        entryKey?: string;
        locale?: Locale;
        title?: string;
        body?: string;
      };
      if (!entryKey || (locale !== 'ar' && locale !== 'en')) {
        throw new DomainError('INVALID_CONTENT_ENTRY', 'Entry key and valid locale are required.', 400);
      }
      const entry = engine.upsertContentEntry(entryKey, locale, title || '', body || '', admin.id, req.ip);
      res.json({ entry });
    } catch (err) {
      handleError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // Vite Dev Middleware / Production Static Serving
  // --------------------------------------------------------------------------
  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Fallback check if dist exists in non-prod preview
  if (IS_PRODUCTION && !fs.existsSync(path.resolve(process.cwd(), 'dist'))) {
    console.warn('Warning: dist/ directory not found in production mode.');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SANAD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SANAD server:', err);
  process.exit(1);
});
