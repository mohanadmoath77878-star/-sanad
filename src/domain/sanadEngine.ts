import crypto from 'node:crypto';
import {
  computeSha256Hex,
  createSignedDownloadToken,
  generateAccessId,
  generateClientSecretCode,
  generateSessionToken,
  generateTotpSecret,
  generateUuid,
  hashSecretArgon2id,
  hashSessionToken,
  RateLimiter,
  sanitizeAuditMetadata,
  verifySecretArgon2id,
  verifySignedDownloadToken,
  verifyTotpCode,
} from './security';
import type {
  AdminAccount,
  AdminSession,
  AuditActorType,
  AuditLog,
  BrandIdentity,
  Client,
  ClientAccessCredential,
  ClientNotification,
  ClientSession,
  ClientStatus,
  CmsPage,
  CmsPageSection,
  CmsPageSectionType,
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
  RequestStatusTranslation,
  SenderRole,
  Service,
  ServiceRequest,
  ServiceSection,
  ServiceSectionTranslation,
  ServiceTranslation,
  ServiceType,
  ServiceTypeTranslation,
  StoredFile,
  VisibilityStatus,
} from './types';

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export interface SanadEngineOptions {
  signingSecret?: string;
}

export class SanadEngine {
  private admin: AdminAccount | null = null;
  private adminSessions = new Map<string, AdminSession>();
  private clients = new Map<string, Client>();
  private credentials = new Map<string, ClientAccessCredential>();
  private clientSessions = new Map<string, ClientSession>();

  private mediaAssets = new Map<string, MediaAsset>();
  private mediaBlobs = new Map<string, Buffer>();

  private serviceTypes = new Map<string, ServiceType>();
  private serviceTypeTranslations = new Map<string, ServiceTypeTranslation>();
  private sections = new Map<string, ServiceSection>();
  private sectionTranslations = new Map<string, ServiceSectionTranslation>();
  private services = new Map<string, Service>();
  private serviceTranslations = new Map<string, ServiceTranslation>();

  private statuses = new Map<string, RequestStatus>();
  private statusTranslations = new Map<string, RequestStatusTranslation>();

  private requests = new Map<string, ServiceRequest>();
  private statusHistory: RequestStatusHistory[] = [];
  private conversations = new Map<string, Conversation>();
  private messages: Message[] = [];
  private files = new Map<string, StoredFile>();
  private fileBlobs = new Map<string, Buffer>();

  private cmsPages = new Map<string, CmsPage>();
  private cmsPageSections = new Map<string, CmsPageSection>();
  private cmsTexts = new Map<string, CmsTextEntry>();
  private brandIdentity!: BrandIdentity;
  private contentEntries = new Map<string, ContentEntry>();
  private auditLogs: AuditLog[] = [];
  private settings: PlatformSettings;

  private readonly signingSecret: string;
  private readonly rateLimiter = new RateLimiter();
  private requestSequence = 1000;

  constructor(options: SanadEngineOptions = {}) {
    this.signingSecret = options.signingSecret || crypto.randomBytes(32).toString('hex');
    const now = new Date().toISOString();

    this.settings = {
      platformNameAr: 'سَنَد',
      platformNameEn: 'SANAD',
      taglineAr: 'نحوّل احتياجك إلى إنجاز',
      taglineEn: 'Turning Your Needs Into Achievement',
      supportNoteAr: 'يتم الاتفاق على نطاق التنفيذ والتسعير والمدة عبر المحادثة المباشرة مع الإدارة.',
      supportNoteEn: 'Scope, pricing, and timeline are agreed directly with administration via conversation.',
      credentialExpiryDays: null,
      maxFileSizeMb: 15,
      maxTotalStorageMb: 250,
      allowArchives: true,
      allowedExtensions: ['pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg', 'jpeg', 'webp', 'zip', 'rar'],
      updatedAt: now,
    };

    this.brandIdentity = this.createOfficialBrandIdentity(now);
    this.seedPlatformCatalog();
  }

  private createOfficialBrandIdentity(now: string, heroMediaId: string | null = null): BrandIdentity {
    return {
      logoMediaId: null,
      logoUrl: null,
      heroBackgroundMediaId: heroMediaId,
      heroBackgroundUrl: '/src/assets/images/hero_sanad_workspace_1796560543690.jpg',
      faviconUrl: null,
      canvasColor: '#F2EFE9',
      surfaceColor: '#FAF8F5',
      navyColor: '#14213D',
      accentColor: '#FF6B1A',
      arabicFont: 'IBM Plex Sans Arabic',
      latinFont: 'Inter',
      baseFontSizePx: 16,
      defaultIconStyle: 'lucide-outline',
      introTextAr: 'منصة وساطة متخصصة لخدمات الطلاب والمهندسين في المملكة العربية السعودية.',
      introTextEn: 'Specialized engineering and academic services platform for students and engineers in Saudi Arabia.',
      updatedAt: now,
    };
  }

