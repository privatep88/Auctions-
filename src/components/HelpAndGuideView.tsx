import React from 'react';
import { CheckCircle2, FileCheck2, HelpCircle, Phone, ShieldCheck, Wrench } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { SectionBanner } from './SectionBanner';

export const HelpAndGuideView: React.FC<{ section: 'howto' | 'help' }> = ({ section }) => {
  const { lang, settings, setAuthModalOpen, setView } = useAuction();

  const steps = [
    {
      num: '01',
      title: lang === 'ar' ? 'إنشاء الحساب والتحقق من الهوية' : 'Register & Complete KYC Verification',
      desc:
        lang === 'ar'
          ? 'أنشئ حساباً جديداً واستكمل التحقق من الهوية (جاهز للتكامل مع UAE PASS) ثم فعّل صلاحية المزايد المعتمد.'
          : 'Create an account, complete identity verification (UAE PASS integration ready), and activate Verified Bidder status.',
    },
    {
      num: '02',
      title: lang === 'ar' ? 'إيداع التأمين المالي وتحديد السقف الائتماني' : 'Security Deposit & Bidding Limit',
      desc:
        lang === 'ar'
          ? 'يحدد التأمين المالي سقف المزايدة المتاح لك وفق مضاعف الحد الائتماني المعتمد، مع إمكانية طلب الاسترداد الكامل عند عدم الفوز.'
          : 'Your refundable security deposit establishes your bidding limit per the platform credit multiplier.',
    },
    {
      num: '03',
      title: lang === 'ar' ? 'المعاينة الفنية ومراجعة لوحة شفافية التكلفة' : 'Inspect Vehicle Insight 360 & Bid Confidence',
      desc:
        lang === 'ar'
          ? 'اطلع على تقرير الفحص الفني الشامل وراجع التكلفة التقديرية الكاملة شاملة الرسوم وضريبة القيمة المضافة قبل تأكيد المزايدة.'
          : 'Review the verified inspection breakdown and transparent fee + UAE VAT calculation before placing a binding bid.',
    },
    {
      num: '04',
      title: lang === 'ar' ? 'المزايدة المباشرة أو التلقائية والاستلام' : 'Bid Live / Auto-Bid & Collect Vehicle',
      desc:
        lang === 'ar'
          ? 'شارك في قاعة المزاد المباشر مع حماية منع القنص. بعد اعتماد البيع وسداد الفاتورة، يصدر إذن التسليم الرسمي فوراً.'
          : 'Participate in the Live Theater with anti-sniping protection. Upon sale approval and payment verification, your Release Order is issued.',
    },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 lg:px-6 py-6 pb-24 space-y-6">
      <SectionBanner
        image="inspectionOps"
        eyebrowAr={section === 'howto' ? 'دليل المشاركة الرسمي' : 'مركز المساعدة والامتثال الإماراتي'}
        eyebrowEn={section === 'howto' ? 'Official Participation Guide' : 'Help Center & UAE Governance'}
        titleAr={
          section === 'howto'
            ? 'كيف تبدأ المزايدة في ساهر لمزادات المركبات؟'
            : 'الامتثال والحوكمة وجاهزية الإطلاق المؤسسي'
        }
        titleEn={
          section === 'howto'
            ? 'How to Participate in SAHER Vehicle Auctions'
            : 'Governance, UAE Compliance & Production Readiness'
        }
        subtitleAr="معايير الشفافية والحوكمة المؤسسية في دولة الإمارات العربية المتحدة مع حماية كاملة للمعاملات."
        subtitleEn="Engineered for UAE institutional transparency, atomic server-side bid integrity, and governance."
        icon={section === 'howto' ? <HelpCircle className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
      />

      <div className="saaed-card rounded-2xl p-6 sm:p-8">
        {/* 4-Step Participation Guide */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {steps.map((s) => (
            <div key={s.num} className="p-5 rounded-xl bg-[#F4F6F9] border border-[#DDE5EE]">
              <div className="text-xs font-numeric font-extrabold text-[#9E1F32]">{s.num}</div>
              <h2 className="text-base font-bold text-[#142642] mt-1">{s.title}</h2>
              <p className="text-xs text-[#5C6F88] mt-2 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setView('theater')}
            className="saaed-btn-crimson px-5 py-2.5 text-xs font-bold text-white rounded-lg"
          >
            {lang === 'ar' ? 'دخول قاعة المزاد المباشر' : 'Enter Live Auction Theater'}
          </button>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-5 py-2.5 text-xs font-bold text-[#163A70] border border-[#163A70] hover:bg-[#F4F6F9] rounded-lg"
          >
            {lang === 'ar' ? 'إنشاء حساب / تسجيل الدخول' : 'Sign In / Create Account'}
          </button>
        </div>
      </div>

      {/* UAE Legal Terms & Privacy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-2.5">
          <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-[#20599E]" />
            <span>{lang === 'ar' ? 'شروط وأحكام المزادات' : 'Auction Terms & Conditions'}</span>
          </h2>
          <p className="text-xs text-[#334660] leading-relaxed">{settings?.termsText[lang]}</p>
        </div>

        <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-2.5">
          <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#168DC2]" />
            <span>{lang === 'ar' ? 'سياسة الخصوصية وحماية البيانات الشخصية' : 'Privacy & Personal Data Protection Policy'}</span>
          </h2>
          <p className="text-xs text-[#334660] leading-relaxed">{settings?.privacyText[lang]}</p>
        </div>
      </div>

      {/* Explicit Production Launch Readiness Matrix (Requirement 23.17) */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
        <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
          <Wrench className="w-4 h-4 text-[#42458A]" />
          <span>
            {lang === 'ar'
              ? 'شفافية الإطلاق: ما تم تنفيذه فعلياً وما يتطلب إعداداً خارجياً قبل التشغيل التجاري'
              : 'Launch Readiness Disclosure: Implemented Live vs. External Integrations Required'}
          </span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] space-y-2">
            <div className="font-bold text-[#15803D] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{lang === 'ar' ? 'منفّذ ويعمل فعلياً على الخادم الآن' : 'Implemented & Running Live on Server'}</span>
            </div>
            <ul className="space-y-1.5 text-[#334660] list-disc ps-4">
              <li>{lang === 'ar' ? 'محرك مزايدات ذري (Atomic Locks) بتوقيت الخادم مع منع القنص والتكرار' : 'Atomic server-clock bidding engine with anti-sniping & idempotency'}</li>
              <li>{lang === 'ar' ? 'المزايدة اليدوية والتلقائية Auto-Bid والشراء الفوري والمزايدة المسبقة' : 'Manual, Auto-Bid proxy, Buy Now, and Pre-Bidding workflows'}</li>
              <li>{lang === 'ar' ? 'نظام صلاحيات RBAC وعزل مقدمي المركبات ومنع تضارب المصالح' : 'Server-enforced RBAC, provider tenant isolation & conflict-of-interest blocks'}</li>
              <li>{lang === 'ar' ? 'حسابات مالية دقيقة بوحدة الفلس + تقارير Excel وطباعة PDF عربية سليمة' : 'Integer-fils financial ledger + unified Dashboard, Excel (.xlsx) & Arabic Print/PDF'}</li>
            </ul>
          </div>

          <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
            <div className="font-bold text-[#B45309]">
              {lang === 'ar' ? 'يتطلب اعتماداً وتجهيزاً خارجياً قبل الإطلاق الفعلي' : 'Requires External Provisioning Before Live Launch'}
            </div>
            <ul className="space-y-1.5 text-[#78350F] list-disc ps-4">
              <li>{lang === 'ar' ? 'بوابة الدفع البنكي الإماراتية (Network International / PayTabs / Telr) وتوقيع Webhooks' : 'Live UAE Payment Gateway (Network Intl / PayTabs) merchant credentials & webhook signatures'}</li>
              <li>{lang === 'ar' ? 'ترخيص الربط الرسمي مع الهوية الرقمية UAE PASS (OIDC / Digital Signature)' : 'Official UAE PASS OIDC enterprise onboarding & client certificates'}</li>
              <li>{lang === 'ar' ? 'خدمات إرسال البريد الإلكتروني والرسائل النصية Push/SMS وتخزين الوسائط السحابي (S3/GCS)' : 'Production SMTP/SMS/Push relay providers & cloud object storage (GCS/S3)'}</li>
              <li>{lang === 'ar' ? 'المراجعة القانونية والتنظيمية الإماراتية النهائية واختبار الاختراق المستقل (PenTest)' : 'Final UAE legal/regulatory sign-off & independent penetration testing'}</li>
            </ul>
          </div>
        </div>

        <div className="pt-3 border-t border-[#EDF2F7] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5A6B82]">
          <span className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#20599E]" />
            <span className="font-numeric">{settings?.contactPhone}</span> · <span>{settings?.contactEmail}</span>
          </span>
          <span>{settings?.headquarters[lang]}</span>
        </div>
      </div>
    </div>
  );
};
