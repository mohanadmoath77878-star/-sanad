import test from 'node:test';
import assert from 'node:assert/strict';
import { SanadEngine, DomainError } from './sanadEngine';
import { generateTotpCode } from './security';

async function setupWithAdmin(engine: SanadEngine) {
  return engine.createSingleAdminAccount({
    displayName: 'مدير منصة سند',
    email: 'admin@sanad.example',
    password: 'StrongAdminPassword!2026',
    enableMfa: false,
  });
}

test('1. Allows duplicate client display names while assigning distinct UUIDs and >=128-bit access_ids', async () => {
  const engine = new SanadEngine();
  const c1 = await engine.registerClient({ displayName: 'أحمد العتيبي' });
  const c2 = await engine.registerClient({ displayName: 'أحمد العتيبي' });

  assert.notEqual(c1.client.id, c2.client.id);
  assert.notEqual(c1.accessId, c2.accessId);
  assert.ok(c1.accessId.length >= 26, 'accessId should carry >=128 bits entropy');
  assert.notEqual(c1.oneTimeSecretCode, c2.oneTimeSecretCode);
});

test('2. Prohibits login by client name alone without access_id and secret code', async () => {
  const engine = new SanadEngine();
  await engine.registerClient({ displayName: 'سارة القحطاني' });

  await assert.rejects(
    () => engine.authenticateClient({ displayName: 'سارة القحطاني' }),
    (err: unknown) => err instanceof DomainError && err.code === 'ACCESS_ID_AND_SECRET_REQUIRED'
  );
});

test('3. Verifies Argon2id secret code and rejects wrong secrets', async () => {
  const engine = new SanadEngine();
  const reg = await engine.registerClient({ displayName: 'خالد الدوسري' });

  await assert.rejects(
    () => engine.authenticateClient({ accessId: reg.accessId, secretCode: 'wrong-secret-code' }),
    (err: unknown) => err instanceof DomainError && err.code === 'INVALID_CREDENTIALS'
  );

  const auth = await engine.authenticateClient({
    accessId: reg.accessId,
    secretCode: reg.oneTimeSecretCode,
  });
  assert.equal(auth.client.id, reg.client.id);
  assert.ok(engine.resolveClientSession(auth.sessionToken)?.id === reg.client.id);
});

test('4 & 5. Enforces single active credential per client and revokes previous credential on reissue', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);
  const reg = await engine.registerClient({ displayName: 'فهد الشمري' });

  assert.equal(engine.getActiveCredentialsForClient(reg.client.id).length, 1);

  const oldAuth = await engine.authenticateClient({
    accessId: reg.accessId,
    secretCode: reg.oneTimeSecretCode,
  });
  assert.ok(engine.resolveClientSession(oldAuth.sessionToken));

  const reissued = await engine.reissueClientCredential({
    clientId: reg.client.id,
    adminId: admin.id,
  });

  // Still only 1 active credential
  const activeCreds = engine.getActiveCredentialsForClient(reg.client.id);
  assert.equal(activeCreds.length, 1);
  assert.equal(activeCreds[0].accessId, reissued.accessId);

  // Old session is revoked and old credential fails login
  assert.equal(engine.resolveClientSession(oldAuth.sessionToken), null);
  await assert.rejects(
    () => engine.authenticateClient({ accessId: reg.accessId, secretCode: reg.oneTimeSecretCode }),
    (err: unknown) => err instanceof DomainError && err.code === 'CREDENTIAL_REVOKED'
  );

  // New credential works
  const newAuth = await engine.authenticateClient({
    accessId: reissued.accessId,
    secretCode: reissued.oneTimeSecretCode,
  });
  assert.equal(newAuth.client.id, reg.client.id);
});

