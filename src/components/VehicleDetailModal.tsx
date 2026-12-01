import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Gavel,
  Lock,
  MapPin,
  Maximize2,
  PlayCircle,
  Printer,
  ShieldCheck,
  X,
  XCircle,
  ZoomIn,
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
import { resolvePublicAssetUrl } from '../shared/brand';
import { LotStatusIndicator } from './StatusIndicator';
import { VehicleImage } from './VehicleImage';

export const VehicleDetailModal: React.FC = () => {
  const {
    lang,
    selectedLotId,
    setSelectedLotId,
    lots,
    nowMs,
    feeRules,
    currentUser,
    myAutoBids,
    placeBid,
    configureAutoBid,
    cancelAutoBid,
    acceptTerms,
    setAuthModalOpen,
    setDialog,
    setTheaterLotId,
    setView,
  } = useAuction();

  const lot = useMemo(() => lots.find((l) => l.id === selectedLotId) || null, [lots, selectedLotId]);
  const activeAutoBid = useMemo(
    () => (lot ? myAutoBids.find((ab) => ab.lotId === lot.id && ab.active) || null : null),
    [myAutoBids, lot]
  );

  const [imgIdx, setImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [customBidAed, setCustomBidAed] = useState('');
  const [autoMaxAed, setAutoMaxAed] = useState('');
  const [includeLogistics, setIncludeLogistics] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);

  if (!lot) return null;

  const v = lot.vehicle;
  const media = v.media || [];
  const activeImg = media[imgIdx] || media[0];
  const countdown = formatCountdown(lot.status === 'starting_soon' ? lot.startsAt : lot.endsAt, nowMs);
  const canBidNow =
    lot.status === 'live' ||
    lot.status === 'ending_soon' ||
    (lot.status === 'starting_soon' && lot.allowPreBid);

  const bidAmountFils = customBidAed
    ? aedToFils(Number(customBidAed))
    : lot.nextMinimumBidFils;

  const feeRule = selectApplicableFeeRule(feeRules, v.categorySlug, lot.auctionType);
  const feeBreakdown = calculateFeeBreakdown(
    Number.isFinite(bidAmountFils) && bidAmountFils > 0 ? bidAmountFils : lot.nextMinimumBidFils,
    feeRule,
    includeLogistics
  );

  const needsTerms = Boolean(currentUser && !currentUser.termsAcceptedAt);

  const submitManualBid = async (targetFils: number, isBuyNow = false) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    if (needsTerms) {
      if (!termsChecked) {
        setDialog({
          kind: 'warning',
          title: lang === 'ar' ? 'الموافقة على الشروط مطلوبة' : 'Terms Acceptance Required',
          message: t(lang, 'termsRequired'),
        });
        return;
      }
      await acceptTerms();
    }

    setDialog({
      kind: 'confirm',
      title: isBuyNow
        ? lang === 'ar'
          ? 'تأكيد الشراء الفوري'
          : 'Confirm Buy Now'
        : lang === 'ar'
          ? 'تأكيد تسجيل المزايدة'
          : 'Confirm Binding Bid',
      message:
        lang === 'ar'
          ? `أنت على وشك تقديم عرض ملزم بقيمة ${formatAED(targetFils)} على المركبة ${v.year} ${v.make} ${v.model} (${v.lotNumber}). التكلفة الإجمالية التقديرية شاملة الرسوم والضريبة: ${formatAED(calculateFeeBreakdown(targetFils, feeRule, includeLogistics).buyerTotalFils)}.`
          : `You are placing a binding bid of ${formatAED(targetFils)} on ${v.year} ${v.make} ${v.model} (${v.lotNumber}). Estimated total incl. fees & VAT: ${formatAED(calculateFeeBreakdown(targetFils, feeRule, includeLogistics).buyerTotalFils)}.`,
      onConfirm: async () => {
        setSubmitting(true);
        await placeBid(lot.id, targetFils, isBuyNow);
        setCustomBidAed('');
        setSubmitting(false);
      },
    });
  };

  const submitAutoBid = async () => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    const maxFils = aedToFils(Number(autoMaxAed));
    if (!maxFils || maxFils < lot.nextMinimumBidFils) {
      setDialog({
        kind: 'warning',
        title: lang === 'ar' ? 'قيمة غير كافية' : 'Invalid Ceiling',
        message:
          lang === 'ar'
            ? `يجب أن يكون الحد الأقصى للمزايدة التلقائية ${formatAED(lot.nextMinimumBidFils)} أو أعلى.`
            : `Auto-Bid ceiling must be at least ${formatAED(lot.nextMinimumBidFils)}.`,
      });
      return;
    }
    if (needsTerms && termsChecked) await acceptTerms();
    setSubmitting(true);
    await configureAutoBid(lot.id, maxFils);
    setAutoMaxAed('');
    setSubmitting(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#17243A]/70 backdrop-blur-xs overflow-y-auto p-2 sm:p-6 no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-w-[1280px] mx-auto bg-[#F5F7FA] border border-[#DCE4EC] rounded-2xl overflow-hidden shadow-2xl my-2">
        {/* Top Modal Header */}
        <div className="bg-white px-5 py-4 border-b border-[#DCE4EC] flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2.5 text-xs text-[#5A6B82]">
              <LotStatusIndicator status={lot.status} lang={lang} />
              <span>·</span>
              <span className="font-numeric font-semibold text-[#17243A]">{v.lotNumber}</span>
              <span>·</span>
              <span className="font-numeric">
                VIN: {currentUser ? v.vin : `${v.vin.slice(0, 5)}******${v.vin.slice(-4)}`}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#17243A] mt-0.5 truncate">
              {v.year} {v.make} {v.model}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canBidNow && (
              <button
                type="button"
                onClick={() => {
                  setSelectedLotId(null);
                  setTheaterLotId(lot.id);
                  setView('theater');
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#982C37] hover:bg-[#7D222B] rounded-lg whitespace-nowrap"
              >
                {t(lang, 'enterTheater')}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 text-xs font-semibold text-[#20599E] border border-[#DCE4EC] rounded-lg hover:bg-[#F5F7FA] inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t(lang, 'downloadInspection')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedLotId(null)}
              className="p-2 text-[#5A6B82] hover:text-[#17243A] border border-[#DCE4EC] rounded-lg"
              aria-label={t(lang, 'close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Split Layout */}
        <div className="p-5 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Columns: Interactive Gallery + Vehicle Insight 360 + Lifecycle Timeline */}
          <div className="lg:col-span-7 space-y-6">
            {/* Mode 2: Interactive Vehicle Gallery */}
            <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
              <div className="relative aspect-[16/10] bg-[#17243A]">
                <VehicleImage
                  src={activeImg?.url || ''}
                  alt={activeImg?.label[lang] || v.model}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#17243A]/85 to-transparent pointer-events-none" />
                <div className="absolute inset-x-4 bottom-3 flex items-center justify-between text-white text-xs">
                  <span className="font-semibold">{activeImg?.label[lang]}</span>
                  <div className="flex items-center gap-2">
                    {v.inspection.has360Media && (
                      <span className="px-2 py-0.5 bg-white/20 rounded text-[11px] font-semibold">
                        360° Ready
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setZoomed(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded text-xs font-medium"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'تكبير ملء الشاشة' : 'Full Screen'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-3.5 flex items-center gap-2 overflow-x-auto border-t border-[#EDF2F7]">
                {media.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setImgIdx(idx)}
                    className={`shrink-0 w-24 rounded-lg overflow-hidden border text-start transition-all ${
                      idx === imgIdx ? 'border-[#20599E] ring-2 ring-[#20599E]/25' : 'border-[#DCE4EC] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="h-14">
                      <VehicleImage src={m.url} alt={m.label[lang]} className="w-full h-full object-cover" />
                    </div>
                    <div className="px-1.5 py-1 text-[10px] font-medium text-[#334660] truncate bg-[#F5F7FA]">
                      {m.label[lang]}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Technical Specifications Grid */}
            <div className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#17243A]">
                  {lang === 'ar' ? 'المواصفات الفنية الكاملة' : 'Full Vehicle Specifications'}
                </h3>
                {v.videoUrl && (
                  <a
                    href={v.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF3FA] text-[#163A70] text-xs font-bold hover:bg-[#DFE9F6]"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'فيديو المعاينة' : 'Inspection Video'}</span>
                  </a>
                )}
              </div>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-y-4 gap-x-6 text-sm">
                {[
                  [lang === 'ar' ? 'الشركة المصنعة' : 'Make', v.make],
                  [lang === 'ar' ? 'الطراز' : 'Model', v.model],
                  [lang === 'ar' ? 'سنة الصنع' : 'Year', String(v.year)],
                  [lang === 'ar' ? 'العداد' : 'Odometer', `${formatNumber(v.odometerKm)} ${t(lang, 'km')}`],
                  [lang === 'ar' ? 'اللون الخارجي' : 'Exterior Color', v.color[lang]],
                  ...(v.interiorColor ? [[lang === 'ar' ? 'اللون الداخلي' : 'Interior Color', v.interiorColor[lang]]] : []),
                  [lang === 'ar' ? 'الوقود' : 'Fuel', v.fuelType[lang]],
                  [lang === 'ar' ? 'ناقل الحركة' : 'Transmission', v.transmission[lang]],
                  ...(v.engineCapacity ? [[lang === 'ar' ? 'سعة المحرك' : 'Engine', v.engineCapacity]] : []),
                  ...(v.cylinders ? [[lang === 'ar' ? 'عدد الأسطوانات' : 'Cylinders', String(v.cylinders)]] : []),
                  ...(v.bodyType ? [[lang === 'ar' ? 'نوع الهيكل' : 'Body Type', v.bodyType[lang]]] : []),
                  ...(v.originCountry ? [[lang === 'ar' ? 'بلد المنشأ' : 'Origin', v.originCountry[lang]]] : []),
                  ...(v.doorsCount ? [[lang === 'ar' ? 'الأبواب / المقاعد' : 'Doors / Seats', `${v.doorsCount} / ${v.seatsCount || 5}`]] : []),
                  [lang === 'ar' ? 'المواصفات' : 'Regional Specs', v.gccSpecs === false ? (lang === 'ar' ? 'وارد' : 'Imported') : (lang === 'ar' ? 'خليجية GCC' : 'GCC Specs')],
                  [lang === 'ar' ? 'الإمارة' : 'Emirate', v.emirate[lang]],
                  [lang === 'ar' ? 'المفاتيح' : 'Keys', `${v.inspection.keysCount}`],
                ].map(([label, val]) => (
                  <div key={label}>
                    <dt className="text-xs text-[#5A6B82]">{label}</dt>
                    <dd className="font-semibold text-[#17243A] mt-0.5 tabular-nums">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Inspection Location & Yard Access Card */}
            <div className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#17243A] inline-flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#9E1F32]" />
                  <span>{lang === 'ar' ? 'موقع المعاينة وساعات الدخول' : 'Inspection Location & Yard Access'}</span>
                </h3>
                {v.mapsUrl && (
                  <a
                    href={v.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-bold text-[#163A70] hover:bg-[#F4F6F9]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'الموقع على الخريطة' : 'Open Map'}</span>
                  </a>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#EDF2F7]">
                  <div className="text-[#5A6B82]">{lang === 'ar' ? 'موقع الساحة' : 'Yard Address'}</div>
                  <div className="font-semibold text-[#17243A] mt-1">{v.yardLocation[lang]}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#EDF2F7]">
                  <div className="text-[#5A6B82]">{lang === 'ar' ? 'ساعات المعاينة' : 'Inspection Hours'}</div>
                  <div className="font-semibold text-[#17243A] mt-1">
                    {v.inspectionHours?.[lang] || (lang === 'ar' ? 'الاثنين - السبت: 9:00 ص - 5:00 م' : 'Mon - Sat: 9:00 AM - 5:00 PM')}
                  </div>
                </div>
              </div>
              {v.accessInstructions && (
                <p className="text-xs text-[#334660] bg-[#EEF3FA]/70 border border-[#DCE6F3] rounded-lg px-3 py-2">
                  {v.accessInstructions[lang]}
                </p>
              )}
            </div>

            {/* Vehicle Insight 360 (Verified Inspection Breakdown) */}
            <div className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDF2F7]">
                <div>
                  <h3 className="text-base font-bold text-[#17243A]">{t(lang, 'vehicleInsight360')}</h3>
                  <div className="text-xs text-[#5A6B82] mt-0.5">
                    {v.inspection.reportCode} · {v.inspection.inspectorName}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-[11px] text-[#5A6B82]">{t(lang, 'condition')}</div>
                  <div className="text-lg font-bold text-[#20599E] font-numeric">
                    {lang === 'ar' ? `الدرجة ${v.inspection.overallGrade}` : `Grade ${v.inspection.overallGrade}`}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#EDF2F7]">
                  <div className="text-[#5A6B82]">{lang === 'ar' ? 'المحرك والتشغيل' : 'Engine & Drivability'}</div>
                  <div className="font-semibold text-[#17243A] mt-1">{v.inspection.engineStatus[lang]}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#EDF2F7]">
                  <div className="text-[#5A6B82]">{lang === 'ar' ? 'ناقل الحركة' : 'Transmission'}</div>
                  <div className="font-semibold text-[#17243A] mt-1">{v.inspection.transmissionStatus[lang]}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#EDF2F7]">
                  <div className="text-[#5A6B82]">{lang === 'ar' ? 'الشاصي والهيكل' : 'Chassis & Frame'}</div>
                  <div className="font-semibold text-[#17243A] mt-1">{v.inspection.chassisStatus[lang]}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#EDF2F7]">
                  <div className="text-[#5A6B82]">{lang === 'ar' ? 'الطلاء والإطارات' : 'Paint & Tires'}</div>
                  <div className="font-semibold text-[#17243A] mt-1">
                    {v.inspection.bodyCondition[lang]} · {v.inspection.tiresCondition[lang]}
                  </div>
                </div>
              </div>

              {v.inspection.damages.length > 0 ? (
                <div className="pt-2">
                  <div className="text-xs font-bold text-[#982C37] flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'الأضرار والملاحظات المفصح عنها' : 'Disclosed Damages & Observations'}</span>
                  </div>
                  <div className="space-y-2">
                    {v.inspection.damages.map((d, i) => (
                      <div key={i} className="p-3 rounded-lg bg-[#982C37]/5 border border-[#982C37]/20 text-xs">
                        <span className="font-bold text-[#17243A]">{d.area[lang]}: </span>
                        <span className="text-[#334660]">{d.notes[lang]}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[#15803D] font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'لم تُسجل أضرار هيكلية في الفحص الفني المعتمد.' : 'No structural damages recorded in certified inspection.'}</span>
                </div>
              )}

              {/* Verified Documents */}
              <div className="pt-3 border-t border-[#EDF2F7] space-y-2">
                <div className="text-xs font-bold text-[#17243A]">
                  {lang === 'ar' ? 'الوثائق وتقارير الفحص المصرح بها' : 'Authorized Inspection Documents'}
                </div>
                {v.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#20599E] shrink-0" />
                      <span className="font-medium text-[#17243A] truncate">{doc.title[lang]}</span>
                      {doc.restricted && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#163A70]/10 text-[#163A70] text-[10px] font-bold">
                          <Lock className="w-3 h-3" />
                          {lang === 'ar' ? 'للمسجلين' : 'Authorized'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="text-[#20599E] font-semibold hover:underline shrink-0"
                    >
                      {lang === 'ar' ? 'معاينة / طباعة' : 'Print / PDF'}
                    </button>
                  </div>
                ))}
                {!currentUser && (
                  <div className="text-[11px] text-[#5A6B82] flex items-center gap-1.5 pt-1">
                    <Lock className="w-3.5 h-3.5 text-[#9E1F32]" />
                    <span>
                      {lang === 'ar'
                        ? 'بعض مستندات الملكية وبيانات رقم الهيكل الكامل محمية للمستخدمين المسجلين فقط.'
                        : 'Full VIN & ownership transfer dossiers are restricted to signed-in authorized accounts.'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Vehicle Lifecycle Timeline */}
            <div className="bg-white border border-[#DCE4EC] rounded-xl p-5">
              <h3 className="text-base font-bold text-[#17243A] mb-4">{t(lang, 'lifecycleTimeline')}</h3>
              <ol className="space-y-4">
                {v.lifecycle.map((ev, i) => (
                  <li key={ev.id} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-[#20599E]/10 text-[#20599E] text-xs font-bold flex items-center justify-center shrink-0 font-numeric mt-0.5">
                      {i + 1}
                    </div>
                    <div className="min-w-0 flex-1 border-b border-[#EDF2F7] pb-3 last:border-b-0">
                      <div className="text-sm font-semibold text-[#17243A]">{ev.label[lang]}</div>
                      <div className="text-xs text-[#5A6B82] mt-0.5">
                        {ev.actorName} · <span className="font-numeric">{new Date(ev.timestamp).toLocaleString('en-GB')}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Right 5 Columns: Sticky Contiguous Bidding Module + Bid Confidence Panel + Anonymized Bid Ledger */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4 sticky top-20">
              {/* Live Price & Countdown Header */}
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#EDF2F7]">
                <div>
                  <div className="text-xs text-[#5A6B82]">{t(lang, 'currentBid')}</div>
                  <div className="text-2xl font-bold text-[#20599E] font-numeric mt-0.5">
                    {formatAED(lot.currentBidFils)}
                  </div>
                  <div className="text-xs text-[#5A6B82] mt-1">
                    {lot.reserveMet ? t(lang, 'reserveMet') : t(lang, 'reservePending')}
                  </div>
                </div>
                <div className={lang === 'ar' ? 'text-left' : 'text-right'}>
                  <div className="text-xs text-[#5A6B82]">{t(lang, 'timeRemaining')}</div>
                  <div
                    className={`text-xl font-bold font-numeric mt-0.5 ${
                      countdown.isUrgent ? 'text-[#982C37]' : 'text-[#17243A]'
                    }`}
                  >
                    {countdown.text}
                  </div>
                  <div className="text-xs text-[#5A6B82] mt-1">
                    <span className="font-numeric font-semibold text-[#17243A]">{lot.bidCount}</span>{' '}
                    {t(lang, 'bidsCount')}
                  </div>
                </div>
              </div>

              {/* Manual Bidding Controls */}
              {canBidNow ? (
                <div className="space-y-4">
                  {needsTerms && (
                    <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={termsChecked}
                        onChange={(e) => setTermsChecked(e.target.checked)}
                        className="mt-0.5 rounded border-[#B45309]"
                      />
                      <span>{t(lang, 'acceptTerms')}</span>
                    </label>
                  )}

                  {/* Quick Next Minimum Bid Button */}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitManualBid(lot.nextMinimumBidFils)}
                    className="w-full py-3 px-4 text-sm font-bold text-white bg-[#20599E] hover:bg-[#194882] disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Gavel className="w-4 h-4" />
                    <span>
                      {t(lang, 'placeManualBid')} ({formatAED(lot.nextMinimumBidFils)})
                    </span>
                  </button>

                  {/* Custom Bid Input */}
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={lot.nextMinimumBidFils / 100}
                      step={500}
                      value={customBidAed}
                      onChange={(e) => setCustomBidAed(e.target.value)}
                      placeholder={`${lot.nextMinimumBidFils / 100} AED`}
                      className="flex-1 px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg font-numeric focus:outline-none focus:border-[#20599E]"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      disabled={submitting || !customBidAed}
                      onClick={() => submitManualBid(aedToFils(Number(customBidAed)))}
                      className="px-4 py-2 text-xs font-semibold text-[#20599E] bg-[#F5F7FA] hover:bg-[#DCE4EC]/70 border border-[#20599E]/30 rounded-lg disabled:opacity-50 whitespace-nowrap"
                    >
                      {lang === 'ar' ? 'عرض مخصص' : 'Custom Bid'}
                    </button>
                  </div>

                  {/* Optional Buy Now */}
                  {lot.buyNowEnabled && lot.buyNowPriceFils && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => submitManualBid(lot.buyNowPriceFils!, true)}
                      className="w-full py-2.5 px-4 text-xs font-bold text-[#982C37] bg-[#982C37]/8 hover:bg-[#982C37] hover:text-white border border-[#982C37]/30 rounded-lg transition-colors"
                    >
                      {t(lang, 'buyNow')}: {formatAED(lot.buyNowPriceFils)}
                    </button>
                  )}

                  {/* Auto-Bid Proxy Engine */}
                  <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#17243A]">
                        <Bot className="w-4 h-4 text-[#168DC2]" />
                        <span>{t(lang, 'autoBidTitle')}</span>
                      </div>
                      {activeAutoBid && (
                        <span className="px-2 py-0.5 rounded bg-[#15803D]/10 text-[#15803D] text-[10px] font-bold font-numeric">
                          {lang === 'ar' ? 'نشط:' : 'Active:'} {formatAED(activeAutoBid.maxAmountFils)}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#5A6B82] leading-relaxed">{t(lang, 'autoBidDesc')}</p>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={lot.nextMinimumBidFils / 100}
                        step={1000}
                        value={autoMaxAed}
                        onChange={(e) => setAutoMaxAed(e.target.value)}
                        placeholder={
                          activeAutoBid
                            ? `${activeAutoBid.maxAmountFils / 100} AED`
                            : lang === 'ar'
                              ? 'السقف الأعلى بالدرهم'
                              : 'Max Ceiling (AED)'
                        }
                        className="flex-1 px-3 py-2 text-xs bg-white border border-[#DCE4EC] rounded-lg font-numeric"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={submitAutoBid}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#42458A] hover:bg-[#343771] rounded-lg whitespace-nowrap"
                      >
                        {activeAutoBid
                          ? lang === 'ar'
                            ? 'تحديث'
                            : 'Update'
                          : t(lang, 'setAutoBid')}
                      </button>
                      {activeAutoBid && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={async () => {
                            setSubmitting(true);
                            await cancelAutoBid(lot.id);
                            setSubmitting(false);
                          }}
                          className="px-2.5 py-2 text-xs font-semibold text-[#982C37] bg-white border border-[#982C37]/30 hover:bg-[#982C37] hover:text-white rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{t(lang, 'cancelAutoBid')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs text-[#334660] text-center">
                  {lang === 'ar'
                    ? 'المزايدة غير متاحة حالياً لهذا اللوت وفق حالته الحالية.'
                    : 'Bidding is currently closed for this lot.'}
                </div>
              )}

              {/* Bid Confidence Panel — Transparent Upfront Cost Calculator */}
              <div className="p-4 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#17243A] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#20599E]" />
                    <span>{t(lang, 'bidConfidenceTitle')}</span>
                  </span>
                  <span className="text-[11px] text-[#5A6B82]">{feeBreakdown.ruleName[lang]}</span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#5A6B82]">{t(lang, 'nextMinBid')}</span>
                    <span className="font-numeric font-semibold text-[#17243A]">
                      {formatAED(feeBreakdown.hammerPriceFils)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5A6B82]">{lang === 'ar' ? 'رسوم منصة المزادات' : 'Platform Fee'}</span>
                    <span className="font-numeric">{formatAED(feeBreakdown.platformFeeFils)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5A6B82]">{lang === 'ar' ? 'الرسوم الإدارية بعد البيع' : 'Post-Sale Admin Fee'}</span>
                    <span className="font-numeric">{formatAED(feeBreakdown.adminFeeFils)}</span>
                  </div>
                  {includeLogistics && (
                    <>
                      <div className="flex justify-between text-[#42458A]">
                        <span>{lang === 'ar' ? 'رسوم الفوركلفت (تقديري)' : 'Forklift Handling (Est.)'}</span>
                        <span className="font-numeric">{formatAED(feeBreakdown.forkliftFeeFils)}</span>
                      </div>
                      <div className="flex justify-between text-[#42458A]">
                        <span>{lang === 'ar' ? 'رسوم نقل المركبة (تقديري)' : 'Transport Recovery (Est.)'}</span>
                        <span className="font-numeric">{formatAED(feeBreakdown.transportFeeFils)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#5A6B82]">{lang === 'ar' ? 'ضريبة القيمة المضافة على الرسوم (5%)' : 'UAE VAT on Fees (5%)'}</span>
                    <span className="font-numeric">{formatAED(feeBreakdown.vatFils, true)}</span>
                  </div>
                  <div className="pt-2 border-t border-[#DCE4EC] flex justify-between text-sm font-bold text-[#20599E]">
                    <span>{t(lang, 'estimatedLandedTotal')}</span>
                    <span className="font-numeric">{formatAED(feeBreakdown.buyerTotalFils, true)}</span>
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-1 text-[11px] text-[#334660] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeLogistics}
                    onChange={(e) => setIncludeLogistics(e.target.checked)}
                  />
                  <span>{t(lang, 'includeLogistics')}</span>
                </label>
                <p className="text-[11px] text-[#5A6B82] leading-snug">{t(lang, 'variableFeesNotice')}</p>
              </div>

              {/* Anonymized Server Bid History */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#17243A] mb-2">
                  <span>{t(lang, 'bidHistory')}</span>
                  <span className="text-[11px] font-normal text-[#5A6B82] flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{t(lang, 'antiSnipeNotice')}</span>
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto border border-[#DCE4EC] rounded-lg divide-y divide-[#EDF2F7] text-xs">
                  {lot.recentBids.length === 0 ? (
                    <div className="p-4 text-center text-[#5A6B82]">{t(lang, 'noBidsYet')}</div>
                  ) : (
                    lot.recentBids.map((b) => (
                      <div key={b.id} className="px-3 py-2 flex items-center justify-between bg-white">
                        <div>
                          <span className="font-numeric font-semibold text-[#17243A]">{b.bidderCode}</span>
                          {b.isAutoBid && (
                            <span className="ms-1.5 text-[10px] font-semibold text-[#42458A]">AUTO</span>
                          )}
                          {b.isPreBid && (
                            <span className="ms-1.5 text-[10px] font-semibold text-[#168DC2]">PRE-BID</span>
                          )}
                        </div>
                        <div className="text-end">
                          <div className="font-numeric font-bold text-[#20599E]">{formatAED(b.amountFils)}</div>
                          <div className="text-[10px] text-[#8395AB] font-numeric">
                            {new Date(b.serverTimestamp).toLocaleTimeString('en-GB')}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Zoom Lightbox */}
      {zoomed && activeImg && (
        <div
          className="fixed inset-0 z-[60] bg-black/92 flex flex-col items-center justify-center p-4"
          onClick={() => setZoomed(false)}
        >
          <button
            type="button"
            onClick={() => setZoomed(false)}
            className="absolute top-4 right-4 p-2 text-white bg-white/15 rounded-full"
            aria-label="Close zoom"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={resolvePublicAssetUrl(activeImg.url)}
            alt={activeImg.label[lang]}
            className="max-h-[85vh] max-w-[95vw] object-contain rounded-lg"
            referrerPolicy="no-referrer"
          />
          <div className="mt-3 text-xs text-white/80 flex items-center gap-2">
            <ZoomIn className="w-4 h-4" />
            <span>{activeImg.label[lang]}</span>
          </div>
        </div>
      )}
    </div>
  );
};
