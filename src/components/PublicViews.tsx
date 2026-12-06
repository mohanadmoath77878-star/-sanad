import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  KeyRound,
  MessageSquare,
  Search,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { Client, CmsPageSection, Locale, PlatformSettings } from '../domain/types';
import { api, ApiError, type PublicBootstrapData, type ServiceWithTranslations } from '../lib/api';
import { getCmsText, getMediaAlt, renderCmsIcon } from '../lib/cms';
import type { UiDictionary } from '../lib/i18n';

export type PublicRoute =
  | { view: 'home' }
  | { view: 'services' }
  | { view: 'service-detail'; slug: string }
  | { view: 'contact' }
  | { view: 'page'; slug: string }
  | { view: 'auth'; preselectServiceId?: string | null };

interface PublicViewsProps {
  route: PublicRoute;
  locale: Locale;
  dict: UiDictionary;
  bootstrap: PublicBootstrapData;
  client: Client | null;
  onNavigate: (
    route: PublicRoute | { view: 'client'; tab?: string } | { view: 'admin' },
    authenticatedOverride?: Client | null
  ) => void;
  onClientAuthenticated: (client: Client) => Promise<void>;
}

export const PublicViews: React.FC<PublicViewsProps> = ({
  route,
  locale,
  dict,
  bootstrap,
  client,
  onNavigate,
  onClientAuthenticated,
}) => {
  const isRtl = locale === 'ar';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const renderPageSection = (sec: CmsPageSection, index: number) => {
    const t = sec.translations[locale];

    if (sec.sectionType === 'hero') {
      const eyebrow = getCmsText(bootstrap.cmsTexts, 'hero.eyebrow', locale, t.subtitle || dict.heroEyebrow);
      const headline = getCmsText(bootstrap.cmsTexts, 'hero.headline', locale, t.title || dict.tagline);
      const body = getCmsText(bootstrap.cmsTexts, 'hero.description', locale, t.body);
      const primaryCta = getCmsText(bootstrap.cmsTexts, 'buttons.heroPrimary', locale, t.ctaLabel || dict.heroPrimaryCta);
      const secondaryCta = getCmsText(bootstrap.cmsTexts, 'buttons.heroSecondary', locale, dict.heroSecondaryCta);
      const heroImg =
        sec.imageUrl ||
        bootstrap.brandIdentity.heroBackgroundUrl ||
        '/src/assets/images/hero_sanad_workspace_1796560543690.jpg';
      const heroAlt = getMediaAlt(
        bootstrap.mediaAssets,
        sec.mediaAssetId || bootstrap.brandIdentity.heroBackgroundMediaId,
        locale,
        locale === 'ar' ? 'بيئة عمل منصة سند' : 'SANAD workspace'
      );

      return (
        <section key={sec.id} className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:pt-12">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            <div className="flex flex-col justify-between rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-8 lg:col-span-6 lg:p-10">
              <div className="space-y-5">
                <p className="text-xs font-semibold tracking-wide text-[var(--color-sanad-accent)]">
                  {eyebrow}
                </p>
                <h1 className="text-balance text-3xl font-bold leading-tight text-[var(--color-sanad-navy)] sm:text-4xl lg:text-5xl">
                  {headline}
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-[#525B6C]">{body}</p>
              </div>

              <div className="mt-8 space-y-4 border-t border-[#DDD6CA] pt-6">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'services' })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-sanad-navy)] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                  >
                    <span>{primaryCta}</span>
                    <ArrowIcon className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'contact' })}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-sanad-navy)]/25 bg-white px-5 py-3 text-sm font-semibold text-[var(--color-sanad-navy)] transition-colors hover:border-[var(--color-sanad-navy)] whitespace-nowrap shrink-0"
                  >
                    <span>{secondaryCta}</span>
                  </button>
                </div>
                <p className="text-xs text-[#525B6C]">
                  {locale === 'ar' ? bootstrap.settings.supportNoteAr : bootstrap.settings.supportNoteEn}
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-navy)] lg:col-span-6">
              <div className="relative h-72 w-full lg:h-full">
                <img
                  src={heroImg}
                  alt={heroAlt}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (sec.sectionType === 'workflow') {
      return (
        <section key={sec.id} className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#DDD6CA] pb-4">
            <h2 className="text-2xl font-bold text-[var(--color-sanad-navy)]">{t.title || dict.howItWorksTitle}</h2>
            {t.body ? <p className="max-w-2xl text-sm text-[#525B6C]">{t.body}</p> : null}
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6">
              <h3 className="text-base font-bold text-[var(--color-sanad-navy)]">
                {getCmsText(bootstrap.cmsTexts, 'cards.step1Title', locale, dict.step1Title)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#525B6C]">
                {getCmsText(bootstrap.cmsTexts, 'cards.step1Desc', locale, dict.step1Desc)}
              </p>
            </div>
            <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6">
              <h3 className="text-base font-bold text-[var(--color-sanad-navy)]">
                {getCmsText(bootstrap.cmsTexts, 'cards.step2Title', locale, dict.step2Title)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#525B6C]">
                {getCmsText(bootstrap.cmsTexts, 'cards.step2Desc', locale, dict.step2Desc)}
              </p>
            </div>
            <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6">
              <h3 className="text-base font-bold text-[var(--color-sanad-navy)]">
                {getCmsText(bootstrap.cmsTexts, 'cards.step3Title', locale, dict.step3Title)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#525B6C]">
                {getCmsText(bootstrap.cmsTexts, 'cards.step3Desc', locale, dict.step3Desc)}
              </p>
            </div>
          </div>
        </section>
      );
    }

    if (sec.sectionType === 'featured_services') {
      const featuredServices = bootstrap.services.slice(0, 4);
      const catalogTitle = getCmsText(bootstrap.cmsTexts, 'services.catalogTitle', locale, t.title || dict.servicesCatalogTitle);
      const catalogSub = getCmsText(bootstrap.cmsTexts, 'services.catalogSubtitle', locale, t.subtitle || dict.servicesCatalogSubtitle);

      return (
        <section key={sec.id} className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-6 flex items-center justify-between gap-4 border-b border-[#DDD6CA] pb-4">
            <div>
              <h2 className="text-2xl font-bold text-[var(--color-sanad-navy)]">{catalogTitle}</h2>
              <p className="mt-1 text-sm text-[#525B6C]">{catalogSub}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'services' })}
              className="text-sm font-semibold text-[var(--color-sanad-accent)] hover:underline whitespace-nowrap shrink-0"
            >
              {t.ctaLabel || getCmsText(bootstrap.cmsTexts, 'buttons.heroPrimary', locale, dict.heroPrimaryCta)}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {featuredServices.map((svc, idx) => (
              <ServiceCard
                key={svc.id}
                service={svc}
                index={idx}
                locale={locale}
                bootstrap={bootstrap}
                dict={dict}
                onOpen={() => onNavigate({ view: 'service-detail', slug: svc.slug })}
              />
            ))}
          </div>
        </section>
      );
    }

    if (sec.sectionType === 'faq_list') {
      const faqNumbers = Array.from(
        new Set(
          bootstrap.cmsTexts
            .map((e) => e.key.match(/^faq\.q(\d+)$/)?.[1])
            .filter((n): n is string => Boolean(n))
        )
      ).sort((a, b) => Number(a) - Number(b));
      const faqs = faqNumbers
        .map((n) => ({
          q: getCmsText(bootstrap.cmsTexts, `faq.q${n}`, locale, ''),
          a: getCmsText(bootstrap.cmsTexts, `faq.a${n}`, locale, ''),
        }))
        .filter((item) => item.q && item.a);

      return (
        <section key={sec.id} className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#DDD6CA] pb-4">
            <div>
              <h2 className="text-2xl font-bold text-[var(--color-sanad-navy)]">{t.title}</h2>
              {t.subtitle ? <p className="mt-1 text-sm text-[#525B6C]">{t.subtitle}</p> : null}
            </div>
            {t.ctaLabel ? (
              <button
                type="button"
                onClick={() => onNavigate({ view: 'page', slug: 'faq' })}
                className="text-sm font-semibold text-[var(--color-sanad-accent)] hover:underline whitespace-nowrap shrink-0"
              >
                {t.ctaLabel}
              </button>
            ) : null}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {faqs.map((f, i) => (
              <div key={i} className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-5">
                <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">{f.q}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#525B6C]">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (sec.sectionType === 'cta_banner') {
      return (
        <section key={sec.id} className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-navy)] p-8 text-white sm:flex-row sm:items-center">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-xl font-bold sm:text-2xl">{t.title}</h2>
              {t.subtitle ? <p className="text-sm text-white/85">{t.subtitle}</p> : null}
              {t.body ? <p className="text-xs text-white/75">{t.body}</p> : null}
            </div>
            {t.ctaLabel ? (
              <button
                type="button"
                onClick={() => onNavigate({ view: 'contact' })}
                className="rounded-lg bg-[var(--color-sanad-accent)] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              >
                {t.ctaLabel}
              </button>
            ) : null}
          </div>
        </section>
      );
    }

    // rich_text | legal_notice | custom_block
    const blockAlt = getMediaAlt(bootstrap.mediaAssets, sec.mediaAssetId, locale, t.title || `Section ${index + 1}`);
    const resolvedBody =
      sec.sectionType === 'legal_notice'
        ? getCmsText(bootstrap.cmsTexts, 'legal.privacyBody', locale, t.body)
        : t.body;

    return (
      <section key={sec.id} className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-6 rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 sm:p-8 lg:grid-cols-12">
          <div className={sec.imageUrl ? 'space-y-3 lg:col-span-7' : 'space-y-3 lg:col-span-12'}>
            {t.subtitle ? (
              <p className="text-xs font-semibold text-[var(--color-sanad-accent)]">{t.subtitle}</p>
            ) : null}
            <h2 className="text-2xl font-bold text-[var(--color-sanad-navy)]">{t.title}</h2>
            {resolvedBody ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#525B6C]">{resolvedBody}</p>
            ) : null}
            {t.ctaLabel ? (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'contact' })}
                  className="rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-xs font-semibold text-white"
                >
                  {t.ctaLabel}
                </button>
              </div>
            ) : null}
          </div>
          {sec.imageUrl ? (
            <div className="overflow-hidden rounded-lg border border-[#DDD6CA] lg:col-span-5">
              <img
                src={sec.imageUrl}
                alt={blockAlt}
                referrerPolicy="no-referrer"
                className="h-60 w-full object-cover"
              />
            </div>
          ) : null}
        </div>
      </section>
    );
  };

  if (route.view === 'home') {
    const homePage = bootstrap.cmsPages.find((p) => p.slug === 'home');
    const homeSections = homePage
      ? bootstrap.cmsPageSections
          .filter((s) => s.pageId === homePage.id && s.isVisible)
          .sort((a, b) => a.sortOrder - b.sortOrder)
      : [];

    return (
      <div className="space-y-16 pb-16">
        {homeSections.map((sec, idx) => renderPageSection(sec, idx))}
      </div>
    );
  }

  if (route.view === 'page') {
    const page = bootstrap.cmsPages.find((p) => p.slug === route.slug && p.isVisible);
    if (!page) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <p className="text-lg font-semibold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'الصفحة غير متوفرة حالياً.' : 'Page is currently unavailable.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="mt-4 rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-sm font-semibold text-white"
          >
            {dict.navHome}
          </button>
        </div>
      );
    }

    const pageSections = bootstrap.cmsPageSections
      .filter((s) => s.pageId === page.id && s.isVisible)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    return (
      <div className="space-y-10 pb-16 pt-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="border-b border-[#DDD6CA] pb-6">
            <h1 className="text-3xl font-bold text-[var(--color-sanad-navy)]">{page.translations[locale].title}</h1>
            {page.translations[locale].subtitle ? (
              <p className="mt-2 max-w-2xl text-sm text-[#525B6C]">{page.translations[locale].subtitle}</p>
            ) : null}
          </div>
        </div>
        {pageSections.length === 0 ? (
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-8 text-center text-sm text-[#525B6C]">
              {dict.emptyStateDefault}
            </div>
          </div>
        ) : (
          pageSections.map((sec, idx) => renderPageSection(sec, idx))
        )}
      </div>
    );
  }

  if (route.view === 'services') {
    return (
      <ServicesCatalogView
        locale={locale}
        dict={dict}
        bootstrap={bootstrap}
        onOpenService={(slug) => onNavigate({ view: 'service-detail', slug })}
      />
    );
  }

  if (route.view === 'service-detail') {
    const service = bootstrap.services.find((s) => s.slug === route.slug);
    if (!service) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <p className="text-lg font-semibold text-[var(--color-sanad-navy)]">
            {locale === 'ar' ? 'الخدمة المطلوبة غير متوفرة.' : 'Service not found.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'services' })}
            className="mt-4 rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-sm font-semibold text-white"
          >
            {dict.backToServices}
          </button>
        </div>
      );
    }

    const section = bootstrap.sections.find((sec) => sec.id === service.sectionId);
    const serviceType = bootstrap.serviceTypes.find((st) => st.id === service.serviceTypeId);
    const t = service.translations[locale];
    const svcAlt = getMediaAlt(bootstrap.mediaAssets, service.mediaAssetId, locale, t.title);
    const noPriceNote = getCmsText(bootstrap.cmsTexts, 'services.noPriceNote', locale, dict.noPriceNote);
    const reqBtnLabel = getCmsText(bootstrap.cmsTexts, 'buttons.requestService', locale, dict.requestThisService);

    const backLabel = getCmsText(bootstrap.cmsTexts, 'services.backToServices', locale, dict.backToServices);
    const scopeHeading = getCmsText(bootstrap.cmsTexts, 'services.scopeHeading', locale, locale === 'ar' ? 'وصف الخدمة ونطاق التنفيذ' : 'Service Scope & Overview');
    const reqLabel = getCmsText(bootstrap.cmsTexts, 'services.requirementsLabel', locale, dict.requirementsLabel);
    const delivLabel = getCmsText(bootstrap.cmsTexts, 'services.deliverablesLabel', locale, dict.deliverablesLabel);
    const convBadge = getCmsText(bootstrap.cmsTexts, 'services.conversationBadge', locale, locale === 'ar' ? 'الاتفاق عبر المحادثة' : 'Agreed via conversation');

    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate({ view: 'services' })}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#525B6C] hover:text-[var(--color-sanad-navy)]"
        >
          <span>{backLabel}</span>
        </button>

        <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#525B6C]">
            <span className="inline-flex items-center gap-1.5 text-[var(--color-sanad-navy)] font-semibold">
              {renderCmsIcon(service.iconName || section?.iconName, 'h-3.5 w-3.5 text-[var(--color-sanad-accent)]')}
              <span>{section?.translations[locale].name || ''}</span>
            </span>
            {serviceType ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{serviceType.translations[locale].name}</span>
              </>
            ) : null}
            <span aria-hidden="true">·</span>
            <span>{convBadge}</span>
          </div>

          <h1 className="mt-3 text-balance text-2xl font-bold text-[var(--color-sanad-navy)] sm:text-3xl">{t.title}</h1>
          <p className="mt-3 text-base leading-relaxed text-[#525B6C]">{t.summary}</p>

          {service.imageUrl ? (
            <div className="mt-6 overflow-hidden rounded-lg border border-[#DDD6CA]">
              <img
                src={service.imageUrl}
                alt={svcAlt}
                referrerPolicy="no-referrer"
                className="max-h-80 w-full object-cover"
              />
            </div>
          ) : null}

          <div className="mt-8 space-y-6 border-t border-[#DDD6CA] pt-6">
            <div>
              <h2 className="text-base font-bold text-[var(--color-sanad-navy)]">{scopeHeading}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#525B6C]">{t.content}</p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-lg border border-[#DDD6CA] bg-white p-5">
                <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">{reqLabel}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525B6C]">{t.requirements || '—'}</p>
              </div>
              <div className="rounded-lg border border-[#DDD6CA] bg-white p-5">
                <h3 className="text-sm font-bold text-[var(--color-sanad-navy)]">{delivLabel}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525B6C]">{t.deliverables || '—'}</p>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-lg border border-[#DDD6CA] bg-white p-5 sm:flex-row sm:items-center">
              <p className="text-sm text-[#525B6C]">{noPriceNote}</p>
              <button
                type="button"
                onClick={() => {
                  if (client) {
                    onNavigate({ view: 'client', tab: 'requests' });
                  } else {
                    onNavigate({ view: 'auth', preselectServiceId: service.id });
                  }
                }}
                className="rounded-lg bg-[var(--color-sanad-accent)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              >
                {reqBtnLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (route.view === 'contact') {
    return (
      <ContactInquiryView
        locale={locale}
        dict={dict}
        bootstrap={bootstrap}
        client={client}
        onClientAuthenticated={onClientAuthenticated}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <ClientAuthView
      locale={locale}
      dict={dict}
      bootstrap={bootstrap}
      settings={bootstrap.settings}
      onAuthenticated={async (authenticatedClient) => {
        await onClientAuthenticated(authenticatedClient);
        onNavigate(
          { view: 'client', tab: route.preselectServiceId ? 'requests' : 'overview' },
          authenticatedClient
        );
      }}
    />
  );
};

const ServiceCard: React.FC<{
  service: ServiceWithTranslations;
  index: number;
  locale: Locale;
  bootstrap: PublicBootstrapData;
  dict: UiDictionary;
  onOpen: () => void;
}> = ({ service, index, locale, bootstrap, dict, onOpen }) => {
  const section = bootstrap.sections.find((s) => s.id === service.sectionId);
  const serviceType = bootstrap.serviceTypes.find((st) => st.id === service.serviceTypeId);
  const t = service.translations[locale];
  const svcAlt = getMediaAlt(bootstrap.mediaAssets, service.mediaAssetId, locale, t.title);
  const viewBtn = getCmsText(bootstrap.cmsTexts, 'buttons.viewService', locale, dict.viewServiceDetails);

  const convBadge = getCmsText(bootstrap.cmsTexts, 'services.conversationBadge', locale, locale === 'ar' ? 'الاتفاق عبر المحادثة' : 'Agreed via conversation');

  return (
    <article className="flex flex-col justify-between rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 transition-colors hover:border-[var(--color-sanad-navy)]/40">
      <div>
        {service.imageUrl ? (
          <div className="mb-4 aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#DDD6CA] bg-[var(--color-sanad-navy)]/5">
            <img
              src={service.imageUrl}
              alt={svcAlt}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="mb-4 flex aspect-[4/3] w-full flex-col justify-between rounded-lg border border-[#DDD6CA] bg-[var(--color-sanad-navy)] p-5 text-white">
            {renderCmsIcon(service.iconName || section?.iconName, 'h-6 w-6 text-[var(--color-sanad-accent)]')}
            <p className="text-sm font-medium text-white/80">
              {String(index + 1).padStart(2, '0')}. {section?.translations[locale].name || ''}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#525B6C]">
          <span>{section?.translations[locale].name || ''}</span>
          {serviceType ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{serviceType.translations[locale].name}</span>
            </>
          ) : null}
          <span aria-hidden="true">·</span>
          <span>{convBadge}</span>
        </div>

        <h3 className="mt-2 text-lg font-bold text-[var(--color-sanad-navy)]">{t.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#525B6C]">{t.summary}</p>
      </div>

      <div className="mt-5 border-t border-[#DDD6CA] pt-4">
        <button
          type="button"
          onClick={onOpen}
          className="text-sm font-semibold text-[var(--color-sanad-navy)] hover:text-[var(--color-sanad-accent)]"
        >
          {viewBtn}
        </button>
      </div>
    </article>
  );
};

const ServicesCatalogView: React.FC<{
  locale: Locale;
  dict: UiDictionary;
  bootstrap: PublicBootstrapData;
  onOpenService: (slug: string) => void;
}> = ({ locale, dict, bootstrap, onOpenService }) => {
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [selectedTypeId, setSelectedTypeId] = useState<string>('all');
  const [search, setSearch] = useState('');

  const catalogTitle = getCmsText(bootstrap.cmsTexts, 'services.catalogTitle', locale, dict.servicesCatalogTitle);
  const catalogSub = getCmsText(bootstrap.cmsTexts, 'services.catalogSubtitle', locale, dict.servicesCatalogSubtitle);

  const allSectionsLabel = getCmsText(bootstrap.cmsTexts, 'services.allSections', locale, dict.allSections);
  const searchPlaceholderText = getCmsText(bootstrap.cmsTexts, 'services.searchPlaceholder', locale, dict.searchPlaceholder);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const childIds = new Set(
      bootstrap.sections
        .filter((s) => s.parentSectionId === selectedSectionId)
        .map((s) => s.id)
    );
    return bootstrap.services.filter((svc) => {
      const matchesSection =
        selectedSectionId === 'all' ||
        svc.sectionId === selectedSectionId ||
        childIds.has(svc.sectionId);
      const matchesType =
        selectedTypeId === 'all' || svc.serviceTypeId === selectedTypeId;
      const t = svc.translations[locale];
      const matchesQuery =
        !q || t.title.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q);
      return matchesSection && matchesType && matchesQuery;
    });
  }, [bootstrap.sections, bootstrap.services, locale, search, selectedSectionId, selectedTypeId]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#DDD6CA] pb-6">
        <h1 className="text-3xl font-bold text-[var(--color-sanad-navy)]">{catalogTitle}</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#525B6C]">{catalogSub}</p>
      </div>

      <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-1">
          <button
            type="button"
            onClick={() => setSelectedSectionId('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedSectionId === 'all'
                ? 'bg-[var(--color-sanad-navy)] text-white'
                : 'text-[#525B6C] hover:text-[var(--color-sanad-navy)]'
            }`}
          >
            {allSectionsLabel}
          </button>
          {bootstrap.sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSelectedSectionId(sec.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedSectionId === sec.id
                  ? 'bg-[var(--color-sanad-navy)] text-white'
                  : 'text-[#525B6C] hover:text-[var(--color-sanad-navy)]'
              }`}
            >
              {renderCmsIcon(sec.iconName, 'h-3.5 w-3.5')}
              <span>
                {sec.parentSectionId ? `↳ ${sec.translations[locale].name}` : sec.translations[locale].name}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {bootstrap.serviceTypes.length > 0 ? (
            <select
              aria-label={locale === 'ar' ? 'تصفية حسب نوع الخدمة' : 'Filter by service type'}
              value={selectedTypeId}
              onChange={(e) => setSelectedTypeId(e.target.value)}
              className="rounded-lg border border-[#DDD6CA] bg-white px-3 py-2 text-xs font-semibold text-[var(--color-sanad-navy)] focus:border-[var(--color-sanad-navy)] focus:outline-none"
            >
              <option value="all">{locale === 'ar' ? 'جميع أنواع الخدمات' : 'All Service Types'}</option>
              {bootstrap.serviceTypes.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.translations[locale].name}
                </option>
              ))}
            </select>
          ) : null}

          <div className="relative w-full md:w-64">
            <Search
              className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#525B6C] ${
                locale === 'ar' ? 'right-3' : 'left-3'
              }`}
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholderText}
              aria-label={searchPlaceholderText}
              className={`w-full rounded-lg border border-[#DDD6CA] bg-white py-2 text-sm text-[var(--color-sanad-navy)] placeholder:text-[#525B6C]/70 focus:border-[var(--color-sanad-navy)] focus:outline-none ${
                locale === 'ar' ? 'pr-9 pl-3' : 'pl-9 pr-3'
              }`}
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-10 rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-10 text-center">
          <p className="text-sm text-[#525B6C]">{dict.emptyStateDefault}</p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((svc, idx) => (
            <ServiceCard
              key={svc.id}
              service={svc}
              index={idx}
              locale={locale}
              bootstrap={bootstrap}
              dict={dict}
              onOpen={() => onOpenService(svc.slug)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const ContactInquiryView: React.FC<{
  locale: Locale;
  dict: UiDictionary;
  bootstrap: PublicBootstrapData;
  client: Client | null;
  onClientAuthenticated: (client: Client) => Promise<void>;
  onNavigate: (route: PublicRoute | { view: 'client'; tab?: string }) => void;
}> = ({ locale, dict, bootstrap, client, onClientAuthenticated, onNavigate }) => {
  const [guestName, setGuestName] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedCreds, setIssuedCreds] = useState<{ accessId: string; secret: string } | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);

  const contactEyebrow = getCmsText(bootstrap.cmsTexts, 'contact.eyebrow', locale, locale === 'ar' ? 'المحادثة العامة المباشرة' : 'General Direct Inquiry');
  const contactTitle = getCmsText(bootstrap.cmsTexts, 'contact.title', locale, dict.contactTitle);
  const contactSubtitle = getCmsText(bootstrap.cmsTexts, 'contact.subtitle', locale, dict.contactSubtitle);
  const contactSubjectLabel = getCmsText(bootstrap.cmsTexts, 'contact.subjectLabel', locale, dict.subjectLabel);
  const contactMessageLabel = getCmsText(bootstrap.cmsTexts, 'contact.messageLabel', locale, dict.messageLabel);
  const sendBtnLabel = getCmsText(bootstrap.cmsTexts, 'buttons.sendInquiry', locale, dict.sendInquiryBtn);
  const secretWarn = getCmsText(bootstrap.cmsTexts, 'alerts.oneTimeSecret', locale, dict.oneTimeSecretWarning);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!subject.trim() || !message.trim()) {
      setError(locale === 'ar' ? 'يرجى إدخال موضوع الاستفسار وتفاصيل الرسالة.' : 'Please enter subject and message.');
      return;
    }

    setSubmitting(true);
    try {
      let activeClient = client;
      if (!activeClient) {
        if (guestName.trim().length < 2) {
          setError(locale === 'ar' ? 'يرجى كتابة اسمك لإنشاء محادثة استفسار.' : 'Please enter your name to start an inquiry.');
          setSubmitting(false);
          return;
        }
        const reg = await api.registerClient({ displayName: guestName.trim(), preferredLocale: locale });
        setIssuedCreds({ accessId: reg.accessId, secret: reg.oneTimeSecretCode });
        activeClient = reg.client;
        await onClientAuthenticated(reg.client);
      }

      await api.startGeneralConversation({
        subject: subject.trim(),
        initialMessage: message.trim(),
      });
      setSentSuccess(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 sm:p-10">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-sanad-accent)]">
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>{contactEyebrow}</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-[var(--color-sanad-navy)] sm:text-3xl">{contactTitle}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#525B6C]">{contactSubtitle}</p>

        {sentSuccess ? (
          <div className="mt-6 space-y-4 rounded-lg border border-[#15803D]/30 bg-white p-6">
            <p className="text-base font-bold text-[#15803D]">
              {locale === 'ar'
                ? 'تم إرسال استفسارك العام بنجاح وفتح قناة محادثة خاصة بحسابك.'
                : 'Your general inquiry has been submitted and a private conversation was opened.'}
            </p>
            {issuedCreds ? (
              <div className="space-y-2 rounded-lg border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-4">
                <p className="text-xs font-semibold text-[var(--color-sanad-accent)]">{secretWarn}</p>
                <div className="font-mono text-xs tabular-nums text-[var(--color-sanad-navy)]">
                  <div>Access ID: {issuedCreds.accessId}</div>
                  <div>Secret Code: {issuedCreds.secret}</div>
                </div>
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => onNavigate({ view: 'client', tab: 'conversations' })}
              className="rounded-lg bg-[var(--color-sanad-navy)] px-5 py-2.5 text-sm font-semibold text-white"
            >
              {dict.goToWorkspaceBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {!client ? (
              <div>
                <label htmlFor="contact-client-name" className="block text-sm font-semibold text-[var(--color-sanad-navy)]">
                  {dict.clientNameLabel}
                </label>
                <input
                  id="contact-client-name"
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder={dict.clientNamePlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2.5 text-sm text-[var(--color-sanad-navy)] focus:border-[var(--color-sanad-navy)] focus:outline-none"
                />
                <p className="mt-1 text-xs text-[#525B6C]">
                  {locale === 'ar'
                    ? 'لا يُشترط البريد الإلكتروني أو رقم الهاتف؛ سيتم إصدار معرّف ورمز دخول خاصين بك تلقائيًا.'
                    : 'No email or phone required; private access credentials will be issued automatically.'}
                </p>
              </div>
            ) : null}

            <div>
              <label htmlFor="contact-subject" className="block text-sm font-semibold text-[var(--color-sanad-navy)]">
                {contactSubjectLabel}
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2.5 text-sm text-[var(--color-sanad-navy)] focus:border-[var(--color-sanad-navy)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-sm font-semibold text-[var(--color-sanad-navy)]">
                {contactMessageLabel}
              </label>
              <textarea
                id="contact-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2.5 text-sm text-[var(--color-sanad-navy)] focus:border-[var(--color-sanad-navy)] focus:outline-none"
              />
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--color-sanad-accent)] px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? dict.loadingLabel : sendBtnLabel}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

const ClientAuthView: React.FC<{
  locale: Locale;
  dict: UiDictionary;
  bootstrap: PublicBootstrapData;
  settings: PlatformSettings;
  onAuthenticated: (client: Client) => Promise<void>;
}> = ({ locale, dict, bootstrap, onAuthenticated }) => {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [displayName, setDisplayName] = useState('');
  const [accessId, setAccessId] = useState('');
  const [secretCode, setSecretCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [oneTimeReveal, setOneTimeReveal] = useState<{
    client: Client;
    accessId: string;
    oneTimeSecretCode: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const authRegisterTab = getCmsText(bootstrap.cmsTexts, 'auth.registerTab', locale, dict.authRegisterTab);
  const authLoginTab = getCmsText(bootstrap.cmsTexts, 'auth.loginTab', locale, dict.authLoginTab);
  const authCreateBtn = getCmsText(bootstrap.cmsTexts, 'auth.createAccountBtn', locale, dict.createAccountBtn);
  const authSignInBtn = getCmsText(bootstrap.cmsTexts, 'auth.signInBtn', locale, dict.signInBtn);
  const oneTimeSecretTitleText = getCmsText(bootstrap.cmsTexts, 'alerts.oneTimeSecretTitle', locale, dict.oneTimeSecretTitle);
  const authWelcome = getCmsText(
    bootstrap.cmsTexts,
    'auth.welcomeMessage',
    locale,
    locale === 'ar'
      ? 'التسجيل بالاسم فقط؛ يُسمح بتكرار الأسماء ويُنشأ لكل حساب معرّف دخول ورمز سري مستقلان.'
      : 'Name-only registration. Duplicate names are permitted; a unique Access ID and secret code are generated.'
  );
  const secretWarn = getCmsText(bootstrap.cmsTexts, 'alerts.oneTimeSecret', locale, dict.oneTimeSecretWarning);

  const copyText = (field: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1500);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.registerClient({ displayName, preferredLocale: locale });
      setOneTimeReveal({
        client: res.client,
        accessId: res.accessId,
        oneTimeSecretCode: res.oneTimeSecretCode,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.loginClient({ accessId: accessId.trim(), secretCode: secretCode.trim() });
      await onAuthenticated(res.client);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  if (oneTimeReveal) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="space-y-5 rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[#15803D]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <h1 className="text-lg font-bold">{oneTimeSecretTitleText}</h1>
          </div>

          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
            {secretWarn}
          </p>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#DDD6CA] bg-white p-3.5">
              <div>
                <p className="text-xs text-[#525B6C]">{dict.accessIdLabel}</p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--color-sanad-navy)]" dir="ltr">
                  {oneTimeReveal.accessId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText('accessId', oneTimeReveal.accessId)}
                className="inline-flex items-center gap-1 rounded-md border border-[#DDD6CA] px-2.5 py-1.5 text-xs font-medium text-[var(--color-sanad-navy)]"
                aria-label="Copy Access ID"
              >
                {copiedField === 'accessId' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#DDD6CA] bg-white p-3.5">
              <div>
                <p className="text-xs text-[#525B6C]">{dict.secretCodeLabel}</p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--color-sanad-navy)]" dir="ltr">
                  {oneTimeReveal.oneTimeSecretCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText('secret', oneTimeReveal.oneTimeSecretCode)}
                className="inline-flex items-center gap-1 rounded-md border border-[#DDD6CA] px-2.5 py-1.5 text-xs font-medium text-[var(--color-sanad-navy)]"
                aria-label="Copy Secret Code"
              >
                {copiedField === 'secret' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAuthenticated(oneTimeReveal.client)}
            className="w-full rounded-lg bg-[var(--color-sanad-navy)] px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            {dict.goToWorkspaceBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-[#DDD6CA] bg-[var(--color-sanad-surface)] p-6 sm:p-8">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#DDD6CA] bg-white p-1">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'register' ? 'bg-[var(--color-sanad-navy)] text-white' : 'text-[#525B6C]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{authRegisterTab}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-[var(--color-sanad-navy)] text-white' : 'text-[#525B6C]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{authLoginTab}</span>
          </button>
        </div>

        {mode === 'register' ? (
          <form onSubmit={handleRegister} className="mt-6 space-y-4">
            <div>
              <label htmlFor="register-name" className="block text-sm font-semibold text-[var(--color-sanad-navy)]">
                {dict.clientNameLabel}
              </label>
              <input
                id="register-name"
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={dict.clientNamePlaceholder}
                className="mt-1.5 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2.5 text-sm text-[var(--color-sanad-navy)] focus:border-[var(--color-sanad-navy)] focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-[#525B6C]">{authWelcome}</p>
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[var(--color-sanad-accent)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {busy ? dict.loadingLabel : authCreateBtn}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-access-id" className="block text-sm font-semibold text-[var(--color-sanad-navy)]">
                {dict.accessIdLabel}
              </label>
              <input
                id="login-access-id"
                type="text"
                required
                dir="ltr"
                value={accessId}
                onChange={(e) => setAccessId(e.target.value)}
                placeholder="SND-..."
                className="mt-1.5 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2.5 font-mono text-sm text-[var(--color-sanad-navy)] focus:border-[var(--color-sanad-navy)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-secret-code" className="block text-sm font-semibold text-[var(--color-sanad-navy)]">
                {dict.secretCodeLabel}
              </label>
              <input
                id="login-secret-code"
                type="password"
                required
                dir="ltr"
                value={secretCode}
                onChange={(e) => setSecretCode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2.5 font-mono text-sm text-[var(--color-sanad-navy)] focus:border-[var(--color-sanad-navy)] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#525B6C]">
                {locale === 'ar'
                  ? 'الدخول بالاسم وحده غير متاح؛ يلزم إدخال معرّف الدخول والرمز السري.'
                  : 'Name-only sign-in is disabled; both Access ID and secret code are required.'}
              </p>
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[var(--color-sanad-navy)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {busy ? dict.loadingLabel : authSignInBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

