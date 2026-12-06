import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, FolderInput, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import type { Locale, VisibilityStatus } from '../../domain/types';
import {
  api,
  fileToBase64,
  type AdminOverviewData,
  type SectionWithTranslations,
  type ServiceTypeWithTranslations,
  type ServiceWithTranslations,
} from '../../lib/api';
import { renderCmsIcon, SELECTABLE_ICON_NAMES } from '../../lib/cms';

interface CommonCatalogProps {
  locale: Locale;
  overview: AdminOverviewData;
  busy: boolean;
  runAction: (fn: () => Promise<void>, successMessage?: string) => Promise<void>;
  onRequestConfirm: (opts: { title: string; description: string; onConfirm: () => Promise<void> }) => void;
}

export const ServicesManagerPanel: React.FC<CommonCatalogProps> = ({
  locale,
  overview,
  busy,
  runAction,
  onRequestConfirm,
}) => {
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcSectionId, setSvcSectionId] = useState<string>(() => overview.sections[0]?.id || '');
  const [svcTypeId, setSvcTypeId] = useState<string>('');
  const [svcSlug, setSvcSlug] = useState('');
  const [svcIcon, setSvcIcon] = useState('Layers');
  const [svcMediaId, setSvcMediaId] = useState('');
  const [svcOrder, setSvcOrder] = useState(10);
  const [svcVisibility, setSvcVisibility] = useState<VisibilityStatus>('visible');

  const [svcArTitle, setSvcArTitle] = useState('');
  const [svcArSummary, setSvcArSummary] = useState('');
  const [svcArContent, setSvcArContent] = useState('');
  const [svcArReq, setSvcArReq] = useState('');
  const [svcArDeliv, setSvcArDeliv] = useState('');

  const [svcEnTitle, setSvcEnTitle] = useState('');
  const [svcEnSummary, setSvcEnSummary] = useState('');
  const [svcEnContent, setSvcEnContent] = useState('');
  const [svcEnReq, setSvcEnReq] = useState('');
  const [svcEnDeliv, setSvcEnDeliv] = useState('');

  const [moveTargets, setMoveTargets] = useState<Record<string, string>>({});

  const resetForm = () => {
    setEditingServiceId(null);
    setSvcSectionId(overview.sections[0]?.id || '');
    setSvcTypeId('');
    setSvcSlug('');
    setSvcIcon('Layers');
    setSvcMediaId('');
    setSvcOrder(overview.services.length + 1);
    setSvcVisibility('visible');
    setSvcArTitle('');
    setSvcArSummary('');
    setSvcArContent('');
    setSvcArReq('');
    setSvcArDeliv('');
    setSvcEnTitle('');
    setSvcEnSummary('');
    setSvcEnContent('');
    setSvcEnReq('');
    setSvcEnDeliv('');
  };

  useEffect(() => {
    if (!editingServiceId) {
      setSvcOrder(overview.services.length + 1);
    }
  }, [overview.services.length, editingServiceId]);

  const loadForEdit = (svc: ServiceWithTranslations) => {
    setEditingServiceId(svc.id);
    setSvcSectionId(svc.sectionId);
    setSvcTypeId(svc.serviceTypeId || '');
    setSvcSlug(svc.slug);
    setSvcIcon(svc.iconName || 'Layers');
    setSvcMediaId(svc.mediaAssetId || '');
    setSvcOrder(svc.sortOrder);
    setSvcVisibility(svc.visibility);
    setSvcArTitle(svc.translations.ar.title);
    setSvcArSummary(svc.translations.ar.summary);
    setSvcArContent(svc.translations.ar.content);
    setSvcArReq(svc.translations.ar.requirements);
    setSvcArDeliv(svc.translations.ar.deliverables);
    setSvcEnTitle(svc.translations.en.title);
    setSvcEnSummary(svc.translations.en.summary);
    setSvcEnContent(svc.translations.en.content);
    setSvcEnReq(svc.translations.en.requirements);
    setSvcEnDeliv(svc.translations.en.deliverables);
  };

  const sectionMap = new Map(overview.sections.map((s) => [s.id, s]));
  const typeMap = new Map(overview.serviceTypes.map((t) => [t.id, t]));
  const selectedMediaUrl = overview.mediaAssets.find((m) => m.id === svcMediaId)?.url || null;

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAction(async () => {
            await api.upsertService({
              id: editingServiceId || undefined,
              sectionId: svcSectionId || overview.sections[0]?.id,
              serviceTypeId: svcTypeId || null,
              slug: svcSlug,
              iconName: svcIcon,
              mediaAssetId: svcMediaId || null,
              sortOrder: Number(svcOrder) || 1,
              visibility: svcVisibility,
              translations: {
                ar: {
                  title: svcArTitle,
                  summary: svcArSummary,
                  content: svcArContent,
                  requirements: svcArReq,
                  deliverables: svcArDeliv,
                },
                en: {
                  title: svcEnTitle,
                  summary: svcEnSummary,
                  content: svcEnContent,
                  requirements: svcEnReq,
                  deliverables: svcEnDeliv,
                },
              },
            });
            resetForm();
          }, editingServiceId ? (locale === 'ar' ? 'تم تحديث بيانات الخدمة' : 'Service updated') : locale === 'ar' ? 'تمت إضافة الخدمة الجديدة' : 'New service created');
        }}
        className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD6CA] pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
              {editingServiceId
                ? locale === 'ar'
                  ? 'تعديل الخدمة المحددة'
                  : 'Edit Selected Service'
                : locale === 'ar'
                ? 'إضافة خدمة جديدة'
                : 'Add New Service'}
            </h2>
            <p className="mt-0.5 text-xs text-[#525B6C]">
              {locale === 'ar'
                ? 'لا توجد أسعار ثابتة على الخدمات؛ يتم الاتفاق على التكلفة والمدة عبر المحادثة المباشرة.'
                : 'No fixed pricing fields; scope and pricing are agreed directly in conversation.'}
            </p>
          </div>
          {editingServiceId ? (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs font-semibold text-[#525B6C]"
            >
              {locale === 'ar' ? 'إلغاء التعديل / خدمة جديدة' : 'Cancel Edit'}
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className="block text-[11px] font-semibold text-[#525B6C]">
              {locale === 'ar' ? 'القسم' : 'Section'}
            </label>
            <select
              value={svcSectionId}
              onChange={(e) => setSvcSectionId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-2.5 py-2 text-xs"
            >
              {overview.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.translations[locale].name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#525B6C]">
              {locale === 'ar' ? 'نوع الخدمة' : 'Service Type'}
            </label>
            <select
              value={svcTypeId}
              onChange={(e) => setSvcTypeId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-2.5 py-2 text-xs"
            >
              <option value="">{locale === 'ar' ? 'غير محدد' : 'None'}</option>
              {overview.serviceTypes.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.translations[locale].name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#525B6C]">Slug</label>
            <input
              type="text"
              required
              dir="ltr"
              value={svcSlug}
              onChange={(e) => setSvcSlug(e.target.value)}
              placeholder="service-slug"
              className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-2.5 py-2 font-mono text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#525B6C]">
              {locale === 'ar' ? 'الأيقونة' : 'Icon'}
            </label>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#DDD6CA] bg-white text-[var(--color-sanad-navy)]">
                {renderCmsIcon(svcIcon, 'h-4 w-4')}
              </span>
              <select
                value={svcIcon}
                onChange={(e) => setSvcIcon(e.target.value)}
                className="w-full rounded-lg border border-[#DDD6CA] bg-white px-2 py-2 text-xs"
              >
                {SELECTABLE_ICON_NAMES.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#525B6C]">
              {locale === 'ar' ? 'الظهور' : 'Visibility'}
            </label>
            <select
              value={svcVisibility}
              onChange={(e) => setSvcVisibility(e.target.value as VisibilityStatus)}
              className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-2.5 py-2 text-xs"
            >
              <option value="visible">{locale === 'ar' ? 'ظاهرة' : 'visible'}</option>
              <option value="hidden">{locale === 'ar' ? 'مخفية' : 'hidden'}</option>
              <option value="archived">{locale === 'ar' ? 'مؤرشفة' : 'archived'}</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#525B6C]">
              {locale === 'ar' ? 'الترتيب' : 'Sort Order'}
            </label>
            <input
              type="number"
              value={svcOrder}
              onChange={(e) => setSvcOrder(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-2.5 py-2 text-xs tabular-nums"
            />
          </div>
        </div>

        {/* Service Image Selector + Inline Upload */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#DDD6CA] bg-white p-3">
          {selectedMediaUrl ? (
            <img
              src={selectedMediaUrl}
              alt={svcArTitle || 'Service image'}
              referrerPolicy="no-referrer"
              className="h-12 w-16 rounded border border-[#DDD6CA] object-cover"
            />
          ) : null}
          <div className="flex-1">
            <label className="block text-[11px] font-semibold text-[#525B6C]">
              {locale === 'ar' ? 'صورة الخدمة من مكتبة الوسائط' : 'Service Image from Media Library'}
            </label>
            <select
              value={svcMediaId}
              onChange={(e) => setSvcMediaId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            >
              <option value="">{locale === 'ar' ? 'بدون صورة' : 'No Image'}</option>
              {overview.mediaAssets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.category})
                </option>
              ))}
            </select>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DDD6CA] px-3 py-2 text-xs font-semibold text-[var(--color-sanad-navy)]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'ar' ? 'رفع صورة جديدة' : 'Upload Image'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                runAction(async () => {
                  const contentBase64 = await fileToBase64(f);
                  const res = await api.uploadMediaAsset({
                    category: 'service',
                    title: svcArTitle || f.name,
                    originalName: f.name,
                    mimeType: f.type || 'image/png',
                    contentBase64,
                    altTextAr: svcArTitle || f.name,
                    altTextEn: svcEnTitle || f.name,
                  });
                  setSvcMediaId(res.asset.id);
                }, locale === 'ar' ? 'تم رفع الصورة وربطها بالنموذج' : 'Image uploaded and selected');
              }}
            />
          </label>
        </div>

        {/* Bilingual Service Fields */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3.5">
            <p className="text-xs font-bold text-[var(--color-sanad-navy)]">المحتوى العربي</p>
            <input
              type="text"
              required
              value={svcArTitle}
              onChange={(e) => setSvcArTitle(e.target.value)}
              placeholder="اسم الخدمة بالعربية"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={svcArSummary}
              onChange={(e) => setSvcArSummary(e.target.value)}
              placeholder="الملخص التعريفي المختصر"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              required
              value={svcArContent}
              onChange={(e) => setSvcArContent(e.target.value)}
              placeholder="الوصف والتفاصيل الكاملة"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={svcArReq}
              onChange={(e) => setSvcArReq(e.target.value)}
              placeholder="متطلبات الخدمة (مثال: المخطط الأولي، وصف المشروع)"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={svcArDeliv}
              onChange={(e) => setSvcArDeliv(e.target.value)}
              placeholder="المخرجات المتوقعة (مثال: تقرير فني، ملفات CAD)"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3.5" dir="ltr">
            <p className="text-xs font-bold text-[var(--color-sanad-navy)]">English Content</p>
            <input
              type="text"
              required
              value={svcEnTitle}
              onChange={(e) => setSvcEnTitle(e.target.value)}
              placeholder="Service Title"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={svcEnSummary}
              onChange={(e) => setSvcEnSummary(e.target.value)}
              placeholder="Short Summary"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              required
              value={svcEnContent}
              onChange={(e) => setSvcEnContent(e.target.value)}
              placeholder="Detailed Scope & Description"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={svcEnReq}
              onChange={(e) => setSvcEnReq(e.target.value)}
              placeholder="Service Requirements"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={svcEnDeliv}
              onChange={(e) => setSvcEnDeliv(e.target.value)}
              placeholder="Expected Deliverables"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-sanad-accent)] px-5 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {editingServiceId
              ? locale === 'ar'
                ? 'حفظ تعديلات الخدمة'
                : 'Update Service'
              : locale === 'ar'
              ? 'إضافة الخدمة'
              : 'Save Service'}
          </span>
        </button>
      </form>

      {/* Services List */}
      <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 divide-y divide-[#DDD6CA]">
        {overview.services.map((svc) => {
          const secName = sectionMap.get(svc.sectionId)?.translations[locale].name || '';
          const typeName = svc.serviceTypeId ? typeMap.get(svc.serviceTypeId)?.translations[locale].name : '';
          const targetMoveSection = moveTargets[svc.id] ?? svc.sectionId;
          return (
            <div key={svc.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs">
              <div className="flex items-center gap-3">
                {svc.imageUrl ? (
                  <img
                    src={svc.imageUrl}
                    alt={svc.translations[locale].title}
                    referrerPolicy="no-referrer"
                    className="h-10 w-14 rounded border border-[#DDD6CA] object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded border border-[#DDD6CA] bg-white text-[var(--color-sanad-navy)]">
                    {renderCmsIcon(svc.iconName, 'h-4 w-4')}
                  </span>
                )}
                <div>
                  <p className="font-bold text-[var(--color-sanad-navy)]">{svc.translations[locale].title}</p>
                  <p className="text-[11px] text-[#525B6C]">
                    {secName}
                    {typeName ? ` · ${typeName}` : ''} · {svc.visibility} · #{svc.sortOrder}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* Quick Move Section */}
                <div className="flex items-center gap-1">
                  <select
                    aria-label={`Move ${svc.slug} to section`}
                    value={targetMoveSection}
                    onChange={(e) => setMoveTargets((prev) => ({ ...prev, [svc.id]: e.target.value }))}
                    className="rounded border border-[#DDD6CA] bg-white px-2 py-1 text-[11px]"
                  >
                    {overview.sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.translations[locale].name}
                      </option>
                    ))}
                  </select>
                  {targetMoveSection !== svc.sectionId ? (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          () => api.moveService(svc.id, targetMoveSection).then(() => {}),
                          locale === 'ar' ? 'تم نقل الخدمة إلى القسم المحدد' : 'Service moved to section'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-[var(--color-sanad-navy)] bg-[var(--color-sanad-navy)] px-2 py-1 text-[11px] font-semibold text-white"
                    >
                      <FolderInput className="h-3 w-3" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'نقل' : 'Move'}</span>
                    </button>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => loadForEdit(svc)}
                  className="inline-flex items-center gap-1 rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[var(--color-sanad-navy)]"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  <span>{locale === 'ar' ? 'تعديل' : 'Edit'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      api
                        .upsertService({
                          id: svc.id,
                          sectionId: svc.sectionId,
                          serviceTypeId: svc.serviceTypeId,
                          slug: svc.slug,
                          iconName: svc.iconName,
                          mediaAssetId: svc.mediaAssetId,
                          sortOrder: svc.sortOrder,
                          visibility: svc.visibility === 'visible' ? 'hidden' : 'visible',
                          imageUrl: svc.imageUrl,
                          translations: svc.translations,
                        })
                        .then(() => {})
                    )
                  }
                  className="rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[var(--color-sanad-navy)]"
                >
                  {svc.visibility === 'visible' ? (locale === 'ar' ? 'إخفاء' : 'Hide') : (locale === 'ar' ? 'إظهار' : 'Show')}
                </button>

                {svc.visibility !== 'archived' ? (
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        () =>
                          api
                            .upsertService({
                              id: svc.id,
                              sectionId: svc.sectionId,
                              serviceTypeId: svc.serviceTypeId,
                              slug: svc.slug,
                              iconName: svc.iconName,
                              mediaAssetId: svc.mediaAssetId,
                              sortOrder: svc.sortOrder,
                              visibility: 'archived',
                              imageUrl: svc.imageUrl,
                              translations: svc.translations,
                            })
                            .then(() => {}),
                        locale === 'ar' ? 'تمت أرشفة الخدمة' : 'Service archived'
                      )
                    }
                    className="rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[#525B6C]"
                  >
                    {locale === 'ar' ? 'أرشفة' : 'Archive'}
                  </button>
                ) : null}

                <button
                  type="button"
                  aria-label={`Delete service ${svc.slug}`}
                  onClick={() =>
                    onRequestConfirm({
                      title: locale === 'ar' ? 'حذف الخدمة' : 'Delete Service',
                      description:
                        locale === 'ar'
                          ? `هل تريد حذف الخدمة "${svc.translations.ar.title}"؟ في حال ارتباطها بطلبات قائمة سيُطلب منك إخفاؤها أو أرشفتها بدل الحذف.`
                          : `Delete service "${svc.translations.en.title}"? Services linked to existing requests must be hidden or archived.`,
                      onConfirm: () =>
                        runAction(
                          () => api.deleteService(svc.id).then(() => {}),
                          locale === 'ar' ? 'تم حذف الخدمة' : 'Service deleted'
                        ),
                    })
                  }
                  className="rounded border border-red-200 bg-white p-1.5 text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ServiceTypesManagerPanel: React.FC<CommonCatalogProps> = ({
  locale,
  overview,
  busy,
  runAction,
  onRequestConfirm,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slug, setSlug] = useState('');
  const [iconName, setIconName] = useState('Compass');
  const [mediaId, setMediaId] = useState('');
  const [sortOrder, setSortOrder] = useState(1);
  const [visibility, setVisibility] = useState<VisibilityStatus>('visible');
  const [arName, setArName] = useState('');
  const [arDesc, setArDesc] = useState('');
  const [enName, setEnName] = useState('');
  const [enDesc, setEnDesc] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setSlug('');
    setIconName('Compass');
    setMediaId('');
    setSortOrder(overview.serviceTypes.length + 1);
    setVisibility('visible');
    setArName('');
    setArDesc('');
    setEnName('');
    setEnDesc('');
  };

  useEffect(() => {
    if (!editingId) {
      setSortOrder(overview.serviceTypes.length + 1);
    }
  }, [overview.serviceTypes.length, editingId]);

  const loadForEdit = (st: ServiceTypeWithTranslations) => {
    setEditingId(st.id);
    setSlug(st.slug);
    setIconName(st.iconName || 'Compass');
    setMediaId(st.mediaAssetId || '');
    setSortOrder(st.sortOrder);
    setVisibility(st.visibility);
    setArName(st.translations.ar.name);
    setArDesc(st.translations.ar.description);
    setEnName(st.translations.en.name);
    setEnDesc(st.translations.en.description);
  };

  const moveServiceType = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= overview.serviceTypes.length) return;
    const reordered = [...overview.serviceTypes];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    runAction(async () => {
      await Promise.all(
        reordered.map((item, idx) => {
          const desiredOrder = idx + 1;
          if (item.sortOrder === desiredOrder) return Promise.resolve();
          return api.upsertServiceType({
            id: item.id,
            slug: item.slug,
            iconName: item.iconName,
            mediaAssetId: item.mediaAssetId,
            sortOrder: desiredOrder,
            visibility: item.visibility,
            translations: item.translations,
          });
        })
      );
    }, locale === 'ar' ? 'تم إعادة ترتيب أنواع الخدمات' : 'Service types reordered');
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAction(async () => {
            await api.upsertServiceType({
              id: editingId || undefined,
              slug,
              iconName,
              mediaAssetId: mediaId || null,
              sortOrder: Number(sortOrder) || 1,
              visibility,
              translations: {
                ar: { name: arName, description: arDesc },
                en: { name: enName, description: enDesc },
              },
            });
            resetForm();
          }, locale === 'ar' ? 'تم حفظ نوع الخدمة' : 'Service type saved');
        }}
        className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#DDD6CA] pb-2">
          <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
            {editingId
              ? locale === 'ar'
                ? 'تعديل نوع الخدمة'
                : 'Edit Service Type'
              : locale === 'ar'
              ? 'إضافة نوع خدمة جديد'
              : 'Add Service Type'}
          </h2>
          {editingId ? (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-[#525B6C]">
              {locale === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <input
            type="text"
            required
            dir="ltr"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="type-slug"
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 font-mono text-xs"
          />
          <select
            value={iconName}
            onChange={(e) => setIconName(e.target.value)}
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          >
            {SELECTABLE_ICON_NAMES.map((ic) => (
              <option key={ic} value={ic}>
                {ic}
              </option>
            ))}
          </select>
          <select
            value={mediaId}
            onChange={(e) => setMediaId(e.target.value)}
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          >
            <option value="">{locale === 'ar' ? 'بدون صورة' : 'No image'}</option>
            {overview.mediaAssets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as VisibilityStatus)}
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          >
            <option value="visible">visible</option>
            <option value="hidden">hidden</option>
            <option value="archived">archived</option>
          </select>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3">
            <input
              type="text"
              required
              value={arName}
              onChange={(e) => setArName(e.target.value)}
              placeholder="اسم النوع بالعربية"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={arDesc}
              onChange={(e) => setArDesc(e.target.value)}
              placeholder="وصف النوع بالعربية"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3" dir="ltr">
            <input
              type="text"
              required
              value={enName}
              onChange={(e) => setEnName(e.target.value)}
              placeholder="Type Name EN"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={enDesc}
              onChange={(e) => setEnDesc(e.target.value)}
              placeholder="Type Description EN"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>

        <button type="submit" disabled={busy} className="rounded-lg bg-[var(--color-sanad-accent)] px-5 py-2 text-xs font-semibold text-white">
          {editingId ? (locale === 'ar' ? 'تحديث النوع' : 'Update Type') : locale === 'ar' ? 'إضافة النوع' : 'Save Type'}
        </button>
      </form>

      <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 divide-y divide-[#DDD6CA]">
        {overview.serviceTypes.map((st, idx) => (
          <div key={st.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded border border-[#DDD6CA] bg-white text-[var(--color-sanad-navy)]">
                {renderCmsIcon(st.iconName, 'h-4 w-4')}
              </span>
              <div>
                <p className="font-bold text-[var(--color-sanad-navy)]">
                  {st.translations.ar.name} / {st.translations.en.name}
                </p>
                <p className="text-[11px] text-[#525B6C]">
                  {st.slug} · {st.visibility} · #{st.sortOrder}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={idx === 0 || busy}
                aria-label={`Move up service type ${st.slug}`}
                onClick={() => moveServiceType(idx, -1)}
                className="rounded border border-[#DDD6CA] bg-white p-1.5 text-[var(--color-sanad-navy)] disabled:opacity-40"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={idx === overview.serviceTypes.length - 1 || busy}
                aria-label={`Move down service type ${st.slug}`}
                onClick={() => moveServiceType(idx, 1)}
                className="rounded border border-[#DDD6CA] bg-white p-1.5 text-[var(--color-sanad-navy)] disabled:opacity-40"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => loadForEdit(st)}
                className="rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[var(--color-sanad-navy)]"
              >
                {locale === 'ar' ? 'تعديل' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() =>
                  runAction(() =>
                    api
                      .upsertServiceType({
                        id: st.id,
                        slug: st.slug,
                        iconName: st.iconName,
                        mediaAssetId: st.mediaAssetId,
                        sortOrder: st.sortOrder,
                        visibility: st.visibility === 'visible' ? 'hidden' : 'visible',
                        translations: st.translations,
                      })
                      .then(() => {})
                  )
                }
                className="rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold"
              >
                {st.visibility === 'visible' ? (locale === 'ar' ? 'إخفاء' : 'Hide') : (locale === 'ar' ? 'إظهار' : 'Show')}
              </button>
              <button
                type="button"
                aria-label={`Delete service type ${st.slug}`}
                onClick={() =>
                  onRequestConfirm({
                    title: locale === 'ar' ? 'حذف نوع الخدمة' : 'Delete Service Type',
                    description:
                      locale === 'ar'
                        ? `سيتم حذف النوع "${st.translations.ar.name}" وفك ارتباطه بالخدمات دون حذف الخدمات نفسها.`
                        : `Delete type "${st.translations.en.name}"? Linked services will remain intact.`,
                    onConfirm: () =>
                      runAction(
                        () => api.deleteServiceType(st.id).then(() => {}),
                        locale === 'ar' ? 'تم حذف نوع الخدمة' : 'Service type deleted'
                      ),
                  })
                }
                className="rounded border border-red-200 bg-white p-1.5 text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SectionsManagerPanel: React.FC<CommonCatalogProps> = ({
  locale,
  overview,
  busy,
  runAction,
  onRequestConfirm,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [secSlug, setSecSlug] = useState('');
  const [secParentId, setSecParentId] = useState('');
  const [secIcon, setSecIcon] = useState('Layers');
  const [secMediaId, setSecMediaId] = useState('');
  const [secOrder, setSecOrder] = useState(10);
  const [secVisibility, setSecVisibility] = useState<VisibilityStatus>('visible');
  const [secArName, setSecArName] = useState('');
  const [secArDesc, setSecArDesc] = useState('');
  const [secEnName, setSecEnName] = useState('');
  const [secEnDesc, setSecEnDesc] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setSecSlug('');
    setSecParentId('');
    setSecIcon('Layers');
    setSecMediaId('');
    setSecOrder(overview.sections.length + 1);
    setSecVisibility('visible');
    setSecArName('');
    setSecArDesc('');
    setSecEnName('');
    setSecEnDesc('');
  };

  useEffect(() => {
    if (!editingId) {
      setSecOrder(overview.sections.length + 1);
    }
  }, [overview.sections.length, editingId]);

  const loadForEdit = (s: SectionWithTranslations) => {
    setEditingId(s.id);
    setSecSlug(s.slug);
    setSecParentId(s.parentSectionId || '');
    setSecIcon(s.iconName || 'Layers');
    setSecMediaId(s.mediaAssetId || '');
    setSecOrder(s.sortOrder);
    setSecVisibility(s.visibility);
    setSecArName(s.translations.ar.name);
    setSecArDesc(s.translations.ar.description);
    setSecEnName(s.translations.en.name);
    setSecEnDesc(s.translations.en.description);
  };

  const sectionMap = new Map(overview.sections.map((s) => [s.id, s]));

  const moveSection = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= overview.sections.length) return;
    const reordered = [...overview.sections];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    runAction(async () => {
      await Promise.all(
        reordered.map((item, idx) => {
          const desiredOrder = idx + 1;
          if (item.sortOrder === desiredOrder) return Promise.resolve();
          return api.upsertSection({
            id: item.id,
            parentSectionId: item.parentSectionId,
            slug: item.slug,
            iconName: item.iconName,
            mediaAssetId: item.mediaAssetId,
            sortOrder: desiredOrder,
            visibility: item.visibility,
            translations: item.translations,
          });
        })
      );
    }, locale === 'ar' ? 'تم إعادة ترتيب الأقسام' : 'Sections reordered');
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAction(async () => {
            await api.upsertSection({
              id: editingId || undefined,
              parentSectionId: secParentId || null,
              slug: secSlug,
              iconName: secIcon,
              mediaAssetId: secMediaId || null,
              sortOrder: Number(secOrder) || 1,
              visibility: secVisibility,
              translations: {
                ar: { name: secArName, description: secArDesc },
                en: { name: secEnName, description: secEnDesc },
              },
            });
            resetForm();
          }, locale === 'ar' ? 'تم حفظ القسم' : 'Section saved');
        }}
        className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#DDD6CA] pb-2">
          <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
            {editingId
              ? locale === 'ar'
                ? 'تعديل القسم أو التصنيف'
                : 'Edit Section'
              : locale === 'ar'
              ? 'إدارة الأقسام الرئيسية والفرعية'
              : 'Sections & Sub-Categories'}
          </h2>
          {editingId ? (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-[#525B6C]">
              {locale === 'ar' ? 'إلغاء التعديل' : 'Cancel Edit'}
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <input
            type="text"
            required
            dir="ltr"
            value={secSlug}
            onChange={(e) => setSecSlug(e.target.value)}
            placeholder="section-slug"
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 font-mono text-xs"
          />
          <select
            value={secParentId}
            onChange={(e) => setSecParentId(e.target.value)}
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          >
            <option value="">{locale === 'ar' ? 'قسم رئيسي (Top-level)' : 'Top-level Section'}</option>
            {overview.sections
              .filter((s) => s.id !== editingId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.translations[locale].name}
                </option>
              ))}
          </select>
          <select
            value={secIcon}
            onChange={(e) => setSecIcon(e.target.value)}
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          >
            {SELECTABLE_ICON_NAMES.map((ic) => (
              <option key={ic} value={ic}>
                {ic}
              </option>
            ))}
          </select>
          <select
            value={secMediaId}
            onChange={(e) => setSecMediaId(e.target.value)}
            className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          >
            <option value="">{locale === 'ar' ? 'بدون صورة' : 'No image'}</option>
            {overview.mediaAssets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <select
              value={secVisibility}
              onChange={(e) => setSecVisibility(e.target.value as VisibilityStatus)}
              className="flex-1 rounded-lg border border-[#DDD6CA] bg-white px-2 py-2 text-xs"
            >
              <option value="visible">visible</option>
              <option value="hidden">hidden</option>
              <option value="archived">archived</option>
            </select>
            <input
              type="number"
              value={secOrder}
              onChange={(e) => setSecOrder(Number(e.target.value))}
              className="w-16 rounded-lg border border-[#DDD6CA] bg-white px-2 py-2 text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3">
            <input
              type="text"
              required
              value={secArName}
              onChange={(e) => setSecArName(e.target.value)}
              placeholder="اسم القسم بالعربية"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={secArDesc}
              onChange={(e) => setSecArDesc(e.target.value)}
              placeholder="وصف القسم بالعربية"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-white p-3" dir="ltr">
            <input
              type="text"
              required
              value={secEnName}
              onChange={(e) => setSecEnName(e.target.value)}
              placeholder="Section Name EN"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={secEnDesc}
              onChange={(e) => setSecEnDesc(e.target.value)}
              placeholder="Section Description EN"
              className="w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>

        <button type="submit" disabled={busy} className="rounded-lg bg-[var(--color-sanad-navy)] px-5 py-2 text-xs font-semibold text-white">
          {editingId ? (locale === 'ar' ? 'تحديث القسم' : 'Update Section') : locale === 'ar' ? 'حفظ القسم' : 'Save Section'}
        </button>
      </form>

      <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 divide-y divide-[#DDD6CA]">
        {overview.sections.map((s, idx) => {
          const parentName = s.parentSectionId ? sectionMap.get(s.parentSectionId)?.translations[locale].name : null;
          return (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded border border-[#DDD6CA] bg-white text-[var(--color-sanad-navy)]">
                  {renderCmsIcon(s.iconName, 'h-4 w-4')}
                </span>
                <div>
                  <p className="font-bold text-[var(--color-sanad-navy)]">
                    {parentName ? `${parentName} / ` : ''}
                    {s.translations.ar.name} / {s.translations.en.name}
                  </p>
                  <p className="text-[11px] text-[#525B6C]">
                    {s.slug} · {s.visibility} · #{s.sortOrder}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0 || busy}
                  aria-label={`Move up section ${s.slug}`}
                  onClick={() => moveSection(idx, -1)}
                  className="rounded border border-[#DDD6CA] bg-white p-1.5 text-[var(--color-sanad-navy)] disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === overview.sections.length - 1 || busy}
                  aria-label={`Move down section ${s.slug}`}
                  onClick={() => moveSection(idx, 1)}
                  className="rounded border border-[#DDD6CA] bg-white p-1.5 text-[var(--color-sanad-navy)] disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => loadForEdit(s)}
                  className="rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold text-[var(--color-sanad-navy)]"
                >
                  {locale === 'ar' ? 'تعديل' : 'Edit'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      api
                        .upsertSection({
                          id: s.id,
                          parentSectionId: s.parentSectionId,
                          slug: s.slug,
                          iconName: s.iconName,
                          mediaAssetId: s.mediaAssetId,
                          sortOrder: s.sortOrder,
                          visibility: s.visibility === 'visible' ? 'hidden' : 'visible',
                          translations: s.translations,
                        })
                        .then(() => {})
                    )
                  }
                  className="rounded border border-[#DDD6CA] bg-white px-2.5 py-1 font-semibold"
                >
                  {s.visibility === 'visible' ? (locale === 'ar' ? 'إخفاء' : 'Hide') : (locale === 'ar' ? 'إظهار' : 'Show')}
                </button>
                <button
                  type="button"
                  aria-label={`Delete section ${s.slug}`}
                  onClick={() =>
                    onRequestConfirm({
                      title: locale === 'ar' ? 'حذف القسم' : 'Delete Section',
                      description:
                        locale === 'ar'
                          ? `هل تريد حذف القسم "${s.translations.ar.name}"؟ يجب أن يكون القسم خاليًا من الخدمات والأقسام الفرعية.`
                          : `Delete section "${s.translations.en.name}"? Section must have no child sub-sections or services.`,
                      onConfirm: () =>
                        runAction(
                          () => api.deleteSection(s.id).then(() => {}),
                          locale === 'ar' ? 'تم حذف القسم' : 'Section deleted'
                        ),
                    })
                  }
                  className="rounded border border-red-200 bg-white p-1.5 text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
