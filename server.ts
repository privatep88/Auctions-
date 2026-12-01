import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AuctionEngine,
  hashPassword,
  sanitizeUser,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './server/engine';
import { IMG_SUV, IMG_SEDAN, IMG_COUPE, IMG_TRUCK, type StoredUser } from './server/seed';
import type {
  Auction,
  AuctionLot,
  Category,
  FeeRule,
  PermissionKey,
  PlatformSettings,
  UserRole,
  Vehicle,
  WsServerEvent,
} from './src/shared/types';
import { aedToFils } from './src/shared/money';

declare global {
  namespace Express {
    interface Request {
      currentUser: StoredUser | null;
    }
  }
}

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const engine = new AuctionEngine();

// Broadcast WebSocket events to all connected clients
function broadcastWs(event: WsServerEvent) {
  const payload = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}
engine.setBroadcaster(broadcastWs);

wss.on('connection', (ws) => {
  ws.send(
    JSON.stringify({
      type: 'heartbeat',
      serverTimeMs: Date.now(),
      onlineCount: wss.clients.size,
    } satisfies WsServerEvent)
  );
});

// Authoritative server-side 1-second auction clock sweep + 10-second WS heartbeat
setInterval(() => {
  engine.tickAuctions();
}, 1000);

setInterval(() => {
  broadcastWs({
    type: 'heartbeat',
    serverTimeMs: Date.now(),
    onlineCount: wss.clients.size,
  });
}, 10000);

// Basic in-memory rate limiter for sensitive endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMinute: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const cur = rateBuckets.get(key);
    if (!cur || cur.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    cur.count += 1;
    if (cur.count > maxPerMinute) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        messageAr: 'تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار قليلاً والمحاولة مجدداً.',
        messageEn: 'Too many requests. Please wait briefly and try again.',
      });
    }
    return next();
  };
}

app.use(express.json({ limit: '2mb' }));

// Attach authenticated user from Authorization: Bearer <token>
app.use('/api', (req: Request, _res: Response, next: NextFunction) => {
  req.currentUser = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (payload) {
      const found = engine.state.users.find((u) => u.id === payload.uid && u.active);
      if (found) {
        req.currentUser = found;
      }
    }
  }
  next();
});

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.currentUser) {
    return res.status(401).json({
      error: 'UNAUTHORIZED',
      messageAr: 'يرجى تسجيل الدخول لإتمام هذا الإجراء.',
      messageEn: 'Please sign in to perform this action.',
    });
  }
  return next();
}

function requirePermission(perm: PermissionKey) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.currentUser || !engine.hasPermission(req.currentUser, perm)) {
      return res.status(403).json({
        error: 'FORBIDDEN',
        messageAr: 'عذراً، لا تملك الصلاحية المطلوبة للوصول إلى هذا القسم أو تنفيذ هذا الإجراء.',
        messageEn: 'Access denied: your account does not hold the required permission for this action.',
      });
    }
    return next();
  };
}

function isSafeString(val: unknown, maxLen = 300): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.length <= maxLen;
}

