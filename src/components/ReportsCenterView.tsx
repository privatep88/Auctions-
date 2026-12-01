import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Lock, Printer } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { formatAED } from '../shared/money';
import { BRAND, resolveBrandContact, resolveBrandName } from '../shared/brand';
import type { AuditLog, Bid, DisputeTicket, EnrichedLot, Invoice } from '../shared/types';
import { BrandLogo } from './BrandLogo';
import { SectionBanner } from './SectionBanner';

const REPORT_TYPES = [
  { id: 'daily', ar: 'التقرير اليومي للمزادات', en: 'Daily Auction Operations Report' },
  { id: 'monthly', ar: 'التقرير الشهري', en: 'Monthly Performance Report' },
  { id: 'annual', ar: 'التقرير السنوي', en: 'Annual Institutional Report' },
  { id: 'financial', ar: 'التقرير المالي الشامل', en: 'Comprehensive Financial Report' },
  { id: 'sold', ar: 'تقرير المركبات المبيعة', en: 'Sold Vehicles Report' },
  { id: 'unsold', ar: 'تقرير المركبات غير المبيعة', en: 'Unsold Vehicles Report' },
  { id: 'bidders', ar: 'تقرير المزايدين والمشاركات', en: 'Bidders & Activity Report' },
  { id: 'providers', ar: 'تقرير مقدمي المركبات', en: 'Service Providers Settlement Report' },
  { id: 'collections', ar: 'تقرير التحصيل والذمم', en: 'Collections & Receivables Report' },
  { id: 'executive', ar: 'تقرير الأداء التنفيذي', en: 'Executive Summary Report' },
  { id: 'exceptions', ar: 'تقرير الاستثناءات والتنبيهات التشغيلية', en: 'Operational Exceptions & Alerts' },
  { id: 'audit', ar: 'تقرير سجل التدقيق للمخولين', en: 'Authorized Audit Trail Report' },
  { id: 'single_auction', ar: 'تقرير المزاد الواحد التفصيلي', en: 'Single Auction Detailed Report' },
  { id: 'vehicles', ar: 'تقرير سجل المركبات الفني', en: 'Comprehensive Vehicles Registry Report' },
  { id: 'fees', ar: 'تقرير تفصيل الرسوم والعمولات', en: 'Fees, Commissions & VAT Breakdown' },
  { id: 'services', ar: 'تقرير الخدمات واللوجستيات والنقل', en: 'Services, Recovery & Logistics Report' },
];

