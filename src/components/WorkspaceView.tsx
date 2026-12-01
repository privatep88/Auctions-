import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  FileText,
  Gavel,
  Heart,
  KeyRound,
  Printer,
  ShieldCheck,
  Truck,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { formatAED } from '../shared/money';
import { LOT_STATUS_LABELS, ROLE_LABELS, t } from '../shared/i18n';
import type {
  AutoBid,
  Bid,
  DepositRecord,
  DisputeTicket,
  Invoice,
  PaymentTransaction,
  User,
} from '../shared/types';
import { LotStatusIndicator } from './StatusIndicator';
import { SectionBanner } from './SectionBanner';

export const WorkspaceView: React.FC = () => {
  const {
    lang,
    currentUser,
    lots,
    apiFetch,
    setSelectedLotId,
    setAuthModalOpen,
    showNotice,
    refreshBootstrap,
    cancelAutoBid,
    demoMode,
  } = useAuction();

  const [tab, setTab] = useState<'overview' | 'favorites' | 'invoices' | 'deposits' | 'profile' | 'disputes'>('overview');
  const [data, setData] = useState<{
    bids: Bid[];
    autoBids: AutoBid[];
    invoices: Invoice[];
    deposits: DepositRecord[];
    disputes: DisputeTicket[];
    paymentTransactions?: PaymentTransaction[];
    heldDepositFils?: number;
  }>({ bids: [], autoBids: [], invoices: [], deposits: [], disputes: [], paymentTransactions: [], heldDepositFils: 0 });

  const [disputeSubject, setDisputeSubject] = useState('');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [disputeLotId, setDisputeLotId] = useState('');

  // Profile & KYC state
  const [profileForm, setProfileForm] = useState({
    fullNameAr: '',
    fullNameEn: '',
    phone: '',
    emirate: 'Abu Dhabi',
    address: '',
    bidAlerts: true,
    invoiceAlerts: true,
    marketingEmails: false,
  });
  const [kycForm, setKycForm] = useState({
    docType: 'emirates_id' as 'emirates_id' | 'passport' | 'trade_license',
    docNumber: '',
    expiryDate: '2028-12-31',
    companyName: '',
    notes: '',
  });

  // Deposit Top-Up & Limit Increase forms
  const [topupAed, setTopupAed] = useState('25000');
  const [topupRef, setTopupRef] = useState('');
  const [limitMult, setLimitMult] = useState(15);
  const [limitNotes, setLimitNotes] = useState('');

  // Sandbox Hosted Checkout modal state
  const [checkoutTx, setCheckoutTx] = useState<PaymentTransaction | null>(null);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);

  // After-Sales draft per invoice
  const [afterSalesDraft, setAfterSalesDraft] = useState<
    Record<string, { recoveryRequested: boolean; recoveryDestination: string; pickupDate: string; pickupSlot: string }>
  >({});

  const loadWorkspace = useCallback(async () => {
    if (!currentUser) return;
    const res = await apiFetch<typeof data>('/api/workspace/overview');
    if (res.ok && res.data) {
      setData(res.data);
    }
  }, [apiFetch, currentUser]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (currentUser) {
      setProfileForm({
        fullNameAr: currentUser.fullName.ar || '',
        fullNameEn: currentUser.fullName.en || '',
        phone: currentUser.phone || '',
        emirate: currentUser.emirate || 'Abu Dhabi',
        address: currentUser.address || '',
        bidAlerts: currentUser.notificationPrefs?.bidAlerts ?? true,
        invoiceAlerts: currentUser.notificationPrefs?.invoiceAlerts ?? true,
        marketingEmails: currentUser.notificationPrefs?.marketingEmails ?? false,
      });
      setLimitMult(Math.min(25, (currentUser.creditMultiplier || 10) + 5));
    }
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#20599E] mx-auto" />
          <h1 className="text-xl font-bold text-[#17243A]">
            {lang === 'ar' ? 'يرجى تسجيل الدخول للوصول إلى مساحتك' : 'Sign In to Access My Workspace'}
          </h1>
          <p className="text-sm text-[#5A6B82]">
            {lang === 'ar'
              ? 'تابع مفضلتك ومزايداتك النشطة وفواتيرك وتأمينك المالي وملف التحقق KYC من مكان واحد.'
              : 'Track favorites, active bids, invoices, KYC verification, and your security deposit in one workspace.'}
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#20599E] rounded-lg"
          >
            {t(lang, 'signIn')}
          </button>
        </div>
      </div>
    );
  }

  const favoriteLots = lots.filter((l) => currentUser.favorites.includes(l.id));
  const myActiveLots = lots.filter((l) =>
    data.bids.some((b) => b.lotId === l.id) || data.autoBids.some((ab) => ab.lotId === l.id)
  );
  const heldDepositFils = data.heldDepositFils ?? currentUser.heldDepositFils ?? 0;
  const availableDepositFils = Math.max(0, currentUser.depositFils - heldDepositFils);
  const creditLimitFils = currentUser.depositFils * (currentUser.creditMultiplier || 10);

  const handleActivateBidderDemo = async () => {
    const res = await apiFetch<{ user?: User; messageAr?: string; messageEn?: string }>(
      '/api/auth/activate-bidder-demo',
      { method: 'POST' }
    );
    if (res.ok) {
      await refreshBootstrap();
      await loadWorkspace();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تفعيل حساب المزايد التجريبي' : 'Sandbox Bidder Activated',
        lang === 'ar'
          ? 'تم تسجيل تأمين تجريبي بقيمة 50,000 AED ومنحك صلاحية المزايدة المعتمدة للتقييم.'
          : 'A 50,000 AED sandbox deposit was recorded and Verified Bidder access enabled.'
      );
    } else {
      showNotice(
        'error',
        lang === 'ar' ? 'يتطلب ربطاً خارجياً' : 'External Verification Required',
        lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || ''
      );
    }
  };

  const handleSubmitPayment = async (invoiceId: string) => {
    const res = await apiFetch<{ invoice?: Invoice; messageAr?: string; messageEn?: string }>(
      `/api/workspace/invoices/${invoiceId}/submit-payment`,
      { method: 'POST' }
    );
    if (res.ok) {
      await loadWorkspace();
      showNotice(
        'success',
        lang === 'ar' ? 'تم إرسال إشعار التحويل البنكي' : 'Wire Notice Submitted',
        lang === 'ar'
          ? 'تُعتمد الفاتورة ويُصدر إذن التسليم فور تحقق المسؤول المالي من الدفعة (لا تُسجل أي دفعة ناجحة دون تحقق).'
          : 'Invoice will be marked Paid and Release Order issued once the Finance Officer verifies receipt.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'تعذر الإجراء' : 'Action Failed', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const startSandboxCheckout = async (purpose: 'invoice_settlement' | 'security_deposit', invoiceId?: string, amountAed?: number) => {
    const idempotencyKey = `chk-${currentUser.id}-${purpose}-${invoiceId || amountAed}-${Date.now()}`;
    const res = await apiFetch<{ transaction?: PaymentTransaction; messageAr?: string; messageEn?: string }>(
      '/api/payments/checkout-session',
      {
        method: 'POST',
        body: JSON.stringify({ purpose, invoiceId, amountAed, idempotencyKey }),
      }
    );
    if (!res.ok || !res.data.transaction) {
      showNotice(
        'error',
        lang === 'ar' ? 'تعذر فتح جلسة الدفع التجريبية' : 'Checkout Session Failed',
        lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || ''
      );
      return;
    }
    setCheckoutTx(res.data.transaction);
  };

  const confirmSandboxCheckout = async () => {
    if (!checkoutTx) return;
    setCheckoutSubmitting(true);
    const res = await apiFetch<{
      transaction?: PaymentTransaction;
      invoice?: Invoice;
      messageAr?: string;
      messageEn?: string;
    }>('/api/payments/confirm-test', {
      method: 'POST',
      body: JSON.stringify({ transactionId: checkoutTx.id }),
    });
    setCheckoutSubmitting(false);
    if (!res.ok) {
      showNotice(
        'error',
        lang === 'ar' ? 'فشل تأكيد الدفع التجريبي' : 'Test Checkout Failed',
        lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || ''
      );
      return;
    }
    const receipt = res.data.transaction?.receiptNumber || '';
    const release = res.data.invoice?.releaseOrderCode || '';
    setCheckoutTx(null);
    await refreshBootstrap();
    await loadWorkspace();
    showNotice(
      'success',
      lang === 'ar' ? 'تم تأكيد الدفع التجريبي بنجاح (Sandbox)' : 'Sandbox Test Payment Confirmed',
      lang === 'ar'
        ? `رقم الإيصال التجريبي: ${receipt}${release ? ` · إذن التسليم: ${release}` : ''}`
        : `Test Receipt: ${receipt}${release ? ` · Release Order: ${release}` : ''}`
    );
  };

  const handleSaveAfterSales = async (inv: Invoice) => {
    const d = afterSalesDraft[inv.id] || {
      recoveryRequested: inv.afterSales?.recoveryRequested || false,
      recoveryDestination: inv.afterSales?.recoveryDestination || '',
      pickupDate: inv.afterSales?.pickupDate || '',
      pickupSlot: inv.afterSales?.pickupSlot || '10:00 - 12:00',
    };
    const res = await apiFetch<{ invoice?: Invoice; messageAr?: string; messageEn?: string }>(
      `/api/workspace/invoices/${inv.id}/after-sales`,
      { method: 'POST', body: JSON.stringify(d) }
    );
    if (res.ok) {
      await loadWorkspace();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تحديث جدول التسليم والنقل' : 'Delivery & Recovery Scheduled',
        lang === 'ar' ? 'تم تسجيل موعد الاستلام ومتابعة نقل الملكية.' : 'Pickup slot and recovery request recorded.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleTopupRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(
      '/api/workspace/deposits/request-topup',
      {
        method: 'POST',
        body: JSON.stringify({ amountAed: Number(topupAed), reference: topupRef }),
      }
    );
    if (res.ok) {
      setTopupRef('');
      await loadWorkspace();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تقديم طلب تعزيز التأمين' : 'Deposit Top-Up Request Submitted',
        lang === 'ar' ? 'أُحيل الطلب للمسؤول المالي للمراجعة والاعتماد.' : 'Your top-up request is queued for Finance review.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleLimitIncrease = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(
      '/api/workspace/deposits/request-limit-increase',
      {
        method: 'POST',
        body: JSON.stringify({ requestedMultiplier: Number(limitMult), notes: limitNotes }),
      }
    );
    if (res.ok) {
      setLimitNotes('');
      await loadWorkspace();
      showNotice(
        'success',
        lang === 'ar' ? 'تم إرسال طلب رفع الحد الائتماني' : 'Credit Limit Increase Requested',
        lang === 'ar' ? 'سيتم مراجعة طلب رفع المضاعف من قِبل الإدارة المالية.' : 'Your multiplier increase request has been queued.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'غير متاح' : 'Validation Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleRefundRequest = async () => {
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(
      '/api/workspace/deposits/request-refund',
      { method: 'POST' }
    );
    if (res.ok) {
      await loadWorkspace();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تقديم طلب استرداد التأمين' : 'Deposit Refund Requested',
        lang === 'ar'
          ? 'تم إرسال طلبك للمركز المالي للمراجعة والاعتماد.'
          : 'Your deposit refund request has been queued for Finance review.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'تعذر طلب الاسترداد' : 'Refund Blocked', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ user?: User; messageAr?: string; messageEn?: string }>(
      '/api/workspace/profile',
      {
        method: 'PUT',
        body: JSON.stringify({
          fullNameAr: profileForm.fullNameAr,
          fullNameEn: profileForm.fullNameEn,
          phone: profileForm.phone,
          emirate: profileForm.emirate,
          address: profileForm.address,
          notificationPrefs: {
            bidAlerts: profileForm.bidAlerts,
            invoiceAlerts: profileForm.invoiceAlerts,
            marketingEmails: profileForm.marketingEmails,
          },
        }),
      }
    );
    if (res.ok) {
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تحديث الملف الشخصي' : 'Profile Updated',
        lang === 'ar' ? 'تم حفظ بيانات الحساب وتفضيلات الإشعارات.' : 'Account details and notification preferences saved.'
      );
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ user?: User; messageAr?: string; messageEn?: string }>(
      '/api/workspace/kyc',
      { method: 'POST', body: JSON.stringify(kycForm) }
    );
    if (res.ok) {
      setKycForm((f) => ({ ...f, docNumber: '', notes: '' }));
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم إرسال وثائق KYC للمراجعة' : 'KYC Documents Submitted',
        lang === 'ar'
          ? 'أُحيلت الوثائق للإدارة للمراجعة والاعتماد (يُحفظ الرقم بصيغة مقنعة فقط).'
          : 'Your verification documents are queued for compliance review (stored masked).'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'بيانات غير مكتملة' : 'Validation Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleRequestPasswordReset = async () => {
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>('/api/auth/request-password-reset', {
      method: 'POST',
      body: JSON.stringify({ email: currentUser.email }),
    });
    showNotice(
      res.ok ? 'success' : 'error',
      lang === 'ar' ? 'طلب إعادة تعيين كلمة المرور' : 'Password Reset Request',
      lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || ''
    );
  };

  const handleFileDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>('/api/disputes', {
      method: 'POST',
      body: JSON.stringify({
        lotId: disputeLotId || undefined,
        subject: disputeSubject,
        details: disputeDetails,
      }),
    });
    if (res.ok) {
      setDisputeSubject('');
      setDisputeDetails('');
      setDisputeLotId('');
      await loadWorkspace();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تسجيل الاعتراض رسمياً' : 'Compliance Objection Recorded',
        lang === 'ar'
          ? 'تم حفظ الشكوى في سجل التدقيق وإحالتها لفريق الحوكمة وخدمة العملاء.'
          : 'Your objection has been logged in the audit trail for governance review.'
      );
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-6 pb-24 space-y-5">
      <SectionBanner
        image="showroom"
        eyebrowAr={`${ROLE_LABELS[currentUser.primaryRole].ar} · ${currentUser.bidderCode}`}
        eyebrowEn={`${ROLE_LABELS[currentUser.primaryRole].en} · ${currentUser.bidderCode}`}
        titleAr={`مساحة المزادات الخاصة — ${currentUser.fullName.ar}`}
        titleEn={`My Auction Workspace — ${currentUser.fullName.en}`}
        subtitleAr="تتبع المزايدات النشطة، المركبات المفضلة، الفواتير، أوامر الإفراج، والتأمين المالي، وتوثيق الهوية KYC."
        subtitleEn="Track active bids, watchlist favorites, invoices, release orders, KYC verification, and security deposits."
        icon={<Gavel className="w-4 h-4" />}
      />

      {/* User Summary Header */}
      <div className="saaed-card rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="text-xs font-bold text-[#163A70]">
            {ROLE_LABELS[currentUser.primaryRole][lang]} · <span className="font-numeric text-[#9E1F32]">{currentUser.bidderCode}</span>
          </div>
          <h2 className="text-xl font-bold text-[#142642] mt-1">{currentUser.fullName[lang]}</h2>
          <div className="text-xs text-[#5A6B82] mt-1 flex flex-wrap gap-x-3 gap-y-1">
            <span>{currentUser.email}</span>
            <span>·</span>
            <span className="font-numeric">{currentUser.phone}</span>
            <span>·</span>
            <span>
              KYC:{' '}
              <strong className={currentUser.kycStatus === 'verified' ? 'text-[#15803D]' : currentUser.kycStatus === 'rejected' ? 'text-[#982C37]' : 'text-[#B45309]'}>
                {currentUser.kycStatus}
              </strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t lg:border-t-0 pt-4 lg:pt-0 border-[#EDF2F7]">
          <div>
            <div className="text-xs text-[#5A6B82]">{lang === 'ar' ? 'إجمالي التأمين' : 'Total Deposit'}</div>
            <div className="text-base font-bold text-[#17243A] font-numeric">{formatAED(currentUser.depositFils)}</div>
          </div>
          <div>
            <div className="text-xs text-[#5A6B82]">{lang === 'ar' ? 'المتاح للسحب' : 'Available'}</div>
            <div className="text-base font-bold text-[#15803D] font-numeric">{formatAED(availableDepositFils)}</div>
          </div>
          <div>
            <div className="text-xs text-[#5A6B82]">{lang === 'ar' ? 'الحد الائتماني' : 'Bidding Limit'}</div>
            <div className="text-base font-bold text-[#20599E] font-numeric">{formatAED(creditLimitFils)}</div>
          </div>
          <div className="flex items-center">
            {!currentUser.roles.includes('verified_bidder') && demoMode && (
              <button
                type="button"
                onClick={handleActivateBidderDemo}
                className="w-full px-3.5 py-2 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg whitespace-nowrap"
              >
                {lang === 'ar' ? 'تفعيل المزايدة (تجريبي)' : 'Activate Bidder (Sandbox)'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Workspace Navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#DCE4EC] rounded-lg overflow-x-auto w-fit max-w-full">
        {(
          [
            ['overview', lang === 'ar' ? 'مزايداتي النشطة' : 'My Bids & Auto-Bids'],
            ['favorites', `${t(lang, 'favorite')} (${favoriteLots.length})`],
            ['invoices', `${lang === 'ar' ? 'الفواتير والاستلام' : 'Invoices & Delivery'} (${data.invoices.length})`],
            ['deposits', lang === 'ar' ? 'التأمين والحد الائتماني' : 'Deposits & Credit'],
            ['profile', lang === 'ar' ? 'الملف الشخصي وKYC' : 'Profile & KYC'],
            ['disputes', lang === 'ar' ? 'الاعتراضات والشكاوى' : 'Objections & Disputes'],
          ] as [typeof tab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
              tab === k ? 'bg-[#20599E] text-white' : 'text-[#334660] hover:bg-[#F5F7FA]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Active Bids */}
      {tab === 'overview' && (
        <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EDF2F7] flex items-center justify-between">
            <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
              <Gavel className="w-4 h-4 text-[#20599E]" />
              <span>{lang === 'ar' ? 'المركبات التي شاركت بالمزايدة عليها' : 'Participated Lots & Bidding Status'}</span>
            </h2>
          </div>
          {myActiveLots.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5A6B82]">
              {lang === 'ar' ? 'لم تشارك في أي مزايدة بعد.' : 'You have not placed any bids yet.'}
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2F7]">
              {myActiveLots.map((lot) => {
                const isLeading = lot.highestBidderId === currentUser.id;
                const auto = data.autoBids.find((ab) => ab.lotId === lot.id);
                return (
                  <div key={lot.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5 text-xs">
                        <LotStatusIndicator status={lot.status} lang={lang} />
                        <span className="font-numeric text-[#5A6B82]">{lot.vehicle.lotNumber}</span>
                        <span className={`font-bold ${isLeading ? 'text-[#15803D]' : 'text-[#982C37]'}`}>
                          {isLeading
                            ? lang === 'ar'
                              ? 'أنت أعلى مزايد'
                              : 'Leading Bidder'
                            : lang === 'ar'
                              ? 'تم تجاوز عرضك'
                              : 'Outbid'}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#17243A] mt-1">
                        {lot.vehicle.year} {lot.vehicle.make} {lot.vehicle.model}
                      </div>
                      {auto && (
                        <div className="flex items-center gap-3 text-xs text-[#42458A] mt-0.5 font-numeric">
                          <span>
                            {lang === 'ar' ? 'سقف المزايدة التلقائية:' : 'Active Auto-Bid Ceiling:'}{' '}
                            {formatAED(auto.maxAmountFils)}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await cancelAutoBid(lot.id);
                              await loadWorkspace();
                            }}
                            className="text-[11px] font-bold text-[#982C37] hover:underline"
                          >
                            {t(lang, 'cancelAutoBid')}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-end">
                        <div className="text-[11px] text-[#5A6B82]">{t(lang, 'currentBid')}</div>
                        <div className="text-base font-bold text-[#20599E] font-numeric">
                          {formatAED(lot.currentBidFils)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedLotId(lot.id)}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#20599E] rounded-lg whitespace-nowrap"
                      >
                        {t(lang, 'viewDetails')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Favorites */}
      {tab === 'favorites' && (
        <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EDF2F7] font-bold text-base text-[#17243A] flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#982C37]" />
            <span>{t(lang, 'favorite')}</span>
          </div>
          {favoriteLots.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5A6B82]">
              {lang === 'ar' ? 'قائمة المفضلة فارغة حالياً.' : 'No favorite vehicles saved yet.'}
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2F7]">
              {favoriteLots.map((lot) => (
                <div key={lot.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#5A6B82] font-numeric">
                      {lot.vehicle.lotNumber} · {LOT_STATUS_LABELS[lot.status][lang]}
                    </div>
                    <div className="text-sm font-bold text-[#17243A]">
                      {lot.vehicle.year} {lot.vehicle.make} {lot.vehicle.model}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-numeric font-bold text-[#20599E]">{formatAED(lot.currentBidFils)}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedLotId(lot.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#20599E] border border-[#DCE4EC] rounded-lg"
                    >
                      {t(lang, 'viewDetails')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Invoices, Sandbox Checkout & After-Sales Delivery */}
      {tab === 'invoices' && (
        <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EDF2F7] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#20599E]" />
              <span>{lang === 'ar' ? 'الفواتير ومستندات الاستلام وما بعد البيع' : 'Invoices, Checkout & Post-Sale Handover'}</span>
            </h2>
            <span className="text-xs text-[#5A6B82]">
              {lang === 'ar'
                ? 'لا يتم تخزين أي بيانات بطاقات بنكية؛ بوابة الدفع في وضع Sandbox Test Mode للتقييم فقط.'
                : 'Zero card data stored; Hosted Checkout runs strictly in Sandbox Test Mode.'}
            </span>
          </div>
          {data.invoices.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5A6B82]">
              {lang === 'ar' ? 'لا توجد فواتير صادرة على حسابك حتى الآن.' : 'No invoices issued yet.'}
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2F7]">
              {data.invoices.map((inv) => {
                const draft = afterSalesDraft[inv.id] || {
                  recoveryRequested: inv.afterSales?.recoveryRequested || false,
                  recoveryDestination: inv.afterSales?.recoveryDestination || '',
                  pickupDate: inv.afterSales?.pickupDate || '',
                  pickupSlot: inv.afterSales?.pickupSlot || '10:00 - 12:00',
                };
                return (
                  <div key={inv.id} className="p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="font-numeric font-bold text-[#20599E]">{inv.invoiceNumber}</span>
                          {inv.receiptNumber && (
                            <span className="font-numeric text-[#5A6B82]">Receipt: {inv.receiptNumber}</span>
                          )}
                          <span
                            className={`font-semibold ${
                              inv.status === 'paid'
                                ? 'text-[#15803D]'
                                : inv.status === 'verification_pending'
                                  ? 'text-[#B45309]'
                                  : 'text-[#982C37]'
                            }`}
                          >
                            {inv.status === 'paid'
                              ? lang === 'ar'
                                ? 'مدفوعة ومعتمدة'
                                : 'Paid & Verified'
                              : inv.status === 'verification_pending'
                                ? lang === 'ar'
                                  ? 'بانتظار التحقق المالي'
                                  : 'Pending Finance Verification'
                                : lang === 'ar'
                                  ? 'مستحقة السداد'
                                  : 'Payment Due'}
                          </span>
                        </div>
                        <div className="text-xs text-[#5A6B82] flex flex-wrap gap-x-4 gap-y-1 font-numeric">
                          <span>Hammer: {formatAED(inv.hammerPriceFils)}</span>
                          <span>Fees: {formatAED(inv.platformFeeFils + inv.adminFeeFils + inv.forkliftFeeFils + inv.transportFeeFils)}</span>
                          <span>VAT: {formatAED(inv.vatFils, true)}</span>
                          <span className="font-bold text-[#17243A]">Total: {formatAED(inv.totalDueFils, true)}</span>
                        </div>
                        {inv.releaseOrderCode && (
                          <div className="text-xs font-semibold text-[#15803D] flex flex-wrap items-center gap-3 pt-1">
                            <span className="inline-flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>
                                {lang === 'ar' ? 'إذن التسليم المعتمد:' : 'Authorized Release Order:'}{' '}
                                <span className="font-numeric">{inv.releaseOrderCode}</span>
                              </span>
                            </span>
                            {inv.afterSales?.ownershipTransferStatus && (
                              <span className="text-[#20599E]">
                                · {lang === 'ar' ? 'نقل الملكية:' : 'Ownership Transfer:'} {inv.afterSales.ownershipTransferStatus}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {(inv.status === 'pending_payment' || inv.status === 'overdue') && (
                          <>
                            {demoMode && (
                              <button
                                type="button"
                                onClick={() => startSandboxCheckout('invoice_settlement', inv.id)}
                                className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg inline-flex items-center gap-1.5"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>{lang === 'ar' ? 'سداد إلكتروني (اختبار)' : 'Pay Online (Test Mode)'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSubmitPayment(inv.id)}
                              className="px-4 py-2 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg"
                            >
                              {lang === 'ar' ? 'إرسال إشعار تحويل بنكي' : 'Submit Wire Notice'}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="px-3 py-2 text-xs font-semibold text-[#334660] border border-[#DCE4EC] rounded-lg inline-flex items-center gap-1.5"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'طباعة الفاتورة / الإيصال' : 'Print Invoice'}</span>
                        </button>
                      </div>
                    </div>

                    {/* After-Sales Pickup & Recovery Scheduler for Paid Invoices */}
                    {inv.status === 'paid' && (
                      <div className="p-4 rounded-xl bg-[#F5F7FA] border border-[#DCE4EC] space-y-3 text-xs">
                        <div className="font-bold text-[#17243A] flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Truck className="w-4 h-4 text-[#20599E]" />
                            <span>{lang === 'ar' ? 'جدولة استلام المركبة أو طلب النقل (الريكفري)' : 'After-Sales Yard Pickup & Recovery Transport'}</span>
                          </span>
                          <span className="text-[11px] font-numeric text-[#5A6B82]">
                            {lang === 'ar' ? 'حالة النقل:' : 'Recovery:'} {inv.afterSales?.recoveryStatus || 'none'}
                            {inv.afterSales?.deliveryProofRef ? ` · Proof: ${inv.afterSales.deliveryProofRef}` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                          <div>
                            <label className="block font-semibold mb-1">{lang === 'ar' ? 'تاريخ الاستلام' : 'Pickup Date'}</label>
                            <input
                              type="date"
                              value={draft.pickupDate}
                              onChange={(e) =>
                                setAfterSalesDraft((prev) => ({
                                  ...prev,
                                  [inv.id]: { ...draft, pickupDate: e.target.value },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-[#DCE4EC] rounded-lg font-numeric"
                              dir="ltr"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold mb-1">{lang === 'ar' ? 'الفترة الزمنية' : 'Time Slot'}</label>
                            <select
                              value={draft.pickupSlot}
                              onChange={(e) =>
                                setAfterSalesDraft((prev) => ({
                                  ...prev,
                                  [inv.id]: { ...draft, pickupSlot: e.target.value },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-[#DCE4EC] rounded-lg"
                            >
                              <option value="09:00 - 11:00">09:00 - 11:00</option>
                              <option value="10:00 - 12:00">10:00 - 12:00</option>
                              <option value="14:00 - 16:00">14:00 - 16:00</option>
                            </select>
                          </div>
                          <div>
                            <label className="flex items-center gap-1.5 font-semibold mb-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={draft.recoveryRequested}
                                onChange={(e) =>
                                  setAfterSalesDraft((prev) => ({
                                    ...prev,
                                    [inv.id]: { ...draft, recoveryRequested: e.target.checked },
                                  }))
                                }
                              />
                              <span>{lang === 'ar' ? 'طلب شحن ريكفري' : 'Request Recovery Truck'}</span>
                            </label>
                            <input
                              type="text"
                              disabled={!draft.recoveryRequested}
                              value={draft.recoveryDestination}
                              onChange={(e) =>
                                setAfterSalesDraft((prev) => ({
                                  ...prev,
                                  [inv.id]: { ...draft, recoveryDestination: e.target.value },
                                }))
                              }
                              placeholder={lang === 'ar' ? 'عنوان الوجهة في الإمارات' : 'UAE delivery destination'}
                              className="w-full px-2.5 py-1.5 bg-white border border-[#DCE4EC] rounded-lg disabled:opacity-50"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSaveAfterSales(inv)}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg"
                          >
                            {lang === 'ar' ? 'حفظ موعد الاستلام' : 'Save Handover Plan'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Deposits & Credit Limit */}
      {tab === 'deposits' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top-up & Sandbox Deposit */}
            <form onSubmit={handleTopupRequest} className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#20599E]" />
                  <span>{lang === 'ar' ? 'تعزيز التأمين المالي (الضمان)' : 'Deposit Top-Up & Guarantee'}</span>
                </h2>
                {demoMode && (
                  <button
                    type="button"
                    onClick={() => startSandboxCheckout('security_deposit', undefined, Number(topupAed) || 10000)}
                    className="px-3 py-1.5 text-[11px] font-bold text-white bg-[#15803D] rounded-lg inline-flex items-center gap-1"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'إيداع فوري (اختبار)' : 'Instant Top-Up (Test)'}</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{lang === 'ar' ? 'المبلغ (AED)' : 'Amount (AED)'}</label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    required
                    value={topupAed}
                    onChange={(e) => setTopupAed(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{lang === 'ar' ? 'رقم مرجع التحويل' : 'Wire Reference'}</label>
                  <input
                    type="text"
                    value={topupRef}
                    onChange={(e) => setTopupRef(e.target.value)}
                    placeholder="IBAN-REF-2026"
                    className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                    dir="ltr"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg"
              >
                {lang === 'ar' ? 'تقديم طلب تعزيز التأمين للمراجعة المالية' : 'Submit Top-Up Request for Finance Review'}
              </button>
            </form>

            {/* Limit Increase & Refund */}
            <form onSubmit={handleLimitIncrease} className="bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#17243A]">
                  {lang === 'ar' ? 'طلب رفع حد المزايدة أو الاسترداد' : 'Credit Limit Increase & Refund'}
                </h2>
                <button
                  type="button"
                  onClick={handleRefundRequest}
                  className="px-3 py-1.5 text-[11px] font-semibold text-[#982C37] border border-[#982C37]/40 rounded-lg hover:bg-[#982C37]/5"
                >
                  {lang === 'ar' ? 'طلب استرداد المتاح' : 'Request Available Refund'}
                </button>
              </div>
              <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] flex flex-wrap justify-between gap-2 font-numeric">
                <span>
                  {lang === 'ar' ? 'المحجوز:' : 'Held:'} <strong>{formatAED(heldDepositFils)}</strong>
                </span>
                <span>
                  {lang === 'ar' ? 'المتاح:' : 'Available:'} <strong className="text-[#15803D]">{formatAED(availableDepositFils)}</strong>
                </span>
                <span>
                  {lang === 'ar' ? 'المضاعف:' : 'Multiplier:'} <strong>{currentUser.creditMultiplier}x</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{lang === 'ar' ? 'المضاعف المطلوب (حتى 25x)' : 'Requested Multiplier'}</label>
                  <input
                    type="number"
                    min={(currentUser.creditMultiplier || 10) + 1}
                    max={25}
                    value={limitMult}
                    onChange={(e) => setLimitMult(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{lang === 'ar' ? 'ملاحظات الملاءة المالية' : 'Justification Notes'}</label>
                  <input
                    type="text"
                    value={limitNotes}
                    onChange={(e) => setLimitNotes(e.target.value)}
                    placeholder={lang === 'ar' ? 'توسع أسطول الشركة...' : 'Commercial fleet buyer...'}
                    className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 text-xs font-semibold text-[#20599E] border border-[#20599E] hover:bg-[#20599E]/5 rounded-lg"
              >
                {lang === 'ar' ? 'إرسال طلب رفع المضاعف الائتماني' : 'Request Credit Multiplier Increase'}
              </button>
            </form>
          </div>

          <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#17243A]">
              {lang === 'ar' ? 'سجل حركات التأمين المالي والدفع' : 'Security Deposit & Payment Transaction Ledger'}
            </h3>
            <div className="divide-y divide-[#EDF2F7] text-xs">
              {data.deposits.length === 0 ? (
                <div className="py-6 text-center text-[#5A6B82]">
                  {lang === 'ar' ? 'لا توجد حركات تأمين مسجلة.' : 'No deposit records found.'}
                </div>
              ) : (
                data.deposits.map((d) => (
                  <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-numeric font-bold text-[#17243A]">{d.reference}</span>
                      <span className="mx-2 text-[#5A6B82]">·</span>
                      <span>{d.type}</span>
                      {d.reason && <span className="ms-2 text-[#982C37]">({d.reason})</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-numeric font-bold text-[#20599E]">{formatAED(d.amountFils)}</span>
                      <span className="text-[#5A6B82]">{d.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Profile & KYC Verification */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveProfile} className="lg:col-span-6 bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#17243A]">
                {lang === 'ar' ? 'إعدادات الحساب والتنبيهات' : 'Account Profile & Alerts'}
              </h2>
              <button
                type="button"
                onClick={handleRequestPasswordReset}
                className="px-3 py-1.5 text-[11px] font-semibold text-[#20599E] border border-[#DCE4EC] rounded-lg inline-flex items-center gap-1"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'طلب تغيير كلمة المرور' : 'Request Password Reset'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'الاسم (عربي)' : 'Full Name (AR)'}</label>
                <input
                  value={profileForm.fullNameAr}
                  onChange={(e) => setProfileForm({ ...profileForm, fullNameAr: e.target.value })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'الاسم (إنجليزي)' : 'Full Name (EN)'}</label>
                <input
                  value={profileForm.fullNameEn}
                  onChange={(e) => setProfileForm({ ...profileForm, fullNameEn: e.target.value })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'رقم الهاتف' : 'Phone'}</label>
                <input
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'الإمارة' : 'Emirate'}</label>
                <select
                  value={profileForm.emirate}
                  onChange={(e) => setProfileForm({ ...profileForm, emirate: e.target.value })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                >
                  <option value="Abu Dhabi">Abu Dhabi</option>
                  <option value="Dubai">Dubai</option>
                  <option value="Sharjah">Sharjah</option>
                  <option value="Al Ain">Al Ain</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'العنوان الوطني / البريدي' : 'Address'}</label>
                <input
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                />
              </div>
            </div>
            <div className="space-y-2 pt-2 border-t border-[#EDF2F7]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profileForm.bidAlerts}
                  onChange={(e) => setProfileForm({ ...profileForm, bidAlerts: e.target.checked })}
                />
                <span>{lang === 'ar' ? 'تنبيهات المزايدة اللحظية وتجاوز العرض' : 'Outbid & live auction alerts'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profileForm.invoiceAlerts}
                  onChange={(e) => setProfileForm({ ...profileForm, invoiceAlerts: e.target.checked })}
                />
                <span>{lang === 'ar' ? 'تنبيهات الفواتير وإصدار أذون التسليم' : 'Invoice & release order notifications'}</span>
              </label>
            </div>
            <button type="submit" className="w-full py-2.5 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg">
              {lang === 'ar' ? 'حفظ إعدادات الملف الشخصي' : 'Save Profile Settings'}
            </button>
          </form>

          <form onSubmit={handleSubmitKyc} className="lg:col-span-6 bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#20599E]" />
                <span>{lang === 'ar' ? 'توثيق الهوية والاعتماد (KYC)' : 'Identity & Trade License KYC'}</span>
              </h2>
              <span
                className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                  currentUser.kycStatus === 'verified'
                    ? 'bg-emerald-50 text-emerald-700'
                    : currentUser.kycStatus === 'rejected'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-amber-50 text-amber-800'
                }`}
              >
                {currentUser.kycStatus}
              </span>
            </div>

            {currentUser.kycSubmission && (
              <div className="p-3 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] space-y-1">
                <div className="font-semibold text-[#17243A]">
                  {currentUser.kycSubmission.docType} · <span className="font-numeric">{currentUser.kycSubmission.docNumberMasked}</span>
                </div>
                <div className="text-[#5A6B82] font-numeric">
                  Expires: {currentUser.kycSubmission.expiryDate}
                </div>
                {currentUser.kycSubmission.rejectionReason && (
                  <div className="text-[#982C37] font-semibold">{currentUser.kycSubmission.rejectionReason}</div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'نوع الوثيقة' : 'Document Type'}</label>
                <select
                  value={kycForm.docType}
                  onChange={(e) => setKycForm({ ...kycForm, docType: e.target.value as typeof kycForm.docType })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                >
                  <option value="emirates_id">{lang === 'ar' ? 'الهوية الإماراتية' : 'Emirates ID'}</option>
                  <option value="passport">{lang === 'ar' ? 'جواز السفر' : 'Passport'}</option>
                  <option value="trade_license">{lang === 'ar' ? 'رخصة تجارية' : 'UAE Trade License'}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'تاريخ الانتهاء' : 'Expiry Date'}</label>
                <input
                  type="date"
                  required
                  value={kycForm.expiryDate}
                  onChange={(e) => setKycForm({ ...kycForm, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'رقم الوثيقة (يُحفظ مقنعاً)' : 'Document Number (Stored Masked)'}</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={kycForm.docNumber}
                  onChange={(e) => setKycForm({ ...kycForm, docNumber: e.target.value })}
                  placeholder="784-1990-XXXXXXX-1"
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'اسم الشركة (اختياري)' : 'Company Name (Optional)'}</label>
                <input
                  type="text"
                  value={kycForm.companyName}
                  onChange={(e) => setKycForm({ ...kycForm, companyName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                />
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg">
              {lang === 'ar' ? 'إرسال وثائق التوثيق للمراجعة' : 'Submit KYC Verification'}
            </button>
          </form>
        </div>
      )}

      {/* Tab 6: Governance Objections & Disputes */}
      {tab === 'disputes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleFileDispute} className="lg:col-span-5 bg-white border border-[#DCE4EC] rounded-xl p-5 space-y-4">
            <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#982C37]" />
              <span>{lang === 'ar' ? 'تقديم اعتراض أو شكوى نظامية' : 'File Compliance Objection / Dispute'}</span>
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#17243A] mb-1">
                {lang === 'ar' ? 'رقم اللوت (اختياري)' : 'Related Lot (Optional)'}
              </label>
              <select
                value={disputeLotId}
                onChange={(e) => setDisputeLotId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg"
              >
                <option value="">{lang === 'ar' ? 'عام' : 'General'}</option>
                {lots.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.vehicle.lotNumber} — {l.vehicle.make} {l.vehicle.model}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17243A] mb-1">
                {lang === 'ar' ? 'موضوع الاعتراض' : 'Subject'}
              </label>
              <input
                type="text"
                required
                value={disputeSubject}
                onChange={(e) => setDisputeSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17243A] mb-1">
                {lang === 'ar' ? 'التفاصيل والمستندات المرجعية' : 'Details & Reference Notes'}
              </label>
              <textarea
                rows={4}
                required
                value={disputeDetails}
                onChange={(e) => setDisputeDetails(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#DCE4EC] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg"
            >
              {lang === 'ar' ? 'تسجيل الاعتراض' : 'Submit Objection'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#DCE4EC] rounded-xl p-5">
            <h3 className="text-base font-bold text-[#17243A] mb-4">
              {lang === 'ar' ? 'سجل الاعتراضات المقدمة' : 'Filed Objections History'}
            </h3>
            {data.disputes.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#5A6B82]">
                {lang === 'ar' ? 'لا توجد اعتراضات مسجلة.' : 'No disputes filed.'}
              </div>
            ) : (
              <div className="divide-y divide-[#EDF2F7] text-xs">
                {data.disputes.map((d) => (
                  <div key={d.id} className="py-3">
                    <div className="flex justify-between font-bold text-[#17243A]">
                      <span>{d.subject}</span>
                      <span className="text-[#20599E]">{d.status}</span>
                    </div>
                    <p className="text-[#5A6B82] mt-1">{d.details}</p>
                    <div className="text-[11px] text-[#8395AB] mt-1 font-numeric">
                      {new Date(d.createdAt).toLocaleString('en-GB')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sandbox Hosted Checkout Modal */}
      {checkoutTx && (
        <div className="fixed inset-0 z-50 bg-[#17243A]/70 backdrop-blur-xs flex items-center justify-center p-4 no-print" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#DCE4EC] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EDF2F7]">
              <div className="flex items-center gap-2 font-bold text-[#17243A] text-sm">
                <CreditCard className="w-4 h-4 text-[#20599E]" />
                <span>{checkoutTx.gatewayName}</span>
              </div>
              <button type="button" onClick={() => setCheckoutTx(null)} className="text-[#5A6B82] hover:text-[#17243A]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900">
              {lang === 'ar'
                ? 'وضع الاختبار التجريبي (Sandbox Test Mode): لا يتم خصم أي مبالغ حقيقية ولا يتم إدخال أو تخزين أي أرقام بطاقات بنكية.'
                : 'SANDBOX TEST MODE: No real funds are charged and zero card details are collected or stored.'}
            </div>

            <div className="p-4 rounded-xl bg-[#F5F7FA] border border-[#DCE4EC] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5A6B82]">{lang === 'ar' ? 'رقم الجلسة:' : 'Session ID:'}</span>
                <span className="font-numeric font-semibold">{checkoutTx.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A6B82]">{lang === 'ar' ? 'الغرض:' : 'Purpose:'}</span>
                <span className="font-semibold">{checkoutTx.purpose}</span>
              </div>
              <div className="flex justify-between text-sm pt-2 border-t border-[#DCE4EC]">
                <span className="font-bold text-[#17243A]">{lang === 'ar' ? 'المبلغ المستحق:' : 'Amount:'}</span>
                <span className="font-numeric font-extrabold text-[#20599E]">{formatAED(checkoutTx.amountFils, true)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCheckoutTx(null)}
                className="flex-1 py-2.5 text-xs font-semibold text-[#334660] border border-[#DCE4EC] rounded-lg"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={checkoutSubmitting}
                onClick={confirmSandboxCheckout}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-50 rounded-lg"
              >
                {checkoutSubmitting ? '...' : lang === 'ar' ? 'تأكيد السداد التجريبي' : 'Confirm Test Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