// ---------- PUBLIC & BOOTSTRAP ----------
app.get('/api/bootstrap', (req, res) => {
  const user = req.currentUser;
  const userNotifs = user
    ? engine.state.notifications.filter((n) => n.userId === user.id || n.userId === 'all')
    : [];
  const myAutoBids = user
    ? engine.state.autoBids.filter((ab) => ab.bidderId === user.id && ab.active)
    : [];

  const allLots = engine.getAllEnrichedLots().map((lot) => {
    if (user) return lot;
    const rawVin = lot.vehicle.vin || '';
    const maskedVin =
      rawVin.length > 8
        ? `${rawVin.slice(0, 4)}${'*'.repeat(rawVin.length - 8)}${rawVin.slice(-4)}`
        : '*********';
    return {
      ...lot,
      vehicle: {
        ...lot.vehicle,
        vin: maskedVin,
        documents: lot.vehicle.documents.filter((d) => !d.restricted),
      },
    };
  });

  res.json({
    serverTimeMs: Date.now(),
    demoMode: engine.state.settings.demoMode,
    adminClaimRequired: !process.env.SAAED_ADMIN_PASSCODE && !engine.state.adminPasswordClaimed,
    currentUser: user ? engine.sanitizeWithHold(user) : null,
    myAutoBids,
    settings: engine.state.settings,
    categories: [...engine.state.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    auctions: engine.state.auctions,
    lots: allLots,
    pulse: engine.state.pulse.slice(0, 18),
    notifications: userNotifs.slice(0, 40),
    feeRules: engine.state.feeRules,
    roleMatrix: engine.state.roleMatrix,
  });
});

// ---------- AUTHENTICATION & DEMO ROLE SANDBOX ----------
app.post('/api/auth/register', rateLimit(20), (req, res) => {
  const { fullNameAr, fullNameEn, email, phone, password } = req.body || {};
  if (!isSafeString(email, 120) || !email.includes('@') || !isSafeString(password, 120) || password.length < 8) {
    return res.status(400).json({
      messageAr: 'يرجى إدخال بريد إلكتروني صحيح وكلمة مرور لا تقل عن 8 أحرف.',
      messageEn: 'Please provide a valid email and a password of at least 8 characters.',
    });
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (engine.state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({
      messageAr: 'البريد الإلكتروني مسجل مسبقاً.',
      messageEn: 'This email address is already registered.',
    });
  }

  const nameCleanEn = isSafeString(fullNameEn, 100) ? fullNameEn.trim() : normalizedEmail.split('@')[0];
  const nameCleanAr = isSafeString(fullNameAr, 100) ? fullNameAr.trim() : nameCleanEn;

  // Strictly creates 'registered_user' — NEVER allows self-assigned admin or bidder roles!
  const newUser: StoredUser = {
    id: `usr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    fullName: { ar: nameCleanAr, en: nameCleanEn },
    email: normalizedEmail,
    phone: isSafeString(phone, 30) ? phone.trim() : '+971500000000',
    roles: ['registered_user'],
    primaryRole: 'registered_user',
    bidderCode: `USR-${Math.floor(1000 + Math.random() * 8999)}`,
    kycStatus: 'unverified',
    uaePassLinked: false,
    mfaEnabled: false,
    depositFils: 0,
    creditMultiplier: engine.state.settings.defaultCreditMultiplier,
    favorites: [],
    active: true,
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(password),
  };

  engine.state.users.push(newUser);
  engine.appendAudit(newUser, 'USER_REGISTERED', 'user', newUser.id, `New user registered: ${newUser.email}.`);
  engine.persistState();

  const token = signSessionToken(newUser.id);
  return res.status(201).json({ token, user: engine.sanitizeWithHold(newUser) });
});

app.post('/api/auth/request-password-reset', rateLimit(10), (req, res) => {
  const { email } = req.body || {};
  if (!isSafeString(email, 120) || !email.includes('@')) {
    return res.status(400).json({
      messageAr: 'يرجى إدخال بريد إلكتروني صحيح.',
      messageEn: 'Please provide a valid email address.',
    });
  }
  const normalized = email.trim().toLowerCase();
  const found = engine.state.users.find((u) => u.email.toLowerCase() === normalized);
  if (found) {
    engine.appendAudit(found, 'PASSWORD_RESET_REQUESTED', 'user', found.id, `Password reset verification queued for ${found.email}.`);
    engine.persistState();
  }
  return res.json({
    ok: true,
    messageAr: 'إذا كان البريد الإلكتروني مسجلاً لدينا، فقد تم إرسال تعليمات إعادة تعيين كلمة المرور الآمنة.',
    messageEn: 'If this email is registered, secure password reset instructions have been dispatched.',
  });
});

app.post('/api/auth/claim-admin', rateLimit(10), (req, res) => {
  if (process.env.SAAED_ADMIN_PASSCODE || engine.state.adminPasswordClaimed) {
    return res.status(403).json({
      messageAr: 'تم تفعيل حساب مدير النظام مسبقاً.',
      messageEn: 'Super Admin credential has already been configured.',
    });
  }
  const { password } = req.body || {};
  if (!isSafeString(password, 120) || password.length < 8) {
    return res.status(400).json({
      messageAr: 'يجب أن لا تقل كلمة مرور مدير النظام عن 8 أحرف.',
      messageEn: 'Super Admin password must be at least 8 characters.',
    });
  }
  const admin = engine.state.users.find((u) => u.id === 'usr-admin');
  if (!admin) return res.status(404).json({ messageAr: 'الحساب غير موجود', messageEn: 'Admin user missing' });
  admin.passwordHash = hashPassword(password);
  engine.state.adminPasswordClaimed = true;
  engine.appendAudit(admin, 'ADMIN_CREDENTIAL_CLAIMED', 'user', admin.id, 'Initial Super Admin password claimed.');
  engine.persistState();
  const token = signSessionToken(admin.id);
  return res.json({ token, user: engine.sanitizeWithHold(admin) });
});

app.post('/api/auth/login', rateLimit(25), (req, res) => {
  const { email, password, mfaCode } = req.body || {};
  if (!isSafeString(email, 120) || !isSafeString(password, 120)) {
    return res.status(400).json({
      messageAr: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.',
      messageEn: 'Please provide both email and password.',
    });
  }
  const user = engine.state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user || !user.active) {
    return res.status(401).json({
      messageAr: 'بيانات الدخول غير صحيحة أو الحساب موقوف.',
      messageEn: 'Invalid credentials or inactive account.',
    });
  }

  let valid = false;
  if (user.id === 'usr-admin' && process.env.SAAED_ADMIN_PASSCODE) {
    const a = Buffer.from(password);
    const b = Buffer.from(process.env.SAAED_ADMIN_PASSCODE);
    valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else {
    valid = verifyPassword(password, user.passwordHash);
  }

  if (!valid) {
    return res.status(401).json({
      messageAr: 'كلمة المرور غير صحيحة. (للتجربة الفورية في وضع العرض، استخدم مبدّل الأدوار التفاعلي).',
      messageEn: 'Incorrect password. (To evaluate roles immediately in Demo Sandbox, use the Role Switcher.)',
    });
  }

  if (user.mfaEnabled && (!mfaCode || String(mfaCode).trim().length !== 6)) {
    return res.status(200).json({
      mfaRequired: true,
      messageAr: 'يتطلب الحساب الإداري رمز تحقق ثنائي (6 أرقام).',
      messageEn: 'Administrative account requires a 6-digit MFA verification code.',
    });
  }

  const token = signSessionToken(user.id);
  engine.appendAudit(user, 'USER_LOGIN', 'user', user.id, `User signed in (${user.primaryRole}).`);
  engine.persistState();
  return res.json({ token, user: engine.sanitizeWithHold(user) });
});

/**
 * Interactive Demo Sandbox Role Switcher (server-signed real RBAC sessions, clearly labeled in UI)
 */
app.post('/api/auth/demo-session', rateLimit(60), (req, res) => {
  if (!engine.state.settings.demoMode) {
    return res.status(403).json({
      messageAr: 'وضع العرض التجريبي معطل في بيئة الإنتاج.',
      messageEn: 'Demo Sandbox role switching is disabled in production mode.',
    });
  }
  const { roleKey } = req.body || {};
  const roleToUserId: Record<string, string> = {
    guest: '',
    registered_user: 'usr-reg-1',
    verified_bidder: 'usr-bidder-1',
    verified_bidder_2: 'usr-bidder-2',
    service_provider: 'usr-prov-1',
    service_provider_2: 'usr-prov-2',
    auction_supervisor: 'usr-ops',
    finance_officer: 'usr-finance',
    executive_readonly: 'usr-exec',
    super_admin: 'usr-admin',
  };

  if (roleKey === 'guest') {
    return res.json({ token: null, user: null });
  }
  const uid = roleToUserId[String(roleKey)];
  const user = engine.state.users.find((u) => u.id === uid && u.active);
  if (!user) {
    return res.status(404).json({
      messageAr: 'الدور التجريبي غير متوفر.',
      messageEn: 'Requested demo role account not found.',
    });
  }

  const token = signSessionToken(user.id, true);
  return res.json({ token, user: engine.sanitizeWithHold(user) });
});

app.post('/api/auth/accept-terms', requireAuth, (req, res) => {
  req.currentUser!.termsAcceptedAt = new Date().toISOString();
  engine.appendAudit(req.currentUser!, 'TERMS_ACCEPTED', 'user', req.currentUser!.id, 'User accepted Auction Terms & Privacy Policy.');
  engine.persistState();
  res.json({ user: engine.sanitizeWithHold(req.currentUser!) });
});

app.post('/api/auth/activate-bidder-demo', requireAuth, (req, res) => {
  if (!engine.state.settings.demoMode) {
    return res.status(403).json({
      messageAr: 'يتطلب تفعيل المزايدة التحقق الرسمي عبر UAE PASS وإيداع التأمين البنكي.',
      messageEn: 'Live bidder activation requires UAE PASS KYC and verified bank deposit.',
    });
  }
  const u = req.currentUser!;
  if (!u.roles.includes('verified_bidder')) {
    u.roles.push('verified_bidder');
    if (u.primaryRole === 'registered_user') u.primaryRole = 'verified_bidder';
  }
  u.kycStatus = 'verified';
  u.termsAcceptedAt = u.termsAcceptedAt || new Date().toISOString();
  const depositAddFils = aedToFils(50000);
  u.depositFils += depositAddFils;
  engine.state.deposits.unshift({
    id: `dep-${Date.now()}`,
    userId: u.id,
    userName: u.fullName.en,
    amountFils: depositAddFils,
    type: 'deposit',
    status: 'active',
    reference: `DEMO-DEP-${Math.floor(10000 + Math.random() * 89999)}`,
    createdAt: new Date().toISOString(),
  });
  engine.appendAudit(u, 'BIDDER_ACTIVATED_DEMO', 'user', u.id, 'Demo bidder verification & 50,000 AED sandbox deposit recorded.');
  engine.persistState();
  res.json({ user: engine.sanitizeWithHold(u) });
});

app.post('/api/favorites/toggle', requireAuth, (req, res) => {
  const { lotId } = req.body || {};
  if (!isSafeString(lotId, 64)) return res.status(400).json({ error: 'INVALID_LOT' });
  const u = req.currentUser!;
  if (u.favorites.includes(lotId)) {
    u.favorites = u.favorites.filter((id) => id !== lotId);
  } else {
    u.favorites.push(lotId);
  }
  engine.persistState();
  res.json({ favorites: u.favorites });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  const uid = req.currentUser!.id;
  for (const n of engine.state.notifications) {
    if (n.userId === uid) n.read = true;
  }
  engine.persistState();
  res.json({ ok: true });
});

// ---------- REAL-TIME BIDDING ROUTES ----------
app.post('/api/lots/:lotId/bids', rateLimit(40), requireAuth, async (req, res) => {
  const { lotId } = req.params;
  const { amountFils, idempotencyKey, isBuyNow } = req.body || {};
  if (!isSafeString(idempotencyKey, 80)) {
    return res.status(400).json({
      messageAr: 'مفتاح منع التكرار مطلوب لكل مزايدة.',
      messageEn: 'Idempotency key is required for every bid.',
    });
  }
  const result = await engine.placeBid({
    lotId,
    user: req.currentUser!,
    amountFils: Number(amountFils),
    idempotencyKey,
    isBuyNow: Boolean(isBuyNow),
  });
  if (!result.ok) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.post('/api/lots/:lotId/autobid', rateLimit(25), requireAuth, async (req, res) => {
  const { lotId } = req.params;
  const { maxAmountFils } = req.body || {};
  const result = await engine.configureAutoBid({
    lotId,
    user: req.currentUser!,
    maxAmountFils: Number(maxAmountFils),
  });
  if (!result.ok) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.delete('/api/lots/:lotId/autobid', rateLimit(25), requireAuth, async (req, res) => {
  const result = await engine.cancelAutoBid({
    lotId: req.params.lotId,
    user: req.currentUser!,
  });
  if (!result.ok) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

// ---------- USER WORKSPACE, KYC, SAVED SEARCHES & SANDBOX CHECKOUT ----------
app.get('/api/workspace/overview', requireAuth, (req, res) => {
  const u = req.currentUser!;
  const myBids = engine.state.bids.filter((b) => b.bidderId === u.id);
  const myAutoBids = engine.state.autoBids.filter((ab) => ab.bidderId === u.id && ab.active);
  const myInvoices = engine.state.invoices.filter((inv) => inv.buyerId === u.id);
  const myDeposits = engine.state.deposits.filter((d) => d.userId === u.id);
  const myDisputes = engine.state.disputes.filter((d) => d.userId === u.id);
  const myTransactions = engine.state.paymentTransactions.filter((t) => t.userId === u.id);

  res.json({
    bids: myBids,
    autoBids: myAutoBids,
    invoices: myInvoices,
    deposits: myDeposits,
    disputes: myDisputes,
    paymentTransactions: myTransactions,
    heldDepositFils: engine.computeHeldDepositFils(u),
  });
});

app.put('/api/workspace/profile', requireAuth, (req, res) => {
  const u = req.currentUser!;
  const { fullNameAr, fullNameEn, phone, address, emirate, notificationPrefs } = req.body || {};
  if (isSafeString(fullNameEn, 100)) u.fullName.en = fullNameEn.trim();
  if (isSafeString(fullNameAr, 100)) u.fullName.ar = fullNameAr.trim();
  if (isSafeString(phone, 30)) u.phone = phone.trim();
  if (typeof address === 'string') u.address = address.trim().slice(0, 240);
  if (typeof emirate === 'string') u.emirate = emirate.trim().slice(0, 60);
  if (notificationPrefs && typeof notificationPrefs === 'object') {
    u.notificationPrefs = {
      bidAlerts: Boolean(notificationPrefs.bidAlerts),
      invoiceAlerts: Boolean(notificationPrefs.invoiceAlerts),
      marketingEmails: Boolean(notificationPrefs.marketingEmails),
    };
  }
  engine.appendAudit(u, 'PROFILE_UPDATED', 'user', u.id, 'Updated account profile and notification preferences.');
  engine.persistState();
  res.json({ user: engine.sanitizeWithHold(u) });
});

app.post('/api/workspace/kyc', requireAuth, (req, res) => {
  const u = req.currentUser!;
  const { docType, docNumber, expiryDate, companyName, notes } = req.body || {};
  if (!['emirates_id', 'passport', 'trade_license'].includes(docType) || !isSafeString(docNumber, 40) || !isSafeString(expiryDate, 30)) {
    return res.status(400).json({
      messageAr: 'يرجى تحديد نوع الوثيقة ورقمها وتاريخ الانتهاء بشكل صحيح.',
      messageEn: 'Please provide valid document type, document number, and expiry date.',
    });
  }
  const cleanNum = docNumber.trim();
  const masked = cleanNum.length > 4 ? `${'*'.repeat(Math.max(4, cleanNum.length - 4))}${cleanNum.slice(-4)}` : '****';
  u.kycStatus = 'pending';
  u.kycSubmission = {
    id: `kyc-${Date.now()}`,
    docType,
    docNumberMasked: masked,
    expiryDate: expiryDate.trim(),
    companyName: typeof companyName === 'string' ? companyName.trim().slice(0, 120) : undefined,
    status: 'pending',
    notes: typeof notes === 'string' ? notes.trim().slice(0, 300) : undefined,
    submittedAt: new Date().toISOString(),
  };
  engine.appendAudit(u, 'KYC_SUBMITTED', 'user', u.id, `Submitted ${docType} (${masked}) for compliance verification.`);
  engine.pushNotification(
    'usr-admin',
    'operational_alert',
    { ar: `طلب توثيق هوية KYC جديد: ${u.fullName.ar}`, en: `New KYC Verification Submission: ${u.fullName.en}` },
    { ar: `نوع الوثيقة: ${docType} — الرقم المقنع: ${masked}.`, en: `Document: ${docType} (${masked}) awaiting review.` }
  );
  engine.persistState();
  res.json({ user: engine.sanitizeWithHold(u) });
});

app.post('/api/workspace/saved-searches', requireAuth, (req, res) => {
  const u = req.currentUser!;
  const b = req.body || {};
  if (!isSafeString(b.name, 80)) {
    return res.status(400).json({ messageAr: 'يرجى إدخال اسم لعملية البحث المحفوظة.', messageEn: 'Please provide a name for this saved search.' });
  }
  if (!Array.isArray(u.savedSearches)) u.savedSearches = [];
  const item = {
    id: `ss-${Date.now()}`,
    name: b.name.trim(),
    query: String(b.query || '').slice(0, 100),
    categorySlug: String(b.categorySlug || 'all'),
    statusFilter: String(b.statusFilter || 'all'),
    emirateFilter: String(b.emirateFilter || 'all'),
    makeFilter: String(b.makeFilter || 'all'),
    minYear: b.minYear ? Number(b.minYear) : undefined,
    maxYear: b.maxYear ? Number(b.maxYear) : undefined,
    minPriceAed: b.minPriceAed ? Number(b.minPriceAed) : undefined,
    maxPriceAed: b.maxPriceAed ? Number(b.maxPriceAed) : undefined,
    maxOdometerKm: b.maxOdometerKm ? Number(b.maxOdometerKm) : undefined,
    fuelFilter: String(b.fuelFilter || 'all'),
    transmissionFilter: String(b.transmissionFilter || 'all'),
    gradeFilter: String(b.gradeFilter || 'all'),
    sortBy: String(b.sortBy || 'ending_soon'),
    createdAt: new Date().toISOString(),
  };
  u.savedSearches.unshift(item);
  u.savedSearches = u.savedSearches.slice(0, 15);
  engine.persistState();
  res.status(201).json({ savedSearches: u.savedSearches, user: engine.sanitizeWithHold(u) });
});

app.delete('/api/workspace/saved-searches/:searchId', requireAuth, (req, res) => {
  const u = req.currentUser!;
  u.savedSearches = (u.savedSearches || []).filter((s) => s.id !== req.params.searchId);
  engine.persistState();
  res.json({ savedSearches: u.savedSearches, user: engine.sanitizeWithHold(u) });
});

app.post('/api/workspace/invoices/:invoiceId/submit-payment', requireAuth, (req, res) => {
  const inv = engine.state.invoices.find((i) => i.id === req.params.invoiceId);
  if (!inv || inv.buyerId !== req.currentUser!.id) {
    return res.status(404).json({ messageAr: 'الفاتورة غير موجودة.', messageEn: 'Invoice not found.' });
  }
  if (inv.status !== 'pending_payment' && inv.status !== 'overdue') {
    return res.status(400).json({ messageAr: 'حالة الفاتورة لا تسمح بإرسال دفعة جديدة.', messageEn: 'Invoice status does not allow new payment submission.' });
  }
  // Never marks as 'paid' directly from client — moves to 'verification_pending' until Finance verifies!
  inv.status = 'verification_pending';
  inv.paymentMethod = 'demo_sandbox_wire';
  engine.appendAudit(
    req.currentUser!,
    'PAYMENT_SUBMITTED_FOR_VERIFICATION',
    'invoice',
    inv.id,
    `Buyer submitted bank wire confirmation for ${inv.invoiceNumber}; awaiting finance verification.`
  );
  engine.pushNotification(
    'usr-finance',
    'payment_due',
    { ar: `إشعار تحويل بنكي بانتظار التحقق: ${inv.invoiceNumber}`, en: `Wire Transfer Pending Verification: ${inv.invoiceNumber}` },
    { ar: `قدّم المشتري إشعار سداد بقيمة ${(inv.totalDueFils / 100).toLocaleString('en-US')} AED.`, en: `Buyer submitted payment notice for ${(inv.totalDueFils / 100).toLocaleString('en-US')} AED.` }
  );
  engine.persistState();
  res.json({ invoice: inv });
});

app.post('/api/workspace/invoices/:invoiceId/after-sales', requireAuth, (req, res) => {
  const inv = engine.state.invoices.find((i) => i.id === req.params.invoiceId);
  if (!inv || inv.buyerId !== req.currentUser!.id) {
    return res.status(404).json({ messageAr: 'الفاتورة غير موجودة.', messageEn: 'Invoice not found.' });
  }
  if (inv.status !== 'paid') {
    return res.status(400).json({ messageAr: 'يجب سداد الفاتورة أولاً قبل جدولة الاستلام أو النقل.', messageEn: 'Invoice must be paid before scheduling pickup or recovery transport.' });
  }
  const { recoveryRequested, recoveryDestination, pickupDate, pickupSlot } = req.body || {};
  inv.afterSales = {
    ...(inv.afterSales || {}),
    recoveryRequested: Boolean(recoveryRequested),
    recoveryDestination: typeof recoveryDestination === 'string' ? recoveryDestination.trim().slice(0, 180) : inv.afterSales?.recoveryDestination,
    recoveryStatus: recoveryRequested ? (inv.afterSales?.recoveryStatus && inv.afterSales.recoveryStatus !== 'none' ? inv.afterSales.recoveryStatus : 'requested') : 'none',
    pickupDate: typeof pickupDate === 'string' ? pickupDate.trim().slice(0, 30) : inv.afterSales?.pickupDate,
    pickupSlot: typeof pickupSlot === 'string' ? pickupSlot.trim().slice(0, 40) : inv.afterSales?.pickupSlot,
    ownershipTransferStatus: inv.afterSales?.ownershipTransferStatus || 'in_progress',
  };
  engine.appendAudit(req.currentUser!, 'AFTER_SALES_SCHEDULED', 'invoice', inv.id, `Buyer scheduled handover/transport for ${inv.invoiceNumber}.`);
  engine.persistState();
  res.json({ invoice: inv });
});

app.post('/api/payments/checkout-session', rateLimit(20), requireAuth, (req, res) => {
  const { purpose, invoiceId, amountAed, idempotencyKey } = req.body || {};
  if (!isSafeString(idempotencyKey, 80)) {
    return res.status(400).json({ messageAr: 'مفتاح منع التكرار مطلوب.', messageEn: 'Idempotency key is required.' });
  }
  const existing = engine.state.paymentTransactions.find((t) => t.idempotencyKey === idempotencyKey && t.userId === req.currentUser!.id);
  if (existing) {
    return res.json({ transaction: existing });
  }

  let amountFils = 0;
  if (purpose === 'invoice_settlement') {
    const inv = engine.state.invoices.find((i) => i.id === invoiceId && i.buyerId === req.currentUser!.id);
    if (!inv || (inv.status !== 'pending_payment' && inv.status !== 'overdue')) {
      return res.status(400).json({ messageAr: 'الفاتورة غير مؤهلة للسداد الفوري.', messageEn: 'Invoice is not eligible for checkout.' });
    }
    amountFils = Math.max(0, inv.totalDueFils - inv.paidFils);
  } else if (purpose === 'security_deposit') {
    const aed = Number(amountAed);
    if (!Number.isFinite(aed) || aed < 1000 || aed > 500000) {
      return res.status(400).json({ messageAr: 'مبلغ التأمين يجب أن يكون بين 1,000 و 500,000 درهم.', messageEn: 'Deposit amount must be between 1,000 and 500,000 AED.' });
    }
    amountFils = aedToFils(Math.round(aed));
  } else {
    return res.status(400).json({ messageAr: 'غرض الدفع غير صالح.', messageEn: 'Invalid payment purpose.' });
  }

  const tx = {
    id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    idempotencyKey,
    invoiceId: purpose === 'invoice_settlement' ? invoiceId : undefined,
    userId: req.currentUser!.id,
    purpose: purpose as 'invoice_settlement' | 'security_deposit',
    amountFils,
    mode: 'sandbox_test' as const,
    gatewayName: 'SAHER Hosted Checkout (Sandbox Test Mode)',
    status: 'initiated' as const,
    createdAt: new Date().toISOString(),
  };
  engine.state.paymentTransactions.unshift(tx);
  engine.persistState();
  res.status(201).json({ transaction: tx });
});

app.post('/api/payments/confirm-test', rateLimit(20), requireAuth, (req, res) => {
  if (!engine.state.settings.demoMode) {
    return res.status(403).json({
      messageAr: 'بوابة الدفع التجريبية معطلة في وضع الإنتاج.',
      messageEn: 'Test checkout confirmation is disabled when Demo Mode is off.',
    });
  }
  const { transactionId } = req.body || {};
  const tx = engine.state.paymentTransactions.find((t) => t.id === transactionId && t.userId === req.currentUser!.id);
  if (!tx) {
    return res.status(404).json({ messageAr: 'معاملة الدفع غير موجودة.', messageEn: 'Payment transaction not found.' });
  }
  if (tx.status === 'succeeded_test') {
    const inv = tx.invoiceId ? engine.state.invoices.find((i) => i.id === tx.invoiceId) : undefined;
    return res.json({ transaction: tx, invoice: inv, user: engine.sanitizeWithHold(req.currentUser!) });
  }

  const receiptNumber = `RCP-SAA-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`;
  tx.status = 'succeeded_test';
  tx.receiptNumber = receiptNumber;
  tx.completedAt = new Date().toISOString();

  let updatedInvoice = undefined;
  if (tx.purpose === 'invoice_settlement' && tx.invoiceId) {
    const inv = engine.state.invoices.find((i) => i.id === tx.invoiceId && i.buyerId === req.currentUser!.id);
    if (inv) {
      inv.paidFils = inv.totalDueFils;
      inv.status = 'paid';
      inv.paidAt = new Date().toISOString();
      inv.paymentMethod = 'hosted_checkout_test';
      inv.receiptNumber = receiptNumber;
      inv.releaseOrderCode = inv.releaseOrderCode || `REL-SAA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
      inv.afterSales = {
        ...(inv.afterSales || {}),
        ownershipTransferStatus: inv.afterSales?.ownershipTransferStatus || 'in_progress',
      };
      updatedInvoice = inv;
      engine.appendAudit(req.currentUser!, 'CHECKOUT_TEST_INVOICE_PAID', 'invoice', inv.id, `Sandbox hosted checkout paid ${inv.invoiceNumber} (${receiptNumber}).`);
      engine.pushNotification(
        req.currentUser!.id,
        'delivery_ready',
        { ar: `تم سداد الفاتورة ${inv.invoiceNumber} (وضع تجريبي)`, en: `Invoice ${inv.invoiceNumber} Paid (Test Mode)` },
        { ar: `رقم الإيصال ${receiptNumber} — إذن التسليم: ${inv.releaseOrderCode}.`, en: `Receipt ${receiptNumber} — Release Order: ${inv.releaseOrderCode}.` }
      );
    }
  } else if (tx.purpose === 'security_deposit') {
    const u = req.currentUser!;
    u.depositFils += tx.amountFils;
    engine.state.deposits.unshift({
      id: `dep-test-${Date.now()}`,
      userId: u.id,
      userName: u.fullName.en,
      amountFils: tx.amountFils,
      type: 'deposit',
      status: 'active',
      reference: receiptNumber,
      notes: 'Sandbox Test Checkout Top-Up',
      createdAt: new Date().toISOString(),
    });
    engine.appendAudit(u, 'CHECKOUT_TEST_DEPOSIT_ADDED', 'deposit', tx.id, `Sandbox test deposit +${tx.amountFils / 100} AED (${receiptNumber}).`);
  }

  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ transaction: tx, invoice: updatedInvoice, user: engine.sanitizeWithHold(req.currentUser!) });
});

