import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Lock, Save, Truck, Wallet } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { aedToFils, formatAED } from '../shared/money';
import type { DepositRecord, FeeRule, Invoice } from '../shared/types';
import { SectionBanner } from './SectionBanner';

export const FinanceCenterView: React.FC = () => {
  const { lang, currentUser, hasPermission, apiFetch, showNotice, refreshBootstrap } = useAuction();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [rules, setRules] = useState<FeeRule[]>([]);
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  const loadFinance = useCallback(async () => {
    if (!hasPermission('manage_finance')) return;
    const [adminRes, execRes] = await Promise.all([
      apiFetch<{ invoices: Invoice[]; deposits: DepositRecord[]; feeRules: FeeRule[] }>('/api/admin/overview'),
      apiFetch<{ analytics: { financeSummary: Record<string, number> } }>('/api/executive/analytics'),
    ]);
    if (adminRes.ok && adminRes.data) {
      setInvoices(adminRes.data.invoices);
      setDeposits(adminRes.data.deposits);
      setRules(adminRes.data.feeRules);
    }
    if (execRes.ok && execRes.data?.analytics) {
      setSummary(execRes.data.analytics.financeSummary);
    }
  }, [apiFetch, hasPermission]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  if (!currentUser || !hasPermission('manage_finance')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 space-y-3">
          <Lock className="w-10 h-10 text-[#982C37] mx-auto" />
          <h1 className="text-lg font-bold text-[#17243A]">
            {lang === 'ar' ? 'المركز المالي مقيد بالمسؤول المالي ومدير النظام' : 'Finance Center Restricted'}
          </h1>
        </div>
      </div>
    );
  }

  const verifyPayment = async (invoiceId: string) => {
    const res = await apiFetch(`/api/finance/invoices/${invoiceId}/verify-payment`, { method: 'POST' });
    if (res.ok) {
      await loadFinance();
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم اعتماد التحصيل وإصدار إذن التسليم' : 'Payment Verified & Release Order Issued',
        lang === 'ar' ? 'تم تحديث السجل المالي وإشعار المشتري بإذن التسليم.' : 'Ledger updated and buyer notified with Release Order.'
      );
    }
  };

  const confirmDelivery = async (invoiceId: string) => {
    const res = await apiFetch(`/api/finance/invoices/${invoiceId}/confirm-delivery`, { method: 'POST' });
    if (res.ok) {
      await loadFinance();
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تأكيد التسليم وإغلاق التسوية' : 'Delivery Confirmed & Settled',
        lang === 'ar' ? 'انتقلت المركبة إلى مرحلة تمت التسوية/الإغلاق.' : 'Vehicle lifecycle transitioned to Settled / Closed.'
      );
    }
  };

  const updateAfterSales = async (
    invoiceId: string,
    patch: { recoveryStatus?: string; ownershipTransferStatus?: string; deliveryProofRef?: string }
  ) => {
    const res = await apiFetch(`/api/finance/invoices/${invoiceId}/after-sales-update`, {
      method: 'POST',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadFinance();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تحديث حالة ما بعد البيع' : 'After-Sales Status Updated',
        lang === 'ar' ? 'تم حفظ حالة النقل أو نقل الملكية في الفاتورة.' : 'Logistics and ownership transfer status saved.'
      );
    }
  };

  const reviewDeposit = async (depositId: string, decision: 'approve' | 'reject') => {
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(`/api/finance/deposits/${depositId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason: rejectReasons[depositId] || '' }),
    });
    if (res.ok) {
      await loadFinance();
      await refreshBootstrap();
      showNotice(
        'success',
        decision === 'approve'
          ? lang === 'ar'
            ? 'تم اعتماد طلب التأمين/الحد الائتماني'
            : 'Deposit / Limit Request Approved'
          : lang === 'ar'
            ? 'تم رفض الطلب'
            : 'Request Declined',
        lang === 'ar' ? 'تم تحديث رصيد وحد المزايدة للمستخدم.' : 'User ledger and credit limits updated.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'تعذر الإجراء' : 'Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const saveFeeRules = async () => {
    const res = await apiFetch('/api/finance/fee-rules', {
      method: 'PUT',
      body: JSON.stringify({ feeRules: rules }),
    });
    if (res.ok) {
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تحديث جدول الرسوم والعمولات' : 'Fee Schedule Rules Saved',
        lang === 'ar' ? 'ستُطبق التعرفة المحدثة فوراً على لوحة شفافية التكلفة والفواتير الجديدة.' : 'Updated schedules immediately apply to Bid Confidence and future invoices.'
      );
    }
  };

  const financeMetrics = summary
    ? [
        [lang === 'ar' ? 'القيمة التقديرية للمركبات' : 'Estimated Asset Value', summary.estimatedTotalFils],
        [lang === 'ar' ? 'إجمالي المبيعات المعتمدة' : 'Total Approved Sales', summary.totalSalesFils],
        [lang === 'ar' ? 'المبالغ المحصلة من المزايدين' : 'Collected from Bidders', summary.collectedFils],
        [lang === 'ar' ? 'نسبة ساهر من المبيعات' : 'SAHER Commission', summary.saaedCommissionFils],
        [lang === 'ar' ? 'نسبة الطرف الثالث' : 'Third-Party Share', summary.thirdPartyShareFils],
        [lang === 'ar' ? 'رسوم منصة المزادات' : 'Platform Fees', summary.platformFeesFils],
        [lang === 'ar' ? 'الرسوم الإدارية بعد البيع' : 'Post-Sale Admin Fees', summary.adminFeesFils],
        [lang === 'ar' ? 'رسوم خدمات الفوركلفت' : 'Forklift Handling Fees', summary.forkliftFeesFils],
        [lang === 'ar' ? 'رسوم نقل المركبات' : 'Vehicle Transport Fees', summary.transportFeesFils],
        [lang === 'ar' ? 'الرسوم الإضافية' : 'Additional Fees', summary.additionalFeesFils],
        [lang === 'ar' ? 'ضريبة القيمة المضافة (5%)' : 'UAE VAT (5%)', summary.vatFils],
        [lang === 'ar' ? 'إجمالي مستحقات الموردين' : 'Provider Payables', summary.totalProviderPayablesFils],
        [lang === 'ar' ? 'صافي عائد ساهر' : 'Net SAHER Revenue', summary.netSaaedRevenueFils],
        [lang === 'ar' ? 'الذمم غير المحصلة' : 'Uncollected Receivables', summary.uncollectedFils],
        [lang === 'ar' ? 'المبالغ المستردة' : 'Refunded Amounts', summary.refundedFils],
      ]
    : [];

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-6 pb-24 space-y-5">
      <SectionBanner
        image="financeExecutive"
        eyebrowAr="حسابات دقيقة بوحدة الفلس (1 AED = 100 Fils)"
        eyebrowEn="Exact Integer-Fils Financial Accounting"
        titleAr="المركز المالي المتقدم والتحصيل والتسويات"
        titleEn="Advanced Financial Control & Settlement Center"
        subtitleAr="اعتماد المدفوعات وإصدار أوامر الإفراج وإدارة جدول العمولات والضريبة واسترداد التأمين ونقل الملكية."
        subtitleEn="Verify payments, issue release orders, manage fee schedules & 5% VAT, review deposit requests, and track ownership transfer."
        icon={<Wallet className="w-4 h-4" />}
      />

      {/* 15 Exact Financial Ledger Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {financeMetrics.map(([label, fils]) => (
          <div key={String(label)} className="saaed-card rounded-xl p-4">
            <div className="text-[11px] font-medium text-[#5C6F88]">{label}</div>
            <div className="text-base font-extrabold text-[#9E1F32] font-numeric mt-1">
              {formatAED(Number(fils), true)}
            </div>
          </div>
        ))}
      </div>

      {/* Invoices, Verification & Release Orders */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EDF2F7] font-bold text-base text-[#17243A]">
          {lang === 'ar' ? 'متابعة الفواتير والتحقق من السداد وأذون التسليم ونقل الملكية' : 'Invoices, Payment Verification, Handover & Ownership Transfer'}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start min-w-[980px]">
            <thead className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5A6B82]">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم الفاتورة' : 'Invoice #'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المشتري' : 'Buyer'}</th>
                <th className="py-3 px-4 text-end">{lang === 'ar' ? 'قيمة البيع' : 'Hammer'}</th>
                <th className="py-3 px-4 text-end">{lang === 'ar' ? 'الإجمالي المستحق' : 'Total Due'}</th>
                <th className="py-3 px-4 text-end">{lang === 'ar' ? 'صافي المورد' : 'Provider Net'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة / إذن التسليم' : 'Status / Release'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'ما بعد البيع والملكية' : 'After-Sales & Transfer'}</th>
                <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إجراء مالي' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-3 px-4 font-numeric font-bold text-[#20599E]">{inv.invoiceNumber}</td>
                  <td className="py-3 px-4 font-semibold text-[#17243A]">{inv.buyerName}</td>
                  <td className="py-3 px-4 text-end font-numeric">{formatAED(inv.hammerPriceFils)}</td>
                  <td className="py-3 px-4 text-end font-numeric font-bold">{formatAED(inv.totalDueFils, true)}</td>
                  <td className="py-3 px-4 text-end font-numeric text-[#15803D]">{formatAED(inv.netProviderPayoutFils, true)}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#17243A]">{inv.status}</div>
                    {inv.releaseOrderCode && <div className="text-[11px] font-numeric text-[#15803D]">{inv.releaseOrderCode}</div>}
                  </td>
                  <td className="py-3 px-4">
                    {inv.status === 'paid' ? (
                      <div className="flex flex-wrap gap-1.5">
                        <select
                          value={inv.afterSales?.ownershipTransferStatus || 'in_progress'}
                          onChange={(e) => updateAfterSales(inv.id, { ownershipTransferStatus: e.target.value })}
                          className="px-2 py-1 text-[11px] border border-[#DCE4EC] rounded bg-[#F5F7FA]"
                        >
                          <option value="not_started">Transfer: Not Started</option>
                          <option value="in_progress">Transfer: In Progress</option>
                          <option value="completed">Transfer: Completed</option>
                        </select>
                        <select
                          value={inv.afterSales?.recoveryStatus || 'none'}
                          onChange={(e) => updateAfterSales(inv.id, { recoveryStatus: e.target.value })}
                          className="px-2 py-1 text-[11px] border border-[#DCE4EC] rounded bg-[#F5F7FA]"
                        >
                          <option value="none">Recovery: Yard Pickup</option>
                          <option value="requested">Recovery: Requested</option>
                          <option value="dispatched">Recovery: Dispatched</option>
                          <option value="completed">Recovery: Delivered</option>
                        </select>
                      </div>
                    ) : (
                      <span className="text-[#8395AB]">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-end">
                    <div className="inline-flex gap-1.5">
                      {inv.status !== 'paid' && (
                        <button type="button" onClick={() => verifyPayment(inv.id)} className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#15803D] rounded-md inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'اعتماد الدفع وإصدار الإذن' : 'Verify & Issue Release'}</span>
                        </button>
                      )}
                      {inv.status === 'paid' && !inv.deliveryConfirmedAt && (
                        <button type="button" onClick={() => confirmDelivery(inv.id)} className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#20599E] rounded-md inline-flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'تأكيد الاستلام' : 'Confirm Delivery'}</span>
                        </button>
                      )}
                      {inv.deliveryConfirmedAt && (
                        <span className="text-[11px] font-semibold text-[#5A6B82]">
                          {lang === 'ar' ? 'تم التسليم والتسوية' : 'Delivered & Settled'}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Configurable Fee Schedule Editor */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#17243A]">
              {lang === 'ar' ? 'قواعد الرسوم والعمولات القابلة للتعديل' : 'Configurable Contract & Fee Rules'}
            </h2>
            <p className="text-xs text-[#5A6B82]">
              {lang === 'ar'
                ? 'تُضبط النسب والرسوم حسب نوع المركبة ونوع المزاد والعقود دون افتراض نسب ثابتة.'
                : 'Customize commissions, platform, admin, forklift, transport, and VAT schedules per category or contract.'}
            </p>
          </div>
          <button type="button" onClick={saveFeeRules} className="px-4 py-2 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg inline-flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'حفظ قواعد الرسوم' : 'Save Fee Rules'}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[780px]">
            <thead className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5A6B82]">
              <tr>
                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'القاعدة / التصنيف' : 'Schedule Name'}</th>
                <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'عمولة ساهر (%)' : 'SAHER %'}</th>
                <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'الطرف الثالث (%)' : '3rd Party %'}</th>
                <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'رسوم المنصة (AED)' : 'Platform (AED)'}</th>
                <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'إدارية (AED)' : 'Admin (AED)'}</th>
                <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'فوركلفت (AED)' : 'Forklift (AED)'}</th>
                <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'نقل (AED)' : 'Transport (AED)'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7]">
              {rules.map((r, idx) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-3 font-semibold text-[#17243A]">{r.name[lang]}</td>
                  <td className="py-2.5 px-3 text-end">
                    <input
                      type="number"
                      step={0.25}
                      value={r.saaedCommissionBps / 100}
                      onChange={(e) => {
                        const next = [...rules];
                        next[idx] = { ...r, saaedCommissionBps: Math.round(Number(e.target.value) * 100) };
                        setRules(next);
                      }}
                      className="w-16 px-2 py-1 border border-[#DCE4EC] rounded text-end font-numeric"
                      dir="ltr"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-end">
                    <input
                      type="number"
                      step={0.25}
                      value={r.thirdPartyShareBps / 100}
                      onChange={(e) => {
                        const next = [...rules];
                        next[idx] = { ...r, thirdPartyShareBps: Math.round(Number(e.target.value) * 100) };
                        setRules(next);
                      }}
                      className="w-16 px-2 py-1 border border-[#DCE4EC] rounded text-end font-numeric"
                      dir="ltr"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-end">
                    <input
                      type="number"
                      value={r.platformFeeFils / 100}
                      onChange={(e) => {
                        const next = [...rules];
                        next[idx] = { ...r, platformFeeFils: aedToFils(Number(e.target.value)) };
                        setRules(next);
                      }}
                      className="w-20 px-2 py-1 border border-[#DCE4EC] rounded text-end font-numeric"
                      dir="ltr"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-end">
                    <input
                      type="number"
                      value={r.postSaleAdminFeeFils / 100}
                      onChange={(e) => {
                        const next = [...rules];
                        next[idx] = { ...r, postSaleAdminFeeFils: aedToFils(Number(e.target.value)) };
                        setRules(next);
                      }}
                      className="w-20 px-2 py-1 border border-[#DCE4EC] rounded text-end font-numeric"
                      dir="ltr"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-end">
                    <input
                      type="number"
                      value={r.forkliftFeeFils / 100}
                      onChange={(e) => {
                        const next = [...rules];
                        next[idx] = { ...r, forkliftFeeFils: aedToFils(Number(e.target.value)) };
                        setRules(next);
                      }}
                      className="w-20 px-2 py-1 border border-[#DCE4EC] rounded text-end font-numeric"
                      dir="ltr"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-end">
                    <input
                      type="number"
                      value={r.transportFeeFils / 100}
                      onChange={(e) => {
                        const next = [...rules];
                        next[idx] = { ...r, transportFeeFils: aedToFils(Number(e.target.value)) };
                        setRules(next);
                      }}
                      className="w-20 px-2 py-1 border border-[#DCE4EC] rounded text-end font-numeric"
                      dir="ltr"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deposits, Top-ups, Limit Increases & Refund Requests */}
      <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-3">
        <h2 className="text-base font-bold text-[#17243A]">
          {lang === 'ar' ? 'إدارة التأمين المالي وطلبات التعزيز والحد الائتماني والاسترداد' : 'Bidder Deposits, Top-Ups, Credit Limits & Refund Reviews'}
        </h2>
        <div className="divide-y divide-[#EDF2F7] text-xs">
          {deposits.map((d) => (
            <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-bold text-[#17243A]">{d.userName}</span> ·{' '}
                <span className="font-numeric text-[#5A6B82]">{d.reference}</span> · {d.type}
                {d.requestedMultiplier ? ` (${d.requestedMultiplier}x)` : ''} ({d.status})
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-numeric font-bold text-[#20599E]">{formatAED(d.amountFils)}</span>
                {d.status === 'pending_review' && (
                  <>
                    <input
                      type="text"
                      value={rejectReasons[d.id] || ''}
                      onChange={(e) => setRejectReasons((prev) => ({ ...prev, [d.id]: e.target.value }))}
                      placeholder={lang === 'ar' ? 'سبب الرفض (عند الرفض)' : 'Decline reason (optional)'}
                      className="px-2.5 py-1 text-[11px] border border-[#DCE4EC] rounded"
                    />
                    <button
                      type="button"
                      onClick={() => reviewDeposit(d.id, 'approve')}
                      className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#15803D] rounded-md"
                    >
                      {lang === 'ar' ? 'اعتماد' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewDeposit(d.id, 'reject')}
                      className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#982C37] rounded-md"
                    >
                      {lang === 'ar' ? 'رفض' : 'Reject'}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