  /**
   * Seeds ONLY structural service catalog, dynamic request statuses, and bilingual CMS copy.
   * Deliberately seeds ZERO fake clients, ZERO fake orders, and ZERO fake reviews.
   */
  private seedPlatformCatalog(): void {
    const now = new Date().toISOString();

    // Seed Media Assets
    const heroMediaId = generateUuid();
    const engMediaId = generateUuid();
    const acadMediaId = generateUuid();

    this.mediaAssets.set(heroMediaId, {
      id: heroMediaId,
      category: 'hero',
      title: 'صورة الغلاف الرئيسي لمنصة سند',
      originalName: 'hero_sanad_workspace_1796560543690.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 184320,
      objectStorageKey: 'public/media/hero/hero_sanad_workspace.jpg',
      sha256Checksum: computeSha256Hex(Buffer.from('seed-hero-sanad')),
      url: '/src/assets/images/hero_sanad_workspace_1796560543690.jpg',
      altText: {
        ar: 'بيئة عمل منصة سند الهندسية والأكاديمية',
        en: 'SANAD engineering and academic studio workspace',
      },
      isSystemProtected: true,
      uploadedByAdminId: null,
      createdAt: now,
      updatedAt: now,
    });

    this.mediaAssets.set(engMediaId, {
      id: engMediaId,
      category: 'service',
      title: 'استوديو التصميم والنمذجة الهندسية',
      originalName: 'service_engineering_studio_1796560543803.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 162100,
      objectStorageKey: 'public/media/service/service_engineering_studio.jpg',
      sha256Checksum: computeSha256Hex(Buffer.from('seed-eng-studio')),
      url: '/src/assets/images/service_engineering_studio_1796560543803.jpg',
      altText: {
        ar: 'الرسومات الهندسية والنمذجة ثلاثية الأبعاد',
        en: 'Technical engineering CAD drafting and 3D modeling',
      },
      isSystemProtected: true,
      uploadedByAdminId: null,
      createdAt: now,
      updatedAt: now,
    });

    this.mediaAssets.set(acadMediaId, {
      id: acadMediaId,
      category: 'service',
      title: 'مشاريع التخرج والتقارير العلمية',
      originalName: 'service_academic_monograph_1796560544418.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 158400,
      objectStorageKey: 'public/media/service/service_academic_monograph.jpg',
      sha256Checksum: computeSha256Hex(Buffer.from('seed-academic-monograph')),
      url: '/src/assets/images/service_academic_monograph_1796560544418.jpg',
      altText: {
        ar: 'توثيق ومراجعة مشاريع التخرج والأبحاث',
        en: 'Academic graduation projects and technical reports',
      },
      isSystemProtected: true,
      uploadedByAdminId: null,
      createdAt: now,
      updatedAt: now,
    });

    this.brandIdentity.heroBackgroundMediaId = heroMediaId;

    // Seed Service Types
    const typeCadId = generateUuid();
    const typeSimId = generateUuid();
    const typeAcadId = generateUuid();
    const typeDataId = generateUuid();

    const seedTypes: Array<{
      id: string;
      slug: string;
      iconName: string;
      mediaAssetId: string | null;
      imageUrl: string | null;
      sortOrder: number;
      arName: string;
      arDesc: string;
      enName: string;
      enDesc: string;
    }> = [
      {
        id: typeCadId,
        slug: 'cad-modeling',
        iconName: 'Compass',
        mediaAssetId: engMediaId,
        imageUrl: '/src/assets/images/service_engineering_studio_1796560543803.jpg',
        sortOrder: 1,
        arName: 'النمذجة والمخططات (CAD / BIM)',
        arDesc: 'مخططات تنفيذية ونماذج هندسية ثنائية وثلاثية الأبعاد.',
        enName: 'CAD & BIM Modeling',
        enDesc: 'Technical 2D shop drawings and 3D parametric models.',
      },
      {
        id: typeSimId,
        slug: 'simulation-analysis',
        iconName: 'Cpu',
        mediaAssetId: acadMediaId,
        imageUrl: '/src/assets/images/service_academic_monograph_1796560544418.jpg',
        sortOrder: 2,
        arName: 'التحليل والمحاكاة الهندسية',
        arDesc: 'تحليل العناصر المحدودة والإجهادات والمحاكاة العددية.',
        enName: 'Simulation & Analysis',
        enDesc: 'Finite-element, structural, and numerical engineering simulation.',
      },
      {
        id: typeAcadId,
        slug: 'academic-projects',
        iconName: 'GraduationCap',
        mediaAssetId: acadMediaId,
        imageUrl: '/src/assets/images/service_academic_monograph_1796560544418.jpg',
        sortOrder: 3,
        arName: 'مشاريع التخرج والتقارير',
        arDesc: 'مساندة أكاديمية وتنظيم منهجي لمشاريع التخرج والأبحاث.',
        enName: 'Graduation & Reports',
        enDesc: 'Structured support for graduation projects and research formatting.',
      },
      {
        id: typeDataId,
        slug: 'computational-data',
        iconName: 'BarChart3',
        mediaAssetId: null,
        imageUrl: null,
        sortOrder: 4,
        arName: 'تحليل البيانات والنماذج الحسابية',
        arDesc: 'معالجة البيانات الهندسية وبناء الجداول والأدوات الحسابية.',
        enName: 'Data & Computational Models',
        enDesc: 'Engineering datasets, MATLAB scripts, and calculation workbooks.',
      },
    ];

    for (const st of seedTypes) {
      this.serviceTypes.set(st.id, {
        id: st.id,
        slug: st.slug,
        iconName: st.iconName,
        mediaAssetId: st.mediaAssetId,
        imageUrl: st.imageUrl,
        sortOrder: st.sortOrder,
        visibility: 'visible',
        createdAt: now,
        updatedAt: now,
      });
      this.setServiceTypeTranslation(st.id, 'ar', st.arName, st.arDesc);
      this.setServiceTypeTranslation(st.id, 'en', st.enName, st.enDesc);
    }

    // Seed Service Sections
    const secEngId = generateUuid();
    const secEngSubCadId = generateUuid();
    const secAcademicId = generateUuid();

    this.sections.set(secEngId, {
      id: secEngId,
      parentSectionId: null,
      slug: 'engineering-solutions',
      iconName: 'Compass',
      mediaAssetId: engMediaId,
      imageUrl: '/src/assets/images/service_engineering_studio_1796560543803.jpg',
      sortOrder: 1,
      visibility: 'visible',
      createdAt: now,
      updatedAt: now,
    });
    this.setSectionTranslation(secEngId, 'ar', 'الخدمات الهندسية', 'تصميم، تحليل، ونمذجة هندسية دقيقة وفق المعايير المعتمدة.');
    this.setSectionTranslation(secEngId, 'en', 'Engineering Services', 'Precision engineering design, analysis, and modeling tailored to project specs.');

    this.sections.set(secEngSubCadId, {
      id: secEngSubCadId,
      parentSectionId: secEngId,
      slug: 'cad-bim-modeling',
      iconName: 'Layers',
      mediaAssetId: engMediaId,
      imageUrl: '/src/assets/images/service_engineering_studio_1796560543803.jpg',
      sortOrder: 2,
      visibility: 'visible',
      createdAt: now,
      updatedAt: now,
    });
    this.setSectionTranslation(secEngSubCadId, 'ar', 'الرسومات الهندسية و BIM', 'إعداد المخططات التنفيذية والنمذجة ثلاثية الأبعاد.');
    this.setSectionTranslation(secEngSubCadId, 'en', 'CAD & BIM Modeling', 'Shop drawings, 3D parametric CAD, and BIM coordination.');

    this.sections.set(secAcademicId, {
      id: secAcademicId,
      parentSectionId: null,
      slug: 'academic-student-services',
      iconName: 'GraduationCap',
      mediaAssetId: acadMediaId,
      imageUrl: '/src/assets/images/service_academic_monograph_1796560544418.jpg',
      sortOrder: 3,
      visibility: 'visible',
      createdAt: now,
      updatedAt: now,
    });
    this.setSectionTranslation(secAcademicId, 'ar', 'خدمات الطلاب والأبحاث', 'مساندة علمية وتقنية لمشاريع التخرج والرسائل والتوثيق.');
    this.setSectionTranslation(secAcademicId, 'en', 'Student & Research Support', 'Structured academic and technical assistance for graduation projects and documentation.');

    // Seed Services
    const svcCadId = generateUuid();
    this.services.set(svcCadId, {
      id: svcCadId,
      sectionId: secEngSubCadId,
      serviceTypeId: typeCadId,
      slug: 'technical-cad-drawings',
      iconName: 'Compass',
      mediaAssetId: engMediaId,
      sortOrder: 1,
      visibility: 'visible',
      imageUrl: '/src/assets/images/service_engineering_studio_1796560543803.jpg',
      createdAt: now,
      updatedAt: now,
    });
    this.setServiceTranslation(svcCadId, 'ar', {
      title: 'إعداد المخططات الهندسية والنمذجة (CAD / SolidWorks)',
      summary: 'تحويل الأفكار والمسودات الأولية إلى رسومات هندسية ونماذج ثلاثية الأبعاد جاهزة للمراجعة والتنفيذ.',
      content:
        'نقدّم إعداد المخططات المعمارية والميكانيكية والكهربائية ونماذج SolidWorks وAutoCAD بدقة عالية ومراجعة فنية متدرجة عبر المحادثة المباشرة حتى الاعتماد النهائي.',
      requirements: 'ملف المواصفات الأولية أو رسم تخطيطي (PDF أو صورة) مع تحديد الوحدات والمعايير المطلوبة.',
      deliverables: 'ملفات المصدر القابلة للتعديل، ملفات PDF عالية الدقة، وجدول الكميات أو التوصيف الفني عند الطلب.',
    });
    this.setServiceTranslation(svcCadId, 'en', {
      title: 'Technical CAD & 3D Modeling (AutoCAD / SolidWorks)',
      summary: 'Transforming rough concepts and sketches into structured 2D shop drawings and 3D CAD assemblies.',
      content:
        'Full engineering drafting and 3D CAD modeling with iterative technical review through direct conversation until final sign-off.',
      requirements: 'Initial sketch or technical brief (PDF/Image), target standard, and unit system.',
      deliverables: 'Editable native CAD files, print-ready PDF sheets, and technical bill of materials.',
    });

    const svcStructId = generateUuid();
    this.services.set(svcStructId, {
      id: svcStructId,
      sectionId: secEngId,
      serviceTypeId: typeSimId,
      slug: 'structural-simulation-analysis',
      iconName: 'Cpu',
      mediaAssetId: acadMediaId,
      sortOrder: 2,
      visibility: 'visible',
      imageUrl: '/src/assets/images/service_academic_monograph_1796560544418.jpg',
      createdAt: now,
      updatedAt: now,
    });
    this.setServiceTranslation(svcStructId, 'ar', {
      title: 'التحليل الإنشائي والمحاكاة الهندسية (FEA / ANSYS / ETABS)',
      summary: 'دراسة الأحمال والإجهادات وإخراج تقارير محاكاة فنية واضحة وموثقة.',
      content:
        'تنفيذ نماذج التحليل العددي والإجهاد الحراري والميكانيكي والإنشائي مع شرح النتائج والافتراضات الهندسية بوضوح.',
      requirements: 'الأبعاد الهندسية، خصائص المواد، وشروط التحميل والتثبيت.',
      deliverables: 'تقرير التحليل الفني الكامل، لقطات النتائج، وملف النموذج.',
    });
    this.setServiceTranslation(svcStructId, 'en', {
      title: 'Structural & Engineering Simulation (FEA / ANSYS / ETABS)',
      summary: 'Load, stress, and finite-element analysis packaged into clear engineering verification reports.',
      content:
        'Numerical modeling and mechanical/structural simulation with documented boundary conditions and interpretation.',
      requirements: 'Geometry dimensions, material properties, load cases, and boundary constraints.',
      deliverables: 'Comprehensive simulation report, contour plots, and source model archive.',
    });

    const svcGradId = generateUuid();
    this.services.set(svcGradId, {
      id: svcGradId,
      sectionId: secAcademicId,
      serviceTypeId: typeAcadId,
      slug: 'graduation-project-support',
      iconName: 'GraduationCap',
      mediaAssetId: acadMediaId,
      sortOrder: 3,
      visibility: 'visible',
      imageUrl: '/src/assets/images/service_academic_monograph_1796560544418.jpg',
      createdAt: now,
      updatedAt: now,
    });
    this.setServiceTranslation(svcGradId, 'ar', {
      title: 'مساندة مشاريع التخرج والتقارير الفنية',
      summary: 'تنظيم الهيكلة العلمية، النمذجة، التدقيق اللغوي والفني، وإعداد العروض الهندسية.',
      content:
        'مرافقة الطالب خطوة بخطوة في تنظيم فصول المشروع، التحقق من الاتساق المنهجي، وتنسيق الجداول والمراجع والملحقات.',
      requirements: 'دليل المشروع الجامعي المعتمد، موضوع البحث، وأي مسودات أو بيانات أولية.',
      deliverables: 'وثيقة التقرير المنسقة (DOCX + PDF)، عرض التقديم (PPTX)، والملفات الملحقة.',
    });
    this.setServiceTranslation(svcGradId, 'en', {
      title: 'Graduation Project & Technical Report Structuring',
      summary: 'Methodological structuring, technical formatting, modeling support, and presentation decks.',
      content:
        'Step-by-step accompaniment for organizing engineering and technical chapters, figures, citations, and defense slides.',
      requirements: 'University template guidelines, topic scope, and existing drafts or datasets.',
      deliverables: 'Formatted report (DOCX + PDF), presentation deck (PPTX), and supporting files.',
    });

    const svcDataId = generateUuid();
    this.services.set(svcDataId, {
      id: svcDataId,
      sectionId: secAcademicId,
      serviceTypeId: typeDataId,
      slug: 'engineering-data-spreadsheets',
      iconName: 'BarChart3',
      mediaAssetId: null,
      sortOrder: 4,
      visibility: 'visible',
      imageUrl: null,
      createdAt: now,
      updatedAt: now,
    });
    this.setServiceTranslation(svcDataId, 'ar', {
      title: 'تحليل البيانات وبناء النماذج الحسابية (Excel / MATLAB)',
      summary: 'تصميم جداول حسابية متقدمة ومعالجة بيانات التجارب والقياسات المخبرية.',
      content:
        'بناء أدوات حسابية دقيقة ومعالجة البيانات الهندسية والإحصائية مع رسوم بيانية واضحة قابلة للتحديث.',
      requirements: 'ملف البيانات الخام والمعادلات أو المخرجات المطلوبة.',
      deliverables: 'ملفات XLSX أو أكواد التحليل موثقة بالشرح.',
    });
    this.setServiceTranslation(svcDataId, 'en', {
      title: 'Data Analysis & Computational Models (Excel / MATLAB)',
      summary: 'Structured engineering workbooks and experimental dataset processing with clear charts.',
      content:
        'Custom engineering spreadsheets and computational scripts with documented formulas and reproducible plots.',
      requirements: 'Raw dataset and target equations or analytical outputs.',
      deliverables: 'Documented XLSX workbooks or annotated analysis scripts.',
    });

    // Dynamic Request Statuses (no hardcoded enum!)
    const statusSpecs: Array<{
      code: string;
      colorHex: string;
      sortOrder: number;
      isFinal: boolean;
      isDefaultInitial: boolean;
      ar: string;
      en: string;
    }> = [
      { code: 'new', colorHex: '#14213D', sortOrder: 1, isFinal: false, isDefaultInitial: true, ar: 'طلب جديد', en: 'New Request' },
      { code: 'under_review', colorHex: '#0F766E', sortOrder: 2, isFinal: false, isDefaultInitial: false, ar: 'قيد المراجعة والاتفاق', en: 'Under Review' },
      { code: 'in_progress', colorHex: '#FF6B1A', sortOrder: 3, isFinal: false, isDefaultInitial: false, ar: 'قيد التنفيذ', en: 'In Progress' },
      { code: 'awaiting_client', colorHex: '#B45309', sortOrder: 4, isFinal: false, isDefaultInitial: false, ar: 'بانتظار رد العميل', en: 'Awaiting Client' },
      { code: 'completed', colorHex: '#15803D', sortOrder: 5, isFinal: true, isDefaultInitial: false, ar: 'مكتمل', en: 'Completed' },
      { code: 'cancelled', colorHex: '#991B1B', sortOrder: 6, isFinal: true, isDefaultInitial: false, ar: 'ملغي', en: 'Cancelled' },
    ];

    for (const spec of statusSpecs) {
      const id = generateUuid();
      this.statuses.set(id, {
        id,
        code: spec.code,
        colorHex: spec.colorHex,
        sortOrder: spec.sortOrder,
        isActive: true,
        isFinal: spec.isFinal,
        isDefaultInitial: spec.isDefaultInitial,
        createdAt: now,
        updatedAt: now,
      });
      this.setStatusTranslation(id, 'ar', spec.ar);
      this.setStatusTranslation(id, 'en', spec.en);
    }

    // Seed Dynamic CMS Pages & Page Sections
    const homePageId = generateUuid();
    const servicesPageId = generateUuid();
    const contactPageId = generateUuid();
    const aboutPageId = generateUuid();
    const faqPageId = generateUuid();
    const legalPageId = generateUuid();

    const seedPages: CmsPage[] = [
      {
        id: homePageId,
        slug: 'home',
        isCoreProtected: true,
        isVisible: true,
        sortOrder: 1,
        translations: {
          ar: {
            title: 'الصفحة الرئيسية',
            subtitle: 'الواجهة الترحيبية لمنصة سند',
            seoDescription: 'منصة سَنَد للخدمات الهندسية والأكاديمية — نحوّل احتياجك إلى إنجاز.',
          },
          en: {
            title: 'Home',
            subtitle: 'SANAD Platform Landing Overview',
            seoDescription: 'SANAD engineering and academic services platform — Turning Your Needs Into Achievement.',
          },
        },
        updatedAt: now,
      },
      {
        id: servicesPageId,
        slug: 'services',
        isCoreProtected: true,
        isVisible: true,
        sortOrder: 2,
        translations: {
          ar: {
            title: 'دليل الخدمات',
            subtitle: 'استعرض الأقسام والتصنيفات والخدمات الهندسية والأكاديمية.',
            seoDescription: 'دليل الخدمات الهندسية والأكاديمية على منصة سند.',
          },
          en: {
            title: 'Services Catalog',
            subtitle: 'Explore structured engineering and academic services.',
            seoDescription: 'Engineering and academic services catalog on SANAD.',
          },
        },
        updatedAt: now,
      },
      {
        id: contactPageId,
        slug: 'contact',
        isCoreProtected: true,
        isVisible: true,
        sortOrder: 3,
        translations: {
          ar: {
            title: 'تواصل واستفسار',
            subtitle: 'تواصل مباشر مع الإدارة بدون تسعير مسبق.',
            seoDescription: 'ابدأ استفسارًا عامًا مع إدارة منصة سند.',
          },
          en: {
            title: 'Contact & Inquiry',
            subtitle: 'Start a direct inquiry conversation with administration.',
            seoDescription: 'Contact SANAD administration directly.',
          },
        },
        updatedAt: now,
      },
      {
        id: aboutPageId,
        slug: 'about',
        isCoreProtected: false,
        isVisible: true,
        sortOrder: 4,
        translations: {
          ar: {
            title: 'عن منصة سَنَد',
            subtitle: 'وساطة منظمة تربط احتياج الطالب والمهندس بالإنجاز الموثق.',
            seoDescription: 'تعرف على آلية العمل والحوكمة في منصة سند.',
          },
          en: {
            title: 'About SANAD',
            subtitle: 'Structured mediation connecting student and engineering needs to documented delivery.',
            seoDescription: 'Learn how SANAD manages projects, privacy, and deliverables.',
          },
        },
        updatedAt: now,
      },
      {
        id: faqPageId,
        slug: 'faq',
        isCoreProtected: false,
        isVisible: true,
        sortOrder: 5,
        translations: {
          ar: {
            title: 'الأسئلة الشائعة',
            subtitle: 'إجابات واضحة حول التسجيل، التسعير عبر المحادثة، وخصوصية الملفات.',
            seoDescription: 'الأسئلة الشائعة حول منصة سند.',
          },
          en: {
            title: 'Frequently Asked Questions',
            subtitle: 'Clear answers about registration, conversation-based scope, and file privacy.',
            seoDescription: 'Frequently asked questions about SANAD platform.',
          },
        },
        updatedAt: now,
      },
      {
        id: legalPageId,
        slug: 'legal',
        isCoreProtected: false,
        isVisible: true,
        sortOrder: 6,
        translations: {
          ar: {
            title: 'السياسات والشروط التعريفية',
            subtitle: 'ضوابط الخصوصية واستخدام المنصة وإدارة الملفات.',
            seoDescription: 'الشروط التعريفية وسياسة الخصوصية لمنصة سند.',
          },
          en: {
            title: 'Policies & Legal Notice',
            subtitle: 'Privacy standards, platform governance, and private file handling.',
            seoDescription: 'SANAD platform policies and privacy standards.',
          },
        },
        updatedAt: now,
      },
    ];
    for (const p of seedPages) {
      this.cmsPages.set(p.id, p);
    }

    const seedPageSections: CmsPageSection[] = [
      {
        id: generateUuid(),
        pageId: homePageId,
        sectionKey: 'home_hero',
        sectionType: 'hero',
        isCoreProtected: true,
        isVisible: true,
        sortOrder: 1,
        mediaAssetId: heroMediaId,
        imageUrl: '/src/assets/images/hero_sanad_workspace_1796560543690.jpg',
        translations: {
          ar: {
            title: 'نحوّل احتياجك إلى إنجاز',
            subtitle: 'منصة خدمات هندسية وأكاديمية',
            body: 'خدمات هندسية وأكاديمية دقيقة للطلاب والمهندسين عبر منصة موحدة للمتابعة وتبادل الملفات.',
            ctaLabel: 'استعراض الخدمات',
          },
          en: {
            title: 'Turning Your Needs Into Achievement',
            subtitle: 'Engineering & Academic Services Platform',
            body: 'Structured engineering and academic support for students and engineers in one unified workspace.',
            ctaLabel: 'Browse Services',
          },
        },
        updatedAt: now,
      },
      {
        id: generateUuid(),
        pageId: homePageId,
        sectionKey: 'home_workflow',
        sectionType: 'workflow',
        isCoreProtected: true,
        isVisible: true,
        sortOrder: 2,
        mediaAssetId: null,
        imageUrl: null,
        translations: {
          ar: {
            title: 'آلية العمل في سَنَد',
            subtitle: 'ثلاث خطوات واضحة من الاستفسار حتى استلام المخرجات',
            body: 'اختر الخدمة أو ابدأ استفسارًا عامًا، اتفق مع الإدارة على التفاصيل عبر المحادثة، وتابع مراحل الإنجاز وملفاتك بأمان.',
            ctaLabel: 'استفسار أو تواصل معنا',
          },
          en: {
            title: 'How SANAD Works',
            subtitle: 'Three structured steps from inquiry to final delivery',
            body: 'Select a service or open a general inquiry, agree on scope directly via conversation, and track deliverables securely.',
            ctaLabel: 'General Inquiry',
          },
        },
        updatedAt: now,
      },
      {
        id: generateUuid(),
        pageId: homePageId,
        sectionKey: 'home_featured_services',
        sectionType: 'featured_services',
        isCoreProtected: true,
        isVisible: true,
        sortOrder: 3,
        mediaAssetId: null,
        imageUrl: null,
        translations: {
          ar: {
            title: 'دليل الخدمات الهندسية والأكاديمية',
            subtitle: 'جميع الخدمات تخضع للمراجعة الفنية المباشرة، ويتم الاتفاق على التكلفة ومدة التنفيذ عبر المحادثة.',
            body: '',
            ctaLabel: 'عرض جميع الخدمات',
          },
          en: {
            title: 'Engineering & Academic Services',
            subtitle: 'Pricing and delivery schedules are tailored and agreed directly via conversation after reviewing requirements.',
            body: '',
            ctaLabel: 'View All Services',
          },
        },
        updatedAt: now,
      },
      {
        id: generateUuid(),
        pageId: homePageId,
        sectionKey: 'home_faq_preview',
        sectionType: 'faq_list',
        isCoreProtected: false,
        isVisible: true,
        sortOrder: 4,
        mediaAssetId: null,
        imageUrl: null,
        translations: {
          ar: {
            title: 'أسئلة متكررة قبل بدء الطلب',
            subtitle: 'شفافية كاملة في الاتفاق وحماية الملفات',
            body: '',
            ctaLabel: 'جميع الأسئلة الشائعة',
          },
          en: {
            title: 'Common Questions Before You Start',
            subtitle: 'Transparent agreement and private file handling',
            body: '',
            ctaLabel: 'View All FAQs',
          },
        },
        updatedAt: now,
      },
      {
        id: generateUuid(),
        pageId: homePageId,
        sectionKey: 'home_cta_banner',
        sectionType: 'cta_banner',
        isCoreProtected: false,
        isVisible: true,
        sortOrder: 5,
        mediaAssetId: null,
        imageUrl: null,
        translations: {
          ar: {
            title: 'هل لديك متطلب هندسي أو أكاديمي خاص؟',
            subtitle: 'لا يلزم تحديد خدمة مسبقة — افتح محادثة استفسار مباشرة مع الإدارة.',
            body: 'سجّل باسمك فقط واحصل على رمز دخول خاص لمتابعة المحادثة والملفات من مكان واحد.',
            ctaLabel: 'ابدأ استفسارًا عامًا',
          },
          en: {
            title: 'Have a Custom Engineering or Academic Requirement?',
            subtitle: 'No pre-selected service required — start a direct general inquiry.',
            body: 'Register with your name only and receive private credentials to follow conversations and files.',
            ctaLabel: 'Start General Inquiry',
          },
        },
        updatedAt: now,
      },
      {
        id: generateUuid(),
        pageId: aboutPageId,
        sectionKey: 'about_mission',
        sectionType: 'rich_text',
        isCoreProtected: false,
        isVisible: true,
        sortOrder: 1,
        mediaAssetId: engMediaId,
        imageUrl: '/src/assets/images/service_engineering_studio_1796560543803.jpg',
        translations: {
          ar: {
            title: 'لماذا منصة سَنَد؟',
            subtitle: 'قناة رسمية موثقة للطلاب والمهندسين',
            body: 'تعمل منصة سَنَد كوسيط منظم يجمع كافة تفاصيل الطلبات والمحادثات وتبادل الملفات تحت إشراف إدارة واحدة لضمان جودة التواصل ووضوح التتبع دون تشتيت.',
            ctaLabel: 'تواصل معنا',
          },
          en: {
            title: 'Why SANAD Platform?',
            subtitle: 'A unified, auditable workspace for students and engineers',
            body: 'SANAD operates as a structured mediation platform keeping every request, conversation, status milestone, and file deliverable organized under single-admin oversight.',
            ctaLabel: 'Contact Administration',
          },
        },
        updatedAt: now,
      },
      {
        id: generateUuid(),
        pageId: faqPageId,
        sectionKey: 'faq_main',
        sectionType: 'faq_list',
        isCoreProtected: false,
        isVisible: true,
        sortOrder: 1,
        mediaAssetId: null,
        imageUrl: null,
        translations: {
          ar: {
            title: 'الأسئلة الشائعة',
            subtitle: 'كل ما تحتاج معرفته حول آلية العمل في سند',
            body: '',
            ctaLabel: 'ابدأ استفسارك الآن',
          },
          en: {
            title: 'Frequently Asked Questions',
            subtitle: 'Everything you need to know about working with SANAD',
            body: '',
            ctaLabel: 'Start an Inquiry',
          },
        },
        updatedAt: now,
      },
      {
        id: generateUuid(),
        pageId: legalPageId,
        sectionKey: 'legal_main',
        sectionType: 'legal_notice',
        isCoreProtected: false,
        isVisible: true,
        sortOrder: 1,
        mediaAssetId: null,
        imageUrl: null,
        translations: {
          ar: {
            title: 'الشفافية والخصوصية وحوكمة الملفات',
            subtitle: 'التزامنا بوضوح المعلومات وحماية خصوصية العملاء',
            body: 'تُحفظ ملفات العملاء داخل مساحة خاصة بكل عميل وطلب ولا تُعرض لأي طرف غير مخول. يتم الاتفاق على نطاق التنفيذ والتسعير عبر المحادثة المباشرة داخل المنصة قبل بدء التنفيذ.',
            ctaLabel: '',
          },
          en: {
            title: 'Transparency, Privacy & File Governance',
            subtitle: 'Our commitment to clarity and private workspace isolation',
            body: 'Client files remain isolated per client and request and are accessible only via authorized short-lived downloads. Scope and pricing are agreed directly via conversation before execution.',
            ctaLabel: '',
          },
        },
        updatedAt: now,
      },
    ];
    for (const sec of seedPageSections) {
      this.cmsPageSections.set(sec.id, sec);
    }

    // Seed Granular Bilingual Texts (strictly independent ar & en)
    const textSeeds: Array<{ key: string; group: CmsTextGroup; description: string; ar: string; en: string }> = [
      { key: 'nav.home', group: 'nav', description: 'رابط الرئيسية في الترويسة', ar: 'الرئيسية', en: 'Home' },
      { key: 'nav.services', group: 'nav', description: 'رابط الخدمات في الترويسة', ar: 'الخدمات', en: 'Services' },
      { key: 'nav.contact', group: 'nav', description: 'رابط التواصل والاستفسار', ar: 'تواصل واستفسار', en: 'Contact' },
      { key: 'nav.about', group: 'nav', description: 'رابط عن المنصة', ar: 'عن سَنَد', en: 'About' },
      { key: 'nav.faq', group: 'nav', description: 'رابط الأسئلة الشائعة', ar: 'الأسئلة الشائعة', en: 'FAQ' },
      { key: 'nav.legal', group: 'nav', description: 'رابط السياسات والشروط', ar: 'السياسات والشروط', en: 'Legal & Privacy' },
      { key: 'nav.admin', group: 'nav', description: 'رابط لوحة المدير', ar: 'لوحة المدير', en: 'Admin' },
      { key: 'nav.clientPortal', group: 'nav', description: 'زر بوابة العميل', ar: 'بوابة العميل', en: 'Client Portal' },
      { key: 'buttons.signInHeader', group: 'buttons', description: 'زر تسجيل الدخول في الترويسة', ar: 'تسجيل الدخول', en: 'Sign In' },
      { key: 'hero.eyebrow', group: 'hero', description: 'النص التعريفي الصغير أعلى العنوان الرئيسي', ar: 'منصة خدمات هندسية وأكاديمية', en: 'Engineering & Academic Services Platform' },
      { key: 'hero.headline', group: 'hero', description: 'العنوان الرئيسي في الصفحة الرئيسية', ar: 'نحوّل احتياجك إلى إنجاز', en: 'Turning Your Needs Into Achievement' },
      { key: 'hero.description', group: 'hero', description: 'الفقرة التعريفية تحت العنوان الرئيسي', ar: 'خدمات هندسية وأكاديمية دقيقة للطلاب والمهندسين عبر منصة موحدة للمتابعة وتبادل الملفات.', en: 'Structured engineering and academic support for students and engineers in one unified workspace.' },
      { key: 'buttons.heroPrimary', group: 'buttons', description: 'زر الإجراء الأساسي في الغلاف', ar: 'استعراض الخدمات', en: 'Browse Services' },
      { key: 'buttons.heroSecondary', group: 'buttons', description: 'زر الاستفسار العام في الغلاف', ar: 'استفسار أو تواصل معنا', en: 'General Inquiry' },
      { key: 'buttons.viewService', group: 'buttons', description: 'زر تفاصيل الخدمة في البطاقة', ar: 'تفاصيل الخدمة', en: 'View Details' },
      { key: 'buttons.requestService', group: 'buttons', description: 'زر إنشاء طلب لخدمة', ar: 'إنشاء طلب لهذه الخدمة', en: 'Request This Service' },
      { key: 'buttons.sendInquiry', group: 'buttons', description: 'زر إرسال الاستفسار العام', ar: 'إرسال الاستفسار', en: 'Send Inquiry' },
      { key: 'cards.step1Title', group: 'cards', description: 'عنوان خطوة العمل الأولى', ar: '٠١. استعراض الخدمة أو الاستفسار العام', en: '01. Select Service or Open Inquiry' },
      { key: 'cards.step1Desc', group: 'cards', description: 'وصف خطوة العمل الأولى', ar: 'اختر الخدمة المناسبة أو افتح محادثة استفسار عامة دون تعقيد، وأنشئ حسابك بالاسم فقط.', en: 'Browse structured offerings or start a general inquiry. Register with your name only.' },
      { key: 'cards.step2Title', group: 'cards', description: 'عنوان خطوة العمل الثانية', ar: '٠٢. الاتفاق المباشر وتحديد المتطلبات', en: '02. Direct Scope Agreement' },
      { key: 'cards.step2Desc', group: 'cards', description: 'وصف خطوة العمل الثانية', ar: 'تواصل مع الإدارة عبر المحادثة المباشرة للاتفاق على نطاق التنفيذ والتكلفة والمدة المناسبة.', en: 'Discuss deliverables, pricing, and timeline directly with administration via conversation.' },
      { key: 'cards.step3Title', group: 'cards', description: 'عنوان خطوة العمل الثالثة', ar: '٠٣. المتابعة وتبادل الملفات بأمان', en: '03. Track Milestones & Private Files' },
      { key: 'cards.step3Desc', group: 'cards', description: 'وصف خطوة العمل الثالثة', ar: 'تابع تغييرات حالة طلبك مع سجل زمني موثق، وارفع واستلم ملفاتك من مساحة خاصة بكل طلب.', en: 'Monitor immutable status updates and exchange files inside each request workspace.' },
      { key: 'services.catalogTitle', group: 'services', description: 'عنوان صفحة ودليل الخدمات', ar: 'دليل الخدمات الهندسية والأكاديمية', en: 'Engineering & Academic Services' },
      { key: 'services.catalogSubtitle', group: 'services', description: 'وصف صفحة ودليل الخدمات', ar: 'جميع الخدمات تخضع للمراجعة الفنية المباشرة، ويتم الاتفاق على التكلفة ومدة التنفيذ عبر المحادثة.', en: 'Pricing and delivery schedules are tailored and agreed directly via conversation after reviewing requirements.' },
      { key: 'services.allSections', group: 'services', description: 'زر تصفية جميع الأقسام في الدليل', ar: 'جميع الأقسام', en: 'All Sections' },
      { key: 'services.searchPlaceholder', group: 'services', description: 'نص حقل البحث في دليل الخدمات', ar: 'ابحث في الخدمات...', en: 'Search services...' },
      { key: 'services.conversationBadge', group: 'services', description: 'شارة طريقة الاتفاق في بطاقة الخدمة', ar: 'الاتفاق عبر المحادثة', en: 'Agreed via conversation' },
      { key: 'services.scopeHeading', group: 'services', description: 'عنوان قسم وصف الخدمة التفصيلي', ar: 'وصف الخدمة ونطاق التنفيذ', en: 'Service Scope & Overview' },
      { key: 'services.requirementsLabel', group: 'services', description: 'عنوان صندوق المتطلبات الأولية', ar: 'المتطلبات الأولية', en: 'Initial Requirements' },
      { key: 'services.deliverablesLabel', group: 'services', description: 'عنوان صندوق المخرجات المتوقعة', ar: 'المخرجات المتوقعة', en: 'Expected Deliverables' },
      { key: 'services.backToServices', group: 'services', description: 'رابط العودة إلى دليل الخدمات', ar: 'العودة إلى دليل الخدمات', en: 'Back to Services' },
      { key: 'services.noPriceNote', group: 'services', description: 'تنبيه عدم وجود أسعار ثابتة على الخدمات', ar: 'يتم الاتفاق على السعر ومدة التنفيذ عبر المحادثة المباشرة مع الإدارة بعد مراجعة المتطلبات.', en: 'Pricing and execution duration are agreed directly with administration through conversation.' },
      { key: 'contact.eyebrow', group: 'contact', description: 'النص التعريفي أعلى صفحة التواصل', ar: 'المحادثة العامة المباشرة', en: 'General Direct Inquiry' },
      { key: 'contact.title', group: 'contact', description: 'عنوان صفحة التواصل والاستفسار', ar: 'استفسار أو تواصل معنا', en: 'Inquiry & Contact' },
      { key: 'contact.subtitle', group: 'contact', description: 'وصف صفحة التواصل والاستفسار', ar: 'ابدأ محادثة عامة مع الإدارة دون اشتراط اختيار خدمة مسبقة. يمكن للإدارة تحويل المحادثة إلى طلب رسمي عند الاتفاق.', en: 'Start a general conversation with administration without selecting a service first. Administration can convert it into an official request later.' },
      { key: 'contact.subjectLabel', group: 'contact', description: 'تسمية حقل موضوع الاستفسار', ar: 'موضوع الاستفسار', en: 'Inquiry Subject' },
      { key: 'contact.messageLabel', group: 'contact', description: 'تسمية حقل تفاصيل الرسالة', ar: 'تفاصيل الرسالة', en: 'Message Details' },
      { key: 'faq.q1', group: 'faq', description: 'السؤال الشائع الأول', ar: 'كيف يتم تحديد التكلفة ومدة التنفيذ؟', en: 'How are pricing and delivery timeline determined?' },
      { key: 'faq.a1', group: 'faq', description: 'إجابة السؤال الشائع الأول', ar: 'بعد استلام تفاصيل احتياجك في المحادثة أو الطلب، تراجع الإدارة المتطلبات وتتفق معك مباشرة على التكلفة والمدة قبل التنفيذ.', en: 'After reviewing your requirements in the conversation or request, administration agrees on pricing and schedule directly with you before execution.' },
      { key: 'faq.q2', group: 'faq', description: 'السؤال الشائع الثاني', ar: 'هل يتطلب التسجيل بريدًا إلكترونيًا أو رقم جوال؟', en: 'Do I need an email or phone number to register?' },
      { key: 'faq.a2', group: 'faq', description: 'إجابة السؤال الشائع الثاني', ar: 'لا، يكفي إدخال اسمك فقط؛ ويصدر لك النظام تلقائيًا معرّف دخول ورمزًا سريًا فريدين خاصين بحسابك.', en: 'No. Your display name is sufficient; the platform automatically issues a unique Access ID and secret access code.' },
      { key: 'faq.q3', group: 'faq', description: 'السؤال الشائع الثالث', ar: 'هل ملفاتي ومحادثاتي معزولة عن بقية العملاء؟', en: 'Are my files and conversations isolated from other clients?' },
      { key: 'faq.a3', group: 'faq', description: 'إجابة السؤال الشائع الثالث', ar: 'نعم، كل طلب ومحادثة وملف مرتبط بملكية العميل حصريًا، ولا يمكن لأي مستخدم آخر الوصول إليها أو تنزيلها.', en: 'Yes. Every request, conversation, and file is strictly scoped to your client account with short-lived signed downloads.' },
      { key: 'auth.registerTab', group: 'auth', description: 'تبويب إنشاء حساب عميل', ar: 'إنشاء حساب عميل', en: 'Create Client Account' },
      { key: 'auth.loginTab', group: 'auth', description: 'تبويب تسجيل دخول العميل', ar: 'تسجيل الدخول', en: 'Sign In' },
      { key: 'auth.createAccountBtn', group: 'auth', description: 'زر إنشاء حساب العميل', ar: 'إنشاء الحساب وإصدار بيانات الدخول', en: 'Register & Issue Access Credentials' },
      { key: 'auth.signInBtn', group: 'auth', description: 'زر دخول بوابة العميل', ar: 'دخول إلى بوابة العميل', en: 'Sign In to Client Portal' },
      { key: 'auth.welcomeMessage', group: 'auth', description: 'رسالة الترحيب في بوابة دخول العميل', ar: 'التسجيل بالاسم فقط؛ يُسمح بتكرار الأسماء ويُنشأ لكل حساب معرّف دخول ورمز سري مستقلان.', en: 'Name-only registration. Duplicate names are permitted; a unique Access ID and secret code are generated.' },
      { key: 'alerts.oneTimeSecretTitle', group: 'alerts', description: 'عنوان تنبيه حفظ بيانات الدخول', ar: 'تم إنشاء حسابك — احفظ بيانات الدخول الآن', en: 'Account Created — Save Your Credentials Now' },
      { key: 'alerts.oneTimeSecret', group: 'alerts', description: 'تنبيه حفظ الرمز السري لمرة واحدة', ar: 'يُعرض الرمز السري مرة واحدة فقط ولا يمكن استرجاعه لاحقًا. في حال فقدانه، يمكنك طلب إصدار رمز بديل من الإدارة.', en: 'Your secret code is displayed once only and cannot be recovered. Contact administration to issue a replacement credential if lost.' },
      { key: 'legal.privacyBody', group: 'legal', description: 'نص الشروط التعريفية والخصوصية', ar: 'تُستخدم بيانات حسابك وملفاتك حصريًا لتنفيذ طلباتك والتواصل مع الإدارة عبر منصة سَنَد. لا تدّعي المنصة أي تراخيص أو مقار غير موثقة.', en: 'Your account details and files are used solely to execute your requests and communicate with SANAD administration.' },
      { key: 'footer.notice', group: 'footer', description: 'نص التذييل الرئيسي', ar: 'سَنَد SANAD — منصة وساطة لخدمات الطلاب والمهندسين.', en: 'SANAD — Services platform for students and engineers.' },
      { key: 'footer.previewTitle', group: 'footer', description: 'عنوان تنبيه وضع المعاينة في التذييل', ar: 'وضع المعاينة المحلي', en: 'Preview Storage Mode' },
      { key: 'footer.previewBody', group: 'footer', description: 'نص تنبيه وضع المعاينة في التذييل', ar: 'المنصة تعمل حاليًا على محرك التخزين الموقت في الذاكرة إلى حين ربط قاعدة بيانات Neon PostgreSQL و Neon Object Storage عبر متغيرات البيئة.', en: 'Running on the in-memory verification engine until Neon PostgreSQL (DATABASE_URL) and Neon Object Storage are connected.' },
    ];

    for (const item of textSeeds) {
      this.cmsTexts.set(item.key, {
        key: item.key,
        group: item.group,
        description: item.description,
        ar: item.ar,
        en: item.en,
        updatedAt: now,
      });
    }

    // Backward-compatible Dynamic Content Entries
    this.upsertContentEntry('hero_headline', 'ar', 'نحوّل احتياجك إلى إنجاز', 'خدمات هندسية وأكاديمية دقيقة للطلاب والمهندسين عبر منصة موحدة للمتابعة وتبادل الملفات.', null);
    this.upsertContentEntry('hero_headline', 'en', 'Turning Your Needs Into Achievement', 'Structured engineering and academic support for students and engineers in one unified workspace.', null);
    this.upsertContentEntry('workflow_note', 'ar', 'كيف نعمل في سَنَد', 'اختر الخدمة أو ابدأ استفسارًا عامًا، اتفق مع الإدارة على التفاصيل عبر المحادثة، وتابع مراحل الإنجاز وملفاتك بأمان.', null);
    this.upsertContentEntry('workflow_note', 'en', 'How SANAD Works', 'Select a service or open a general inquiry, agree on scope directly via conversation, and track deliverables securely.', null);
  }

