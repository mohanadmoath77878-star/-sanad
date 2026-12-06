import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, Save, Upload } from 'lucide-react';
import type { CmsTextGroup, Locale } from '../../domain/types';
import { api, fileToBase64, type AdminOverviewData } from '../../lib/api';
import { ARABIC_FONT_OPTIONS, LATIN_FONT_OPTIONS } from '../../lib/cms';

interface CommonProps {
  locale: Locale;
  overview: AdminOverviewData;
  busy: boolean;
  runAction: (fn: () => Promise<void>, successMessage?: string) => Promise<void>;
  onRequestConfirm?: (opts: { title: string; description: string; onConfirm: () => Promise<void> }) => void;
}

const TEXT_GROUPS: Array<'all' | CmsTextGroup> = [
  'all',
  'hero',
  'nav',
  'cards',
  'buttons',
  'services',
  'contact',
  'faq',
  'auth',
  'alerts',
  'legal',
  'footer',
];

export const TextsManagerPanel: React.FC<CommonProps> = ({ locale, overview, busy, runAction }) => {
  const [groupFilter, setGroupFilter] = useState<'all' | CmsTextGroup>('all');
  const [search, setSearch] = useState('');
  const [editLocale, setEditLocale] = useState<Locale>(locale);
  const [draftsByLocale, setDraftsByLocale] = useState<{ ar: Record<string, string>; en: Record<string, string> }>({
    ar: {},
    en: {},
  });

  // Add new text key form (e.g. faq.q4 / faq.a4 or custom key)
  const [showNewTextForm, setShowNewTextForm] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newGroup, setNewGroup] = useState<CmsTextGroup>('faq');
  const [newDesc, setNewDesc] = useState('');
  const [newArVal, setNewArVal] = useState('');
  const [newEnVal, setNewEnVal] = useState('');

  const drafts = draftsByLocale[editLocale];

  const filtered = overview.cmsTexts.filter((t) => {
    if (groupFilter !== 'all' && t.group !== groupFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      t.key.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.ar.toLowerCase().includes(q) ||
      t.en.toLowerCase().includes(q)
    );
  });

  const dirtyKeys = Object.keys(drafts).filter((k) => {
    const orig = overview.cmsTexts.find((t) => t.key === k);
    return orig && drafts[k] !== orig[editLocale];
  });

  const handleLocaleSwitch = (nextLoc: Locale) => {
    setEditLocale(nextLoc);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
              {locale === 'ar' ? 'إدارة النصوص والمحتوى' : 'Texts & Copy Manager'}
            </h2>
            <p className="mt-0.5 text-xs text-[#525B6C]">
              {locale === 'ar'
                ? 'عدّل نصوص الواجهة والبطاقات والأزرار والأسئلة الشائعة والتذييل. كل لغة تُحفظ بشكل مستقل تمامًا.'
                : 'Edit UI headlines, buttons, cards, FAQs, legal notices, and footer copy. Each language saves independently.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewTextForm((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-sanad-navy)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === 'ar' ? 'إضافة نص جديد' : 'Add Text Key'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleLocaleSwitch('ar')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                editLocale === 'ar' ? 'bg-[var(--color-sanad-navy)] text-white' : 'border border-[#DDD6CA] bg-white text-[#525B6C]'
              }`}
            >
              العربية (AR)
            </button>
            <button
              type="button"
              onClick={() => handleLocaleSwitch('en')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                editLocale === 'en' ? 'bg-[var(--color-sanad-navy)] text-white' : 'border border-[#DDD6CA] bg-white text-[#525B6C]'
              }`}
            >
              English (EN)
            </button>
          </div>
        </div>

        {showNewTextForm ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await api.upsertCmsText({
                  key: newKey.trim(),
                  group: newGroup,
                  description: newDesc.trim() || newKey.trim(),
                  ar: newArVal,
                  en: newEnVal,
                });
                setNewKey('');
                setNewDesc('');
                setNewArVal('');
                setNewEnVal('');
                setShowNewTextForm(false);
              }, locale === 'ar' ? 'تمت إضافة النص الجديد بنجاح' : 'New text key created');
            }}
            className="rounded-xl border border-[var(--color-sanad-accent)]/40 bg-white p-4 space-y-3"
          >
            <p className="text-xs font-bold text-[var(--color-sanad-accent)]">
              {locale === 'ar' ? 'إضافة مفتاح نص جديد (مثل faq.q4 أو faq.a4)' : 'Create New Text Key (e.g. faq.q4 / faq.a4)'}
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                required
                dir="ltr"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="faq.q4"
                className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 font-mono text-xs"
              />
              <select
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value as CmsTextGroup)}
                className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
              >
                {TEXT_GROUPS.filter((g) => g !== 'all').map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder={locale === 'ar' ? 'وصف مختصر للحقل' : 'Short description'}
                className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              <input
                type="text"
                required
                value={newArVal}
                onChange={(e) => setNewArVal(e.target.value)}
                placeholder="النص العربي"
                className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                required
                dir="ltr"
                value={newEnVal}
                onChange={(e) => setNewEnVal(e.target.value)}
                placeholder="English text"
                className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[var(--color-sanad-accent)] px-4 py-1.5 text-xs font-semibold text-white"
              >
                {locale === 'ar' ? 'حفظ المفتاح الجديد' : 'Create Text'}
              </button>
              <button
                type="button"
                onClick={() => setShowNewTextForm(false)}
                className="rounded-lg border border-[#DDD6CA] px-4 py-1.5 text-xs font-semibold text-[#525B6C]"
              >
                {locale === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </form>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {TEXT_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                  groupFilter === g ? 'bg-[var(--color-sanad-accent)] text-white' : 'border border-[#DDD6CA] bg-white text-[#525B6C]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === 'ar' ? 'ابحث في النصوص...' : 'Filter texts...'}
            className="w-full max-w-xs rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs"
          />
        </div>

        {dirtyKeys.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-sanad-accent)]/50 bg-white px-4 py-2.5">
            <span className="text-xs font-semibold text-[var(--color-sanad-navy)]">
              {locale === 'ar'
                ? `يوجد ${dirtyKeys.length} تعديلات غير محفوظة`
                : `${dirtyKeys.length} unsaved text changes`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setDraftsByLocale((prev) => ({
                    ...prev,
                    [editLocale]: {},
                  }))
                }
                className="rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs font-semibold text-[#525B6C]"
              >
                {locale === 'ar' ? 'إلغاء التعديلات' : 'Discard'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    await api.bulkUpdateCmsTexts(
                      dirtyKeys.map((key) => ({
                        key,
                        locale: editLocale,
                        value: drafts[key],
                      }))
                    );
                    setDraftsByLocale((prev) => ({
                      ...prev,
                      [editLocale]: {},
                    }));
                  }, locale === 'ar' ? 'تم حفظ النصوص وتحديث الواجهة مباشرة' : 'Texts saved and published live')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-sanad-accent)] px-4 py-1.5 text-xs font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === 'ar' ? 'حفظ التعديلات' : 'Save Changes'}</span>
              </button>
            </div>
          </div>
        ) : null}

        <div className="divide-y divide-[#DDD6CA] rounded-xl border border-[#DDD6CA] bg-white px-4">
          {filtered.map((entry) => {
            const currentValue = drafts[entry.key] !== undefined ? drafts[entry.key] : entry[editLocale];
            const isDirty = drafts[entry.key] !== undefined && drafts[entry.key] !== entry[editLocale];
            return (
              <div key={entry.key} className="grid grid-cols-1 gap-2 py-3.5 md:grid-cols-12 md:items-center">
                <div className="md:col-span-4">
                  <p className="text-xs font-bold text-[var(--color-sanad-navy)]">{entry.description}</p>
                  <p className="font-mono text-[10px] text-[#525B6C]">
                    {entry.key} · {entry.group}
                  </p>
                </div>
                <div className="flex items-center gap-2 md:col-span-8">
                  <textarea
                    rows={currentValue.length > 75 ? 2 : 1}
                    dir={editLocale === 'ar' ? 'rtl' : 'ltr'}
                    aria-label={`${entry.key} (${editLocale})`}
                    value={currentValue}
                    onChange={(e) =>
                      setDraftsByLocale((prev) => ({
                        ...prev,
                        [editLocale]: { ...prev[editLocale], [entry.key]: e.target.value },
                      }))
                    }
                    className={`w-full rounded-lg border px-3 py-1.5 text-xs ${
                      isDirty ? 'border-[var(--color-sanad-accent)] bg-[#FFF8F4]' : 'border-[#DDD6CA] bg-[var(--color-sanad-surface)]'
                    }`}
                  />
                  {isDirty ? (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(async () => {
                          await api.upsertCmsText({
                            key: entry.key,
                            locale: editLocale,
                            value: currentValue,
                          });
                          setDraftsByLocale((prev) => {
                            const nextLocaleDrafts = { ...prev[editLocale] };
                            delete nextLocaleDrafts[entry.key];
                            return { ...prev, [editLocale]: nextLocaleDrafts };
                          });
                        }, locale === 'ar' ? 'تم حفظ النص' : 'Text saved')
                      }
                      className="rounded-lg bg-[var(--color-sanad-navy)] px-3 py-1.5 text-[11px] font-semibold text-white whitespace-nowrap"
                    >
                      {locale === 'ar' ? 'حفظ' : 'Save'}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const LanguagesManagerPanel: React.FC<CommonProps> = ({ locale, overview, busy, runAction }) => {
  const [search, setSearch] = useState('');
  const [arDrafts, setArDrafts] = useState<Record<string, string>>({});
  const [enDrafts, setEnDrafts] = useState<Record<string, string>>({});

  const filtered = overview.cmsTexts.filter((t) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return t.key.toLowerCase().includes(q) || t.ar.toLowerCase().includes(q) || t.en.toLowerCase().includes(q);
  });

  return (
    <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD6CA] pb-3">
        <div>
          <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'إدارة اللغات (العربية والإنجليزية بشكل مستقل)' : 'Independent Bilingual Languages Manager'}
          </h2>
          <p className="mt-0.5 text-xs text-[#525B6C]">
            {locale === 'ar'
              ? 'حفظ النص العربي لا يمس النص الإنجليزي مطلقًا، وحفظ النص الإنجليزي لا يمس النص العربي.'
              : 'Saving Arabic never touches English, and saving English never touches Arabic.'}
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={locale === 'ar' ? 'ابحث بالمفتاح أو النص...' : 'Search keys or translations...'}
          className="w-full max-w-xs rounded-lg border border-[#DDD6CA] bg-white px-3 py-1.5 text-xs"
        />
      </div>

      <div className="space-y-3">
        {filtered.map((entry) => {
          const arVal = arDrafts[entry.key] !== undefined ? arDrafts[entry.key] : entry.ar;
          const enVal = enDrafts[entry.key] !== undefined ? enDrafts[entry.key] : entry.en;
          const arChanged = arVal !== entry.ar;
          const enChanged = enVal !== entry.en;

          return (
            <div key={entry.key} className="rounded-xl border border-[#DDD6CA] bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[var(--color-sanad-navy)]">{entry.description}</span>
                <span className="font-mono text-[#525B6C]">{entry.key}</span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Arabic Column */}
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-[#525B6C]">العربية (AR)</label>
                    <input
                      type="text"
                      dir="rtl"
                      aria-label={`${entry.key} ar`}
                      value={arVal}
                      onChange={(e) => setArDrafts((prev) => ({ ...prev, [entry.key]: e.target.value }))}
                      className="mt-0.5 w-full rounded border border-[#DDD6CA] bg-[var(--color-sanad-surface)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || !arChanged}
                    onClick={() =>
                      runAction(async () => {
                        await api.upsertCmsText({ key: entry.key, locale: 'ar', value: arVal });
                        setArDrafts((prev) => {
                          const next = { ...prev };
                          delete next[entry.key];
                          return next;
                        });
                      }, `تم حفظ النص العربي (${entry.key}) دون تعديل الإنجليزية`)
                    }
                    className="mt-4 rounded border border-[#DDD6CA] bg-[var(--color-sanad-navy)] px-2.5 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40"
                  >
                    {locale === 'ar' ? 'حفظ AR' : 'Save AR'}
                  </button>
                </div>

                {/* English Column */}
                <div className="flex items-start gap-2" dir="ltr">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-[#525B6C]">English (EN)</label>
                    <input
                      type="text"
                      dir="ltr"
                      aria-label={`${entry.key} en`}
                      value={enVal}
                      onChange={(e) => setEnDrafts((prev) => ({ ...prev, [entry.key]: e.target.value }))}
                      className="mt-0.5 w-full rounded border border-[#DDD6CA] bg-[var(--color-sanad-surface)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || !enChanged}
                    onClick={() =>
                      runAction(async () => {
                        await api.upsertCmsText({ key: entry.key, locale: 'en', value: enVal });
                        setEnDrafts((prev) => {
                          const next = { ...prev };
                          delete next[entry.key];
                          return next;
                        });
                      }, `Saved English (${entry.key}) without modifying Arabic`)
                    }
                    className="mt-4 rounded border border-[#DDD6CA] bg-[var(--color-sanad-accent)] px-2.5 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40"
                  >
                    Save EN
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const BrandIdentityPanel: React.FC<CommonProps> = ({
  locale,
  overview,
  busy,
  runAction,
  onRequestConfirm,
}) => {
  const b = overview.brandIdentity;
  const [logoMediaId, setLogoMediaId] = useState(b.logoMediaId || '');
  const [heroMediaId, setHeroMediaId] = useState(b.heroBackgroundMediaId || '');
  const [canvasColor, setCanvasColor] = useState(b.canvasColor);
  const [surfaceColor, setSurfaceColor] = useState(b.surfaceColor);
  const [navyColor, setNavyColor] = useState(b.navyColor);
  const [accentColor, setAccentColor] = useState(b.accentColor);
  const [arabicFont, setArabicFont] = useState(b.arabicFont);
  const [latinFont, setLatinFont] = useState(b.latinFont);
  const [baseFontSizePx, setBaseFontSizePx] = useState(b.baseFontSizePx);
  const [introTextAr, setIntroTextAr] = useState(b.introTextAr);
  const [introTextEn, setIntroTextEn] = useState(b.introTextEn);

  useEffect(() => {
    setLogoMediaId(b.logoMediaId || '');
    setHeroMediaId(b.heroBackgroundMediaId || '');
    setCanvasColor(b.canvasColor);
    setSurfaceColor(b.surfaceColor);
    setNavyColor(b.navyColor);
    setAccentColor(b.accentColor);
    setArabicFont(b.arabicFont);
    setLatinFont(b.latinFont);
    setBaseFontSizePx(b.baseFontSizePx);
    setIntroTextAr(b.introTextAr);
    setIntroTextEn(b.introTextEn);
  }, [b]);

  const logoUrl = overview.mediaAssets.find((m) => m.id === logoMediaId)?.url || null;
  const heroBgUrl = overview.mediaAssets.find((m) => m.id === heroMediaId)?.url || b.heroBackgroundUrl || null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        runAction(
          () =>
            api
              .updateBrandIdentity({
                logoMediaId: logoMediaId || null,
                heroBackgroundMediaId: heroMediaId || null,
                canvasColor,
                surfaceColor,
                navyColor,
                accentColor,
                arabicFont,
                latinFont,
                baseFontSizePx: Number(baseFontSizePx),
                introTextAr,
                introTextEn,
              })
              .then(() => {}),
          locale === 'ar' ? 'تم تحديث الهوية البصرية وتطبيقها فورًا على المنصة' : 'Brand identity updated live'
        );
      }}
      className="space-y-6 rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD6CA] pb-3">
        <div>
          <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'إدارة الهوية البصرية والشعار والألوان والخطوط' : 'Brand Identity Manager'}
          </h2>
          <p className="mt-0.5 text-xs text-[#525B6C]">
            {locale === 'ar'
              ? 'غيّر شعار المنصة، الخلفية، الألوان الأساسية، الخطوط وحجم الخط، أو استعد الهوية الرسمية لسند بنقرة واحدة.'
              : 'Configure platform logo, hero visual, color palette, typography, or reset to official SANAD identity.'}
          </p>
        </div>

        {onRequestConfirm ? (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onRequestConfirm({
                title: locale === 'ar' ? 'استعادة الهوية الرسمية لسند' : 'Reset to Official SANAD Identity',
                description:
                  locale === 'ar'
                    ? 'ستعود الألوان إلى (#F2EFE9 / #14213D / #FF6B1A) والخطوط إلى IBM Plex Sans Arabic و Inter.'
                    : 'Colors will reset to (#F2EFE9 / #14213D / #FF6B1A) and fonts to IBM Plex Sans Arabic & Inter.',
                onConfirm: () =>
                  runAction(
                    () => api.resetBrandIdentity().then(() => {}),
                    locale === 'ar' ? 'تمت استعادة الهوية الرسمية لسند' : 'Official identity restored'
                  ),
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--color-sanad-navy)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'ar' ? 'استعادة الهوية الرسمية' : 'Reset Official Identity'}</span>
          </button>
        ) : null}
      </div>

      {/* Logo & Hero Visual */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-[#DDD6CA] bg-white p-4 space-y-3">
          <p className="text-xs font-bold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'شعار المنصة (Logo)' : 'Platform Logo'}
          </p>
          <div className="flex items-center gap-3">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo preview" referrerPolicy="no-referrer" className="h-12 w-auto rounded border border-[#DDD6CA]" />
            ) : (
              <div className="flex h-12 items-center rounded border border-dashed border-[#DDD6CA] px-3 text-[11px] text-[#525B6C]">
                {locale === 'ar' ? 'الشعار النصي الرسمي' : 'Default Wordmark'}
              </div>
            )}
            <label className="cursor-pointer rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs font-semibold text-[var(--color-sanad-navy)]">
              <Upload className="me-1 inline h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === 'ar' ? 'رفع شعار من الجهاز' : 'Upload Logo'}</span>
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
                      category: 'logo',
                      title: 'Platform Logo',
                      originalName: f.name,
                      mimeType: f.type || 'image/png',
                      contentBase64,
                      altTextAr: 'شعار منصة سند',
                      altTextEn: 'SANAD Platform Logo',
                    });
                    setLogoMediaId(res.asset.id);
                    await api.updateBrandIdentity({ logoMediaId: res.asset.id });
                  }, locale === 'ar' ? 'تم رفع وتفعيل شعار المنصة' : 'Logo uploaded & applied');
                }}
              />
            </label>
          </div>
          <select
            value={logoMediaId}
            onChange={(e) => setLogoMediaId(e.target.value)}
            className="w-full rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
          >
            <option value="">{locale === 'ar' ? 'استخدام الشعار النصي الافتراضي' : 'Use Default Wordmark'}</option>
            {overview.mediaAssets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.category})
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-[#DDD6CA] bg-white p-4 space-y-3">
          <p className="text-xs font-bold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'صورة الغلاف الرئيسي' : 'Hero Visual'}
          </p>
          {heroBgUrl ? (
            <img src={heroBgUrl} alt="Hero preview" referrerPolicy="no-referrer" className="h-20 w-full rounded border border-[#DDD6CA] object-cover" />
          ) : null}
          <select
            value={heroMediaId}
            onChange={(e) => setHeroMediaId(e.target.value)}
            className="w-full rounded-lg border border-[#DDD6CA] px-3 py-1.5 text-xs"
          >
            <option value="">{locale === 'ar' ? 'الصورة الافتراضية' : 'Default Visual'}</option>
            {overview.mediaAssets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.category})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Color Palette */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'خلفية المنصة' : 'Canvas', val: canvasColor, set: setCanvasColor },
          { label: locale === 'ar' ? 'خلفية البطاقات' : 'Surface', val: surfaceColor, set: setSurfaceColor },
          { label: locale === 'ar' ? 'اللون الأساسي (Navy)' : 'Primary Navy', val: navyColor, set: setNavyColor },
          { label: locale === 'ar' ? 'اللون المميز (Accent)' : 'Accent Orange', val: accentColor, set: setAccentColor },
        ].map((c) => (
          <div key={c.label} className="rounded-lg border border-[#DDD6CA] bg-white p-3 space-y-1.5">
            <label className="block text-[11px] font-semibold text-[#525B6C]">{c.label}</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={/^#[0-9A-Fa-f]{6}$/.test(c.val) ? c.val : '#14213D'}
                onChange={(e) => c.set(e.target.value)}
                className="h-8 w-10 rounded border border-[#DDD6CA] p-0.5"
              />
              <input
                type="text"
                dir="ltr"
                value={c.val}
                onChange={(e) => c.set(e.target.value)}
                className="w-full rounded border border-[#DDD6CA] px-2 py-1 font-mono text-xs"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Typography */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[#DDD6CA] bg-white p-3">
          <label className="block text-[11px] font-semibold text-[#525B6C]">
            {locale === 'ar' ? 'الخط العربي' : 'Arabic Font'}
          </label>
          <select
            value={arabicFont}
            onChange={(e) => setArabicFont(e.target.value)}
            className="mt-1 w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
          >
            {ARABIC_FONT_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-[#DDD6CA] bg-white p-3">
          <label className="block text-[11px] font-semibold text-[#525B6C]">
            {locale === 'ar' ? 'الخط الإنجليزي' : 'Latin Font'}
          </label>
          <select
            value={latinFont}
            onChange={(e) => setLatinFont(e.target.value)}
            className="mt-1 w-full rounded border border-[#DDD6CA] px-2.5 py-1.5 text-xs"
          >
            {LATIN_FONT_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-[#DDD6CA] bg-white p-3">
          <label className="block text-[11px] font-semibold text-[#525B6C]">
            {locale === 'ar' ? `حجم الخط الأساسي (${baseFontSizePx}px)` : `Base Font Size (${baseFontSizePx}px)`}
          </label>
          <input
            type="range"
            min={13}
            max={20}
            value={baseFontSizePx}
            onChange={(e) => setBaseFontSizePx(Number(e.target.value))}
            className="mt-2 w-full"
          />
        </div>
      </div>

      {/* Intro Text */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <input
          type="text"
          value={introTextAr}
          onChange={(e) => setIntroTextAr(e.target.value)}
          placeholder="النص التعريفي المختصر بالعربية"
          className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
        />
        <input
          type="text"
          dir="ltr"
          value={introTextEn}
          onChange={(e) => setIntroTextEn(e.target.value)}
          placeholder="Intro Text EN"
          className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
        />
      </div>

      <button type="submit" disabled={busy} className="rounded-lg bg-[var(--color-sanad-navy)] px-5 py-2.5 text-xs font-semibold text-white">
        {locale === 'ar' ? 'حفظ وتطبيق الهوية البصرية' : 'Save & Apply Brand Identity'}
      </button>
    </form>
  );
};

export const SiteSettingsPanel: React.FC<CommonProps> = ({ locale, overview, busy, runAction }) => {
  const s = overview.settings;
  const [platformNameAr, setPlatformNameAr] = useState(s.platformNameAr);
  const [platformNameEn, setPlatformNameEn] = useState(s.platformNameEn);
  const [taglineAr, setTaglineAr] = useState(s.taglineAr);
  const [taglineEn, setTaglineEn] = useState(s.taglineEn);
  const [supportNoteAr, setSupportNoteAr] = useState(s.supportNoteAr);
  const [supportNoteEn, setSupportNoteEn] = useState(s.supportNoteEn);
  const [credentialExpiryDays, setCredentialExpiryDays] = useState(
    s.credentialExpiryDays ? String(s.credentialExpiryDays) : ''
  );

  useEffect(() => {
    setPlatformNameAr(s.platformNameAr);
    setPlatformNameEn(s.platformNameEn);
    setTaglineAr(s.taglineAr);
    setTaglineEn(s.taglineEn);
    setSupportNoteAr(s.supportNoteAr);
    setSupportNoteEn(s.supportNoteEn);
    setCredentialExpiryDays(s.credentialExpiryDays ? String(s.credentialExpiryDays) : '');
  }, [s]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        runAction(
          () =>
            api
              .updateSettings({
                platformNameAr,
                platformNameEn,
                taglineAr,
                taglineEn,
                supportNoteAr,
                supportNoteEn,
                credentialExpiryDays: credentialExpiryDays ? Number(credentialExpiryDays) : null,
              })
              .then(() => {}),
          locale === 'ar' ? 'تم حفظ إعدادات الموقع' : 'Site settings updated'
        );
      }}
      className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5 space-y-4"
    >
      <h2 className="border-b border-[#DDD6CA] pb-3 text-base font-bold text-[var(--color-sanad-navy)]">
        {locale === 'ar' ? 'إعدادات الموقع العامة' : 'General Site Settings'}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-[11px] font-semibold text-[#525B6C]">اسم المنصة (AR)</label>
          <input
            type="text"
            value={platformNameAr}
            onChange={(e) => setPlatformNameAr(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#525B6C]">Platform Name (EN)</label>
          <input
            type="text"
            dir="ltr"
            value={platformNameEn}
            onChange={(e) => setPlatformNameEn(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#525B6C]">الشعار اللفظي (AR)</label>
          <input
            type="text"
            value={taglineAr}
            onChange={(e) => setTaglineAr(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#525B6C]">Tagline (EN)</label>
          <input
            type="text"
            dir="ltr"
            value={taglineEn}
            onChange={(e) => setTaglineEn(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#525B6C]">ملاحظة التواصل والتنفيذ (AR)</label>
          <input
            type="text"
            value={supportNoteAr}
            onChange={(e) => setSupportNoteAr(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#525B6C]">Support Note (EN)</label>
          <input
            type="text"
            dir="ltr"
            value={supportNoteEn}
            onChange={(e) => setSupportNoteEn(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#525B6C]">
            {locale === 'ar' ? 'انتهاء صلاحية رمز العميل بالأيام (اختياري)' : 'Client Credential Expiry Days (optional)'}
          </label>
          <input
            type="number"
            value={credentialExpiryDays}
            onChange={(e) => setCredentialExpiryDays(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs tabular-nums"
          />
        </div>
      </div>

      <button type="submit" disabled={busy} className="rounded-lg bg-[var(--color-sanad-navy)] px-5 py-2 text-xs font-semibold text-white">
        {locale === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}
      </button>
    </form>
  );
};