export const ReportsCenterView: React.FC = () => {
  const { lang, currentUser, hasPermission, apiFetch, settings, auctions } = useAuction();
  const [selectedReport, setSelectedReport] = useState('financial');
  const [selectedAuctionId, setSelectedAuctionId] = useState('all');
  const [paperSize, setPaperSize] = useState<'A4' | 'A3'>('A4');
  const [payload, setPayload] = useState<{
    generatedAt: string;
    preparedBy: { ar: string; en: string };
    analytics: { kpis: Record<string, number>; financeSummary: Record<string, number> };
    lots: EnrichedLot[];
    invoices: Invoice[];
    bids: Bid[];
    auditLogs: AuditLog[];
    flaggedLots: EnrichedLot[];
    disputes: DisputeTicket[];
  } | null>(null);

  const loadReport = useCallback(async () => {
    if (!hasPermission('export_reports')) return;
    const res = await apiFetch<NonNullable<typeof payload>>(`/api/reports/data?type=${selectedReport}`);
    if (res.ok && res.data) {
      setPayload(res.data);
    }
  }, [apiFetch, hasPermission, selectedReport]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (!currentUser || !hasPermission('export_reports')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 space-y-3">
          <Lock className="w-10 h-10 text-[#982C37] mx-auto" />
          <h1 className="text-lg font-bold text-[#17243A]">
            {lang === 'ar' ? 'مركز التقارير مقيد للمخولين' : 'Reports Center Access Restricted'}
          </h1>
        </div>
      </div>
    );
  }

  const activeMeta = REPORT_TYPES.find((r) => r.id === selectedReport) || REPORT_TYPES[0];

  // Build unified table rows (identical source for On-Screen, Print/PDF, and Excel .xlsx!)
  const getTableModel = (): { headers: string[]; rows: (string | number)[][] } => {
    if (!payload) return { headers: [], rows: [] };

    if (selectedReport === 'financial' || selectedReport === 'collections') {
      return {
        headers:
          lang === 'ar'
            ? ['رقم الفاتورة', 'المشتري', 'قيمة البيع (AED)', 'عمولة ساهر (AED)', 'الرسوم والضريبة (AED)', 'الإجمالي (AED)', 'المحصل (AED)', 'الحالة']
            : ['Invoice #', 'Buyer', 'Hammer (AED)', 'SAHER Comm (AED)', 'Fees & VAT (AED)', 'Total Due (AED)', 'Collected (AED)', 'Status'],
        rows: payload.invoices.map((i) => [
          i.invoiceNumber,
          i.buyerName,
          i.hammerPriceFils / 100,
          i.saaedCommissionFils / 100,
          (i.platformFeeFils + i.adminFeeFils + i.forkliftFeeFils + i.transportFeeFils + i.additionalFeeFils + i.vatFils) / 100,
          i.totalDueFils / 100,
          i.paidFils / 100,
          i.status,
        ]),
      };
    }

    if (selectedReport === 'fees') {
      return {
        headers:
          lang === 'ar'
            ? ['رقم الفاتورة', 'عمولة ساهر (AED)', 'الطرف الثالث (AED)', 'المنصة (AED)', 'إدارية (AED)', 'فوركلفت (AED)', 'نقل (AED)', 'ضريبة القيمة المضافة 5% (AED)']
            : ['Invoice #', 'SAHER Comm (AED)', '3rd Party (AED)', 'Platform (AED)', 'Admin (AED)', 'Forklift (AED)', 'Transport (AED)', 'VAT 5% (AED)'],
        rows: payload.invoices.map((i) => [
          i.invoiceNumber,
          i.saaedCommissionFils / 100,
          i.thirdPartyShareFils / 100,
          i.platformFeeFils / 100,
          i.adminFeeFils / 100,
          i.forkliftFeeFils / 100,
          i.transportFeeFils / 100,
          i.vatFils / 100,
        ]),
      };
    }

    if (selectedReport === 'services') {
      return {
        headers:
          lang === 'ar'
            ? ['رقم الفاتورة', 'المشتري', 'إذن التسليم', 'موعد الاستلام', 'طلب ريكفري', 'حالة النقل', 'حالة نقل الملكية']
            : ['Invoice #', 'Buyer', 'Release Order', 'Pickup Slot', 'Recovery Req', 'Recovery Status', 'Ownership Transfer'],
        rows: payload.invoices.map((i) => [
          i.invoiceNumber,
          i.buyerName,
          i.releaseOrderCode || '—',
          i.afterSales?.pickupDate ? `${i.afterSales.pickupDate} ${i.afterSales.pickupSlot || ''}` : '—',
          i.afterSales?.recoveryRequested ? 'Yes' : 'No',
          i.afterSales?.recoveryStatus || 'none',
          i.afterSales?.ownershipTransferStatus || 'not_started',
        ]),
      };
    }

    if (selectedReport === 'vehicles') {
      return {
        headers:
          lang === 'ar'
            ? ['رقم اللوت', 'VIN', 'المركبة', 'السنة', 'العداد (كم)', 'الإمارة', 'التقييم', 'القيمة التقديرية (AED)', 'المرحلة']
            : ['Lot #', 'VIN', 'Vehicle', 'Year', 'Odometer (km)', 'Emirate', 'Grade', 'Est. Value (AED)', 'Stage'],
        rows: payload.lots.map((l) => [
          l.vehicle.lotNumber,
          l.vehicle.vin,
          `${l.vehicle.make} ${l.vehicle.model}`,
          l.vehicle.year,
          l.vehicle.odometerKm,
          l.vehicle.emirate[lang],
          l.vehicle.inspection.overallGrade,
          l.vehicle.estimatedValueFils / 100,
          l.vehicle.lifecycleStage,
        ]),
      };
    }

    if (
      selectedReport === 'single_auction' ||
      selectedReport === 'sold' ||
      selectedReport === 'unsold' ||
      selectedReport === 'daily' ||
      selectedReport === 'monthly' ||
      selectedReport === 'annual' ||
      selectedReport === 'providers'
    ) {
      const targetLots =
        selectedReport === 'single_auction' && selectedAuctionId !== 'all'
          ? payload.lots.filter((l) => l.auctionId === selectedAuctionId)
          : selectedReport === 'sold'
            ? payload.lots.filter((l) => l.status === 'sold')
            : selectedReport === 'unsold'
              ? payload.lots.filter((l) => l.status === 'unsold')
              : payload.lots;
      return {
        headers:
          lang === 'ar'
            ? ['رقم اللوت', 'المزاد', 'المركبة', 'مقدم المركبة', 'السعر الاحتياطي (AED)', 'السعر الحالي/النهائي (AED)', 'المزايدات', 'الحالة']
            : ['Lot #', 'Auction', 'Vehicle', 'Provider', 'Reserve (AED)', 'Current/Final (AED)', 'Bids', 'Status'],
        rows: targetLots.map((l) => [
          l.vehicle.lotNumber,
          l.auctionCode,
          `${l.vehicle.year} ${l.vehicle.make} ${l.vehicle.model}`,
          l.vehicle.providerName[lang],
          l.reservePriceFils / 100,
          l.currentBidFils / 100,
          l.bidCount,
          l.status,
        ]),
      };
    }

    if (selectedReport === 'bidders') {
      return {
        headers:
          lang === 'ar'
            ? ['رمز المزايد (محمي)', 'اللوت', 'قيمة العرض (AED)', 'تلقائي', 'توقيت الخادم', 'الحالة']
            : ['Anonymized Bidder', 'Lot ID', 'Bid Amount (AED)', 'Auto-Bid', 'Server Timestamp', 'Status'],
        rows: payload.bids.map((b) => [
          b.bidderCode,
          b.lotId,
          b.amountFils / 100,
          b.isAutoBid ? 'Yes' : 'No',
          new Date(b.serverTimestamp).toLocaleString('en-GB'),
          b.status,
        ]),
      };
    }

    if (selectedReport === 'audit') {
      return {
        headers:
          lang === 'ar'
            ? ['التوقيت', 'المستخدم', 'الدور', 'الإجراء', 'الملخص']
            : ['Timestamp', 'Actor', 'Role', 'Action', 'Summary'],
        rows: payload.auditLogs.map((a) => [
          new Date(a.timestamp).toLocaleString('en-GB'),
          a.actorName,
          a.actorRole,
          a.action,
          a.summary,
        ]),
      };
    }

    if (selectedReport === 'exceptions') {
      return {
        headers:
          lang === 'ar'
            ? ['النوع', 'المرجع', 'التفاصيل', 'الحالة']
            : ['Category', 'Reference', 'Details', 'Status'],
        rows: [
          ...payload.flaggedLots.map((fl) => ['Velocity Alert', fl.vehicle.lotNumber, fl.flagReason || '', fl.status]),
          ...payload.disputes.map((d) => ['Dispute Ticket', d.id, `${d.subject}: ${d.details}`, d.status]),
        ],
      };
    }

    // Executive Summary
    const k = payload.analytics.kpis;
    return {
      headers: lang === 'ar' ? ['المؤشر التنفيذي', 'القيمة المعتمدة'] : ['Executive Metric', 'Authoritative Value'],
      rows: [
        [lang === 'ar' ? 'إجمالي المزادات' : 'Total Auctions', k.totalAuctions],
        [lang === 'ar' ? 'المركبات المعروضة' : 'Listed Vehicles', k.totalVehiclesListed],
        [lang === 'ar' ? 'المركبات المبيعة' : 'Sold Vehicles', k.soldVehicles],
        [lang === 'ar' ? 'نسبة نجاح البيع (%)' : 'Sell-Through Rate (%)', `${k.sellThroughRate}%`],
        [lang === 'ar' ? 'إجمالي قيمة المبيعات (AED)' : 'Total Sales (AED)', k.totalSalesFils / 100],
        [lang === 'ar' ? 'إجمالي المحصل (AED)' : 'Total Collected (AED)', k.collectedFils / 100],
        [lang === 'ar' ? 'الذمم غير المحصلة (AED)' : 'Uncollected Receivables (AED)', k.uncollectedFils / 100],
        [lang === 'ar' ? 'صافي عائد ساهر (AED)' : 'Net SAHER Revenue (AED)', payload.analytics.financeSummary.netSaaedRevenueFils / 100],
      ],
    };
  };

  const table = getTableModel();
  const brandName = resolveBrandName(settings?.platformName);
  const contact = resolveBrandContact(settings);

  const handleExportExcel = async () => {
    const { exportWorkbookXlsx } = await import('../shared/xlsxExport');
    const wsData: (string | number)[][] = [
      [`${brandName.en} | ${brandName.ar}`],
      [activeMeta[lang]],
      [
        `${lang === 'ar' ? 'تاريخ الإعداد:' : 'Generated:'} ${new Date(payload?.generatedAt || Date.now()).toLocaleString('en-GB')}`,
        `${lang === 'ar' ? 'أُعد بواسطة:' : 'Prepared By:'} ${payload?.preparedBy[lang] || currentUser.fullName[lang]}`,
      ],
      [],
      table.headers,
      ...table.rows,
    ];
    exportWorkbookXlsx({
      sheetName: selectedReport.slice(0, 28),
      filename: `${BRAND.reportFilePrefix}_${selectedReport}_report_${new Date().toISOString().slice(0, 10)}.xlsx`,
      rows: wsData,
      headerRowIndex: 4,
      rtl: lang === 'ar',
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-6 pb-24 space-y-5">
      <SectionBanner
        image="financeExecutive"
        eyebrowAr="تطابق 100% بين لوحة القيادة وتقارير PDF وExcel"
        eyebrowEn="100% Single-Source Parity Across Dashboard, Excel & PDF"
        titleAr="مركز التقارير المؤسسية والتصدير والطباعة"
        titleEn="Institutional Reports, Excel & Arabic PDF Export Center"
        subtitleAr="16 تقريراً تنفيذياً ومالياً وتشغيلياً ولوجستياً مع تصدير Excel (.xlsx) وطباعة PDF عربية رسمية."
        subtitleEn="16 executive, financial, operational, and logistics reports with safe .xlsx export and A4/A3 print."
        icon={<FileSpreadsheet className="w-4 h-4" />}
        actions={
          <>
            <select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as 'A4' | 'A3')}
              className="px-3 py-2 text-xs font-bold border border-white/30 rounded-lg bg-[#14305E] text-white"
            >
              <option value="A4">A4 Portrait</option>
              <option value="A3">A3 Wide Table</option>
            </select>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تصدير Excel (.xlsx)' : 'Export Excel (.xlsx)'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="saaed-btn-crimson px-4 py-2 text-xs font-bold text-white rounded-lg inline-flex items-center gap-1.5 border border-white/20"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة / حفظ PDF عربي' : 'Print / Save PDF'}</span>
            </button>
          </>
        }
      />

      {/* 16 Report Selector Grid (Hidden on Print) */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {REPORT_TYPES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelectedReport(r.id)}
            className={`px-3.5 py-2.5 text-xs font-bold rounded-xl border text-start transition-colors ${
              selectedReport === r.id
                ? 'bg-[#9E1F32] text-white border-[#9E1F32] shadow-xs'
                : 'bg-white text-[#142642] border-[#DDE5EE] hover:border-[#163A70]'
            }`}
          >
            {r[lang]}
          </button>
        ))}
      </div>

      {selectedReport === 'single_auction' && (
        <div className="no-print bg-white border border-[#DCE4EC] rounded-xl p-4 flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-[#17243A]">{lang === 'ar' ? 'اختر المزاد:' : 'Filter by Auction:'}</span>
          <select
            value={selectedAuctionId}
            onChange={(e) => setSelectedAuctionId(e.target.value)}
            className="px-3 py-2 border border-[#DCE4EC] rounded-lg bg-[#F5F7FA]"
          >
            <option value="all">{lang === 'ar' ? 'جميع المزادات' : 'All Auctions'}</option>
            {auctions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} — {a.title[lang]}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Official Institutional Print & Preview Sheet (Zero broken Arabic ligatures!) */}
      <div
        className={`bg-white border border-[#DCE4EC] rounded-xl p-6 sm:p-8 shadow-sm ${
          paperSize === 'A3' ? 'max-w-full' : 'max-w-[1100px] mx-auto'
        }`}
      >
        {/* Official Corporate Report Letterhead */}
        <div className="pb-5 border-b-2 border-[#20599E] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandLogo src={settings?.logoUrl} size="md" />
            <div>
              <div className="text-base font-bold text-[#142642]">
                {brandName[lang]}
              </div>
              <div className="text-xs text-[#5C6F88]">{activeMeta[lang]}</div>
            </div>
          </div>

          <div className="text-xs text-[#334660] space-y-0.5 text-end">
            <div>
              {lang === 'ar' ? 'تاريخ الإعداد:' : 'Report Date:'}{' '}
              <span className="font-numeric font-semibold">
                {new Date(payload?.generatedAt || Date.now()).toLocaleString('en-GB')}
              </span>
            </div>
            <div>
              {lang === 'ar' ? 'أُعد بواسطة:' : 'Prepared By:'}{' '}
              <span className="font-semibold">{payload?.preparedBy[lang] || currentUser.fullName[lang]}</span>
            </div>
            <div className="font-numeric text-[11px] text-[#5A6B82]">
              Format: {paperSize} · Source: Authoritative Server Ledger
            </div>
          </div>
        </div>

        {/* Report Summary Strip */}
        {payload && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-[#EDF2F7] text-xs">
            <div>
              <div className="text-[#5A6B82]">{lang === 'ar' ? 'إجمالي المبيعات' : 'Total Sales'}</div>
              <div className="font-numeric font-bold text-sm text-[#20599E] mt-0.5">
                {formatAED(payload.analytics.kpis.totalSalesFils)}
              </div>
            </div>
            <div>
              <div className="text-[#5A6B82]">{lang === 'ar' ? 'إجمالي المحصل' : 'Total Collected'}</div>
              <div className="font-numeric font-bold text-sm text-[#15803D] mt-0.5">
                {formatAED(payload.analytics.kpis.collectedFils, true)}
              </div>
            </div>
            <div>
              <div className="text-[#5C6F88]">{lang === 'ar' ? 'صافي عائد ساهر' : 'Net SAHER Revenue'}</div>
              <div className="font-numeric font-bold text-sm text-[#142642] mt-0.5">
                {formatAED(payload.analytics.financeSummary.netSaaedRevenueFils, true)}
              </div>
            </div>
            <div>
              <div className="text-[#5A6B82]">{lang === 'ar' ? 'عدد السجلات' : 'Records'}</div>
              <div className="font-numeric font-bold text-sm text-[#17243A] mt-0.5">{table.rows.length}</div>
            </div>
          </div>
        )}

        {/* Tabular Data */}
        <div className="overflow-x-auto mt-5">
          <table className="w-full text-xs text-start border border-[#DCE4EC]">
            <thead className="bg-[#F5F7FA] text-[#17243A]">
              <tr>
                {table.headers.map((h) => (
                  <th key={h} className="py-2.5 px-3 border-b border-[#DCE4EC] text-start font-bold whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {table.rows.length === 0 ? (
                <tr>
                  <td colSpan={table.headers.length || 1} className="py-8 text-center text-[#5A6B82]">
                    {lang === 'ar' ? 'لا توجد سجلات مطابقة لهذا التقرير حالياً.' : 'No records currently match this report.'}
                  </td>
                </tr>
              ) : (
                table.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`py-2.5 px-3 ${typeof cell === 'number' ? 'font-numeric font-semibold' : ''}`}
                      >
                        {typeof cell === 'number' ? cell.toLocaleString('en-US') : cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Signature */}
        <div className="mt-8 pt-4 border-t border-[#DCE4EC] flex items-center justify-between text-[11px] text-[#5C6F88]">
          <span>{contact.headquarters[lang]}</span>
          <span className="font-numeric">{contact.phone} · {contact.email}</span>
        </div>
      </div>
    </div>
  );
};