  private setServiceTypeTranslation(serviceTypeId: string, locale: Locale, name: string, description: string): void {
    const key = `${serviceTypeId}:${locale}`;
    this.serviceTypeTranslations.set(key, {
      id: this.serviceTypeTranslations.get(key)?.id || generateUuid(),
      serviceTypeId,
      locale,
      name,
      description,
    });
  }

  private setSectionTranslation(sectionId: string, locale: Locale, name: string, description: string): void {
    const key = `${sectionId}:${locale}`;
    this.sectionTranslations.set(key, {
      id: this.sectionTranslations.get(key)?.id || generateUuid(),
      sectionId,
      locale,
      name,
      description,
    });
  }

  private setServiceTranslation(
    serviceId: string,
    locale: Locale,
    data: Omit<ServiceTranslation, 'id' | 'serviceId' | 'locale'>
  ): void {
    const key = `${serviceId}:${locale}`;
    this.serviceTranslations.set(key, {
      id: this.serviceTranslations.get(key)?.id || generateUuid(),
      serviceId,
      locale,
      ...data,
    });
  }

  private setStatusTranslation(statusId: string, locale: Locale, label: string): void {
    const key = `${statusId}:${locale}`;
    this.statusTranslations.set(key, {
      id: this.statusTranslations.get(key)?.id || generateUuid(),
      statusId,
      locale,
      label,
    });
  }

