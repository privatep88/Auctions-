import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  Auction,
  AuctionLot,
  AuditLog,
  Bid,
  Category,
  DepositRecord,
  DisputeTicket,
  EnrichedLot,
  FeeRule,
  Invoice,
  NotificationItem,
  PermissionKey,
  PlatformSettings,
  PulseEvent,
  User,
  UserRole,
  Vehicle,
  WsServerEvent,
} from '../src/shared/types';
import {
  aedToFils,
  calculateFeeBreakdown,
  getMinIncrementFils,
  selectApplicableFeeRule,
} from '../src/shared/money';
import { createInitialState, type DatabaseState, type StoredUser } from './seed';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'saaed-state.json');

// Session HMAC secret: env var or ephemeral in-memory random bytes (never written to disk)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

interface SessionPayload {
  uid: string;
  exp: number;
  demo?: boolean;
}

export function signSessionToken(uid: string, demo = false): string {
  const payload: SessionPayload = {
    uid,
    exp: Date.now() + 12 * 60 * 60 * 1000,
    demo,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.uid || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: StoredUser): User {
  const { passwordHash: _ph, ...safe } = user;
  return safe;
}

export class AuctionEngine {
  public state: DatabaseState;
  private lotLocks = new Map<string, Promise<unknown>>();
  private broadcaster?: (event: WsServerEvent) => void;
  private recentBidderTimestamps = new Map<string, number[]>();

  constructor(broadcaster?: (event: WsServerEvent) => void) {
    this.broadcaster = broadcaster;
    this.state = this.loadState();
  }

  public setBroadcaster(fn: (event: WsServerEvent) => void) {
    this.broadcaster = fn;
  }

  private loadState(): DatabaseState {
    try {
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.lots)) {
          parsed.settings.demoMode = process.env.DEMO_MODE !== 'false';
          if (!Array.isArray(parsed.paymentTransactions)) {
            parsed.paymentTransactions = [];
          }
          if (!Array.isArray(parsed.disputes)) {
            parsed.disputes = [];
          }
          // Backfill new optional fields on existing users/vehicles without overwriting persisted values
          const seedDefaults = createInitialState();
          for (const u of parsed.users || []) {
            if (!Array.isArray(u.savedSearches)) u.savedSearches = [];
            if (!u.notificationPrefs) {
              u.notificationPrefs = { bidAlerts: true, invoiceAlerts: true, marketingEmails: false };
            }
          }
          for (const v of parsed.vehicles || []) {
            const ref = seedDefaults.vehicles.find((sv) => sv.id === v.id);
            if (ref) {
              v.originCountry = v.originCountry || ref.originCountry;
              v.bodyType = v.bodyType || ref.bodyType;
              v.interiorColor = v.interiorColor || ref.interiorColor;
              v.engineCapacity = v.engineCapacity || ref.engineCapacity;
              v.cylinders = v.cylinders ?? ref.cylinders;
              v.doorsCount = v.doorsCount ?? ref.doorsCount;
              v.seatsCount = v.seatsCount ?? ref.seatsCount;
              v.gccSpecs = v.gccSpecs ?? ref.gccSpecs;
              v.inspectionHours = v.inspectionHours || ref.inspectionHours;
              v.mapsUrl = v.mapsUrl || ref.mapsUrl;
              v.accessInstructions = v.accessInstructions || ref.accessInstructions;
            }
          }
          return parsed;
        }
      }
    } catch {
      // Fall back to fresh institutional seed
    }
    const fresh = createInitialState();
    this.persistState(fresh);
    return fresh;
  }

  public computeUserExposureFils(userId: string, excludeLotId?: string): number {
    let exposure = 0;
    for (const lot of this.state.lots) {
      if (excludeLotId && lot.id === excludeLotId) continue;
      if (
        (lot.status === 'live' || lot.status === 'ending_soon' || lot.status === 'starting_soon' || lot.status === 'pending_approval') &&
        lot.highestBidderId === userId
      ) {
        exposure += lot.currentBidFils;
      }
    }
    for (const inv of this.state.invoices) {
      if (inv.buyerId === userId && (inv.status === 'pending_payment' || inv.status === 'overdue' || inv.status === 'verification_pending')) {
        exposure += Math.max(0, inv.totalDueFils - inv.paidFils);
      }
    }
    return exposure;
  }

  public computeHeldDepositFils(user: StoredUser): number {
    const multiplier = Math.max(1, user.creditMultiplier || this.state.settings.defaultCreditMultiplier || 10);
    const exposure = this.computeUserExposureFils(user.id);
    const requiredHold = Math.ceil(exposure / multiplier);
    return Math.min(user.depositFils, requiredHold);
  }

  public sanitizeWithHold(user: StoredUser): User {
    const safe = sanitizeUser(user);
    safe.heldDepositFils = this.computeHeldDepositFils(user);
    return safe;
  }

  public persistState(state: DatabaseState = this.state) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${STATE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, STATE_FILE);
    } catch (err) {
      console.error('Failed to persist state:', err);
    }
  }

  public broadcast(event: WsServerEvent) {
    if (this.broadcaster) {
      this.broadcaster(event);
    }
  }

  /**
   * Per-lot atomic mutex queue guarantees concurrent bids never race or double-win.
   */
  public async withLotLock<T>(lotId: string, task: () => Promise<T> | T): Promise<T> {
    const prev = this.lotLocks.get(lotId) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((res) => {
      release = res;
    });
    const chained = prev.then(() => next);
    this.lotLocks.set(lotId, chained);
    await prev;
    try {
      return await task();
    } finally {
      release();
      if (this.lotLocks.get(lotId) === chained) {
        this.lotLocks.delete(lotId);
      }
    }
  }

  public hasPermission(user: User | null, perm: PermissionKey): boolean {
    if (!user) return perm === 'view_public';
    if (!user.active) return false;
    return user.roles.some((r) => (this.state.roleMatrix[r] || []).includes(perm));
  }

  public appendAudit(
    actor: Pick<User, 'id' | 'fullName' | 'primaryRole'>,
    action: string,
    entityType: string,
    entityId: string,
    summary: string
  ) {
    const log: AuditLog = {
      id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      actorId: actor.id,
      actorName: actor.fullName.en,
      actorRole: actor.primaryRole,
      action,
      entityType,
      entityId,
      summary,
      timestamp: new Date().toISOString(),
    };
    this.state.auditLogs.unshift(log);
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 500);
    }
  }

  public pushNotification(
    userId: string,
    type: NotificationItem['type'],
    title: { ar: string; en: string },
    message: { ar: string; en: string },
    lotId?: string
  ) {
    const notif: NotificationItem = {
      id: `not-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      userId,
      type,
      title,
      message,
      lotId,
      read: false,
      createdAt: new Date().toISOString(),
    };
    this.state.notifications.unshift(notif);
    if (this.state.notifications.length > 300) {
      this.state.notifications = this.state.notifications.slice(0, 300);
    }
    this.broadcast({ type: 'notification:new', notification: notif });
  }

  public pushPulse(event: Omit<PulseEvent, 'id' | 'timestamp'>) {
    const full: PulseEvent = {
      ...event,
      id: `pls-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
    };
    this.state.pulse.unshift(full);
    if (this.state.pulse.length > 30) {
      this.state.pulse = this.state.pulse.slice(0, 30);
    }
    this.broadcast({ type: 'pulse:event', event: full });
  }

  public enrichLot(lot: AuctionLot): EnrichedLot | null {
    const vehicle = this.state.vehicles.find((v) => v.id === lot.vehicleId);
    const auction = this.state.auctions.find((a) => a.id === lot.auctionId);
    if (!vehicle || !auction) return null;

    const minInc = getMinIncrementFils(lot.currentBidFils, this.state.settings.incrementTiers);
    const nextMinimumBidFils =
      lot.bidCount === 0 ? lot.startingPriceFils : lot.currentBidFils + minInc;

    const recentBids = this.state.bids
      .filter((b) => b.lotId === lot.id)
      .sort((a, b) => new Date(b.serverTimestamp).getTime() - new Date(a.serverTimestamp).getTime())
      .slice(0, 25);

    return {
      ...lot,
      vehicle,
      auctionCode: auction.code,
      auctionTitle: auction.title,
      auctionType: auction.type,
      nextMinimumBidFils,
      recentBids,
    };
  }

  public getAllEnrichedLots(): EnrichedLot[] {
    return this.state.lots
      .map((l) => this.enrichLot(l))
      .filter((x): x is EnrichedLot => x !== null);
  }

  /**
   * Authoritative Server Clock Sweep:
   * - Transitions live lots <= 5 min remaining to 'ending_soon'
   * - Closes expired live/ending_soon lots and determines winner/reserve outcome
   */
  public tickAuctions() {
    const nowMs = Date.now();
    let changed = false;

    for (const lot of this.state.lots) {
      const auction = this.state.auctions.find((a) => a.id === lot.auctionId);
      if (auction?.status === 'paused') {
        continue;
      }
      const startsMs = new Date(lot.startsAt).getTime();
      const endsMs = new Date(lot.endsAt).getTime();

      if (lot.status === 'starting_soon' && nowMs >= startsMs && nowMs < endsMs) {
        lot.status = 'live';
        if (auction && auction.status === 'published') {
          auction.status = 'live';
        }
        const veh = this.state.vehicles.find((v) => v.id === lot.vehicleId);
        if (veh) veh.lifecycleStage = 'live';
        changed = true;
        const enriched = this.enrichLot(lot);
        if (enriched) this.broadcast({ type: 'lot:updated', lot: enriched, serverTimeMs: nowMs });
      }

      if (lot.status === 'live' && endsMs - nowMs <= 5 * 60 * 1000 && endsMs > nowMs) {
        lot.status = 'ending_soon';
        changed = true;
        const enriched = this.enrichLot(lot);
        if (enriched) this.broadcast({ type: 'lot:updated', lot: enriched, serverTimeMs: nowMs });
      }

      if ((lot.status === 'live' || lot.status === 'ending_soon') && nowMs >= endsMs) {
        this.finalizeLotClosure(lot);
        changed = true;
      }
    }

    if (changed) {
      this.persistState();
    }
  }

  public finalizeLotClosure(lot: AuctionLot) {
    const veh = this.state.vehicles.find((v) => v.id === lot.vehicleId);
    if (veh) {
      veh.lifecycleStage = 'ended';
      veh.updatedAt = new Date().toISOString();
    }

    if (lot.bidCount === 0 || !lot.highestBidderId) {
      lot.status = 'unsold';
    } else {
      lot.winnerId = lot.highestBidderId;
      lot.winnerCode = lot.highestBidderCode;
      // Moves to pending_approval so operational/admin workflow approves sale & issues invoice
      lot.status = 'pending_approval';
      this.pushNotification(
        lot.highestBidderId,
        'auction_won',
        {
          ar: `انتهى المزاد على اللوت ${veh?.lotNumber || lot.id} — أنت أعلى مزايد`,
          en: `Auction closed for Lot ${veh?.lotNumber || lot.id} — You are the leading bidder`,
        },
        {
          ar: lot.reserveMet
            ? 'تم بلوغ السعر الاحتياطي وجاري اعتماد النتيجة وإصدار الفاتورة.'
            : 'العرض قيد المراجعة الإدارية لاعتماد السعر الاحتياطي.',
          en: lot.reserveMet
            ? 'Reserve met. Sale approval and invoicing are underway.'
            : 'Bid submitted for reserve approval review.',
        },
        lot.id
      );
    }

    this.appendAudit(
      { id: 'system', fullName: { ar: 'محرك المزادات', en: 'Auction Engine' }, primaryRole: 'super_admin' },
      'LOT_CLOSED',
      'lot',
      lot.id,
      `Lot ${veh?.lotNumber || lot.id} closed with status ${lot.status} at ${lot.currentBidFils / 100} AED.`
    );

    const enriched = this.enrichLot(lot);
    if (enriched) {
      this.broadcast({ type: 'lot:updated', lot: enriched, serverTimeMs: Date.now() });
    }
  }

  /**
   * Server-Authoritative Atomic Bidding Engine
   */
  public async placeBid(params: {
    lotId: string;
    user: StoredUser;
    amountFils: number;
    idempotencyKey: string;
    isBuyNow?: boolean;
  }): Promise<{ ok: true; lot: EnrichedLot; extended: boolean } | { ok: false; code: string; messageAr: string; messageEn: string }> {
    const { lotId, user, amountFils, idempotencyKey, isBuyNow } = params;

    return this.withLotLock(lotId, () => {
      if (!this.hasPermission(user, 'place_bid')) {
        return {
          ok: false,
          code: 'FORBIDDEN_ROLE',
          messageAr: 'صلاحية المزايدة محصورة بالمزايدين المعتمدين فقط. يرجى استكمال التحقق وتفعيل حساب المزايدة.',
          messageEn: 'Bidding is restricted to Verified Bidders. Please complete verification and activate your bidding account.',
        };
      }

      if (!user.termsAcceptedAt) {
        return {
          ok: false,
          code: 'TERMS_NOT_ACCEPTED',
          messageAr: 'يجب الموافقة على شروط وأحكام المزادات قبل إرسال أول مزايدة.',
          messageEn: 'You must accept the Auction Terms & Conditions before placing a bid.',
        };
      }

      // Duplicate idempotency protection
      const existingDup = this.state.bids.find((b) => b.idempotencyKey === idempotencyKey);
      if (existingDup) {
        const current = this.state.lots.find((l) => l.id === lotId);
        const enriched = current ? this.enrichLot(current) : null;
        if (enriched) {
          return { ok: true, lot: enriched, extended: false };
        }
      }

      const lot = this.state.lots.find((l) => l.id === lotId);
      if (!lot) {
        return {
          ok: false,
          code: 'LOT_NOT_FOUND',
          messageAr: 'اللوت المطلوب غير موجود.',
          messageEn: 'Requested lot does not exist.',
        };
      }

      const vehicle = this.state.vehicles.find((v) => v.id === lot.vehicleId);
      const auction = this.state.auctions.find((a) => a.id === lot.auctionId);
      if (!vehicle || !auction) {
        return {
          ok: false,
          code: 'DATA_INTEGRITY',
          messageAr: 'بيانات المركبة أو المزاد غير مكتملة.',
          messageEn: 'Vehicle or auction record incomplete.',
        };
      }

      // Conflict of interest: Service Provider cannot bid on their own vehicle
      if (user.providerId && user.providerId === vehicle.providerId) {
        this.appendAudit(
          user,
          'CONFLICT_OF_INTEREST_BLOCKED',
          'lot',
          lot.id,
          `Blocked self-bidding attempt by provider ${user.providerId} on lot ${vehicle.lotNumber}.`
        );
        this.persistState();
        return {
          ok: false,
          code: 'CONFLICT_OF_INTEREST',
          messageAr: 'لا يسمح لمقدم المركبة بالمزايدة على مركبته الخاصة التزاماً بسياسة منع تضارب المصالح.',
          messageEn: 'Service providers are strictly prohibited from bidding on their own vehicles.',
        };
      }

      if (auction.status === 'paused') {
        return {
          ok: false,
          code: 'AUCTION_PAUSED',
          messageAr: 'تم إيقاف هذا المزاد مؤقتاً من قبل المشرف. ستُستأنف المزايدة فور رفع الإيقاف.',
          messageEn: 'This auction is temporarily paused by operations. Bidding will resume once unpaused.',
        };
      }

      const nowMs = Date.now();
      const endsMs = new Date(lot.endsAt).getTime();
      const isPreBid = lot.status === 'starting_soon' && lot.allowPreBid;

      if (!isPreBid && lot.status !== 'live' && lot.status !== 'ending_soon') {
        return {
          ok: false,
          code: 'LOT_CLOSED',
          messageAr: 'المزايدة مغلقة حالياً على هذا اللوت.',
          messageEn: 'Bidding is currently closed for this lot.',
        };
      }

      if (!isPreBid && nowMs >= endsMs) {
        this.finalizeLotClosure(lot);
        this.persistState();
        return {
          ok: false,
          code: 'LOT_EXPIRED',
          messageAr: 'انتهى وقت المزاد رسمياً حسب توقيت الخادم ولا يمكن قبول مزايدات جديدة.',
          messageEn: 'Auction time has officially expired per server clock. No further bids accepted.',
        };
      }

      if (!Number.isInteger(amountFils) || amountFils <= 0) {
        return {
          ok: false,
          code: 'INVALID_AMOUNT',
          messageAr: 'قيمة المزايدة غير صالحة.',
          messageEn: 'Invalid bid amount.',
        };
      }

      // Buy Now handling
      let finalAmountFils = amountFils;
      if (isBuyNow) {
        if (!lot.buyNowEnabled || !lot.buyNowPriceFils) {
          return {
            ok: false,
            code: 'BUY_NOW_DISABLED',
            messageAr: 'خيار الشراء الفوري غير مفعل لهذا اللوت.',
            messageEn: 'Buy Now is not enabled for this lot.',
          };
        }
        finalAmountFils = lot.buyNowPriceFils;
      } else {
        const minInc = getMinIncrementFils(lot.currentBidFils, this.state.settings.incrementTiers);
        const minAllowed = lot.bidCount === 0 ? lot.startingPriceFils : lot.currentBidFils + minInc;
        if (finalAmountFils < minAllowed) {
          return {
            ok: false,
            code: 'BID_TOO_LOW',
            messageAr: `الحد الأدنى للمزايدة المقبولة هو ${(minAllowed / 100).toLocaleString('en-US')} AED.`,
            messageEn: `Minimum acceptable bid is ${(minAllowed / 100).toLocaleString('en-US')} AED.`,
          };
        }
      }

      // Credit / Deposit limit check (accounting for existing active exposure on OTHER lots/invoices)
      const totalCreditLimitFils = user.depositFils * (user.creditMultiplier || this.state.settings.defaultCreditMultiplier);
      const otherExposureFils = this.computeUserExposureFils(user.id, lot.id);
      const availableForLotFils = Math.max(0, totalCreditLimitFils - otherExposureFils);
      if (!user.roles.includes('super_admin') && finalAmountFils > availableForLotFils) {
        return {
          ok: false,
          code: 'CREDIT_LIMIT_EXCEEDED',
          messageAr: `تتجاوز المزايدة رصيد الحد الائتماني المتاح لك (${(availableForLotFils / 100).toLocaleString('en-US')} AED بعد احتساب الالتزامات القائمة). يرجى تعزيز التأمين المالي.`,
          messageEn: `Bid exceeds your available credit limit (${(availableForLotFils / 100).toLocaleString('en-US')} AED after active commitments). Please top up your security deposit.`,
        };
      }

      // Anti-abuse velocity / collusion review flag (flags for human supervisor review)
      const recentTs = (this.recentBidderTimestamps.get(user.id) || []).filter((ts) => nowMs - ts < 10000);
      recentTs.push(nowMs);
      this.recentBidderTimestamps.set(user.id, recentTs);
      if (recentTs.length >= 6) {
        lot.flaggedForReview = true;
        lot.flagReason = `High-velocity bidding burst detected by ${user.bidderCode} (${recentTs.length} bids / 10s).`;
        this.pushNotification(
          'usr-admin',
          'operational_alert',
          { ar: `تنبيه مراقبة: نشاط مزايدة مرتفع على ${vehicle.lotNumber}`, en: `Review Alert: High bid velocity on ${vehicle.lotNumber}` },
          { ar: `يرجى مراجعة نشاط المزايد ${user.bidderCode} من مركز العمليات.`, en: `Please review bidding activity by ${user.bidderCode} in Mission Control.` },
          lot.id
        );
      }

      const previousHighestId = lot.highestBidderId;

      // Record accepted manual bid
      this.markPreviousBidsOutbid(lot.id);
      const newBid: Bid = {
        id: `bid-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        lotId: lot.id,
        auctionId: lot.auctionId,
        bidderId: user.id,
        bidderCode: user.bidderCode,
        amountFils: finalAmountFils,
        isAutoBid: false,
        isPreBid,
        idempotencyKey,
        serverTimestamp: new Date(nowMs).toISOString(),
        status: 'winning',
      };
      this.state.bids.unshift(newBid);

      lot.currentBidFils = finalAmountFils;
      lot.bidCount += 1;
      lot.highestBidderId = user.id;
      lot.highestBidderCode = user.bidderCode;
      lot.reserveMet = lot.currentBidFils >= lot.reservePriceFils;

      // Notify previous highest bidder if outbid
      if (previousHighestId && previousHighestId !== user.id) {
        this.pushNotification(
          previousHighestId,
          'outbid',
          {
            ar: `تم تجاوز مزايدتك على اللوت ${vehicle.lotNumber}`,
            en: `You have been outbid on Lot ${vehicle.lotNumber}`,
          },
          {
            ar: `السعر الحالي وصل إلى ${(lot.currentBidFils / 100).toLocaleString('en-US')} AED.`,
            en: `Current bid is now ${(lot.currentBidFils / 100).toLocaleString('en-US')} AED.`,
          },
          lot.id
        );
      }

      this.pushNotification(
        user.id,
        'bid_accepted',
        {
          ar: `تم تسجيل مزايدتك بنجاح على ${vehicle.lotNumber}`,
          en: `Bid accepted on ${vehicle.lotNumber}`,
        },
        {
          ar: `قيمة العرض المعتمد: ${(finalAmountFils / 100).toLocaleString('en-US')} AED.`,
          en: `Confirmed bid amount: ${(finalAmountFils / 100).toLocaleString('en-US')} AED.`,
        },
        lot.id
      );

      this.pushPulse({
        kind: isBuyNow ? 'sold' : 'bid',
        lotId: lot.id,
        lotNumber: vehicle.lotNumber,
        vehicleLabel: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        amountFils: finalAmountFils,
        actorHandle: user.bidderCode,
      });

      this.appendAudit(
        user,
        isBuyNow ? 'BUY_NOW_EXECUTED' : 'BID_ACCEPTED',
        'lot',
        lot.id,
        `${isBuyNow ? 'Buy Now' : 'Bid'} ${(finalAmountFils / 100).toLocaleString('en-US')} AED by ${user.bidderCode} on ${vehicle.lotNumber}.`
      );

      let extended = false;
      if (isBuyNow) {
        lot.winnerId = user.id;
        lot.winnerCode = user.bidderCode;
        lot.status = 'pending_approval';
        vehicle.lifecycleStage = 'ended';
      } else {
        // Resolve server-side Auto-Bids (Proxy Bidding)
        this.resolveAutoBids(lot, vehicle);

        // Anti-sniping auto-extension policy
        const windowMs = (auction.antiSnipeWindowSec || this.state.settings.antiSnipeWindowSec) * 1000;
        const extMs = (auction.antiSnipeExtensionSec || this.state.settings.antiSnipeExtensionSec) * 1000;
        if (!isPreBid && endsMs - nowMs <= windowMs && endsMs > nowMs) {
          lot.endsAt = new Date(endsMs + extMs).toISOString();
          lot.extensionCount += 1;
          extended = true;
          this.appendAudit(
            { id: 'system', fullName: { ar: 'محرك المزادات', en: 'Auction Engine' }, primaryRole: 'super_admin' },
            'LOT_AUTO_EXTENDED',
            'lot',
            lot.id,
            `Anti-sniping extended Lot ${vehicle.lotNumber} by ${extMs / 1000}s (extension #${lot.extensionCount}).`
          );
        }
      }

      this.persistState();
      const enriched = this.enrichLot(lot)!;
      this.broadcast({ type: 'lot:updated', lot: enriched, serverTimeMs: Date.now() });
      return { ok: true, lot: enriched, extended };
    });
  }

  public async configureAutoBid(params: {
    lotId: string;
    user: StoredUser;
    maxAmountFils: number;
  }): Promise<{ ok: true; lot: EnrichedLot } | { ok: false; messageAr: string; messageEn: string }> {
    const { lotId, user, maxAmountFils } = params;
    return this.withLotLock(lotId, () => {
      if (!this.hasPermission(user, 'place_bid')) {
        return {
          ok: false,
          messageAr: 'صلاحية المزايدة التلقائية محصورة بالمزايدين المعتمدين.',
          messageEn: 'Auto-Bid is restricted to Verified Bidders.',
        };
      }
      if (!user.termsAcceptedAt) {
        return {
          ok: false,
          messageAr: 'يرجى قبول الشروط والأحكام أولاً.',
          messageEn: 'Please accept Terms & Conditions first.',
        };
      }
      const lot = this.state.lots.find((l) => l.id === lotId);
      const vehicle = lot ? this.state.vehicles.find((v) => v.id === lot.vehicleId) : null;
      const auction = lot ? this.state.auctions.find((a) => a.id === lot.auctionId) : null;
      if (!lot || !vehicle || !auction) {
        return { ok: false, messageAr: 'اللوت غير موجود.', messageEn: 'Lot not found.' };
      }
      if (auction.status === 'paused') {
        return { ok: false, messageAr: 'المزاد متوقف مؤقتاً حالياً.', messageEn: 'Auction is temporarily paused.' };
      }
      if (user.providerId && user.providerId === vehicle.providerId) {
        return {
          ok: false,
          messageAr: 'يُمنع على مقدم المركبة تفعيل المزايدة التلقائية على مركبته.',
          messageEn: 'Service providers cannot set Auto-Bid on their own vehicle.',
        };
      }
      if (lot.status !== 'live' && lot.status !== 'ending_soon' && !(lot.status === 'starting_soon' && lot.allowPreBid)) {
        return { ok: false, messageAr: 'المزاد مغلق على هذا اللوت.', messageEn: 'Bidding is closed on this lot.' };
      }

      if (!Number.isInteger(maxAmountFils) || maxAmountFils <= 0) {
        return { ok: false, messageAr: 'قيمة الحد الأقصى للمزايدة غير صالحة.', messageEn: 'Invalid auto-bid maximum amount.' };
      }

      const creditLimitFils = user.depositFils * (user.creditMultiplier || this.state.settings.defaultCreditMultiplier);
      const otherExposureFils = this.computeUserExposureFils(user.id, lot.id);
      const availableForLotFils = Math.max(0, creditLimitFils - otherExposureFils);
      if (!user.roles.includes('super_admin') && maxAmountFils > availableForLotFils) {
        return {
          ok: false,
          messageAr: `الحد الأقصى يتجاوز سقفك الائتماني المتاح (${(availableForLotFils / 100).toLocaleString('en-US')} AED).`,
          messageEn: `Max ceiling exceeds your available credit limit (${(availableForLotFils / 100).toLocaleString('en-US')} AED).`,
        };
      }

      const minInc = getMinIncrementFils(lot.currentBidFils, this.state.settings.incrementTiers);
      const minRequired = lot.bidCount === 0 ? lot.startingPriceFils : lot.currentBidFils + minInc;
      if (maxAmountFils < minRequired) {
        return {
          ok: false,
          messageAr: `يجب أن لا يقل الحد الأقصى عن ${(minRequired / 100).toLocaleString('en-US')} AED.`,
          messageEn: `Max bid must be at least ${(minRequired / 100).toLocaleString('en-US')} AED.`,
        };
      }

      const existing = this.state.autoBids.find((ab) => ab.lotId === lotId && ab.bidderId === user.id);
      if (existing) {
        existing.maxAmountFils = maxAmountFils;
        existing.active = true;
        existing.updatedAt = new Date().toISOString();
      } else {
        this.state.autoBids.push({
          id: `ab-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          lotId,
          bidderId: user.id,
          bidderCode: user.bidderCode,
          maxAmountFils,
          active: true,
          updatedAt: new Date().toISOString(),
        });
      }

      this.appendAudit(
        user,
        'AUTOBID_CONFIGURED',
        'lot',
        lotId,
        `${user.bidderCode} configured Auto-Bid ceiling on ${vehicle.lotNumber}.`
      );

      this.resolveAutoBids(lot, vehicle);
      this.persistState();

      const enriched = this.enrichLot(lot)!;
      this.broadcast({ type: 'lot:updated', lot: enriched, serverTimeMs: Date.now() });
      return { ok: true, lot: enriched };
    });
  }

  public async cancelAutoBid(params: {
    lotId: string;
    user: StoredUser;
  }): Promise<{ ok: true; lot: EnrichedLot } | { ok: false; messageAr: string; messageEn: string }> {
    const { lotId, user } = params;
    return this.withLotLock(lotId, () => {
      const lot = this.state.lots.find((l) => l.id === lotId);
      const vehicle = lot ? this.state.vehicles.find((v) => v.id === lot.vehicleId) : null;
      if (!lot || !vehicle) {
        return { ok: false, messageAr: 'اللوت غير موجود.', messageEn: 'Lot not found.' };
      }
      const existing = this.state.autoBids.find((ab) => ab.lotId === lotId && ab.bidderId === user.id && ab.active);
      if (!existing) {
        return { ok: false, messageAr: 'لا توجد مزايدة تلقائية نشطة لإلغائها.', messageEn: 'No active Auto-Bid found to cancel.' };
      }
      existing.active = false;
      existing.updatedAt = new Date().toISOString();
      this.appendAudit(
        user,
        'AUTOBID_CANCELLED',
        'lot',
        lotId,
        `${user.bidderCode} cancelled Auto-Bid on ${vehicle.lotNumber}.`
      );
      this.persistState();
      const enriched = this.enrichLot(lot)!;
      return { ok: true, lot: enriched };
    });
  }

  private markPreviousBidsOutbid(lotId: string) {
    for (const b of this.state.bids) {
      if (b.lotId === lotId && b.status === 'winning') {
        b.status = 'outbid';
      }
    }
  }

  private resolveAutoBids(lot: AuctionLot, vehicle: Vehicle) {
    let safety = 0;
    while (safety < 20) {
      safety++;
      // Deterministic tie-breaking: highest maxAmountFils first, then earliest updatedAt timestamp
      const activeAuto = this.state.autoBids
        .filter((ab) => ab.lotId === lot.id && ab.active)
        .sort(
          (a, b) =>
            b.maxAmountFils - a.maxAmountFils ||
            new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
        );

      if (activeAuto.length === 0) break;

      const minInc = getMinIncrementFils(lot.currentBidFils, this.state.settings.incrementTiers);
      const nextRequired = lot.bidCount === 0 ? lot.startingPriceFils : lot.currentBidFils + minInc;

      const challenger = activeAuto.find((ab) => {
        if (ab.bidderId === lot.highestBidderId || ab.maxAmountFils < nextRequired) return false;
        const bidderUser = this.state.users.find((u) => u.id === ab.bidderId && u.active);
        if (!bidderUser) return false;
        if (bidderUser.roles.includes('super_admin')) return true;
        const limit = bidderUser.depositFils * (bidderUser.creditMultiplier || this.state.settings.defaultCreditMultiplier);
        const otherExp = this.computeUserExposureFils(bidderUser.id, lot.id);
        return nextRequired <= Math.max(0, limit - otherExp);
      });
      if (!challenger) break;

      const prevHighest = lot.highestBidderId;
      this.markPreviousBidsOutbid(lot.id);

      const bid: Bid = {
        id: `bid-auto-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        lotId: lot.id,
        auctionId: lot.auctionId,
        bidderId: challenger.bidderId,
        bidderCode: challenger.bidderCode,
        amountFils: nextRequired,
        isAutoBid: true,
        isPreBid: lot.status === 'starting_soon',
        idempotencyKey: `auto-${lot.id}-${lot.bidCount + 1}`,
        serverTimestamp: new Date().toISOString(),
        status: 'winning',
      };
      this.state.bids.unshift(bid);

      lot.currentBidFils = nextRequired;
      lot.bidCount += 1;
      lot.highestBidderId = challenger.bidderId;
      lot.highestBidderCode = challenger.bidderCode;
      lot.reserveMet = lot.currentBidFils >= lot.reservePriceFils;

      if (prevHighest && prevHighest !== challenger.bidderId) {
        this.pushNotification(
          prevHighest,
          'outbid',
          {
            ar: `تم تجاوز عرضك آلياً على اللوت ${vehicle.lotNumber}`,
            en: `Outbid automatically on Lot ${vehicle.lotNumber}`,
          },
          {
            ar: `وصل السعر الحالي إلى ${(nextRequired / 100).toLocaleString('en-US')} AED.`,
            en: `Current bid is now ${(nextRequired / 100).toLocaleString('en-US')} AED.`,
          },
          lot.id
        );
      }

      this.pushPulse({
        kind: 'bid',
        lotId: lot.id,
        lotNumber: vehicle.lotNumber,
        vehicleLabel: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        amountFils: nextRequired,
        actorHandle: challenger.bidderCode,
      });
    }
  }

  /**
   * Approve Sale Result & Issue Exact Fils Invoice
   */
  public approveLotResult(lotId: string, actor: StoredUser, decision: 'approve' | 'reject'): { ok: boolean; error?: string; invoice?: Invoice } {
    const lot = this.state.lots.find((l) => l.id === lotId);
    if (!lot) return { ok: false, error: 'Lot not found' };
    const vehicle = this.state.vehicles.find((v) => v.id === lot.vehicleId);
    const auction = this.state.auctions.find((a) => a.id === lot.auctionId);
    if (!vehicle || !auction) return { ok: false, error: 'Linked records missing' };

    if (decision === 'reject') {
      lot.status = 'unsold';
      vehicle.lifecycleStage = 'ended';
      this.appendAudit(actor, 'SALE_REJECTED', 'lot', lot.id, `Rejected sale result for ${vehicle.lotNumber}.`);
      this.persistState();
      this.broadcast({ type: 'state:refresh' });
      return { ok: true };
    }

    if (!lot.highestBidderId) {
      return { ok: false, error: 'No winning bidder to approve' };
    }

    const buyer = this.state.users.find((u) => u.id === lot.highestBidderId);
    const rule = selectApplicableFeeRule(this.state.feeRules, vehicle.categorySlug, auction.type);
    const calc = calculateFeeBreakdown(lot.currentBidFils, rule, false);

    lot.status = 'sold';
    lot.winnerId = lot.highestBidderId;
    lot.winnerCode = lot.highestBidderCode;
    lot.saleApprovedAt = new Date().toISOString();
    lot.saleApprovedBy = actor.id;
    vehicle.lifecycleStage = 'ended';
    vehicle.lifecycle.push({
      id: `lc-${Date.now()}`,
      stage: 'approved_sale',
      label: { ar: 'اعتماد نتيجة البيع وإصدار الفاتورة', en: 'Sale Approved & Invoice Issued' },
      actorName: actor.fullName.en,
      actorRole: actor.primaryRole,
      timestamp: new Date().toISOString(),
    });

    const invoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: `INV-SAA-${new Date().getFullYear()}-${String(this.state.invoices.length + 101).padStart(4, '0')}`,
      lotId: lot.id,
      auctionId: auction.id,
      vehicleId: vehicle.id,
      buyerId: lot.highestBidderId,
      buyerName: buyer?.fullName.en || lot.highestBidderCode || 'Verified Bidder',
      providerId: vehicle.providerId,
      hammerPriceFils: calc.hammerPriceFils,
      saaedCommissionFils: calc.saaedCommissionFils,
      thirdPartyShareFils: calc.thirdPartyShareFils,
      platformFeeFils: calc.platformFeeFils,
      adminFeeFils: calc.adminFeeFils,
      forkliftFeeFils: calc.forkliftFeeFils,
      transportFeeFils: calc.transportFeeFils,
      additionalFeeFils: calc.additionalFeeFils,
      vatFils: calc.vatFils,
      totalDueFils: calc.buyerTotalFils,
      paidFils: 0,
      netProviderPayoutFils: calc.netProviderPayoutFils,
      status: 'pending_payment',
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    };

    this.state.invoices.unshift(invoice);

    this.pushNotification(
      lot.highestBidderId,
      'payment_due',
      {
        ar: `تم اعتماد فوزك باللوت ${vehicle.lotNumber} — الفاتورة جاهزة`,
        en: `Sale Approved for Lot ${vehicle.lotNumber} — Invoice Issued`,
      },
      {
        ar: `رقم الفاتورة ${invoice.invoiceNumber} بإجمالي ${(invoice.totalDueFils / 100).toLocaleString('en-US')} AED.`,
        en: `Invoice ${invoice.invoiceNumber} total due: ${(invoice.totalDueFils / 100).toLocaleString('en-US')} AED.`,
      },
      lot.id
    );

    this.pushPulse({
      kind: 'sold',
      lotId: lot.id,
      lotNumber: vehicle.lotNumber,
      vehicleLabel: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
      amountFils: lot.currentBidFils,
      actorHandle: lot.winnerCode,
    });

    this.appendAudit(
      actor,
      'SALE_APPROVED_INVOICE_ISSUED',
      'invoice',
      invoice.id,
      `Approved sale of ${vehicle.lotNumber} for ${(lot.currentBidFils / 100).toLocaleString('en-US')} AED and issued ${invoice.invoiceNumber}.`
    );

    this.persistState();
    this.broadcast({ type: 'state:refresh' });
    return { ok: true, invoice };
  }

  /**
   * Single Source of Truth Executive & Financial Analytics Engine
   * Guarantees 100% parity between Dashboard KPIs, Charts, Finance Center, PDF, and Excel exports!
   */
  public computeExecutiveAnalytics(filters?: {
    year?: string;
    month?: string;
    emirate?: string;
    providerId?: string;
    auctionId?: string;
    categorySlug?: string;
  }) {
    const f = filters || {};

    const matchesLot = (lot: AuctionLot): boolean => {
      const veh = this.state.vehicles.find((v) => v.id === lot.vehicleId);
      if (!veh) return false;
      if (f.auctionId && f.auctionId !== 'all' && lot.auctionId !== f.auctionId) return false;
      if (f.categorySlug && f.categorySlug !== 'all' && veh.categorySlug !== f.categorySlug) return false;
      if (f.providerId && f.providerId !== 'all' && veh.providerId !== f.providerId) return false;
      if (f.emirate && f.emirate !== 'all' && veh.emirate.en !== f.emirate) return false;
      const dt = new Date(lot.endsAt);
      if (f.year && f.year !== 'all' && String(dt.getFullYear()) !== f.year) return false;
      if (f.month && f.month !== 'all' && String(dt.getMonth() + 1).padStart(2, '0') !== f.month) return false;
      return true;
    };

    const filteredLots = this.state.lots.filter(matchesLot);
    const filteredLotIds = new Set(filteredLots.map((l) => l.id));
    const filteredInvoices = this.state.invoices.filter((inv) => filteredLotIds.has(inv.lotId));
    const filteredAuctionIds = new Set(filteredLots.map((l) => l.auctionId));
    const filteredAuctions = this.state.auctions.filter(
      (a) => filteredAuctionIds.size === 0 || filteredAuctionIds.has(a.id)
    );

    const soldLots = filteredLots.filter((l) => l.status === 'sold');
    const unsoldLots = filteredLots.filter((l) => l.status === 'unsold');
    const closedCount = soldLots.length + unsoldLots.length;

    const totalSalesFils = soldLots.reduce((acc, l) => acc + l.currentBidFils, 0);
    const estimatedTotalFils = filteredLots.reduce((acc, l) => {
      const v = this.state.vehicles.find((x) => x.id === l.vehicleId);
      return acc + (v?.estimatedValueFils || 0);
    }, 0);

    const collectedFils = filteredInvoices.reduce((acc, inv) => acc + inv.paidFils, 0);
    const totalDueFils = filteredInvoices.reduce((acc, inv) => acc + inv.totalDueFils, 0);
    const uncollectedFils = Math.max(0, totalDueFils - collectedFils);
    const totalProviderPayablesFils = filteredInvoices.reduce((acc, inv) => acc + inv.netProviderPayoutFils, 0);
    const saaedCommissionFils = filteredInvoices.reduce((acc, inv) => acc + inv.saaedCommissionFils, 0);
    const thirdPartyShareFils = filteredInvoices.reduce((acc, inv) => acc + inv.thirdPartyShareFils, 0);
    const platformFeesFils = filteredInvoices.reduce((acc, inv) => acc + inv.platformFeeFils, 0);
    const adminFeesFils = filteredInvoices.reduce((acc, inv) => acc + inv.adminFeeFils, 0);
    const forkliftFeesFils = filteredInvoices.reduce((acc, inv) => acc + inv.forkliftFeeFils, 0);
    const transportFeesFils = filteredInvoices.reduce((acc, inv) => acc + inv.transportFeeFils, 0);
    const additionalFeesFils = filteredInvoices.reduce((acc, inv) => acc + inv.additionalFeeFils, 0);
    const vatFils = filteredInvoices.reduce((acc, inv) => acc + inv.vatFils, 0);
    const refundedFils = filteredInvoices
      .filter((i) => i.status === 'refunded')
      .reduce((acc, i) => acc + i.paidFils, 0);
    const netSaaedRevenueFils =
      saaedCommissionFils + platformFeesFils + adminFeesFils + forkliftFeesFils + transportFeesFils + additionalFeesFils;

    const sellThroughRate = closedCount > 0 ? Math.round((soldLots.length / closedCount) * 1000) / 10 : 0;
    const avgSalePriceFils = soldLots.length > 0 ? Math.round(totalSalesFils / soldLots.length) : 0;

    const totalBids = filteredLots.reduce((acc, l) => acc + l.bidCount, 0);
    const activeBidders = this.state.users.filter((u) => u.roles.includes('verified_bidder')).length;
    const activeProviders = new Set(this.state.vehicles.map((v) => v.providerId)).size;

    // 1. Monthly sales & average price trend (computed from lot dates)
    const monthBuckets = new Map<string, { month: string; salesAed: number; soldCount: number; unsoldCount: number; bids: number }>();
    for (const lot of filteredLots) {
      const dt = new Date(lot.endsAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const cur = monthBuckets.get(key) || { month: key, salesAed: 0, soldCount: 0, unsoldCount: 0, bids: 0 };
      cur.bids += lot.bidCount;
      if (lot.status === 'sold') {
        cur.salesAed += lot.currentBidFils / 100;
        cur.soldCount += 1;
      } else if (lot.status === 'unsold') {
        cur.unsoldCount += 1;
      }
      monthBuckets.set(key, cur);
    }
    const monthlySeries = Array.from(monthBuckets.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((m) => ({
        ...m,
        avgPriceAed: m.soldCount > 0 ? Math.round(m.salesAed / m.soldCount) : 0,
        successRate:
          m.soldCount + m.unsoldCount > 0
            ? Math.round((m.soldCount / (m.soldCount + m.unsoldCount)) * 100)
            : 0,
      }));

    // 2. Revenue & success by auction
    const byAuction = filteredAuctions.map((auc) => {
      const aLots = filteredLots.filter((l) => l.auctionId === auc.id);
      const aSold = aLots.filter((l) => l.status === 'sold');
      const aUnsold = aLots.filter((l) => l.status === 'unsold');
      const revAed = aLots.reduce((s, l) => s + (l.status === 'sold' ? l.currentBidFils : 0), 0) / 100;
      const activeBidVolumeAed = aLots.reduce((s, l) => s + l.currentBidFils, 0) / 100;
      const rate = aSold.length + aUnsold.length > 0 ? Math.round((aSold.length / (aSold.length + aUnsold.length)) * 100) : 0;
      return {
        code: auc.code,
        title: auc.title.en,
        soldRevenueAed: revAed,
        activeBidVolumeAed,
        successRate: rate,
        lotsCount: aLots.length,
      };
    });

    // 3. Revenue by provider
    const provMap = new Map<string, { providerId: string; nameAr: string; nameEn: string; revenueAed: number; vehiclesCount: number }>();
    for (const lot of filteredLots) {
      const v = this.state.vehicles.find((x) => x.id === lot.vehicleId);
      if (!v) continue;
      const entry = provMap.get(v.providerId) || {
        providerId: v.providerId,
        nameAr: v.providerName.ar,
        nameEn: v.providerName.en,
        revenueAed: 0,
        vehiclesCount: 0,
      };
      entry.vehiclesCount += 1;
      if (lot.status === 'sold' || lot.status === 'pending_approval') {
        entry.revenueAed += lot.currentBidFils / 100;
      }
      provMap.set(v.providerId, entry);
    }

    // 4. Distribution by category
    const catMap = new Map<string, { slug: string; nameAr: string; nameEn: string; count: number; valueAed: number }>();
    for (const lot of filteredLots) {
      const v = this.state.vehicles.find((x) => x.id === lot.vehicleId);
      if (!v) continue;
      const cat = this.state.categories.find((c) => c.slug === v.categorySlug);
      const entry = catMap.get(v.categorySlug) || {
        slug: v.categorySlug,
        nameAr: cat?.name.ar || v.categorySlug,
        nameEn: cat?.name.en || v.categorySlug,
        count: 0,
        valueAed: 0,
      };
      entry.count += 1;
      entry.valueAed += lot.currentBidFils / 100;
      catMap.set(v.categorySlug, entry);
    }

    // 5. Top 10 highest-value / highest-selling vehicles
    const topVehicles = filteredLots
      .map((l) => {
        const v = this.state.vehicles.find((x) => x.id === l.vehicleId);
        return {
          lotNumber: v?.lotNumber || l.id,
          label: v ? `${v.year} ${v.make} ${v.model}` : l.id,
          priceAed: l.currentBidFils / 100,
          status: l.status,
          bids: l.bidCount,
        };
      })
      .sort((a, b) => b.priceAed - a.priceAed)
      .slice(0, 10);

    // 6. Annual summary
    const yearMap = new Map<string, { year: string; salesAed: number; collectedAed: number; lotsCount: number }>();
    for (const lot of filteredLots) {
      const yr = String(new Date(lot.endsAt).getFullYear());
      const cur = yearMap.get(yr) || { year: yr, salesAed: 0, collectedAed: 0, lotsCount: 0 };
      cur.lotsCount += 1;
      if (lot.status === 'sold') cur.salesAed += lot.currentBidFils / 100;
      yearMap.set(yr, cur);
    }
    for (const inv of filteredInvoices) {
      const yr = String(new Date(inv.createdAt).getFullYear());
      const cur = yearMap.get(yr);
      if (cur) cur.collectedAed += inv.paidFils / 100;
    }

    const avgBidsPerLot = filteredLots.length > 0 ? Math.round((totalBids / filteredLots.length) * 10) / 10 : 0;
    const logisticsFeesFils = forkliftFeesFils + transportFeesFils + additionalFeesFils;
    const closedAuctions = this.state.auctions.filter((a) => a.status === 'closed' || a.status === 'archived').length;

    return {
      kpis: {
        totalAuctions: this.state.auctions.length,
        activeAuctions: this.state.auctions.filter((a) => a.status === 'live').length,
        upcomingAuctions: this.state.auctions.filter((a) => a.status === 'published').length,
        closedAuctions,
        totalVehiclesListed: filteredLots.length,
        soldVehicles: soldLots.length,
        unsoldVehicles: unsoldLots.length,
        totalSalesFils,
        estimatedTotalFils,
        collectedFils,
        uncollectedFils,
        totalProviderPayablesFils,
        sellThroughRate,
        avgSalePriceFils,
        activeBidders,
        totalBids,
        avgBidsPerLot,
        activeProviders,
      },
      financeSummary: {
        estimatedTotalFils,
        totalSalesFils,
        collectedFils,
        saaedCommissionFils,
        thirdPartyShareFils,
        platformFeesFils,
        adminFeesFils,
        forkliftFeesFils,
        transportFeesFils,
        additionalFeesFils,
        logisticsFeesFils,
        vatFils,
        totalProviderPayablesFils,
        netSaaedRevenueFils,
        uncollectedFils,
        refundedFils,
      },
      charts: {
        monthlySeries,
        soldVsUnsold: [
          { name: 'Sold', nameAr: 'مبيعة', value: soldLots.length },
          { name: 'Unsold', nameAr: 'غير مبيعة', value: unsoldLots.length },
          { name: 'Active / Pending', nameAr: 'نشطة / قيد الاعتماد', value: filteredLots.length - soldLots.length - unsoldLots.length },
        ],
        byAuction,
        byProvider: Array.from(provMap.values()),
        byCategory: Array.from(catMap.values()),
        topVehicles,
        annualSeries: Array.from(yearMap.values()),
      },
    };
  }
}
