import React, { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Lock, Plus, ShieldAlert } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { formatAED } from '../shared/money';
import { LIFECYCLE_LABELS } from '../shared/i18n';
import type { Invoice, Vehicle } from '../shared/types';
import { SectionBanner } from './SectionBanner';

export const ProviderPortalView: React.FC = () => {
  const { lang, currentUser, hasPermission, categories, apiFetch, showNotice } = useAuction();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    lotNumber: `SAA-2026-${Math.floor(300 + Math.random() * 600)}`,
    vin: '',
    categorySlug: 'suv',
    make: 'Toyota',
    model: 'Land Cruiser GXR',
    year: 2024,
    originCountryAr: 'اليابان',
    originCountryEn: 'Japan',
    bodyTypeAr: 'دفع رباعي',
    bodyTypeEn: 'SUV',
    colorAr: 'أبيض لؤلؤي',
    colorEn: 'Pearl White',
    interiorColorAr: 'بيج جلدي',
    interiorColorEn: 'Beige Leather',
    fuelAr: 'بنزين',
    fuelEn: 'Petrol',
    transAr: 'أوتوماتيك',
    transEn: 'Automatic',
    engineCapacity: '3.5L V6 Twin-Turbo',
    cylinders: 6,
    doorsCount: 5,
    seatsCount: 7,
    gccSpecs: true,
    odometerKm: 25000,
    emirateAr: 'أبوظبي',
    emirateEn: 'Abu Dhabi',
    yardAr: 'ساحة ساهر الرئيسية — مصفح',
    yardEn: 'SAHER Central Yard — Mussafah',
    overallGrade: 'A',
    drivable: true,
    engineStatus: 'Excellent — Operational',
    chassisStatus: 'Original Intact',
    bodyCondition: 'Factory Paint',
    keysCount: 2,
    tiresCondition: '85%',
    damageNotes: '',
    estimatedValueAed: 240000,
    startingPriceAed: 190000,
    reservePriceAed: 220000,
    mediaUrlsText: '',
    videoUrl: '',
    notes: '',
  });

  const loadProvider = useCallback(async () => {
    if (!hasPermission('submit_vehicle')) return;
    const res = await apiFetch<{ vehicles: Vehicle[]; invoices: Invoice[] }>('/api/provider/vehicles');
    if (res.ok && res.data) {
      setVehicles(res.data.vehicles);
      setInvoices(res.data.invoices);
    }
  }, [apiFetch, hasPermission]);

  useEffect(() => {
    loadProvider();
  }, [loadProvider]);

  if (!currentUser || !hasPermission('submit_vehicle')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 space-y-3">
          <Lock className="w-10 h-10 text-[#982C37] mx-auto" />
          <h1 className="text-lg font-bold text-[#17243A]">
            {lang === 'ar' ? 'بوابة مقدمي المركبات مقيدة الصلاحية' : 'Service Provider Access Restricted'}
          </h1>
          <p className="text-sm text-[#5A6B82]">
            {lang === 'ar'
              ? 'هذه المساحة مخصصة لمقدمي المركبات المعتمدين لإدارة أسطولهم فقط دون الاطلاع على مركبات المقدمين الآخرين.'
              : 'This workspace is restricted to authorized Service Providers with strict multi-tenant vehicle isolation.'}
          </p>
        </div>
      </div>
    );
  }

  const submittedCount = vehicles.length;
  const underReview = vehicles.filter((v) => v.lifecycleStage === 'submitted' || v.lifecycleStage === 'needs_info').length;
  const approvedCount = vehicles.filter((v) => v.lifecycleStage === 'approved' || v.lifecycleStage === 'scheduled').length;
  const liveCount = vehicles.filter((v) => v.lifecycleStage === 'live').length;
  const settledCount = vehicles.filter((v) => v.lifecycleStage === 'settled').length;
  const totalSalesFils = invoices.reduce((s, i) => s + i.hammerPriceFils, 0);
  const netReceivablesFils = invoices.reduce((s, i) => s + i.netProviderPayoutFils, 0);

  const handleSubmitVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const mediaUrls = form.mediaUrlsText
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);
    const res = await apiFetch<{ vehicle?: Vehicle; messageAr?: string; messageEn?: string }>(
      '/api/provider/vehicles',
      { method: 'POST', body: JSON.stringify({ ...form, mediaUrls }) }
    );
    setSubmitting(false);
    if (!res.ok) {
      showNotice(
        'error',
        lang === 'ar' ? 'تعذر إرسال الطلب' : 'Submission Rejected',
        lang === 'ar' ? res.data.messageAr || 'خطأ في البيانات' : res.data.messageEn || 'Validation error'
      );
      return;
    }
    setWizardOpen(false);
    setStep(1);
    setForm((f) => ({
      ...f,
      lotNumber: `SAA-2026-${Math.floor(300 + Math.random() * 600)}`,
      vin: '',
      mediaUrlsText: '',
      videoUrl: '',
    }));
    await loadProvider();
    showNotice(
      'success',
      lang === 'ar' ? 'تم تقديم المركبة للمراجعة' : 'Vehicle Submitted for Approval',
      lang === 'ar'
        ? 'دخلت المركبة مرحلة "مقدم للمراجعة". لن يتم نشرها في أي مزاد قبل اعتماد المفتش الفني والإدارة.'
        : 'Vehicle entered "Submitted for Review". It cannot publish to any auction until approved by Operations.'
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-6 pb-24 space-y-5">
      <SectionBanner
        image="upcomingYard"
        eyebrowAr={currentUser.providerName?.ar || currentUser.fullName.ar}
        eyebrowEn={currentUser.providerName?.en || currentUser.fullName.en}
        titleAr="لوحة مقدم المركبات وإدارة التوريد"
        titleEn="Service Provider Fleet & Consignment Portal"
        subtitleAr="إدارة معزولة لأسطولك، تقديم المركبات للمراجعة الفنية، ومتابعة التسويات المالية."
        subtitleEn="Isolated tenant fleet management, technical approval submissions, and payout tracking."
        icon={<Building2 className="w-4 h-4" />}
        actions={
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="saaed-btn-crimson px-4 py-2.5 text-xs font-bold text-white rounded-lg inline-flex items-center gap-2 border border-white/20"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تقديم طلب إضافة مركبة' : 'Submit New Vehicle'}</span>
          </button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: lang === 'ar' ? 'إجمالي المقدمة' : 'Total Submitted', val: String(submittedCount) },
          { label: lang === 'ar' ? 'تحت المراجعة' : 'Under Review', val: String(underReview) },
          { label: lang === 'ar' ? 'معتمدة / مجدولة' : 'Approved', val: String(approvedCount) },
          { label: lang === 'ar' ? 'معروضة مباشر' : 'Live Now', val: String(liveCount) },
          { label: lang === 'ar' ? 'تمت تسويتها' : 'Settled', val: String(settledCount) },
          { label: lang === 'ar' ? 'قيمة المبيعات' : 'Sales Value', val: formatAED(totalSalesFils) },
          { label: lang === 'ar' ? 'صافي المستحقات' : 'Net Payables', val: formatAED(netReceivablesFils) },
        ].map((k) => (
          <div key={k.label} className="saaed-card rounded-xl p-4">
            <div className="text-[11px] font-medium text-[#5C6F88]">{k.label}</div>
            <div className="text-base sm:text-lg font-extrabold text-[#9E1F32] font-numeric mt-1">{k.val}</div>
          </div>
        ))}
      </div>

      {/* Multi-Step Listing Wizard Modal */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 bg-[#17243A]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCE4EC] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#DCE4EC] flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#17243A]">
                  {lang === 'ar' ? 'نموذج إدراج مركبة متعدد الخطوات' : 'Multi-Step Vehicle Submission Wizard'}
                </h2>
                <div className="text-xs text-[#5A6B82] mt-0.5 font-numeric">
                  {lang === 'ar' ? `الخطوة ${step} من 4` : `Step ${step} of 4`}
                </div>
              </div>
              <button type="button" onClick={() => setWizardOpen(false)} className="text-xs font-semibold text-[#5A6B82]">
                {lang === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>

            <form onSubmit={handleSubmitVehicle} className="p-6 space-y-4">
              {step === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'رقم اللوت الداخلي' : 'Internal Lot Number'}</label>
                    <input required value={form.lotNumber} onChange={(e) => setForm({ ...form, lotNumber: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'رقم الهيكل VIN (10–17 خانة)' : 'VIN / Chassis Number'}</label>
                    <input required minLength={10} value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} placeholder="JTMHY7AJ9R4999001" className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric uppercase" dir="ltr" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'تصنيف المركبة' : 'Category'}</label>
                    <select value={form.categorySlug} onChange={(e) => setForm({ ...form, categorySlug: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg">
                      {categories.map((c) => (
                        <option key={c.id} value={c.slug}>{c.name[lang]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'الشركة المصنعة' : 'Make'}</label>
                    <input required value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'الطراز' : 'Model'}</label>
                    <input required value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'سنة الصنع' : 'Model Year'}</label>
                    <input type="number" required value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'قراءة العداد (كم)' : 'Odometer (km)'}</label>
                    <input type="number" required value={form.odometerKm} onChange={(e) => setForm({ ...form, odometerKm: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'الإمارة' : 'Emirate'}</label>
                    <select
                      value={form.emirateEn}
                      onChange={(e) => {
                        const map: Record<string, string> = { 'Abu Dhabi': 'أبوظبي', Dubai: 'دبي', Sharjah: 'الشارقة', 'Al Ain': 'العين' };
                        setForm({ ...form, emirateEn: e.target.value, emirateAr: map[e.target.value] || e.target.value });
                      }}
                      className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                    >
                      <option value="Abu Dhabi">{lang === 'ar' ? 'أبوظبي' : 'Abu Dhabi'}</option>
                      <option value="Dubai">{lang === 'ar' ? 'دبي' : 'Dubai'}</option>
                      <option value="Sharjah">{lang === 'ar' ? 'الشارقة' : 'Sharjah'}</option>
                      <option value="Al Ain">{lang === 'ar' ? 'العين' : 'Al Ain'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'سعة المحرك / الأسطوانات' : 'Engine & Cylinders'}</label>
                    <div className="flex gap-2">
                      <input value={form.engineCapacity} onChange={(e) => setForm({ ...form, engineCapacity: e.target.value })} className="flex-1 px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                      <input type="number" min={0} max={16} value={form.cylinders} onChange={(e) => setForm({ ...form, cylinders: Number(e.target.value) })} className="w-16 px-2 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'المواصفات الخليجية / بلد المنشأ' : 'GCC Specs & Origin'}</label>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 px-2.5 py-2 border border-[#DCE4EC] rounded-lg cursor-pointer">
                        <input type="checkbox" checked={form.gccSpecs} onChange={(e) => setForm({ ...form, gccSpecs: e.target.checked })} />
                        <span>GCC</span>
                      </label>
                      <input value={form.originCountryEn} onChange={(e) => setForm({ ...form, originCountryEn: e.target.value, originCountryAr: e.target.value })} placeholder="Japan / Germany" className="flex-1 px-3 py-2 border border-[#DCE4EC] rounded-lg" />
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'التقييم الفني المقترح' : 'Preliminary Technical Grade'}</label>
                    <select value={form.overallGrade} onChange={(e) => setForm({ ...form, overallGrade: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg">
                      <option value="A">Grade A — Excellent</option>
                      <option value="B">Grade B — Good</option>
                      <option value="C">Grade C — Fair</option>
                      <option value="D">Grade D — Mechanical</option>
                      <option value="Salvage">Salvage — Damaged</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'عدد المفاتيح' : 'Keys Count'}</label>
                    <input type="number" min={0} max={4} value={form.keysCount} onChange={(e) => setForm({ ...form, keysCount: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'حالة المحرك والتشغيل' : 'Engine & Drivability'}</label>
                    <input value={form.engineStatus} onChange={(e) => setForm({ ...form, engineStatus: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'الحالة الهيكلية (الشاصي)' : 'Chassis Condition'}</label>
                    <input value={form.chassisStatus} onChange={(e) => setForm({ ...form, chassisStatus: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'الإفصاح عن الأضرار (إن وجدت)' : 'Disclosed Damages (if any)'}</label>
                    <textarea rows={2} value={form.damageNotes} onChange={(e) => setForm({ ...form, damageNotes: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'روابط صور إضافية أو فيديو فحص (اختياري)' : 'Additional Photo URLs & Inspection Video URL (Optional)'}</label>
                    <div className="space-y-2">
                      <input
                        type="url"
                        value={form.videoUrl}
                        onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                        placeholder="https://... (Inspection Video URL)"
                        className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                        dir="ltr"
                      />
                      <input
                        type="text"
                        value={form.mediaUrlsText}
                        onChange={(e) => setForm({ ...form, mediaUrlsText: e.target.value })}
                        placeholder="https://.../side.jpg, https://.../interior.jpg"
                        className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'القيمة التقديرية (AED)' : 'Estimated Value (AED)'}</label>
                    <input type="number" required min={1000} value={form.estimatedValueAed} onChange={(e) => setForm({ ...form, estimatedValueAed: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'السعر الافتتاحي المقترح (AED)' : 'Proposed Starting Price'}</label>
                    <input type="number" required min={500} value={form.startingPriceAed} onChange={(e) => setForm({ ...form, startingPriceAed: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'السعر الاحتياطي المقترح (AED)' : 'Proposed Reserve Price'}</label>
                    <input type="number" required min={500} value={form.reservePriceAed} onChange={(e) => setForm({ ...form, reservePriceAed: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold mb-1">{lang === 'ar' ? 'ملاحظات المورد' : 'Provider Notes'}</label>
                    <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-3 text-xs bg-[#F5F7FA] border border-[#DCE4EC] rounded-xl p-4">
                  <div className="font-bold text-sm text-[#17243A] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#20599E]" />
                    <span>{lang === 'ar' ? 'مراجعة نهائية قبل الإرسال للاعتماد' : 'Final Review Before Submitting for Approval'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>Lot: <strong className="font-numeric">{form.lotNumber}</strong></div>
                    <div>VIN: <strong className="font-numeric">{form.vin}</strong></div>
                    <div>Vehicle: <strong>{form.year} {form.make} {form.model}</strong></div>
                    <div>Reserve: <strong className="font-numeric">{form.reservePriceAed.toLocaleString('en-US')} AED</strong></div>
                  </div>
                  <div className="p-3 rounded-lg bg-white border border-[#DCE4EC] text-[#334660] flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                    <span>
                      {lang === 'ar'
                        ? 'وفق سياسة الحوكمة، لا يمكن لمقدم المركبة نشرها مباشرة في المزاد؛ يتم إرسال الطلب للمفتش الفني والإدارة للاعتماد والجدولة.'
                        : 'Per governance policy, providers cannot self-publish vehicles. This submission enters the Technical Review queue.'}
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[#EDF2F7] flex items-center justify-between">
                {step > 1 ? (
                  <button type="button" onClick={() => setStep((s) => s - 1)} className="px-4 py-2 text-xs font-semibold border border-[#DCE4EC] rounded-lg">
                    {lang === 'ar' ? 'السابق' : 'Previous'}
                  </button>
                ) : (
                  <div />
                )}
                {step < 4 ? (
                  <button type="button" onClick={() => setStep((s) => s + 1)} className="px-5 py-2 text-xs font-semibold text-white bg-[#20599E] rounded-lg">
                    {lang === 'ar' ? 'التالي' : 'Next Step'}
                  </button>
                ) : (
                  <button type="submit" disabled={submitting} className="px-5 py-2 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg">
                    {submitting ? '...' : lang === 'ar' ? 'إرسال الطلب للاعتماد' : 'Submit for Approval'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Isolated Provider Fleet Table */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EDF2F7] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#17243A]">
            {lang === 'ar' ? 'سجل مركباتي ومراحل دورة الاعتماد' : 'My Fleet Submissions & Lifecycle Stages'}
          </h2>
          <span className="text-xs text-[#5A6B82]">
            {lang === 'ar' ? 'عزل كامل لبيانات المقدمين' : 'Strict Provider Data Isolation Active'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start min-w-[760px]">
            <thead className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5A6B82]">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'اللوت / VIN' : 'Lot / VIN'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المركبة' : 'Vehicle'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المرحلة الحالية' : 'Lifecycle Stage'}</th>
                <th className="py-3 px-4 text-end">{lang === 'ar' ? 'الافتتاحي' : 'Starting'}</th>
                <th className="py-3 px-4 text-end">{lang === 'ar' ? 'الاحتياطي' : 'Reserve'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'ملاحظات المراجعة' : 'Review Notes'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {vehicles.map((v) => (
                <tr key={v.id} className="hover:bg-[#F5F7FA]/60">
                  <td className="py-3 px-4 font-numeric">
                    <div className="font-bold text-[#17243A]">{v.lotNumber}</div>
                    <div className="text-[11px] text-[#5A6B82]">{v.vin}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#17243A]">{v.year} {v.make} {v.model}</div>
                    <div className="text-[11px] text-[#5A6B82]">{v.emirate[lang]} · Grade {v.inspection.overallGrade}</div>
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#20599E]">
                    {LIFECYCLE_LABELS[v.lifecycleStage][lang]}
                  </td>
                  <td className="py-3 px-4 text-end font-numeric">{formatAED(v.startingPriceFils)}</td>
                  <td className="py-3 px-4 text-end font-numeric font-semibold">{formatAED(v.reservePriceFils)}</td>
                  <td className="py-3 px-4 text-[#5A6B82] max-w-xs truncate">
                    {v.rejectionReason || v.inspection.notes[lang]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