  // --------------------------------------------------------------------------
  // Audit Logging (Append-Only, Secret-Stripped)
  // --------------------------------------------------------------------------
  private appendAuditLog(params: {
    actorType: AuditActorType;
    actorId: string | null;
    action: string;
    targetType: string;
    targetId: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
  }): AuditLog {
    const entry: AuditLog = {
      id: generateUuid(),
      actorType: params.actorType,
      actorId: params.actorId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      metadata: sanitizeAuditMetadata(params.metadata || {}),
      ipAddress: params.ipAddress || '127.0.0.1',
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.unshift(entry);
    return entry;
  }

  public getAuditLogs(): AuditLog[] {
    return [...this.auditLogs];
  }

  public updateAuditLog(): never {
    throw new DomainError('IMMUTABLE_AUDIT_LOG', 'Audit logs are append-only and cannot be modified.', 403);
  }

  public deleteAuditLog(): never {
    throw new DomainError('IMMUTABLE_AUDIT_LOG', 'Audit logs are append-only and cannot be deleted.', 403);
  }

  // --------------------------------------------------------------------------
  // Single Admin Account & MFA Authentication
  // --------------------------------------------------------------------------
  public hasAdminAccount(): boolean {
    return this.admin !== null;
  }

  public getAdminPublicSummary(): {
    id: string;
    displayName: string;
    email: string;
    mfaEnabled: boolean;
    createdAt: string;
  } | null {
    if (!this.admin) return null;
    return {
      id: this.admin.id,
      displayName: this.admin.displayName,
      email: this.admin.email,
      mfaEnabled: this.admin.mfaEnabled,
      createdAt: this.admin.createdAt,
    };
  }

  public async createSingleAdminAccount(params: {
    displayName: string;
    email: string;
    password: string;
    enableMfa?: boolean;
    ipAddress?: string;
  }): Promise<{ admin: { id: string; displayName: string; email: string; mfaEnabled: boolean }; totpSecret: string | null }> {
    if (this.admin !== null) {
      throw new DomainError('SINGLE_ADMIN_CONSTRAINT', 'Only one admin account is permitted on SANAD.', 409);
    }
    const cleanName = params.displayName.trim();
    const cleanEmail = params.email.trim().toLowerCase();
    if (cleanName.length < 2) {
      throw new DomainError('INVALID_ADMIN_NAME', 'Admin display name must be at least 2 characters.', 400);
    }
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      throw new DomainError('INVALID_ADMIN_EMAIL', 'Valid admin email is required.', 400);
    }
    if (!params.password || params.password.length < 8) {
      throw new DomainError('WEAK_ADMIN_PASSWORD', 'Admin password must be at least 8 characters.', 400);
    }

    const now = new Date().toISOString();
    const passwordHash = await hashSecretArgon2id(params.password);
    const totpSecret = params.enableMfa ? generateTotpSecret() : null;

    this.admin = {
      id: generateUuid(),
      singletonKey: true,
      displayName: cleanName,
      email: cleanEmail,
      passwordHash,
      mfaEnabled: Boolean(params.enableMfa),
      mfaSecret: totpSecret,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    };

    this.appendAuditLog({
      actorType: 'system',
      actorId: this.admin.id,
      action: 'ADMIN_ACCOUNT_INITIALIZED',
      targetType: 'admin_account',
      targetId: this.admin.id,
      metadata: { email: cleanEmail, mfaEnabled: Boolean(params.enableMfa) },
      ipAddress: params.ipAddress,
    });

    return {
      admin: {
        id: this.admin.id,
        displayName: this.admin.displayName,
        email: this.admin.email,
        mfaEnabled: this.admin.mfaEnabled,
      },
      totpSecret,
    };
  }

  public async authenticateAdmin(params: {
    email: string;
    password: string;
    totpCode?: string;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<{
    sessionToken: string;
    session: AdminSession;
    admin: { id: string; displayName: string; email: string; mfaEnabled: boolean };
  }> {
    if (!this.admin) {
      throw new DomainError('ADMIN_NOT_INITIALIZED', 'Admin account has not been initialized yet.', 404);
    }
    const ip = params.ipAddress || '127.0.0.1';
    const rate = this.rateLimiter.checkAndConsume(`admin_login:${ip}`, 10, 5 * 60_000);
    if (!rate.allowed) {
      throw new DomainError('RATE_LIMITED', `Too many login attempts. Retry in ${rate.retryAfterSeconds}s.`, 429);
    }

    if (this.admin.lockedUntil && new Date(this.admin.lockedUntil).getTime() > Date.now()) {
      throw new DomainError('ADMIN_ACCOUNT_LOCKED', 'Admin account is temporarily locked due to failed attempts.', 423);
    }

    const emailMatch = params.email.trim().toLowerCase() === this.admin.email;
    const passwordMatch = emailMatch && (await verifySecretArgon2id(params.password, this.admin.passwordHash));

    if (!passwordMatch) {
      this.admin.failedAttempts += 1;
      if (this.admin.failedAttempts >= 5) {
        this.admin.lockedUntil = new Date(Date.now() + 15 * 60_000).toISOString();
      }
      this.appendAuditLog({
        actorType: 'system',
        actorId: this.admin.id,
        action: 'ADMIN_LOGIN_FAILED',
        targetType: 'admin_account',
        targetId: this.admin.id,
        metadata: { failedAttempts: this.admin.failedAttempts },
        ipAddress: ip,
      });
      throw new DomainError('INVALID_ADMIN_CREDENTIALS', 'Invalid admin credentials.', 401);
    }

    if (this.admin.mfaEnabled) {
      if (!params.totpCode || !this.admin.mfaSecret || !verifyTotpCode(this.admin.mfaSecret, params.totpCode)) {
        throw new DomainError('MFA_REQUIRED_OR_INVALID', 'Valid 6-digit MFA code is required.', 401);
      }
    }

    this.admin.failedAttempts = 0;
    this.admin.lockedUntil = null;
    this.rateLimiter.reset(`admin_login:${ip}`);

    const rawToken = generateSessionToken();
    const now = new Date();
    const session: AdminSession = {
      id: generateUuid(),
      adminId: this.admin.id,
      tokenHash: hashSessionToken(rawToken),
      mfaVerified: this.admin.mfaEnabled,
      ipAddress: ip,
      userAgent: params.userAgent || 'unknown',
      expiresAt: new Date(now.getTime() + 12 * 3600_000).toISOString(),
      revokedAt: null,
      createdAt: now.toISOString(),
    };
    this.adminSessions.set(session.tokenHash, session);

    this.appendAuditLog({
      actorType: 'admin',
      actorId: this.admin.id,
      action: 'ADMIN_LOGIN_SUCCEEDED',
      targetType: 'admin_session',
      targetId: session.id,
      metadata: { mfaVerified: session.mfaVerified },
      ipAddress: ip,
    });

    return {
      sessionToken: rawToken,
      session,
      admin: {
        id: this.admin.id,
        displayName: this.admin.displayName,
        email: this.admin.email,
        mfaEnabled: this.admin.mfaEnabled,
      },
    };
  }

  public resolveAdminSession(rawToken: string | null | undefined): AdminAccount | null {
    if (!rawToken || !this.admin) return null;
    const session = this.adminSessions.get(hashSessionToken(rawToken));
    if (!session || session.revokedAt) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) return null;
    if (session.adminId !== this.admin.id) return null;
    return this.admin;
  }

  public revokeAdminSession(rawToken: string): void {
    const session = this.adminSessions.get(hashSessionToken(rawToken));
    if (session) {
      session.revokedAt = new Date().toISOString();
    }
  }

  public configureAdminMfa(params: { adminId: string; enable: boolean; verificationCode?: string }): {
    mfaEnabled: boolean;
    pendingTotpSecret: string | null;
  } {
    if (!this.admin || this.admin.id !== params.adminId) {
      throw new DomainError('UNAUTHORIZED', 'Admin authorization required.', 403);
    }
    if (params.enable) {
      const secret = generateTotpSecret();
      this.admin.mfaSecret = secret;
      this.admin.mfaEnabled = true;
      this.admin.updatedAt = new Date().toISOString();
      this.appendAuditLog({
        actorType: 'admin',
        actorId: this.admin.id,
        action: 'ADMIN_MFA_ENABLED',
        targetType: 'admin_account',
        targetId: this.admin.id,
      });
      return { mfaEnabled: true, pendingTotpSecret: secret };
    }
    if (this.admin.mfaEnabled && this.admin.mfaSecret) {
      if (!params.verificationCode || !verifyTotpCode(this.admin.mfaSecret, params.verificationCode)) {
        throw new DomainError('INVALID_MFA_CODE', 'Valid MFA code required to disable MFA.', 400);
      }
    }
    this.admin.mfaEnabled = false;
    this.admin.mfaSecret = null;
    this.admin.updatedAt = new Date().toISOString();
    this.appendAuditLog({
      actorType: 'admin',
      actorId: this.admin.id,
      action: 'ADMIN_MFA_DISABLED',
      targetType: 'admin_account',
      targetId: this.admin.id,
    });
    return { mfaEnabled: false, pendingTotpSecret: null };
  }

  // --------------------------------------------------------------------------
  // Clients & Credentials (Name-only registration, duplicate names allowed, Argon2id)
  // --------------------------------------------------------------------------
  public async registerClient(params: {
    displayName: string;
    preferredLocale?: Locale;
    ipAddress?: string;
  }): Promise<{
    client: Client;
    credentialId: string;
    accessId: string;
    oneTimeSecretCode: string;
    expiresAt: string | null;
  }> {
    const cleanName = params.displayName.trim();
    if (cleanName.length < 2) {
      throw new DomainError('INVALID_CLIENT_NAME', 'Client name must be at least 2 characters.', 400);
    }

    const ip = params.ipAddress || '127.0.0.1';
    const rate = this.rateLimiter.checkAndConsume(`client_register:${ip}`, 20, 60 * 60_000);
    if (!rate.allowed) {
      throw new DomainError('RATE_LIMITED', 'Too many registrations from this address.', 429);
    }

    const now = new Date();
    const clientId = generateUuid();
    const client: Client = {
      id: clientId,
      displayName: cleanName,
      status: 'active',
      notesInternal: '',
      preferredLocale: params.preferredLocale || 'ar',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    this.clients.set(clientId, client);

    const issued = await this.issueCredentialInternal(clientId, null, now);

    this.appendAuditLog({
      actorType: 'client',
      actorId: clientId,
      action: 'CLIENT_REGISTERED',
      targetType: 'client',
      targetId: clientId,
      metadata: { displayName: cleanName },
      ipAddress: ip,
    });

    return {
      client,
      credentialId: issued.credential.id,
      accessId: issued.credential.accessId,
      oneTimeSecretCode: issued.oneTimeSecretCode,
      expiresAt: issued.credential.expiresAt,
    };
  }

  private async issueCredentialInternal(
    clientId: string,
    adminId: string | null,
    now: Date = new Date()
  ): Promise<{ credential: ClientAccessCredential; oneTimeSecretCode: string }> {
    // Revoke any currently active credential atomically so max 1 active credential exists
    for (const cred of this.credentials.values()) {
      if (cred.clientId === clientId && cred.status === 'active') {
        cred.status = 'revoked';
        cred.revokedAt = now.toISOString();
        this.appendAuditLog({
          actorType: adminId ? 'admin' : 'system',
          actorId: adminId,
          action: 'CREDENTIAL_REVOKED',
          targetType: 'client_access_credential',
          targetId: cred.id,
          metadata: { clientId },
        });
      }
    }

    // Revoke all existing client sessions on credential rotation
    for (const sess of this.clientSessions.values()) {
      if (sess.clientId === clientId && !sess.revokedAt) {
        sess.revokedAt = now.toISOString();
      }
    }

    let accessId = generateAccessId();
    while (this.findCredentialByAccessId(accessId)) {
      accessId = generateAccessId();
    }
    const oneTimeSecretCode = generateClientSecretCode();
    const secretHash = await hashSecretArgon2id(oneTimeSecretCode);
    const expiresAt =
      this.settings.credentialExpiryDays && this.settings.credentialExpiryDays > 0
        ? new Date(now.getTime() + this.settings.credentialExpiryDays * 86_400_000).toISOString()
        : null;

    const credential: ClientAccessCredential = {
      id: generateUuid(),
      clientId,
      accessId,
      secretHash,
      status: 'active',
      expiresAt,
      revokedAt: null,
      issuedByAdminId: adminId,
      createdAt: now.toISOString(),
    };
    this.credentials.set(credential.id, credential);

    return { credential, oneTimeSecretCode };
  }

  public async reissueClientCredential(params: {
    clientId: string;
    adminId: string;
    ipAddress?: string;
  }): Promise<{
    credentialId: string;
    accessId: string;
    oneTimeSecretCode: string;
    expiresAt: string | null;
  }> {
    this.assertAdmin(params.adminId);
    const client = this.clients.get(params.clientId);
    if (!client) {
      throw new DomainError('CLIENT_NOT_FOUND', 'Client account does not exist.', 404);
    }
    const issued = await this.issueCredentialInternal(client.id, params.adminId);
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'CREDENTIAL_ISSUED',
      targetType: 'client_access_credential',
      targetId: issued.credential.id,
      metadata: { clientId: client.id },
      ipAddress: params.ipAddress,
    });
    return {
      credentialId: issued.credential.id,
      accessId: issued.credential.accessId,
      oneTimeSecretCode: issued.oneTimeSecretCode,
      expiresAt: issued.credential.expiresAt,
    };
  }

  public getActiveCredentialsForClient(clientId: string): ClientAccessCredential[] {
    return Array.from(this.credentials.values()).filter(
      (c) => c.clientId === clientId && c.status === 'active'
    );
  }

