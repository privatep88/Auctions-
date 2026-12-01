import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CalendarPlus,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  MapPin,
  Radio,
} from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { formatAED } from '../shared/money';
import type { Auction } from '../shared/types';
import { SectionBanner } from './SectionBanner';

type CalendarMode = 'month' | 'week' | 'agenda';

function downloadIcsFile(auction: Auction, lang: 'ar' | 'en') {
  const formatIcsDate = (isoStr: string) =>
    new Date(isoStr)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');

  const title = lang === 'ar' ? auction.title.ar : auction.title.en;
  const location = lang === 'ar' ? auction.emirate.ar : auction.emirate.en;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SAHER Vehicle Auctions//Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${auction.id}@saher.ae`,
    `DTSTAMP:${formatIcsDate(new Date().toISOString())}`,
    `DTSTART:${formatIcsDate(auction.startsAt)}`,
    `DTEND:${formatIcsDate(auction.endsAt)}`,
    `SUMMARY:${title} (${auction.code})`,
    `LOCATION:SAHER ${location}`,
    `DESCRIPTION:SAHER Vehicle Auction ${auction.code} - ${auction.lotIds.length} lots`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${auction.code}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const AuctionCalendarView: React.FC = () => {
  const {
    lang,
    auctions,
    lots,
    setView,
    setSelectedAuctionFilter,
    setSelectedLotId,
    setTheaterLotId,
  } = useAuction();

  const [mode, setMode] = useState<CalendarMode>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'published' | 'closed'>('all');
  const [selectedAuctionId, setSelectedAuctionId] = useState<string>(auctions[0]?.id || '');

  const filteredAuctions = useMemo(() => {
    return auctions.filter((a) => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'closed') return a.status === 'closed' || a.status === 'archived';
      return a.status === statusFilter;
    });
  }, [auctions, statusFilter]);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();

  const monthDays = useMemo(() => {
    const firstOfMonth = new Date(year, month, 1);
    const startWeekday = firstOfMonth.getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { date: Date; inMonth: boolean }[] = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      cells.push({ date: new Date(year, month, -i), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(year, month, d), inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextOffset = cells.length - (startWeekday + daysInMonth) + 1;
      cells.push({ date: new Date(year, month + 1, nextOffset), inMonth: false });
    }
    return cells;
  }, [year, month]);

  const weekDays = useMemo(() => {
    const d = new Date(cursorDate);
    const day = d.getDay();
    const start = new Date(d);
    start.setDate(d.getDate() - day);
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(start);
      dt.setDate(start.getDate() + i);
      return dt;
    });
  }, [cursorDate]);

  const getAuctionsForDate = (dt: Date) => {
    const dayStart = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 0, 0, 0).getTime();
    const dayEnd = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 23, 59, 59, 999).getTime();
    return filteredAuctions.filter((a) => {
      const s = new Date(a.startsAt).getTime();
      const e = new Date(a.endsAt).getTime();
      return s <= dayEnd && e >= dayStart;
    });
  };

  const selectedAuction =
    filteredAuctions.find((a) => a.id === selectedAuctionId) || filteredAuctions[0] || null;
  const selectedAuctionLots = useMemo(
    () => (selectedAuction ? lots.filter((l) => l.auctionId === selectedAuction.id) : []),
    [lots, selectedAuction]
  );

  const stepPeriod = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (mode === 'week') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setMonth(next.getMonth() + dir);
    }
    setCursorDate(next);
  };

  const statusBadge = (status: Auction['status']) => {
    if (status === 'live') {
      return 'bg-[#9E1F32] text-white border-[#9E1F32]';
    }
    if (status === 'published') {
      return 'bg-[#163A70] text-white border-[#163A70]';
    }
    if (status === 'paused') {
      return 'bg-amber-600 text-white border-amber-600';
    }
    return 'bg-slate-600 text-white border-slate-600';
  };

  const statusText = (status: Auction['status']) => {
    const map: Record<Auction['status'], { ar: string; en: string }> = {
      draft: { ar: 'مسودة', en: 'Draft' },
      approved: { ar: 'معتمد', en: 'Approved' },
      published: { ar: 'قادم ومجدول', en: 'Upcoming' },
      live: { ar: 'مباشر الآن', en: 'Live Now' },
      paused: { ar: 'متوقف مؤقتاً', en: 'Paused' },
      closed: { ar: 'مغلق', en: 'Closed' },
      archived: { ar: 'مؤرشف', en: 'Archived' },
    };
    return map[status][lang];
  };

  const weekdayNames =
    lang === 'ar'
      ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-6 space-y-6 pb-20 lg:pb-10">
      <SectionBanner
        image="upcomingYard"
        eyebrowAr="الجدولة المؤسسية"
        eyebrowEn="Auction Schedule"
        titleAr="تقويم المزادات الرسمي"
        titleEn="Official Auction Calendar"
        subtitleAr="جدول المزادات المباشرة والقادمة والمغلقة مع إمكانية الإضافة إلى تقويمك واستعراض المركبات المدرجة."
        subtitleEn="Interactive monthly, weekly, and schedule views of live, upcoming, and historical vehicle auctions with .ics export."
        icon={<CalendarIcon className="w-3.5 h-3.5" />}
      />

      {/* Toolbar */}
      <div className="saaed-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => stepPeriod(-1)}
            className="p-2 rounded-lg border border-[#DDE5EE] bg-[#F8FAFC] hover:bg-[#EDF2F7] text-[#142642]"
            aria-label="Previous"
          >
            {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <div className="px-3 py-1.5 text-sm font-bold text-[#142642] min-w-[155px] text-center">
            {cursorDate.toLocaleDateString(lang === 'ar' ? 'ar-AE' : 'en-US', {
              month: 'long',
              year: 'numeric',
            })}
          </div>
          <button
            type="button"
            onClick={() => stepPeriod(1)}
            className="p-2 rounded-lg border border-[#DDE5EE] bg-[#F8FAFC] hover:bg-[#EDF2F7] text-[#142642]"
            aria-label="Next"
          >
            {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setCursorDate(new Date())}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#CBD5E1] text-[#163A70] hover:bg-[#F4F6F9]"
          >
            {lang === 'ar' ? 'اليوم' : 'Today'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-1.5 text-xs font-semibold border border-[#DDE5EE] rounded-lg bg-white text-[#142642]"
          >
            <option value="all">{lang === 'ar' ? 'جميع المزادات' : 'All Auctions'}</option>
            <option value="live">{lang === 'ar' ? 'مباشر الآن' : 'Live Now'}</option>
            <option value="published">{lang === 'ar' ? 'القادمة' : 'Upcoming'}</option>
            <option value="closed">{lang === 'ar' ? 'المغلقة / السابقة' : 'Closed / Past'}</option>
          </select>

          <div className="inline-flex rounded-lg border border-[#DDE5EE] p-0.5 bg-[#F8FAFC]">
            {(
              [
                ['month', lang === 'ar' ? 'شهري' : 'Month'],
                ['week', lang === 'ar' ? 'أسبوعي' : 'Week'],
                ['agenda', lang === 'ar' ? 'جدول تفصيلي' : 'Schedule'],
              ] as [CalendarMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1 text-xs font-bold rounded-md transition-colors ${
                  mode === m ? 'bg-[#142E5C] text-white' : 'text-[#5C6F88] hover:text-[#142642]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Calendar Main Panel */}
        <div className="xl:col-span-8 saaed-card p-4 overflow-x-auto">
          {mode === 'month' && (
            <div className="min-w-[640px]">
              <div className="grid grid-cols-7 gap-1 mb-2">
                {weekdayNames.map((w) => (
                  <div
                    key={w}
                    className="py-2 text-center text-[11px] font-bold text-[#5C6F88] uppercase bg-[#F8FAFC] rounded-md"
                  >
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthDays.map(({ date, inMonth }, idx) => {
                  const dayAuctions = getAuctionsForDate(date);
                  const isToday =
                    date.toDateString() === new Date().toDateString();
                  return (
                    <div
                      key={idx}
                      className={`min-h-[104px] p-1.5 rounded-lg border text-xs flex flex-col gap-1 ${
                        inMonth
                          ? 'bg-white border-[#E2E8F0]'
                          : 'bg-[#F8FAFC]/70 border-[#EDF2F7] text-[#94A3B8]'
                      } ${isToday ? 'ring-2 ring-[#163A70]/35' : ''}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-numeric text-[11px] font-bold px-1.5 py-0.5 rounded ${
                            isToday ? 'bg-[#163A70] text-white' : ''
                          }`}
                        >
                          {date.getDate()}
                        </span>
                        {dayAuctions.length > 0 && (
                          <span className="text-[10px] font-numeric font-semibold text-[#5C6F88]">
                            {dayAuctions.length}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 overflow-y-auto max-h-[70px]">
                        {dayAuctions.map((auc) => (
                          <button
                            key={auc.id}
                            type="button"
                            onClick={() => setSelectedAuctionId(auc.id)}
                            className={`w-full text-start px-1.5 py-1 rounded text-[10px] font-semibold truncate border transition-opacity hover:opacity-90 ${statusBadge(
                              auc.status
                            )} ${selectedAuction?.id === auc.id ? 'ring-2 ring-offset-1 ring-[#0F2347]' : ''}`}
                          >
                            {auc.code}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'week' && (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
              {weekDays.map((dt, idx) => {
                const dayAuctions = getAuctionsForDate(dt);
                const isToday = dt.toDateString() === new Date().toDateString();
                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border min-h-[220px] flex flex-col gap-2 ${
                      isToday ? 'bg-[#F4F8FD] border-[#163A70]' : 'bg-white border-[#E2E8F0]'
                    }`}
                  >
                    <div className="border-b border-[#EDF2F7] pb-2">
                      <div className="text-[11px] font-bold text-[#5C6F88]">
                        {weekdayNames[dt.getDay()]}
                      </div>
                      <div className="text-base font-bold text-[#142642] font-numeric">
                        {dt.getDate()}{' '}
                        <span className="text-xs font-normal text-[#5C6F88]">
                          {dt.toLocaleDateString(lang === 'ar' ? 'ar-AE' : 'en-US', { month: 'short' })}
                        </span>
                      </div>
                    </div>
                    {dayAuctions.length === 0 ? (
                      <div className="text-[11px] text-[#94A3B8] py-4 text-center">
                        {lang === 'ar' ? 'لا توجد مزادات' : 'No auctions'}
                      </div>
                    ) : (
                      dayAuctions.map((auc) => (
                        <button
                          key={auc.id}
                          type="button"
                          onClick={() => setSelectedAuctionId(auc.id)}
                          className={`p-2 rounded-lg text-start border ${statusBadge(auc.status)}`}
                        >
                          <div className="text-[10px] font-numeric opacity-90">{auc.code}</div>
                          <div className="text-xs font-bold line-clamp-2 mt-0.5">{auc.title[lang]}</div>
                          <div className="text-[10px] mt-1 opacity-90 font-numeric">
                            {auc.lotIds.length} {lang === 'ar' ? 'مركبات' : 'lots'}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {mode === 'agenda' && (
            <div className="space-y-3">
              {filteredAuctions.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#5C6F88]">
                  {lang === 'ar' ? 'لا توجد مزادات مطابقة للتصفية.' : 'No auctions match this filter.'}
                </div>
              ) : (
                filteredAuctions.map((auc) => (
                  <div
                    key={auc.id}
                    onClick={() => setSelectedAuctionId(auc.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-wrap items-center justify-between gap-3 ${
                      selectedAuction?.id === auc.id
                        ? 'border-[#163A70] bg-[#F4F8FD]'
                        : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${statusBadge(auc.status)}`}>
                          {statusText(auc.status)}
                        </span>
                        <span className="text-xs font-mono font-bold text-[#163A70]">{auc.code}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#142642]">{auc.title[lang]}</h3>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C6F88]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {auc.emirate[lang]}
                        </span>
                        <span className="inline-flex items-center gap-1 font-numeric">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(auc.startsAt).toLocaleString('en-GB')} →{' '}
                          {new Date(auc.endsAt).toLocaleString('en-GB')}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-[#EDF2F7] text-[#142642] text-xs font-bold font-numeric">
                        {auc.lotIds.length} {lang === 'ar' ? 'مركبات' : 'Vehicles'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadIcsFile(auc, lang);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#163A70] hover:bg-[#F4F6F9] inline-flex items-center gap-1"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>.ics</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Selected Auction Detail Side Panel */}
        <div className="xl:col-span-4 saaed-card p-5 space-y-4">
          {selectedAuction ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2.5 py-1 rounded text-xs font-bold ${statusBadge(selectedAuction.status)}`}>
                  {statusText(selectedAuction.status)}
                </span>
                <span className="text-xs font-mono font-bold text-[#5C6F88]">{selectedAuction.code}</span>
              </div>

              <div>
                <h2 className="text-base font-bold text-[#142642] leading-snug">
                  {selectedAuction.title[lang]}
                </h2>
                <div className="mt-2 space-y-1.5 text-xs text-[#5C6F88]">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#163A70]" />
                    <span>{selectedAuction.emirate[lang]}</span>
                  </div>
                  <div className="flex items-center gap-2 font-numeric">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#163A70]" />
                    <span>
                      {lang === 'ar' ? 'البداية:' : 'Starts:'}{' '}
                      {new Date(selectedAuction.startsAt).toLocaleString('en-GB')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-numeric">
                    <Clock className="w-3.5 h-3.5 text-[#9E1F32]" />
                    <span>
                      {lang === 'ar' ? 'الإغلاق:' : 'Ends:'}{' '}
                      {new Date(selectedAuction.endsAt).toLocaleString('en-GB')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {selectedAuction.status === 'live' && selectedAuctionLots[0] && (
                  <button
                    type="button"
                    onClick={() => {
                      setTheaterLotId(selectedAuctionLots[0].id);
                      setView('theater');
                    }}
                    className="flex-1 px-3 py-2 rounded-lg saaed-btn-crimson text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'دخول القاعة المباشرة' : 'Enter Live Hall'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAuctionFilter(selectedAuction.id);
                    setView('catalog');
                  }}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#163A70] text-white text-xs font-bold hover:bg-[#0F2347] inline-flex items-center justify-center gap-1.5"
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'استعراض المركبات' : 'View Vehicles'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadIcsFile(selectedAuction, lang)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#142642] text-xs font-semibold hover:bg-[#EDF2F7] inline-flex items-center justify-center gap-1.5"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-[#163A70]" />
                  <span>{lang === 'ar' ? 'إضافة للتقويم الشخصي (.ics)' : 'Add to Personal Calendar (.ics)'}</span>
                </button>
              </div>

              <div className="border-t border-[#E2E8F0] pt-3 space-y-2">
                <div className="text-xs font-bold text-[#142642]">
                  {lang === 'ar'
                    ? `المركبات المدرجة (${selectedAuctionLots.length})`
                    : `Included Lots (${selectedAuctionLots.length})`}
                </div>
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {selectedAuctionLots.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setSelectedLotId(l.id)}
                      className="w-full text-start p-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#163A70] bg-[#F8FAFC] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono text-[#5C6F88]">{l.vehicle.lotNumber}</div>
                        <div className="text-xs font-bold text-[#142642] truncate">
                          {l.vehicle.year} {l.vehicle.make} {l.vehicle.model}
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <div className="text-xs font-bold font-numeric text-[#163A70]">
                          {formatAED(l.currentBidFils)}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#5C6F88]">
                          <Eye className="w-3 h-3" />
                          {lang === 'ar' ? 'تفاصيل' : 'Details'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="py-10 text-center text-xs text-[#5C6F88]">
              {lang === 'ar' ? 'اختر مزاداً لعرض التفاصيل.' : 'Select an auction to view details.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
