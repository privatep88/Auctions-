import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Gavel,
  History,
  Lock,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { aedToFils, formatAED, formatCountdown } from '../shared/money';
import { LIFECYCLE_LABELS, LOT_STATUS_LABELS, ROLE_LABELS } from '../shared/i18n';
import type {
  Auction,
  AuditLog,
  Category,
  EnrichedLot,
  PermissionKey,
  PlatformSettings,
  User,
  UserRole,
  Vehicle,
} from '../shared/types';
import { LotStatusIndicator } from './StatusIndicator';
import { SectionBanner } from './SectionBanner';

export const AdminPortalView: React.FC = () => {
  const {
    lang,
    currentUser,
    hasPermission,
    apiFetch,
    showNotice,
    refreshBootstrap,
    nowMs,
    settings,
    categories,
  } = useAuction();

  const [tab, setTab] = useState<'mission' | 'approvals' | 'create_auction' | 'rbac' | 'cms' | 'audit'>('mission');
  const [adminData, setAdminData] = useState<{
    vehicles: Vehicle[];
    auctions: Auction[];
    lots: EnrichedLot[];
    users: User[];
    auditLogs: AuditLog[];
    roleMatrix: Record<UserRole, PermissionKey[]>;
  } | null>(null);
  const [forbidden, setForbidden] = useState(false);

  // Auction creator form
  const [aucTitleAr, setAucTitleAr] = useState('');
  const [aucTitleEn, setAucTitleEn] = useState('');
  const [aucType, setAucType] = useState<'live_hall' | 'timed' | 'government_fleet' | 'salvage'>('live_hall');
  const [selectedVehIds, setSelectedVehIds] = useState<string[]>([]);
  const [launchNow, setLaunchNow] = useState(true);
  const [allowPreBid, setAllowPreBid] = useState(true);
  const [durationHours, setDurationHours] = useState(6);

  // CMS Drafts
  const [cmsDraft, setCmsDraft] = useState<PlatformSettings | null>(null);
  const [catDraft, setCatDraft] = useState<Category[]>([]);
  const [newCatAr, setNewCatAr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');

  // Reject reason state per vehicle + auction extension reason + KYC reject reason
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [auctionReasons, setAuctionReasons] = useState<Record<string, string>>({});
  const [kycReasons, setKycReasons] = useState<Record<string, string>>({});

  // Technical inspection editor modal state
  const [inspectVeh, setInspectVeh] = useState<Vehicle | null>(null);
  const [inspectForm, setInspectForm] = useState({
    overallGrade: 'B' as Vehicle['inspection']['overallGrade'],
    drivable: true,
    engineStatus: '',
    transmissionStatus: '',
    chassisStatus: '',
    bodyCondition: '',
    keysCount: 2,
    tiresCondition: '',
    inspectionHours: '',
    mapsUrl: '',
    accessInstructions: '',
    has360Media: false,
    notes: '',
  });

  const loadAdmin = useCallback(async () => {
    const res = await apiFetch<NonNullable<typeof adminData>>('/api/admin/overview');
    if (res.status === 401 || res.status === 403) {
      setForbidden(true);
      return;
    }
    if (res.ok && res.data) {
      setForbidden(false);
      setAdminData(res.data);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  useEffect(() => {
    if (settings) setCmsDraft(settings);
    setCatDraft(categories);
  }, [settings, categories]);

  if (forbidden || !currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#DCE4EC] rounded-xl p-8 space-y-3">
          <Lock className="w-10 h-10 text-[#982C37] mx-auto" />
          <h1 className="text-lg font-bold text-[#17243A]">
            {lang === 'ar' ? 'الوصول مرفوض — صلاحيات إدارية مطلوبة' : 'Access Denied — Authorized Staff Only'}
          </h1>
          <p className="text-sm text-[#5A6B82]">
            {lang === 'ar'
              ? 'رفض الخادم طلب الوصول إلى لوحة العمليات والإدارة (HTTP 403). يُمنع وصول المستخدم العادي حتى عبر الرابط المباشر.'
              : 'Server rejected unauthorized access to Operations & Admin endpoints (HTTP 403).'}
          </p>
        </div>
      </div>
    );
  }

  const handleLotAction = async (lotId: string, action: string) => {
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(`/api/admin/lots/${lotId}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      await loadAdmin();
      await refreshBootstrap();
      showNotice('success', lang === 'ar' ? 'تم تنفيذ الإجراء' : 'Action Applied', `${action} completed and logged.`);
    } else {
      showNotice('error', lang === 'ar' ? 'تعذر التنفيذ' : 'Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleAuctionAction = async (auctionId: string, action: 'pause' | 'resume' | 'extend' | 'close' | 'archive') => {
    const reason = auctionReasons[auctionId] || (action === 'extend' ? '' : 'Operational directive');
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(`/api/admin/auctions/${auctionId}/action`, {
      method: 'POST',
      body: JSON.stringify({ action, extendMinutes: 15, reason }),
    });
    if (res.ok) {
      setAuctionReasons((prev) => ({ ...prev, [auctionId]: '' }));
      await loadAdmin();
      await refreshBootstrap();
      showNotice('success', lang === 'ar' ? 'تم تحديث حالة المزاد' : 'Auction Updated', `${action} completed and logged.`);
    } else {
      showNotice('error', lang === 'ar' ? 'تعذر التنفيذ' : 'Action Failed', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleRelistLot = async (lotId: string) => {
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(`/api/admin/lots/${lotId}/relist`, {
      method: 'POST',
      body: JSON.stringify({ launchImmediately: true }),
    });
    if (res.ok) {
      await loadAdmin();
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تمت إعادة إدراج المركبة في المزاد' : 'Unsold Lot Relisted',
        lang === 'ar' ? 'تم إنشاء لوت جديد وإطلاق المزايدة عليها.' : 'A new lot was created and queued into the active auction.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'تعذر إعادة الإدراج' : 'Relist Failed', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const openInspectionEditor = (v: Vehicle) => {
    setInspectVeh(v);
    setInspectForm({
      overallGrade: v.inspection.overallGrade,
      drivable: v.inspection.drivable,
      engineStatus: v.inspection.engineStatus.en,
      transmissionStatus: v.inspection.transmissionStatus.en,
      chassisStatus: v.inspection.chassisStatus.en,
      bodyCondition: v.inspection.bodyCondition.en,
      keysCount: v.inspection.keysCount,
      tiresCondition: v.inspection.tiresCondition.en,
      inspectionHours: v.inspectionHours?.en || 'Sun–Thu 09:00–17:00',
      mapsUrl: v.mapsUrl || '',
      accessInstructions: v.accessInstructions?.en || '',
      has360Media: v.inspection.has360Media,
      notes: v.inspection.notes.en,
    });
  };

  const handleSaveInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectVeh) return;
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(
      `/api/admin/vehicles/${inspectVeh.id}/inspection`,
      { method: 'POST', body: JSON.stringify(inspectForm) }
    );
    if (res.ok) {
      setInspectVeh(null);
      await loadAdmin();
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تحديث تقرير الفحص الفني' : 'Technical Inspection Updated',
        lang === 'ar' ? 'تم حفظ التعديلات المعتمدة في التقرير وسجل التدقيق.' : 'Certified inspection details updated and audited.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleKycReview = async (userId: string, decision: 'approve' | 'reject') => {
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(`/api/admin/users/${userId}/kyc-review`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        reason: kycReasons[userId] || '',
        grantBidderRole: decision === 'approve',
      }),
    });
    if (res.ok) {
      await loadAdmin();
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تحديث حالة التوثيق KYC' : 'KYC Review Recorded',
        decision === 'approve'
          ? lang === 'ar'
            ? 'تم اعتماد الهوية ومنح صلاحية المزايدة.'
            : 'Identity verified and bidder access enabled.'
          : lang === 'ar'
            ? 'تم رفض الوثائق مع تسجيل السبب.'
            : 'KYC submission rejected with reason.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleReviewVehicle = async (vehicleId: string, decision: 'approve' | 'needs_info' | 'reject') => {
    const reason = rejectReasons[vehicleId] || '';
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(`/api/admin/vehicles/${vehicleId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    });
    if (res.ok) {
      await loadAdmin();
      await refreshBootstrap();
      showNotice('success', lang === 'ar' ? 'تم تحديث حالة المركبة' : 'Vehicle Review Saved', `Decision: ${decision}`);
    } else {
      showNotice('error', lang === 'ar' ? 'مطلوب سبب' : 'Validation Error', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleCreateAuction = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>('/api/admin/auctions', {
      method: 'POST',
      body: JSON.stringify({
        titleAr: aucTitleAr,
        titleEn: aucTitleEn,
        type: aucType,
        vehicleIds: selectedVehIds,
        durationHours,
        allowPreBid,
        launchImmediately: launchNow,
      }),
    });
    if (res.ok) {
      setAucTitleAr('');
      setAucTitleEn('');
      setSelectedVehIds([]);
      await loadAdmin();
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم إنشاء ونشر المزاد' : 'Auction Created & Published',
        lang === 'ar' ? 'تم إدراج المركبات المعتمدة وتحديث الساحة المباشرة.' : 'Approved lots are now scheduled/live.'
      );
    } else {
      showNotice('error', lang === 'ar' ? 'تعذر إنشاء المزاد' : 'Creation Failed', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleToggleUserRole = async (u: User, role: UserRole) => {
    const has = u.roles.includes(role);
    const nextRoles = has ? u.roles.filter((r) => r !== role) : [...u.roles, role];
    if (nextRoles.length === 0) return;
    const res = await apiFetch<{ messageAr?: string; messageEn?: string }>(`/api/admin/users/${u.id}/roles`, {
      method: 'POST',
      body: JSON.stringify({ roles: nextRoles }),
    });
    if (res.ok) {
      await loadAdmin();
      showNotice('success', lang === 'ar' ? 'تم تحديث الصلاحيات' : 'Roles Updated', `${u.email} updated.`);
    } else {
      showNotice('error', lang === 'ar' ? 'غير مسموح' : 'Blocked', lang === 'ar' ? res.data.messageAr || '' : res.data.messageEn || '');
    }
  };

  const handleSaveCms = async () => {
    if (!cmsDraft) return;
    const res = await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(cmsDraft) });
    const resCat = await apiFetch('/api/admin/categories', { method: 'PUT', body: JSON.stringify({ categories: catDraft }) });
    if (res.ok && resCat.ok) {
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم حفظ إعدادات المنصة وتطبيقها فوراً' : 'Platform CMS Settings Applied Live',
        lang === 'ar' ? 'ظهرت التغييرات مباشرة في الواجهة دون إعادة برمجة.' : 'Updated branding, policies, and categories are live.'
      );
    }
  };

  const moveCategory = (idx: number, dir: -1 | 1) => {
    const next = [...catDraft];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setCatDraft(next);
  };

  const addCategory = () => {
    if (!newCatEn.trim() || !newCatAr.trim()) return;
    const slug = newCatEn.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    setCatDraft((prev) => [
      ...prev,
      {
        id: `cat-${Date.now()}`,
        slug,
        name: { ar: newCatAr.trim(), en: newCatEn.trim() },
        description: { ar: newCatAr.trim(), en: newCatEn.trim() },
        imageUrl: '/src/assets/images/vehicle_suv_patrol_1795353606593.jpg',
        sortOrder: prev.length + 1,
        active: true,
      },
    ]);
    setNewCatAr('');
    setNewCatEn('');
  };

  const approvedVehicles = (adminData?.vehicles || []).filter((v) => v.lifecycleStage === 'approved');
  const pendingVehicles = (adminData?.vehicles || []).filter(
    (v) => v.lifecycleStage === 'submitted' || v.lifecycleStage === 'needs_info'
  );
  const flaggedLots = (adminData?.lots || []).filter((l) => l.flaggedForReview);

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-6 pb-24 space-y-5">
      <SectionBanner
        image={
          tab === 'approvals'
            ? 'inspectionOps'
            : tab === 'create_auction'
              ? 'upcomingYard'
              : tab === 'rbac'
                ? 'financeExecutive'
                : tab === 'cms'
                  ? 'showroom'
                  : tab === 'audit'
                    ? 'archiveRecords'
                    : 'liveLane'
        }
        eyebrowAr={ROLE_LABELS[currentUser.primaryRole].ar}
        eyebrowEn={ROLE_LABELS[currentUser.primaryRole].en}
        titleAr="مركز عمليات المزادات والفحص والإدارة العليا"
        titleEn="SAHER Auction Mission Control, Inspection & Governance"
        subtitleAr="مراقبة لحظية للمزادات، اعتماد المركبات فنياً، إدارة الصلاحيات، نظام المحتوى، وسجل التدقيق."
        subtitleEn="Real-time auction supervision, technical vehicle approvals, RBAC management, live CMS, and audit trail."
        icon={<ShieldCheck className="w-4 h-4" />}
      />

      {/* Section Tabs */}
      <div className="flex items-center gap-1 p-1.5 bg-white border border-[#DDE5EE] rounded-xl overflow-x-auto w-fit max-w-full shadow-xs">
        <button type="button" onClick={() => setTab('mission')} className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap inline-flex items-center gap-1.5 ${tab === 'mission' ? 'bg-[#9E1F32] text-white' : 'text-[#142642] hover:bg-[#F4F6F9]'}`}>
          <Radio className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'مركز المراقبة المباشر' : 'Mission Control'}</span>
        </button>
        {hasPermission('approve_vehicle') && (
          <button type="button" onClick={() => setTab('approvals')} className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap inline-flex items-center gap-1.5 ${tab === 'approvals' ? 'bg-[#20599E] text-white' : 'text-[#334660] hover:bg-[#F5F7FA]'}`}>
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? `اعتماد المركبات (${pendingVehicles.length})` : `Approvals (${pendingVehicles.length})`}</span>
          </button>
        )}
        {hasPermission('manage_auctions') && (
          <button type="button" onClick={() => setTab('create_auction')} className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap inline-flex items-center gap-1.5 ${tab === 'create_auction' ? 'bg-[#20599E] text-white' : 'text-[#334660] hover:bg-[#F5F7FA]'}`}>
            <Gavel className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إنشاء وجدولة مزاد' : 'Create Auction'}</span>
          </button>
        )}
        {hasPermission('manage_users') && (
          <button type="button" onClick={() => setTab('rbac')} className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap inline-flex items-center gap-1.5 ${tab === 'rbac' ? 'bg-[#20599E] text-white' : 'text-[#334660] hover:bg-[#F5F7FA]'}`}>
            <Users className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'المستخدمون والصلاحيات' : 'Users & RBAC'}</span>
          </button>
        )}
        {hasPermission('manage_settings') && (
          <button type="button" onClick={() => setTab('cms')} className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap inline-flex items-center gap-1.5 ${tab === 'cms' ? 'bg-[#20599E] text-white' : 'text-[#334660] hover:bg-[#F5F7FA]'}`}>
            <Settings className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إدارة المحتوى والإعدادات' : 'CMS & Settings'}</span>
          </button>
        )}
        {hasPermission('view_audit_logs') && (
          <button type="button" onClick={() => setTab('audit')} className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap inline-flex items-center gap-1.5 ${tab === 'audit' ? 'bg-[#20599E] text-white' : 'text-[#334660] hover:bg-[#F5F7FA]'}`}>
            <History className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'سجل التدقيق' : 'Audit Log'}</span>
          </button>
        )}
      </div>

      {/* TAB 1: AUCTION MISSION CONTROL */}
      {tab === 'mission' && adminData && (
        <div className="space-y-5">
          {flaggedLots.length > 0 && (
            <div className="bg-[#982C37]/8 border border-[#982C37]/30 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-[#982C37] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تنبيهات مراقبة التواطؤ وسرعة المزايدة (للمراجعة البشرية)' : 'Velocity / Collusion Review Alerts'}</span>
              </div>
              {flaggedLots.map((fl) => (
                <div key={fl.id} className="flex items-center justify-between gap-3 bg-white p-3 rounded-lg border border-[#DCE4EC] text-xs">
                  <div>
                    <strong className="font-numeric">{fl.vehicle.lotNumber}</strong> — {fl.flagReason}
                  </div>
                  <button type="button" onClick={() => handleLotAction(fl.id, 'clear_flag')} className="px-3 py-1 text-xs font-semibold text-[#20599E] border border-[#20599E] rounded">
                    {lang === 'ar' ? 'إغلاق التنبيه بعد المراجعة' : 'Mark Reviewed'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Auction Lifecycle Controls */}
          <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] font-bold text-base text-[#17243A]">
              {lang === 'ar' ? 'إدارة دورة حياة المزادات (إيقاف / استئناف / تمديد / إغلاق / أرشفة)' : 'Auction Lifecycle Controls (Pause / Resume / Extend / Close / Archive)'}
            </div>
            <div className="divide-y divide-[#EDF2F7]">
              {adminData.auctions.map((auc) => (
                <div key={auc.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-numeric font-bold text-[#20599E]">{auc.code}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          auc.status === 'live'
                            ? 'bg-emerald-50 text-emerald-700'
                            : auc.status === 'paused'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {auc.status}
                      </span>
                      <span className="text-[#5A6B82] font-numeric">{auc.lotIds.length} lots</span>
                    </div>
                    <div className="font-semibold text-[#17243A] mt-0.5">{auc.title[lang]}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="text"
                      value={auctionReasons[auc.id] || ''}
                      onChange={(e) => setAuctionReasons((prev) => ({ ...prev, [auc.id]: e.target.value }))}
                      placeholder={lang === 'ar' ? 'سبب التمديد (+15د)' : 'Extension reason (+15m)'}
                      className="px-2.5 py-1.5 border border-[#DCE4EC] rounded text-[11px] min-w-[160px]"
                    />
                    {auc.status !== 'paused' && auc.status !== 'closed' && auc.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => handleAuctionAction(auc.id, 'pause')}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-amber-100 text-amber-900 rounded inline-flex items-center gap-1"
                      >
                        <Pause className="w-3 h-3" />
                        <span>{lang === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
                      </button>
                    )}
                    {auc.status === 'paused' && (
                      <button
                        type="button"
                        onClick={() => handleAuctionAction(auc.id, 'resume')}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#15803D] text-white rounded inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" />
                        <span>{lang === 'ar' ? 'استئناف' : 'Resume'}</span>
                      </button>
                    )}
                    {auc.status !== 'closed' && auc.status !== 'archived' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAuctionAction(auc.id, 'extend')}
                          className="px-2.5 py-1.5 text-[11px] font-semibold border border-[#20599E] text-[#20599E] rounded"
                        >
                          {lang === 'ar' ? 'تمديد +15د' : 'Extend +15m'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAuctionAction(auc.id, 'close')}
                          className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#42458A] text-white rounded"
                        >
                          {lang === 'ar' ? 'إغلاق المزاد' : 'Close'}
                        </button>
                      </>
                    )}
                    {auc.status === 'closed' && (
                      <button
                        type="button"
                        onClick={() => handleAuctionAction(auc.id, 'archive')}
                        className="px-2.5 py-1.5 text-[11px] font-semibold border border-[#DCE4EC] text-[#334660] rounded inline-flex items-center gap-1"
                      >
                        <Archive className="w-3 h-3" />
                        <span>{lang === 'ar' ? 'أرشفة' : 'Archive'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] font-bold text-base text-[#17243A]">
              {lang === 'ar' ? 'التحكم المباشر في اللوتات واعتماد النتائج' : 'Live Lot Operations & Sale Result Approvals'}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start min-w-[860px]">
                <thead className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5A6B82]">
                  <tr>
                    <th className="py-3 px-4 text-start">{lang === 'ar' ? 'اللوت والمركبة' : 'Lot & Vehicle'}</th>
                    <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                    <th className="py-3 px-4 text-end">{lang === 'ar' ? 'السعر الحالي / الاحتياطي' : 'Current / Reserve'}</th>
                    <th className="py-3 px-4 text-end">{lang === 'ar' ? 'المؤقت' : 'Timer'}</th>
                    <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إجراءات التشغيل والاعتماد' : 'Operational Controls'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F7]">
                  {adminData.lots.map((l) => {
                    const cd = formatCountdown(l.endsAt, nowMs);
                    return (
                      <tr key={l.id} className="hover:bg-[#F5F7FA]/60">
                        <td className="py-3 px-4">
                          <div className="font-numeric font-bold text-[#17243A]">{l.vehicle.lotNumber}</div>
                          <div className="text-[#5A6B82]">{l.vehicle.year} {l.vehicle.make} {l.vehicle.model}</div>
                        </td>
                        <td className="py-3 px-4">
                          <LotStatusIndicator status={l.status} lang={lang} />
                          <div className="text-[11px] text-[#5A6B82] font-numeric mt-0.5">
                            {l.bidCount} bids · {l.highestBidderCode || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-end font-numeric">
                          <div className="font-bold text-[#20599E]">{formatAED(l.currentBidFils)}</div>
                          <div className="text-[11px] text-[#5A6B82]">
                            Res: {formatAED(l.reservePriceFils)} ({l.reserveMet ? 'Met' : 'Below'})
                          </div>
                        </td>
                        <td className="py-3 px-4 text-end font-numeric font-semibold">
                          {l.status === 'live' || l.status === 'ending_soon' ? cd.text : LOT_STATUS_LABELS[l.status][lang]}
                        </td>
                        <td className="py-3 px-4 text-end">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {(l.status === 'live' || l.status === 'ending_soon') && (
                              <>
                                <button type="button" onClick={() => handleLotAction(l.id, 'extend_5m')} className="px-2.5 py-1.5 text-[11px] font-semibold border border-[#20599E] text-[#20599E] rounded hover:bg-[#20599E]/5">
                                  +5m
                                </button>
                                <button type="button" onClick={() => handleLotAction(l.id, 'close_now')} className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#42458A] text-white rounded">
                                  {lang === 'ar' ? 'إغلاق الآن' : 'Close Now'}
                                </button>
                              </>
                            )}
                            {l.status === 'starting_soon' && (
                              <button type="button" onClick={() => handleLotAction(l.id, 'open_now')} className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#20599E] text-white rounded">
                                {lang === 'ar' ? 'فتح مباشر' : 'Open Live'}
                              </button>
                            )}
                            {l.status === 'pending_approval' && hasPermission('approve_results') && (
                              <>
                                <button type="button" onClick={() => handleLotAction(l.id, 'approve_sale')} className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#15803D] text-white rounded">
                                  {lang === 'ar' ? 'اعتماد البيع وإصدار الفاتورة' : 'Approve Sale & Invoice'}
                                </button>
                                <button type="button" onClick={() => handleLotAction(l.id, 'reject_sale')} className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#982C37] text-white rounded">
                                  {lang === 'ar' ? 'رفض (لم يبع)' : 'Mark Unsold'}
                                </button>
                              </>
                            )}
                            {l.status === 'unsold' && hasPermission('manage_auctions') && (
                              <button type="button" onClick={() => handleRelistLot(l.id)} className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#20599E] text-white rounded inline-flex items-center gap-1">
                                <RotateCcw className="w-3 h-3" />
                                <span>{lang === 'ar' ? 'إعادة إدراج' : 'Relist Lot'}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VEHICLE APPROVAL & TECHNICAL INSPECTION QUEUE */}
      {tab === 'approvals' && adminData && (
        <div className="space-y-5">
          <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] font-bold text-base text-[#17243A]">
              {lang === 'ar' ? 'قائمة اعتماد المركبات المقدمة من الموردين' : 'Pending Vehicle Inspection & Approval Queue'}
            </div>
            {pendingVehicles.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#5A6B82]">
                {lang === 'ar' ? 'لا توجد مركبات بانتظار المراجعة حالياً.' : 'All submitted vehicles have been reviewed.'}
              </div>
            ) : (
              <div className="divide-y divide-[#EDF2F7]">
                {pendingVehicles.map((v) => (
                  <div key={v.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs font-numeric text-[#5A6B82]">
                        {v.lotNumber} · VIN: {v.vin} · {LIFECYCLE_LABELS[v.lifecycleStage][lang]}
                      </div>
                      <div className="text-base font-bold text-[#17243A]">
                        {v.year} {v.make} {v.model}
                      </div>
                      <div className="text-xs text-[#5A6B82]">
                        {v.providerName[lang]} · Est: {formatAED(v.estimatedValueFils)} · Reserve: {formatAED(v.reservePriceFils)}
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openInspectionEditor(v)}
                        className="px-3 py-2 text-xs font-semibold text-[#20599E] border border-[#20599E] rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'تقرير الفحص' : 'Edit Inspection'}</span>
                      </button>
                      <input
                        type="text"
                        value={rejectReasons[v.id] || ''}
                        onChange={(e) => setRejectReasons((r) => ({ ...r, [v.id]: e.target.value }))}
                        placeholder={lang === 'ar' ? 'سبب الرفض أو الاستكمال (عند الحاجة)' : 'Rejection / Info reason (if rejecting)'}
                        className="px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg min-w-[200px]"
                      />
                      <button type="button" onClick={() => handleReviewVehicle(v.id, 'approve')} className="px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg whitespace-nowrap">
                        {lang === 'ar' ? 'اعتماد للمزاد' : 'Approve'}
                      </button>
                      <button type="button" onClick={() => handleReviewVehicle(v.id, 'needs_info')} className="px-3.5 py-2 text-xs font-semibold text-[#B45309] border border-[#B45309] rounded-lg whitespace-nowrap">
                        {lang === 'ar' ? 'طلب استكمال' : 'Needs Info'}
                      </button>
                      <button type="button" onClick={() => handleReviewVehicle(v.id, 'reject')} className="px-3.5 py-2 text-xs font-semibold text-white bg-[#982C37] rounded-lg whitespace-nowrap">
                        {lang === 'ar' ? 'رفض' : 'Reject'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] font-bold text-base text-[#17243A]">
              {lang === 'ar' ? 'تحديث التقارير الفنية لجميع المركبات المعتمدة والمدرجة' : 'Update Technical Inspection Reports (All Fleet Vehicles)'}
            </div>
            <div className="divide-y divide-[#EDF2F7] text-xs">
              {adminData.vehicles.slice(0, 12).map((v) => (
                <div key={v.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-numeric font-bold text-[#17243A]">{v.lotNumber}</span> ·{' '}
                    <span className="font-semibold">{v.year} {v.make} {v.model}</span> ·{' '}
                    <span className="text-[#5A6B82]">Grade {v.inspection.overallGrade} · {v.inspection.inspectorName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openInspectionEditor(v)}
                    className="px-3 py-1.5 text-[11px] font-semibold text-[#20599E] border border-[#DCE4EC] rounded-lg hover:bg-[#F5F7FA] inline-flex items-center gap-1"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تعديل الفحص الفني' : 'Inspect / Edit'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CREATE & LAUNCH AUCTION */}
      {tab === 'create_auction' && (
        <form onSubmit={handleCreateAuction} className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#17243A]">
              {lang === 'ar' ? 'إنشاء دورة مزاد جديدة (مركبات معتمدة فقط)' : 'Create & Schedule New Auction (Approved Vehicles Only)'}
            </h2>
            <p className="text-xs text-[#5A6B82] mt-1">
              {lang === 'ar'
                ? 'يمنع النظام إدراج أي مركبة لم تجتز مرحلة الاعتماد الفني والإداري.'
                : 'System policy enforces that only Approved vehicles appear for scheduling.'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">{lang === 'ar' ? 'عنوان المزاد (بالعربية)' : 'Auction Title (AR)'}</label>
              <input required value={aucTitleAr} onChange={(e) => setAucTitleAr(e.target.value)} placeholder="مزاد أبوظبي التنفيذي #42" className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
            </div>
            <div>
              <label className="block font-semibold mb-1">{lang === 'ar' ? 'عنوان المزاد (بالإنجليزية)' : 'Auction Title (EN)'}</label>
              <input required value={aucTitleEn} onChange={(e) => setAucTitleEn(e.target.value)} placeholder="Abu Dhabi Executive Auction #42" className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
            </div>
            <div>
              <label className="block font-semibold mb-1">{lang === 'ar' ? 'نوع المزاد' : 'Auction Type'}</label>
              <select value={aucType} onChange={(e) => setAucType(e.target.value as typeof aucType)} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg">
                <option value="live_hall">Live Digital Hall</option>
                <option value="timed">Timed Online Auction</option>
                <option value="government_fleet">Government Fleet</option>
                <option value="salvage">Insurance / Salvage</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">{lang === 'ar' ? 'مدة المزاد (ساعات)' : 'Duration (Hours)'}</label>
              <input type="number" min={1} max={168} value={durationHours} onChange={(e) => setDurationHours(Number(e.target.value))} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-[#17243A] mb-2">
              {lang === 'ar' ? `اختر المركبات المعتمدة (${approvedVehicles.length} متاحة)` : `Select Approved Vehicles (${approvedVehicles.length} available)`}
            </div>
            {approvedVehicles.length === 0 ? (
              <div className="p-4 rounded-lg bg-[#F5F7FA] border border-[#DCE4EC] text-xs text-[#5A6B82]">
                {lang === 'ar'
                  ? 'لا توجد مركبات في حالة "معتمد" حالياً. يرجى اعتماد مركبة من تبويب اعتماد المركبات أولاً.'
                  : 'No vehicles currently in Approved stage. Approve a submitted vehicle first in the Approvals tab.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {approvedVehicles.map((v) => {
                  const checked = selectedVehIds.includes(v.id);
                  return (
                    <label key={v.id} className={`p-3 rounded-lg border flex items-center gap-3 cursor-pointer text-xs ${checked ? 'border-[#20599E] bg-[#20599E]/5' : 'border-[#DCE4EC]'}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedVehIds((prev) =>
                            checked ? prev.filter((id) => id !== v.id) : [...prev, v.id]
                          )
                        }
                      />
                      <div>
                        <div className="font-bold text-[#17243A]">{v.lotNumber} — {v.year} {v.make} {v.model}</div>
                        <div className="text-[#5A6B82] font-numeric">Start: {formatAED(v.startingPriceFils)} · Res: {formatAED(v.reservePriceFils)}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={launchNow} onChange={(e) => setLaunchNow(e.target.checked)} />
              <span>{lang === 'ar' ? 'فتح المزايدة المباشرة فوراً' : 'Launch Live Bidding Immediately'}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={allowPreBid} onChange={(e) => setAllowPreBid(e.target.checked)} />
              <span>{lang === 'ar' ? 'تفعيل المزايدة المسبقة' : 'Enable Pre-Bidding'}</span>
            </label>
          </div>

          <button type="submit" disabled={selectedVehIds.length === 0} className="px-5 py-2.5 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] disabled:opacity-50 rounded-lg">
            {lang === 'ar' ? 'اعتماد ونشر المزاد' : 'Approve & Publish Auction'}
          </button>
        </form>
      )}

      {/* TAB 4: USERS, KYC VERIFICATION QUEUE & RBAC */}
      {tab === 'rbac' && adminData && (
        <div className="space-y-5">
          {/* KYC Review Queue */}
          <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] font-bold text-base text-[#17243A] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#20599E]" />
              <span>{lang === 'ar' ? 'طابور مراجعة وثائق الهوية KYC' : 'KYC Document Verification Queue'}</span>
            </div>
            <div className="divide-y divide-[#EDF2F7] text-xs">
              {adminData.users.filter((u) => u.kycSubmission || u.kycStatus === 'pending').length === 0 ? (
                <div className="p-6 text-center text-[#5A6B82]">
                  {lang === 'ar' ? 'لا توجد طلبات KYC مقدمة للمراجعة.' : 'No KYC submissions queued for review.'}
                </div>
              ) : (
                adminData.users
                  .filter((u) => u.kycSubmission || u.kycStatus === 'pending')
                  .map((u) => (
                    <div key={u.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-[#17243A]">
                          {u.fullName[lang]} · <span className="font-numeric text-[#5A6B82]">{u.email}</span>
                        </div>
                        <div className="text-[#5A6B82] mt-0.5 font-numeric">
                          Status: <strong>{u.kycStatus}</strong>
                          {u.kycSubmission &&
                            ` · ${u.kycSubmission.docType} (${u.kycSubmission.docNumberMasked}) · Exp: ${u.kycSubmission.expiryDate}`}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={kycReasons[u.id] || ''}
                          onChange={(e) => setKycReasons((prev) => ({ ...prev, [u.id]: e.target.value }))}
                          placeholder={lang === 'ar' ? 'سبب الرفض (عند الحاجة)' : 'Rejection reason (optional)'}
                          className="px-2.5 py-1.5 border border-[#DCE4EC] rounded text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => handleKycReview(u.id, 'approve')}
                          className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#15803D] rounded"
                        >
                          {lang === 'ar' ? 'اعتماد KYC + تفعيل المزايد' : 'Approve KYC + Bidder'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleKycReview(u.id, 'reject')}
                          className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#982C37] rounded"
                        >
                          {lang === 'ar' ? 'رفض' : 'Reject'}
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2F7] font-bold text-base text-[#17243A]">
              {lang === 'ar' ? 'إدارة المستخدمين ومصفوفة الأدوار (Super Admin)' : 'User Directory & Role Assignments'}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start min-w-[780px]">
                <thead className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5A6B82]">
                  <tr>
                    <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المستخدم' : 'User'}</th>
                    <th className="py-3 px-4 text-start">{lang === 'ar' ? 'البريد والرمز' : 'Email / Code'}</th>
                    <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الأدوار المفعلة' : 'Assigned Roles'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F7]">
                  {adminData.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-semibold text-[#17243A]">{u.fullName[lang]}</td>
                      <td className="py-3 px-4 font-numeric text-[#5A6B82]">{u.email} · {u.bidderCode}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            ['registered_user', 'verified_bidder', 'service_provider', 'auction_supervisor', 'finance_officer', 'executive_readonly', 'super_admin'] as UserRole[]
                          ).map((role) => {
                            const active = u.roles.includes(role);
                            return (
                              <button
                                key={role}
                                type="button"
                                onClick={() => handleToggleUserRole(u, role)}
                                className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                                  active
                                    ? 'bg-[#20599E] text-white border-[#20599E]'
                                    : 'bg-[#F5F7FA] text-[#5A6B82] border-[#DCE4EC] hover:border-[#20599E]'
                                }`}
                              >
                                {ROLE_LABELS[role][lang]}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CMS & PLATFORM SETTINGS */}
      {tab === 'cms' && cmsDraft && (
        <div className="space-y-6">
          <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#17243A]">
                {lang === 'ar' ? 'إعدادات الهوية والواجهة وسياسات المزادات' : 'Brand CMS & Live Bidding Policies'}
              </h2>
              <button type="button" onClick={handleSaveCms} className="px-4 py-2 text-xs font-semibold text-white bg-[#20599E] hover:bg-[#194882] rounded-lg">
                {lang === 'ar' ? 'حفظ وتطبيق فوري' : 'Save & Apply Live'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">Hero Headline (AR)</label>
                <input value={cmsDraft.heroTitle.ar} onChange={(e) => setCmsDraft({ ...cmsDraft, heroTitle: { ...cmsDraft.heroTitle, ar: e.target.value } })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Hero Headline (EN)</label>
                <input value={cmsDraft.heroTitle.en} onChange={(e) => setCmsDraft({ ...cmsDraft, heroTitle: { ...cmsDraft.heroTitle, en: e.target.value } })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Anti-Sniping Window (seconds)</label>
                <input type="number" min={30} max={600} value={cmsDraft.antiSnipeWindowSec} onChange={(e) => setCmsDraft({ ...cmsDraft, antiSnipeWindowSec: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Auto-Extension Duration (seconds)</label>
                <input type="number" min={30} max={600} value={cmsDraft.antiSnipeExtensionSec} onChange={(e) => setCmsDraft({ ...cmsDraft, antiSnipeExtensionSec: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Deposit Credit Multiplier (e.g. 10x)</label>
                <input type="number" min={1} max={25} value={cmsDraft.defaultCreditMultiplier} onChange={(e) => setCmsDraft({ ...cmsDraft, defaultCreditMultiplier: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tier 1 Increment up to 20,000 AED (AED)</label>
                <input
                  type="number"
                  min={100}
                  value={(cmsDraft.incrementTiers[0]?.incrementFils || 50000) / 100}
                  onChange={(e) => {
                    const tiers = [...cmsDraft.incrementTiers];
                    if (tiers[0]) tiers[0] = { ...tiers[0], incrementFils: aedToFils(Number(e.target.value)) };
                    setCmsDraft({ ...cmsDraft, incrementTiers: tiers });
                  }}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          {/* Dynamic Category Manager (Add / Delete / Reorder) */}
          <div className="bg-white border border-[#DCE4EC] rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#17243A]">
              {lang === 'ar' ? 'إدارة تصنيفات المركبات (إضافة / حذف / إعادة ترتيب)' : 'Dynamic Vehicle Categories Manager'}
            </h3>
            <div className="flex flex-wrap gap-2">
              <input value={newCatAr} onChange={(e) => setNewCatAr(e.target.value)} placeholder="اسم التصنيف بالعربية" className="px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg flex-1 min-w-[180px]" />
              <input value={newCatEn} onChange={(e) => setNewCatEn(e.target.value)} placeholder="Category Name (EN)" className="px-3 py-2 text-xs border border-[#DCE4EC] rounded-lg flex-1 min-w-[180px]" />
              <button type="button" onClick={addCategory} className="px-4 py-2 text-xs font-semibold text-white bg-[#168DC2] rounded-lg inline-flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إضافة تصنيف' : 'Add Category'}</span>
              </button>
            </div>
            <div className="divide-y divide-[#EDF2F7] border border-[#DCE4EC] rounded-lg">
              {catDraft.map((c, idx) => (
                <div key={c.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div className="font-semibold text-[#17243A]">
                    <span className="font-numeric text-[#5A6B82] me-2">#{idx + 1}</span>
                    {c.name.ar} · {c.name.en}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => moveCategory(idx, -1)} className="p-1.5 border border-[#DCE4EC] rounded hover:bg-[#F5F7FA]" aria-label="Move up">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => moveCategory(idx, 1)} className="p-1.5 border border-[#DCE4EC] rounded hover:bg-[#F5F7FA]" aria-label="Move down">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => setCatDraft((p) => p.filter((x) => x.id !== c.id))} className="p-1.5 text-[#982C37] border border-[#DCE4EC] rounded hover:bg-[#982C37]/10" aria-label="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: IMMUTABLE AUDIT LOG */}
      {tab === 'audit' && adminData && (
        <div className="bg-white border border-[#DCE4EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EDF2F7] flex items-center justify-between">
            <h2 className="text-base font-bold text-[#17243A]">
              {lang === 'ar' ? 'سجل التدقيق المؤسسي (غير قابل للتعديل أو الحذف)' : 'Immutable Institutional Audit Log'}
            </h2>
            <span className="text-xs font-numeric text-[#5A6B82]">{adminData.auditLogs.length} entries</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start min-w-[760px]">
              <thead className="bg-[#F5F7FA] border-b border-[#DCE4EC] text-[#5A6B82]">
                <tr>
                  <th className="py-2.5 px-4 text-start">{lang === 'ar' ? 'التوقيت' : 'Timestamp'}</th>
                  <th className="py-2.5 px-4 text-start">{lang === 'ar' ? 'المسؤول' : 'Actor'}</th>
                  <th className="py-2.5 px-4 text-start">{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                  <th className="py-2.5 px-4 text-start">{lang === 'ar' ? 'التفاصيل' : 'Summary'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                {adminData.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 font-numeric text-[#5A6B82] whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString('en-GB')}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#17243A] whitespace-nowrap">
                      {log.actorName} <span className="text-[#5A6B82] font-normal">({log.actorRole})</span>
                    </td>
                    <td className="py-2.5 px-4 font-numeric font-bold text-[#20599E] whitespace-nowrap">{log.action}</td>
                    <td className="py-2.5 px-4 text-[#334660]">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Technical Inspection Editor Modal */}
      {inspectVeh && (
        <div className="fixed inset-0 z-50 bg-[#17243A]/70 backdrop-blur-xs flex items-center justify-center p-4 no-print" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#DCE4EC] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EDF2F7]">
              <div>
                <h2 className="text-base font-bold text-[#17243A] flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#20599E]" />
                  <span>{lang === 'ar' ? 'تقرير الفحص الفني المعتمد' : 'Certified Technical Inspection Editor'}</span>
                </h2>
                <div className="text-xs text-[#5A6B82] font-numeric">
                  {inspectVeh.lotNumber} · {inspectVeh.year} {inspectVeh.make} {inspectVeh.model}
                </div>
              </div>
              <button type="button" onClick={() => setInspectVeh(null)} className="text-[#5A6B82] hover:text-[#17243A]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveInspection} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'التقييم العام' : 'Overall Grade'}</label>
                <select
                  value={inspectForm.overallGrade}
                  onChange={(e) => setInspectForm({ ...inspectForm, overallGrade: e.target.value as Vehicle['inspection']['overallGrade'] })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg"
                >
                  <option value="A">Grade A — Excellent</option>
                  <option value="B">Grade B — Good</option>
                  <option value="C">Grade C — Fair</option>
                  <option value="D">Grade D — Mechanical</option>
                  <option value="Salvage">Salvage</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'عدد المفاتيح' : 'Keys Count'}</label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={inspectForm.keysCount}
                  onChange={(e) => setInspectForm({ ...inspectForm, keysCount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'حالة المحرك' : 'Engine Status'}</label>
                <input value={inspectForm.engineStatus} onChange={(e) => setInspectForm({ ...inspectForm, engineStatus: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'ناقل الحركة' : 'Transmission Status'}</label>
                <input value={inspectForm.transmissionStatus} onChange={(e) => setInspectForm({ ...inspectForm, transmissionStatus: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'حالة الشاصي' : 'Chassis Status'}</label>
                <input value={inspectForm.chassisStatus} onChange={(e) => setInspectForm({ ...inspectForm, chassisStatus: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'حالة الهيكل والإطارات' : 'Body & Tires'}</label>
                <input value={inspectForm.bodyCondition} onChange={(e) => setInspectForm({ ...inspectForm, bodyCondition: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'ساعات المعاينة في الساحة' : 'Yard Inspection Hours'}</label>
                <input value={inspectForm.inspectionHours} onChange={(e) => setInspectForm({ ...inspectForm, inspectionHours: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'رابط خرائط جوجل للموقع' : 'Google Maps URL'}</label>
                <input value={inspectForm.mapsUrl} onChange={(e) => setInspectForm({ ...inspectForm, mapsUrl: e.target.value })} placeholder="https://maps.google.com/?q=..." className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg font-numeric" dir="ltr" />
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={inspectForm.drivable} onChange={(e) => setInspectForm({ ...inspectForm, drivable: e.target.checked })} />
                  <span>{lang === 'ar' ? 'المركبة صالحة للقيادة' : 'Drivable Condition'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={inspectForm.has360Media} onChange={(e) => setInspectForm({ ...inspectForm, has360Media: e.target.checked })} />
                  <span>{lang === 'ar' ? 'تحتوي على تغطية 360°' : '360° Media Available'}</span>
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">{lang === 'ar' ? 'ملاحظات المفتش الفني' : 'Inspector Technical Notes'}</label>
                <textarea rows={3} value={inspectForm.notes} onChange={(e) => setInspectForm({ ...inspectForm, notes: e.target.value })} className="w-full px-3 py-2 border border-[#DCE4EC] rounded-lg" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-[#EDF2F7]">
                <button type="button" onClick={() => setInspectVeh(null)} className="px-4 py-2 border border-[#DCE4EC] rounded-lg font-semibold text-[#334660]">
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="px-5 py-2 bg-[#20599E] hover:bg-[#194882] text-white rounded-lg font-semibold">
                  {lang === 'ar' ? 'حفظ تقرير الفحص' : 'Save Inspection Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
