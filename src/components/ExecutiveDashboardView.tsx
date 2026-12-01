import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Lock, Maximize2, Minimize2, Printer } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { formatAED, formatNumber } from '../shared/money';
import { BrandLogo } from './BrandLogo';
import { SectionBanner } from './SectionBanner';

interface AnalyticsData {
  kpis: {
    totalAuctions: number;
    activeAuctions: number;
    upcomingAuctions: number;
    closedAuctions?: number;
    totalVehiclesListed: number;
    soldVehicles: number;
    unsoldVehicles: number;
    totalSalesFils: number;
    estimatedTotalFils: number;
    collectedFils: number;
    uncollectedFils: number;
    totalProviderPayablesFils: number;
    logisticsFeesFils?: number;
    sellThroughRate: number;
    avgSalePriceFils: number;
    avgBidsPerLot?: number;
    activeBidders: number;
    totalBids: number;
    activeProviders: number;
  };
  charts: {
    monthlySeries: { month: string; salesAed: number; soldCount: number; unsoldCount: number; bids: number; avgPriceAed: number; successRate: number }[];
    soldVsUnsold: { name: string; nameAr: string; value: number }[];
    byAuction: { code: string; title: string; soldRevenueAed: number; activeBidVolumeAed: number; successRate: number; lotsCount: number }[];
    byProvider: { providerId: string; nameAr: string; nameEn: string; revenueAed: number; vehiclesCount: number }[];
    byCategory: { slug: string; nameAr: string; nameEn: string; count: number; valueAed: number }[];
    topVehicles: { lotNumber: string; label: string; priceAed: number; status: string; bids: number }[];
    annualSeries: { year: string; salesAed: number; collectedAed: number; lotsCount: number }[];
  };
}

const SAAED_CHART_COLORS = ['#1E4B8F', '#2980C9', '#16A3B8', '#524998', '#9E1F32', '#5C6F88'];

