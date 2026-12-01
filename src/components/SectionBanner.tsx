import React from 'react';
import { useAuction } from '../context/AuctionContext';
import { VehicleImage } from './VehicleImage';

export const BANNER_IMAGES = {
  showroom: '/src/assets/images/hero_saaed_showroom_panorama_1795379654971.jpg',
  liveLane: '/src/assets/images/banner_live_auctions_lane_1795379655008.jpg',
  upcomingYard: '/src/assets/images/banner_upcoming_yard_1795379655359.jpg',
  inspectionOps: '/src/assets/images/banner_inspection_ops_1795379654686.jpg',
  financeExecutive: '/src/assets/images/banner_finance_executive_1795379655542.jpg',
  yardOverview: '/src/assets/images/hero_saaed_auction_yard_1795353606339.jpg',
  archiveRecords: '/src/assets/images/banner_archive_records_1795453983747.jpg',
  governmentFleet: '/src/assets/images/cat_government_fleet_1795453982574.jpg',
  commercialYard: '/src/assets/images/cat_machinery_equipment_1795453982862.jpg',
} as const;

const LEGACY_SHARED_CATEGORY_URLS = new Set([
  '/src/assets/images/vehicle_sedan_executive_1795353606069.jpg',
  '/src/assets/images/vehicle_suv_patrol_1795353606593.jpg',
  '/src/assets/images/vehicle_luxury_coupe_1795353605491.jpg',
  '/src/assets/images/vehicle_commercial_fleet_1795353606561.jpg',
]);

export const CATEGORY_VISUAL_MAP: Record<string, string> = {
  saloon: '/src/assets/images/vehicle_sedan_executive_1795353606069.jpg',
  suv: '/src/assets/images/vehicle_suv_patrol_1795353606593.jpg',
  luxury: '/src/assets/images/vehicle_luxury_coupe_1795353605491.jpg',
  commercial: '/src/assets/images/vehicle_commercial_fleet_1795353606561.jpg',
  government: '/src/assets/images/cat_government_fleet_1795453982574.jpg',
  trucks: '/src/assets/images/cat_machinery_equipment_1795453982862.jpg',
  buses: '/src/assets/images/cat_buses_coaches_1795453982744.jpg',
  motorcycles: '/src/assets/images/cat_motorcycles_patrol_1795453982215.jpg',
  damaged: '/src/assets/images/cat_salvage_inspection_1795453982743.jpg',
  other: '/src/assets/images/hero_saaed_auction_yard_1795353606339.jpg',
};

/**
 * Resolves a unique, high-resolution automotive photo for every standard category
 * while still honoring any custom admin-uploaded URL from CMS.
 */
export function resolveCategoryImage(slug: string, currentUrl?: string): string {
  if (currentUrl && !LEGACY_SHARED_CATEGORY_URLS.has(currentUrl)) {
    return currentUrl;
  }
  return CATEGORY_VISUAL_MAP[slug] || currentUrl || BANNER_IMAGES.showroom;
}

interface SectionBannerProps {
  image: keyof typeof BANNER_IMAGES;
  eyebrowAr: string;
  eyebrowEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr?: string;
  subtitleEn?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  compact?: boolean;
}

/**
 * Unified low-height corporate banner matching the SAAED Master Visual Reference
 * deep-navy gradient treatment and crimson vertical accent bar.
 */
export const SectionBanner: React.FC<SectionBannerProps> = ({
  image,
  eyebrowAr,
  eyebrowEn,
  titleAr,
  titleEn,
  subtitleAr,
  subtitleEn,
  icon,
  actions,
  compact = true,
}) => {
  const { lang } = useAuction();

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#0F2347] text-white border border-[#1E3F76]/50 shadow-[0_8px_24px_rgba(15,35,71,0.12)] no-print">
      <div className="absolute inset-0">
        <VehicleImage
          src={BANNER_IMAGES[image]}
          alt={lang === 'ar' ? titleAr : titleEn}
          loading="eager"
          className="w-full h-full object-cover object-center"
        />
        <div
          className={`absolute inset-0 ${
            lang === 'ar'
              ? 'bg-gradient-to-l from-[#0C1D3E]/95 via-[#143366]/86 to-[#143366]/35'
              : 'bg-gradient-to-r from-[#0C1D3E]/95 via-[#143366]/86 to-[#143366]/35'
          }`}
        />
        {/* Subtle SAAED flowing ribbon swoosh */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 180"
          className={`absolute bottom-0 h-full w-auto opacity-25 pointer-events-none ${
            lang === 'ar' ? 'right-0 scale-x-[-1]' : 'left-0'
          }`}
          preserveAspectRatio="none"
        >
          <path d="M0,180 C120,120 260,88 460,82 L0,140 Z" fill="#168DC2" />
          <path d="M0,160 C110,115 240,95 400,96 L0,180 Z" fill="#20599E" />
        </svg>
      </div>

      <div
        className={`relative px-5 sm:px-7 ${
          compact ? 'py-5 sm:py-6' : 'py-7 sm:py-9'
        } flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
      >
        <div className="flex items-start gap-3.5 max-w-3xl">
          <div className="w-1.5 self-stretch min-h-[44px] rounded-full bg-[#B02438] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#93D5FA]">
              {icon}
              <span>{lang === 'ar' ? eyebrowAr : eyebrowEn}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold leading-snug text-white">
              {lang === 'ar' ? titleAr : titleEn}
            </h1>
            {(subtitleAr || subtitleEn) && (
              <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-2xl">
                {lang === 'ar' ? subtitleAr : subtitleEn}
              </p>
            )}
          </div>
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
    </div>
  );
};
