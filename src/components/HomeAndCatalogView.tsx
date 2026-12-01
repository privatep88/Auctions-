import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  Camera,
  Car,
  Check,
  ChevronDown,
  Clock,
  Coins,
  Eye,
  Gavel,
  Gauge,
  Heart,
  Info,
  LayoutGrid,
  MapPin,
  Radio,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuction } from '../context/AuctionContext';
import { formatAED, formatCountdown, formatNumber } from '../shared/money';
import { LOT_STATUS_LABELS, t } from '../shared/i18n';
import { resolveBrandName } from '../shared/brand';
import type { EnrichedLot, LotStatus, SavedSearch } from '../shared/types';
import { BrandLogo } from './BrandLogo';
import { BANNER_IMAGES, SectionBanner, resolveCategoryImage } from './SectionBanner';
import { VehicleImage } from './VehicleImage';

const DONUT_COLORS = ['#1E4B8F', '#2980C9', '#16A3B8', '#524998', '#9E1F32'];
const BAR_BLUES = ['#5AA9E6', '#4392D8', '#2E7AC6', '#2163B0', '#184F96', '#133D78'];

const ReferenceVehicleCard: React.FC<{ lot: EnrichedLot }> = ({ lot }) => {
  const {
    lang,
    nowMs,
    currentUser,
    toggleFavorite,
    compareLotIds,
    toggleCompareLot,
    setSelectedLotId,
    setTheaterLotId,
    setView,
  } = useAuction();

  const media = lot.vehicle.media || [];
  const primaryImg = media[0]?.url || '';
  const countdown = formatCountdown(
    lot.status === 'starting_soon' ? lot.startsAt : lot.endsAt,
    nowMs
  );
  const isFav = Boolean(currentUser?.favorites?.includes(lot.id));
  const isCompared = compareLotIds.includes(lot.id);
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const isLive = lot.status === 'live' || lot.status === 'ending_soon';
  const isUpcoming = lot.status === 'starting_soon';
  const canBid = isLive || (isUpcoming && lot.allowPreBid);
  const shortLotCode = lot.vehicle.lotNumber.replace(/^SAA-2026-/, 'A');

  return (
    <article className="saher-vehicle-card rounded-2xl overflow-hidden flex flex-col h-full group">
      {/* ============================================================
          TOP SECTION: LARGE FULL-WIDTH VEHICLE HERO PHOTO (16:10)
      ============================================================ */}
      <div className="relative w-full aspect-[16/10] bg-[#E8EEF5] overflow-hidden">
        <button
          type="button"
          onClick={() => setSelectedLotId(lot.id)}
          className="w-full h-full block cursor-pointer focus-visible:outline-none"
          aria-label={`${lot.vehicle.year} ${lot.vehicle.make} ${lot.vehicle.model}`}
        >
          <VehicleImage
            src={primaryImg}
            alt={`${lot.vehicle.year} ${lot.vehicle.make} ${lot.vehicle.model}`}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </button>

        {/* Subtle Top & Bottom Contrast Scrims (Preserves Full Clarity of Vehicle Body) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#0B1A36]/55 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0B1A36]/65 via-[#0B1A36]/20 to-transparent" />

        {/* Top-Start: Crisp Crimson Lot Number Badge */}
        <span
          className={`absolute top-3 ${
            lang === 'ar' ? 'right-3' : 'left-3'
          } px-2.5 py-1 rounded-lg bg-[#9E1F32] text-white text-[11px] font-extrabold font-numeric tracking-wide shadow-md pointer-events-none`}
        >
          Lot #{shortLotCode}
        </span>

        {/* Top-End: Auction Live / Active / Settled Status Badge */}
        <div className={`absolute top-3 ${lang === 'ar' ? 'left-3' : 'right-3'} pointer-events-none`}>
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#DCFCE7]/95 backdrop-blur-xs text-[#15803D] text-[11px] font-extrabold shadow-sm border border-[#86EFAC]/60">
              <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse shrink-0" />
              <span>{lang === 'ar' ? 'مباشر الآن' : 'LIVE NOW'}</span>
            </span>
          ) : isUpcoming ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E0F2FE]/95 backdrop-blur-xs text-[#0F4C8A] text-[11px] font-extrabold shadow-sm border border-[#7DD3FC]/60">
              <Check className="w-3 h-3 shrink-0" />
              <span>{lang === 'ar' ? 'مجدول قريباً' : 'UPCOMING'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 backdrop-blur-xs text-[#1E3354] text-[11px] font-bold shadow-sm border border-[#DCE5F0]">
              <span>{LOT_STATUS_LABELS[lot.status][lang]}</span>
            </span>
          )}
        </div>

        {/* Bottom-Start: Photo Count + Technical Inspection Grade */}
        <div
          className={`absolute bottom-2.5 ${
            lang === 'ar' ? 'right-3' : 'left-3'
          } flex items-center gap-1.5 pointer-events-none`}
        >
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0E2246]/80 backdrop-blur-sm text-white text-[10.5px] font-bold">
            <ShieldCheck className="w-3 h-3 text-[#7DD3FC]" />
            <span>
              {lang === 'ar'
                ? `فحص ${lot.vehicle.inspection.overallGrade}`
                : `Grade ${lot.vehicle.inspection.overallGrade}`}
            </span>
          </span>
          {media.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0E2246]/75 backdrop-blur-sm text-white/95 text-[10.5px] font-semibold font-numeric">
              <Camera className="w-3 h-3" />
              <span>{media.length}</span>
            </span>
          )}
        </div>

        {/* Bottom-End: Interactive Favorite & Compare Glass Icon Buttons */}
        <div
          className={`absolute bottom-2.5 ${
            lang === 'ar' ? 'left-3' : 'right-3'
          } flex items-center gap-1.5`}
        >
          <button
            type="button"
            onClick={() => toggleFavorite(lot.id)}
            className={`p-2 rounded-lg backdrop-blur-md border shadow-sm transition-all cursor-pointer ${
              isFav
                ? 'bg-[#9E1F32] text-white border-[#9E1F32] scale-105'
                : 'bg-white/92 text-[#142642] border-white/80 hover:bg-white hover:text-[#9E1F32]'
            }`}
            aria-label={t(lang, 'favorite')}
            title={t(lang, 'favorite')}
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => toggleCompareLot(lot.id)}
            className={`p-2 rounded-lg backdrop-blur-md border shadow-sm transition-all cursor-pointer ${
              isCompared
                ? 'bg-[#163A70] text-white border-[#163A70] scale-105'
                : 'bg-white/92 text-[#142642] border-white/80 hover:bg-white hover:text-[#163A70]'
            }`}
            aria-label={t(lang, 'compare')}
            title={t(lang, 'compare')}
          >
            <Scale className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ============================================================
          MIDDLE SECTION: CLEAR VEHICLE IDENTITY & CORE SPECS
      ============================================================ */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedLotId(lot.id)}
            className="text-start flex-1 min-w-0 cursor-pointer group/title"
          >
            <h3 className="text-[16px] sm:text-[17px] font-extrabold text-[#142642] group-hover/title:text-[#1E4B8F] transition-colors leading-snug line-clamp-1">
              {lot.vehicle.make} {lot.vehicle.model}
            </h3>
            <p className="text-[11.5px] text-[#5C6F88] line-clamp-1 mt-0.5">
              {lot.auctionCode} · {lot.vehicle.transmission[lang]} · {lot.vehicle.yardLocation[lang]}
            </p>
          </button>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF3FA] text-[#163A70] text-xs font-extrabold font-numeric shrink-0 border border-[#DCE6F3]">
            <CalendarDays className="w-3.5 h-3.5 text-[#1E4B8F]" />
            {lot.vehicle.year}
          </span>
        </div>

        {/* Structured Specifications Strip (Zero Text Clipping) */}
        <div className="mt-3 pt-3 border-t border-[#F0F4F8] flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-[#3C506B]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <MapPin className="w-3.5 h-3.5 text-[#163A70] shrink-0" />
            <span>{lot.vehicle.emirate[lang]}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold font-numeric">
            <Gauge className="w-3.5 h-3.5 text-[#163A70] shrink-0" />
            <span>
              {formatNumber(lot.vehicle.odometerKm)} {t(lang, 'km')}
            </span>
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold ${
              lot.reserveMet ? 'text-[#15803D]' : 'text-[#5C6F88]'
            }`}
          >
            <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              {lot.reserveMet
                ? lang === 'ar'
                  ? 'السعر الاحتياطي محقق'
                  : 'Reserve Met'
                : lang === 'ar'
                  ? 'تقرير فحص معتمد'
                  : 'Inspected'}
            </span>
          </span>
        </div>

        {/* ============================================================
            BOTTOM SECTION: PROMINENT BID TELEMETRY + DUAL ACTION BUTTONS
        ============================================================ */}
        <div className="mt-auto pt-3.5 space-y-3">
          {/* Price + Countdown Highlight Panel */}
          <div className="rounded-xl bg-[#F7F9FC] border border-[#E6EDF5] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
            {/* Current Bid / Starting Price */}
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold text-[#5C6F88] leading-tight">
                {lot.bidCount > 0
                  ? lang === 'ar'
                    ? 'أعلى مزايدة حالية'
                    : 'Current Bid'
                  : lang === 'ar'
                    ? 'السعر الابتدائي'
                    : 'Starting Price'}
              </div>
              <div className="text-[17px] sm:text-[18px] font-extrabold text-[#9E1F32] font-numeric leading-tight mt-0.5 whitespace-nowrap">
                {formatAED(lot.currentBidFils)}
              </div>
              <div className="text-[10.5px] font-semibold text-[#5C6F88] font-numeric mt-0.5">
                {lot.bidCount}{' '}
                {lang === 'ar' ? (lot.bidCount === 1 ? 'مزايدة' : 'مزايدات') : 'bids'}
              </div>
            </div>

            {/* Live Countdown Timer */}
            <div className="text-end shrink-0">
              <div className="inline-flex items-center justify-end gap-1 text-[10.5px] font-semibold text-[#5C6F88] leading-tight">
                <Clock className="w-3.5 h-3.5 text-[#163A70] shrink-0" />
                <span>
                  {isUpcoming
                    ? lang === 'ar'
                      ? 'يبدأ خلال'
                      : 'Starts In'
                    : lang === 'ar'
                      ? 'الوقت المتبقي'
                      : 'Time Left'}
                </span>
              </div>
              <div
                className={`text-[14px] sm:text-[15px] font-extrabold font-numeric leading-tight mt-1 whitespace-nowrap ${
                  countdown.isUrgent && !countdown.isExpired
                    ? 'text-[#9E1F32]'
                    : 'text-[#142642]'
                }`}
              >
                {lot.status === 'sold' ||
                lot.status === 'unsold' ||
                lot.status === 'pending_approval'
                  ? LOT_STATUS_LABELS[lot.status][lang]
                  : countdown.text}
              </div>
              {lot.extensionCount > 0 && isLive && (
                <div className="text-[10px] font-bold text-[#9E1F32] mt-0.5">
                  {lang === 'ar'
                    ? `تمديد تلقائي ×${lot.extensionCount}`
                    : `Extended ×${lot.extensionCount}`}
                </div>
              )}
              <div className="text-[10px] text-[#64748B] font-numeric mt-0.5">
                {new Date(lot.endsAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}{' '}
                {new Date(lot.endsAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>

          {/* Action Buttons Row: Bid Now + View Details */}
          {canBid ? (
            <div className="grid grid-cols-12 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTheaterLotId(lot.id);
                  setView('theater');
                }}
                className="col-span-7 saaed-btn-crimson px-3 py-2.5 rounded-xl text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <span className="whitespace-nowrap">
                  {lang === 'ar' ? 'قدم مزايدة الآن' : 'Bid Now'}
                </span>
                <ArrowIcon className="w-3.5 h-3.5 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedLotId(lot.id)}
                className="col-span-5 px-2.5 py-2.5 rounded-xl text-xs font-bold text-[#163A70] bg-white border border-[#CFDCEB] hover:border-[#163A70] hover:bg-[#F0F5FB] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap">
                  {lang === 'ar' ? 'التفاصيل' : 'Details'}
                </span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSelectedLotId(lot.id)}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-[#163A70] bg-[#EEF3FA] hover:bg-[#DFE9F6] border border-[#D4E0EE] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'ar' ? 'عرض تفاصيل المركبة وتقرير الفحص' : 'View Vehicle Details & Report'}
              </span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export const HomeAndCatalogView: React.FC = () => {
  const {
    lang,
    view,
    setView,
    settings,
    categories,
    auctions,
    lots,
    pulse,
    wsConnected,
    catalogStatus,
    catalogError,
    isStaticPreview,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    selectedAuctionFilter,
    setSelectedAuctionFilter,
    setSelectedLotId,
    hasPermission,
    currentUser,
    setAuthModalOpen,
    apiFetch,
    refreshBootstrap,
    showNotice,
  } = useAuction();

  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | LotStatus>('all');
  const [emirateFilter, setEmirateFilter] = useState('all');
  const [makeFilter, setMakeFilter] = useState('all');
  const [fuelFilter, setFuelFilter] = useState('all');
  const [transmissionFilter, setTransmissionFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [minYear, setMinYear] = useState('');
  const [maxYear, setMaxYear] = useState('');
  const [minPriceAed, setMinPriceAed] = useState('');
  const [maxPriceAed, setMaxPriceAed] = useState('');
  const [maxOdometerKm, setMaxOdometerKm] = useState('');
  const [sortBy, setSortBy] = useState<'ending' | 'price_high' | 'price_low' | 'bids' | 'newest'>('ending');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [saveSearchName, setSaveSearchName] = useState('');
  const [guestSavedSearches, setGuestSavedSearches] = useState<SavedSearch[]>([]);
  const [visibleCount, setVisibleCount] = useState(8);

  useEffect(() => {
    setVisibleCount(8);
  }, [
    view,
    selectedCategoryFilter,
    selectedAuctionFilter,
    statusFilter,
    emirateFilter,
    makeFilter,
    fuelFilter,
    transmissionFilter,
    gradeFilter,
    minYear,
    maxYear,
    minPriceAed,
    maxPriceAed,
    maxOdometerKm,
    search,
    sortBy,
  ]);

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  // Live Platform KPIs derived strictly from authoritative live state (no hardcoded fake numbers)
  const liveStats = useMemo(() => {
    const activeAuctions = auctions.filter(
      (a) => a.status === 'live' || a.status === 'published'
    ).length;
    const totalListed = lots.length;
    const totalBids = lots.reduce((sum, l) => sum + l.bidCount, 0);
    const soldLots = lots.filter((l) => l.status === 'sold');
    const soldCount = soldLots.length;
    const totalSalesFils = soldLots.reduce((sum, l) => sum + l.currentBidFils, 0);
    const liveLotsCount = lots.filter(
      (l) => l.status === 'live' || l.status === 'ending_soon'
    ).length;
    const upcomingLotsCount = lots.filter((l) => l.status === 'starting_soon').length;

    return {
      activeAuctions,
      totalListed,
      totalBids,
      soldCount,
      totalSalesFils,
      liveLotsCount,
      upcomingLotsCount,
    };
  }, [auctions, lots]);

  // Featured vehicles for the Homepage showcase (up to 8 real database lots across 2 balanced rows)
  const featuredLots = useMemo(() => {
    const uniqueById = Array.from(new Map(lots.map((l) => [l.id, l])).values());
    const sorted = uniqueById.sort((a, b) => {
      const rank = (s: LotStatus) =>
        s === 'ending_soon' ? 0 : s === 'live' ? 1 : s === 'starting_soon' ? 2 : 3;
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      return b.currentBidFils - a.currentBidFils;
    });
    return sorted.slice(0, 8);
  }, [lots]);

  // Live charts for Executive Overview Card on Homepage (real lot data)
  const overviewCharts = useMemo(() => {
    // Sales / Bid Volume by Lot/Auction for rising bar visualization
    const lotBars = [...lots]
      .sort((a, b) => a.currentBidFils - b.currentBidFils)
      .slice(-6)
      .map((l, idx) => ({
        name: l.vehicle.lotNumber.replace(/^SAA-2026-/, '#'),
        valueAed: Math.round(l.currentBidFils / 100),
        color: BAR_BLUES[idx % BAR_BLUES.length],
      }));

    // Category distribution donut from real lots
    const counts = new Map<string, number>();
    for (const l of lots) {
      counts.set(l.vehicle.categorySlug, (counts.get(l.vehicle.categorySlug) || 0) + 1);
    }
    const total = lots.length || 1;
    const catSlices = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([slug, count], idx) => {
        const cat = categories.find((c) => c.slug === slug);
        return {
          slug,
          name: cat ? cat.name[lang] : slug,
          count,
          pct: Math.round((count / total) * 100),
          color: DONUT_COLORS[idx % DONUT_COLORS.length],
        };
      });

    return { lotBars, catSlices };
  }, [lots, categories, lang]);

  const emirates = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of lots) {
      map.set(l.vehicle.emirate.en, l.vehicle.emirate[lang]);
    }
    return Array.from(map.entries());
  }, [lots, lang]);

  const makes = useMemo(
    () => Array.from(new Set(lots.map((l) => l.vehicle.make))).sort(),
    [lots]
  );

  const fuels = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of lots) map.set(l.vehicle.fuelType.en, l.vehicle.fuelType[lang]);
    return Array.from(map.entries());
  }, [lots, lang]);

  const transmissions = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of lots) map.set(l.vehicle.transmission.en, l.vehicle.transmission[lang]);
    return Array.from(map.entries());
  }, [lots, lang]);

  const instantSuggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return lots
      .filter(
        (l) =>
          l.vehicle.make.toLowerCase().includes(q) ||
          l.vehicle.model.toLowerCase().includes(q) ||
          l.vehicle.lotNumber.toLowerCase().includes(q) ||
          l.vehicle.vin.toLowerCase().includes(q) ||
          l.auctionCode.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [lots, search]);

  const savedSearchesList = currentUser?.savedSearches || guestSavedSearches;

  const resetAllFilters = () => {
    setSearch('');
    setSelectedCategoryFilter('all');
    setSelectedAuctionFilter('all');
    setStatusFilter('all');
    setEmirateFilter('all');
    setMakeFilter('all');
    setFuelFilter('all');
    setTransmissionFilter('all');
    setGradeFilter('all');
    setMinYear('');
    setMaxYear('');
    setMinPriceAed('');
    setMaxPriceAed('');
    setMaxOdometerKm('');
    setSortBy('ending');
  };

  const applySavedSearch = (s: SavedSearch) => {
    setSearch(s.query || '');
    setSelectedCategoryFilter(s.categorySlug || 'all');
    setStatusFilter((s.statusFilter as 'all' | LotStatus) || 'all');
    setEmirateFilter(s.emirateFilter || 'all');
    setMakeFilter(s.makeFilter || 'all');
    setMinYear(s.minYear ? String(s.minYear) : '');
    setMaxYear(s.maxYear ? String(s.maxYear) : '');
    setMinPriceAed(s.minPriceAed ? String(s.minPriceAed) : '');
    setMaxPriceAed(s.maxPriceAed ? String(s.maxPriceAed) : '');
    setMaxOdometerKm(s.maxOdometerKm ? String(s.maxOdometerKm) : '');
    setFuelFilter(s.fuelFilter || 'all');
    setTransmissionFilter(s.transmissionFilter || 'all');
    setGradeFilter(s.gradeFilter || 'all');
    setSortBy((s.sortBy as typeof sortBy) || 'ending');
  };

  const saveCurrentSearch = async () => {
    const label =
      saveSearchName.trim() ||
      `${makeFilter !== 'all' ? makeFilter : selectedCategoryFilter !== 'all' ? selectedCategoryFilter : 'SAHER'} (${new Date().toLocaleDateString('en-GB')})`;
    const payload = {
      name: label,
      query: search,
      categorySlug: selectedCategoryFilter,
      statusFilter,
      emirateFilter,
      makeFilter,
      minYear: minYear ? Number(minYear) : undefined,
      maxYear: maxYear ? Number(maxYear) : undefined,
      minPriceAed: minPriceAed ? Number(minPriceAed) : undefined,
      maxPriceAed: maxPriceAed ? Number(maxPriceAed) : undefined,
      maxOdometerKm: maxOdometerKm ? Number(maxOdometerKm) : undefined,
      fuelFilter,
      transmissionFilter,
      gradeFilter,
      sortBy,
    };

    if (currentUser) {
      const res = await apiFetch('/api/workspace/saved-searches', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSaveSearchName('');
        await refreshBootstrap();
        showNotice('success', lang === 'ar' ? 'تم حفظ البحث' : 'Search Saved', label);
      }
    } else {
      setGuestSavedSearches((prev) => [
        { id: `gss-${Date.now()}`, createdAt: new Date().toISOString(), ...payload },
        ...prev.slice(0, 7),
      ]);
      setSaveSearchName('');
    }
  };

  const deleteSavedSearch = async (id: string) => {
    if (currentUser) {
      const res = await apiFetch(`/api/workspace/saved-searches/${id}`, { method: 'DELETE' });
      if (res.ok) await refreshBootstrap();
    } else {
      setGuestSavedSearches((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const filteredLots = useMemo(() => {
    let list = Array.from(new Map(lots.map((l) => [l.id, l])).values());

    if (view === 'live') {
      list = list.filter((l) => l.status === 'live' || l.status === 'ending_soon');
    } else if (view === 'upcoming') {
      list = list.filter((l) => l.status === 'starting_soon');
    } else if (view === 'results') {
      list = list.filter(
        (l) => l.status === 'sold' || l.status === 'unsold' || l.status === 'pending_approval'
      );
    }

    if (selectedAuctionFilter !== 'all') {
      list = list.filter((l) => l.auctionId === selectedAuctionFilter);
    }
    if (selectedCategoryFilter !== 'all') {
      list = list.filter((l) => l.vehicle.categorySlug === selectedCategoryFilter);
    }
    if (statusFilter !== 'all') {
      list = list.filter((l) => l.status === statusFilter);
    }
    if (emirateFilter !== 'all') {
      list = list.filter((l) => l.vehicle.emirate.en === emirateFilter);
    }
    if (makeFilter !== 'all') {
      list = list.filter((l) => l.vehicle.make === makeFilter);
    }
    if (fuelFilter !== 'all') {
      list = list.filter((l) => l.vehicle.fuelType.en === fuelFilter);
    }
    if (transmissionFilter !== 'all') {
      list = list.filter((l) => l.vehicle.transmission.en === transmissionFilter);
    }
    if (gradeFilter !== 'all') {
      list = list.filter((l) => l.vehicle.inspection.overallGrade === gradeFilter);
    }
    if (minYear) {
      list = list.filter((l) => l.vehicle.year >= Number(minYear));
    }
    if (maxYear) {
      list = list.filter((l) => l.vehicle.year <= Number(maxYear));
    }
    if (minPriceAed) {
      list = list.filter((l) => l.currentBidFils / 100 >= Number(minPriceAed));
    }
    if (maxPriceAed) {
      list = list.filter((l) => l.currentBidFils / 100 <= Number(maxPriceAed));
    }
    if (maxOdometerKm) {
      list = list.filter((l) => l.vehicle.odometerKm <= Number(maxOdometerKm));
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (l) =>
          l.vehicle.make.toLowerCase().includes(q) ||
          l.vehicle.model.toLowerCase().includes(q) ||
          l.vehicle.lotNumber.toLowerCase().includes(q) ||
          l.vehicle.vin.toLowerCase().includes(q) ||
          l.auctionCode.toLowerCase().includes(q) ||
          String(l.vehicle.year).includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === 'price_high') return b.currentBidFils - a.currentBidFils;
      if (sortBy === 'price_low') return a.currentBidFils - b.currentBidFils;
      if (sortBy === 'bids') return b.bidCount - a.bidCount;
      if (sortBy === 'newest') return new Date(b.vehicle.createdAt).getTime() - new Date(a.vehicle.createdAt).getTime();
      return new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime();
    });

    return list;
  }, [
    lots,
    view,
    selectedAuctionFilter,
    selectedCategoryFilter,
    statusFilter,
    emirateFilter,
    makeFilter,
    fuelFilter,
    transmissionFilter,
    gradeFilter,
    minYear,
    maxYear,
    minPriceAed,
    maxPriceAed,
    maxOdometerKm,
    search,
    sortBy,
  ]);

  const displayedLots = useMemo(
    () => filteredLots.slice(0, visibleCount),
    [filteredLots, visibleCount]
  );
  const hasMoreLots = filteredLots.length > visibleCount;

  const openDashboardTarget = () => {
    if (hasPermission('view_executive')) {
      setView('executive');
    } else if (hasPermission('approve_vehicle') || hasPermission('manage_auctions')) {
      setView('admin');
    } else if (hasPermission('submit_vehicle')) {
      setView('provider');
    } else if (currentUser) {
      setView('workspace');
    } else {
      setAuthModalOpen(true);
    }
  };

  // Use our newly generated high-res showroom panorama unless admin overrode heroImageUrl
  const heroBgSrc =
    settings?.heroImageUrl &&
    !settings.heroImageUrl.includes('hero_saaed_auction_yard_1795353606339')
      ? settings.heroImageUrl
      : BANNER_IMAGES.showroom;

  return (
    <div className="pb-20 lg:pb-8">
      {/* ============================================================
          SECTION 1: PIXEL-PRECISE MASTER REFERENCE HERO BANNER (HOME)
      ============================================================ */}
      {view === 'home' && (
        <>
          <section className="relative overflow-hidden bg-[#0E2246] text-white">
            {/* Full-Bleed Showroom Panorama Background (Cars cleanly on the right, deep navy space on the left) */}
            <div className="absolute inset-0">
              <VehicleImage
                src={heroBgSrc}
                alt="SAHER Vehicle Auctions Showroom"
                loading="eager"
                className="w-full h-full object-cover object-right lg:object-[78%_center]"
              />
              {/* Seamless Directional Deep-Navy Gradient Blending Typography into Showroom */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(11,26,58,0.97) 0%, rgba(16,42,92,0.92) 34%, rgba(22,58,112,0.62) 56%, rgba(15,35,71,0.12) 80%, rgba(15,35,71,0.04) 100%)',
                }}
              />
              {/* Flowing Corporate Ribbon Curves on Bottom-Left */}
              <svg
                aria-hidden="true"
                viewBox="0 0 700 320"
                className="absolute bottom-0 left-0 h-[85%] w-auto opacity-45 pointer-events-none"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,320 C160,210 340,145 640,92 L0,215 Z"
                  fill="url(#saaedHeroRibbon1)"
                />
                <path
                  d="M0,260 C140,195 290,152 510,136 L0,320 Z"
                  fill="url(#saaedHeroRibbon2)"
                />
                <defs>
                  <linearGradient id="saaedHeroRibbon1" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#168DC2" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#20599E" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="saaedHeroRibbon2" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#0E4A8F" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#168DC2" stopOpacity="0" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            {/* Hero Content Grid (dir=ltr keeps typography over left navy canvas & showroom cars clear on right, matching Reference) */}
            <div
              dir="ltr"
              className="relative max-w-[1440px] mx-auto px-4 lg:px-8 pt-10 pb-20 lg:pt-14 lg:pb-24 min-h-[340px] lg:min-h-[400px] flex items-center"
            >
              <div
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
                className="w-full max-w-[570px] space-y-4"
              >
                <div className="flex items-center gap-3">
                  <BrandLogo src={settings?.logoUrl} size="sm" variant="dark" />
                  <span className="h-5 w-px bg-white/25" />
                  <span className="text-xs font-bold tracking-wide text-[#93D5FA]">
                    {lang === 'ar'
                      ? 'المزادات المؤسسية المعتمدة · الإمارات العربية المتحدة'
                      : 'Official Institutional Auctions · UAE'}
                  </span>
                </div>

                <div className="space-y-1">
                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.18] tracking-tight text-white">
                    {resolveBrandName(settings?.platformName).ar}
                  </h1>
                  <div className="text-xl sm:text-2xl lg:text-[30px] font-bold leading-tight text-white/95">
                    {resolveBrandName(settings?.platformName).en}
                  </div>
                </div>

                {/* Crimson Vertical Accent Bar + Bilingual Subtitle */}
                <div className="flex items-stretch gap-3 pt-1">
                  <span className="w-1 rounded-full bg-[#B5243A] shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-base sm:text-lg font-semibold text-white/95 leading-snug">
                      {lang === 'ar'
                        ? 'منصة رقمية احترافية لمزادات المركبات'
                        : 'A professional digital platform for vehicle auctions'}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-200/90 leading-snug">
                      {lang === 'ar'
                        ? 'A professional digital platform for vehicle auctions'
                        : 'منصة رقمية احترافية لمزادات المركبات'}
                    </p>
                  </div>
                </div>

                {/* Reference Primary CTA Pair */}
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('saaed-showcase');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="saaed-btn-crimson px-5 py-2.5 rounded-lg text-white border border-white/20 inline-flex items-center gap-3 transition-all"
                  >
                    <span className="flex flex-col text-start leading-tight">
                      <span className="text-sm font-bold">
                        {lang === 'ar' ? 'استكشف المزادات' : 'Explore Auctions'}
                      </span>
                      <span className="text-[10.5px] text-white/85 font-medium">
                        {lang === 'ar' ? 'Explore Auctions' : 'استكشف المزادات'}
                      </span>
                    </span>
                    <ArrowIcon className="w-4 h-4 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('theater')}
                    className="px-5 py-2.5 rounded-lg text-white bg-[#133262]/85 hover:bg-[#1A4382] border border-white/60 inline-flex items-center gap-3 transition-all backdrop-blur-xs"
                  >
                    <Radio className="w-5 h-5 text-white shrink-0" />
                    <span className="flex flex-col text-start leading-tight">
                      <span className="text-sm font-bold">
                        {lang === 'ar' ? 'مباشر الآن' : 'Live Now'}
                      </span>
                      <span className="text-[10.5px] text-slate-200 font-medium">
                        {lang === 'ar' ? 'Live Now' : 'مباشر الآن'}
                      </span>
                    </span>
                  </button>
                </div>

                {/* Preserved Quick Institutional Links */}
                <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-slate-200/90">
                  <button
                    type="button"
                    onClick={() =>
                      hasPermission('submit_vehicle') ? setView('provider') : setAuthModalOpen(true)
                    }
                    className="hover:text-white underline underline-offset-4 font-medium"
                  >
                    {t(lang, 'listMyVehicles')}
                  </button>
                  <span className="opacity-40">|</span>
                  <button
                    type="button"
                    onClick={() => setView('howto')}
                    className="hover:text-white underline underline-offset-4 font-medium"
                  >
                    {t(lang, 'howToBid')}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* ============================================================
              SECTION 2: FLOATING OVERLAPPING 5-KPI STATISTICS BAR
          ============================================================ */}
          <section className="max-w-[1440px] mx-auto px-4 lg:px-6 -mt-10 relative z-20">
            <div className="saaed-kpi-bar rounded-2xl px-3 py-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-y-4 lg:gap-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-[#E2E8F0]">
              {/* KPI 1: Active Auctions */}
              <div className="flex items-center justify-center gap-3 px-3">
                <Gavel className="w-7 h-7 text-[#163A70] shrink-0 stroke-[1.75]" />
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-bold text-[#142642]">
                    {lang === 'ar' ? 'المزادات النشطة' : 'Active Auctions'}
                  </span>
                  <span className="text-[10.5px] text-[#5C6F88]">
                    {lang === 'ar' ? 'Active Auctions' : 'المزادات النشطة'}
                  </span>
                </div>
                <span className="text-xl xl:text-2xl font-extrabold text-[#9E1F32] font-numeric">
                  {formatNumber(liveStats.activeAuctions)}
                </span>
              </div>

              {/* KPI 2: Vehicles Listed */}
              <div className="flex items-center justify-center gap-3 px-3">
                <Car className="w-7 h-7 text-[#163A70] shrink-0 stroke-[1.75]" />
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-bold text-[#142642]">
                    {lang === 'ar' ? 'المركبات المدرجة' : 'Vehicles Listed'}
                  </span>
                  <span className="text-[10.5px] text-[#5C6F88]">
                    {lang === 'ar' ? 'Vehicles Listed' : 'المركبات المدرجة'}
                  </span>
                </div>
                <span className="text-xl xl:text-2xl font-extrabold text-[#9E1F32] font-numeric">
                  {formatNumber(liveStats.totalListed)}
                </span>
              </div>

              {/* KPI 3: Active Bids / Participants */}
              <div className="flex items-center justify-center gap-3 px-3">
                <Users className="w-7 h-7 text-[#163A70] shrink-0 stroke-[1.75]" />
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-bold text-[#142642]">
                    {lang === 'ar' ? 'إجمالي المزايدات' : 'Total Bids'}
                  </span>
                  <span className="text-[10.5px] text-[#5C6F88]">
                    {lang === 'ar' ? 'Total Bids' : 'إجمالي المزايدات'}
                  </span>
                </div>
                <span className="text-xl xl:text-2xl font-extrabold text-[#9E1F32] font-numeric">
                  {formatNumber(liveStats.totalBids)}
                </span>
              </div>

              {/* KPI 4: Sold Vehicles */}
              <div className="flex items-center justify-center gap-3 px-3">
                <BadgeCheck className="w-7 h-7 text-[#163A70] shrink-0 stroke-[1.75]" />
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-bold text-[#142642]">
                    {lang === 'ar' ? 'المركبات المباعة' : 'Sold Vehicles'}
                  </span>
                  <span className="text-[10.5px] text-[#5C6F88]">
                    {lang === 'ar' ? 'Sold Vehicles' : 'المركبات المباعة'}
                  </span>
                </div>
                <span className="text-xl xl:text-2xl font-extrabold text-[#9E1F32] font-numeric">
                  {formatNumber(liveStats.soldCount)}
                </span>
              </div>

              {/* KPI 5: Total Sales AED */}
              <div className="col-span-2 sm:col-span-2 lg:col-span-1 flex items-center justify-center gap-2.5 px-3">
                <Coins className="w-7 h-7 text-[#163A70] shrink-0 stroke-[1.75]" />
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-bold text-[#142642]">
                    {lang === 'ar' ? 'إجمالي المبيعات' : 'Total Sales'}
                  </span>
                  <span className="text-base xl:text-lg font-extrabold text-[#9E1F32] font-numeric whitespace-nowrap">
                    {formatAED(liveStats.totalSalesFils)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* ============================================================
              SECTION 3: FEATURED VEHICLES SHOWCASE (UP TO 8 LARGE CARDS)
          ============================================================ */}
          <section className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-9">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <span className="w-1.5 h-9 rounded-full bg-[#9E1F32]" />
                <div className="leading-tight">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#142642]">
                      {lang === 'ar' ? 'أبرز المركبات في المزاد' : 'Featured Vehicles'}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#EEF3FA] text-[#163A70] text-xs font-extrabold font-numeric border border-[#DCE6F3]">
                      {featuredLots.length}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#5C6F88] mt-0.5">
                    {lang === 'ar'
                      ? 'Featured Vehicles · مركبات معتمدة ومفحوصة فنياً وجاهزة للمزايدة المباشرة'
                      : 'أبرز المركبات في المزاد · Technically inspected & ready for live bidding'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setView('catalog')}
                className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white border border-[#DCE5F0] hover:border-[#9E1F32] text-[#142642] hover:text-[#9E1F32] shadow-xs transition-all cursor-pointer"
              >
                <span className="flex flex-col text-end leading-tight">
                  <span className="text-xs sm:text-sm font-bold">
                    {lang === 'ar' ? 'عرض جميع المركبات' : 'View All Vehicles'}
                  </span>
                  <span className="text-[10.5px] text-[#5C6F88]">
                    {lang === 'ar' ? 'View All Vehicles' : 'عرض جميع المركبات'}
                  </span>
                </span>
                <ArrowIcon className="w-4 h-4 text-[#9E1F32]" />
              </button>
            </div>

            {isStaticPreview && (
              <div className="mb-4 px-4 py-2.5 rounded-xl bg-[#EEF5FC] border border-[#C9DCF2] text-[#143566] text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Info className="w-4 h-4 text-[#168DC2] shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'وضع الكتالوج الموثق (GitHub Pages): يتم عرض جميع المركبات والمزادات وتقارير الفحص المعتمدة للعرض والاستكشاف؛ تتطلب المزايدة الحية تشغيل خادم المنصة.'
                      : 'Verified Static Catalog Mode: All vehicles, auctions, inspection grades, and fee schedules are displayed for exploration; live bidding requires the Node.js server.'}
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {featuredLots.map((lot) => (
                <ReferenceVehicleCard key={lot.id} lot={lot} />
              ))}
            </div>
          </section>

          {/* ============================================================
              SECTION 4: LIVE AUCTIONS + UPCOMING AUCTIONS + EXECUTIVE OVERVIEW
              (EXACT 3 + 3 + 6 MASTER VISUAL REFERENCE GRID)
          ============================================================ */}
          <section className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Card 1 (3 cols): Live Auctions Photographic Navy Banner Card */}
              <div className="lg:col-span-3 relative rounded-2xl overflow-hidden bg-[#0E2347] text-white min-h-[255px] flex flex-col justify-between p-5 shadow-[0_6px_20px_rgba(15,35,71,0.12)] group">
                <div className="absolute inset-0">
                  <VehicleImage
                    src={BANNER_IMAGES.liveLane}
                    alt="Live Auctions"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(12,30,66,0.92) 0%, rgba(16,42,88,0.68) 52%, rgba(11,24,50,0.92) 100%)',
                    }}
                  />
                </div>

                <div className="relative flex items-start gap-2.5">
                  <Radio className="w-6 h-6 text-white shrink-0 mt-0.5" />
                  <div className="leading-tight">
                    <h3 className="text-lg font-extrabold text-white">
                      {lang === 'ar' ? 'المزادات المباشرة' : 'Live Auctions'}
                    </h3>
                    <div className="text-xs text-slate-200 font-medium">
                      {lang === 'ar' ? 'Live Auctions' : 'المزادات المباشرة'}
                    </div>
                  </div>
                </div>

                <div className="relative space-y-3 mt-6">
                  <div>
                    <p className="text-sm font-bold text-white leading-snug">
                      {lang === 'ar'
                        ? `مزادات فعالة الآن (${liveStats.liveLotsCount} مركبة)`
                        : `${liveStats.liveLotsCount} Active Live Vehicles`}
                    </p>
                    <p className="text-[11px] text-slate-200/90 mt-0.5">
                      {lang === 'ar'
                        ? 'Active auctions with a wide range of vehicles'
                        : 'مزادات فعالة الآن بمركبات متنوعة'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setView('theater')}
                    className="saaed-btn-crimson px-4 py-2 rounded-lg text-white border border-white/20 inline-flex items-center gap-2.5 transition-all"
                  >
                    <span className="flex flex-col text-start leading-tight">
                      <span className="text-xs font-bold">
                        {lang === 'ar' ? 'شاهد الآن' : 'View Live Auctions'}
                      </span>
                      <span className="text-[10px] text-white/85">
                        {lang === 'ar' ? 'View Live Auctions' : 'شاهد الآن'}
                      </span>
                    </span>
                    <ArrowIcon className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Card 2 (3 cols): Upcoming Auctions Photographic Navy Banner Card */}
              <div className="lg:col-span-3 relative rounded-2xl overflow-hidden bg-[#0E2347] text-white min-h-[255px] flex flex-col justify-between p-5 shadow-[0_6px_20px_rgba(15,35,71,0.12)] group">
                <div className="absolute inset-0">
                  <VehicleImage
                    src={BANNER_IMAGES.upcomingYard}
                    alt="Upcoming Auctions"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(12,30,66,0.92) 0%, rgba(16,42,88,0.68) 52%, rgba(11,24,50,0.92) 100%)',
                    }}
                  />
                </div>

                <div className="relative flex items-start gap-2.5">
                  <CalendarDays className="w-6 h-6 text-white shrink-0 mt-0.5" />
                  <div className="leading-tight">
                    <h3 className="text-lg font-extrabold text-white">
                      {lang === 'ar' ? 'المزادات القادمة' : 'Upcoming Auctions'}
                    </h3>
                    <div className="text-xs text-slate-200 font-medium">
                      {lang === 'ar' ? 'Upcoming Auctions' : 'المزادات القادمة'}
                    </div>
                  </div>
                </div>

                <div className="relative space-y-3 mt-6">
                  <div>
                    <p className="text-sm font-bold text-white leading-snug">
                      {lang === 'ar'
                        ? `اكتشف المزادات المجدولة قريباً (${liveStats.upcomingLotsCount})`
                        : `Discover ${liveStats.upcomingLotsCount} Scheduled Auctions`}
                    </p>
                    <p className="text-[11px] text-slate-200/90 mt-0.5">
                      {lang === 'ar'
                        ? 'Discover scheduled auctions coming soon'
                        : 'اكتشف المزادات المجدولة قريباً'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setView('upcoming')}
                    className="px-4 py-2 rounded-lg text-white bg-[#133262]/85 hover:bg-[#1A4382] border border-white/60 inline-flex items-center gap-2.5 transition-all"
                  >
                    <span className="flex flex-col text-start leading-tight">
                      <span className="text-xs font-bold">
                        {lang === 'ar' ? 'عرض الجدول' : 'View Schedule'}
                      </span>
                      <span className="text-[10px] text-slate-200">
                        {lang === 'ar' ? 'View Schedule' : 'عرض الجدول'}
                      </span>
                    </span>
                    <ArrowIcon className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Card 3 (6 cols): Executive Dashboard Overview White Card (Exact Reference Match) */}
              <div className="lg:col-span-6 saaed-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
                {/* Card Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EEF2F6]">
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="w-6 h-6 text-[#9E1F32] shrink-0" />
                    <div className="leading-tight">
                      <h3 className="text-base sm:text-lg font-extrabold text-[#142642]">
                        {lang === 'ar' ? 'نظرة تنفيذية على الأداء' : 'Executive Dashboard Overview'}
                      </h3>
                      <div className="text-[11px] text-[#5C6F88] font-medium">
                        {lang === 'ar' ? 'Executive Dashboard Overview' : 'نظرة تنفيذية على الأداء'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={openDashboardTarget}
                    className="inline-flex items-center gap-1.5 text-[#142642] hover:text-[#9E1F32] transition-colors shrink-0"
                  >
                    <span className="flex flex-col text-end leading-tight">
                      <span className="text-xs font-bold">
                        {lang === 'ar' ? 'فتح لوحة التحكم' : 'Open Dashboard'}
                      </span>
                      <span className="text-[10px] text-[#5C6F88]">
                        {lang === 'ar' ? 'Open Dashboard' : 'فتح لوحة التحكم'}
                      </span>
                    </span>
                    <ArrowIcon className="w-4 h-4 text-[#163A70]" />
                  </button>
                </div>

                {/* Inner 3-Column Visual Analytics Grid */}
                <div className="pt-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center flex-1">
                  {/* Column 1 (4 cols): 3 Stacked Financial/Operational Mini-Cards */}
                  <div className="sm:col-span-4 space-y-2">
                    <div className="bg-[#F8FAFC] border border-[#E5ECF3] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Car className="w-4 h-4 text-[#163A70] shrink-0" />
                        <div className="leading-tight min-w-0">
                          <div className="text-[11px] font-bold text-[#142642] truncate">
                            {lang === 'ar' ? 'المبيعات المعتمدة' : 'Approved Sales'}
                          </div>
                          <div className="text-[9.5px] text-[#5C6F88]">Sales Value</div>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-[#9E1F32] font-numeric whitespace-nowrap">
                        {formatAED(liveStats.totalSalesFils)}
                      </span>
                    </div>

                    <div className="bg-[#F8FAFC] border border-[#E5ECF3] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Gavel className="w-4 h-4 text-[#163A70] shrink-0" />
                        <div className="leading-tight min-w-0">
                          <div className="text-[11px] font-bold text-[#142642] truncate">
                            {lang === 'ar' ? 'المزادات النشطة' : 'Active Auctions'}
                          </div>
                          <div className="text-[9.5px] text-[#5C6F88]">Auctions</div>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-[#9E1F32] font-numeric">
                        {formatNumber(liveStats.activeAuctions)}
                      </span>
                    </div>

                    <div className="bg-[#F8FAFC] border border-[#E5ECF3] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <BadgeCheck className="w-4 h-4 text-[#163A70] shrink-0" />
                        <div className="leading-tight min-w-0">
                          <div className="text-[11px] font-bold text-[#142642] truncate">
                            {lang === 'ar' ? 'مركبات مباعة' : 'Vehicles Sold'}
                          </div>
                          <div className="text-[9.5px] text-[#5C6F88]">Vehicles Sold</div>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-[#9E1F32] font-numeric">
                        {formatNumber(liveStats.soldCount)}
                      </span>
                    </div>
                  </div>

                  {/* Column 2 (4 cols): Sales Performance Rising Corporate-Blue Bar Chart */}
                  <div className="sm:col-span-4 border-t sm:border-t-0 sm:border-s border-[#EEF2F6] pt-3 sm:pt-0 sm:ps-3">
                    <div className="text-[11px] font-bold text-[#142642] leading-tight">
                      {lang === 'ar' ? 'أداء المزايدات والمبيعات' : 'Lot Value Performance'}
                    </div>
                    <div className="text-[10px] text-[#5C6F88] mb-1">
                      {lang === 'ar' ? 'Live Valuation (AED)' : 'قيمة العروض الحالية'}
                    </div>
                    <div className="h-[130px] w-full" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={overviewCharts.lotBars}
                          margin={{ top: 6, right: 4, left: -24, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="2 2" stroke="#EDF2F7" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#5C6F88' }} axisLine={false} tickLine={false} />
                          <YAxis
                            tick={{ fontSize: 9, fill: '#5C6F88' }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `${Math.round(Number(v) / 1000)}K`}
                          />
                          <Tooltip
                            formatter={(val) => [`AED ${Number(val).toLocaleString('en-US')}`, 'Value']}
                            contentStyle={{ fontSize: '11px', borderRadius: '8px', borderColor: '#DDE5EE' }}
                          />
                          <Bar dataKey="valueAed" radius={[4, 4, 0, 0]} maxBarSize={22}>
                            {overviewCharts.lotBars.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Column 3 (4 cols): Vehicles by Category Donut Chart */}
                  <div className="sm:col-span-4 border-t sm:border-t-0 sm:border-s border-[#EEF2F6] pt-3 sm:pt-0 sm:ps-3">
                    <div className="text-[11px] font-bold text-[#142642] leading-tight">
                      {lang === 'ar' ? 'توزيع المركبات حسب الفئة' : 'Vehicles by Category'}
                    </div>
                    <div className="text-[10px] text-[#5C6F88] mb-1">
                      {lang === 'ar' ? 'Vehicles by Category' : 'توزيع الفئات الحية'}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative w-[108px] h-[116px] shrink-0" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={overviewCharts.catSlices}
                              dataKey="count"
                              nameKey="name"
                              innerRadius={31}
                              outerRadius={48}
                              paddingAngle={2}
                            >
                              {overviewCharts.catSlices.map((entry, idx) => (
                                <Cell key={idx} fill={entry.color} />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-sm font-extrabold text-[#142642] font-numeric leading-none">
                            {formatNumber(liveStats.totalListed)}
                          </span>
                          <span className="text-[9px] text-[#5C6F88] mt-0.5">
                            {lang === 'ar' ? 'مركبة' : 'Lots'}
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        {overviewCharts.catSlices.map((slice) => (
                          <div
                            key={slice.slug}
                            className="flex items-center justify-between gap-1 text-[10px]"
                          >
                            <span className="inline-flex items-center gap-1.5 truncate text-[#142642]">
                              <span
                                className="w-2 h-2 rounded-xs shrink-0"
                                style={{ backgroundColor: slice.color }}
                              />
                              <span className="truncate">{slice.name}</span>
                            </span>
                            <span className="font-numeric font-bold text-[#5C6F88] shrink-0">
                              {slice.pct}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ============================================================
          CONTEXTUAL LOW-HEIGHT BANNERS FOR NON-HOME CATALOG TABS
      ============================================================ */}
      {view !== 'home' && (
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-6">
          <SectionBanner
            image={
              view === 'live'
                ? 'liveLane'
                : view === 'upcoming'
                  ? 'upcomingYard'
                  : view === 'results'
                    ? 'financeExecutive'
                    : 'showroom'
            }
            eyebrowAr="منصة ساهر لمزادات المركبات"
            eyebrowEn="SAHER Vehicle Auctions Platform"
            titleAr={
              view === 'live'
                ? 'المزادات المباشرة الجارية الآن'
                : view === 'upcoming'
                  ? 'جدول المزادات القادمة والمعاينة المسبقة'
                  : view === 'results'
                    ? 'نتائج المزادات والمركبات المباعة'
                    : 'كتالوج جميع المركبات المعتمدة'
            }
            titleEn={
              view === 'live'
                ? 'Live Auctions Currently Running'
                : view === 'upcoming'
                  ? 'Upcoming Scheduled Auctions & Pre-Bidding'
                  : view === 'results'
                    ? 'Auction Results & Settled Vehicles'
                    : 'Complete Approved Vehicle Catalog'
            }
            subtitleAr={`${filteredLots.length} مركبة معروضة بتوقيت الخادم الموحد مع فحص فني معتمد.`}
            subtitleEn={`${filteredLots.length} verified vehicles synced to authoritative server clock.`}
            icon={
              view === 'live' ? (
                <Radio className="w-4 h-4" />
              ) : view === 'upcoming' ? (
                <CalendarDays className="w-4 h-4" />
              ) : (
                <Car className="w-4 h-4" />
              )
            }
            actions={
              <button
                type="button"
                onClick={() => setView('theater')}
                className="saaed-btn-crimson px-4 py-2 text-xs font-bold text-white rounded-lg inline-flex items-center gap-1.5"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{t(lang, 'enterTheater')}</span>
              </button>
            }
          />
        </div>
      )}

      {/* ============================================================
          REAL-TIME AUCTION PULSE TICKER (PRESERVED LIVE WEBSOCKET FEED)
      ============================================================ */}
      <section
        className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-6"
        aria-label="Auction Pulse"
      >
        <div className="bg-white border border-[#DDE5EE] rounded-xl h-11 px-4 flex items-center gap-4 overflow-hidden shadow-xs">
          <div className="flex items-center gap-2 shrink-0 text-xs font-bold text-[#163A70] border-e border-[#DDE5EE] pe-4">
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected
                  ? 'bg-[#15803D]'
                  : isStaticPreview
                    ? 'bg-[#168DC2]'
                    : 'bg-[#B45309]'
              }`}
              title={
                wsConnected
                  ? t(lang, 'connectedLive')
                  : isStaticPreview
                    ? lang === 'ar'
                      ? 'وضع الكتالوج الثابت'
                      : 'Static Catalog Showcase'
                    : t(lang, 'reconnecting')
              }
            />
            <span>{lang === 'ar' ? 'نبض المزادات المباشر' : 'Live Auction Pulse'}</span>
          </div>

          <div className="flex-1 overflow-hidden relative">
            <div
              className={`flex items-center gap-8 whitespace-nowrap w-max ${
                lang === 'ar' ? 'animate-pulse-marquee-rtl' : 'animate-pulse-marquee-ltr'
              }`}
            >
              {[...pulse, ...pulse].map((evt, idx) => (
                <button
                  key={`${evt.id}-${idx}`}
                  type="button"
                  onClick={() => setSelectedLotId(evt.lotId)}
                  className="inline-flex items-center gap-2 text-xs text-[#334660] hover:text-[#9E1F32] transition-colors"
                >
                  <span
                    className={`font-bold ${
                      evt.kind === 'ending'
                        ? 'text-[#9E1F32]'
                        : evt.kind === 'sold'
                          ? 'text-[#15803D]'
                          : 'text-[#163A70]'
                    }`}
                  >
                    {evt.kind === 'bid'
                      ? lang === 'ar'
                        ? 'مزايدة معتمدة'
                        : 'Bid'
                      : evt.kind === 'ending'
                        ? lang === 'ar'
                          ? 'ينتهي قريباً'
                          : 'Ending Soon'
                        : evt.kind === 'sold'
                          ? lang === 'ar'
                            ? 'تم البيع'
                            : 'Sold'
                          : lang === 'ar'
                            ? 'إدراج جديد'
                            : 'New Lot'}
                  </span>
                  <span className="font-numeric text-[#5C6F88]">{evt.lotNumber}</span>
                  <span className="font-semibold text-[#142642]">{evt.vehicleLabel}</span>
                  {evt.amountFils ? (
                    <span className="font-numeric font-bold text-[#9E1F32]">
                      {formatAED(evt.amountFils)}
                    </span>
                  ) : null}
                  {evt.actorHandle && (
                    <span className="text-[#8395AB] font-numeric">({evt.actorHandle})</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          INTERACTIVE VEHICLE CATEGORIES (10 CMS-MANAGED CATEGORIES)
      ============================================================ */}
      {view === 'home' && (
        <section className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-9">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <span className="w-1.5 h-8 rounded-full bg-[#163A70]" />
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#142642]">
                  {t(lang, 'categoriesTitle')}
                </h2>
                <p className="text-xs text-[#5C6F88]">{t(lang, 'categoriesSubtitle')}</p>
              </div>
            </div>
            {selectedCategoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategoryFilter('all')}
                className="text-xs font-bold text-[#9E1F32] hover:underline cursor-pointer"
              >
                {t(lang, 'allCategories')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
            {categories
              .filter((c) => c.active)
              .map((cat) => {
                const count = lots.filter((l) => l.vehicle.categorySlug === cat.slug).length;
                const active = selectedCategoryFilter === cat.slug;
                const catImg = resolveCategoryImage(cat.slug, cat.imageUrl);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryFilter(active ? 'all' : cat.slug);
                      document.getElementById('saaed-showcase')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`group relative rounded-2xl overflow-hidden text-start border transition-all duration-200 h-32 sm:h-36 cursor-pointer hover:-translate-y-0.5 hover:shadow-lg ${
                      active
                        ? 'border-[#9E1F32] ring-2 ring-[#9E1F32]/30 shadow-md'
                        : 'border-[#DCE5F0] hover:border-[#163A70]'
                    }`}
                  >
                    <VehicleImage
                      src={catImg}
                      alt={cat.name[lang]}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-108"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1C3A]/92 via-[#132E5E]/48 to-[#0E2246]/15" />
                    <div className="relative h-full p-3.5 flex flex-col justify-between text-white">
                      <div className="flex justify-end">
                        <span className="px-2 py-0.5 rounded-md bg-white/15 backdrop-blur-xs border border-white/20 text-[10.5px] font-bold font-numeric text-white">
                          {count} {lang === 'ar' ? 'مركبة' : 'lots'}
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold leading-snug drop-shadow-xs">
                          {cat.name[lang]}
                        </div>
                        <div className="text-[10.5px] text-slate-200/90 mt-0.5 line-clamp-1">
                          {cat.name[lang === 'ar' ? 'en' : 'ar']}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>
        </section>
      )}

      {/* ============================================================
          SMART AUCTION DISCOVERY & FULL VEHICLE CATALOG GRID
      ============================================================ */}
      <section id="saaed-showcase" className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-8 rounded-full bg-[#9E1F32]" />
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#142642]">
                {view === 'live'
                  ? t(lang, 'navLive')
                  : view === 'upcoming'
                    ? t(lang, 'navUpcoming')
                    : view === 'results'
                      ? t(lang, 'navResults')
                      : t(lang, 'showcaseTitle')}
              </h2>
              <p className="text-xs text-[#5C6F88]">
                {t(lang, 'showcaseSubtitle')} ·{' '}
                <span className="font-numeric font-bold text-[#9E1F32]">{filteredLots.length}</span>{' '}
                {lang === 'ar' ? 'مركبة متاحة' : 'vehicles displayed'}
              </p>
            </div>
          </div>

          {/* Showcase Mode Segmented Toggle */}
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#DDE5EE] rounded-lg self-start shadow-xs">
            <button
              type="button"
              onClick={() => setView(view === 'theater' ? 'catalog' : view)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md bg-[#163A70] text-white whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{t(lang, 'modeCards')}</span>
            </button>
            <button
              type="button"
              onClick={() => setView('theater')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md text-[#142642] hover:bg-[#F4F6F9] whitespace-nowrap"
            >
              <Radio className="w-3.5 h-3.5 text-[#9E1F32]" />
              <span>{t(lang, 'modeTheater')}</span>
            </button>
          </div>
        </div>

        {/* Filter Bar + Instant Search + Expandable Advanced Filters + Saved Searches */}
        <div className="saaed-card rounded-xl p-4 mb-5 space-y-3">
          {selectedAuctionFilter !== 'all' && (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#EEF3FA] border border-[#CBD5E1] text-xs">
              <span className="font-bold text-[#163A70]">
                {lang === 'ar' ? 'تصفية حسب المزاد:' : 'Filtered by Auction:'}{' '}
                {auctions.find((a) => a.id === selectedAuctionFilter)?.code || selectedAuctionFilter}
              </span>
              <button
                type="button"
                onClick={() => setSelectedAuctionFilter('all')}
                className="text-[#9E1F32] font-bold hover:underline"
              >
                {lang === 'ar' ? 'إزالة التصفية' : 'Clear Auction Filter'}
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className={`w-4 h-4 text-[#5C6F88] absolute top-1/2 -translate-y-1/2 ${
                  lang === 'ar' ? 'right-3.5' : 'left-3.5'
                }`}
              />
              <input
                type="search"
                value={search}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(lang, 'searchPlaceholder')}
                className={`w-full py-2.5 text-sm border border-[#DDE5EE] rounded-lg bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#163A70] ${
                  lang === 'ar' ? 'pr-10 pl-3' : 'pl-10 pr-3'
                }`}
              />
              {searchFocused && instantSuggestions.length > 0 && (
                <div className="absolute z-30 top-full mt-1 inset-x-0 bg-white border border-[#DDE5EE] rounded-xl shadow-xl divide-y divide-[#EDF2F7] overflow-hidden">
                  {instantSuggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={() => setSelectedLotId(item.id)}
                      className="w-full px-4 py-2.5 text-start hover:bg-[#F4F8FD] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-[#163A70] me-2">
                          {item.vehicle.lotNumber}
                        </span>
                        <span className="font-bold text-[#142642]">
                          {item.vehicle.year} {item.vehicle.make} {item.vehicle.model}
                        </span>
                      </div>
                      <span className="font-numeric font-extrabold text-[#9E1F32] shrink-0">
                        {formatAED(item.currentBidFils)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAdvancedFilters((s) => !s)}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold border rounded-lg transition-colors whitespace-nowrap ${
                showAdvancedFilters
                  ? 'bg-[#163A70] text-white border-[#163A70]'
                  : 'bg-white text-[#142642] border-[#DDE5EE] hover:bg-[#F4F6F9]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{lang === 'ar' ? 'فلاتر متقدمة' : 'Advanced Filters'}</span>
            </button>

            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border border-[#DDE5EE] rounded-lg text-[#5C6F88] hover:text-[#9E1F32] hover:border-[#9E1F32]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t(lang, 'resetFilters')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold text-[#142642] bg-[#F4F6F9] border border-[#DDE5EE] rounded-lg focus:outline-none focus:border-[#163A70]"
            >
              <option value="all">{t(lang, 'allCategories')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name[lang]}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | LotStatus)}
              className="px-3 py-2 text-xs font-semibold text-[#142642] bg-[#F4F6F9] border border-[#DDE5EE] rounded-lg focus:outline-none focus:border-[#163A70]"
            >
              <option value="all">{t(lang, 'allStatuses')}</option>
              {(Object.keys(LOT_STATUS_LABELS) as LotStatus[]).map((st) => (
                <option key={st} value={st}>
                  {LOT_STATUS_LABELS[st][lang]}
                </option>
              ))}
            </select>

            <select
              value={emirateFilter}
              onChange={(e) => setEmirateFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold text-[#142642] bg-[#F4F6F9] border border-[#DDE5EE] rounded-lg focus:outline-none focus:border-[#163A70]"
            >
              <option value="all">{t(lang, 'allEmirates')}</option>
              {emirates.map(([enVal, label]) => (
                <option key={enVal} value={enVal}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-2 text-xs font-semibold text-[#142642] bg-[#F4F6F9] border border-[#DDE5EE] rounded-lg focus:outline-none focus:border-[#163A70]"
            >
              <option value="ending">{t(lang, 'sortEndingSoon')}</option>
              <option value="newest">{t(lang, 'sortNewest')}</option>
              <option value="price_high">{t(lang, 'sortPriceHigh')}</option>
              <option value="price_low">{t(lang, 'sortPriceLow')}</option>
              <option value="bids">{t(lang, 'sortMostBids')}</option>
            </select>
          </div>

          {showAdvancedFilters && (
            <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <select
                  value={makeFilter}
                  onChange={(e) => setMakeFilter(e.target.value)}
                  className="px-2.5 py-2 text-xs font-semibold text-[#142642] bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg"
                >
                  <option value="all">{lang === 'ar' ? 'جميع الشركات' : 'All Makes'}</option>
                  {makes.map((mk) => (
                    <option key={mk} value={mk}>
                      {mk}
                    </option>
                  ))}
                </select>

                <select
                  value={fuelFilter}
                  onChange={(e) => setFuelFilter(e.target.value)}
                  className="px-2.5 py-2 text-xs font-semibold text-[#142642] bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg"
                >
                  <option value="all">{lang === 'ar' ? 'نوع الوقود' : 'All Fuel Types'}</option>
                  {fuels.map(([enVal, label]) => (
                    <option key={enVal} value={enVal}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  value={transmissionFilter}
                  onChange={(e) => setTransmissionFilter(e.target.value)}
                  className="px-2.5 py-2 text-xs font-semibold text-[#142642] bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg"
                >
                  <option value="all">{lang === 'ar' ? 'ناقل الحركة' : 'All Transmissions'}</option>
                  {transmissions.map(([enVal, label]) => (
                    <option key={enVal} value={enVal}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  className="px-2.5 py-2 text-xs font-semibold text-[#142642] bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg"
                >
                  <option value="all">{lang === 'ar' ? 'درجة الفحص' : 'All Grades'}</option>
                  {['A', 'B', 'C', 'D', 'Salvage'].map((g) => (
                    <option key={g} value={g}>
                      {lang === 'ar' ? `درجة ${g}` : `Grade ${g}`}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  value={minYear}
                  onChange={(e) => setMinYear(e.target.value)}
                  placeholder={lang === 'ar' ? 'من سنة' : 'Min Year'}
                  className="px-2.5 py-2 text-xs bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg font-numeric"
                  dir="ltr"
                />

                <input
                  type="number"
                  value={maxYear}
                  onChange={(e) => setMaxYear(e.target.value)}
                  placeholder={lang === 'ar' ? 'إلى سنة' : 'Max Year'}
                  className="px-2.5 py-2 text-xs bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg font-numeric"
                  dir="ltr"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-center">
                <input
                  type="number"
                  value={minPriceAed}
                  onChange={(e) => setMinPriceAed(e.target.value)}
                  placeholder={lang === 'ar' ? 'أقل سعر (AED)' : 'Min Price (AED)'}
                  className="px-2.5 py-2 text-xs bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg font-numeric"
                  dir="ltr"
                />
                <input
                  type="number"
                  value={maxPriceAed}
                  onChange={(e) => setMaxPriceAed(e.target.value)}
                  placeholder={lang === 'ar' ? 'أعلى سعر (AED)' : 'Max Price (AED)'}
                  className="px-2.5 py-2 text-xs bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg font-numeric"
                  dir="ltr"
                />
                <input
                  type="number"
                  value={maxOdometerKm}
                  onChange={(e) => setMaxOdometerKm(e.target.value)}
                  placeholder={lang === 'ar' ? 'الحد الأقصى للعداد (كم)' : 'Max Mileage (km)'}
                  className="px-2.5 py-2 text-xs bg-[#F8FAFC] border border-[#DDE5EE] rounded-lg font-numeric"
                  dir="ltr"
                />
                <div className="sm:col-span-3 flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={saveSearchName}
                    onChange={(e) => setSaveSearchName(e.target.value)}
                    placeholder={lang === 'ar' ? 'اسم البحث المحفوظ (مثال: دفع رباعي أبوظبي)' : 'Save search as...'}
                    className="flex-1 min-w-[160px] px-3 py-2 text-xs bg-white border border-[#DDE5EE] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={saveCurrentSearch}
                    className="px-3.5 py-2 text-xs font-bold text-white bg-[#163A70] hover:bg-[#0F2347] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'حفظ البحث' : 'Save Search'}</span>
                  </button>
                </div>
              </div>

              {savedSearchesList.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-bold text-[#5C6F88] inline-flex items-center gap-1">
                    <BookmarkCheck className="w-3.5 h-3.5 text-[#163A70]" />
                    {lang === 'ar' ? 'عمليات البحث المحفوظة:' : 'Saved Searches:'}
                  </span>
                  {savedSearchesList.map((ss) => (
                    <div
                      key={ss.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF3FA] border border-[#D4E0EE] text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => applySavedSearch(ss)}
                        className="font-bold text-[#163A70] hover:underline"
                      >
                        {ss.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedSearch(ss.id)}
                        className="text-[#5C6F88] hover:text-[#9E1F32]"
                        aria-label="Delete saved search"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Full Filtered Vehicle Grid (Error / Empty / Results) */}
        {catalogStatus === 'error' && lots.length === 0 ? (
          <div className="saaed-card rounded-2xl py-16 px-6 text-center border-[#E6B8BF]">
            <AlertCircle className="w-10 h-10 text-[#9E1F32] mx-auto mb-3" />
            <p className="text-sm font-bold text-[#142642]">
              {catalogError?.[lang] ||
                (lang === 'ar'
                  ? 'تعذر تحميل المركبات من الخادم.'
                  : 'Unable to load vehicles from server.')}
            </p>
            <button
              type="button"
              onClick={() => refreshBootstrap(null)}
              className="mt-4 saaed-btn-crimson px-5 py-2.5 text-xs font-bold text-white rounded-xl cursor-pointer"
            >
              {lang === 'ar' ? 'إعادة المحاولة' : 'Retry Connection'}
            </button>
          </div>
        ) : filteredLots.length === 0 ? (
          <div className="saaed-card rounded-2xl py-16 px-6 text-center">
            <Gauge className="w-10 h-10 text-[#8395AB] mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#334660]">{t(lang, 'noResults')}</p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 saaed-btn-crimson px-5 py-2.5 text-xs font-bold text-white rounded-xl cursor-pointer"
            >
              {t(lang, 'resetFilters')}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {displayedLots.map((lot) => (
                <ReferenceVehicleCard key={lot.id} lot={lot} />
              ))}
            </div>

            {/* Clean Show More / Pagination Control */}
            {(hasMoreLots || filteredLots.length > 8) && (
              <div className="mt-7 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-[#DCE5F0] rounded-2xl px-5 py-3.5 shadow-xs">
                <div className="text-xs font-semibold text-[#5C6F88]">
                  {lang === 'ar' ? (
                    <>
                      عرض{' '}
                      <span className="font-numeric font-extrabold text-[#142642]">
                        {displayedLots.length}
                      </span>{' '}
                      من أصل{' '}
                      <span className="font-numeric font-extrabold text-[#9E1F32]">
                        {filteredLots.length}
                      </span>{' '}
                      مركبة مسجلة
                    </>
                  ) : (
                    <>
                      Showing{' '}
                      <span className="font-numeric font-extrabold text-[#142642]">
                        {displayedLots.length}
                      </span>{' '}
                      of{' '}
                      <span className="font-numeric font-extrabold text-[#9E1F32]">
                        {filteredLots.length}
                      </span>{' '}
                      registered vehicles
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  {hasMoreLots ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setVisibleCount((prev) => prev + 8)}
                        className="saaed-btn-navy px-5 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 transition-all cursor-pointer"
                      >
                        <span>
                          {lang === 'ar'
                            ? `عرض المزيد (+${Math.min(8, filteredLots.length - visibleCount)})`
                            : `Show More (+${Math.min(8, filteredLots.length - visibleCount)})`}
                        </span>
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleCount(filteredLots.length)}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#163A70] bg-[#EEF3FA] hover:bg-[#DFE9F6] border border-[#D4E0EE] transition-colors cursor-pointer"
                      >
                        {lang === 'ar' ? 'عرض الكل' : 'Show All'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setVisibleCount(8)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-[#163A70] bg-[#F4F6F9] hover:bg-[#E7EEF6] border border-[#DCE5F0] transition-colors cursor-pointer"
                    >
                      {lang === 'ar' ? 'طي العرض' : 'Show Less'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Institutional Trust Strip on Homepage */}
      {view === 'home' && (
        <section className="max-w-[1440px] mx-auto px-4 lg:px-6 mt-8">
          <div className="saaed-card rounded-2xl p-5 lg:p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-[#EEF3FA] text-[#163A70] shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#142642]">
                  {lang === 'ar' ? 'توقيت خادم موحد ومنع القنص' : 'Server-Clock & Anti-Sniping'}
                </div>
                <p className="text-xs text-[#5C6F88] mt-1 leading-relaxed">
                  {lang === 'ar'
                    ? 'تُنفّذ جميع المزايدات عبر معاملات ذرية على الخادم بتوقيت موحد مع تمديد تلقائي عند العروض المتأخرة.'
                    : 'Every bid is validated atomically on the server with automatic anti-sniping extension.'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-[#FDF2F4] text-[#9E1F32] shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#142642]">
                  {lang === 'ar' ? 'فحص فني 220 نقطة وإفصاح كامل' : '220-Point Inspection & Transparency'}
                </div>
                <p className="text-xs text-[#5C6F88] mt-1 leading-relaxed">
                  {lang === 'ar'
                    ? 'لا تُنشر أي مركبة قبل مراجعة المفتش الفني واعتماد الإدارة مع حساب مسبق للرسوم والضريبة.'
                    : 'No vehicle publishes before technical approval, paired with upfront fee & VAT transparency.'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-[#EEF3FA] text-[#163A70] shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#142642]">
                  {lang === 'ar' ? 'حوكمة إماراتية وتدقيق غير قابل للتعديل' : 'UAE Governance & Audit Integrity'}
                </div>
                <p className="text-xs text-[#5C6F88] mt-1 leading-relaxed">
                  {lang === 'ar'
                    ? 'حماية خصوصية المزايدين عبر رموز مجهولة ومنع تضارب المصالح وسجل تدقيق شامل.'
                    : 'Anonymized public bidder codes, conflict-of-interest checks, and immutable audit trails.'}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