app.post('/api/workspace/deposits/request-topup', requireAuth, (req, res) => {
  const u = req.currentUser!;
  const { amountAed, reference, notes } = req.body || {};
  const aed = Number(amountAed);
  if (!Number.isFinite(aed) || aed < 1000 || aed > 2000000) {
    return res.status(400).json({ messageAr: 'يرجى إدخال مبلغ تأمين صحيح (1,000 AED على الأقل).', messageEn: 'Please enter a valid deposit amount (minimum 1,000 AED).' });
  }
  const rec = {
    id: `dep-top-${Date.now()}`,
    userId: u.id,
    userName: u.fullName.en,
    amountFils: aedToFils(Math.round(aed)),
    type: 'topup_request' as const,
    status: 'pending_review' as const,
    reference: isSafeString(reference, 60) ? reference.trim() : `TOP-${Math.floor(10000 + Math.random() * 89999)}`,
    notes: typeof notes === 'string' ? notes.trim().slice(0, 240) : undefined,
    createdAt: new Date().toISOString(),
  };
  engine.state.deposits.unshift(rec);
  engine.appendAudit(u, 'DEPOSIT_TOPUP_REQUESTED', 'deposit', rec.id, `Requested deposit top-up of ${Math.round(aed)} AED (${rec.reference}).`);
  engine.pushNotification(
    'usr-finance',
    'operational_alert',
    { ar: `طلب تعزيز تأمين جديد: ${u.fullName.ar}`, en: `New Deposit Top-Up Request: ${u.fullName.en}` },
    { ar: `المبلغ المطلوب: ${Math.round(aed).toLocaleString('en-US')} AED.`, en: `Requested amount: ${Math.round(aed).toLocaleString('en-US')} AED.` }
  );
  engine.persistState();
  res.status(201).json({ deposit: rec });
});

