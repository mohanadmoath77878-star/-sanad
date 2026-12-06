import type { Locale } from '../domain/types';

export interface UiDictionary {
  brandName: string;
  tagline: string;
  navHome: string;
  navServices: string;
  navContact: string;
  navClientPortal: string;
  navAdmin: string;
  navStartRequest: string;
  langSwitch: string;
  heroEyebrow: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  howItWorksTitle: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  servicesCatalogTitle: string;
  servicesCatalogSubtitle: string;
  allSections: string;
  searchPlaceholder: string;
  noPriceNote: string;
  viewServiceDetails: string;
  requestThisService: string;
  requirementsLabel: string;
  deliverablesLabel: string;
  backToServices: string;
  contactTitle: string;
  contactSubtitle: string;
  subjectLabel: string;
  messageLabel: string;
  sendInquiryBtn: string;
  authRegisterTab: string;
  authLoginTab: string;
  clientNameLabel: string;
  clientNamePlaceholder: string;
  createAccountBtn: string;
  accessIdLabel: string;
  secretCodeLabel: string;
  signInBtn: string;
  oneTimeSecretTitle: string;
  oneTimeSecretWarning: string;
  goToWorkspaceBtn: string;
  signOutBtn: string;
  previewNoticeTitle: string;
  previewNoticeBody: string;
  footerNotice: string;
  loadingLabel: string;
  emptyStateDefault: string;
  clientTabs: {
    overview: string;
    requests: string;
    conversations: string;
    files: string;
    notifications: string;
    profile: string;
  };
  adminTabs: {
    dashboard: string;
    pages: string;
    media: string;
    services: string;
    serviceTypes: string;
    sections: string;
    texts: string;
    branding: string;
    languages: string;
    settings: string;
    clients: string;
    requests: string;
    statuses: string;
    conversations: string;
    files: string;
    content: string;
    security: string;
    audit: string;
  };
}

