import React, { useMemo, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gavel,
  Radio,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import {
  aedToFils,
  calculateFeeBreakdown,
  formatAED,
  formatCountdown,
  formatNumber,
  selectApplicableFeeRule,
} from '../shared/money';
import { t } from '../shared/i18n';
import { LotStatusIndicator } from './StatusIndicator';
import { SectionBanner } from './SectionBanner';
import { VehicleImage } from './VehicleImage';

/**
 * Mode 3: SAAED Auction Live Theater
 * Real-time digital auction hall with split screen on desktop and safe sticky bid bar on mobile.
 */
export const LiveTheaterView: React.FC = () => {
  const {
    lang,
    lots,
    auctions,
    myAutoBids,
    theaterLotId,
    setTheaterLotId,
    setSelectedLotId,
    nowMs,
    wsConnected,
    isStaticPreview,
    onlineCount,
    feeRules,
    currentUser,
    placeBid,
    configureAutoBid,
    cancelAutoBid,
    setAuthModalOpen,
    setDialog,
  } = useAuction();

  const activeLots = useMemo(() => {
    const liveList = lots.filter(
      (l) => l.status === 'live' || l.status === 'ending_soon' || (l.status === 'starting_soon' && l.allowPreBid)
    );
    return liveList.length > 0 ? liveList : lots;
  }, [lots]);

  const currentIndex = useMemo(() => {
    if (!theaterLotId) return 0;
    const idx = activeLots.findIndex((l) => l.id === theaterLotId);
    return idx >= 0 ? idx : 0;
  }, [activeLots, theaterLotId]);

  const lot = activeLots[currentIndex] || activeLots[0];
  const nextLot = activeLots[(currentIndex + 1) % activeLots.length];

  const [autoCeilingAed, setAutoCeilingAed] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!lot) {
    return (
      <div className="max-w-[1380px] mx-auto px-4 py-16 text-center text-sm text-[#5A6B82]">
        {t(lang, 'noResults')}
      </div>
    );
  }

  const v = lot.vehicle;
  const activeAuction = auctions.find((a) => a.id === lot.auctionId);
  const isPaused = activeAuction?.status === 'paused';
  const myAutoBid = myAutoBids.find((ab) => ab.lotId === lot.id && ab.active);
  const countdown = formatCountdown(lot.status === 'starting_soon' ? lot.startsAt : lot.endsAt, nowMs);
  const feeRule = selectApplicableFeeRule(feeRules, v.categorySlug, lot.auctionType);
  const nextFee = calculateFeeBreakdown(lot.nextMinimumBidFils, feeRule, false);
  const minIncFils = lot.nextMinimumBidFils - lot.currentBidFils;

  const confirmAndBid = (targetFils: number, isBuyNow = false) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    setDialog({
      kind: 'confirm',
      title: isBuyNow
        ? lang === 'ar'
          ? 'تأكيد الشراء الفوري'
          : 'Confirm Buy Now'
        : lang === 'ar'
          ? 'تأكيد المزايدة المباشرة'
          : 'Confirm Live Hall Bid',
      message:
        lang === 'ar'
          ? `تأكيد إرسال مزايدة بقيمة ${formatAED(targetFils)} على اللوت ${v.lotNumber} (${v.year} ${v.make} ${v.model}).`
          : `Confirm submitting ${formatAED(targetFils)} for Lot ${v.lotNumber} (${v.year} ${v.make} ${v.model}).`,
      onConfirm: async () => {
        setSubmitting(true);
        await placeBid(lot.id, targetFils, isBuyNow);
        setSubmitting(false);
      },
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-32 lg:pb-10 space-y-5">
      {/* Contextual Compact Corporate Banner */}
      <SectionBanner
        image="liveLane"
        eyebrowAr={`قاعة المزادات الرقمية المباشرة · ${lot.auctionCode}`}
        eyebrowEn={`SAHER Auction Live Theater · ${lot.auctionCode}`}
        titleAr={`${v.year} ${v.make} ${v.model}`}
        titleEn={`${v.year} ${v.make} ${v.model}`}
        subtitleAr={`رقم اللوت ${v.lotNumber} · ${v.yardLocation.ar} · توقيت خادم موحد`}
        subtitleEn={`Lot ${v.lotNumber} · ${v.yardLocation.en} · Authoritative Server Clock`}
        icon={<Radio className="w-4 h-4" />}
      />

      {/* Hall Status & Quick Lot Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-[#5C6F88]">
          {lang === 'ar'
            ? `اللوت الحالي ${currentIndex + 1} من ${activeLots.length}`
            : `Active Lot ${currentIndex + 1} of ${activeLots.length}`}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#334660]">
            {wsConnected ? (
              <Wifi className="w-4 h-4 text-[#15803D]" />
            ) : isStaticPreview ? (
              <Wifi className="w-4 h-4 text-[#168DC2]" />
            ) : (
              <WifiOff className="w-4 h-4 text-[#982C37]" />
            )}
            <span>
              {wsConnected
                ? t(lang, 'connectedLive')
                : isStaticPreview
                  ? lang === 'ar'
                    ? 'عرض الكتالوج الثابت'
                    : 'Static Catalog Showcase'
                  : t(lang, 'reconnecting')}
            </span>
            <span className="font-numeric text-[#5A6B82]">({onlineCount})</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedLotId(lot.id)}
            className="px-3 py-1.5 font-semibold text-[#20599E] bg-white border border-[#DCE4EC] rounded-lg hover:bg-[#F5F7FA]"
          >
            {lang === 'ar' ? 'التفاصيل والتقرير الكامل' : 'Full Gallery & Report'}
          </button>
        </div>
      </div>

      {/* Main Split Screen: Stage (7 cols) + Bidding Console (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Stage */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
            <div className="relative aspect-[16/10] bg-[#17243A]">
              <VehicleImage
                src={v.media[0]?.url || ''}
                alt={`${v.year} ${v.make} ${v.model}`}
                loading="eager"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#17243A]/90 via-[#17243A]/40 to-transparent" />
              <div className="absolute top-3 inset-x-4 flex items-center justify-between">
                <span className="px-2.5 py-1 rounded bg-[#17243A]/80 backdrop-blur-sm text-white text-xs font-numeric font-bold">
                  {v.lotNumber}
                </span>
                <div className="px-2.5 py-1 rounded bg-[#17243A]/80 backdrop-blur-sm">
                  <LotStatusIndicator status={lot.status} lang={lang} inverted />
                </div>
              </div>
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-end justify-between gap-2 text-white">
                <div>
                  <div className="text-xs text-slate-200">{v.yardLocation[lang]}</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {v.color[lang]} · {v.fuelType[lang]} · {v.transmission[lang]}
                  </div>
                </div>
                <div className="text-end font-numeric text-xs text-slate-200">
                  {formatNumber(v.odometerKm)} {t(lang, 'km')} · Grade {v.inspection.overallGrade}
                </div>
              </div>
            </div>

            {/* Key Technical Highlights Bar */}
            <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#EDF2F7] text-xs">
              <div>
                <div className="text-[#5A6B82]">{lang === 'ar' ? 'المحرك' : 'Engine'}</div>
                <div className="font-semibold text-[#17243A] mt-0.5 truncate">{v.inspection.engineStatus[lang]}</div>
              </div>
              <div>
                <div className="text-[#5A6B82]">{lang === 'ar' ? 'الهيكل' : 'Chassis'}</div>
                <div className="font-semibold text-[#17243A] mt-0.5 truncate">{v.inspection.chassisStatus[lang]}</div>
              </div>
              <div>
                <div className="text-[#5A6B82]">{lang === 'ar' ? 'المفاتيح' : 'Keys'}</div>
                <div className="font-semibold text-[#17243A] mt-0.5 font-numeric">{v.inspection.keysCount}</div>
              </div>
              <div>
                <div className="text-[#5A6B82]">{lang === 'ar' ? 'المورد' : 'Provider'}</div>
                <div className="font-semibold text-[#17243A] mt-0.5 truncate">{v.providerName[lang]}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Bidding Console */}
        <div className="lg:col-span-5 bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4">
          {isPaused && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
              {lang === 'ar'
                ? 'تنبيه تشغيلي: تم إيقاف هذا المزاد مؤقتاً من قِبل الإدارة — المزايدة معلّقة حتى الاستئناف.'
                : 'Operational Notice: This auction is temporarily paused by Operations — bidding is suspended.'}
            </div>
          )}

          {/* Authoritative Live Price + Countdown */}
          <div className="p-4 rounded-xl bg-[#17243A] text-white grid grid-cols-2 gap-4 items-center">
            <div>
              <div className="text-xs text-slate-300">{t(lang, 'currentBid')}</div>
              <div className="text-2xl sm:text-3xl font-bold font-numeric text-white mt-0.5">
                {formatAED(lot.currentBidFils)}
              </div>
              <div className="text-[11px] text-[#7DD3FC] mt-1">
                {lot.highestBidderCode
                  ? `${lang === 'ar' ? 'أعلى مزايد' : 'Leader'}: ${lot.highestBidderCode}`
                  : lang === 'ar'
                    ? 'بانتظار العرض الافتتاحي'
                    : 'Awaiting Opening Bid'}
              </div>
            </div>

            <div className={lang === 'ar' ? 'text-left' : 'text-right'}>
              <div className="text-xs text-slate-300 flex items-center justify-end gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{t(lang, 'timeRemaining')}</span>
              </div>
              <div
                className={`text-2xl font-bold font-numeric mt-0.5 ${
                  countdown.isUrgent ? 'text-[#FCA5A5]' : 'text-white'
                }`}
              >
                {isPaused ? (lang === 'ar' ? 'متوقف مؤقتاً' : 'PAUSED') : countdown.text}
              </div>
              <div className="text-[11px] text-slate-300 mt-1">
                {lot.reserveMet ? t(lang, 'reserveMet') : t(lang, 'reservePending')}
              </div>
            </div>
          </div>

          {/* One-Tap Structured Increment Buttons */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={submitting || isPaused}
              onClick={() => confirmAndBid(lot.nextMinimumBidFils)}
              className="w-full py-3.5 px-4 text-sm font-bold text-white bg-[#20599E] hover:bg-[#194882] disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <Gavel className="w-4 h-4" />
              <span>
                {lang === 'ar' ? 'زايد الآن' : 'Place Bid'} · {formatAED(lot.nextMinimumBidFils)}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting || isPaused}
                onClick={() => confirmAndBid(lot.nextMinimumBidFils + Math.max(minIncFils, aedToFils(1000)))}
                className="py-2 px-3 text-xs font-semibold text-[#20599E] bg-[#F5F7FA] hover:bg-[#DCE4EC]/70 disabled:opacity-50 border border-[#DCE4EC] rounded-lg font-numeric"
              >
                +{formatAED(Math.max(minIncFils, aedToFils(1000)))} →{' '}
                {formatAED(lot.nextMinimumBidFils + Math.max(minIncFils, aedToFils(1000)))}
              </button>
              <button
                type="button"
                disabled={submitting || isPaused}
                onClick={() => confirmAndBid(lot.nextMinimumBidFils + Math.max(minIncFils * 2, aedToFils(2500)))}
                className="py-2 px-3 text-xs font-semibold text-[#20599E] bg-[#F5F7FA] hover:bg-[#DCE4EC]/70 disabled:opacity-50 border border-[#DCE4EC] rounded-lg font-numeric"
              >
                +{formatAED(Math.max(minIncFils * 2, aedToFils(2500)))} →{' '}
                {formatAED(lot.nextMinimumBidFils + Math.max(minIncFils * 2, aedToFils(2500)))}
              </button>
            </div>

            {lot.buyNowEnabled && lot.buyNowPriceFils && (
              <button
                type="button"
                disabled={submitting || isPaused}
                onClick={() => confirmAndBid(lot.buyNowPriceFils!, true)}
                className="w-full py-2.5 text-xs font-bold text-[#982C37] bg-[#982C37]/8 hover:bg-[#982C37] hover:text-white disabled:opacity-50 border border-[#982C37]/30 rounded-lg transition-colors"
              >
                {t(lang, 'buyNow')}: {formatAED(lot.buyNowPriceFils)}
              </button>
            )}
          </div>

          {/* Transparent Bid Confidence Summary */}
          <div className="px-3.5 py-2.5 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs flex items-center justify-between">
            <span className="text-[#5A6B82] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#20599E]" />
              <span>{lang === 'ar' ? 'الإجمالي التقديري بالرسوم والضريبة:' : 'Est. Total incl. Fees & VAT:'}</span>
            </span>
            <span className="font-numeric font-bold text-[#17243A]">{formatAED(nextFee.buyerTotalFils, true)}</span>
          </div>

          {/* Compact Auto-Bid */}
          <div className="space-y-2">
            {myAutoBid && (
              <div className="px-3 py-2 rounded-lg bg-[#42458A]/8 border border-[#42458A]/25 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#42458A] font-semibold font-numeric">
                  {lang === 'ar' ? 'سقفك التلقائي النشط:' : 'Active Auto-Bid:'} {formatAED(myAutoBid.maxAmountFils)}
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    await cancelAutoBid(lot.id);
                    setSubmitting(false);
                  }}
                  className="text-[11px] font-bold text-[#982C37] hover:underline"
                >
                  {t(lang, 'cancelAutoBid')}
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="number"
                min={lot.nextMinimumBidFils / 100}
                step={1000}
                disabled={isPaused}
                value={autoCeilingAed}
                onChange={(e) => setAutoCeilingAed(e.target.value)}
                placeholder={lang === 'ar' ? 'سقف المزايدة التلقائية (AED)' : 'Auto-Bid Ceiling (AED)'}
                className="flex-1 px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg font-numeric disabled:opacity-50"
                dir="ltr"
              />
              <button
                type="button"
                disabled={submitting || isPaused}
                onClick={async () => {
                  const fils = aedToFils(Number(autoCeilingAed));
                  if (!fils) return;
                  setSubmitting(true);
                  await configureAutoBid(lot.id, fils);
                  setAutoCeilingAed('');
                  setSubmitting(false);
                }}
                className="px-3 py-2 text-xs font-semibold text-white bg-[#42458A] hover:bg-[#343771] disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تلقائي' : 'Auto Bid'}</span>
              </button>
            </div>
          </div>

          {/* Live Anonymized Bid Stream */}
          <div>
            <div className="text-xs font-bold text-[#17243A] mb-2 flex items-center justify-between">
              <span>{t(lang, 'bidHistory')}</span>
              <span className="font-numeric text-[#5A6B82]">{lot.bidCount} {t(lang, 'bidsCount')}</span>
            </div>
            <div className="max-h-48 overflow-y-auto border border-[#DCE4EC] rounded-lg divide-y divide-[#EDF2F7] text-xs">
              {lot.recentBids.length === 0 ? (
                <div className="p-4 text-center text-[#5A6B82]">{t(lang, 'noBidsYet')}</div>
              ) : (
                lot.recentBids.map((b, i) => (
                  <div
                    key={b.id}
                    className={`px-3 py-2 flex items-center justify-between ${
                      i === 0 ? 'bg-[#20599E]/5' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-numeric font-bold text-[#17243A]">{b.bidderCode}</span>
                      {b.isAutoBid && <span className="text-[10px] font-bold text-[#42458A]">AUTO</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-numeric font-bold text-[#20599E]">{formatAED(b.amountFils)}</span>
                      <span className="text-[10px] text-[#8395AB] font-numeric">
                        {new Date(b.serverTimestamp).toLocaleTimeString('en-GB')}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Queue Strip: Current Lot + Next Up Lot + Quick Navigation */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 overflow-x-auto w-full md:w-auto">
          {activeLots.map((item) => {
            const active = item.id === lot.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheaterLotId(item.id)}
                className={`shrink-0 px-3 py-2 rounded-lg border text-start transition-colors ${
                  active
                    ? 'bg-[#20599E] text-white border-[#20599E]'
                    : 'bg-[#F5F7FA] text-[#17243A] border-[#DCE4EC] hover:border-[#20599E]'
                }`}
              >
                <div className="text-[10px] font-numeric opacity-80">{item.vehicle.lotNumber}</div>
                <div className="text-xs font-bold whitespace-nowrap">
                  {item.vehicle.make} {item.vehicle.model.split(' ')[0]}
                </div>
                <div className="text-[11px] font-numeric mt-0.5">{formatAED(item.currentBidFils)}</div>
              </button>
            );
          })}
        </div>

        {nextLot && nextLot.id !== lot.id && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setTheaterLotId(activeLots[(currentIndex - 1 + activeLots.length) % activeLots.length].id)
              }
              className="p-2 border border-[#DCE4EC] rounded-lg hover:bg-[#F5F7FA]"
              aria-label="Previous lot"
            >
              {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setTheaterLotId(nextLot.id)}
              className="px-3.5 py-2 text-xs font-semibold text-[#17243A] bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg hover:border-[#20599E] whitespace-nowrap"
            >
              {lang === 'ar' ? 'التالي:' : 'Next Up:'} {nextLot.vehicle.lotNumber}
            </button>
          </div>
        )}
      </div>

      {/* Mobile Sticky Safe Bid Bar (Sits cleanly above mobile nav with confirmation dialog) */}
      <div className="lg:hidden fixed bottom-14 inset-x-0 z-30 bg-white border-t border-[#DCE4EC] px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg">
        <div>
          <div className="text-[10px] text-[#5A6B82]">{t(lang, 'currentBid')}</div>
          <div className="text-sm font-bold text-[#20599E] font-numeric">{formatAED(lot.currentBidFils)}</div>
        </div>
        <button
          type="button"
          disabled={submitting || isPaused}
          onClick={() => confirmAndBid(lot.nextMinimumBidFils)}
          className="px-4 py-2.5 text-xs font-bold text-white bg-[#20599E] disabled:opacity-50 rounded-lg whitespace-nowrap"
        >
          {isPaused
            ? lang === 'ar'
              ? 'متوقف مؤقتاً'
              : 'Paused'
            : `${t(lang, 'bidNow')} · ${formatAED(lot.nextMinimumBidFils)}`}
        </button>
      </div>
    </div>
  );
};