app.post('/api/workspace/deposits/request-limit-increase', requireAuth, (req, res) => {
  const u = req.currentUser!;
  const { requestedMultiplier, notes } = req.body || {};
  const mult = Number(requestedMultiplier);
  if (!Number.isInteger(mult) || mult <= (u.creditMultiplier || 10) || mult > 25) {
    return res.status(400).json({
      messageAr: 'يرجى اختيار مضاعف حد ائتماني أعلى من المضاعف الحالي وحتى 25x.',
      messageEn: 'Please select a requested credit multiplier higher than your current multiplier up to 25x.',
    });
  }
  const rec = {
    id: `dep-lim-${Date.now()}`,
    userId: u.id,
    userName: u.fullName.en,
    amountFils: u.depositFils,
    type: 'limit_increase_request' as const,
    status: 'pending_review' as const,
    reference: `LIM-${mult}X-${Math.floor(1000 + Math.random() * 8999)}`,
    requestedMultiplier: mult,
    notes: typeof notes === 'string' ? notes.trim().slice(0, 240) : undefined,
    createdAt: new Date().toISOString(),
  };
  engine.state.deposits.unshift(rec);
  engine.appendAudit(u, 'LIMIT_INCREASE_REQUESTED', 'deposit', rec.id, `Requested credit multiplier increase to ${mult}x.`);
  engine.persistState();
  res.status(201).json({ deposit: rec });
});

app.post('/api/workspace/deposits/request-refund', requireAuth, (req, res) => {
  const u = req.currentUser!;
  const heldFils = engine.computeHeldDepositFils(u);
  const availableRefundFils = Math.max(0, u.depositFils - heldFils);
  if (availableRefundFils <= 0) {
    return res.status(400).json({
      messageAr: 'لا يوجد رصيد تأمين حر متاح للاسترداد (الرصيد محجوز مقابل مزايدات أو فواتير قائمة).',
      messageEn: 'No unlocked deposit balance available for refund (balance is held against active bids or unpaid invoices).',
    });
  }
  const rec = {
    id: `dep-ref-${Date.now()}`,
    userId: u.id,
    userName: u.fullName.en,
    amountFils: availableRefundFils,
    type: 'refund_request' as const,
    status: 'pending_review' as const,
    reference: `REF-${Math.floor(10000 + Math.random() * 89999)}`,
    createdAt: new Date().toISOString(),
  };
  engine.state.deposits.unshift(rec);
  engine.appendAudit(u, 'DEPOSIT_REFUND_REQUESTED', 'deposit', rec.id, `Requested deposit refund of ${(availableRefundFils / 100).toLocaleString('en-US')} AED.`);
  engine.persistState();
  res.json({ deposit: rec });
});

app.post('/api/disputes', requireAuth, (req, res) => {
  const { lotId, subject, details } = req.body || {};
  if (!isSafeString(subject, 160) || !isSafeString(details, 1500)) {
    return res.status(400).json({ messageAr: 'يرجى تعبئة موضوع وتفاصيل الاعتراض.', messageEn: 'Please provide subject and details.' });
  }
  const ticket = {
    id: `dsp-${Date.now()}`,
    userId: req.currentUser!.id,
    userName: req.currentUser!.fullName.en,
    lotId: isSafeString(lotId, 64) ? lotId : undefined,
    subject: subject.trim(),
    details: details.trim(),
    status: 'open' as const,
    createdAt: new Date().toISOString(),
  };
  engine.state.disputes.unshift(ticket);
  engine.appendAudit(req.currentUser!, 'DISPUTE_FILED', 'dispute', ticket.id, `Filed compliance objection: ${ticket.subject}`);
  engine.persistState();
  res.status(201).json({ dispute: ticket });
});

// ---------- SERVICE PROVIDER PORTAL (STRICT ISOLATION) ----------
app.get('/api/provider/vehicles', requirePermission('submit_vehicle'), (req, res) => {
  const u = req.currentUser!;
  const isAdmin = u.roles.includes('super_admin') || u.roles.includes('auction_supervisor');
  const provId = u.providerId || u.id;
  const vehicles = isAdmin
    ? engine.state.vehicles
    : engine.state.vehicles.filter((v) => v.providerId === provId);
  const invoices = isAdmin
    ? engine.state.invoices
    : engine.state.invoices.filter((inv) => inv.providerId === provId);
  res.json({ vehicles, invoices, providerId: provId });
});