test('6. Strictly enforces single admin account constraint', async () => {
  const engine = new SanadEngine();
  await setupWithAdmin(engine);

  await assert.rejects(
    () =>
      engine.createSingleAdminAccount({
        displayName: 'Second Admin',
        email: 'second@sanad.example',
        password: 'AnotherStrongPassword123',
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'SINGLE_ADMIN_CONSTRAINT'
  );
});

test('7 & 8. Appends status history on every status change and forbids updating/deleting history', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);
  const reg = await engine.registerClient({ displayName: 'نورة الحربي' });
  const services = engine.listServices();
  const statuses = engine.listStatuses();

  const { request } = engine.createServiceRequest({
    clientId: reg.client.id,
    serviceId: services[0].id,
    title: 'تصميم قطعة ميكانيكية',
    description: 'نموذج ثلاثي الأبعاد مع المخططات التنفيذية.',
  });

  assert.equal(engine.getRequestStatusHistory(request.id).length, 1);

  const inProgress = statuses.find((s) => s.code === 'in_progress')!;
  engine.changeRequestStatus({
    requestId: request.id,
    toStatusId: inProgress.id,
    adminId: admin.id,
    note: 'تم البدء بالتنفيذ بعد الاتفاق',
  });

  const history = engine.getRequestStatusHistory(request.id);
  assert.equal(history.length, 2);
  assert.equal(history[1].toStatusId, inProgress.id);
  assert.equal(history[1].changedByAdminId, admin.id);

  assert.throws(
    () => engine.updateStatusHistory(),
    (err: unknown) => err instanceof DomainError && err.code === 'IMMUTABLE_HISTORY_ERROR'
  );
  assert.throws(
    () => engine.deleteStatusHistory(),
    (err: unknown) => err instanceof DomainError && err.code === 'IMMUTABLE_HISTORY_ERROR'
  );
});

test('9 & 13. Prevents linking or accessing requests/conversations across different clients', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);
  const c1 = await engine.registerClient({ displayName: 'عميل أول' });
  const c2 = await engine.registerClient({ displayName: 'عميل ثانٍ' });

  const { request: c1Req, conversation: c1Conv } = engine.createServiceRequest({
    clientId: c1.client.id,
    title: 'طلب خاص بالعميل الأول',
    description: 'تفاصيل المشروع الهندسي الأول.',
  });

  const { conversation: c2GenConv } = engine.startGeneralConversation({
    clientId: c2.client.id,
    subject: 'استفسار العميل الثاني',
    initialMessage: 'مرحبا',
  });

  // Client 2 cannot read Client 1's request or conversation
  assert.throws(
    () => engine.getRequestForClient(c1Req.id, c2.client.id),
    (err: unknown) => err instanceof DomainError && err.code === 'FORBIDDEN_CROSS_CLIENT_ACCESS'
  );
  assert.throws(
    () => engine.getConversationForActor(c1Conv.id, { role: 'client', id: c2.client.id }),
    (err: unknown) => err instanceof DomainError && err.code === 'FORBIDDEN_CROSS_CLIENT_ACCESS'
  );

  // Even Admin cannot link Client 2's conversation to Client 1's request
  assert.throws(
    () =>
      engine.linkConversationToRequest({
        conversationId: c2GenConv.id,
        requestId: c1Req.id,
        adminId: admin.id,
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'CROSS_CLIENT_RELATION_ERROR'
  );
});

