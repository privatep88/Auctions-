import type {
  Auction,
  AuctionLot,
  AuditLog,
  AutoBid,
  Bid,
  Category,
  DepositRecord,
  DisputeTicket,
  FeeRule,
  Invoice,
  NotificationItem,
  PaymentTransaction,
  PermissionKey,
  PlatformSettings,
  PulseEvent,
  User,
  UserRole,
  Vehicle,
} from '../src/shared/types';
import { aedToFils, calculateFeeBreakdown, selectApplicableFeeRule } from '../src/shared/money';
import {
  IMG_HERO,
  IMG_SUV,
  IMG_SEDAN,
  IMG_COUPE,
  IMG_TRUCK,
  IMG_INTERIOR,
  IMG_LOGO,
  DEFAULT_ROLE_MATRIX,
  PUBLIC_CATEGORIES,
  PUBLIC_FEE_RULES,
  createPublicSettings,
  createPublicCatalogData,
} from '../src/data/vehicleCatalog';

export {
  IMG_HERO,
  IMG_SUV,
  IMG_SEDAN,
  IMG_COUPE,
  IMG_TRUCK,
  IMG_INTERIOR,
  IMG_LOGO,
  DEFAULT_ROLE_MATRIX,
};

export interface StoredUser extends User {
  passwordHash?: string; // scrypt "salt:derivedKey"
}