app.post('/api/provider/vehicles', requirePermission('submit_vehicle'), (req, res) => {
  const u = req.currentUser!;
  const b = req.body || {};
  const lotNumber = String(b.lotNumber || '').trim().toUpperCase();
  const vin = String(b.vin || '').trim().toUpperCase();

  if (!lotNumber || lotNumber.length < 4 || !vin || vin.length < 10) {
    return res.status(400).json({
      messageAr: 'يرجى إدخال رقم لوت صحيح ورقم هيكل VIN لا يقل عن 10 خانات.',
      messageEn: 'Please provide a valid Lot Number and VIN (minimum 10 characters).',
    });
  }

  // Strictly block duplicate Lot numbers
  if (engine.state.vehicles.some((v) => v.lotNumber.toUpperCase() === lotNumber)) {
    return res.status(409).json({
      messageAr: `رقم اللوت ${lotNumber} مستخدم مسبقاً ولا يمكن تكراره.`,
      messageEn: `Lot number ${lotNumber} already exists and cannot be duplicated.`,
    });
  }

  // Check duplicate VIN (allowed ONLY if prior vehicle is unsold/ended for re-listing, flagged in notes)
  const existingVin = engine.state.vehicles.find((v) => v.vin.toUpperCase() === vin);
  if (existingVin && existingVin.lifecycleStage !== 'ended') {
    return res.status(409).json({
      messageAr: `رقم الهيكل VIN (${vin}) مدرج حالياً في مركبة نشطة (${existingVin.lotNumber}). يسمح بإعادة الإدراج فقط بعد إغلاق المزاد السابق.`,
      messageEn: `VIN (${vin}) is already attached to active vehicle ${existingVin.lotNumber}. Re-listing is permitted only after closure.`,
    });
  }

  const categorySlug = String(b.categorySlug || 'suv');
  const defaultPhoto =
    categorySlug === 'saloon' || categorySlug === 'government'
      ? IMG_SEDAN
      : categorySlug === 'luxury'
        ? IMG_COUPE
        : categorySlug === 'trucks' || categorySlug === 'commercial' || categorySlug === 'buses'
          ? IMG_TRUCK
          : IMG_SUV;

  const provId = u.providerId || u.id;
  const provName = u.providerName || u.fullName;

  const extraMedia = Array.isArray(b.mediaUrls)
    ? b.mediaUrls
        .filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 4)
        .slice(0, 6)
        .map((url: string, idx: number) => ({
          id: `m-${Date.now()}-${idx + 2}`,
          url: url.trim(),
          angle: (['side_left', 'side_right', 'rear', 'interior', 'engine', 'odometer'][idx] || 'rear') as Vehicle['media'][number]['angle'],
          label: { ar: `صورة إضافية #${idx + 2}`, en: `Additional Photo #${idx + 2}` },
        }))
    : [];

  // Providers NEVER self-publish; status is strictly 'submitted' awaiting Admin/Inspector approval
  const newVeh: Vehicle = {
    id: `veh-${Date.now()}`,
    lotNumber,
    vin,
    categorySlug,
    make: String(b.make || 'Toyota').trim().slice(0, 60),
    model: String(b.model || 'Land Cruiser').trim().slice(0, 80),
    year: Math.min(2027, Math.max(1990, Number(b.year || 2024))),
    originCountry: b.originCountryEn ? { ar: String(b.originCountryAr || b.originCountryEn).slice(0, 40), en: String(b.originCountryEn).slice(0, 40) } : undefined,
    bodyType: b.bodyTypeEn ? { ar: String(b.bodyTypeAr || b.bodyTypeEn).slice(0, 40), en: String(b.bodyTypeEn).slice(0, 40) } : undefined,
    color: { ar: String(b.colorAr || 'أبيض').slice(0, 40), en: String(b.colorEn || 'White').slice(0, 40) },
    interiorColor: b.interiorColorEn ? { ar: String(b.interiorColorAr || b.interiorColorEn).slice(0, 40), en: String(b.interiorColorEn).slice(0, 40) } : undefined,
    fuelType: { ar: String(b.fuelAr || 'بنزين').slice(0, 40), en: String(b.fuelEn || 'Petrol').slice(0, 40) },
    transmission: { ar: String(b.transAr || 'أوتوماتيك').slice(0, 40), en: String(b.transEn || 'Automatic').slice(0, 40) },
    engineCapacity: b.engineCapacity ? String(b.engineCapacity).slice(0, 40) : undefined,
    cylinders: b.cylinders ? Number(b.cylinders) : undefined,
    doorsCount: b.doorsCount ? Number(b.doorsCount) : undefined,
    seatsCount: b.seatsCount ? Number(b.seatsCount) : undefined,
    gccSpecs: typeof b.gccSpecs === 'boolean' ? b.gccSpecs : true,
    odometerKm: Math.max(0, Number(b.odometerKm || 0)),
    emirate: { ar: String(b.emirateAr || 'أبوظبي').slice(0, 40), en: String(b.emirateEn || 'Abu Dhabi').slice(0, 40) },
    yardLocation: { ar: String(b.yardAr || 'ساحة الاستلام — مصفح').slice(0, 120), en: String(b.yardEn || 'Intake Yard — Mussafah').slice(0, 120) },
    providerId: provId,
    providerName: provName,
    lifecycleStage: 'submitted',
    estimatedValueFils: aedToFils(Math.max(1000, Number(b.estimatedValueAed || 100000))),
    startingPriceFils: aedToFils(Math.max(500, Number(b.startingPriceAed || 75000))),
    reservePriceFils: aedToFils(Math.max(500, Number(b.reservePriceAed || 90000))),
    buyNowEnabled: false,
    videoUrl: typeof b.videoUrl === 'string' && b.videoUrl.trim().startsWith('http') ? b.videoUrl.trim().slice(0, 300) : undefined,
    media: [
      { id: `m-${Date.now()}-1`, url: defaultPhoto, angle: 'front', label: { ar: 'الواجهة الأمامية', en: 'Front View' }, isPrimary: true },
      ...extraMedia,
    ],
    documents: [
      { id: `doc-${Date.now()}`, title: { ar: 'مستندات التوريد والملكية', en: 'Registration & Intake Pack' }, type: 'PDF', verified: false },
    ],
    inspection: {
      inspectorName: 'Pending Technical Inspection',
      inspectedAt: new Date().toISOString(),
      overallGrade: (['A', 'B', 'C', 'D', 'Salvage'].includes(b.overallGrade) ? b.overallGrade : 'B') as Vehicle['inspection']['overallGrade'],
      drivable: Boolean(b.drivable ?? true),
      engineStatus: { ar: String(b.engineStatus || 'يعمل بحالة جيدة'), en: String(b.engineStatus || 'Operational') },
      transmissionStatus: { ar: 'بانتظار مطابقة المفتش', en: 'Pending Inspector Verification' },
      chassisStatus: { ar: String(b.chassisStatus || 'سليم'), en: String(b.chassisStatus || 'Intact') },
      bodyCondition: { ar: String(b.bodyCondition || 'جيد'), en: String(b.bodyCondition || 'Good') },
      keysCount: Math.max(0, Math.min(5, Number(b.keysCount || 2))),
      tiresCondition: { ar: String(b.tiresCondition || '75%'), en: String(b.tiresCondition || '75%') },
      damages: b.damageNotes
        ? [{ area: { ar: 'ملاحظات الأضرار المعلنة', en: 'Disclosed Damage Notes' }, severity: 'moderate', notes: { ar: String(b.damageNotes).slice(0, 300), en: String(b.damageNotes).slice(0, 300) } }]
        : [],
      notes: {
        ar: existingVin ? `إعادة إدراج نظامية لمركبة سابقة (${existingVin.lotNumber}). ${String(b.notes || '')}` : String(b.notes || 'مقدمة للمراجعة والاعتماد.'),
        en: existingVin ? `Authorized re-listing of prior vehicle (${existingVin.lotNumber}). ${String(b.notes || '')}` : String(b.notes || 'Submitted for technical review and approval.'),
      },
      reportCode: `REQ-${lotNumber}`,
      has360Media: false,
    },
    lifecycle: [
      {
        id: `lc-${Date.now()}`,
        stage: 'submitted',
        label: { ar: 'تقديم طلب إدراج مركبة للمراجعة', en: 'Vehicle Listing Submitted for Review' },
        actorName: u.fullName.en,
        actorRole: u.primaryRole,
        timestamp: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  engine.state.vehicles.unshift(newVeh);
  engine.appendAudit(u, 'VEHICLE_SUBMITTED', 'vehicle', newVeh.id, `Provider ${provId} submitted vehicle ${newVeh.lotNumber} (VIN: ${newVeh.vin}).`);
  engine.pushNotification(
    'usr-admin',
    'operational_alert',
    { ar: `طلب اعتماد مركبة جديدة: ${newVeh.lotNumber}`, en: `New Vehicle Approval Request: ${newVeh.lotNumber}` },
    { ar: `${newVeh.year} ${newVeh.make} ${newVeh.model} من ${provName.ar}.`, en: `${newVeh.year} ${newVeh.make} ${newVeh.model} from ${provName.en}.` }
  );
  engine.persistState();
  res.status(201).json({ vehicle: newVeh });
});

app.patch('/api/provider/vehicles/:vehicleId', requirePermission('submit_vehicle'), (req, res) => {
  const u = req.currentUser!;
  const veh = engine.state.vehicles.find((v) => v.id === req.params.vehicleId);
  if (!veh) return res.status(404).json({ messageAr: 'المركبة غير موجودة.', messageEn: 'Vehicle not found.' });

  const isAdmin = u.roles.includes('super_admin');
  const provId = u.providerId || u.id;
  // Strict provider isolation!
  if (!isAdmin && veh.providerId !== provId) {
    return res.status(403).json({
      messageAr: 'ممنوع: لا يمكن لمقدم المركبات تعديل مركبات تابعة لمقدم آخر.',
      messageEn: 'Forbidden: Service providers cannot view or edit vehicles belonging to another provider.',
    });
  }
  if (!isAdmin && !['draft', 'submitted', 'needs_info'].includes(veh.lifecycleStage)) {
    return res.status(400).json({
      messageAr: 'لا يمكن تعديل المركبة بعد اعتمادها أو إدراجها في مزاد مباشر.',
      messageEn: 'Vehicle cannot be modified after approval or live auction entry.',
    });
  }

  const { startingPriceAed, reservePriceAed, notes } = req.body || {};
  if (typeof startingPriceAed === 'number' && startingPriceAed > 0) {
    veh.startingPriceFils = aedToFils(startingPriceAed);
  }
  if (typeof reservePriceAed === 'number' && reservePriceAed > 0) {
    veh.reservePriceFils = aedToFils(reservePriceAed);
  }
  if (isSafeString(notes, 400)) {
    veh.inspection.notes = { ar: notes, en: notes };
  }
  if (veh.lifecycleStage === 'needs_info') {
    veh.lifecycleStage = 'submitted';
  }
  veh.updatedAt = new Date().toISOString();
  engine.appendAudit(u, 'VEHICLE_UPDATED_BY_PROVIDER', 'vehicle', veh.id, `Updated pre-approval details for ${veh.lotNumber}.`);
  engine.persistState();
  res.json({ vehicle: veh });
});

// ---------- OPERATIONS & SUPER ADMIN ROUTES ----------
app.get('/api/admin/overview', requireAuth, (req, res) => {
  const u = req.currentUser!;
  const allowed =
    engine.hasPermission(u, 'approve_vehicle') ||
    engine.hasPermission(u, 'manage_auctions') ||
    engine.hasPermission(u, 'manage_finance') ||
    engine.hasPermission(u, 'manage_users') ||
    engine.hasPermission(u, 'view_audit_logs');

  if (!allowed) {
    return res.status(403).json({
      error: 'FORBIDDEN',
      messageAr: 'الوصول إلى لوحة الإدارة مقصور على الموظفين المخولين ومدير النظام فقط.',
      messageEn: 'Admin & Operations access is restricted to authorized staff and Super Admins.',
    });
  }

  res.json({
    vehicles: engine.state.vehicles,
    auctions: engine.state.auctions,
    lots: engine.getAllEnrichedLots(),
    users: engine.hasPermission(u, 'manage_users') ? engine.state.users.map((usr) => engine.sanitizeWithHold(usr)) : [],
    invoices: engine.state.invoices,
    deposits: engine.state.deposits,
    paymentTransactions: engine.state.paymentTransactions,
    feeRules: engine.state.feeRules,
    auditLogs: engine.state.auditLogs.slice(0, 150),
    disputes: engine.state.disputes,
    roleMatrix: engine.state.roleMatrix,
  });
});

app.post('/api/admin/vehicles/:vehicleId/inspection', requirePermission('approve_vehicle'), (req, res) => {
  const veh = engine.state.vehicles.find((v) => v.id === req.params.vehicleId);
  if (!veh) return res.status(404).json({ messageAr: 'المركبة غير موجودة.', messageEn: 'Vehicle not found.' });
  const b = req.body || {};
  if (b.overallGrade && ['A', 'B', 'C', 'D', 'Salvage'].includes(b.overallGrade)) {
    veh.inspection.overallGrade = b.overallGrade;
  }
  if (typeof b.drivable === 'boolean') veh.inspection.drivable = b.drivable;
  if (isSafeString(b.engineStatus, 160)) veh.inspection.engineStatus = { ar: b.engineStatus, en: b.engineStatus };
  if (isSafeString(b.transmissionStatus, 160)) veh.inspection.transmissionStatus = { ar: b.transmissionStatus, en: b.transmissionStatus };
  if (isSafeString(b.chassisStatus, 160)) veh.inspection.chassisStatus = { ar: b.chassisStatus, en: b.chassisStatus };
  if (isSafeString(b.bodyCondition, 200)) veh.inspection.bodyCondition = { ar: b.bodyCondition, en: b.bodyCondition };
  if (typeof b.keysCount === 'number') veh.inspection.keysCount = Math.max(0, Math.min(6, b.keysCount));
  if (isSafeString(b.tiresCondition, 100)) veh.inspection.tiresCondition = { ar: b.tiresCondition, en: b.tiresCondition };
  if (isSafeString(b.notes, 500)) veh.inspection.notes = { ar: b.notes, en: b.notes };
  if (typeof b.has360Media === 'boolean') veh.inspection.has360Media = b.has360Media;
  if (Array.isArray(b.damages)) {
    veh.inspection.damages = b.damages.slice(0, 12);
  }
  if (isSafeString(b.inspectionHours, 160)) veh.inspectionHours = { ar: b.inspectionHours, en: b.inspectionHours };
  if (typeof b.mapsUrl === 'string' && b.mapsUrl.trim().startsWith('http')) veh.mapsUrl = b.mapsUrl.trim().slice(0, 300);
  if (isSafeString(b.accessInstructions, 250)) veh.accessInstructions = { ar: b.accessInstructions, en: b.accessInstructions };

  veh.inspection.inspectorName = `${req.currentUser!.fullName.en} (Certified)`;
  veh.inspection.inspectedAt = new Date().toISOString();
  veh.updatedAt = new Date().toISOString();
  engine.appendAudit(req.currentUser!, 'INSPECTION_REPORT_UPDATED', 'vehicle', veh.id, `Updated technical inspection report for ${veh.lotNumber} (Grade ${veh.inspection.overallGrade}).`);
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ vehicle: veh });
});