  public getAllCredentialsForClient(clientId: string): Array<Omit<ClientAccessCredential, 'secretHash'>> {
    return Array.from(this.credentials.values())
      .filter((c) => c.clientId === clientId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ secretHash: _omit, ...rest }) => rest);
  }

  private findCredentialByAccessId(accessId: string): ClientAccessCredential | undefined {
    const clean = accessId.trim();
    for (const cred of this.credentials.values()) {
      if (cred.accessId === clean) return cred;
    }
    return undefined;
  }

  public async authenticateClient(params: {
    accessId?: string;
    secretCode?: string;
    displayName?: string;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<{
    sessionToken: string;
    session: ClientSession;
    client: Client;
  }> {
    // Strictly forbid login by displayName alone
    if (!params.accessId || !params.secretCode) {
      throw new DomainError(
        'ACCESS_ID_AND_SECRET_REQUIRED',
        'Both access_id and secret access code are required. Name-only login is prohibited.',
        400
      );
    }

    const ip = params.ipAddress || '127.0.0.1';
    const rate = this.rateLimiter.checkAndConsume(`client_login:${ip}:${params.accessId.trim()}`, 12, 5 * 60_000);
    if (!rate.allowed) {
      throw new DomainError('RATE_LIMITED', `Too many attempts. Retry in ${rate.retryAfterSeconds}s.`, 429);
    }

    const cred = this.findCredentialByAccessId(params.accessId);
    if (!cred) {
      throw new DomainError('INVALID_CREDENTIALS', 'Invalid access ID or secret code.', 401);
    }

    if (cred.status === 'revoked') {
      throw new DomainError('CREDENTIAL_REVOKED', 'This access credential has been revoked.', 401);
    }

    if (cred.status === 'expired' || (cred.expiresAt && new Date(cred.expiresAt).getTime() <= Date.now())) {
      cred.status = 'expired';
      throw new DomainError('CREDENTIAL_EXPIRED', 'This access credential has expired.', 401);
    }

    const client = this.clients.get(cred.clientId);
    if (!client) {
      throw new DomainError('INVALID_CREDENTIALS', 'Invalid access ID or secret code.', 401);
    }

    if (client.status === 'suspended') {
      throw new DomainError('CLIENT_SUSPENDED', 'Client account is suspended.', 403);
    }
    if (client.status === 'archived') {
      throw new DomainError('CLIENT_ARCHIVED', 'Client account is archived.', 403);
    }

    const valid = await verifySecretArgon2id(params.secretCode.trim(), cred.secretHash);
    if (!valid) {
      throw new DomainError('INVALID_CREDENTIALS', 'Invalid access ID or secret code.', 401);
    }

    this.rateLimiter.reset(`client_login:${ip}:${params.accessId.trim()}`);

    const rawToken = generateSessionToken();
    const now = new Date();
    const session: ClientSession = {
      id: generateUuid(),
      clientId: client.id,
      credentialId: cred.id,
      tokenHash: hashSessionToken(rawToken),
      ipAddress: ip,
      userAgent: params.userAgent || 'unknown',
      expiresAt: new Date(now.getTime() + 7 * 86_400_000).toISOString(),
      revokedAt: null,
      createdAt: now.toISOString(),
    };
    this.clientSessions.set(session.tokenHash, session);

    return { sessionToken: rawToken, session, client };
  }

  public resolveClientSession(rawToken: string | null | undefined): Client | null {
    if (!rawToken) return null;
    const session = this.clientSessions.get(hashSessionToken(rawToken));
    if (!session || session.revokedAt) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) return null;

    const client = this.clients.get(session.clientId);
    if (!client || client.status !== 'active') return null;

    const cred = this.credentials.get(session.credentialId);
    if (!cred || cred.status !== 'active') return null;
    if (cred.expiresAt && new Date(cred.expiresAt).getTime() <= Date.now()) return null;

    return client;
  }

  public revokeClientSession(rawToken: string): void {
    const session = this.clientSessions.get(hashSessionToken(rawToken));
    if (session) {
      session.revokedAt = new Date().toISOString();
    }
  }

  public updateClientStatus(params: {
    clientId: string;
    status: ClientStatus;
    adminId: string;
    notesInternal?: string;
    ipAddress?: string;
  }): Client {
    this.assertAdmin(params.adminId);
    const client = this.clients.get(params.clientId);
    if (!client) {
      throw new DomainError('CLIENT_NOT_FOUND', 'Client not found.', 404);
    }
    const previousStatus = client.status;
    client.status = params.status;
    if (params.notesInternal !== undefined) {
      client.notesInternal = params.notesInternal;
    }
    client.updatedAt = new Date().toISOString();

    if (params.status !== 'active') {
      for (const sess of this.clientSessions.values()) {
        if (sess.clientId === client.id && !sess.revokedAt) {
          sess.revokedAt = client.updatedAt;
        }
      }
    }

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'CLIENT_STATUS_UPDATED',
      targetType: 'client',
      targetId: client.id,
      metadata: { previousStatus, newStatus: params.status },
      ipAddress: params.ipAddress,
    });
    return client;
  }

  public updateClientProfile(clientId: string, updates: { displayName?: string; preferredLocale?: Locale }): Client {
    const client = this.clients.get(clientId);
    if (!client) {
      throw new DomainError('CLIENT_NOT_FOUND', 'Client not found.', 404);
    }
    if (updates.displayName !== undefined) {
      const clean = updates.displayName.trim();
      if (clean.length < 2) {
        throw new DomainError('INVALID_CLIENT_NAME', 'Display name must be at least 2 characters.', 400);
      }
      client.displayName = clean;
    }
    if (updates.preferredLocale) {
      client.preferredLocale = updates.preferredLocale;
    }
    client.updatedAt = new Date().toISOString();
    return client;
  }

  public listClientsForAdmin(searchQuery?: string): Array<Client & { activeAccessId: string | null; requestCount: number }> {
    const q = (searchQuery || '').trim().toLowerCase();
    return Array.from(this.clients.values())
      .map((client) => {
        const activeCred = this.getActiveCredentialsForClient(client.id)[0] || null;
        const requestCount = Array.from(this.requests.values()).filter((r) => r.clientId === client.id).length;
        return {
          ...client,
          activeAccessId: activeCred ? activeCred.accessId : null,
          requestCount,
        };
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.displayName.toLowerCase().includes(q) ||
          (c.activeAccessId && c.activeAccessId.toLowerCase().includes(q)) ||
          c.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getClientById(clientId: string): Client | null {
    return this.clients.get(clientId) || null;
  }

  // --------------------------------------------------------------------------
  // Dynamic Service Types, Sections & Services (Zero Prices / Zero Durations)
  // --------------------------------------------------------------------------
  public listServiceTypes(includeHidden: boolean = false): Array<
    ServiceType & { translations: Record<Locale, { name: string; description: string }> }
  > {
    return Array.from(this.serviceTypes.values())
      .filter((t) => includeHidden || t.visibility === 'visible')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((st) => {
        const ar = this.serviceTypeTranslations.get(`${st.id}:ar`);
        const en = this.serviceTypeTranslations.get(`${st.id}:en`);
        return {
          ...st,
          translations: {
            ar: { name: ar?.name || '', description: ar?.description || '' },
            en: { name: en?.name || '', description: en?.description || '' },
          },
        };
      });
  }

  public upsertServiceType(params: {
    id?: string;
    slug: string;
    iconName?: string;
    mediaAssetId?: string | null;
    imageUrl?: string | null;
    sortOrder: number;
    visibility: VisibilityStatus;
    translations: Record<Locale, { name: string; description: string }>;
    adminId: string;
    ipAddress?: string;
  }): ServiceType {
    this.assertAdmin(params.adminId);
    const now = new Date().toISOString();
    const id = params.id || generateUuid();
    const existing = this.serviceTypes.get(id);
    const resolvedMediaUrl = params.mediaAssetId
      ? this.mediaAssets.get(params.mediaAssetId)?.url || params.imageUrl || null
      : params.imageUrl !== undefined
      ? params.imageUrl
      : existing?.imageUrl || null;

    const cleanSlug = params.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || `type-${id.slice(0, 6)}`;
    const serviceType: ServiceType = {
      id,
      slug: cleanSlug,
      iconName: params.iconName?.trim() || existing?.iconName || 'Layers',
      mediaAssetId: params.mediaAssetId !== undefined ? params.mediaAssetId : existing?.mediaAssetId || null,
      imageUrl: resolvedMediaUrl,
      sortOrder: Number(params.sortOrder) || 1,
      visibility: params.visibility,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.serviceTypes.set(id, serviceType);
    this.setServiceTypeTranslation(id, 'ar', params.translations.ar.name, params.translations.ar.description);
    this.setServiceTypeTranslation(id, 'en', params.translations.en.name, params.translations.en.description);

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: existing ? 'SERVICE_TYPE_UPDATED' : 'SERVICE_TYPE_CREATED',
      targetType: 'service_type',
      targetId: id,
      metadata: { slug: serviceType.slug, visibility: serviceType.visibility },
      ipAddress: params.ipAddress,
    });
    return serviceType;
  }

  public deleteServiceType(params: { id: string; adminId: string; ipAddress?: string }): void {
    this.assertAdmin(params.adminId);
    const existing = this.serviceTypes.get(params.id);
    if (!existing) {
      throw new DomainError('SERVICE_TYPE_NOT_FOUND', 'Service type not found.', 404);
    }
    for (const svc of this.services.values()) {
      if (svc.serviceTypeId === params.id) {
        svc.serviceTypeId = null;
        svc.updatedAt = new Date().toISOString();
      }
    }
    this.serviceTypes.delete(params.id);
    this.serviceTypeTranslations.delete(`${params.id}:ar`);
    this.serviceTypeTranslations.delete(`${params.id}:en`);
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'SERVICE_TYPE_DELETED',
      targetType: 'service_type',
      targetId: params.id,
      metadata: { slug: existing.slug },
      ipAddress: params.ipAddress,
    });
  }

  public listSections(includeHidden: boolean = false): Array<
    ServiceSection & { translations: Record<Locale, { name: string; description: string }> }
  > {
    return Array.from(this.sections.values())
      .filter((s) => includeHidden || s.visibility === 'visible')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((section) => {
        const ar = this.sectionTranslations.get(`${section.id}:ar`);
        const en = this.sectionTranslations.get(`${section.id}:en`);
        return {
          ...section,
          translations: {
            ar: { name: ar?.name || '', description: ar?.description || '' },
            en: { name: en?.name || '', description: en?.description || '' },
          },
        };
      });
  }

  public listServices(includeHidden: boolean = false): Array<
    Service & {
      translations: Record<
        Locale,
        { title: string; summary: string; content: string; requirements: string; deliverables: string }
      >;
    }
  > {
    const visibleSectionIds = new Set(
      Array.from(this.sections.values())
        .filter((s) => includeHidden || s.visibility === 'visible')
        .map((s) => s.id)
    );

    return Array.from(this.services.values())
      .filter((svc) => (includeHidden || (svc.visibility === 'visible' && visibleSectionIds.has(svc.sectionId))))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((svc) => {
        const ar = this.serviceTranslations.get(`${svc.id}:ar`);
        const en = this.serviceTranslations.get(`${svc.id}:en`);
        return {
          ...svc,
          translations: {
            ar: {
              title: ar?.title || '',
              summary: ar?.summary || '',
              content: ar?.content || '',
              requirements: ar?.requirements || '',
              deliverables: ar?.deliverables || '',
            },
            en: {
              title: en?.title || '',
              summary: en?.summary || '',
              content: en?.content || '',
              requirements: en?.requirements || '',
              deliverables: en?.deliverables || '',
            },
          },
        };
      });
  }

  public upsertSection(params: {
    id?: string;
    parentSectionId?: string | null;
    slug: string;
    iconName?: string;
    mediaAssetId?: string | null;
    imageUrl?: string | null;
    sortOrder: number;
    visibility: VisibilityStatus;
    translations: Record<Locale, { name: string; description: string }>;
    adminId: string;
    ipAddress?: string;
  }): ServiceSection {
    this.assertAdmin(params.adminId);
    const now = new Date().toISOString();
    const id = params.id || generateUuid();
    if (params.parentSectionId && params.parentSectionId === id) {
      throw new DomainError('INVALID_PARENT_SECTION', 'A section cannot be its own parent.', 400);
    }
    const existing = this.sections.get(id);
    const resolvedMediaUrl = params.mediaAssetId
      ? this.mediaAssets.get(params.mediaAssetId)?.url || params.imageUrl || null
      : params.imageUrl !== undefined
      ? params.imageUrl
      : existing?.imageUrl || null;

    const cleanSlug = params.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || `sec-${id.slice(0, 6)}`;
    const section: ServiceSection = {
      id,
      parentSectionId: params.parentSectionId || null,
      slug: cleanSlug,
      iconName: params.iconName?.trim() || existing?.iconName || 'Layers',
      mediaAssetId: params.mediaAssetId !== undefined ? params.mediaAssetId : existing?.mediaAssetId || null,
      imageUrl: resolvedMediaUrl,
      sortOrder: Number(params.sortOrder) || 1,
      visibility: params.visibility,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.sections.set(id, section);
    this.setSectionTranslation(id, 'ar', params.translations.ar.name, params.translations.ar.description);
    this.setSectionTranslation(id, 'en', params.translations.en.name, params.translations.en.description);

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: existing ? 'SECTION_UPDATED' : 'SECTION_CREATED',
      targetType: 'service_section',
      targetId: id,
      metadata: { slug: section.slug, visibility: section.visibility },
      ipAddress: params.ipAddress,
    });
    return section;
  }

  public deleteSection(params: { id: string; adminId: string; ipAddress?: string }): void {
    this.assertAdmin(params.adminId);
    const existing = this.sections.get(params.id);
    if (!existing) {
      throw new DomainError('SECTION_NOT_FOUND', 'Section not found.', 404);
    }
    const hasChildren = Array.from(this.sections.values()).some((s) => s.parentSectionId === params.id);
    if (hasChildren) {
      throw new DomainError(
        'SECTION_HAS_SUBSECTIONS',
        'Cannot delete a section while sub-sections still belong to it. Reassign or delete sub-sections first.',
        409
      );
    }
    const hasServices = Array.from(this.services.values()).some((svc) => svc.sectionId === params.id);
    if (hasServices) {
      throw new DomainError(
        'SECTION_NOT_EMPTY',
        'Cannot delete a section while services are assigned to it. Move or delete its services first.',
        409
      );
    }
    this.sections.delete(params.id);
    this.sectionTranslations.delete(`${params.id}:ar`);
    this.sectionTranslations.delete(`${params.id}:en`);
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'SECTION_DELETED',
      targetType: 'service_section',
      targetId: params.id,
      metadata: { slug: existing.slug },
      ipAddress: params.ipAddress,
    });
  }

  public upsertService(params: {
    id?: string;
    sectionId: string;
    serviceTypeId?: string | null;
    slug: string;
    iconName?: string;
    mediaAssetId?: string | null;
    sortOrder: number;
    visibility: VisibilityStatus;
    imageUrl?: string | null;
    translations: Record<
      Locale,
      { title: string; summary: string; content: string; requirements: string; deliverables: string }
    >;
    adminId: string;
    ipAddress?: string;
  }): Service {
    this.assertAdmin(params.adminId);
    if (!this.sections.has(params.sectionId)) {
      throw new DomainError('SECTION_NOT_FOUND', 'Parent section does not exist.', 404);
    }
    if (params.serviceTypeId && !this.serviceTypes.has(params.serviceTypeId)) {
      throw new DomainError('SERVICE_TYPE_NOT_FOUND', 'Selected service type does not exist.', 404);
    }
    // Enforce zero-pricing policy
    const rawAny = params as unknown as Record<string, unknown>;
    if ('price' in rawAny || 'startingPrice' in rawAny || 'duration' in rawAny) {
      throw new DomainError('PRICING_FORBIDDEN', 'Services cannot define fixed prices or execution durations.', 400);
    }

    const now = new Date().toISOString();
    const id = params.id || generateUuid();
    const existing = this.services.get(id);
    const resolvedMediaUrl = params.mediaAssetId
      ? this.mediaAssets.get(params.mediaAssetId)?.url || params.imageUrl || null
      : params.imageUrl !== undefined
      ? params.imageUrl
      : existing?.imageUrl || null;

    const cleanSlug = params.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || `svc-${id.slice(0, 6)}`;
    const svc: Service = {
      id,
      sectionId: params.sectionId,
      serviceTypeId: params.serviceTypeId !== undefined ? params.serviceTypeId : existing?.serviceTypeId || null,
      slug: cleanSlug,
      iconName: params.iconName?.trim() || existing?.iconName || 'Layers',
      mediaAssetId: params.mediaAssetId !== undefined ? params.mediaAssetId : existing?.mediaAssetId || null,
      sortOrder: Number(params.sortOrder) || 1,
      visibility: params.visibility,
      imageUrl: resolvedMediaUrl,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.services.set(id, svc);
    this.setServiceTranslation(id, 'ar', params.translations.ar);
    this.setServiceTranslation(id, 'en', params.translations.en);

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: existing ? 'SERVICE_UPDATED' : 'SERVICE_CREATED',
      targetType: 'service',
      targetId: id,
      metadata: { slug: svc.slug, sectionId: svc.sectionId, visibility: svc.visibility },
      ipAddress: params.ipAddress,
    });
    return svc;
  }

  public moveServiceToSection(params: {
    serviceId: string;
    targetSectionId: string;
    adminId: string;
    ipAddress?: string;
  }): Service {
    this.assertAdmin(params.adminId);
    const svc = this.services.get(params.serviceId);
    if (!svc) {
      throw new DomainError('SERVICE_NOT_FOUND', 'Service not found.', 404);
    }
    if (!this.sections.has(params.targetSectionId)) {
      throw new DomainError('SECTION_NOT_FOUND', 'Target section does not exist.', 404);
    }
    const previousSectionId = svc.sectionId;
    svc.sectionId = params.targetSectionId;
    svc.updatedAt = new Date().toISOString();
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'SERVICE_MOVED',
      targetType: 'service',
      targetId: svc.id,
      metadata: { fromSectionId: previousSectionId, toSectionId: params.targetSectionId },
      ipAddress: params.ipAddress,
    });
    return svc;
  }

  public deleteService(params: { id: string; adminId: string; ipAddress?: string }): void {
    this.assertAdmin(params.adminId);
    const existing = this.services.get(params.id);
    if (!existing) {
      throw new DomainError('SERVICE_NOT_FOUND', 'Service not found.', 404);
    }
    const referencedByRequests = Array.from(this.requests.values()).some((r) => r.serviceId === params.id);
    if (referencedByRequests) {
      throw new DomainError(
        'SERVICE_IN_USE',
        'Cannot delete a service linked to existing client requests. Archive or hide it instead.',
        409
      );
    }
    this.services.delete(params.id);
    this.serviceTranslations.delete(`${params.id}:ar`);
    this.serviceTranslations.delete(`${params.id}:en`);
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'SERVICE_DELETED',
      targetType: 'service',
      targetId: params.id,
      metadata: { slug: existing.slug },
      ipAddress: params.ipAddress,
    });
  }

  // --------------------------------------------------------------------------
  // Dynamic Request Statuses
  // --------------------------------------------------------------------------
  public listStatuses(includeInactive: boolean = false): Array<
    RequestStatus & { translations: Record<Locale, string> }
  > {
    return Array.from(this.statuses.values())
      .filter((s) => includeInactive || s.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => ({
        ...s,
        translations: {
          ar: this.statusTranslations.get(`${s.id}:ar`)?.label || s.code,
          en: this.statusTranslations.get(`${s.id}:en`)?.label || s.code,
        },
      }));
  }

  public upsertRequestStatus(params: {
    id?: string;
    code: string;
    colorHex: string;
    sortOrder: number;
    isActive: boolean;
    isFinal: boolean;
    isDefaultInitial?: boolean;
    translations: Record<Locale, string>;
    adminId: string;
    ipAddress?: string;
  }): RequestStatus {
    this.assertAdmin(params.adminId);
    if (!/^#[0-9A-Fa-f]{6}$/.test(params.colorHex)) {
      throw new DomainError('INVALID_COLOR_HEX', 'Status color must be a valid 6-digit hex color.', 400);
    }

    const now = new Date().toISOString();
    const id = params.id || generateUuid();
    const existing = this.statuses.get(id);

    if (params.isDefaultInitial) {
      for (const st of this.statuses.values()) {
        if (st.id !== id) st.isDefaultInitial = false;
      }
    }

    const status: RequestStatus = {
      id,
      code: params.code.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_'),
      colorHex: params.colorHex,
      sortOrder: params.sortOrder,
      isActive: params.isActive,
      isFinal: params.isFinal,
      isDefaultInitial: params.isDefaultInitial ?? existing?.isDefaultInitial ?? false,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    this.statuses.set(id, status);
    this.setStatusTranslation(id, 'ar', params.translations.ar);
    this.setStatusTranslation(id, 'en', params.translations.en);

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: existing ? 'STATUS_UPDATED' : 'STATUS_CREATED',
      targetType: 'request_status',
      targetId: id,
      metadata: { code: status.code, isActive: status.isActive, isFinal: status.isFinal },
      ipAddress: params.ipAddress,
    });
    return status;
  }

  private getDefaultInitialStatus(): RequestStatus {
    for (const s of this.statuses.values()) {
      if (s.isDefaultInitial && s.isActive) return s;
    }
    const firstActive = Array.from(this.statuses.values())
      .filter((s) => s.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)[0];
    if (!firstActive) {
      throw new DomainError('NO_ACTIVE_STATUS', 'No active request status configured.', 500);
    }
    return firstActive;
  }

  // --------------------------------------------------------------------------
  // Service Requests & Immutable Status History
  // --------------------------------------------------------------------------
  private nextReferenceNumber(): string {
    this.requestSequence += 1;
    const year = new Date().getUTCFullYear();
    const rand = crypto.randomInt(100, 999);
    return `SND-${year}-${this.requestSequence}${rand}`;
  }

  public createServiceRequest(params: {
    clientId: string;
    serviceId?: string | null;
    title: string;
    description: string;
    initialNote?: string;
  }): {
    request: ServiceRequest;
    historyEntry: RequestStatusHistory;
    conversation: Conversation;
  } {
    const client = this.clients.get(params.clientId);
    if (!client || client.status !== 'active') {
      throw new DomainError('CLIENT_INACTIVE', 'Active client account is required to create a request.', 403);
    }
    if (params.serviceId && !this.services.has(params.serviceId)) {
      throw new DomainError('SERVICE_NOT_FOUND', 'Selected service does not exist.', 404);
    }
    const cleanTitle = params.title.trim();
    const cleanDesc = params.description.trim();
    if (cleanTitle.length < 2 || cleanDesc.length < 5) {
      throw new DomainError('INVALID_REQUEST_INPUT', 'Request title and description are required.', 400);
    }

    const initialStatus = this.getDefaultInitialStatus();
    const now = new Date().toISOString();
    const requestId = generateUuid();

    const request: ServiceRequest = {
      id: requestId,
      referenceNumber: this.nextReferenceNumber(),
      clientId: client.id,
      serviceId: params.serviceId || null,
      statusId: initialStatus.id,
      title: cleanTitle,
      description: cleanDesc,
      createdAt: now,
      updatedAt: now,
    };
    this.requests.set(requestId, request);

    const historyEntry: RequestStatusHistory = {
      id: generateUuid(),
      requestId,
      fromStatusId: null,
      toStatusId: initialStatus.id,
      changedByAdminId: null,
      changedByClientId: client.id,
      note: params.initialNote || 'تم إنشاء الطلب / Request submitted',
      createdAt: now,
    };
    this.statusHistory.push(historyEntry);

    const conversation: Conversation = {
      id: generateUuid(),
      clientId: client.id,
      type: 'request',
      requestId,
      subject: cleanTitle,
      createdAt: now,
      updatedAt: now,
    };
    this.conversations.set(conversation.id, conversation);

    this.appendAuditLog({
      actorType: 'client',
      actorId: client.id,
      action: 'SERVICE_REQUEST_CREATED',
      targetType: 'service_request',
      targetId: requestId,
      metadata: { referenceNumber: request.referenceNumber, serviceId: request.serviceId },
    });

    return { request, historyEntry, conversation };
  }

  public changeRequestStatus(params: {
    requestId: string;
    toStatusId: string;
    adminId: string;
    note?: string;
    ipAddress?: string;
  }): { request: ServiceRequest; historyEntry: RequestStatusHistory } {
    this.assertAdmin(params.adminId);
    const request = this.requests.get(params.requestId);
    if (!request) {
      throw new DomainError('REQUEST_NOT_FOUND', 'Service request not found.', 404);
    }
    const targetStatus = this.statuses.get(params.toStatusId);
    if (!targetStatus || !targetStatus.isActive) {
      throw new DomainError('STATUS_NOT_FOUND_OR_INACTIVE', 'Target status does not exist or is inactive.', 400);
    }

    const fromStatusId = request.statusId;
    const now = new Date().toISOString();

    // Atomic update + immutable history append
    const historyEntry: RequestStatusHistory = {
      id: generateUuid(),
      requestId: request.id,
      fromStatusId,
      toStatusId: targetStatus.id,
      changedByAdminId: params.adminId,
      changedByClientId: null,
      note: (params.note || '').trim(),
      createdAt: now,
    };
    this.statusHistory.push(historyEntry);
    request.statusId = targetStatus.id;
    request.updatedAt = now;

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'REQUEST_STATUS_CHANGED',
      targetType: 'service_request',
      targetId: request.id,
      metadata: {
        referenceNumber: request.referenceNumber,
        fromStatusId,
        toStatusId: targetStatus.id,
      },
      ipAddress: params.ipAddress,
    });

    return { request, historyEntry };
  }

  public updateStatusHistory(): never {
    throw new DomainError('IMMUTABLE_HISTORY_ERROR', 'Request status history records cannot be modified.', 403);
  }

  public deleteStatusHistory(): never {
    throw new DomainError('IMMUTABLE_HISTORY_ERROR', 'Request status history records cannot be deleted.', 403);
  }

  public getRequestForClient(requestId: string, clientId: string): ServiceRequest {
    const req = this.requests.get(requestId);
    if (!req) {
      throw new DomainError('REQUEST_NOT_FOUND', 'Service request not found.', 404);
    }
    if (req.clientId !== clientId) {
      throw new DomainError('FORBIDDEN_CROSS_CLIENT_ACCESS', 'Access denied to another client request.', 403);
    }
    return req;
  }

  public listRequestsForClient(clientId: string): ServiceRequest[] {
    return Array.from(this.requests.values())
      .filter((r) => r.clientId === clientId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public listAllRequestsForAdmin(): ServiceRequest[] {
    return Array.from(this.requests.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getRequestStatusHistory(requestId: string): RequestStatusHistory[] {
    return this.statusHistory
      .filter((h) => h.requestId === requestId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  // --------------------------------------------------------------------------
  // Conversations & Atomic Conversion Transaction
  // --------------------------------------------------------------------------
  public startGeneralConversation(params: {
    clientId: string;
    subject: string;
    initialMessage?: string;
  }): { conversation: Conversation; message: Message | null } {
    const client = this.clients.get(params.clientId);
    if (!client || client.status !== 'active') {
      throw new DomainError('CLIENT_INACTIVE', 'Active client required.', 403);
    }
    const now = new Date().toISOString();
    const conv: Conversation = {
      id: generateUuid(),
      clientId: client.id,
      type: 'general',
      requestId: null,
      subject: params.subject.trim() || 'استفسار عام / General Inquiry',
      createdAt: now,
      updatedAt: now,
    };
    this.conversations.set(conv.id, conv);

    let message: Message | null = null;
    if (params.initialMessage && params.initialMessage.trim()) {
      message = this.sendMessage({
        conversationId: conv.id,
        senderRole: 'client',
        actorId: client.id,
        body: params.initialMessage,
      });
    }
    return { conversation: conv, message };
  }

  public linkConversationToRequest(params: {
    conversationId: string;
    requestId: string;
    adminId: string;
  }): Conversation {
    this.assertAdmin(params.adminId);
    const conv = this.conversations.get(params.conversationId);
    const req = this.requests.get(params.requestId);
    if (!conv || !req) {
      throw new DomainError('NOT_FOUND', 'Conversation or request not found.', 404);
    }
    if (conv.clientId !== req.clientId) {
      throw new DomainError(
        'CROSS_CLIENT_RELATION_ERROR',
        'Cannot link a conversation to a request belonging to another client.',
        403
      );
    }
    conv.requestId = req.id;
    conv.type = 'request';
    conv.updatedAt = new Date().toISOString();
    return conv;
  }

  /**
   * Atomic transaction converting a General Conversation into a Service Request:
   * 1. Create service_request
   * 2. Create initial request_status_history entry
   * 3. Link conversation.requestId = newRequest.id
   * 4. Update conversation.type = 'request'
   * Rolls back completely if any step fails.
   */
  public convertGeneralConversationToRequest(
    params: {
      conversationId: string;
      adminId: string;
      serviceId?: string | null;
      title: string;
      description: string;
      ipAddress?: string;
    },
    testInjectFaultAtStep?: 1 | 2 | 3 | 4
  ): {
    request: ServiceRequest;
    historyEntry: RequestStatusHistory;
    conversation: Conversation;
  } {
    this.assertAdmin(params.adminId);
    const conv = this.conversations.get(params.conversationId);
    if (!conv) {
      throw new DomainError('CONVERSATION_NOT_FOUND', 'Conversation not found.', 404);
    }
    if (conv.type !== 'general' || conv.requestId !== null) {
      throw new DomainError('CONVERSATION_ALREADY_LINKED', 'Only unlinked general conversations can be converted.', 409);
    }
    if (params.serviceId && !this.services.has(params.serviceId)) {
      throw new DomainError('SERVICE_NOT_FOUND', 'Selected service does not exist.', 404);
    }

    // Snapshot state for atomic rollback
    const snapshotRequests = new Map(this.requests);
    const snapshotHistory = [...this.statusHistory];
    const snapshotConv = { ...conv };
    const snapshotAudit = [...this.auditLogs];
    const snapshotSeq = this.requestSequence;

    try {
      const initialStatus = this.getDefaultInitialStatus();
      const now = new Date().toISOString();
      const requestId = generateUuid();

      // Step 1: Create Request
      if (testInjectFaultAtStep === 1) throw new Error('INJECTED_FAULT_STEP_1');
      const request: ServiceRequest = {
        id: requestId,
        referenceNumber: this.nextReferenceNumber(),
        clientId: conv.clientId,
        serviceId: params.serviceId || null,
        statusId: initialStatus.id,
        title: params.title.trim(),
        description: params.description.trim(),
        createdAt: now,
        updatedAt: now,
      };
      if (request.title.length < 2) {
        throw new DomainError('INVALID_REQUEST_INPUT', 'Title must be at least 2 characters.', 400);
      }
      this.requests.set(requestId, request);

      // Step 2: Create initial status history
      if (testInjectFaultAtStep === 2) throw new Error('INJECTED_FAULT_STEP_2');
      const historyEntry: RequestStatusHistory = {
        id: generateUuid(),
        requestId,
        fromStatusId: null,
        toStatusId: initialStatus.id,
        changedByAdminId: params.adminId,
        changedByClientId: null,
        note: 'تم تحويل الاستفسار العام إلى طلب رسمي / Converted from general inquiry',
        createdAt: now,
      };
      this.statusHistory.push(historyEntry);

      // Step 3: Link conversation to request (composite client check)
      if (testInjectFaultAtStep === 3) throw new Error('INJECTED_FAULT_STEP_3');
      if (conv.clientId !== request.clientId) {
        throw new DomainError('CROSS_CLIENT_RELATION_ERROR', 'Client mismatch during conversion.', 403);
      }
      conv.requestId = requestId;

      // Step 4: Update conversation type
      if (testInjectFaultAtStep === 4) throw new Error('INJECTED_FAULT_STEP_4');
      conv.type = 'request';
      conv.subject = request.title;
      conv.updatedAt = now;

      this.appendAuditLog({
        actorType: 'admin',
        actorId: params.adminId,
        action: 'CONVERSATION_CONVERTED_TO_REQUEST',
        targetType: 'service_request',
        targetId: requestId,
        metadata: { conversationId: conv.id, referenceNumber: request.referenceNumber },
        ipAddress: params.ipAddress,
      });

      return { request, historyEntry, conversation: conv };
    } catch (err) {
      // Full transactional rollback
      this.requests = snapshotRequests;
      this.statusHistory = snapshotHistory;
      this.conversations.set(conv.id, snapshotConv);
      this.auditLogs = snapshotAudit;
      this.requestSequence = snapshotSeq;
      throw err;
    }
  }

  public sendMessage(params: {
    conversationId: string;
    senderRole: SenderRole;
    actorId: string;
    body: string;
  }): Message {
    const conv = this.conversations.get(params.conversationId);
    if (!conv) {
      throw new DomainError('CONVERSATION_NOT_FOUND', 'Conversation not found.', 404);
    }
    const cleanBody = params.body.trim();
    if (!cleanBody) {
      throw new DomainError('EMPTY_MESSAGE', 'Message body cannot be empty.', 400);
    }

    if (params.senderRole === 'client') {
      if (conv.clientId !== params.actorId) {
        throw new DomainError('FORBIDDEN_CROSS_CLIENT_ACCESS', 'Cannot send message to another client conversation.', 403);
      }
    } else {
      this.assertAdmin(params.actorId);
    }

    const now = new Date().toISOString();
    const message: Message = {
      id: generateUuid(),
      conversationId: conv.id,
      clientId: conv.clientId,
      senderRole: params.senderRole,
      senderClientId: params.senderRole === 'client' ? params.actorId : null,
      senderAdminId: params.senderRole === 'admin' ? params.actorId : null,
      body: cleanBody,
      createdAt: now,
    };
    this.messages.push(message);
    conv.updatedAt = now;
    return message;
  }

  public getConversationForActor(conversationId: string, actor: { role: 'client' | 'admin'; id: string }): {
    conversation: Conversation;
    messages: Message[];
  } {
    const conv = this.conversations.get(conversationId);
    if (!conv) {
      throw new DomainError('CONVERSATION_NOT_FOUND', 'Conversation not found.', 404);
    }
    if (actor.role === 'client' && conv.clientId !== actor.id) {
      throw new DomainError('FORBIDDEN_CROSS_CLIENT_ACCESS', 'Cannot access another client conversation.', 403);
    }
    if (actor.role === 'admin') {
      this.assertAdmin(actor.id);
    }
    return {
      conversation: conv,
      messages: this.messages.filter((m) => m.conversationId === conv.id),
    };
  }

  public listConversationsForClient(clientId: string): Conversation[] {
    return Array.from(this.conversations.values())
      .filter((c) => c.clientId === clientId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public listAllConversationsForAdmin(): Conversation[] {
    return Array.from(this.conversations.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getConversationMessages(conversationId: string): Message[] {
    return this.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  // --------------------------------------------------------------------------
  // Private Files Vault ("ملفاتي") & Quota / Signed Download Authorization
  // --------------------------------------------------------------------------
  public getTotalStorageUsedBytes(): number {
    let total = 0;
    for (const f of this.files.values()) {
      total += f.sizeBytes;
    }
    return total;
  }

  public uploadFile(params: {
    clientId: string;
    requestId?: string | null;
    conversationId?: string | null;
    messageId?: string | null;
    originalName: string;
    mimeType: string;
    contentBuffer: Buffer;
    uploadedByClientId?: string | null;
    uploadedByAdminId?: string | null;
  }): StoredFile {
    // 1. Strict Uploader XOR invariant
    const hasClientUploader = Boolean(params.uploadedByClientId);
    const hasAdminUploader = Boolean(params.uploadedByAdminId);
    if (hasClientUploader === hasAdminUploader) {
      throw new DomainError(
        'INVALID_UPLOADER_INVARIANT',
        'File upload must specify exactly one uploader: either client OR admin.',
        400
      );
    }
    if (hasClientUploader && params.uploadedByClientId !== params.clientId) {
      throw new DomainError('FORBIDDEN_CROSS_CLIENT_ACCESS', 'Client uploader does not match target client.', 403);
    }
    if (hasAdminUploader && params.uploadedByAdminId) {
      this.assertAdmin(params.uploadedByAdminId);
    }

    const client = this.clients.get(params.clientId);
    if (!client) {
      throw new DomainError('CLIENT_NOT_FOUND', 'Target client not found.', 404);
    }

    // 2. Context & Composite Ownership verification
    if (!params.requestId && !params.conversationId) {
      throw new DomainError('MISSING_FILE_CONTEXT', 'File must be attached to a request or conversation.', 400);
    }
    if (params.requestId) {
      const req = this.requests.get(params.requestId);
      if (!req) throw new DomainError('REQUEST_NOT_FOUND', 'Target request not found.', 404);
      if (req.clientId !== params.clientId) {
        throw new DomainError('CROSS_CLIENT_RELATION_ERROR', 'Cannot attach file to another client request.', 403);
      }
    }
    if (params.conversationId) {
      const conv = this.conversations.get(params.conversationId);
      if (!conv) throw new DomainError('CONVERSATION_NOT_FOUND', 'Target conversation not found.', 404);
      if (conv.clientId !== params.clientId) {
        throw new DomainError('CROSS_CLIENT_RELATION_ERROR', 'Cannot attach file to another client conversation.', 403);
      }
    }

    // 3. Extension & Storage Quota checks
    const ext = (params.originalName.split('.').pop() || '').toLowerCase();
    const archiveExts = new Set(['zip', 'rar', '7z', 'tar', 'gz']);
    if (archiveExts.has(ext) && !this.settings.allowArchives) {
      throw new DomainError('ARCHIVES_DISABLED', 'Archive uploads are currently disabled by administrator.', 400);
    }
    if (!this.settings.allowedExtensions.includes(ext)) {
      throw new DomainError('UNSUPPORTED_FILE_TYPE', `File extension .${ext || 'unknown'} is not permitted.`, 400);
    }

    const sizeBytes = params.contentBuffer.byteLength;
    if (sizeBytes <= 0) {
      throw new DomainError('EMPTY_FILE', 'Empty files cannot be uploaded.', 400);
    }
    const maxFileBytes = this.settings.maxFileSizeMb * 1024 * 1024;
    if (sizeBytes > maxFileBytes) {
      throw new DomainError('FILE_TOO_LARGE', `File exceeds max allowed size (${this.settings.maxFileSizeMb} MB).`, 413);
    }
    const maxTotalBytes = this.settings.maxTotalStorageMb * 1024 * 1024;
    if (this.getTotalStorageUsedBytes() + sizeBytes > maxTotalBytes) {
      throw new DomainError(
        'STORAGE_QUOTA_EXCEEDED',
        'Platform storage quota reached. Existing files remain intact, but new uploads are paused.',
        507
      );
    }

    const fileId = generateUuid();
    const safeBasename = params.originalName.replace(/[^a-zA-Z0-9._\u0600-\u06FF-]/g, '_');
    const objectStorageKey = `private/clients/${params.clientId}/${fileId}/${safeBasename}`;

    const file: StoredFile = {
      id: fileId,
      clientId: params.clientId,
      requestId: params.requestId || null,
      conversationId: params.conversationId || null,
      messageId: params.messageId || null,
      originalName: params.originalName,
      mimeType: params.mimeType || 'application/octet-stream',
      sizeBytes,
      objectStorageKey,
      sha256Checksum: computeSha256Hex(params.contentBuffer),
      uploadedByClientId: params.uploadedByClientId || null,
      uploadedByAdminId: params.uploadedByAdminId || null,
      createdAt: new Date().toISOString(),
    };

    this.files.set(fileId, file);
    this.fileBlobs.set(fileId, Buffer.from(params.contentBuffer));

    this.appendAuditLog({
      actorType: hasAdminUploader ? 'admin' : 'client',
      actorId: params.uploadedByAdminId || params.uploadedByClientId || null,
      action: 'FILE_UPLOADED',
      targetType: 'file',
      targetId: fileId,
      metadata: { clientId: params.clientId, requestId: file.requestId, sizeBytes },
    });

    return file;
  }

  public issueTemporaryFileDownloadToken(params: {
    fileId: string;
    actorType: 'client' | 'admin';
    actorId: string;
  }): { token: string; expiresInSeconds: number } {
    const file = this.files.get(params.fileId);
    if (!file) {
      throw new DomainError('FILE_NOT_FOUND', 'File not found.', 404);
    }
    this.verifyFileAccess(file, params.actorType, params.actorId);
    const token = createSignedDownloadToken(
      { fileId: file.id, actorType: params.actorType, actorId: params.actorId },
      this.signingSecret,
      60
    );
    return { token, expiresInSeconds: 60 };
  }

  public authorizeAndReadFileByToken(params: {
    fileId: string;
    token: string;
    actorType: 'client' | 'admin';
    actorId: string;
  }): { file: StoredFile; buffer: Buffer } {
    const payload = verifySignedDownloadToken(params.token, this.signingSecret);
    if (!payload || payload.fileId !== params.fileId || payload.actorId !== params.actorId || payload.actorType !== params.actorType) {
      throw new DomainError('INVALID_OR_EXPIRED_DOWNLOAD_TOKEN', 'Temporary download link is invalid or expired.', 403);
    }
    const file = this.files.get(params.fileId);
    if (!file) {
      throw new DomainError('FILE_NOT_FOUND', 'File not found.', 404);
    }
    this.verifyFileAccess(file, params.actorType, params.actorId);
    const buffer = this.fileBlobs.get(file.id);
    if (!buffer) {
      throw new DomainError('FILE_BLOB_MISSING', 'File payload unavailable.', 500);
    }
    return { file, buffer };
  }

  private verifyFileAccess(file: StoredFile, actorType: 'client' | 'admin', actorId: string): void {
    if (actorType === 'admin') {
      this.assertAdmin(actorId);
      return;
    }
    if (file.clientId !== actorId) {
      throw new DomainError('FORBIDDEN_CROSS_CLIENT_ACCESS', 'You do not have permission to access this file.', 403);
    }
    if (file.requestId) {
      const req = this.requests.get(file.requestId);
      if (!req || req.clientId !== actorId) {
        throw new DomainError('FORBIDDEN_CROSS_CLIENT_ACCESS', 'Request ownership verification failed.', 403);
      }
    }
    if (file.conversationId) {
      const conv = this.conversations.get(file.conversationId);
      if (!conv || conv.clientId !== actorId) {
        throw new DomainError('FORBIDDEN_CROSS_CLIENT_ACCESS', 'Conversation ownership verification failed.', 403);
      }
    }
  }

  public listFilesForClient(clientId: string): StoredFile[] {
    return Array.from(this.files.values())
      .filter((f) => f.clientId === clientId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public listAllFilesForAdmin(): StoredFile[] {
    return Array.from(this.files.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // --------------------------------------------------------------------------
  // Client Notifications (Derived from status changes, admin replies & files)
  // --------------------------------------------------------------------------
  public listNotificationsForClient(clientId: string): ClientNotification[] {
    const clientRequests = this.listRequestsForClient(clientId);
    const reqMap = new Map(clientRequests.map((r) => [r.id, r]));
    const notifications: ClientNotification[] = [];

    for (const h of this.statusHistory) {
      const req = reqMap.get(h.requestId);
      if (!req || !h.changedByAdminId) continue;
      const toStatusAr = this.statusTranslations.get(`${h.toStatusId}:ar`)?.label || '';
      const toStatusEn = this.statusTranslations.get(`${h.toStatusId}:en`)?.label || '';
      notifications.push({
        id: `notif-hist-${h.id}`,
        clientId,
        kind: 'status_change',
        requestId: req.id,
        conversationId: null,
        titleAr: `تحديث حالة الطلب ${req.referenceNumber}`,
        titleEn: `Status Update: ${req.referenceNumber}`,
        bodyAr: `أصبحت حالة الطلب "${req.title}": ${toStatusAr}`,
        bodyEn: `Request "${req.title}" is now: ${toStatusEn}`,
        createdAt: h.createdAt,
      });
    }

    for (const msg of this.messages) {
      if (msg.clientId === clientId && msg.senderRole === 'admin') {
        notifications.push({
          id: `notif-msg-${msg.id}`,
          clientId,
          kind: 'admin_message',
          requestId: this.conversations.get(msg.conversationId)?.requestId || null,
          conversationId: msg.conversationId,
          titleAr: 'رسالة جديدة من الإدارة',
          titleEn: 'New Reply from Administration',
          bodyAr: msg.body.slice(0, 120),
          bodyEn: msg.body.slice(0, 120),
          createdAt: msg.createdAt,
        });
      }
    }

    for (const f of this.files.values()) {
      if (f.clientId === clientId && f.uploadedByAdminId) {
        notifications.push({
          id: `notif-file-${f.id}`,
          clientId,
          kind: 'file_received',
          requestId: f.requestId,
          conversationId: f.conversationId,
          titleAr: 'تم رفع ملف جديد لحسابك',
          titleEn: 'New File Uploaded to Your Workspace',
          bodyAr: f.originalName,
          bodyEn: f.originalName,
          createdAt: f.createdAt,
        });
      }
    }

    return notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // --------------------------------------------------------------------------
  // CMS Media Library, Pages, Page Sections, Bilingual Texts & Brand Identity
  // --------------------------------------------------------------------------
  public listMediaAssets(category?: MediaCategory): MediaAsset[] {
    return Array.from(this.mediaAssets.values())
      .filter((m) => !category || m.category === category)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public uploadMediaAsset(params: {
    category: MediaCategory;
    title: string;
    originalName: string;
    mimeType: string;
    contentBuffer: Buffer;
    altTextAr: string;
    altTextEn: string;
    adminId: string;
    ipAddress?: string;
  }): MediaAsset {
    this.assertAdmin(params.adminId);
    const allowedMime = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    const normalizedMime = params.mimeType.toLowerCase();
    if (!allowedMime.has(normalizedMime)) {
      throw new DomainError(
        'UNSUPPORTED_IMAGE_FORMAT',
        'Only raster images (PNG, JPEG, WebP) are permitted in the media library.',
        400
      );
    }
    const sizeBytes = params.contentBuffer.byteLength;
    if (sizeBytes <= 0) {
      throw new DomainError('EMPTY_FILE', 'Uploaded image cannot be empty.', 400);
    }
    const maxBytes = this.settings.maxFileSizeMb * 1024 * 1024;
    if (sizeBytes > maxBytes) {
      throw new DomainError('FILE_TOO_LARGE', `Image exceeds max size (${this.settings.maxFileSizeMb} MB).`, 413);
    }

    const id = generateUuid();
    const now = new Date().toISOString();
    const safeName = params.originalName.replace(/[^a-zA-Z0-9._\u0600-\u06FF-]/g, '_');
    const url = `/api/media/${id}`;
    const asset: MediaAsset = {
      id,
      category: params.category,
      title: params.title.trim() || safeName,
      originalName: params.originalName,
      mimeType: normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime,
      sizeBytes,
      objectStorageKey: `public/media/${params.category}/${id}/${safeName}`,
      sha256Checksum: computeSha256Hex(params.contentBuffer),
      url,
      altText: {
        ar: params.altTextAr.trim() || params.title.trim() || safeName,
        en: params.altTextEn.trim() || params.title.trim() || safeName,
      },
      isSystemProtected: false,
      uploadedByAdminId: params.adminId,
      createdAt: now,
      updatedAt: now,
    };

    this.mediaAssets.set(id, asset);
    this.mediaBlobs.set(id, Buffer.from(params.contentBuffer));

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'MEDIA_ASSET_UPLOADED',
      targetType: 'media_asset',
      targetId: id,
      metadata: { category: asset.category, sizeBytes: asset.sizeBytes },
      ipAddress: params.ipAddress,
    });
    return asset;
  }

  public updateMediaAsset(params: {
    id: string;
    title?: string;
    category?: MediaCategory;
    altTextAr?: string;
    altTextEn?: string;
    adminId: string;
    ipAddress?: string;
  }): MediaAsset {
    this.assertAdmin(params.adminId);
    const asset = this.mediaAssets.get(params.id);
    if (!asset) {
      throw new DomainError('MEDIA_NOT_FOUND', 'Media asset not found.', 404);
    }
    if (params.title !== undefined) asset.title = params.title.trim();
    if (params.category !== undefined) asset.category = params.category;
    if (params.altTextAr !== undefined) asset.altText = { ...asset.altText, ar: params.altTextAr.trim() };
    if (params.altTextEn !== undefined) asset.altText = { ...asset.altText, en: params.altTextEn.trim() };
    asset.updatedAt = new Date().toISOString();

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'MEDIA_ASSET_UPDATED',
      targetType: 'media_asset',
      targetId: asset.id,
      metadata: { category: asset.category },
      ipAddress: params.ipAddress,
    });
    return asset;
  }

  public replaceMediaAssetBinary(params: {
    id: string;
    originalName: string;
    mimeType: string;
    contentBuffer: Buffer;
    adminId: string;
    ipAddress?: string;
  }): MediaAsset {
    this.assertAdmin(params.adminId);
    const asset = this.mediaAssets.get(params.id);
    if (!asset) {
      throw new DomainError('MEDIA_NOT_FOUND', 'Media asset not found.', 404);
    }
    const allowedMime = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    const normalizedMime = params.mimeType.toLowerCase();
    if (!allowedMime.has(normalizedMime)) {
      throw new DomainError('UNSUPPORTED_IMAGE_FORMAT', 'Only PNG, JPEG, and WebP images are permitted.', 400);
    }
    if (params.contentBuffer.byteLength <= 0) {
      throw new DomainError('EMPTY_FILE', 'Image cannot be empty.', 400);
    }
    const maxBytes = this.settings.maxFileSizeMb * 1024 * 1024;
    if (params.contentBuffer.byteLength > maxBytes) {
      throw new DomainError('FILE_TOO_LARGE', `Image exceeds max size (${this.settings.maxFileSizeMb} MB).`, 413);
    }

    const versionedUrl = `/api/media/${asset.id}?v=${Date.now()}`;
    asset.originalName = params.originalName;
    asset.mimeType = normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime;
    asset.sizeBytes = params.contentBuffer.byteLength;
    asset.sha256Checksum = computeSha256Hex(params.contentBuffer);
    asset.url = versionedUrl;
    asset.updatedAt = new Date().toISOString();
    this.mediaBlobs.set(asset.id, Buffer.from(params.contentBuffer));

    // Propagate updated URL to referencing entities
    for (const sec of this.sections.values()) {
      if (sec.mediaAssetId === asset.id) sec.imageUrl = versionedUrl;
    }
    for (const st of this.serviceTypes.values()) {
      if (st.mediaAssetId === asset.id) st.imageUrl = versionedUrl;
    }
    for (const svc of this.services.values()) {
      if (svc.mediaAssetId === asset.id) svc.imageUrl = versionedUrl;
    }
    for (const ps of this.cmsPageSections.values()) {
      if (ps.mediaAssetId === asset.id) ps.imageUrl = versionedUrl;
    }
    if (this.brandIdentity.logoMediaId === asset.id) {
      this.brandIdentity.logoUrl = versionedUrl;
    }
    if (this.brandIdentity.heroBackgroundMediaId === asset.id) {
      this.brandIdentity.heroBackgroundUrl = versionedUrl;
    }

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'MEDIA_ASSET_REPLACED',
      targetType: 'media_asset',
      targetId: asset.id,
      metadata: { sizeBytes: asset.sizeBytes },
      ipAddress: params.ipAddress,
    });
    return asset;
  }

  public deleteMediaAsset(params: { id: string; adminId: string; ipAddress?: string }): void {
    this.assertAdmin(params.adminId);
    const asset = this.mediaAssets.get(params.id);
    if (!asset) {
      throw new DomainError('MEDIA_NOT_FOUND', 'Media asset not found.', 404);
    }
    if (asset.isSystemProtected) {
      throw new DomainError(
        'MEDIA_SYSTEM_PROTECTED',
        'Core platform media cannot be deleted, but you can replace its image.',
        409
      );
    }
    this.mediaAssets.delete(params.id);
    this.mediaBlobs.delete(params.id);

    for (const sec of this.sections.values()) {
      if (sec.mediaAssetId === params.id) {
        sec.mediaAssetId = null;
        sec.imageUrl = null;
      }
    }
    for (const st of this.serviceTypes.values()) {
      if (st.mediaAssetId === params.id) {
        st.mediaAssetId = null;
        st.imageUrl = null;
      }
    }
    for (const svc of this.services.values()) {
      if (svc.mediaAssetId === params.id) {
        svc.mediaAssetId = null;
        svc.imageUrl = null;
      }
    }
    for (const ps of this.cmsPageSections.values()) {
      if (ps.mediaAssetId === params.id) {
        ps.mediaAssetId = null;
        ps.imageUrl = null;
      }
    }
    if (this.brandIdentity.logoMediaId === params.id) {
      this.brandIdentity.logoMediaId = null;
      this.brandIdentity.logoUrl = null;
    }
    if (this.brandIdentity.heroBackgroundMediaId === params.id) {
      this.brandIdentity.heroBackgroundMediaId = null;
    }

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'MEDIA_ASSET_DELETED',
      targetType: 'media_asset',
      targetId: params.id,
      metadata: { title: asset.title },
      ipAddress: params.ipAddress,
    });
  }

  public readMediaBlob(id: string): { asset: MediaAsset; buffer: Buffer } | null {
    const asset = this.mediaAssets.get(id);
    const buffer = this.mediaBlobs.get(id);
    if (!asset || !buffer) return null;
    return { asset, buffer };
  }

  public listCmsPages(includeHidden: boolean = false): CmsPage[] {
    return Array.from(this.cmsPages.values())
      .filter((p) => includeHidden || p.isVisible)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  public upsertCmsPage(params: {
    id?: string;
    slug: string;
    isVisible: boolean;
    sortOrder: number;
    translations: Record<Locale, { title: string; subtitle: string; seoDescription: string }>;
    adminId: string;
    ipAddress?: string;
  }): CmsPage {
    this.assertAdmin(params.adminId);
    const now = new Date().toISOString();
    const id = params.id || generateUuid();
    const existing = this.cmsPages.get(id);
    const cleanSlug = params.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || `page-${id.slice(0, 6)}`;

    const page: CmsPage = {
      id,
      slug: existing?.isCoreProtected ? existing.slug : cleanSlug,
      isCoreProtected: existing?.isCoreProtected || false,
      isVisible: existing?.isCoreProtected ? true : params.isVisible,
      sortOrder: Number(params.sortOrder) || 1,
      translations: {
        ar: { ...params.translations.ar },
        en: { ...params.translations.en },
      },
      updatedAt: now,
    };
    this.cmsPages.set(id, page);

    if (page.slug === 'services' || page.slug === 'contact') {
      const titleKey = page.slug === 'services' ? 'services.catalogTitle' : 'contact.title';
      const subKey = page.slug === 'services' ? 'services.catalogSubtitle' : 'contact.subtitle';
      const group: CmsTextGroup = page.slug === 'services' ? 'services' : 'contact';
      const tCur = this.cmsTexts.get(titleKey);
      this.cmsTexts.set(titleKey, {
        key: titleKey,
        group,
        description: tCur?.description || titleKey,
        ar: page.translations.ar.title,
        en: page.translations.en.title,
        updatedAt: now,
      });
      const sCur = this.cmsTexts.get(subKey);
      this.cmsTexts.set(subKey, {
        key: subKey,
        group,
        description: sCur?.description || subKey,
        ar: page.translations.ar.subtitle,
        en: page.translations.en.subtitle,
        updatedAt: now,
      });
    }

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: existing ? 'CMS_PAGE_UPDATED' : 'CMS_PAGE_CREATED',
      targetType: 'cms_page',
      targetId: id,
      metadata: { slug: page.slug, isVisible: page.isVisible },
      ipAddress: params.ipAddress,
    });
    return page;
  }

  public deleteCmsPage(params: { id: string; adminId: string; ipAddress?: string }): void {
    this.assertAdmin(params.adminId);
    const page = this.cmsPages.get(params.id);
    if (!page) {
      throw new DomainError('PAGE_NOT_FOUND', 'Page not found.', 404);
    }
    if (page.isCoreProtected) {
      throw new DomainError('CORE_PAGE_PROTECTED', 'Core platform pages cannot be deleted.', 409);
    }
    this.cmsPages.delete(params.id);
    for (const sec of Array.from(this.cmsPageSections.values())) {
      if (sec.pageId === params.id) {
        this.cmsPageSections.delete(sec.id);
      }
    }
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'CMS_PAGE_DELETED',
      targetType: 'cms_page',
      targetId: params.id,
      metadata: { slug: page.slug },
      ipAddress: params.ipAddress,
    });
  }

  public listCmsPageSections(pageId?: string, includeHidden: boolean = false): CmsPageSection[] {
    return Array.from(this.cmsPageSections.values())
      .filter((s) => (!pageId || s.pageId === pageId) && (includeHidden || s.isVisible))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  public upsertCmsPageSection(params: {
    id?: string;
    pageId: string;
    sectionKey: string;
    sectionType: CmsPageSectionType;
    isVisible: boolean;
    sortOrder: number;
    mediaAssetId?: string | null;
    imageUrl?: string | null;
    translations: Record<Locale, { title: string; subtitle: string; body: string; ctaLabel: string }>;
    adminId: string;
    ipAddress?: string;
  }): CmsPageSection {
    this.assertAdmin(params.adminId);
    if (!this.cmsPages.has(params.pageId)) {
      throw new DomainError('PAGE_NOT_FOUND', 'Target page not found.', 404);
    }
    const now = new Date().toISOString();
    const id = params.id || generateUuid();
    const existing = this.cmsPageSections.get(id);
    const resolvedMediaUrl = params.mediaAssetId
      ? this.mediaAssets.get(params.mediaAssetId)?.url || params.imageUrl || null
      : params.imageUrl !== undefined
      ? params.imageUrl
      : existing?.imageUrl || null;

    const section: CmsPageSection = {
      id,
      pageId: params.pageId,
      sectionKey:
        existing?.isCoreProtected
          ? existing.sectionKey
          : params.sectionKey.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_') || `block_${id.slice(0, 6)}`,
      sectionType: params.sectionType,
      isCoreProtected: existing?.isCoreProtected || false,
      isVisible: params.isVisible,
      sortOrder: Number(params.sortOrder) || 1,
      mediaAssetId: params.mediaAssetId !== undefined ? params.mediaAssetId : existing?.mediaAssetId || null,
      imageUrl: resolvedMediaUrl,
      translations: {
        ar: { ...params.translations.ar },
        en: { ...params.translations.en },
      },
      updatedAt: now,
    };
    this.cmsPageSections.set(id, section);

    if (section.sectionKey === 'home_hero') {
      const heroMap: Array<{ key: string; group: CmsTextGroup; ar: string; en: string }> = [
        { key: 'hero.headline', group: 'hero', ar: section.translations.ar.title, en: section.translations.en.title },
        { key: 'hero.eyebrow', group: 'hero', ar: section.translations.ar.subtitle, en: section.translations.en.subtitle },
        { key: 'hero.description', group: 'hero', ar: section.translations.ar.body, en: section.translations.en.body },
        { key: 'buttons.heroPrimary', group: 'buttons', ar: section.translations.ar.ctaLabel, en: section.translations.en.ctaLabel },
      ];
      for (const h of heroMap) {
        const cur = this.cmsTexts.get(h.key);
        this.cmsTexts.set(h.key, {
          key: h.key,
          group: cur?.group || h.group,
          description: cur?.description || h.key,
          ar: h.ar,
          en: h.en,
          updatedAt: now,
        });
      }
    }

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: existing ? 'CMS_PAGE_SECTION_UPDATED' : 'CMS_PAGE_SECTION_CREATED',
      targetType: 'cms_page_section',
      targetId: id,
      metadata: { pageId: section.pageId, sectionKey: section.sectionKey, isVisible: section.isVisible },
      ipAddress: params.ipAddress,
    });
    return section;
  }

  public reorderCmsPageSections(params: {
    pageId: string;
    orderedSectionIds: string[];
    adminId: string;
    ipAddress?: string;
  }): CmsPageSection[] {
    this.assertAdmin(params.adminId);
    if (!this.cmsPages.has(params.pageId)) {
      throw new DomainError('PAGE_NOT_FOUND', 'Target page not found.', 404);
    }
    const now = new Date().toISOString();
    params.orderedSectionIds.forEach((secId, idx) => {
      const sec = this.cmsPageSections.get(secId);
      if (sec && sec.pageId === params.pageId) {
        sec.sortOrder = idx + 1;
        sec.updatedAt = now;
      }
    });
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'CMS_PAGE_SECTIONS_REORDERED',
      targetType: 'cms_page',
      targetId: params.pageId,
      metadata: { count: params.orderedSectionIds.length },
      ipAddress: params.ipAddress,
    });
    return this.listCmsPageSections(params.pageId, true);
  }

  public deleteCmsPageSection(params: { id: string; adminId: string; ipAddress?: string }): void {
    this.assertAdmin(params.adminId);
    const sec = this.cmsPageSections.get(params.id);
    if (!sec) {
      throw new DomainError('PAGE_SECTION_NOT_FOUND', 'Page section not found.', 404);
    }
    if (sec.isCoreProtected) {
      throw new DomainError(
        'CORE_SECTION_PROTECTED',
        'Core page sections cannot be deleted; you can hide or edit them instead.',
        409
      );
    }
    this.cmsPageSections.delete(params.id);
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'CMS_PAGE_SECTION_DELETED',
      targetType: 'cms_page_section',
      targetId: params.id,
      metadata: { sectionKey: sec.sectionKey },
      ipAddress: params.ipAddress,
    });
  }

  public listCmsTexts(group?: CmsTextGroup): CmsTextEntry[] {
    return Array.from(this.cmsTexts.values())
      .filter((t) => !group || t.group === group)
      .sort((a, b) => a.key.localeCompare(b.key));
  }

  /**
   * Updates one language independently (if locale + value provided) or explicit ar/en fields,
   * guaranteeing edits to Arabic never mutate English and vice versa.
   */
  public upsertCmsText(params: {
    key: string;
    group?: CmsTextGroup;
    description?: string;
    locale?: Locale;
    value?: string;
    ar?: string;
    en?: string;
    adminId: string;
    ipAddress?: string;
  }): CmsTextEntry {
    this.assertAdmin(params.adminId);
    const cleanKey = params.key.trim();
    if (!cleanKey) {
      throw new DomainError('INVALID_TEXT_KEY', 'Text key is required.', 400);
    }
    const existing = this.cmsTexts.get(cleanKey);
    const now = new Date().toISOString();

    let nextAr = existing?.ar ?? '';
    let nextEn = existing?.en ?? '';

    if (params.locale === 'ar' && params.value !== undefined) {
      nextAr = params.value;
    } else if (params.locale === 'en' && params.value !== undefined) {
      nextEn = params.value;
    } else {
      if (params.ar !== undefined) nextAr = params.ar;
      if (params.en !== undefined) nextEn = params.en;
    }

    const entry: CmsTextEntry = {
      key: cleanKey,
      group: params.group || existing?.group || 'hero',
      description: params.description !== undefined ? params.description : existing?.description || cleanKey,
      ar: nextAr,
      en: nextEn,
      updatedAt: now,
    };
    this.cmsTexts.set(cleanKey, entry);

    if (
      cleanKey === 'hero.headline' ||
      cleanKey === 'hero.eyebrow' ||
      cleanKey === 'hero.description' ||
      cleanKey === 'buttons.heroPrimary'
    ) {
      const homeHero = Array.from(this.cmsPageSections.values()).find((s) => s.sectionKey === 'home_hero');
      if (homeHero) {
        const updateAr = params.locale === 'ar' || (params.locale === undefined && params.ar !== undefined);
        const updateEn = params.locale === 'en' || (params.locale === undefined && params.en !== undefined);
        const field =
          cleanKey === 'hero.headline'
            ? 'title'
            : cleanKey === 'hero.eyebrow'
            ? 'subtitle'
            : cleanKey === 'hero.description'
            ? 'body'
            : 'ctaLabel';
        if (updateAr) {
          homeHero.translations.ar[field] = entry.ar;
        }
        if (updateEn) {
          homeHero.translations.en[field] = entry.en;
        }
        homeHero.updatedAt = now;
      }
    }

    if (
      cleanKey === 'services.catalogTitle' ||
      cleanKey === 'services.catalogSubtitle' ||
      cleanKey === 'contact.title' ||
      cleanKey === 'contact.subtitle'
    ) {
      const targetSlug = cleanKey.startsWith('services.') ? 'services' : 'contact';
      const targetPage = Array.from(this.cmsPages.values()).find((p) => p.slug === targetSlug);
      if (targetPage) {
        const updateAr = params.locale === 'ar' || (params.locale === undefined && params.ar !== undefined);
        const updateEn = params.locale === 'en' || (params.locale === undefined && params.en !== undefined);
        const field = cleanKey.endsWith('Title') || cleanKey.endsWith('.title') ? 'title' : 'subtitle';
        if (updateAr) targetPage.translations.ar[field] = entry.ar;
        if (updateEn) targetPage.translations.en[field] = entry.en;
        targetPage.updatedAt = now;
      }
    }

    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'CMS_TEXT_UPDATED',
      targetType: 'cms_text',
      targetId: cleanKey,
      metadata: { group: entry.group, locale: params.locale || 'both' },
      ipAddress: params.ipAddress,
    });
    return entry;
  }

  public bulkUpdateCmsTexts(params: {
    updates: Array<{
      key: string;
      group?: CmsTextGroup;
      description?: string;
      locale?: Locale;
      value?: string;
      ar?: string;
      en?: string;
    }>;
    adminId: string;
    ipAddress?: string;
  }): CmsTextEntry[] {
    this.assertAdmin(params.adminId);
    const updated: CmsTextEntry[] = [];
    for (const item of params.updates) {
      updated.push(
        this.upsertCmsText({
          ...item,
          adminId: params.adminId,
          ipAddress: params.ipAddress,
        })
      );
    }
    return updated;
  }

  public getBrandIdentity(): BrandIdentity {
    return { ...this.brandIdentity };
  }

  public updateBrandIdentity(params: {
    updates: Partial<Omit<BrandIdentity, 'updatedAt'>>;
    adminId: string;
    ipAddress?: string;
  }): BrandIdentity {
    this.assertAdmin(params.adminId);
    const colorFields: Array<keyof Pick<BrandIdentity, 'canvasColor' | 'surfaceColor' | 'navyColor' | 'accentColor'>> = [
      'canvasColor',
      'surfaceColor',
      'navyColor',
      'accentColor',
    ];
    for (const field of colorFields) {
      const val = params.updates[field];
      if (val !== undefined && !/^#[0-9A-Fa-f]{6}$/.test(val)) {
        throw new DomainError('INVALID_BRAND_COLOR', `Brand color ${field} must be a valid 6-digit hex color.`, 400);
      }
    }
    if (
      params.updates.baseFontSizePx !== undefined &&
      (params.updates.baseFontSizePx < 13 || params.updates.baseFontSizePx > 20)
    ) {
      throw new DomainError('INVALID_FONT_SIZE', 'Base font size must be between 13px and 20px.', 400);
    }

    const next: BrandIdentity = {
      ...this.brandIdentity,
      ...params.updates,
      updatedAt: new Date().toISOString(),
    };

    if (params.updates.logoMediaId !== undefined) {
      next.logoUrl = params.updates.logoMediaId
        ? this.mediaAssets.get(params.updates.logoMediaId)?.url || params.updates.logoUrl || null
        : params.updates.logoUrl !== undefined
        ? params.updates.logoUrl
        : null;
    }
    if (params.updates.heroBackgroundMediaId !== undefined) {
      next.heroBackgroundUrl = params.updates.heroBackgroundMediaId
        ? this.mediaAssets.get(params.updates.heroBackgroundMediaId)?.url || params.updates.heroBackgroundUrl || null
        : params.updates.heroBackgroundUrl !== undefined
        ? params.updates.heroBackgroundUrl
        : null;
    }

    this.brandIdentity = next;
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'BRAND_IDENTITY_UPDATED',
      targetType: 'brand_identity',
      targetId: null,
      metadata: {
        navyColor: next.navyColor,
        accentColor: next.accentColor,
        arabicFont: next.arabicFont,
        latinFont: next.latinFont,
      },
      ipAddress: params.ipAddress,
    });
    return this.getBrandIdentity();
  }

  public resetBrandIdentityToOfficial(params: { adminId: string; ipAddress?: string }): BrandIdentity {
    this.assertAdmin(params.adminId);
    const now = new Date().toISOString();
    const defaultHero = Array.from(this.mediaAssets.values()).find(
      (m) => m.category === 'hero' && m.isSystemProtected
    );
    this.brandIdentity = this.createOfficialBrandIdentity(now, defaultHero?.id || null);
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'BRAND_IDENTITY_RESET_OFFICIAL',
      targetType: 'brand_identity',
      targetId: null,
      ipAddress: params.ipAddress,
    });
    return this.getBrandIdentity();
  }

  // --------------------------------------------------------------------------
  // Platform Settings & Dynamic Content Entries
  // --------------------------------------------------------------------------
  public getSettings(): PlatformSettings {
    return { ...this.settings, allowedExtensions: [...this.settings.allowedExtensions] };
  }

  public updateSettings(params: {
    updates: Partial<Omit<PlatformSettings, 'updatedAt'>>;
    adminId: string;
    ipAddress?: string;
  }): PlatformSettings {
    this.assertAdmin(params.adminId);
    if (params.updates.maxFileSizeMb !== undefined && params.updates.maxFileSizeMb < 1) {
      throw new DomainError('INVALID_SETTINGS', 'Max file size must be at least 1 MB.', 400);
    }
    if (params.updates.maxTotalStorageMb !== undefined && params.updates.maxTotalStorageMb < 10) {
      throw new DomainError('INVALID_SETTINGS', 'Max total storage must be at least 10 MB.', 400);
    }
    this.settings = {
      ...this.settings,
      ...params.updates,
      updatedAt: new Date().toISOString(),
    };
    this.appendAuditLog({
      actorType: 'admin',
      actorId: params.adminId,
      action: 'PLATFORM_SETTINGS_UPDATED',
      targetType: 'platform_settings',
      targetId: null,
      metadata: {
        maxFileSizeMb: this.settings.maxFileSizeMb,
        maxTotalStorageMb: this.settings.maxTotalStorageMb,
        allowArchives: this.settings.allowArchives,
      },
      ipAddress: params.ipAddress,
    });
    return this.getSettings();
  }

  public listContentEntries(): ContentEntry[] {
    return Array.from(this.contentEntries.values());
  }

  public upsertContentEntry(
    entryKey: string,
    locale: Locale,
    title: string,
    body: string,
    adminId: string | null,
    ipAddress?: string
  ): ContentEntry {
    if (adminId) {
      this.assertAdmin(adminId);
    }
    const key = `${entryKey}:${locale}`;
    const existing = this.contentEntries.get(key);
    const entry: ContentEntry = {
      id: existing?.id || generateUuid(),
      entryKey,
      locale,
      title,
      body,
      updatedAt: new Date().toISOString(),
    };
    this.contentEntries.set(key, entry);
    if (adminId) {
      this.appendAuditLog({
        actorType: 'admin',
        actorId: adminId,
        action: 'CONTENT_ENTRY_UPDATED',
        targetType: 'content_entry',
        targetId: entry.id,
        metadata: { entryKey, locale },
        ipAddress,
      });
    }
    return entry;
  }

  public getDashboardSummary(): {
    totalClients: number;
    activeClients: number;
    totalRequests: number;
    openRequests: number;
    generalInquiries: number;
    totalFiles: number;
    storageUsedBytes: number;
    storageQuotaBytes: number;
  } {
    const finalStatusIds = new Set(
      Array.from(this.statuses.values())
        .filter((s) => s.isFinal)
        .map((s) => s.id)
    );
    const allRequests = Array.from(this.requests.values());
    return {
      totalClients: this.clients.size,
      activeClients: Array.from(this.clients.values()).filter((c) => c.status === 'active').length,
      totalRequests: allRequests.length,
      openRequests: allRequests.filter((r) => !finalStatusIds.has(r.statusId)).length,
      generalInquiries: Array.from(this.conversations.values()).filter((c) => c.type === 'general').length,
      totalFiles: this.files.size,
      storageUsedBytes: this.getTotalStorageUsedBytes(),
      storageQuotaBytes: this.settings.maxTotalStorageMb * 1024 * 1024,
    };
  }

  private assertAdmin(adminId: string): void {
    if (!this.admin || this.admin.id !== adminId) {
      throw new DomainError('UNAUTHORIZED_ADMIN', 'Valid administrator authority is required.', 403);
    }
  }
}
