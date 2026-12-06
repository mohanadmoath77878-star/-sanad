import React from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Compass,
  Cpu,
  FileText,
  GraduationCap,
  Layers,
  Ruler,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { BrandIdentity, CmsTextEntry, Locale, MediaAsset } from '../domain/types';

export const SELECTABLE_ICON_NAMES = [
  'Layers',
  'Compass',
  'Cpu',
  'GraduationCap',
  'BarChart3',
  'Building2',
  'FileText',
  'Wrench',
  'ShieldCheck',
  'Sparkles',
  'BookOpen',
  'Ruler',
] as const;

export const ARABIC_FONT_OPTIONS = [
  'IBM Plex Sans Arabic',
  'Cairo',
  'Tajawal',
  'Readex Pro',
] as const;

export const LATIN_FONT_OPTIONS = [
  'Inter',
  'Plus Jakarta Sans',
  'DM Sans',
  'Manrope',
] as const;

export function renderCmsIcon(iconName: string | undefined | null, className = 'h-4 w-4'): React.ReactNode {
  switch (iconName) {
    case 'Compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'Cpu':
      return <Cpu className={className} aria-hidden="true" />;
    case 'GraduationCap':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'BarChart3':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'Building2':
      return <Building2 className={className} aria-hidden="true" />;
    case 'FileText':
      return <FileText className={className} aria-hidden="true" />;
    case 'Wrench':
      return <Wrench className={className} aria-hidden="true" />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'Sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'BookOpen':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'Ruler':
      return <Ruler className={className} aria-hidden="true" />;
    default:
      return <Layers className={className} aria-hidden="true" />;
  }
}

export function getCmsText(
  entries: CmsTextEntry[] | undefined,
  key: string,
  locale: Locale,
  fallback: string
): string {
  if (!entries) return fallback;
  const found = entries.find((e) => e.key === key);
  if (!found) return fallback;
  const val = locale === 'ar' ? found.ar : found.en;
  return val.trim() ? val : fallback;
}

export function getMediaAlt(
  mediaAssets: MediaAsset[] | undefined,
  mediaAssetId: string | null | undefined,
  locale: Locale,
  fallback: string
): string {
  if (!mediaAssets || !mediaAssetId) return fallback;
  const asset = mediaAssets.find((m) => m.id === mediaAssetId);
  if (!asset) return fallback;
  return asset.altText?.[locale] || fallback;
}

export function applyBrandIdentityToDocument(brand: BrandIdentity | undefined): void {
  if (!brand || typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--color-sanad-canvas', brand.canvasColor);
  root.style.setProperty('--color-sanad-surface', brand.surfaceColor);
  root.style.setProperty('--color-sanad-navy', brand.navyColor);
  root.style.setProperty('--color-sanad-accent', brand.accentColor);
  root.style.setProperty(
    '--font-arabic',
    `"${brand.arabicFont}", "Inter", system-ui, -apple-system, sans-serif`
  );
  root.style.setProperty(
    '--font-latin',
    `"${brand.latinFont}", "IBM Plex Sans Arabic", system-ui, -apple-system, sans-serif`
  );
  root.style.fontSize = `${brand.baseFontSizePx || 16}px`;
}