app.post('/api/admin/vehicles/:vehicleId/review', requirePermission('approve_vehicle'), (req, res) => {
  const veh = engine.state.vehicles.find((v) => v.id === req.params.vehicleId);
  if (!veh) return res.status(404).json({ messageAr: 'المركبة غير موجودة.', messageEn: 'Vehicle not found.' });

  const { decision, reason, grade } = req.body || {};
  if (!['approve', 'needs_info', 'reject'].includes(decision)) {
    return res.status(400).json({ messageAr: 'قرار مراجعة غير صالح.', messageEn: 'Invalid review decision.' });
  }
  if ((decision === 'reject' || decision === 'needs_info') && !isSafeString(reason, 400)) {
    return res.status(400).json({
      messageAr: 'يجب ذكر السبب عند الرفض أو طلب الاستكمال.',
      messageEn: 'A reason is required when rejecting or requesting additional information.',
    });
  }

  if (decision === 'approve') {
    veh.lifecycleStage = 'approved';
    veh.rejectionReason = undefined;
    veh.inspection.inspectorName = `${req.currentUser!.fullName.en} (Verified)`;
    if (grade && ['A', 'B', 'C', 'D', 'Salvage'].includes(grade)) {
      veh.inspection.overallGrade = grade;
    }
    veh.documents.forEach((d) => (d.verified = true));
    veh.lifecycle.push({
      id: `lc-${Date.now()}`,
      stage: 'approved',
      label: { ar: 'اعتماد فني وإداري للإدراج بالمزاد', en: 'Technically & Administratively Approved' },
      actorName: req.currentUser!.fullName.en,
      actorRole: req.currentUser!.primaryRole,
      timestamp: new Date().toISOString(),
    });
    const provUser = engine.state.users.find((u) => u.providerId === veh.providerId);
    if (provUser) {
      engine.pushNotification(
        provUser.id,
        'vehicle_approved',
        { ar: `تم اعتماد المركبة ${veh.lotNumber}`, en: `Vehicle ${veh.lotNumber} Approved` },
        { ar: 'تم اعتماد مركبتك وهي جاهزة الآن للجدولة في المزاد القادم.', en: 'Your vehicle passed review and is ready for auction scheduling.' }
      );
    }
  } else if (decision === 'needs_info') {
    veh.lifecycleStage = 'needs_info';
    veh.rejectionReason = reason;
    veh.lifecycle.push({
      id: `lc-${Date.now()}`,
      stage: 'needs_info',
      label: { ar: 'طلب استكمال بيانات المركبة', en: 'Additional Info Requested' },
      actorName: req.currentUser!.fullName.en,
      actorRole: req.currentUser!.primaryRole,
      timestamp: new Date().toISOString(),
      notes: { ar: reason, en: reason },
    });
  } else {
    veh.lifecycleStage = 'draft';
    veh.rejectionReason = reason;
    const provUser = engine.state.users.find((u) => u.providerId === veh.providerId);
    if (provUser) {
      engine.pushNotification(
        provUser.id,
        'vehicle_rejected',
        { ar: `تم رفض المركبة ${veh.lotNumber}`, en: `Vehicle ${veh.lotNumber} Rejected` },
        { ar: `السبب: ${reason}`, en: `Reason: ${reason}` }
      );
    }
  }

  veh.updatedAt = new Date().toISOString();
  engine.appendAudit(req.currentUser!, `VEHICLE_REVIEW_${String(decision).toUpperCase()}`, 'vehicle', veh.id, `Decision ${decision} on ${veh.lotNumber}.`);
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ vehicle: veh });
});

app.post('/api/admin/auctions', requirePermission('manage_auctions'), (req, res) => {
  const { titleAr, titleEn, type, emirateAr, emirateEn, vehicleIds, durationHours, allowPreBid, launchImmediately } = req.body || {};
  if (!isSafeString(titleEn, 160) || !Array.isArray(vehicleIds) || vehicleIds.length === 0) {
    return res.status(400).json({
      messageAr: 'يرجى إدخال عنوان المزاد واختيار مركبة معتمدة واحدة على الأقل.',
      messageEn: 'Please provide an auction title and select at least one approved vehicle.',
    });
  }

  // Strictly enforce: CANNOT publish unapproved vehicles!
  const selectedVehicles = vehicleIds
    .map((id: string) => engine.state.vehicles.find((v) => v.id === id))
    .filter((v): v is Vehicle => Boolean(v));

  if (selectedVehicles.some((v) => v.lifecycleStage !== 'approved')) {
    return res.status(400).json({
      messageAr: 'مرفوض: لا يمكن إدراج مركبة في مزاد قبل اعتمادها رسمياً.',
      messageEn: 'Rejected: Unapproved vehicles cannot be scheduled or published in an auction.',
    });
  }

  const now = Date.now();
  const durMs = Math.max(1, Math.min(168, Number(durationHours || 6))) * 60 * 60 * 1000;
  const startsAt = launchImmediately ? new Date(now).toISOString() : new Date(now + 2 * 60 * 60 * 1000).toISOString();
  const endsAt = new Date(new Date(startsAt).getTime() + durMs).toISOString();
  const auctionId = `auc-${Date.now()}`;
  const code = `SAAED-AUC-${new Date().getFullYear()}-${engine.state.auctions.length + 42}`;

  const createdLotIds: string[] = [];
  selectedVehicles.forEach((v, idx) => {
    const lotId = `lot-${Date.now()}-${idx + 1}`;
    createdLotIds.push(lotId);
    const lot: AuctionLot = {
      id: lotId,
      auctionId,
      vehicleId: v.id,
      sequenceOrder: idx + 1,
      status: launchImmediately ? 'live' : 'starting_soon',
      startsAt,
      endsAt,
      currentBidFils: v.startingPriceFils,
      startingPriceFils: v.startingPriceFils,
      reservePriceFils: v.reservePriceFils,
      reserveMet: false,
      buyNowEnabled: v.buyNowEnabled,
      buyNowPriceFils: v.buyNowPriceFils,
      bidCount: 0,
      extensionCount: 0,
      allowPreBid: Boolean(allowPreBid),
    };
    engine.state.lots.unshift(lot);
    v.lifecycleStage = launchImmediately ? 'live' : 'scheduled';
    v.lifecycle.push({
      id: `lc-${Date.now()}-${idx}`,
      stage: v.lifecycleStage,
      label: {
        ar: launchImmediately ? `إطلاق المزايدة المباشرة في ${code}` : `جدولة في المزاد ${code}`,
        en: launchImmediately ? `Launched Live in ${code}` : `Scheduled in ${code}`,
      },
      actorName: req.currentUser!.fullName.en,
      actorRole: req.currentUser!.primaryRole,
      timestamp: new Date().toISOString(),
    });
    engine.pushPulse({
      kind: launchImmediately ? 'live' : 'added',
      lotId,
      lotNumber: v.lotNumber,
      vehicleLabel: `${v.year} ${v.make} ${v.model}`,
      amountFils: v.startingPriceFils,
    });
  });

  const auction: Auction = {
    id: auctionId,
    code,
    title: { ar: isSafeString(titleAr, 160) ? titleAr.trim() : titleEn.trim(), en: titleEn.trim() },
    type: ['timed', 'live_hall', 'government_fleet', 'salvage'].includes(type) ? type : 'live_hall',
    emirate: { ar: String(emirateAr || 'أبوظبي'), en: String(emirateEn || 'Abu Dhabi') },
    status: launchImmediately ? 'live' : 'published',
    startsAt,
    endsAt,
    antiSnipeWindowSec: engine.state.settings.antiSnipeWindowSec,
    antiSnipeExtensionSec: engine.state.settings.antiSnipeExtensionSec,
    allowPreBid: Boolean(allowPreBid),
    createdBy: req.currentUser!.id,
    approvedBy: req.currentUser!.id,
    lotIds: createdLotIds,
    lifecycle: [
      {
        id: `alc-${Date.now()}`,
        stage: launchImmediately ? 'live' : 'published',
        label: { ar: 'اعتماد ونشر المزاد', en: 'Auction Approved & Published' },
        actorName: req.currentUser!.fullName.en,
        actorRole: req.currentUser!.primaryRole,
        timestamp: new Date().toISOString(),
      },
    ],
  };

  engine.state.auctions.unshift(auction);
  engine.appendAudit(req.currentUser!, 'AUCTION_CREATED', 'auction', auction.id, `Created auction ${code} with ${createdLotIds.length} approved lots.`);
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.status(201).json({ auction });
});

app.post('/api/admin/lots/:lotId/action', requireAuth, (req, res) => {
  const { action } = req.body || {};
  const lot = engine.state.lots.find((l) => l.id === req.params.lotId);
  if (!lot) return res.status(404).json({ messageAr: 'اللوت غير موجود.', messageEn: 'Lot not found.' });

  if (action === 'approve_sale' || action === 'reject_sale') {
    if (!engine.hasPermission(req.currentUser, 'approve_results')) {
      return res.status(403).json({ messageAr: 'لا تملك صلاحية اعتماد النتائج.', messageEn: 'Missing approve_results permission.' });
    }
    const result = engine.approveLotResult(lot.id, req.currentUser!, action === 'approve_sale' ? 'approve' : 'reject');
    if (!result.ok) return res.status(400).json({ messageAr: result.error, messageEn: result.error });
    return res.json(result);
  }

  if (!engine.hasPermission(req.currentUser, 'manage_auctions')) {
    return res.status(403).json({ messageAr: 'لا تملك صلاحية إدارة المزادات.', messageEn: 'Missing manage_auctions permission.' });
  }

  if (action === 'extend_5m') {
    const base = Math.max(Date.now(), new Date(lot.endsAt).getTime());
    lot.endsAt = new Date(base + 5 * 60 * 1000).toISOString();
    lot.extensionCount += 1;
    if (lot.status === 'ended') lot.status = 'live';
    engine.appendAudit(req.currentUser!, 'LOT_EXTENDED_MANUAL', 'lot', lot.id, 'Supervisor extended lot timer by 5 minutes.');
  } else if (action === 'close_now') {
    engine.finalizeLotClosure(lot);
  } else if (action === 'open_now') {
    lot.status = 'live';
    lot.startsAt = new Date().toISOString();
    if (new Date(lot.endsAt).getTime() <= Date.now()) {
      lot.endsAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    }
    engine.appendAudit(req.currentUser!, 'LOT_OPENED_LIVE', 'lot', lot.id, 'Supervisor opened lot for live bidding.');
  } else if (action === 'clear_flag') {
    lot.flaggedForReview = false;
    lot.flagReason = undefined;
    engine.appendAudit(req.currentUser!, 'ANOMALY_FLAG_CLEARED', 'lot', lot.id, 'Supervisor reviewed and cleared bid velocity alert.');
  }

  engine.persistState();
  const enriched = engine.enrichLot(lot);
  if (enriched) broadcastWs({ type: 'lot:updated', lot: enriched, serverTimeMs: Date.now() });
  return res.json({ ok: true, lot: enriched });
});