export interface DatabaseState {
  version: number;
  adminPasswordClaimed: boolean;
  users: StoredUser[];
  roleMatrix: Record<UserRole, PermissionKey[]>;
  categories: Category[];
  vehicles: Vehicle[];
  auctions: Auction[];
  lots: AuctionLot[];
  bids: Bid[];
  autoBids: AutoBid[];
  feeRules: FeeRule[];
  invoices: Invoice[];
  deposits: DepositRecord[];
  paymentTransactions: PaymentTransaction[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  disputes: DisputeTicket[];
  pulse: PulseEvent[];
  settings: PlatformSettings;
}

export function createInitialState(): DatabaseState {
  const now = Date.now();
  const min = 60 * 1000;
  const hr = 60 * min;
  const day = 24 * hr;

  const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

  const settings: PlatformSettings = createPublicSettings(process.env.DEMO_MODE !== 'false');
  const categories: Category[] = PUBLIC_CATEGORIES.map((c) => ({ ...c }));
  const feeRules: FeeRule[] = PUBLIC_FEE_RULES.map((f) => ({ ...f }));
  const publicCatalog = createPublicCatalogData(now);

  const users: StoredUser[] = [
    {
      id: 'usr-admin',
      fullName: { ar: 'م. خالد المنصوري', en: 'Eng. Khalid Al Mansoori' },
      email: 'admin@saaed.ae',
      phone: '+971501000001',
      roles: ['super_admin', 'auction_supervisor', 'finance_officer'],
      primaryRole: 'super_admin',
      bidderCode: 'ADM-0001',
      kycStatus: 'verified',
      uaePassLinked: true,
      mfaEnabled: true,
      termsAcceptedAt: iso(-90 * day),
      depositFils: aedToFils(100000),
      creditMultiplier: 10,
      favorites: [],
      active: true,
      createdAt: iso(-120 * day),
    },
    {
      id: 'usr-ops',
      fullName: { ar: 'سلطان المهيري', en: 'Sultan Al Muhairi' },
      email: 'ops@saaed.ae',
      phone: '+971501000002',
      roles: ['auction_supervisor', 'technical_inspector'],
      primaryRole: 'auction_supervisor',
      bidderCode: 'OPS-2040',
      kycStatus: 'verified',
      uaePassLinked: true,
      mfaEnabled: true,
      termsAcceptedAt: iso(-80 * day),
      depositFils: 0,
      creditMultiplier: 10,
      favorites: [],
      active: true,
      createdAt: iso(-100 * day),
    },
    {
      id: 'usr-exec',
      fullName: { ar: 'د. سيف الظاهري', en: 'Dr. Saif Al Dhaheri' },
      email: 'executive@saaed.ae',
      phone: '+971501000003',
      roles: ['executive_readonly'],
      primaryRole: 'executive_readonly',
      bidderCode: 'EXE-0010',
      kycStatus: 'verified',
      uaePassLinked: true,
      mfaEnabled: true,
      termsAcceptedAt: iso(-70 * day),
      depositFils: 0,
      creditMultiplier: 10,
      favorites: [],
      active: true,
      createdAt: iso(-90 * day),
    },
    {
      id: 'usr-finance',
      fullName: { ar: 'طارق الشامسي', en: 'Tariq Al Shamsi' },
      email: 'finance@saaed.ae',
      phone: '+971501000004',
      roles: ['finance_officer'],
      primaryRole: 'finance_officer',
      bidderCode: 'FIN-1020',
      kycStatus: 'verified',
      uaePassLinked: true,
      mfaEnabled: true,
      termsAcceptedAt: iso(-75 * day),
      depositFils: 0,
      creditMultiplier: 10,
      favorites: [],
      active: true,
      createdAt: iso(-95 * day),
    },
    {
      id: 'usr-prov-1',
      fullName: { ar: 'إدارة أسطول أبوظبي المؤسسي', en: 'Abu Dhabi Institutional Fleet' },
      email: 'provider1@adfleet.ae',
      phone: '+971502000011',
      roles: ['service_provider'],
      primaryRole: 'service_provider',
      bidderCode: 'PRV-3101',
      providerId: 'prov-ad-fleet',
      providerName: { ar: 'هيئة أسطول أبوظبي المؤسسي', en: 'Abu Dhabi Institutional Fleet' },
      kycStatus: 'verified',
      uaePassLinked: true,
      mfaEnabled: false,
      termsAcceptedAt: iso(-60 * day),
      depositFils: 0,
      creditMultiplier: 10,
      favorites: [],
      active: true,
      createdAt: iso(-65 * day),
    },
    {
      id: 'usr-prov-2',
      fullName: { ar: 'الإمارات لحلول النقل التجاري', en: 'Emirates Corporate Mobility' },
      email: 'provider2@ecm.ae',
      phone: '+971502000022',
      roles: ['service_provider'],
      primaryRole: 'service_provider',
      bidderCode: 'PRV-3202',
      providerId: 'prov-ecm',
      providerName: { ar: 'الإمارات لحلول النقل التجاري', en: 'Emirates Corporate Mobility' },
      kycStatus: 'verified',
      uaePassLinked: true,
      mfaEnabled: false,
      termsAcceptedAt: iso(-55 * day),
      depositFils: 0,
      creditMultiplier: 10,
      favorites: [],
      active: true,
      createdAt: iso(-60 * day),
    },
    {
      id: 'usr-bidder-1',
      fullName: { ar: 'راشد النعيمي', en: 'Rashid Al Nuaimi' },
      email: 'bidder@emiratesmotors.ae',
      phone: '+971503000031',
      roles: ['verified_bidder'],
      primaryRole: 'verified_bidder',
      bidderCode: 'BID-4821',
      kycStatus: 'verified',
      uaePassLinked: true,
      mfaEnabled: false,
      termsAcceptedAt: iso(-40 * day),
      depositFils: aedToFils(75000), // 750,000 AED bidding limit at 10x
      creditMultiplier: 10,
      favorites: ['lot-101', 'lot-103'],
      active: true,
      createdAt: iso(-50 * day),
    },
    {
      id: 'usr-bidder-2',
      fullName: { ar: 'حمدان الكتبي', en: 'Hamdan Al Ketbi' },
      email: 'bidder2@gulfauto.ae',
      phone: '+971503000032',
      roles: ['verified_bidder'],
      primaryRole: 'verified_bidder',
      bidderCode: 'BID-7194',
      kycStatus: 'verified',
      uaePassLinked: true,
      mfaEnabled: false,
      termsAcceptedAt: iso(-30 * day),
      depositFils: aedToFils(60000),
      creditMultiplier: 10,
      favorites: ['lot-102'],
      active: true,
      createdAt: iso(-45 * day),
    },
    {
      id: 'usr-reg-1',
      fullName: { ar: 'ماجد السويدي', en: 'Majed Al Suwaidi' },
      email: 'user@example.ae',
      phone: '+971504000041',
      roles: ['registered_user'],
      primaryRole: 'registered_user',
      bidderCode: 'USR-9012',
      kycStatus: 'pending',
      uaePassLinked: false,
      mfaEnabled: false,
      depositFils: 0,
      creditMultiplier: 10,
      favorites: ['lot-101'],
      active: true,
      createdAt: iso(-10 * day),
    },
  ];

  const vehicles: Vehicle[] = [
    ...publicCatalog.vehicles,
    // Provider-submitted vehicle awaiting Admin/Ops approval (tests "cannot publish before approval")
    {
      id: 'veh-201',
      lotNumber: 'SAA-2026-201',
      vin: 'SALGA2BU2PA482910',
      categorySlug: 'luxury',
      make: 'Range Rover',
      model: 'Autobiography P530 LWB',
      year: 2024,
      color: { ar: 'أزرق بحري', en: 'Belgravia Blue' },
      fuelType: { ar: 'بنزين V8', en: 'V8 Petrol' },
      transmission: { ar: 'أوتوماتيك 8 سرعات', en: '8-Speed Auto' },
      odometerKm: 18200,
      emirate: { ar: 'أبوظبي', en: 'Abu Dhabi' },
      yardLocation: { ar: 'ساحة الاستلام والفحص — مصفح', en: 'Intake & Inspection Yard — Mussafah' },
      providerId: 'prov-ad-fleet',
      providerName: { ar: 'هيئة أسطول أبوظبي المؤسسي', en: 'Abu Dhabi Institutional Fleet' },
      lifecycleStage: 'submitted',
      estimatedValueFils: aedToFils(610000),
      startingPriceFils: aedToFils(495000),
      reservePriceFils: aedToFils(560000),
      buyNowEnabled: false,
      media: [
        { id: 'm201-1', url: IMG_SUV, angle: 'front', label: { ar: 'الواجهة الأمامية', en: 'Front View' }, isPrimary: true },
        { id: 'm201-2', url: IMG_INTERIOR, angle: 'interior', label: { ar: 'المقصورة الداخلية', en: 'Interior View' } },
      ],
      documents: [{ id: 'd201-1', title: { ar: 'ملكية المركبة ومستند التوريد', en: 'Registration & Intake Docs' }, type: 'PDF', verified: false }],
      inspection: {
        inspectorName: 'Pending Technical Review',
        inspectedAt: iso(-12 * hr),
        overallGrade: 'A',
        drivable: true,
        engineStatus: { ar: 'قيد المراجعة الفنية', en: 'Pending Verification' },
        transmissionStatus: { ar: 'قيد المراجعة الفنية', en: 'Pending Verification' },
        chassisStatus: { ar: 'قيد المراجعة الفنية', en: 'Pending Verification' },
        bodyCondition: { ar: 'حالة ممتازة حسب إفادة المقدم', en: 'Reported Excellent by Provider' },
        keysCount: 2,
        tiresCondition: { ar: '85%', en: '85%' },
        damages: [],
        notes: { ar: 'بانتظار اعتماد المفتش الفني وإدراجها في المزاد القادم.', en: 'Awaiting inspector approval before auction scheduling.' },
        reportCode: 'PENDING-201',
        has360Media: false,
      },
      lifecycle: [
        { id: 'lc-201-1', stage: 'submitted', label: { ar: 'مقدم للمراجعة والاعتماد', en: 'Submitted for Approval' }, actorName: 'Abu Dhabi Institutional Fleet', actorRole: 'service_provider', timestamp: iso(-12 * hr) },
      ],
      createdAt: iso(-12 * hr),
      updatedAt: iso(-12 * hr),
    },
  ];

  const auctions: Auction[] = publicCatalog.auctions;
  const lots: AuctionLot[] = publicCatalog.lots;

  const bids: Bid[] = [
    {
      id: 'bid-1',
      lotId: 'lot-101',
      auctionId: 'auc-2026-01',
      bidderId: 'usr-bidder-1',
      bidderCode: 'BID-4821',
      amountFils: aedToFils(255000),
      isAutoBid: false,
      isPreBid: false,
      idempotencyKey: 'seed-bid-1',
      serverTimestamp: iso(-55 * min),
      status: 'outbid',
    },
    {
      id: 'bid-2',
      lotId: 'lot-101',
      auctionId: 'auc-2026-01',
      bidderId: 'usr-bidder-2',
      bidderCode: 'BID-7194',
      amountFils: aedToFils(262500),
      isAutoBid: false,
      isPreBid: false,
      idempotencyKey: 'seed-bid-2',
      serverTimestamp: iso(-22 * min),
      status: 'winning',
    },
    {
      id: 'bid-3',
      lotId: 'lot-102',
      auctionId: 'auc-2026-01',
      bidderId: 'usr-bidder-2',
      bidderCode: 'BID-7194',
      amountFils: aedToFils(340000),
      isAutoBid: false,
      isPreBid: false,
      idempotencyKey: 'seed-bid-3',
      serverTimestamp: iso(-18 * min),
      status: 'outbid',
    },
    {
      id: 'bid-4',
      lotId: 'lot-102',
      auctionId: 'auc-2026-01',
      bidderId: 'usr-bidder-1',
      bidderCode: 'BID-4821',
      amountFils: aedToFils(345000),
      isAutoBid: false,
      isPreBid: false,
      idempotencyKey: 'seed-bid-4',
      serverTimestamp: iso(-6 * min),
      status: 'winning',
    },
    {
      id: 'bid-5',
      lotId: 'lot-103',
      auctionId: 'auc-2026-01',
      bidderId: 'usr-bidder-2',
      bidderCode: 'BID-7194',
      amountFils: aedToFils(625000),
      isAutoBid: false,
      isPreBid: false,
      idempotencyKey: 'seed-bid-5',
      serverTimestamp: iso(-14 * min),
      status: 'winning',
    },
    {
      id: 'bid-6',
      lotId: 'lot-104',
      auctionId: 'auc-2026-01',
      bidderId: 'usr-bidder-1',
      bidderCode: 'BID-4821',
      amountFils: aedToFils(152000),
      isAutoBid: false,
      isPreBid: false,
      idempotencyKey: 'seed-bid-6',
      serverTimestamp: iso(-35 * min),
      status: 'winning',
    },
  ];

  // Generate consistent invoices for the two sold historical lots using the exact same fee engine
  const inv91Rule = selectApplicableFeeRule(feeRules, 'suv', 'timed');
  const inv91Calc = calculateFeeBreakdown(aedToFils(498000), inv91Rule, true);
  const inv92Rule = selectApplicableFeeRule(feeRules, 'saloon', 'timed');
  const inv92Calc = calculateFeeBreakdown(aedToFils(332000), inv92Rule, false);

  const invoices: Invoice[] = [
    {
      id: 'inv-2026-091',
      invoiceNumber: 'INV-SAA-2026-0091',
      lotId: 'lot-091',
      auctionId: 'auc-2026-00',
      vehicleId: 'veh-091',
      buyerId: 'usr-bidder-1',
      buyerName: 'Rashid Al Nuaimi',
      providerId: 'prov-ad-fleet',
      hammerPriceFils: inv91Calc.hammerPriceFils,
      saaedCommissionFils: inv91Calc.saaedCommissionFils,
      thirdPartyShareFils: inv91Calc.thirdPartyShareFils,
      platformFeeFils: inv91Calc.platformFeeFils,
      adminFeeFils: inv91Calc.adminFeeFils,
      forkliftFeeFils: inv91Calc.forkliftFeeFils,
      transportFeeFils: inv91Calc.transportFeeFils,
      additionalFeeFils: inv91Calc.additionalFeeFils,
      vatFils: inv91Calc.vatFils,
      totalDueFils: inv91Calc.buyerTotalFils,
      paidFils: inv91Calc.buyerTotalFils,
      netProviderPayoutFils: inv91Calc.netProviderPayoutFils,
      status: 'paid',
      paymentMethod: 'bank_transfer_verified',
      releaseOrderCode: 'REL-SAA-2026-0091',
      deliveryConfirmedAt: iso(-26 * day),
      dueDate: iso(-26 * day),
      createdAt: iso(-29 * day),
      paidAt: iso(-28 * day),
    },
    {
      id: 'inv-2026-092',
      invoiceNumber: 'INV-SAA-2026-0092',
      lotId: 'lot-092',
      auctionId: 'auc-2026-00',
      vehicleId: 'veh-092',
      buyerId: 'usr-bidder-2',
      buyerName: 'Hamdan Al Ketbi',
      providerId: 'prov-ecm',
      hammerPriceFils: inv92Calc.hammerPriceFils,
      saaedCommissionFils: inv92Calc.saaedCommissionFils,
      thirdPartyShareFils: inv92Calc.thirdPartyShareFils,
      platformFeeFils: inv92Calc.platformFeeFils,
      adminFeeFils: inv92Calc.adminFeeFils,
      forkliftFeeFils: inv92Calc.forkliftFeeFils,
      transportFeeFils: inv92Calc.transportFeeFils,
      additionalFeeFils: inv92Calc.additionalFeeFils,
      vatFils: inv92Calc.vatFils,
      totalDueFils: inv92Calc.buyerTotalFils,
      paidFils: inv92Calc.buyerTotalFils,
      netProviderPayoutFils: inv92Calc.netProviderPayoutFils,
      status: 'paid',
      paymentMethod: 'bank_transfer_verified',
      releaseOrderCode: 'REL-SAA-2026-0092',
      deliveryConfirmedAt: iso(-55 * day),
      dueDate: iso(-56 * day),
      createdAt: iso(-59 * day),
      paidAt: iso(-58 * day),
    },
  ];

  const deposits: DepositRecord[] = [
    {
      id: 'dep-1',
      userId: 'usr-bidder-1',
      userName: 'Rashid Al Nuaimi',
      amountFils: aedToFils(75000),
      type: 'deposit',
      status: 'active',
      reference: 'DEP-UAE-88412',
      createdAt: iso(-40 * day),
    },
    {
      id: 'dep-2',
      userId: 'usr-bidder-2',
      userName: 'Hamdan Al Ketbi',
      amountFils: aedToFils(60000),
      type: 'deposit',
      status: 'active',
      reference: 'DEP-UAE-88920',
      createdAt: iso(-30 * day),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'not-1',
      userId: 'usr-bidder-1',
      type: 'outbid',
      title: { ar: 'تم تجاوز عرضك على اللوت SAA-2026-101', en: 'You were outbid on Lot SAA-2026-101' },
      message: { ar: 'سجل مزايد آخر عرضاً بقيمة 262,500 AED على Toyota Land Cruiser 300.', en: 'Another participant placed 262,500 AED on Toyota Land Cruiser 300.' },
      lotId: 'lot-101',
      read: false,
      createdAt: iso(-22 * min),
    },
    {
      id: 'not-2',
      userId: 'usr-bidder-1',
      type: 'ending_soon',
      title: { ar: 'ينتهي قريباً: Mercedes-Benz S 500', en: 'Ending Soon: Mercedes-Benz S 500' },
      message: { ar: 'أنت صاحب أعلى عرض حالياً على اللوت SAA-2026-102 — تبقى دقائق معدودة.', en: 'You are currently highest bidder on Lot SAA-2026-102 — minutes remaining.' },
      lotId: 'lot-102',
      read: false,
      createdAt: iso(-5 * min),
    },
    {
      id: 'not-3',
      userId: 'usr-admin',
      type: 'operational_alert',
      title: { ar: 'مركبة جديدة بانتظار الاعتماد الفني', en: 'New Vehicle Pending Technical Approval' },
      message: { ar: 'قدمت هيئة أسطول أبوظبي مركبة Range Rover Autobiography (SAA-2026-201).', en: 'Abu Dhabi Institutional Fleet submitted Range Rover Autobiography (SAA-2026-201).' },
      read: false,
      createdAt: iso(-12 * hr),
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud-1',
      actorId: 'usr-admin',
      actorName: 'Eng. Khalid Al Mansoori',
      actorRole: 'super_admin',
      action: 'AUCTION_PUBLISHED',
      entityType: 'auction',
      entityId: 'auc-2026-01',
      summary: 'Published Auction SAAED-AUC-2026-41 with 4 verified lots.',
      timestamp: iso(-2 * day),
    },
    {
      id: 'aud-2',
      actorId: 'usr-ops',
      actorName: 'Sultan Al Muhairi',
      actorRole: 'auction_supervisor',
      action: 'VEHICLE_APPROVED',
      entityType: 'vehicle',
      entityId: 'veh-101',
      summary: 'Approved vehicle SAA-2026-101 after 220-point inspection Grade A.',
      timestamp: iso(-3 * day),
    },
    {
      id: 'aud-3',
      actorId: 'usr-bidder-1',
      actorName: 'Rashid Al Nuaimi',
      actorRole: 'verified_bidder',
      action: 'BID_ACCEPTED',
      entityType: 'lot',
      entityId: 'lot-102',
      summary: 'Accepted manual bid 345,000 AED by BID-4821 on Lot SAA-2026-102.',
      timestamp: iso(-6 * min),
    },
  ];

  const pulse: PulseEvent[] = publicCatalog.pulse;

  return {
    version: 1,
    adminPasswordClaimed: false,
    users,
    roleMatrix: DEFAULT_ROLE_MATRIX,
    categories,
    vehicles,
    auctions,
    lots,
    bids,
    autoBids: [],
    feeRules,
    invoices,
    deposits,
    paymentTransactions: [],
    notifications,
    auditLogs,
    disputes: [],
    pulse,
    settings,
  };
}
