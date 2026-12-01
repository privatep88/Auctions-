import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { VehicleImage } from './VehicleImage';
import { BrandLogo } from './BrandLogo';
import type { User } from '../shared/types';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    setAuthModalOpen,
    lang,
    toggleLang,
    settings,
    adminClaimRequired,
    demoMode,
    isStaticPreview,
    apiFetch,
    setAuthSession,
    switchDemoRole,
    showNotice,
  } = useAuction();

  const [mode, setMode] = useState<'login' | 'register' | 'claim_admin' | 'reset_request'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaStep, setMfaStep] = useState(false);
  const [fullNameAr, setFullNameAr] = useState('');
  const [fullNameEn, setFullNameEn] = useState('');
  const [phone, setPhone] = useState('+97150');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStaticPreview) {
      setErrorMsg(
        lang === 'ar'
          ? 'تسجيل الدخول وإنشاء الحسابات يتطلبان الاتصال بخادم ساهر الحي (غير متاح في الاستضافة الثابتة).'
          : 'Sign-in and account registration require the live SAHER Node.js backend server.'
      );
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      if (mode === 'reset_request') {
        const res = await apiFetch<{ ok?: boolean; messageAr?: string; messageEn?: string }>(
          '/api/auth/request-password-reset',
          { method: 'POST', body: JSON.stringify({ email }) }
        );
        if (!res.ok) {
          setErrorMsg(lang === 'ar' ? res.data.messageAr || 'تعذر إرسال الطلب' : res.data.messageEn || 'Request failed');
        } else {
          setSuccessMsg(
            lang === 'ar'
              ? res.data.messageAr || 'تم تسجيل طلب إعادة تعيين كلمة المرور بنجاح.'
              : res.data.messageEn || 'Password reset request logged.'
          );
        }
      } else if (mode === 'login') {
        const res = await apiFetch<{
          token?: string;
          user?: User;
          mfaRequired?: boolean;
          messageAr?: string;
          messageEn?: string;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password, mfaCode: mfaStep ? mfaCode : undefined }),
        });

        if (res.data.mfaRequired) {
          setMfaStep(true);
          setErrorMsg(lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
          setSubmitting(false);
          return;
        }
        if (!res.ok || !res.data.token || !res.data.user) {
          setErrorMsg(lang === 'ar' ? res.data.messageAr || 'فشل تسجيل الدخول' : res.data.messageEn || 'Sign-in failed');
          setSubmitting(false);
          return;
        }
        await setAuthSession(res.data.token, res.data.user);
        setAuthModalOpen(false);
      } else if (mode === 'register') {
        const res = await apiFetch<{ token?: string; user?: User; messageAr?: string; messageEn?: string }>(
          '/api/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({ fullNameAr, fullNameEn, email, phone, password }),
          }
        );
        if (!res.ok || !res.data.token || !res.data.user) {
          setErrorMsg(lang === 'ar' ? res.data.messageAr || 'تعذر إنشاء الحساب' : res.data.messageEn || 'Registration failed');
          setSubmitting(false);
          return;
        }
        await setAuthSession(res.data.token, res.data.user);
        setAuthModalOpen(false);
        showNotice(
          'success',
          lang === 'ar' ? 'تم إنشاء الحساب بنجاح' : 'Account Created',
          lang === 'ar'
            ? 'تم تسجيلك كمستخدم مسجل. يمكنك طلب تفعيل حساب المزايدة من مساحتك الشخصية.'
            : 'You are signed in as a Registered User. Request bidder verification from My Workspace.'
        );
      } else if (mode === 'claim_admin') {
        const res = await apiFetch<{ token?: string; user?: User; messageAr?: string; messageEn?: string }>(
          '/api/auth/claim-admin',
          { method: 'POST', body: JSON.stringify({ password }) }
        );
        if (!res.ok || !res.data.token || !res.data.user) {
          setErrorMsg(lang === 'ar' ? res.data.messageAr || 'خطأ' : res.data.messageEn || 'Error');
          setSubmitting(false);
          return;
        }
        await setAuthSession(res.data.token, res.data.user);
        setAuthModalOpen(false);
        showNotice(
          'success',
          lang === 'ar' ? 'تم إعداد كلمة مرور مدير النظام' : 'Super Admin Password Configured',
          lang === 'ar'
            ? 'تم تأمين حساب admin@saaed.ae بنجاح وتسجيل دخولك.'
            : 'The admin@saaed.ae account is now secured and signed in.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#17243A]/65 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#DCE4EC] rounded-xl max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 overflow-hidden shadow-2xl">
        {/* Visual Identity Panel */}
        <div className="hidden md:flex md:col-span-5 relative flex-col justify-between p-6 text-white bg-[#0F2347]">
          <VehicleImage
            src="/src/assets/images/hero_saaed_showroom_panorama_1795379654971.jpg"
            alt="SAHER Vehicle Auctions Showroom"
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0E2246]/85 via-[#163A70]/65 to-[#0E2246]/92" />
          <div className="relative z-10 w-fit">
            <BrandLogo src={settings?.logoUrl} size="md" variant="dark" />
          </div>
          <div className="relative z-10 space-y-3">
            <h2 className="text-xl font-bold leading-snug">
              {lang === 'ar' ? 'بوابة الدخول المؤسسية الموحدة' : 'Institutional Auction Access Portal'}
            </h2>
            <p className="text-xs text-slate-200 leading-relaxed">
              {lang === 'ar'
                ? 'نظام صلاحيات متعدد المستويات مع تحقق خادم معتمد، وحماية ضد تضارب المصالح، وتكامل مهيأ مع الهوية الرقمية UAE PASS.'
                : 'Server-enforced multi-tier RBAC, conflict-of-interest safeguards, MFA for administrators, and UAE PASS integration readiness.'}
            </p>
            <div className="pt-2 border-t border-white/15 text-[11px] text-slate-300">
              {lang === 'ar'
                ? 'جاهزية التكامل مع UAE PASS (يتطلب ترخيصاً خارجياً للتفعيل الحي)'
                : 'UAE PASS Ready (requires external OIDC licensing for production)'}
            </div>
          </div>
        </div>

        {/* Form Panel */}
        <div className="md:col-span-7 p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  mode === 'login' ? 'bg-[#20599E] text-white' : 'text-[#5A6B82] hover:bg-[#F5F7FA]'
                }`}
              >
                {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  mode === 'register' ? 'bg-[#20599E] text-white' : 'text-[#5A6B82] hover:bg-[#F5F7FA]'
                }`}
              >
                {lang === 'ar' ? 'حساب جديد' : 'Create Account'}
              </button>
              {adminClaimRequired && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('claim_admin');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                    mode === 'claim_admin' ? 'bg-[#42458A] text-white' : 'text-[#42458A] hover:bg-[#F5F7FA]'
                  }`}
                >
                  {lang === 'ar' ? 'إعداد المدير الأول' : 'Claim Admin'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLang}
                className="text-xs font-semibold text-[#20599E] px-2 py-1 border border-[#DCE4EC] rounded"
              >
                {lang === 'ar' ? 'EN' : 'عربي'}
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 text-[#5A6B82] hover:text-[#17243A]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {isStaticPreview && (
            <div className="mb-4 p-3 rounded-lg bg-[#EEF5FC] border border-[#C9DCF2] text-xs text-[#143566] leading-relaxed">
              {lang === 'ar'
                ? 'تنبيه: هذه النسخة منشورة ككتالوج ثابت للاستعراض. يتطلب تسجيل الدخول والمزايدة الحية تشغيل خادم المنصة.'
                : 'Note: This deployment is hosted as a static catalog showcase. Sign-in and live bidding require the active backend server.'}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'claim_admin' && (
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs text-[#334660] leading-relaxed">
                <div className="font-semibold text-[#17243A] mb-1 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#42458A]" />
                  <span>{lang === 'ar' ? 'إعداد كلمة مرور مدير النظام (لمرة واحدة)' : 'First-Run Super Admin Setup'}</span>
                </div>
                {lang === 'ar'
                  ? 'اختر كلمة مرور قوية (8 أحرف فأكثر) لحساب admin@saaed.ae. يمكن أيضاً ضبط متغير البيئة SAAED_ADMIN_PASSCODE.'
                  : 'Set an initial password (min 8 chars) for admin@saaed.ae. You may also configure SAAED_ADMIN_PASSCODE in Secrets.'}
              </div>
            )}

            {mode === 'reset_request' && (
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs text-[#334660] leading-relaxed">
                <div className="font-semibold text-[#17243A] mb-1 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#20599E]" />
                  <span>{lang === 'ar' ? 'استعادة الوصول وإعادة تعيين كلمة المرور' : 'Password Reset Request'}</span>
                </div>
                {lang === 'ar'
                  ? 'أدخل بريدك الإلكتروني المسجل لتسجيل طلب استعادة كلمة المرور في سجل التدقيق وإرسال رابط التحقق عند تفعيل مزود البريد المؤسسي.'
                  : 'Enter your registered email to record a verified password reset request.'}
              </div>
            )}

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#17243A] mb-1">
                    {lang === 'ar' ? 'الاسم الكامل (بالعربية)' : 'Full Name (Arabic)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullNameAr}
                    onChange={(e) => setFullNameAr(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#20599E]"
                    placeholder={lang === 'ar' ? 'محمد أحمد الكعبي' : 'Arabic name'}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#17243A] mb-1">
                    {lang === 'ar' ? 'الاسم الكامل (بالإنجليزية)' : 'Full Name (English)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullNameEn}
                    onChange={(e) => setFullNameEn(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#20599E]"
                    placeholder="Mohammed Al Kaabi"
                  />
                </div>
              </div>
            )}

            {mode !== 'claim_admin' && (
              <div>
                <label className="block text-xs font-semibold text-[#17243A] mb-1">
                  {lang === 'ar' ? 'البريد الإلكتروني' : 'Email Address'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#20599E]"
                  placeholder="name@company.ae"
                  dir="ltr"
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#17243A] mb-1">
                  {lang === 'ar' ? 'رقم الهاتف الإماراتي' : 'UAE Phone Number'}
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#20599E] font-numeric"
                  dir="ltr"
                />
              </div>
            )}

            {mode !== 'reset_request' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#17243A]">
                    {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset_request');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className="text-[11px] font-semibold text-[#20599E] hover:underline"
                    >
                      {lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg focus:outline-none focus:border-[#20599E]"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className={`absolute top-1/2 -translate-y-1/2 text-[#5A6B82] hover:text-[#17243A] ${
                      lang === 'ar' ? 'left-3' : 'right-3'
                    }`}
                    aria-label="Toggle password visibility"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mfaStep && mode === 'login' && (
              <div>
                <label className="block text-xs font-semibold text-[#17243A] mb-1">
                  {lang === 'ar' ? 'رمز التحقق متعدد العوامل MFA (6 أرقام)' : 'Admin MFA Verification Code (6 digits)'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3 py-2 text-sm border border-[#20599E] rounded-lg font-numeric"
                  placeholder="123456"
                  dir="ltr"
                />
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-[#982C37]/10 border border-[#982C37]/25 text-xs font-medium text-[#982C37]">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
                {successMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#20599E] hover:bg-[#194882] disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting
                ? lang === 'ar'
                  ? 'جاري التحقق...'
                  : 'Verifying...'
                : mode === 'reset_request'
                  ? lang === 'ar'
                    ? 'إرسال طلب إعادة التعيين'
                    : 'Request Password Reset'
                  : mode === 'login'
                    ? lang === 'ar'
                      ? 'تسجيل الدخول الآمن'
                      : 'Secure Sign In'
                    : mode === 'register'
                      ? lang === 'ar'
                        ? 'إنشاء الحساب'
                        : 'Register Account'
                      : lang === 'ar'
                        ? 'تفعيل حساب مدير النظام'
                        : 'Claim Super Admin'}
            </button>
          </form>

          {/* Instant Demo Role Access (Clearly separated & disclosed) */}
          {demoMode && (
            <div className="mt-6 pt-5 border-t border-[#DCE4EC]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#17243A] mb-2.5">
                <ShieldCheck className="w-4 h-4 text-[#168DC2]" />
                <span>
                  {lang === 'ar'
                    ? 'دخول فوري للتقييم المؤسسي (وضع Demo Sandbox)'
                    : 'Instant Institutional Evaluation Access (Demo Sandbox)'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { key: 'verified_bidder', ar: 'مزايد معتمد', en: 'Verified Bidder' },
                  { key: 'service_provider', ar: 'مقدم مركبات', en: 'Service Provider' },
                  { key: 'auction_supervisor', ar: 'مشرف مزادات', en: 'Auction Ops' },
                  { key: 'finance_officer', ar: 'المسؤول المالي', en: 'Finance Officer' },
                  { key: 'executive_readonly', ar: 'الإدارة التنفيذية', en: 'Executive View' },
                  { key: 'super_admin', ar: 'مدير النظام', en: 'Super Admin' },
                ].map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={async () => {
                      await switchDemoRole(r.key);
                      setAuthModalOpen(false);
                    }}
                    className="px-2.5 py-2 text-xs font-medium text-[#17243A] bg-[#F5F7FA] hover:bg-[#20599E] hover:text-white border border-[#DCE4EC] rounded-md transition-colors"
                  >
                    {r[lang]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