app.post('/api/admin/auctions/:auctionId/action', requirePermission('manage_auctions'), (req, res) => {
  const auc = engine.state.auctions.find((a) => a.id === req.params.auctionId);
  if (!auc) return res.status(404).json({ messageAr: 'المزاد غير موجود.', messageEn: 'Auction not found.' });
  const { action, extendMinutes, reason } = req.body || {};

  if (action === 'pause') {
    auc.status = 'paused';
    engine.appendAudit(req.currentUser!, 'AUCTION_PAUSED', 'auction', auc.id, `Paused auction ${auc.code}${reason ? `: ${reason}` : ''}.`);
  } else if (action === 'resume') {
    auc.status = new Date(auc.startsAt).getTime() <= Date.now() ? 'live' : 'published';
    engine.appendAudit(req.currentUser!, 'AUCTION_RESUMED', 'auction', auc.id, `Resumed auction ${auc.code}.`);
  } else if (action === 'extend') {
    const mins = Math.max(1, Math.min(1440, Number(extendMinutes || 15)));
    if (!isSafeString(reason, 240)) {
      return res.status(400).json({ messageAr: 'يجب كتابة سبب تمديد المزاد في سجل التدقيق.', messageEn: 'A reason is required to extend an auction.' });
    }
    const newEnd = new Date(Math.max(Date.now(), new Date(auc.endsAt).getTime()) + mins * 60 * 1000).toISOString();
    auc.endsAt = newEnd;
    for (const lot of engine.state.lots) {
      if (lot.auctionId === auc.id && (lot.status === 'live' || lot.status === 'ending_soon')) {
        lot.endsAt = new Date(Math.max(Date.now(), new Date(lot.endsAt).getTime()) + mins * 60 * 1000).toISOString();
        lot.extensionCount += 1;
      }
    }
    engine.appendAudit(req.currentUser!, 'AUCTION_EXTENDED', 'auction', auc.id, `Extended ${auc.code} by ${mins}m. Reason: ${reason.trim()}`);
  } else if (action === 'close') {
    auc.status = 'closed';
    for (const lot of engine.state.lots) {
      if (lot.auctionId === auc.id && (lot.status === 'live' || lot.status === 'ending_soon' || lot.status === 'starting_soon')) {
        engine.finalizeLotClosure(lot);
      }
    }
    engine.appendAudit(req.currentUser!, 'AUCTION_CLOSED', 'auction', auc.id, `Closed auction ${auc.code}.`);
  } else if (action === 'archive') {
    auc.status = 'archived';
    engine.appendAudit(req.currentUser!, 'AUCTION_ARCHIVED', 'auction', auc.id, `Archived auction ${auc.code}.`);
  } else {
    return res.status(400).json({ messageAr: 'إجراء غير صالح.', messageEn: 'Invalid auction action.' });
  }

  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ auction: auc });
});

app.post('/api/admin/lots/:lotId/relist', requirePermission('manage_auctions'), (req, res) => {
  const oldLot = engine.state.lots.find((l) => l.id === req.params.lotId);
  if (!oldLot) return res.status(404).json({ messageAr: 'اللوت غير موجود.', messageEn: 'Lot not found.' });
  if (oldLot.status !== 'unsold') {
    return res.status(400).json({ messageAr: 'يُسمح بإعادة الإدراج فقط للمركبات غير المباعة.', messageEn: 'Only unsold lots can be relisted.' });
  }
  const veh = engine.state.vehicles.find((v) => v.id === oldLot.vehicleId);
  if (!veh) return res.status(404).json({ messageAr: 'المركبة غير موجودة.', messageEn: 'Vehicle not found.' });

  const { targetAuctionId, startingPriceAed, reservePriceAed, launchImmediately } = req.body || {};
  let targetAuction = targetAuctionId ? engine.state.auctions.find((a) => a.id === targetAuctionId) : null;
  if (!targetAuction) {
    targetAuction = engine.state.auctions.find((a) => a.status === 'published' || a.status === 'live');
  }
  if (!targetAuction) {
    return res.status(400).json({ messageAr: 'يرجى تحديد مزاد نشط أو مجدول لإعادة الإدراج.', messageEn: 'Please select an active or scheduled target auction for relisting.' });
  }

  const startFils = startingPriceAed ? aedToFils(Number(startingPriceAed)) : veh.startingPriceFils;
  const reserveFils = reservePriceAed ? aedToFils(Number(reservePriceAed)) : veh.reservePriceFils;
  const now = Date.now();
  const isLive = Boolean(launchImmediately) || targetAuction.status === 'live';
  const newLotId = `lot-rel-${now}`;
  const newLot: AuctionLot = {
    id: newLotId,
    auctionId: targetAuction.id,
    vehicleId: veh.id,
    sequenceOrder: targetAuction.lotIds.length + 1,
    status: isLive ? 'live' : 'starting_soon',
    startsAt: isLive ? new Date(now).toISOString() : targetAuction.startsAt,
    endsAt: new Date(targetAuction.endsAt).getTime() > now ? targetAuction.endsAt : new Date(now + 6 * 3600 * 1000).toISOString(),
    currentBidFils: startFils,
    startingPriceFils: startFils,
    reservePriceFils: reserveFils,
    reserveMet: false,
    buyNowEnabled: veh.buyNowEnabled,
    buyNowPriceFils: veh.buyNowPriceFils,
    bidCount: 0,
    extensionCount: 0,
    allowPreBid: targetAuction.allowPreBid,
  };
  engine.state.lots.unshift(newLot);
  targetAuction.lotIds.push(newLotId);
  veh.lifecycleStage = isLive ? 'live' : 'scheduled';
  veh.postAuctionStatus = 'relisted';
  veh.startingPriceFils = startFils;
  veh.reservePriceFils = reserveFils;
  veh.updatedAt = new Date().toISOString();
  veh.lifecycle.push({
    id: `lc-rel-${now}`,
    stage: veh.lifecycleStage,
    label: { ar: `إعادة إدراج في المزاد ${targetAuction.code}`, en: `Relisted in Auction ${targetAuction.code}` },
    actorName: req.currentUser!.fullName.en,
    actorRole: req.currentUser!.primaryRole,
    timestamp: new Date().toISOString(),
  });
  engine.appendAudit(req.currentUser!, 'LOT_RELISTED', 'lot', newLotId, `Relisted unsold vehicle ${veh.lotNumber} into ${targetAuction.code}.`);
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.status(201).json({ lot: engine.enrichLot(newLot) });
});