export const DICTIONARIES: Record<Locale, UiDictionary> = {
  ar: {
    brandName: 'سَنَد',
    tagline: 'نحوّل احتياجك إلى إنجاز',
    navHome: 'الرئيسية',
    navServices: 'الخدمات',
    navContact: 'تواصل واستفسار',
    navClientPortal: 'بوابة العميل',
    navAdmin: 'لوحة المدير',
    navStartRequest: 'استفسار أو تواصل معنا',
    langSwitch: 'English',
    heroEyebrow: 'منصة خدمات هندسية وأكاديمية',
    heroPrimaryCta: 'استعراض الخدمات',
    heroSecondaryCta: 'استفسار أو تواصل معنا',
    howItWorksTitle: 'آلية العمل في سَنَد',
    step1Title: '٠١. استعراض الخدمة أو الاستفسار العام',
    step1Desc: 'اختر الخدمة المناسبة أو افتح محادثة استفسار عامة دون تعقيد، وأنشئ حسابك بالاسم فقط.',
    step2Title: '٠٢. الاتفاق المباشر وتحديد المتطلبات',
    step2Desc: 'تواصل مع الإدارة عبر المحادثة المباشرة للاتفاق على نطاق التنفيذ والتكلفة والمدة المناسبة.',
    step3Title: '٠٣. المتابعة وتبادل الملفات بأمان',
    step3Desc: 'تابع تغييرات حالة طلبك مع سجل زمني موثق، وارفع واستلم ملفاتك من مساحة خاصة بكل طلب.',
    servicesCatalogTitle: 'دليل الخدمات الهندسية والأكاديمية',
    servicesCatalogSubtitle: 'جميع الخدمات تخضع للمراجعة الفنية المباشرة، ويتم الاتفاق على التكلفة ومدة التنفيذ عبر المحادثة.',
    allSections: 'جميع الأقسام',
    searchPlaceholder: 'ابحث في الخدمات...',
    noPriceNote: 'يتم الاتفاق على السعر ومدة التنفيذ عبر المحادثة المباشرة مع الإدارة بعد مراجعة المتطلبات.',
    viewServiceDetails: 'تفاصيل الخدمة',
    requestThisService: 'إنشاء طلب لهذه الخدمة',
    requirementsLabel: 'المتطلبات الأولية',
    deliverablesLabel: 'المخرجات المتوقعة',
    backToServices: 'العودة إلى دليل الخدمات',
    contactTitle: 'استفسار أو تواصل معنا',
    contactSubtitle: 'ابدأ محادثة عامة مع الإدارة دون اشتراط اختيار خدمة مسبقة. يمكن للإدارة تحويل المحادثة إلى طلب رسمي عند الاتفاق.',
    subjectLabel: 'موضوع الاستفسار',
    messageLabel: 'تفاصيل الرسالة',
    sendInquiryBtn: 'إرسال الاستفسار',
    authRegisterTab: 'إنشاء حساب عميل',
    authLoginTab: 'تسجيل الدخول',
    clientNameLabel: 'اسم العميل',
    clientNamePlaceholder: 'أدخل اسمك الكامل',
    createAccountBtn: 'إنشاء الحساب وإصدار بيانات الدخول',
    accessIdLabel: 'معرّف الدخول (Access ID)',
    secretCodeLabel: 'الرمز السري للدخول',
    signInBtn: 'دخول إلى بوابة العميل',
    oneTimeSecretTitle: 'تم إنشاء حسابك — احفظ بيانات الدخول الآن',
    oneTimeSecretWarning: 'يُعرض الرمز السري مرة واحدة فقط ولا يمكن استرجاعه لاحقًا. في حال فقدانه، يمكنك طلب إصدار رمز بديل من الإدارة.',
    goToWorkspaceBtn: 'الانتقال إلى لوحة العميل',
    signOutBtn: 'تسجيل الخروج',
    previewNoticeTitle: 'وضع المعاينة المحلي',
    previewNoticeBody: 'المنصة تعمل حاليًا على محرك التخزين الموقت في الذاكرة إلى حين ربط قاعدة بيانات Neon PostgreSQL و Neon Object Storage عبر متغيرات البيئة.',
    footerNotice: 'سَنَد SANAD — منصة وساطة لخدمات الطلاب والمهندسين.',
    loadingLabel: 'جاري التحميل...',
    emptyStateDefault: 'لا توجد بيانات مسجلة حتى الآن.',
    clientTabs: {
      overview: 'لوحة العميل',
      requests: 'طلباتي',
      conversations: 'المحادثات',
      files: 'ملفاتي',
      notifications: 'الإشعارات',
      profile: 'الملف الشخصي',
    },
    adminTabs: {
      dashboard: 'نظرة عامة',
      pages: 'إدارة الصفحات',
      media: 'إدارة الصور والوسائط',
      services: 'إدارة الخدمات',
      serviceTypes: 'إدارة أنواع الخدمات',
      sections: 'إدارة الأقسام والتصنيفات',
      texts: 'إدارة النصوص والمحتوى',
      branding: 'إدارة الهوية البصرية',
      languages: 'إدارة اللغات',
      settings: 'إعدادات الموقع',
      clients: 'العملاء',
      requests: 'الطلبات',
      statuses: 'حالات الطلبات',
      conversations: 'المحادثات',
      files: 'الملفات والتخزين',
      content: 'إدارة المحتوى',
      security: 'الأمان وحدود الملفات',
      audit: 'سجل التدقيق',
    },
  },
  en: {
    brandName: 'SANAD',
    tagline: 'Turning Your Needs Into Achievement',
    navHome: 'Home',
    navServices: 'Services',
    navContact: 'Contact',
    navClientPortal: 'Client Portal',
    navAdmin: 'Admin',
    navStartRequest: 'Contact Us',
    langSwitch: 'العربية',
    heroEyebrow: 'Engineering & Academic Services Platform',
    heroPrimaryCta: 'Browse Services',
    heroSecondaryCta: 'General Inquiry',
    howItWorksTitle: 'How SANAD Works',
    step1Title: '01. Select Service or Open Inquiry',
    step1Desc: 'Browse structured offerings or start a general inquiry. Register with your name only.',
    step2Title: '02. Direct Scope Agreement',
    step2Desc: 'Discuss deliverables, pricing, and timeline directly with administration via conversation.',
    step3Title: '03. Track Milestones & Private Files',
    step3Desc: 'Monitor immutable status updates and exchange files inside each request workspace.',
    servicesCatalogTitle: 'Engineering & Academic Services',
    servicesCatalogSubtitle: 'Pricing and delivery schedules are tailored and agreed directly via conversation after reviewing requirements.',
    allSections: 'All Sections',
    searchPlaceholder: 'Search services...',
    noPriceNote: 'Pricing and execution duration are agreed directly with administration through conversation.',
    viewServiceDetails: 'View Details',
    requestThisService: 'Request This Service',
    requirementsLabel: 'Initial Requirements',
    deliverablesLabel: 'Expected Deliverables',
    backToServices: 'Back to Services',
    contactTitle: 'Inquiry & Contact',
    contactSubtitle: 'Start a general conversation with administration without selecting a service first. Administration can convert it into an official request later.',
    subjectLabel: 'Inquiry Subject',
    messageLabel: 'Message Details',
    sendInquiryBtn: 'Send Inquiry',
    authRegisterTab: 'Create Client Account',
    authLoginTab: 'Sign In',
    clientNameLabel: 'Client Name',
    clientNamePlaceholder: 'Enter your name',
    createAccountBtn: 'Register & Issue Access Credentials',
    accessIdLabel: 'Access ID',
    secretCodeLabel: 'Secret Access Code',
    signInBtn: 'Sign In to Client Portal',
    oneTimeSecretTitle: 'Account Created — Save Your Credentials Now',
    oneTimeSecretWarning: 'Your secret code is displayed once only and cannot be recovered. Contact administration to issue a replacement credential if lost.',
    goToWorkspaceBtn: 'Open Client Workspace',
    signOutBtn: 'Sign Out',
    previewNoticeTitle: 'Preview Storage Mode',
    previewNoticeBody: 'Running on the in-memory verification engine until Neon PostgreSQL (DATABASE_URL) and Neon Object Storage are connected.',
    footerNotice: 'SANAD — Services platform for students and engineers.',
    loadingLabel: 'Loading...',
    emptyStateDefault: 'No records available yet.',
    clientTabs: {
      overview: 'Overview',
      requests: 'My Requests',
      conversations: 'Conversations',
      files: 'My Files',
      notifications: 'Notifications',
      profile: 'Profile',
    },
    adminTabs: {
      dashboard: 'Overview',
      pages: 'Pages Manager',
      media: 'Media & Images',
      services: 'Services Manager',
      serviceTypes: 'Service Types',
      sections: 'Sections & Categories',
      texts: 'Texts & Copy',
      branding: 'Brand Identity',
      languages: 'Languages (AR / EN)',
      settings: 'Site Settings',
      clients: 'Clients',
      requests: 'Requests',
      statuses: 'Request Statuses',
      conversations: 'Conversations',
      files: 'Files & Vault',
      content: 'Content',
      security: 'Security & Limits',
      audit: 'Audit Logs',
    },
  },
};
