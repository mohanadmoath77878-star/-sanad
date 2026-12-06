import React, { useCallback, useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AdminConsole } from './components/AdminConsole';
import { ClientWorkspace, type ClientTab } from './components/ClientWorkspace';
import { PublicViews, type PublicRoute } from './components/PublicViews';
import type { Client, Locale } from './domain/types';
import { api, type PublicBootstrapData, type SystemStatusData } from './lib/api';
import { applyBrandIdentityToDocument, getCmsText, getMediaAlt } from './lib/cms';
import { DICTIONARIES } from './lib/i18n';

type AppRoute =
  | PublicRoute
  | { view: 'client'; tab?: ClientTab }
  | { view: 'admin' };

export default function App() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [route, setRoute] = useState<AppRoute>({ view: 'home' });
  const [bootstrap, setBootstrap] = useState<PublicBootstrapData | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusData | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const dict = DICTIONARIES[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  useEffect(() => {
    if (bootstrap?.brandIdentity) {
      applyBrandIdentityToDocument(bootstrap.brandIdentity);
    }
  }, [bootstrap?.brandIdentity]);

  const loadInitialData = useCallback(async () => {
    const [pub, sys, sess] = await Promise.all([
      api.getPublicBootstrap(),
      api.getSystemStatus(),
      api.getClientSession(),
    ]);
    setBootstrap(pub);
    setSystemStatus(sys);
    setClient(sess.authenticated ? sess.client : null);
  }, []);

  useEffect(() => {
    loadInitialData().catch((err) => {
      console.error('Initialization failed:', err);
    });
  }, [loadInitialData]);

  const navigate = (target: AppRoute | { view: 'client'; tab?: string }, authenticatedOverride?: Client | null) => {
    setMobileMenuOpen(false);
    const activeClient = authenticatedOverride !== undefined ? authenticatedOverride : client;
    if (target.view === 'client') {
      if (!activeClient) {
        setRoute({ view: 'auth' });
      } else {
        setRoute({ view: 'client', tab: (target.tab as ClientTab) || 'overview' });
      }
      return;
    }
    setRoute(target as AppRoute);
  };

  if (!bootstrap) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-sanad-canvas)] text-sm font-medium text-[#525B6C]">
        {dict.loadingLabel}
      </div>
    );
  }

  const navHomeLabel = getCmsText(bootstrap.cmsTexts, 'nav.home', locale, dict.navHome);
  const navServicesLabel = getCmsText(bootstrap.cmsTexts, 'nav.services', locale, dict.navServices);
  const navContactLabel = getCmsText(bootstrap.cmsTexts, 'nav.contact', locale, dict.navContact);
  const navAdminLabel = getCmsText(bootstrap.cmsTexts, 'nav.admin', locale, dict.navAdmin);
  const navClientPortalLabel = getCmsText(bootstrap.cmsTexts, 'nav.clientPortal', locale, dict.navClientPortal);
  const signInHeaderLabel = getCmsText(bootstrap.cmsTexts, 'buttons.signInHeader', locale, dict.authLoginTab);
  const footerNotice = getCmsText(bootstrap.cmsTexts, 'footer.notice', locale, dict.footerNotice);
  const previewTitle = getCmsText(bootstrap.cmsTexts, 'footer.previewTitle', locale, dict.previewNoticeTitle);
  const previewBody = getCmsText(bootstrap.cmsTexts, 'footer.previewBody', locale, dict.previewNoticeBody);

  const brandName = locale === 'ar' ? bootstrap.settings.platformNameAr : bootstrap.settings.platformNameEn;
  const brandTagline = locale === 'ar' ? bootstrap.settings.taglineAr : bootstrap.settings.taglineEn;
  const brandIntro = locale === 'ar' ? bootstrap.brandIdentity.introTextAr : bootstrap.brandIdentity.introTextEn;
  const logoAlt = getMediaAlt(bootstrap.mediaAssets, bootstrap.brandIdentity.logoMediaId, locale, brandName);

  const secondaryPages = (bootstrap.cmsPages || []).filter(
    (p) => p.isVisible && !['home', 'services', 'contact'].includes(p.slug)
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-sanad-canvas)] text-[var(--color-sanad-navy)]">
      {/* Strict 3-Zone Top Bar Header */}
      <header className="sticky top-0 z-30 border-b border-[#DDD6CA] bg-[var(--color-sanad-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line Brand Logo / Wordmark */}
          <button
            type="button"
            onClick={() => navigate({ view: 'home' })}
            className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-[var(--color-sanad-navy)] whitespace-nowrap shrink-0"
          >
            {bootstrap.brandIdentity.logoUrl ? (
              <img
                src={bootstrap.brandIdentity.logoUrl}
                alt={logoAlt}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-md object-contain"
              />
            ) : null}
            <span>{brandName}</span>
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#525B6C] md:flex" aria-label="Primary navigation">
            <button
              type="button"
              onClick={() => navigate({ view: 'home' })}
              className={`transition-colors hover:text-[var(--color-sanad-navy)] whitespace-nowrap shrink-0 ${
                route.view === 'home' ? 'font-bold text-[var(--color-sanad-navy)]' : ''
              }`}
            >
              {navHomeLabel}
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'services' })}
              className={`transition-colors hover:text-[var(--color-sanad-navy)] whitespace-nowrap shrink-0 ${
                route.view === 'services' || route.view === 'service-detail'
                  ? 'font-bold text-[var(--color-sanad-navy)]'
                  : ''
              }`}
            >
              {navServicesLabel}
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'contact' })}
              className={`transition-colors hover:text-[var(--color-sanad-navy)] whitespace-nowrap shrink-0 ${
                route.view === 'contact' ? 'font-bold text-[var(--color-sanad-navy)]' : ''
              }`}
            >
              {navContactLabel}
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'admin' })}
              className={`transition-colors hover:text-[var(--color-sanad-navy)] whitespace-nowrap shrink-0 ${
                route.view === 'admin' ? 'font-bold text-[var(--color-sanad-navy)]' : ''
              }`}
            >
              {navAdminLabel}
            </button>
            <button
              type="button"
              onClick={() => setLocale((prev) => (prev === 'ar' ? 'en' : 'ar'))}
              className="transition-colors hover:text-[var(--color-sanad-navy)] whitespace-nowrap shrink-0"
            >
              {dict.langSwitch}
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate(client ? { view: 'client', tab: 'overview' } : { view: 'auth' })}
              className="hidden rounded-lg bg-[var(--color-sanad-navy)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 md:inline-block whitespace-nowrap shrink-0"
            >
              {client ? navClientPortalLabel : signInHeaderLabel}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DDD6CA] bg-white text-[var(--color-sanad-navy)] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen ? (
          <div className="border-t border-[#DDD6CA] bg-[var(--color-sanad-surface)] px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => navigate({ view: 'home' })} className="py-2 text-start text-sm font-semibold">
                {navHomeLabel}
              </button>
              <button type="button" onClick={() => navigate({ view: 'services' })} className="py-2 text-start text-sm font-semibold">
                {navServicesLabel}
              </button>
              <button type="button" onClick={() => navigate({ view: 'contact' })} className="py-2 text-start text-sm font-semibold">
                {navContactLabel}
              </button>
              {secondaryPages.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => navigate({ view: 'page', slug: pg.slug })}
                  className="py-2 text-start text-sm font-semibold text-[#525B6C]"
                >
                  {pg.translations[locale].title}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigate(client ? { view: 'client' } : { view: 'auth' })}
                className="py-2 text-start text-sm font-semibold"
              >
                {navClientPortalLabel}
              </button>
              <button type="button" onClick={() => navigate({ view: 'admin' })} className="py-2 text-start text-sm font-semibold">
                {navAdminLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocale((prev) => (prev === 'ar' ? 'en' : 'ar'));
                  setMobileMenuOpen(false);
                }}
                className="py-2 text-start text-sm font-semibold text-[var(--color-sanad-accent)]"
              >
                {dict.langSwitch}
              </button>
            </div>
          </div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {route.view === 'admin' ? (
          <AdminConsole
            locale={locale}
            dict={dict}
            onCatalogUpdated={async () => {
              const pub = await api.getPublicBootstrap();
              setBootstrap(pub);
            }}
          />
        ) : route.view === 'client' && client ? (
          <ClientWorkspace
            locale={locale}
            dict={dict}
            bootstrap={bootstrap}
            initialTab={route.tab}
            onClientUpdated={(updated) => {
              setClient(updated);
              if (!updated) setRoute({ view: 'auth' });
            }}
            onLocaleChange={(next) => setLocale(next)}
          />
        ) : (
          <PublicViews
            route={route.view === 'client' ? { view: 'auth' } : route}
            locale={locale}
            dict={dict}
            bootstrap={bootstrap}
            client={client}
            onNavigate={(target, authenticatedOverride) => navigate(target, authenticatedOverride)}
            onClientAuthenticated={async (authenticatedClient) => {
              setClient(authenticatedClient);
            }}
          />
        )}
      </main>

      {/* Quiet Footer with CMS Secondary Pages & Honest Neon Transparency */}
      <footer className="border-t border-[#DDD6CA] bg-[var(--color-sanad-surface)]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-8 text-xs text-[#525B6C] sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-1.5">
            <p className="font-bold text-[var(--color-sanad-navy)]">
              {brandName} — {brandTagline}
            </p>
            <p>{footerNotice}</p>
            {brandIntro ? <p className="text-[11px]">{brandIntro}</p> : null}
            {secondaryPages.length > 0 ? (
              <div className="flex flex-wrap items-center gap-4 pt-2">
                {secondaryPages.map((pg) => (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => navigate({ view: 'page', slug: pg.slug })}
                    className="font-semibold text-[var(--color-sanad-navy)] hover:text-[var(--color-sanad-accent)] whitespace-nowrap"
                  >
                    {pg.translations[locale].title}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          {systemStatus && !systemStatus.neonConfigured ? (
            <p className="max-w-md rounded-lg border border-[#DDD6CA] bg-white px-3.5 py-2 text-[11px] leading-relaxed text-[#525B6C]">
              <strong className="text-[var(--color-sanad-navy)]">{previewTitle}:</strong> {previewBody}
            </p>
          ) : null}
        </div>
      </footer>
    </div>
  );
}