export const ExecutiveDashboardView: React.FC = () => {
  const { lang, currentUser, hasPermission, auctions, categories, apiFetch, settings } = useAuction();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [generatedAt, setGeneratedAt] = useState('');
  const [presentationMode, setPresentationMode] = useState(false);

  const [filters, setFilters] = useState({
    year: 'all',
    month: 'all',
    emirate: 'all',
    providerId: 'all',
    auctionId: 'all',
    categorySlug: 'all',
  });

  const loadAnalytics = useCallback(async () => {
    if (!hasPermission('view_executive')) return;
    const qs = new URLSearchParams(filters).toString();
    const res = await apiFetch<{ analytics: AnalyticsData; generatedAt: string }>(`/api/executive/analytics?${qs}`);
    if (res.ok && res.data?.analytics) {
      setAnalytics(res.data.analytics);
      setGeneratedAt(res.data.generatedAt);
    }
  }, [apiFetch, filters, hasPermission]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (!currentUser || !hasPermission('view_executive')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 space-y-3">
          <Lock className="w-10 h-10 text-[#982C37] mx-auto" />
          <h1 className="text-lg font-bold text-[#17243A]">
            {lang === 'ar' ? 'لوحة القيادة التنفيذية مقيدة الصلاحية' : 'Executive Intelligence Access Restricted'}
          </h1>
          <p className="text-sm text-[#5A6B82]">
            {lang === 'ar'
              ? 'هذه اللوحة مخصصة للإدارة العليا والمسؤول المالي ومدير النظام.'
              : 'Restricted to Executive Leadership, Finance Officers, and Super Admins.'}
          </p>
        </div>
      </div>
    );
  }

  const k = analytics?.kpis;
  const c = analytics?.charts;

  const kpiCards = k
    ? [
        { label: lang === 'ar' ? 'إجمالي المزادات' : 'Total Auctions', value: formatNumber(k.totalAuctions) },
        { label: lang === 'ar' ? 'المزادات النشطة' : 'Active Auctions', value: formatNumber(k.activeAuctions) },
        { label: lang === 'ar' ? 'المزادات القادمة' : 'Upcoming Auctions', value: formatNumber(k.upcomingAuctions) },
        { label: lang === 'ar' ? 'المزادات المغلقة' : 'Closed Auctions', value: formatNumber(k.closedAuctions ?? 0) },
        { label: lang === 'ar' ? 'إجمالي المركبات المعروضة' : 'Listed Vehicles', value: formatNumber(k.totalVehiclesListed) },
        { label: lang === 'ar' ? 'المركبات المبيعة' : 'Sold Vehicles', value: formatNumber(k.soldVehicles) },
        { label: lang === 'ar' ? 'المركبات غير المبيعة' : 'Unsold Vehicles', value: formatNumber(k.unsoldVehicles) },
        { label: lang === 'ar' ? 'إجمالي قيمة المبيعات' : 'Total Sales Value', value: formatAED(k.totalSalesFils), accent: true },
        { label: lang === 'ar' ? 'القيمة التقديرية للمركبات' : 'Estimated Asset Value', value: formatAED(k.estimatedTotalFils) },
        { label: lang === 'ar' ? 'إجمالي المبالغ المحصلة' : 'Total Collected', value: formatAED(k.collectedFils), accent: true },
        { label: lang === 'ar' ? 'المبالغ غير المحصلة' : 'Uncollected Receivables', value: formatAED(k.uncollectedFils) },
        { label: lang === 'ar' ? 'إجمالي مستحقات الموردين' : 'Provider Payables', value: formatAED(k.totalProviderPayablesFils) },
        { label: lang === 'ar' ? 'رسوم الخدمات واللوجستيات' : 'Logistics & Services Fees', value: formatAED(k.logisticsFeesFils ?? 0, true) },
        { label: lang === 'ar' ? 'نسبة نجاح البيع' : 'Sell-Through Rate', value: `${k.sellThroughRate}%` },
        { label: lang === 'ar' ? 'متوسط سعر البيع' : 'Average Sale Price', value: formatAED(k.avgSalePriceFils) },
        { label: lang === 'ar' ? 'متوسط المزايدات لكل لوت' : 'Avg Bids / Lot', value: String(k.avgBidsPerLot ?? 0) },
        { label: lang === 'ar' ? 'المزايدون المعتمدون' : 'Verified Bidders', value: formatNumber(k.activeBidders) },
        { label: lang === 'ar' ? 'إجمالي المزايدات' : 'Total Bids', value: formatNumber(k.totalBids) },
        { label: lang === 'ar' ? 'مقدمو المركبات' : 'Service Providers', value: formatNumber(k.activeProviders) },
      ]
    : [];

  return (
    <div
      className={
        presentationMode
          ? 'fixed inset-0 z-50 bg-[#0E2144] text-white overflow-y-auto p-6 lg:p-10'
          : 'max-w-[1440px] mx-auto px-4 lg:px-6 py-6 pb-24 space-y-5'
      }
    >
      {!presentationMode ? (
        <SectionBanner
          image="financeExecutive"
          eyebrowAr="لوحة ذكاء مزادات ساهر · بيانات حية موحدة المصدر"
          eyebrowEn="SAHER Auction Intelligence · Live Single-Source Analytics"
          titleAr="لوحة قيادة الإدارة العليا والتحليلات المباشرة"
          titleEn="Executive Command Center & Performance Analytics"
          subtitleAr={
            generatedAt
              ? `آخر تحديث معتمد من الخادم: ${new Date(generatedAt).toLocaleString('en-GB')}`
              : 'مؤشرات الأداء الاستراتيجية والمالية الحية متطابقة 100% مع التقارير.'
          }
          subtitleEn={
            generatedAt
              ? `Authoritative server telemetry updated: ${new Date(generatedAt).toLocaleString('en-GB')}`
              : 'Real-time executive and financial KPIs aligned 100% with reports.'
          }
          icon={<BarChart3 className="w-4 h-4" />}
          actions={
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 text-xs font-bold rounded-lg border border-white/40 text-white bg-white/10 hover:bg-white/20 inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'طباعة تنفيذية' : 'Print Brief'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPresentationMode(true)}
                className="saaed-btn-crimson px-4 py-2 text-xs font-bold text-white rounded-lg inline-flex items-center gap-1.5 border border-white/20"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'وضع العرض التنفيذي' : 'Presentation Mode'}</span>
              </button>
            </>
          }
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <BrandLogo src={settings?.logoUrl} size="sm" variant="dark" />
            <div>
              <div className="text-xs font-semibold flex items-center gap-1.5 text-[#93D5FA]">
                <BarChart3 className="w-4 h-4" />
                <span>SAHER Auction Intelligence Dashboard</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold mt-0.5 text-white">
                {lang === 'ar' ? 'لوحة قيادة الإدارة العليا والتحليلات المباشرة' : 'Executive Command Center'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-white/25 text-white hover:bg-white/10 inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة تنفيذية' : 'Print Brief'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPresentationMode(false)}
              className="saaed-btn-crimson px-4 py-2 text-xs font-bold text-white rounded-lg inline-flex items-center gap-1.5"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'خروج من وضع العرض' : 'Exit Presentation'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Multi-Dimensional Filter Bar */}
      {!presentationMode && (
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs no-print">
          <select value={filters.year} onChange={(e) => setFilters({ ...filters, year: e.target.value })} className="px-2.5 py-2 bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg">
            <option value="all">{lang === 'ar' ? 'كل السنوات' : 'All Years'}</option>
            <option value="2026">2026</option>
            <option value="2025">2025</option>
          </select>
          <select value={filters.month} onChange={(e) => setFilters({ ...filters, month: e.target.value })} className="px-2.5 py-2 bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg">
            <option value="all">{lang === 'ar' ? 'كل الأشهر' : 'All Months'}</option>
            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <select value={filters.emirate} onChange={(e) => setFilters({ ...filters, emirate: e.target.value })} className="px-2.5 py-2 bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg">
            <option value="all">{lang === 'ar' ? 'كل المواقع' : 'All Emirates'}</option>
            <option value="Abu Dhabi">Abu Dhabi</option>
            <option value="Dubai">Dubai</option>
            <option value="Sharjah">Sharjah</option>
            <option value="Al Ain">Al Ain</option>
          </select>
          <select value={filters.providerId} onChange={(e) => setFilters({ ...filters, providerId: e.target.value })} className="px-2.5 py-2 bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg">
            <option value="all">{lang === 'ar' ? 'كل الموردين' : 'All Providers'}</option>
            <option value="prov-ad-fleet">{lang === 'ar' ? 'أسطول أبوظبي المؤسسي' : 'AD Institutional Fleet'}</option>
            <option value="prov-ecm">{lang === 'ar' ? 'الإمارات للنقل التجاري' : 'Emirates Corporate Mobility'}</option>
          </select>
          <select value={filters.auctionId} onChange={(e) => setFilters({ ...filters, auctionId: e.target.value })} className="px-2.5 py-2 bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg">
            <option value="all">{lang === 'ar' ? 'كل المزادات' : 'All Auctions'}</option>
            {auctions.map((a) => (
              <option key={a.id} value={a.id}>{a.code}</option>
            ))}
          </select>
          <select value={filters.categorySlug} onChange={(e) => setFilters({ ...filters, categorySlug: e.target.value })} className="px-2.5 py-2 bg-[#F5F7FA] border border-[#DCE4EC] rounded-lg">
            <option value="all">{lang === 'ar' ? 'كل التصنيفات' : 'All Categories'}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>{cat.name[lang]}</option>
            ))}
          </select>
        </div>
      )}

      {/* 16 Executive KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-xl p-4 border ${
              presentationMode
                ? 'bg-[#22334E] border-white/15'
                : 'bg-white border-[#DCE4EC]'
            }`}
          >
            <div className={`text-xs ${presentationMode ? 'text-slate-300' : 'text-[#5A6B82]'}`}>{card.label}</div>
            <div
              className={`font-numeric font-bold mt-1.5 ${
                presentationMode
                  ? 'text-xl sm:text-2xl text-white'
                  : card.accent
                    ? 'text-lg sm:text-xl text-[#20599E]'
                    : 'text-lg sm:text-xl text-[#17243A]'
              }`}
            >
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* 10 Interactive Analytics Charts */}
      {c && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          {/* 1. Sales by Month */}
          <ChartCard title={lang === 'ar' ? '1. المبيعات حسب الشهر (AED)' : '1. Monthly Sales Revenue (AED)'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={c.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={presentationMode ? '#334155' : '#EDF2F7'} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <YAxis tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <Tooltip />
                <Bar dataKey="salesAed" fill="#20599E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 2. Sold vs Unsold */}
          <ChartCard title={lang === 'ar' ? '2. المركبات المبيعة وغير المبيعة' : '2. Sold vs Unsold Breakdown'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={c.soldVsUnsold} dataKey="value" nameKey={lang === 'ar' ? 'nameAr' : 'name'} outerRadius={85} label>
                  {c.soldVsUnsold.map((_, i) => (
                    <Cell key={i} fill={SAAED_CHART_COLORS[i % SAAED_CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 3. Auction Success Rates */}
          <ChartCard title={lang === 'ar' ? '3. نسب نجاح المزادات (%)' : '3. Auction Sell-Through Success Rate (%)'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={c.byAuction}>
                <CartesianGrid strokeDasharray="3 3" stroke={presentationMode ? '#334155' : '#EDF2F7'} />
                <XAxis dataKey="code" tick={{ fontSize: 10, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <Tooltip />
                <Bar dataKey="successRate" fill="#168DC2" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 4. Revenue by Auction */}
          <ChartCard title={lang === 'ar' ? '4. الإيرادات وحجم العطاءات حسب المزاد (AED)' : '4. Revenue & Active Volume by Auction (AED)'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={c.byAuction}>
                <CartesianGrid strokeDasharray="3 3" stroke={presentationMode ? '#334155' : '#EDF2F7'} />
                <XAxis dataKey="code" tick={{ fontSize: 10, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <YAxis tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="soldRevenueAed" name={lang === 'ar' ? 'مبيعات معتمدة' : 'Approved Sales'} fill="#20599E" />
                <Bar dataKey="activeBidVolumeAed" name={lang === 'ar' ? 'حجم المزايدات' : 'Total Bid Volume'} fill="#42458A" />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 5. Revenue by Provider */}
          <ChartCard title={lang === 'ar' ? '5. الإيرادات حسب مقدم المركبات (AED)' : '5. Revenue by Service Provider (AED)'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={c.byProvider} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={presentationMode ? '#334155' : '#EDF2F7'} />
                <XAxis type="number" tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <YAxis type="category" dataKey={lang === 'ar' ? 'nameAr' : 'nameEn'} width={150} tick={{ fontSize: 10, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <Tooltip />
                <Bar dataKey="revenueAed" fill="#168DC2" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 6. Distribution by Category */}
          <ChartCard title={lang === 'ar' ? '6. توزيع المركبات حسب التصنيف' : '6. Vehicle Distribution by Category'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={c.byCategory} dataKey="count" nameKey={lang === 'ar' ? 'nameAr' : 'nameEn'} innerRadius={48} outerRadius={85} label>
                  {c.byCategory.map((_, i) => (
                    <Cell key={i} fill={SAAED_CHART_COLORS[i % SAAED_CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 7. Top 10 Vehicles */}
          <ChartCard title={lang === 'ar' ? '7. أعلى 10 مركبات قيمة ومبيعاً (AED)' : '7. Top 10 Highest-Value Vehicles (AED)'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={c.topVehicles} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={presentationMode ? '#334155' : '#EDF2F7'} />
                <XAxis type="number" tick={{ fontSize: 10, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <YAxis type="category" dataKey="lotNumber" width={105} tick={{ fontSize: 10, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <Tooltip />
                <Bar dataKey="priceAed" fill="#20599E" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 8. Average Sale Price Trend */}
          <ChartCard title={lang === 'ar' ? '8. اتجاهات متوسط أسعار البيع (AED)' : '8. Average Sale Price Trend (AED)'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={c.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={presentationMode ? '#334155' : '#EDF2F7'} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <YAxis tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <Tooltip />
                <Line type="monotone" dataKey="avgPriceAed" stroke="#982C37" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 9. Bidding Activity Over Time */}
          <ChartCard title={lang === 'ar' ? '9. نشاط المزايدات خلال الفترات' : '9. Bidding Activity Over Time'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={c.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={presentationMode ? '#334155' : '#EDF2F7'} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <YAxis tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <Tooltip />
                <Area type="monotone" dataKey="bids" stroke="#168DC2" fill="#168DC2" fillOpacity={0.22} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 10. Annual Financial & Operational Performance */}
          <ChartCard title={lang === 'ar' ? '10. الأداء المالي والتشغيلي السنوي (AED)' : '10. Annual Financial Performance (AED)'} dark={presentationMode}>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={c.annualSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={presentationMode ? '#334155' : '#EDF2F7'} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <YAxis tick={{ fontSize: 11, fill: presentationMode ? '#CBD5E1' : '#5A6B82' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="salesAed" name={lang === 'ar' ? 'المبيعات' : 'Sales'} fill="#20599E" />
                <Bar dataKey="collectedAed" name={lang === 'ar' ? 'التحصيل' : 'Collected'} fill="#15803D" />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}
    </div>
  );
};

const ChartCard: React.FC<{ title: string; dark: boolean; children: React.ReactNode }> = ({
  title,
  dark,
  children,
}) => (
  <div
    className={`rounded-xl p-5 border print-break-avoid ${
      dark ? 'bg-[#22334E] border-white/15' : 'bg-white border-[#DCE4EC]'
    }`}
  >
    <h3 className={`text-sm font-bold mb-4 ${dark ? 'text-white' : 'text-[#17243A]'}`}>{title}</h3>
    {children}
  </div>
);