// ---------- FINANCE ROUTES ----------
app.post('/api/finance/invoices/:invoiceId/verify-payment', requirePermission('manage_finance'), (req, res) => {
  const inv = engine.state.invoices.find((i) => i.id === req.params.invoiceId);
  if (!inv) return res.status(404).json({ messageAr: 'الفاتورة غير موجودة.', messageEn: 'Invoice not found.' });

  inv.paidFils = inv.totalDueFils;
  inv.status = 'paid';
  inv.paidAt = new Date().toISOString();
  inv.paymentMethod = 'bank_transfer_verified';
  inv.releaseOrderCode = `REL-SAA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;

  engine.appendAudit(
    req.currentUser!,
    'PAYMENT_VERIFIED_RELEASE_ISSUED',
    'invoice',
    inv.id,
    `Verified payment of ${(inv.totalDueFils / 100).toLocaleString('en-US')} AED for ${inv.invoiceNumber}; issued ${inv.releaseOrderCode}.`
  );
  engine.pushNotification(
    inv.buyerId,
    'delivery_ready',
    { ar: `تم اعتماد الدفع وإصدار إذن التسليم ${inv.releaseOrderCode}`, en: `Payment Verified & Release Order Issued: ${inv.releaseOrderCode}` },
    { ar: 'يمكنك الآن جدولة استلام المركبة من الساحة باستخدام رمز التسليم.', en: 'Your vehicle is cleared for yard collection using your Release Order code.' }
  );
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ invoice: inv });
});

app.post('/api/finance/invoices/:invoiceId/confirm-delivery', requirePermission('manage_finance'), (req, res) => {
  const inv = engine.state.invoices.find((i) => i.id === req.params.invoiceId);
  if (!inv || inv.status !== 'paid') {
    return res.status(400).json({ messageAr: 'يجب التحقق من سداد الفاتورة قبل تأكيد التسليم.', messageEn: 'Invoice must be paid before confirming delivery.' });
  }
  inv.deliveryConfirmedAt = new Date().toISOString();
  const veh = engine.state.vehicles.find((v) => v.id === inv.vehicleId);
  if (veh) {
    veh.lifecycleStage = 'settled';
    veh.lifecycle.push({
      id: `lc-${Date.now()}`,
      stage: 'settled',
      label: { ar: 'تأكيد استلام المركبة وإغلاق الملف', en: 'Vehicle Handover Confirmed & Settled' },
      actorName: req.currentUser!.fullName.en,
      actorRole: req.currentUser!.primaryRole,
      timestamp: new Date().toISOString(),
    });
  }
  engine.appendAudit(req.currentUser!, 'DELIVERY_CONFIRMED', 'invoice', inv.id, `Confirmed vehicle delivery for ${inv.invoiceNumber}.`);
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ invoice: inv });
});

app.post('/api/finance/deposits/:depositId/approve-refund', requirePermission('manage_finance'), (req, res) => {
  const dep = engine.state.deposits.find((d) => d.id === req.params.depositId);
  if (!dep) return res.status(404).json({ error: 'NOT_FOUND' });
  dep.status = 'completed';
  dep.type = 'refund_approved';
  const user = engine.state.users.find((u) => u.id === dep.userId);
  if (user) {
    user.depositFils = Math.max(0, user.depositFils - dep.amountFils);
  }
  engine.appendAudit(req.currentUser!, 'DEPOSIT_REFUND_APPROVED', 'deposit', dep.id, `Approved refund ${dep.reference} (${dep.amountFils / 100} AED).`);
  engine.persistState();
  res.json({ deposit: dep });
});

app.post('/api/finance/deposits/:depositId/review', requirePermission('manage_finance'), (req, res) => {
  const dep = engine.state.deposits.find((d) => d.id === req.params.depositId);
  if (!dep) return res.status(404).json({ messageAr: 'سجل التأمين غير موجود.', messageEn: 'Deposit record not found.' });
  if (dep.status !== 'pending_review') {
    return res.status(400).json({ messageAr: 'تمت مراجعة هذا الطلب مسبقاً.', messageEn: 'This deposit request has already been reviewed.' });
  }
  const { decision, reason } = req.body || {};
  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ messageAr: 'قرار غير صالح.', messageEn: 'Invalid review decision.' });
  }
  const targetUser = engine.state.users.find((u) => u.id === dep.userId);
  if (decision === 'reject') {
    dep.status = 'rejected';
    dep.reason = isSafeString(reason, 240) ? reason.trim() : 'Declined by Finance Officer';
    engine.appendAudit(req.currentUser!, 'DEPOSIT_REQUEST_REJECTED', 'deposit', dep.id, `Rejected ${dep.type} ${dep.reference}: ${dep.reason}`);
    if (targetUser) {
      engine.pushNotification(
        targetUser.id,
        'operational_alert',
        { ar: `تم رفض طلب التأمين (${dep.reference})`, en: `Deposit Request Declined (${dep.reference})` },
        { ar: `السبب: ${dep.reason}`, en: `Reason: ${dep.reason}` }
      );
    }
  } else {
    if (dep.type === 'topup_request') {
      dep.status = 'active';
      dep.type = 'deposit';
      if (targetUser) targetUser.depositFils += dep.amountFils;
      engine.appendAudit(req.currentUser!, 'DEPOSIT_TOPUP_APPROVED', 'deposit', dep.id, `Approved deposit top-up ${dep.reference} (+${dep.amountFils / 100} AED).`);
    } else if (dep.type === 'limit_increase_request') {
      dep.status = 'completed';
      if (targetUser && dep.requestedMultiplier) {
        targetUser.creditMultiplier = dep.requestedMultiplier;
      }
      engine.appendAudit(req.currentUser!, 'CREDIT_LIMIT_MULTIPLIER_APPROVED', 'deposit', dep.id, `Approved multiplier ${dep.requestedMultiplier}x for ${dep.userName}.`);
    } else if (dep.type === 'refund_request') {
      dep.status = 'completed';
      dep.type = 'refund_approved';
      if (targetUser) {
        targetUser.depositFils = Math.max(0, targetUser.depositFils - dep.amountFils);
      }
      engine.appendAudit(req.currentUser!, 'DEPOSIT_REFUND_APPROVED', 'deposit', dep.id, `Approved refund ${dep.reference} (${dep.amountFils / 100} AED).`);
    }
    if (targetUser) {
      engine.pushNotification(
        targetUser.id,
        'operational_alert',
        { ar: `تم اعتماد طلب التأمين/الحد (${dep.reference})`, en: `Deposit / Limit Request Approved (${dep.reference})` },
        { ar: 'تم تحديث رصيد وحد المزايدة في حسابك.', en: 'Your security deposit and bidding limit have been updated.' }
      );
    }
  }
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ deposit: dep });
});

app.post('/api/finance/invoices/:invoiceId/after-sales-update', requirePermission('manage_finance'), (req, res) => {
  const inv = engine.state.invoices.find((i) => i.id === req.params.invoiceId);
  if (!inv) return res.status(404).json({ messageAr: 'الفاتورة غير موجودة.', messageEn: 'Invoice not found.' });
  const { recoveryStatus, ownershipTransferStatus, deliveryProofRef } = req.body || {};
  inv.afterSales = {
    ...(inv.afterSales || {}),
    recoveryStatus: recoveryStatus || inv.afterSales?.recoveryStatus,
    ownershipTransferStatus: ownershipTransferStatus || inv.afterSales?.ownershipTransferStatus,
    deliveryProofRef: typeof deliveryProofRef === 'string' ? deliveryProofRef.trim().slice(0, 80) : inv.afterSales?.deliveryProofRef,
  };
  engine.appendAudit(req.currentUser!, 'AFTER_SALES_UPDATED', 'invoice', inv.id, `Updated after-sales logistics/transfer status for ${inv.invoiceNumber}.`);
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ invoice: inv });
});

app.put('/api/finance/fee-rules', requirePermission('manage_finance'), (req, res) => {
  const { feeRules } = req.body || {};
  if (!Array.isArray(feeRules) || feeRules.length === 0) {
    return res.status(400).json({ messageAr: 'بيانات قواعد الرسوم غير صالحة.', messageEn: 'Invalid fee rules payload.' });
  }
  engine.state.feeRules = feeRules as FeeRule[];
  engine.appendAudit(req.currentUser!, 'FEE_RULES_UPDATED', 'settings', 'feeRules', `Updated ${feeRules.length} fee schedule rules.`);
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ feeRules: engine.state.feeRules });
});

// ---------- SUPER ADMIN RBAC & CMS SETTINGS ----------
app.post('/api/admin/users/:userId/roles', requirePermission('manage_users'), (req, res) => {
  const target = engine.state.users.find((u) => u.id === req.params.userId);
  if (!target) return res.status(404).json({ messageAr: 'المستخدم غير موجود.', messageEn: 'User not found.' });

  const { roles, kycStatus, active } = req.body || {};
  if (target.id === 'usr-admin' && Array.isArray(roles) && !roles.includes('super_admin')) {
    return res.status(400).json({
      messageAr: 'لا يمكن إزالة صلاحية مدير النظام الأعلى عن الحساب الرئيسي.',
      messageEn: 'Cannot remove super_admin role from the primary system administrator.',
    });
  }
  if (Array.isArray(roles) && roles.length > 0) {
    target.roles = roles as UserRole[];
    target.primaryRole = target.roles[0];
  }
  if (kycStatus && ['unverified', 'pending', 'verified', 'rejected', 'expired'].includes(kycStatus)) {
    target.kycStatus = kycStatus;
  }
  if (typeof active === 'boolean' && target.id !== 'usr-admin') {
    target.active = active;
  }
  engine.appendAudit(req.currentUser!, 'USER_ROLES_UPDATED', 'user', target.id, `Updated roles for ${target.email}: ${target.roles.join(', ')}.`);
  engine.persistState();
  res.json({ user: engine.sanitizeWithHold(target) });
});

app.post('/api/admin/users/:userId/kyc-review', requirePermission('manage_users'), (req, res) => {
  const target = engine.state.users.find((u) => u.id === req.params.userId);
  if (!target) return res.status(404).json({ messageAr: 'المستخدم غير موجود.', messageEn: 'User not found.' });
  const { decision, reason, grantBidderRole } = req.body || {};
  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ messageAr: 'قرار غير صالح.', messageEn: 'Invalid KYC decision.' });
  }
  if (decision === 'reject') {
    target.kycStatus = 'rejected';
    if (target.kycSubmission) {
      target.kycSubmission.status = 'rejected';
      target.kycSubmission.rejectionReason = isSafeString(reason, 240) ? reason.trim() : 'Document verification declined';
      target.kycSubmission.reviewedAt = new Date().toISOString();
      target.kycSubmission.reviewedBy = req.currentUser!.fullName.en;
    }
    engine.pushNotification(
      target.id,
      'operational_alert',
      { ar: 'مراجعة التحقق من الهوية KYC — يتطلب إعادة تقديم', en: 'KYC Review — Resubmission Required' },
      { ar: `السبب: ${target.kycSubmission?.rejectionReason || reason}`, en: `Reason: ${target.kycSubmission?.rejectionReason || reason}` }
    );
  } else {
    target.kycStatus = 'verified';
    if (target.kycSubmission) {
      target.kycSubmission.status = 'verified';
      target.kycSubmission.reviewedAt = new Date().toISOString();
      target.kycSubmission.reviewedBy = req.currentUser!.fullName.en;
    }
    if (grantBidderRole && !target.roles.includes('verified_bidder')) {
      target.roles.push('verified_bidder');
      if (target.primaryRole === 'registered_user') target.primaryRole = 'verified_bidder';
    }
    engine.pushNotification(
      target.id,
      'operational_alert',
      { ar: 'تم توثيق هويتك واعتماد حسابك بنجاح', en: 'Your KYC Verification is Approved' },
      { ar: 'أصبح حسابك موثقاً وفق متطلبات الامتثال في منصة ساهر.', en: 'Your identity verification is complete on SAHER.' }
    );
  }
  engine.appendAudit(req.currentUser!, `KYC_${String(decision).toUpperCase()}`, 'user', target.id, `KYC ${decision} for ${target.email}.`);
  engine.persistState();
  res.json({ user: engine.sanitizeWithHold(target) });
});

app.put('/api/admin/role-matrix', requirePermission('manage_users'), (req, res) => {
  const { roleMatrix } = req.body || {};
  if (!roleMatrix || typeof roleMatrix !== 'object') {
    return res.status(400).json({ error: 'INVALID_MATRIX' });
  }
  // Protect super_admin and guest invariants
  roleMatrix.super_admin = engine.state.roleMatrix.super_admin;
  roleMatrix.guest = ['view_public'];
  engine.state.roleMatrix = roleMatrix;
  engine.appendAudit(req.currentUser!, 'ROLE_MATRIX_UPDATED', 'rbac', 'matrix', 'Updated centralized RBAC permission matrix.');
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ roleMatrix: engine.state.roleMatrix });
});

app.put('/api/admin/settings', requirePermission('manage_settings'), (req, res) => {
  const patch = req.body as Partial<PlatformSettings>;
  engine.state.settings = {
    ...engine.state.settings,
    ...patch,
    demoMode: engine.state.settings.demoMode, // Controlled strictly by server env var
  };
  engine.appendAudit(req.currentUser!, 'CMS_SETTINGS_UPDATED', 'settings', 'platform', 'Updated platform CMS settings & bidding policy.');
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ settings: engine.state.settings });
});

app.put('/api/admin/categories', requirePermission('manage_settings'), (req, res) => {
  const { categories } = req.body || {};
  if (!Array.isArray(categories)) return res.status(400).json({ error: 'INVALID_CATEGORIES' });
  engine.state.categories = (categories as Category[]).map((c, i) => ({
    ...c,
    sortOrder: i + 1,
  }));
  engine.appendAudit(req.currentUser!, 'CATEGORIES_UPDATED', 'categories', 'all', `Updated vehicle categories (${categories.length} items).`);
  engine.persistState();
  broadcastWs({ type: 'state:refresh' });
  res.json({ categories: engine.state.categories });
});

// ---------- EXECUTIVE INTELLIGENCE & REPORTS (SINGLE SOURCE OF TRUTH) ----------
app.get('/api/executive/analytics', requirePermission('view_executive'), (req, res) => {
  const analytics = engine.computeExecutiveAnalytics({
    year: String(req.query.year || 'all'),
    month: String(req.query.month || 'all'),
    emirate: String(req.query.emirate || 'all'),
    providerId: String(req.query.providerId || 'all'),
    auctionId: String(req.query.auctionId || 'all'),
    categorySlug: String(req.query.categorySlug || 'all'),
  });
  res.json({
    generatedAt: new Date().toISOString(),
    preparedBy: req.currentUser!.fullName,
    analytics,
  });
});

app.get('/api/reports/data', requirePermission('export_reports'), (req, res) => {
  const reportType = String(req.query.type || 'financial');
  const analytics = engine.computeExecutiveAnalytics();
  const lots = engine.getAllEnrichedLots();

  res.json({
    reportType,
    generatedAt: new Date().toISOString(),
    preparedBy: req.currentUser!.fullName,
    analytics,
    lots,
    invoices: engine.state.invoices,
    bids: engine.state.bids.slice(0, 200),
    auditLogs: engine.hasPermission(req.currentUser, 'view_audit_logs') ? engine.state.auditLogs.slice(0, 200) : [],
    flaggedLots: lots.filter((l) => l.flaggedForReview),
    disputes: engine.state.disputes,
  });
});

// ---------- FRONTEND VITE MIDDLEWARE / PRODUCTION STATIC ----------
async function start() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SAAED Vehicle Auctions server running on http://0.0.0.0:${PORT}`);
  });
}

start();