test('10, 11 & 12. Enforces file ownership, uploader XOR invariant, authorized temp downloads, and quota protection', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);
  const c1 = await engine.registerClient({ displayName: 'عمر الزهراني' });
  const c2 = await engine.registerClient({ displayName: 'طارق المالكي' });

  const { request: req1, conversation: conv1 } = engine.createServiceRequest({
    clientId: c1.client.id,
    title: 'تحليل أحمال مبنى',
    description: 'مرفق ملف المواصفات الإنشائية.',
  });

  // Uploader XOR: neither specified
  assert.throws(
    () =>
      engine.uploadFile({
        clientId: c1.client.id,
        requestId: req1.id,
        originalName: 'spec.pdf',
        mimeType: 'application/pdf',
        contentBuffer: Buffer.from('%PDF-1.4 test'),
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'INVALID_UPLOADER_INVARIANT'
  );

  // Uploader XOR: both specified
  assert.throws(
    () =>
      engine.uploadFile({
        clientId: c1.client.id,
        requestId: req1.id,
        originalName: 'spec.pdf',
        mimeType: 'application/pdf',
        contentBuffer: Buffer.from('%PDF-1.4 test'),
        uploadedByClientId: c1.client.id,
        uploadedByAdminId: admin.id,
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'INVALID_UPLOADER_INVARIANT'
  );

  // Cross-client attachment blocked
  assert.throws(
    () =>
      engine.uploadFile({
        clientId: c2.client.id,
        requestId: req1.id,
        originalName: 'spec.pdf',
        mimeType: 'application/pdf',
        contentBuffer: Buffer.from('%PDF-1.4 test'),
        uploadedByClientId: c2.client.id,
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'CROSS_CLIENT_RELATION_ERROR'
  );

  // Valid upload by client 1
  const uploaded = engine.uploadFile({
    clientId: c1.client.id,
    requestId: req1.id,
    conversationId: conv1.id,
    originalName: 'structural-brief.pdf',
    mimeType: 'application/pdf',
    contentBuffer: Buffer.from('%PDF-1.4 valid content'),
    uploadedByClientId: c1.client.id,
  });

  // Client 2 cannot request a download token or download Client 1's file
  assert.throws(
    () =>
      engine.issueTemporaryFileDownloadToken({
        fileId: uploaded.id,
        actorType: 'client',
        actorId: c2.client.id,
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'FORBIDDEN_CROSS_CLIENT_ACCESS'
  );

  const tokenResult = engine.issueTemporaryFileDownloadToken({
    fileId: uploaded.id,
    actorType: 'client',
    actorId: c1.client.id,
  });

  // Client 2 using Client 1's token is rejected
  assert.throws(
    () =>
      engine.authorizeAndReadFileByToken({
        fileId: uploaded.id,
        token: tokenResult.token,
        actorType: 'client',
        actorId: c2.client.id,
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'INVALID_OR_EXPIRED_DOWNLOAD_TOKEN'
  );

  // Client 1 succeeds
  const downloaded = engine.authorizeAndReadFileByToken({
    fileId: uploaded.id,
    token: tokenResult.token,
    actorType: 'client',
    actorId: c1.client.id,
  });
  assert.equal(downloaded.file.originalName, 'structural-brief.pdf');

  // Files remain intact when request completes
  const completedStatus = engine.listStatuses().find((s) => s.isFinal && s.code === 'completed')!;
  engine.changeRequestStatus({ requestId: req1.id, toStatusId: completedStatus.id, adminId: admin.id });
  assert.equal(engine.listFilesForClient(c1.client.id).length, 1);
});

test('14. Atomically converts general conversation to request and rolls back on failure', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);
  const c1 = await engine.registerClient({ displayName: 'ليلى الغامدي' });
  const services = engine.listServices();

  const { conversation } = engine.startGeneralConversation({
    clientId: c1.client.id,
    subject: 'استفسار عن مشروع التخرج',
    initialMessage: 'نحتاج مراجعة خطة البحث والنمذجة.',
  });

  const beforeReqCount = engine.listRequestsForClient(c1.client.id).length;

  // Simulate mid-transaction fault at step 3 (after request and history were staged)
  assert.throws(() =>
    engine.convertGeneralConversationToRequest(
      {
        conversationId: conversation.id,
        adminId: admin.id,
        serviceId: services[0].id,
        title: 'مشروع تخرج هندسة مدنية',
        description: 'خطة بحث ونمذجة إنشائية.',
      },
      3
    )
  );

  // Verify complete rollback: no orphan request and conversation remains 'general'
  assert.equal(engine.listRequestsForClient(c1.client.id).length, beforeReqCount);
  const convAfterRollback = engine.getConversationForActor(conversation.id, { role: 'client', id: c1.client.id });
  assert.equal(convAfterRollback.conversation.type, 'general');
  assert.equal(convAfterRollback.conversation.requestId, null);

  // Now run cleanly without fault
  const converted = engine.convertGeneralConversationToRequest({
    conversationId: conversation.id,
    adminId: admin.id,
    serviceId: services[0].id,
    title: 'مشروع تخرج هندسة مدنية',
    description: 'خطة بحث ونمذجة إنشائية.',
  });

  assert.equal(converted.conversation.type, 'request');
  assert.equal(converted.conversation.requestId, converted.request.id);
  assert.equal(engine.getRequestStatusHistory(converted.request.id).length, 1);
  assert.equal(engine.getConversationMessages(conversation.id).length, 1);
});

test('15. Admin MFA TOTP verification and zero-secret audit logs', async () => {
  const engine = new SanadEngine();
  const { totpSecret } = await engine.createSingleAdminAccount({
    displayName: 'مدير سند',
    email: 'owner@sanad.example',
    password: 'MasterAdminPassword!2026',
    enableMfa: true,
  });
  assert.ok(totpSecret);

  // Login without TOTP fails
  await assert.rejects(
    () =>
      engine.authenticateAdmin({
        email: 'owner@sanad.example',
        password: 'MasterAdminPassword!2026',
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'MFA_REQUIRED_OR_INVALID'
  );

  // Login with valid TOTP succeeds
  const validCode = generateTotpCode(totpSecret);
  const session = await engine.authenticateAdmin({
    email: 'owner@sanad.example',
    password: 'MasterAdminPassword!2026',
    totpCode: validCode,
  });
  assert.ok(session.session.mfaVerified);

  // Ensure audit logs never contain secrets/hashes/passwords
  const serializedLogs = JSON.stringify(engine.getAuditLogs());
  assert.equal(serializedLogs.includes('MasterAdminPassword'), false);
  assert.equal(serializedLogs.includes(totpSecret), false);
});

test('16. CMS texts preserve strict independence between Arabic and English translations', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);

  const before = engine.listCmsTexts().find((t) => t.key === 'hero.headline')!;
  const originalEn = before.en;

  engine.upsertCmsText({
    key: 'hero.headline',
    locale: 'ar',
    value: 'عنوان عربي محدث من لوحة التحكم',
    adminId: admin.id,
  });

  const afterArEdit = engine.listCmsTexts().find((t) => t.key === 'hero.headline')!;
  assert.equal(afterArEdit.ar, 'عنوان عربي محدث من لوحة التحكم');
  assert.equal(afterArEdit.en, originalEn);

  engine.upsertCmsText({
    key: 'hero.headline',
    locale: 'en',
    value: 'Updated English Headline Only',
    adminId: admin.id,
  });

  const afterEnEdit = engine.listCmsTexts().find((t) => t.key === 'hero.headline')!;
  assert.equal(afterEnEdit.ar, 'عنوان عربي محدث من لوحة التحكم');
  assert.equal(afterEnEdit.en, 'Updated English Headline Only');
});

test('17. Protects core pages/blocks and non-empty sections from accidental deletion', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);

  const homePage = engine.listCmsPages(true).find((p) => p.slug === 'home')!;
  assert.throws(
    () => engine.deleteCmsPage({ id: homePage.id, adminId: admin.id }),
    (err: unknown) => err instanceof DomainError && err.code === 'CORE_PAGE_PROTECTED'
  );

  const heroSection = engine.listCmsPageSections(homePage.id, true).find((s) => s.sectionKey === 'home_hero')!;
  assert.throws(
    () => engine.deleteCmsPageSection({ id: heroSection.id, adminId: admin.id }),
    (err: unknown) => err instanceof DomainError && err.code === 'CORE_SECTION_PROTECTED'
  );

  // Can add, reorder, and delete custom page & section safely
  const customPage = engine.upsertCmsPage({
    slug: 'engineering-standards',
    isVisible: true,
    sortOrder: 10,
    translations: {
      ar: { title: 'معايير الجودة', subtitle: 'مواصفات التنفيذ', seoDescription: 'معايير' },
      en: { title: 'Quality Standards', subtitle: 'Execution Specs', seoDescription: 'Standards' },
    },
    adminId: admin.id,
  });
  const s1 = engine.upsertCmsPageSection({
    pageId: customPage.id,
    sectionKey: 'block_one',
    sectionType: 'rich_text',
    isVisible: true,
    sortOrder: 1,
    translations: {
      ar: { title: 'أولا', subtitle: '', body: 'محتوى 1', ctaLabel: '' },
      en: { title: 'First', subtitle: '', body: 'Body 1', ctaLabel: '' },
    },
    adminId: admin.id,
  });
  const s2 = engine.upsertCmsPageSection({
    pageId: customPage.id,
    sectionKey: 'block_two',
    sectionType: 'rich_text',
    isVisible: true,
    sortOrder: 2,
    translations: {
      ar: { title: 'ثانيا', subtitle: '', body: 'محتوى 2', ctaLabel: '' },
      en: { title: 'Second', subtitle: '', body: 'Body 2', ctaLabel: '' },
    },
    adminId: admin.id,
  });

  const reordered = engine.reorderCmsPageSections({
    pageId: customPage.id,
    orderedSectionIds: [s2.id, s1.id],
    adminId: admin.id,
  });
  assert.equal(reordered[0].id, s2.id);
  assert.equal(reordered[1].id, s1.id);

  engine.deleteCmsPage({ id: customPage.id, adminId: admin.id });
  assert.equal(engine.listCmsPages(true).some((p) => p.id === customPage.id), false);

  // Section with services cannot be deleted until services are moved
  const sections = engine.listSections(true);
  const sectionWithService = sections.find((sec) =>
    engine.listServices(true).some((svc) => svc.sectionId === sec.id)
  )!;
  assert.throws(
    () => engine.deleteSection({ id: sectionWithService.id, adminId: admin.id }),
    (err: unknown) => err instanceof DomainError && (err.code === 'SECTION_NOT_EMPTY' || err.code === 'SECTION_HAS_SUBSECTIONS')
  );
});

test('18. CMS media upload/replace, service types, moving services, and brand identity validation/reset', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);

  // Reject unsafe SVG/MIME in media library
  assert.throws(
    () =>
      engine.uploadMediaAsset({
        category: 'logo',
        title: 'XSS test',
        originalName: 'bad.svg',
        mimeType: 'image/svg+xml',
        contentBuffer: Buffer.from('<svg/>'),
        altTextAr: 'شعار',
        altTextEn: 'Logo',
        adminId: admin.id,
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'UNSUPPORTED_IMAGE_FORMAT'
  );

  const logoAsset = engine.uploadMediaAsset({
    category: 'logo',
    title: 'الشعار المعتمد',
    originalName: 'sanad-logo.png',
    mimeType: 'image/png',
    contentBuffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    altTextAr: 'شعار منصة سند',
    altTextEn: 'SANAD Logo',
    adminId: admin.id,
  });
  assert.ok(engine.readMediaBlob(logoAsset.id));

  // Create new service type & move a service between sections
  const newType = engine.upsertServiceType({
    slug: 'bim-coordination',
    iconName: 'Building2',
    sortOrder: 5,
    visibility: 'visible',
    translations: {
      ar: { name: 'تنسيق BIM المعماري', description: 'نماذج المباني المتكاملة' },
      en: { name: 'BIM Coordination', description: 'Integrated building information models' },
    },
    adminId: admin.id,
  });

  const sections = engine.listSections(true);
  const svc = engine.listServices(true)[0];
  const targetSection = sections.find((s) => s.id !== svc.sectionId)!;

  engine.moveServiceToSection({
    serviceId: svc.id,
    targetSectionId: targetSection.id,
    adminId: admin.id,
  });
  const movedSvc = engine.listServices(true).find((s) => s.id === svc.id)!;
  assert.equal(movedSvc.sectionId, targetSection.id);

  engine.upsertService({
    id: svc.id,
    sectionId: movedSvc.sectionId,
    serviceTypeId: newType.id,
    slug: movedSvc.slug,
    sortOrder: movedSvc.sortOrder,
    visibility: movedSvc.visibility,
    translations: movedSvc.translations,
    adminId: admin.id,
  });
  assert.equal(engine.listServices(true).find((s) => s.id === svc.id)?.serviceTypeId, newType.id);

  // Brand identity validation & reset
  assert.throws(
    () =>
      engine.updateBrandIdentity({
        updates: { accentColor: 'not-a-hex' },
        adminId: admin.id,
      }),
    (err: unknown) => err instanceof DomainError && err.code === 'INVALID_BRAND_COLOR'
  );

  const updatedBrand = engine.updateBrandIdentity({
    updates: {
      logoMediaId: logoAsset.id,
      accentColor: '#D9531E',
      arabicFont: 'Cairo',
      baseFontSizePx: 17,
    },
    adminId: admin.id,
  });
  assert.equal(updatedBrand.logoUrl, logoAsset.url);
  assert.equal(updatedBrand.accentColor, '#D9531E');
  assert.equal(updatedBrand.arabicFont, 'Cairo');

  const resetBrand = engine.resetBrandIdentityToOfficial({ adminId: admin.id });
  assert.equal(resetBrand.canvasColor, '#F2EFE9');
  assert.equal(resetBrand.navyColor, '#14213D');
  assert.equal(resetBrand.accentColor, '#FF6B1A');
  assert.equal(resetBrand.arabicFont, 'IBM Plex Sans Arabic');
});

test('19. Bidirectional page-text sync, custom FAQ creation, parent/sub-section hierarchy, and service visibility lifecycle', async () => {
  const engine = new SanadEngine();
  const { admin } = await setupWithAdmin(engine);

  // 1. Bidirectional sync between services page and services.catalogTitle/Subtitle
  const servicesPage = engine.listCmsPages(true).find((p) => p.slug === 'services')!;
  engine.upsertCmsPage({
    id: servicesPage.id,
    slug: servicesPage.slug,
    isVisible: true,
    sortOrder: servicesPage.sortOrder,
    translations: {
      ar: { title: 'خدمات سند المحدثة', subtitle: 'وصف كتالوج محدث', seoDescription: 'SEO AR' },
      en: { title: 'Updated SANAD Services', subtitle: 'Updated catalog subtitle', seoDescription: 'SEO EN' },
    },
    adminId: admin.id,
  });
  const catalogTitleEntry = engine.listCmsTexts().find((t) => t.key === 'services.catalogTitle')!;
  assert.equal(catalogTitleEntry.ar, 'خدمات سند المحدثة');
  assert.equal(catalogTitleEntry.en, 'Updated SANAD Services');

  // Reverse sync from cmsTexts back to CmsPage while keeping other locale untouched
  engine.upsertCmsText({
    key: 'services.catalogTitle',
    locale: 'ar',
    value: 'كتالوج الخدمات الهندسية',
    adminId: admin.id,
  });
  const syncedPage = engine.listCmsPages(true).find((p) => p.slug === 'services')!;
  assert.equal(syncedPage.translations.ar.title, 'كتالوج الخدمات الهندسية');
  assert.equal(syncedPage.translations.en.title, 'Updated SANAD Services');

  // 2. Create custom FAQ key faq.q4 / faq.a4
  const q4 = engine.upsertCmsText({
    key: 'faq.q4',
    group: 'faq',
    description: 'السؤال الرابع',
    ar: 'هل يمكن متابعة الطلب في كل مرحلة؟',
    en: 'Can I track every stage of my request?',
    adminId: admin.id,
  });
  assert.equal(q4.key, 'faq.q4');
  assert.equal(q4.ar, 'هل يمكن متابعة الطلب في كل مرحلة؟');

  // 3. Create parent & sub-section, reorder, and create/edit/hide/show service
  const parentSec = engine.upsertSection({
    slug: 'research-parent',
    sortOrder: 90,
    visibility: 'visible',
    translations: {
      ar: { name: 'القسم البحثي الرئيسي', description: 'وصف رئيسي' },
      en: { name: 'Research Parent', description: 'Parent desc' },
    },
    adminId: admin.id,
  });
  const childSec = engine.upsertSection({
    parentSectionId: parentSec.id,
    slug: 'research-child',
    sortOrder: 91,
    visibility: 'visible',
    translations: {
      ar: { name: 'القسم الفرعي للنمذجة', description: 'وصف فرعي' },
      en: { name: 'Modeling Sub-section', description: 'Child desc' },
    },
    adminId: admin.id,
  });
  assert.equal(childSec.parentSectionId, parentSec.id);

  const svcTranslations = {
    ar: { title: 'محاكاة الموائع', summary: 'ملخص', content: 'تفاصيل', requirements: 'ملف CAD', deliverables: 'تقرير' },
    en: { title: 'CFD Simulation', summary: 'Summary', content: 'Details', requirements: 'CAD file', deliverables: 'Report' },
  };
  const createdSvc = engine.upsertService({
    sectionId: childSec.id,
    slug: 'cfd-simulation-test',
    sortOrder: 1,
    visibility: 'visible',
    translations: svcTranslations,
    adminId: admin.id,
  });
  assert.equal(engine.listServices(false).some((s) => s.id === createdSvc.id), true);

  engine.upsertService({
    id: createdSvc.id,
    sectionId: childSec.id,
    slug: createdSvc.slug,
    sortOrder: createdSvc.sortOrder,
    visibility: 'hidden',
    translations: svcTranslations,
    adminId: admin.id,
  });
  assert.equal(engine.listServices(false).some((s) => s.id === createdSvc.id), false);
  assert.equal(engine.listServices(true).some((s) => s.id === createdSvc.id), true);

  engine.upsertService({
    id: createdSvc.id,
    sectionId: childSec.id,
    slug: createdSvc.slug,
    sortOrder: createdSvc.sortOrder,
    visibility: 'visible',
    translations: svcTranslations,
    adminId: admin.id,
  });
  assert.equal(engine.listServices(false).some((s) => s.id === createdSvc.id), true);
});


