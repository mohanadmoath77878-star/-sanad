import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Image as ImageIcon, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import type { CmsPage, CmsPageSection, CmsPageSectionType, Locale, MediaAsset, MediaCategory } from '../../domain/types';
import { api, fileToBase64, type AdminOverviewData } from '../../lib/api';

interface PagesManagerProps {
  locale: Locale;
  overview: AdminOverviewData;
  busy: boolean;
  runAction: (fn: () => Promise<void>, successMessage?: string) => Promise<void>;
  onRequestConfirm: (opts: { title: string; description: string; onConfirm: () => Promise<void> }) => void;
}

const SECTION_TYPES: CmsPageSectionType[] = [
  'rich_text',
  'cta_banner',
  'faq_list',
  'legal_notice',
  'custom_block',
  'hero',
  'workflow',
  'featured_services',
];

export const PagesManagerPanel: React.FC<PagesManagerProps> = ({
  locale,
  overview,
  busy,
  runAction,
  onRequestConfirm,
}) => {
  const [selectedPageId, setSelectedPageId] = useState<string>(() => overview.cmsPages[0]?.id || '');
  const [showNewPageForm, setShowNewPageForm] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Page edit/create form
  const [newPageSlug, setNewPageSlug] = useState('');
  const [newPageOrder, setNewPageOrder] = useState(10);
  const [newPageArTitle, setNewPageArTitle] = useState('');
  const [newPageArSub, setNewPageArSub] = useState('');
  const [newPageEnTitle, setNewPageEnTitle] = useState('');
  const [newPageEnSub, setNewPageEnSub] = useState('');

  // Section create/edit draft
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [secKey, setSecKey] = useState('');
  const [secType, setSecType] = useState<CmsPageSectionType>('rich_text');
  const [secVisible, setSecVisible] = useState(true);
  const [secOrder, setSecOrder] = useState(10);
  const [secMediaId, setSecMediaId] = useState<string>('');
  const [secArTitle, setSecArTitle] = useState('');
  const [secArSub, setSecArSub] = useState('');
  const [secArBody, setSecArBody] = useState('');
  const [secArCta, setSecArCta] = useState('');
  const [secEnTitle, setSecEnTitle] = useState('');
  const [secEnSub, setSecEnSub] = useState('');
  const [secEnBody, setSecEnBody] = useState('');
  const [secEnCta, setSecEnCta] = useState('');

  const activePage = useMemo<CmsPage | null>(
    () => overview.cmsPages.find((p) => p.id === selectedPageId) || overview.cmsPages[0] || null,
    [overview.cmsPages, selectedPageId]
  );

  // Editable page metadata draft synced when activePage changes
  const [pageDraftArTitle, setPageDraftArTitle] = useState('');
  const [pageDraftArSub, setPageDraftArSub] = useState('');
  const [pageDraftArSeo, setPageDraftArSeo] = useState('');
  const [pageDraftEnTitle, setPageDraftEnTitle] = useState('');
  const [pageDraftEnSub, setPageDraftEnSub] = useState('');
  const [pageDraftEnSeo, setPageDraftEnSeo] = useState('');
  const [pageDraftVisible, setPageDraftVisible] = useState(true);
  const [pageDraftOrder, setPageDraftOrder] = useState(1);

  useEffect(() => {
    if (!activePage) return;
    setPageDraftArTitle(activePage.translations.ar.title);
    setPageDraftArSub(activePage.translations.ar.subtitle);
    setPageDraftArSeo(activePage.translations.ar.seoDescription);
    setPageDraftEnTitle(activePage.translations.en.title);
    setPageDraftEnSub(activePage.translations.en.subtitle);
    setPageDraftEnSeo(activePage.translations.en.seoDescription);
    setPageDraftVisible(activePage.isVisible);
    setPageDraftOrder(activePage.sortOrder);
  }, [activePage]);

  const pageSections = useMemo(
    () =>
      overview.cmsPageSections
        .filter((s) => s.pageId === activePage?.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [overview.cmsPageSections, activePage]
  );

  const resetSectionForm = () => {
    setEditingSectionId(null);
    setSecKey('');
    setSecType('rich_text');
    setSecVisible(true);
    setSecOrder(pageSections.length + 1);
    setSecMediaId('');
    setSecArTitle('');
    setSecArSub('');
    setSecArBody('');
    setSecArCta('');
    setSecEnTitle('');
    setSecEnSub('');
    setSecEnBody('');
    setSecEnCta('');
  };

  useEffect(() => {
    if (!editingSectionId) {
      setSecOrder(pageSections.length + 1);
    }
  }, [pageSections.length, editingSectionId]);

  const loadSectionIntoForm = (sec: CmsPageSection) => {
    setEditingSectionId(sec.id);
    setSecKey(sec.sectionKey);
    setSecType(sec.sectionType);
    setSecVisible(sec.isVisible);
    setSecOrder(sec.sortOrder);
    setSecMediaId(sec.mediaAssetId || '');
    setSecArTitle(sec.translations.ar.title);
    setSecArSub(sec.translations.ar.subtitle);
    setSecArBody(sec.translations.ar.body);
    setSecArCta(sec.translations.ar.ctaLabel);
    setSecEnTitle(sec.translations.en.title);
    setSecEnSub(sec.translations.en.subtitle);
    setSecEnBody(sec.translations.en.body);
    setSecEnCta(sec.translations.en.ctaLabel);
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    if (!activePage) return;
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= pageSections.length) return;
    const reordered = [...pageSections];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    runAction(
      () =>
        api
          .reorderCmsPageSections(
            activePage.id,
            reordered.map((s) => s.id)
          )
          .then(() => {}),
      locale === 'ar' ? 'تم إعادة ترتيب أقسام الصفحة' : 'Page sections reordered'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Add Page Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
        <div>
          <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'إدارة الصفحات والأقسام' : 'Pages & Sections Manager'}
          </h2>
          <p className="mt-1 text-xs text-[#525B6C]">
            {locale === 'ar'
              ? 'تحكم في عناوين الصفحات، إظهار أو إخفاء الأقسام، إعادة ترتيبها، وإضافة صفحات وأقسام جديدة مع معاينة فورية.'
              : 'Control page titles, show/hide or reorder page sections, create new pages/sections, and preview live layout.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activePage ? (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--color-sanad-navy)] hover:border-[var(--color-sanad-navy)]"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === 'ar' ? 'معاينة الصفحة' : 'Preview Page'}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setShowNewPageForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-sanad-navy)] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'ar' ? 'إضافة صفحة جديدة' : 'New Page'}</span>
          </button>
        </div>
      </div>

      {/* Create New Custom Page Form */}
      {showNewPageForm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              const res = await api.upsertCmsPage({
                slug: newPageSlug,
                isVisible: true,
                sortOrder: Number(newPageOrder) || 10,
                translations: {
                  ar: { title: newPageArTitle, subtitle: newPageArSub, seoDescription: newPageArSub },
                  en: { title: newPageEnTitle, subtitle: newPageEnSub, seoDescription: newPageEnSub },
                },
              });
              setSelectedPageId(res.page.id);
              setShowNewPageForm(false);
              setNewPageSlug('');
              setNewPageArTitle('');
              setNewPageArSub('');
              setNewPageEnTitle('');
              setNewPageEnSub('');
            }, locale === 'ar' ? 'تم إنشاء الصفحة الجديدة وإضافتها إلى الموقع' : 'New page created');
          }}
          className="rounded-xl border border-[var(--color-sanad-accent)]/40 bg-[var(--color-sanad-surface)] p-5 space-y-3"
        >
          <p className="text-xs font-bold text-[var(--color-sanad-accent)]">
            {locale === 'ar' ? 'إنشاء صفحة جديدة' : 'Create Custom Page'}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              dir="ltr"
              value={newPageSlug}
              onChange={(e) => setNewPageSlug(e.target.value)}
              placeholder="page-slug (e.g. portfolio)"
              className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 font-mono text-xs"
            />
            <input
              type="number"
              value={newPageOrder}
              onChange={(e) => setNewPageOrder(Number(e.target.value))}
              placeholder={locale === 'ar' ? 'الترتيب' : 'Order'}
              className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs tabular-nums"
            />
            <input
              type="text"
              required
              value={newPageArTitle}
              onChange={(e) => setNewPageArTitle(e.target.value)}
              placeholder="عنوان الصفحة بالعربية"
              className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              dir="ltr"
              value={newPageEnTitle}
              onChange={(e) => setNewPageEnTitle(e.target.value)}
              placeholder="English Page Title"
              className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newPageArSub}
              onChange={(e) => setNewPageArSub(e.target.value)}
              placeholder="وصف مختصر بالعربية"
              className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              dir="ltr"
              value={newPageEnSub}
              onChange={(e) => setNewPageEnSub(e.target.value)}
              placeholder="English Subtitle"
              className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[var(--color-sanad-accent)] px-4 py-2 text-xs font-semibold text-white"
            >
              {locale === 'ar' ? 'اعتماد الصفحة' : 'Create Page'}
            </button>
            <button
              type="button"
              onClick={() => setShowNewPageForm(false)}
              className="rounded-lg border border-[#DDD6CA] bg-white px-4 py-2 text-xs font-semibold text-[#525B6C]"
            >
              {locale === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Page Selector Pills + Selected Page Details */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-4 space-y-2 lg:col-span-4">
          <p className="border-b border-[#DDD6CA] pb-2 text-xs font-bold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'صفحات المنصة' : 'Platform Pages'}
          </p>
          {overview.cmsPages.map((pg) => (
            <div
              key={pg.id}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 ${
                activePage?.id === pg.id ? 'border-[var(--color-sanad-navy)] bg-white' : 'border-transparent hover:bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedPageId(pg.id);
                  resetSectionForm();
                }}
                className="flex-1 text-start"
              >
                <p className="text-xs font-bold text-[var(--color-sanad-navy)]">{pg.translations[locale].title}</p>
                <p className="font-mono text-[11px] text-[#525B6C]">
                  /{pg.slug} · {pg.isVisible ? (locale === 'ar' ? 'ظاهرة' : 'visible') : (locale === 'ar' ? 'مخفية' : 'hidden')}
                </p>
              </button>
              {!pg.isCoreProtected ? (
                <button
                  type="button"
                  aria-label={`Delete page ${pg.slug}`}
                  onClick={() =>
                    onRequestConfirm({
                      title: locale === 'ar' ? 'حذف الصفحة' : 'Delete Page',
                      description:
                        locale === 'ar'
                          ? `سيتم حذف الصفحة "${pg.translations.ar.title}" وجميع أقسامها.`
                          : `Delete custom page "${pg.translations.en.title}" and all its sections?`,
                      onConfirm: () =>
                        runAction(async () => {
                          await api.deleteCmsPage(pg.id);
                          setSelectedPageId(overview.cmsPages[0]?.id || '');
                        }, locale === 'ar' ? 'تم حذف الصفحة' : 'Page deleted'),
                    })
                  }
                  className="rounded p-1 text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <div className="space-y-6 lg:col-span-8">
          {activePage ? (
            <>
              {/* Edit Page Metadata */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      api
                        .upsertCmsPage({
                          id: activePage.id,
                          slug: activePage.slug,
                          isVisible: activePage.isCoreProtected ? true : pageDraftVisible,
                          sortOrder: Number(pageDraftOrder) || 1,
                          translations: {
                            ar: { title: pageDraftArTitle, subtitle: pageDraftArSub, seoDescription: pageDraftArSeo },
                            en: { title: pageDraftEnTitle, subtitle: pageDraftEnSub, seoDescription: pageDraftEnSeo },
                          },
                        })
                        .then(() => {}),
                    locale === 'ar' ? 'تم حفظ إعدادات الصفحة' : 'Page metadata updated'
                  );
                }}
                className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#DDD6CA] pb-2">
                  <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">
                    {locale === 'ar' ? `بيانات صفحة: ${activePage.translations.ar.title}` : `Page Settings: ${activePage.translations.en.title}`}
                  </h3>
                  <span className="font-mono text-[11px] text-[#525B6C]">/{activePage.slug}</span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3">
                    <p className="text-[11px] font-bold text-[var(--color-sanad-navy)]">العربية</p>
                    <input
                      type="text"
                      required
                      value={pageDraftArTitle}
                      onChange={(e) => setPageDraftArTitle(e.target.value)}
                      placeholder="عنوان الصفحة"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={pageDraftArSub}
                      onChange={(e) => setPageDraftArSub(e.target.value)}
                      placeholder="العنوان الفرعي"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={pageDraftArSeo}
                      onChange={(e) => setPageDraftArSeo(e.target.value)}
                      placeholder="وصف محركات البحث (SEO)"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3" dir="ltr">
                    <p className="text-[11px] font-bold text-[var(--color-sanad-navy)]">English</p>
                    <input
                      type="text"
                      required
                      value={pageDraftEnTitle}
                      onChange={(e) => setPageDraftEnTitle(e.target.value)}
                      placeholder="Page Title"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={pageDraftEnSub}
                      onChange={(e) => setPageDraftEnSub(e.target.value)}
                      placeholder="Page Subtitle"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={pageDraftEnSeo}
                      onChange={(e) => setPageDraftEnSeo(e.target.value)}
                      placeholder="SEO Description"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    {!activePage.isCoreProtected ? (
                      <label className="flex items-center gap-2 text-[var(--color-sanad-navy)]">
                        <input
                          type="checkbox"
                          checked={pageDraftVisible}
                          onChange={(e) => setPageDraftVisible(e.target.checked)}
                        />
                        <span>{locale === 'ar' ? 'إظهار الصفحة في القوائم' : 'Show page in menus'}</span>
                      </label>
                    ) : (
                      <span className="text-[11px] text-[#525B6C]">
                        {locale === 'ar' ? 'صفحة أساسية محمية من الحذف' : 'Core protected page'}
                      </span>
                    )}
                    <label className="flex items-center gap-1.5 text-[11px] text-[#525B6C]">
                      <span>{locale === 'ar' ? 'ترتيب الصفحة:' : 'Order:'}</span>
                      <input
                        type="number"
                        value={pageDraftOrder}
                        onChange={(e) => setPageDraftOrder(Number(e.target.value))}
                        className="w-16 rounded border border-[#DDD6CA] bg-white px-2 py-1 text-xs tabular-nums text-[var(--color-sanad-navy)]"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-[var(--color-sanad-navy)] px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    {locale === 'ar' ? 'حفظ بيانات الصفحة' : 'Save Page Metadata'}
                  </button>
                </div>
              </form>

              {/* Page Sections List (Reorder, Show/Hide, Edit, Delete) */}
              <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-[#DDD6CA] pb-2">
                  <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">
                    {locale === 'ar' ? 'أقسام ومكونات هذه الصفحة' : 'Page Sections'}
                  </h3>
                  <button
                    type="button"
                    onClick={resetSectionForm}
                    className="text-xs font-semibold text-[var(--color-sanad-accent)] hover:underline"
                  >
                    {locale === 'ar' ? '+ إضافة قسم جديد' : '+ Add Section'}
                  </button>
                </div>

                {pageSections.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#525B6C]">
                    {locale === 'ar' ? 'لا توجد أقسام مخصصة في هذه الصفحة بعد.' : 'No sections added to this page yet.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#DDD6CA]">
                    {pageSections.map((sec, idx) => (
                      <div key={sec.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                        <div>
                          <p className="font-bold text-[var(--color-sanad-navy)]">
                            {sec.translations[locale].title || sec.sectionKey}
                          </p>
                          <p className="text-[11px] text-[#525B6C]">
                            {sec.sectionType} · <span className="font-mono">{sec.sectionKey}</span> ·{' '}
                            {sec.isVisible ? (locale === 'ar' ? 'ظاهر' : 'Visible') : (locale === 'ar' ? 'مخفي' : 'Hidden')}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0 || busy}
                            aria-label={`Move up ${sec.sectionKey}`}
                            onClick={() => moveSection(idx, -1)}
                            className="rounded border border-[#DDD6CA] bg-white p-1.5 text-[var(--color-sanad-navy)] disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === pageSections.length - 1 || busy}
                            aria-label={`Move down ${sec.sectionKey}`}
                            onClick={() => moveSection(idx, 1)}
                            className="rounded border border-[#DDD6CA] bg-white p-1.5 text-[var(--color-sanad-navy)] disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () =>
                                  api
                                    .upsertCmsPageSection({
                                      id: sec.id,
                                      pageId: sec.pageId,
                                      sectionKey: sec.sectionKey,
                                      sectionType: sec.sectionType,
                                      isVisible: !sec.isVisible,
                                      sortOrder: sec.sortOrder,
                                      mediaAssetId: sec.mediaAssetId,
                                      imageUrl: sec.imageUrl,
                                      translations: sec.translations,
                                    })
                                    .then(() => {}),
                                locale === 'ar' ? 'تم تحديث ظهور القسم' : 'Section visibility updated'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[var(--color-sanad-navy)]"
                          >
                            {sec.isVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            <span>{sec.isVisible ? (locale === 'ar' ? 'إخفاء' : 'Hide') : (locale === 'ar' ? 'إظهار' : 'Show')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => loadSectionIntoForm(sec)}
                            className="inline-flex items-center gap-1 rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[var(--color-sanad-navy)]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>{locale === 'ar' ? 'تعديل' : 'Edit'}</span>
                          </button>
                          {!sec.isCoreProtected ? (
                            <button
                              type="button"
                              aria-label={`Delete section ${sec.sectionKey}`}
                              onClick={() =>
                                onRequestConfirm({
                                  title: locale === 'ar' ? 'حذف القسم' : 'Delete Section',
                                  description:
                                    locale === 'ar'
                                      ? `هل تريد حذف القسم "${sec.translations.ar.title || sec.sectionKey}" نهائيًا؟`
                                      : `Delete section "${sec.translations.en.title || sec.sectionKey}"?`,
                                  onConfirm: () =>
                                    runAction(
                                      () => api.deleteCmsPageSection(sec.id).then(() => resetSectionForm()),
                                      locale === 'ar' ? 'تم حذف القسم' : 'Section deleted'
                                    ),
                                })
                              }
                              className="rounded border border-red-200 bg-white p-1.5 text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add or Edit Page Section Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await api.upsertCmsPageSection({
                      id: editingSectionId || undefined,
                      pageId: activePage.id,
                      sectionKey: secKey || `block_${Date.now()}`,
                      sectionType: secType,
                      isVisible: secVisible,
                      sortOrder: Number(secOrder) || pageSections.length + 1,
                      mediaAssetId: secMediaId || null,
                      translations: {
                        ar: { title: secArTitle, subtitle: secArSub, body: secArBody, ctaLabel: secArCta },
                        en: { title: secEnTitle, subtitle: secEnSub, body: secEnBody, ctaLabel: secEnCta },
                      },
                    });
                    resetSectionForm();
                  }, locale === 'ar' ? 'تم حفظ قسم الصفحة' : 'Page section saved');
                }}
                className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">
                    {editingSectionId
                      ? locale === 'ar'
                        ? `تعديل القسم (${secKey})`
                        : `Edit Section (${secKey})`
                      : locale === 'ar'
                      ? 'إضافة قسم جديد داخل الصفحة'
                      : 'Add Section to Page'}
                  </h3>
                  {editingSectionId ? (
                    <button
                      type="button"
                      onClick={resetSectionForm}
                      className="text-xs font-semibold text-[#525B6C] hover:text-[var(--color-sanad-navy)]"
                    >
                      {locale === 'ar' ? 'إلغاء التعديل' : 'Cancel Edit'}
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <input
                    type="text"
                    required
                    dir="ltr"
                    disabled={Boolean(pageSections.find((s) => s.id === editingSectionId)?.isCoreProtected)}
                    value={secKey}
                    onChange={(e) => setSecKey(e.target.value)}
                    placeholder="section_key"
                    className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 font-mono text-xs disabled:bg-[#F2EFE9] disabled:text-[#525B6C]"
                  />
                  <select
                    value={secType}
                    onChange={(e) => setSecType(e.target.value as CmsPageSectionType)}
                    className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
                  >
                    {SECTION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <select
                    value={secMediaId}
                    onChange={(e) => setSecMediaId(e.target.value)}
                    className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
                  >
                    <option value="">{locale === 'ar' ? 'بدون صورة مرفقة' : 'No attached image'}</option>
                    {overview.mediaAssets.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title} ({m.category})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={secOrder}
                    onChange={(e) => setSecOrder(Number(e.target.value))}
                    className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3">
                    <p className="text-[11px] font-bold text-[var(--color-sanad-navy)]">العربية</p>
                    <input
                      type="text"
                      required
                      value={secArTitle}
                      onChange={(e) => setSecArTitle(e.target.value)}
                      placeholder="العنوان"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={secArSub}
                      onChange={(e) => setSecArSub(e.target.value)}
                      placeholder="العنوان الفرعي"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <textarea
                      rows={3}
                      value={secArBody}
                      onChange={(e) => setSecArBody(e.target.value)}
                      placeholder="المحتوى النصي"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={secArCta}
                      onChange={(e) => setSecArCta(e.target.value)}
                      placeholder="نص الزر (اختياري)"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3" dir="ltr">
                    <p className="text-[11px] font-bold text-[var(--color-sanad-navy)]">English</p>
                    <input
                      type="text"
                      required
                      value={secEnTitle}
                      onChange={(e) => setSecEnTitle(e.target.value)}
                      placeholder="Title"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={secEnSub}
                      onChange={(e) => setSecEnSub(e.target.value)}
                      placeholder="Subtitle"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <textarea
                      rows={3}
                      value={secEnBody}
                      onChange={(e) => setSecEnBody(e.target.value)}
                      placeholder="Body content"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={secEnCta}
                      onChange={(e) => setSecEnCta(e.target.value)}
                      placeholder="Button label (optional)"
                      className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-[var(--color-sanad-navy)]">
                    <input type="checkbox" checked={secVisible} onChange={(e) => setSecVisible(e.target.checked)} />
                    <span>{locale === 'ar' ? 'قسم ظاهر للزوار' : 'Visible to visitors'}</span>
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-[var(--color-sanad-accent)] px-5 py-2 text-xs font-semibold text-white"
                  >
                    {editingSectionId
                      ? locale === 'ar'
                        ? 'حفظ تعديلات القسم'
                        : 'Update Section'
                      : locale === 'ar'
                      ? 'إضافة القسم'
                      : 'Add Section'}
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </div>
      </div>

      {/* Live Page Preview Modal */}
      {previewOpen && activePage ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-canvas)] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#DDD6CA] pb-3">
              <div>
                <p className="text-[11px] font-semibold text-[var(--color-sanad-accent)]">
                  {locale === 'ar' ? 'معاينة المحتوى الظاهر للزائر' : 'Live Visitor Page Preview'}
                </p>
                <h3 className="text-lg font-bold text-[var(--color-sanad-navy)]">
                  {activePage.translations[locale].title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg border border-[#DDD6CA] bg-white p-1.5 text-[var(--color-sanad-navy)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {pageSections.filter((s) => s.isVisible).length === 0 ? (
              <p className="py-8 text-center text-xs text-[#525B6C]">
                {locale === 'ar' ? 'جميع أقسام هذه الصفحة مخفية حاليًا.' : 'All sections on this page are currently hidden.'}
              </p>
            ) : (
              <div className="space-y-4">
                {pageSections
                  .filter((s) => s.isVisible)
                  .map((s) => (
                    <div key={s.id} className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-2">
                      <span className="font-mono text-[10px] text-[#525B6C]">{s.sectionType}</span>
                      {s.translations[locale].subtitle ? (
                        <p className="text-xs font-semibold text-[var(--color-sanad-accent)]">
                          {s.translations[locale].subtitle}
                        </p>
                      ) : null}
                      <h4 className="text-base font-bold text-[var(--color-sanad-navy)]">
                        {s.translations[locale].title}
                      </h4>
                      {s.imageUrl ? (
                        <img
                          src={s.imageUrl}
                          alt={s.translations[locale].title}
                          referrerPolicy="no-referrer"
                          className="h-40 w-full rounded-lg object-cover"
                        />
                      ) : null}
                      {s.translations[locale].body ? (
                        <p className="text-xs leading-relaxed text-[#525B6C]">{s.translations[locale].body}</p>
                      ) : null}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

interface MediaLibraryProps {
  locale: Locale;
  overview: AdminOverviewData;
  busy: boolean;
  runAction: (fn: () => Promise<void>, successMessage?: string) => Promise<void>;
  onRequestConfirm: (opts: { title: string; description: string; onConfirm: () => Promise<void> }) => void;
}

const MEDIA_CATEGORIES: MediaCategory[] = ['logo', 'hero', 'background', 'section', 'service', 'page', 'general'];

export const MediaLibraryPanel: React.FC<MediaLibraryProps> = ({
  locale,
  overview,
  busy,
  runAction,
  onRequestConfirm,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | MediaCategory>('all');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [uploadCategory, setUploadCategory] = useState<MediaCategory>('service');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadAltAr, setUploadAltAr] = useState('');
  const [uploadAltEn, setUploadAltEn] = useState('');

  // Inline edit state for existing asset
  const [editingAsset, setEditingAsset] = useState<MediaAsset | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<MediaCategory>('general');
  const [editAltAr, setEditAltAr] = useState('');
  const [editAltEn, setEditAltEn] = useState('');

  const handleSelectNewFile = (file: File | undefined) => {
    if (!file) return;
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(file);
    setPendingPreviewUrl(URL.createObjectURL(file));
    if (!uploadTitle) setUploadTitle(file.name.replace(/\.[^.]+$/, ''));
    if (!uploadAltAr) setUploadAltAr(file.name.replace(/\.[^.]+$/, ''));
    if (!uploadAltEn) setUploadAltEn(file.name.replace(/\.[^.]+$/, ''));
  };

  const clearPendingUpload = () => {
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(null);
    setPendingPreviewUrl(null);
    setUploadTitle('');
    setUploadAltAr('');
    setUploadAltEn('');
  };

  const filteredAssets = overview.mediaAssets.filter((m) => catFilter === 'all' || m.category === catFilter);

  return (
    <div className="space-y-6">
      {/* Upload Form with Mandatory Preview Before Saving */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!pendingFile) return;
          runAction(async () => {
            const contentBase64 = await fileToBase64(pendingFile);
            await api.uploadMediaAsset({
              category: uploadCategory,
              title: uploadTitle || pendingFile.name,
              originalName: pendingFile.name,
              mimeType: pendingFile.type || 'image/png',
              contentBase64,
              altTextAr: uploadAltAr || uploadTitle,
              altTextEn: uploadAltEn || uploadTitle,
            });
            clearPendingUpload();
          }, locale === 'ar' ? 'تم رفع الصورة وإضافتها إلى مكتبة الوسائط' : 'Image uploaded to media library');
        }}
        className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
              {locale === 'ar' ? 'إدارة الصور والوسائط' : 'Images & Media Library'}
            </h2>
            <p className="mt-1 text-xs text-[#525B6C]">
              {locale === 'ar'
                ? 'ارفع صورًا من جهازك (PNG, JPEG, WebP) وعاينها قبل الاعتماد، وعدّل النص البديل أو استبدل أي صورة.'
                : 'Upload raster images (PNG, JPEG, WebP), preview before saving, edit AR/EN alt text, or replace assets.'}
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-xs font-semibold text-white">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'ar' ? 'اختيار صورة من الجهاز' : 'Select Image from Device'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => handleSelectNewFile(e.target.files?.[0])}
            />
          </label>
        </div>

        {/* Preview Stage Before Confirm Upload */}
        {pendingFile && pendingPreviewUrl ? (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--color-sanad-accent)]/50 bg-white p-4 md:grid-cols-12">
            <div className="overflow-hidden rounded-lg border border-[#DDD6CA] bg-[var(--color-sanad-canvas)] md:col-span-4">
              <img
                src={pendingPreviewUrl}
                alt={uploadAltAr || pendingFile.name}
                className="h-44 w-full object-contain"
              />
              <p className="border-t border-[#DDD6CA] px-2.5 py-1.5 font-mono text-[11px] text-[#525B6C]">
                {pendingFile.name} · {Math.round(pendingFile.size / 1024)} KB
              </p>
            </div>
            <div className="space-y-3 md:col-span-8">
              <p className="text-xs font-bold text-[var(--color-sanad-accent)]">
                {locale === 'ar' ? 'معاينة قبل الاعتماد' : 'Preview Before Saving'}
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder={locale === 'ar' ? 'اسم الصورة' : 'Image Title'}
                  className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
                />
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value as MediaCategory)}
                  className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
                >
                  {MEDIA_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={uploadAltAr}
                  onChange={(e) => setUploadAltAr(e.target.value)}
                  placeholder="النص البديل بالعربية (Alt Text AR)"
                  className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={uploadAltEn}
                  onChange={(e) => setUploadAltEn(e.target.value)}
                  placeholder="English Alt Text (Alt Text EN)"
                  className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[var(--color-sanad-accent)] px-4 py-2 text-xs font-semibold text-white"
                >
                  {locale === 'ar' ? 'اعتماد ورفع الصورة' : 'Confirm & Save Image'}
                </button>
                <button
                  type="button"
                  onClick={clearPendingUpload}
                  className="rounded-lg border border-[#DDD6CA] px-4 py-2 text-xs font-semibold text-[#525B6C]"
                >
                  {locale === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </form>

      {/* Edit Existing Asset Modal/Card */}
      {editingAsset ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(async () => {
              await api.updateMediaAsset(editingAsset.id, {
                title: editTitle,
                category: editCategory,
                altTextAr: editAltAr,
                altTextEn: editAltEn,
              });
              setEditingAsset(null);
            }, locale === 'ar' ? 'تم تحديث بيانات الصورة والنص البديل' : 'Media metadata updated');
          }}
          className="rounded-xl border border-[var(--color-sanad-navy)] bg-white p-5 space-y-3"
        >
          <p className="text-xs font-bold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? `تعديل بيانات: ${editingAsset.title}` : `Edit Metadata: ${editingAsset.title}`}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder={locale === 'ar' ? 'العنوان' : 'Title'}
              className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
            />
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value as MediaCategory)}
              className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
            >
              {MEDIA_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={editAltAr}
              onChange={(e) => setEditAltAr(e.target.value)}
              placeholder="Alt Text AR"
              className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              dir="ltr"
              value={editAltEn}
              onChange={(e) => setEditAltEn(e.target.value)}
              placeholder="Alt Text EN"
              className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="rounded-lg bg-[var(--color-sanad-navy)] px-4 py-1.5 text-xs font-semibold text-white">
              {locale === 'ar' ? 'حفظ التعديلات' : 'Save Metadata'}
            </button>
            <button
              type="button"
              onClick={() => setEditingAsset(null)}
              className="rounded-lg border border-[#DDD6CA] px-4 py-1.5 text-xs font-semibold text-[#525B6C]"
            >
              {locale === 'ar' ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Category Filter + Grid */}
      <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD6CA] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                catFilter === 'all' ? 'bg-[var(--color-sanad-navy)] text-white' : 'bg-white text-[#525B6C]'
              }`}
            >
              {locale === 'ar' ? 'الكل' : 'All'} ({overview.mediaAssets.length})
            </button>
            {MEDIA_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  catFilter === c ? 'bg-[var(--color-sanad-navy)] text-white' : 'bg-white text-[#525B6C]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {filteredAssets.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center text-xs text-[#525B6C]">
            <ImageIcon className="h-6 w-6 opacity-50" aria-hidden="true" />
            <span>{locale === 'ar' ? 'لا توجد صور في هذا التصنيف.' : 'No images in this category.'}</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAssets.map((asset) => (
              <div key={asset.id} className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#DDD6CA] bg-white">
                <div>
                  <div className="h-36 w-full bg-[var(--color-sanad-canvas)]">
                    <img
                      src={asset.url}
                      alt={asset.altText[locale]}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-[var(--color-sanad-navy)]">{asset.title}</p>
                      <span className="font-mono text-[10px] text-[#525B6C]">{asset.category}</span>
                    </div>
                    <p className="truncate text-[11px] text-[#525B6C]">
                      Alt: {asset.altText[locale]}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#DDD6CA] px-3.5 py-2.5 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAsset(asset);
                        setEditTitle(asset.title);
                        setEditCategory(asset.category);
                        setEditAltAr(asset.altText.ar);
                        setEditAltEn(asset.altText.en);
                      }}
                      className="rounded border border-[#DDD6CA] px-2 py-1 font-semibold text-[var(--color-sanad-navy)]"
                    >
                      {locale === 'ar' ? 'النص البديل' : 'Alt & Info'}
                    </button>
                    <label className="cursor-pointer rounded border border-[#DDD6CA] px-2 py-1 font-semibold text-[var(--color-sanad-navy)]">
                      <span>{locale === 'ar' ? 'استبدال' : 'Replace'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          runAction(async () => {
                            const contentBase64 = await fileToBase64(f);
                            await api.replaceMediaAsset(asset.id, {
                              originalName: f.name,
                              mimeType: f.type || 'image/png',
                              contentBase64,
                            });
                          }, locale === 'ar' ? 'تم استبدال الصورة' : 'Image replaced');
                        }}
                      />
                    </label>
                  </div>

                  {asset.isSystemProtected ? (
                    <span className="text-[10px] text-[#525B6C]">
                      {locale === 'ar' ? 'أساسية (تُستبدل فقط)' : 'Core (replace only)'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete media ${asset.title}`}
                      onClick={() =>
                        onRequestConfirm({
                          title: locale === 'ar' ? 'حذف الصورة' : 'Delete Image',
                          description:
                            locale === 'ar'
                              ? `هل تريد حذف الصورة "${asset.title}" من مكتبة الوسائط؟`
                              : `Delete media asset "${asset.title}"?`,
                          onConfirm: () =>
                            runAction(
                              () => api.deleteMediaAsset(asset.id).then(() => {}),
                              locale === 'ar' ? 'تم حذف الصورة' : 'Media deleted'
                            ),
                        })
                      }
                      className="rounded border border-red-200 px-2 py-1 font-semibold text-red-700"
                    >
                      {locale === 'ar' ? 'حذف' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
