import type { BilingualText } from './types';

/**
 * Centralized Enterprise Brand Identity Configuration — SAHER (ساهر)
 * All UI headers, footers, modals, banners, print sheets, and exports reference this module.
 */
export const BRAND = {
  logoUrl: '/assets/aistudio/ChatGPT_Image_Nov_23__2026__04_18_34_PM_54a6e944.webp',
  entityName: {
    ar: 'ساهر',
    en: 'SAHER',
  } as BilingualText,
  platformName: {
    ar: 'مزادات ساهر للمركبات',
    en: 'SAHER Vehicle Auctions',
  } as BilingualText,
  shortName: {
    ar: 'ساهر لمزادات المركبات',
    en: 'SAHER Vehicle Auctions',
  } as BilingualText,
  altText: 'ساهر لمزادات المركبات | SAHER Vehicle Auctions',
  reportFilePrefix: 'SAHER',
} as const;

const LEGACY_LOGO_TOKEN = 'IMG-20261112-WA0003_b0f21b71';

/**
 * Resolves a root-relative static asset path against Vite's configured BASE_URL
 * so both root hosting ('/') and GitHub Pages subpath hosting ('/<repo>/') work seamlessly.
 */
export function resolvePublicAssetUrl(url?: string): string {
  if (!url) return '';
  if (/^(https?:|data:|blob:|\/\/)/i.test(url)) return url;
  const rawBase = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';
  const base = rawBase.replace(/\/+$/, '');
  const clean = url.replace(/^\.\//, '/');
  if (base && clean.startsWith(`${base}/`)) {
    return clean;
  }
  if (clean.startsWith('/')) {
    return `${base}${clean}`;
  }
  return `${base}/${clean}`;
}

/**
 * Returns the active brand logo URL. Automatically upgrades legacy persisted logo defaults
 * while respecting any future custom logo uploaded via CMS.
 */
export function resolveBrandLogoUrl(settingsLogoUrl?: string): string {
  if (!settingsLogoUrl || settingsLogoUrl.includes(LEGACY_LOGO_TOKEN)) {
    return resolvePublicAssetUrl(BRAND.logoUrl);
  }
  return resolvePublicAssetUrl(settingsLogoUrl);
}

/**
 * Returns the active platform name, upgrading legacy persisted defaults to SAHER
 * without modifying historical operational records.
 */
export function resolveBrandName(settingsName?: BilingualText): BilingualText {
  if (!settingsName) return BRAND.platformName;
  const arIsLegacy = !settingsName.ar || settingsName.ar.includes('ساعد');
  const enIsLegacy = !settingsName.en || /saaed/i.test(settingsName.en);
  return {
    ar: arIsLegacy ? BRAND.platformName.ar : settingsName.ar,
    en: enIsLegacy ? BRAND.platformName.en : settingsName.en,
  };
}

export function resolveBrandContact(settings?: {
  contactPhone?: string;
  contactEmail?: string;
  headquarters?: BilingualText;
} | null) {
  const rawPhone = settings?.contactPhone || '';
  const rawEmail = settings?.contactEmail || '';
  const rawHq = settings?.headquarters;

  return {
    phone: !rawPhone || /saaed/i.test(rawPhone) ? '800-SAHER (800-72437)' : rawPhone,
    email: !rawEmail || rawEmail.toLowerCase() === 'auctions@saaed.ae' ? 'auctions@saher.ae' : rawEmail,
    headquarters: {
      ar:
        !rawHq?.ar || rawHq.ar.includes('ساعد')
          ? 'أبوظبي، دولة الإمارات العربية المتحدة — مجمع ساهر الرئيسي للمزادات والفحص'
          : rawHq.ar,
      en:
        !rawHq?.en || /saaed/i.test(rawHq.en)
          ? 'Abu Dhabi, United Arab Emirates — SAHER Central Auction & Inspection Complex'
          : rawHq.en,
    } as BilingualText,
  };
}
