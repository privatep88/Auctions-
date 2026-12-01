import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Auction,
  AutoBid,
  BootstrapPayload,
  Category,
  EnrichedLot,
  FeeRule,
  Language,
  NotificationItem,
  PermissionKey,
  PlatformSettings,
  PulseEvent,
  User,
  UserRole,
  WsServerEvent,
} from '../shared/types';

export type AppView =
  | 'home'
  | 'live'
  | 'upcoming'
  | 'catalog'
  | 'calendar'
  | 'results'
  | 'theater'
  | 'workspace'
  | 'provider'
  | 'admin'
  | 'executive'
  | 'finance'
  | 'reports'
  | 'howto'
  | 'help';

export interface InstitutionalDialog {
  kind: 'success' | 'error' | 'warning' | 'confirm';
  title: string;
  message: string;
  onConfirm?: () => void | Promise<void>;
}

interface AuctionContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  view: AppView;
  setView: (v: AppView) => void;
  loading: boolean;
  wsConnected: boolean;
  onlineCount: number;
  nowMs: number;
  demoMode: boolean;
  adminClaimRequired: boolean;
  token: string | null;
  currentUser: User | null;
  settings: PlatformSettings | null;
  categories: Category[];
  auctions: Auction[];
  lots: EnrichedLot[];
  pulse: PulseEvent[];
  notifications: NotificationItem[];
  unreadCount: number;
  feeRules: FeeRule[];
  myAutoBids: AutoBid[];
  roleMatrix: Record<UserRole, PermissionKey[]> | null;
  selectedLotId: string | null;
  setSelectedLotId: (id: string | null) => void;
  theaterLotId: string | null;
  setTheaterLotId: (id: string | null) => void;
  compareLotIds: string[];
  toggleCompareLot: (lotId: string) => void;
  clearCompare: () => void;
  compareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (slug: string) => void;
  selectedAuctionFilter: string;
  setSelectedAuctionFilter: (auctionId: string) => void;
  dialog: InstitutionalDialog | null;
  setDialog: (d: InstitutionalDialog | null) => void;
  showNotice: (kind: 'success' | 'error' | 'warning', title: string, message: string) => void;
  hasPermission: (perm: PermissionKey) => boolean;
  apiFetch: <T = unknown>(url: string, options?: RequestInit) => Promise<{ ok: boolean; status: number; data: T }>;
  refreshBootstrap: (overrideToken?: string | null) => Promise<void>;
  switchDemoRole: (roleKey: string) => Promise<void>;
  setAuthSession: (token: string | null, user: User | null) => Promise<void>;
  logout: () => Promise<void>;
  toggleFavorite: (lotId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  placeBid: (lotId: string, amountFils: number, isBuyNow?: boolean) => Promise<boolean>;
  configureAutoBid: (lotId: string, maxAmountFils: number) => Promise<boolean>;
  cancelAutoBid: (lotId: string) => Promise<boolean>;
  acceptTerms: () => Promise<boolean>;
}

const AuctionContext = createContext<AuctionContextValue | null>(null);

export const AuctionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>('ar');
  const [view, setView] = useState<AppView>('home');
  const [loading, setLoading] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());

  // Session token stored strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const [demoMode, setDemoMode] = useState(true);
  const [adminClaimRequired, setAdminClaimRequired] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [lots, setLots] = useState<EnrichedLot[]>([]);
  const [pulse, setPulse] = useState<PulseEvent[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [feeRules, setFeeRules] = useState<FeeRule[]>([]);
  const [myAutoBids, setMyAutoBids] = useState<AutoBid[]>([]);
  const [roleMatrix, setRoleMatrix] = useState<Record<UserRole, PermissionKey[]> | null>(null);

  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);
  const [theaterLotId, setTheaterLotId] = useState<string | null>(null);
  const [compareLotIds, setCompareLotIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [selectedAuctionFilter, setSelectedAuctionFilter] = useState('all');
  const [dialog, setDialog] = useState<InstitutionalDialog | null>(null);
  const hadWsConnectionRef = useRef(false);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'ar' ? 'en' : 'ar');
  }, [lang, setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // 1-second authoritative server-synced UI ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs);
    }, 1000);
    return () => window.clearInterval(id);
  }, [clockOffsetMs]);

  const showNotice = useCallback(
    (kind: 'success' | 'error' | 'warning', title: string, message: string) => {
      setDialog({ kind, title, message });
    },
    []
  );

  const apiFetch = useCallback(
    async <T = unknown,>(
      url: string,
      options: RequestInit = {},
      overrideToken?: string | null
    ): Promise<{ ok: boolean; status: number; data: T }> => {
      const activeToken = overrideToken !== undefined ? overrideToken : tokenRef.current;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) || {}),
      };
      if (activeToken) {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      const res = await fetch(url, { ...options, headers });
      let data: unknown = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      return { ok: res.ok, status: res.status, data: data as T };
    },
    []
  );

  const refreshBootstrap = useCallback(
    async (overrideToken?: string | null) => {
      const res = await apiFetch<BootstrapPayload>('/api/bootstrap', { method: 'GET' }, overrideToken);
      if (res.ok && res.data) {
        const d = res.data;
        setClockOffsetMs(d.serverTimeMs - Date.now());
        setNowMs(d.serverTimeMs);
        setDemoMode(d.demoMode);
        setAdminClaimRequired(d.adminClaimRequired);
        setCurrentUser(d.currentUser);
        setSettings(d.settings);
        setCategories(d.categories);
        setAuctions(d.auctions);
        setLots(d.lots);
        setPulse(d.pulse);
        setNotifications(d.notifications);
        setFeeRules(d.feeRules);
        setMyAutoBids(d.myAutoBids || []);
        setRoleMatrix(d.roleMatrix);
      }
      setLoading(false);
    },
    [apiFetch]
  );

  // Initial load: bootstrap as verified bidder demo if demoMode or guest
  useEffect(() => {
    refreshBootstrap(null);
  }, [refreshBootstrap]);

  // Real-time WebSocket connection with auto-reconnect & missed-event resync
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);

      ws.onopen = () => {
        setWsConnected(true);
        if (hadWsConnectionRef.current) {
          refreshBootstrap();
        }
        hadWsConnectionRef.current = true;
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data) as WsServerEvent;
          if (msg.type === 'heartbeat') {
            setClockOffsetMs(msg.serverTimeMs - Date.now());
            setOnlineCount(msg.onlineCount);
          } else if (msg.type === 'lot:updated') {
            setClockOffsetMs(msg.serverTimeMs - Date.now());
            setLots((prev) => {
              const exists = prev.some((l) => l.id === msg.lot.id);
              if (!exists) return [msg.lot, ...prev];
              return prev.map((l) => (l.id === msg.lot.id ? msg.lot : l));
            });
          } else if (msg.type === 'pulse:event') {
            setPulse((prev) => {
              if (prev.some((p) => p.id === msg.event.id)) return prev;
              return [msg.event, ...prev].slice(0, 20);
            });
          } else if (msg.type === 'notification:new') {
            setNotifications((prev) => {
              if (prev.some((n) => n.id === msg.notification.id)) return prev;
              return [msg.notification, ...prev];
            });
          } else if (msg.type === 'state:refresh') {
            refreshBootstrap();
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [refreshBootstrap]);

  const setAuthSession = useCallback(
    async (newToken: string | null, user: User | null) => {
      tokenRef.current = newToken;
      setToken(newToken);
      setCurrentUser(user);
      await refreshBootstrap(newToken);
    },
    [refreshBootstrap]
  );

  const switchDemoRole = useCallback(
    async (roleKey: string) => {
      const res = await apiFetch<{ token: string | null; user: User | null; messageAr?: string; messageEn?: string }>(
        '/api/auth/demo-session',
        { method: 'POST', body: JSON.stringify({ roleKey }) }
      );
      if (res.ok) {
        await setAuthSession(res.data.token, res.data.user);
      } else {
        showNotice(
          'error',
          lang === 'ar' ? 'تعذر تبديل الدور' : 'Role Switch Failed',
          lang === 'ar' ? res.data.messageAr || 'خطأ' : res.data.messageEn || 'Error'
        );
      }
    },
    [apiFetch, lang, setAuthSession, showNotice]
  );

  const logout = useCallback(async () => {
    await setAuthSession(null, null);
    setView('home');
  }, [setAuthSession]);

  const hasPermission = useCallback(
    (perm: PermissionKey): boolean => {
      if (!currentUser || !roleMatrix) return perm === 'view_public';
      return currentUser.roles.some((r) => (roleMatrix[r] || []).includes(perm));
    },
    [currentUser, roleMatrix]
  );

  const toggleFavorite = useCallback(
    async (lotId: string) => {
      if (!currentUser) {
        setAuthModalOpen(true);
        return;
      }
      const res = await apiFetch<{ favorites: string[] }>('/api/favorites/toggle', {
        method: 'POST',
        body: JSON.stringify({ lotId }),
      });
      if (res.ok && res.data.favorites) {
        setCurrentUser((prev) => (prev ? { ...prev, favorites: res.data.favorites } : prev));
      }
    },
    [apiFetch, currentUser]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!currentUser) return;
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [apiFetch, currentUser]);

  const acceptTerms = useCallback(async () => {
    const res = await apiFetch<{ user: User }>('/api/auth/accept-terms', { method: 'POST' });
    if (res.ok && res.data.user) {
      setCurrentUser(res.data.user);
      return true;
    }
    return false;
  }, [apiFetch]);

  const placeBid = useCallback(
    async (lotId: string, amountFils: number, isBuyNow = false): Promise<boolean> => {
      if (!currentUser) {
        setAuthModalOpen(true);
        return false;
      }
      const idempotencyKey = `bid-${currentUser.id}-${lotId}-${amountFils}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await apiFetch<{
        ok?: boolean;
        lot?: EnrichedLot;
        extended?: boolean;
        messageAr?: string;
        messageEn?: string;
      }>(`/api/lots/${lotId}/bids`, {
        method: 'POST',
        body: JSON.stringify({ amountFils, idempotencyKey, isBuyNow }),
      });

      if (!res.ok) {
        showNotice(
          'error',
          lang === 'ar' ? 'تعذر تسجيل المزايدة' : 'Bid Rejected by Server',
          lang === 'ar'
            ? res.data.messageAr || 'لم يتم قبول العرض.'
            : res.data.messageEn || 'Bid was not accepted.'
        );
        return false;
      }

      if (res.data.lot) {
        setLots((prev) => prev.map((l) => (l.id === res.data.lot!.id ? res.data.lot! : l)));
      }
      showNotice(
        'success',
        isBuyNow
          ? lang === 'ar'
            ? 'تم تنفيذ الشراء الفوري'
            : 'Buy Now Executed'
          : lang === 'ar'
            ? 'تم تسجيل المزايدة بنجاح'
            : 'Bid Confirmed by Server',
        res.data.extended
          ? lang === 'ar'
            ? 'تم تسجيل عرضك وتمديد وقت المزاد تلقائياً وفق سياسة منع القنص.'
            : 'Your bid is confirmed and anti-sniping auto-extension has been triggered.'
          : lang === 'ar'
            ? 'تم اعتماد عرضك لحظياً وتحديث سجل المزايدات الموثق.'
            : 'Your bid has been atomically recorded on the authoritative auction ledger.'
      );
      return true;
    },
    [apiFetch, currentUser, lang, showNotice]
  );

  const configureAutoBid = useCallback(
    async (lotId: string, maxAmountFils: number): Promise<boolean> => {
      if (!currentUser) {
        setAuthModalOpen(true);
        return false;
      }
      const res = await apiFetch<{ ok?: boolean; lot?: EnrichedLot; messageAr?: string; messageEn?: string }>(
        `/api/lots/${lotId}/autobid`,
        { method: 'POST', body: JSON.stringify({ maxAmountFils }) }
      );
      if (!res.ok) {
        showNotice(
          'error',
          lang === 'ar' ? 'تعذر تفعيل المزايدة التلقائية' : 'Auto-Bid Rejected',
          lang === 'ar' ? res.data.messageAr || 'خطأ' : res.data.messageEn || 'Error'
        );
        return false;
      }
      if (res.data.lot) {
        setLots((prev) => prev.map((l) => (l.id === res.data.lot!.id ? res.data.lot! : l)));
      }
      await refreshBootstrap();
      showNotice(
        'success',
        lang === 'ar' ? 'تم تفعيل المزايدة التلقائية' : 'Auto-Bid Activated',
        lang === 'ar'
          ? 'سيقوم الخادم بالمزايدة تلقائياً نيابة عنك ضمن الحد الأقصى المعتمد.'
          : 'The server will bid incrementally on your behalf up to your ceiling.'
      );
      return true;
    },
    [apiFetch, currentUser, lang, refreshBootstrap, showNotice]
  );

  const cancelAutoBid = useCallback(
    async (lotId: string): Promise<boolean> => {
      if (!currentUser) return false;
      const res = await apiFetch<{ ok?: boolean; lot?: EnrichedLot; messageAr?: string; messageEn?: string }>(
        `/api/lots/${lotId}/autobid`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        showNotice(
          'error',
          lang === 'ar' ? 'تعذر إلغاء المزايدة التلقائية' : 'Cancel Auto-Bid Failed',
          lang === 'ar' ? res.data.messageAr || 'خطأ' : res.data.messageEn || 'Error'
        );
        return false;
      }
      if (res.data.lot) {
        setLots((prev) => prev.map((l) => (l.id === res.data.lot!.id ? res.data.lot! : l)));
      }
      setMyAutoBids((prev) => prev.filter((ab) => ab.lotId !== lotId));
      showNotice(
        'success',
        lang === 'ar' ? 'تم إلغاء المزايدة التلقائية' : 'Auto-Bid Cancelled',
        lang === 'ar'
          ? 'تم إيقاف المزايدة التلقائية على هذا اللوت بنجاح.'
          : 'Your automatic proxy bid on this lot has been deactivated.'
      );
      return true;
    },
    [apiFetch, currentUser, lang, showNotice]
  );

  const toggleCompareLot = useCallback(
    (lotId: string) => {
      setCompareLotIds((prev) => {
        if (prev.includes(lotId)) return prev.filter((id) => id !== lotId);
        if (prev.length >= 4) {
          showNotice(
            'warning',
            lang === 'ar' ? 'الحد الأقصى للمقارنة' : 'Comparison Limit',
            lang === 'ar'
              ? 'يمكنك مقارنة 4 مركبات كحد أقصى في وقت واحد.'
              : 'You can compare up to 4 vehicles side by side.'
          );
          return prev;
        }
        return [...prev, lotId];
      });
    },
    [lang, showNotice]
  );

  const clearCompare = useCallback(() => setCompareLotIds([]), []);

  const unreadCount = useMemo(
    () =>
      notifications.filter(
        (n) => !n.read && (!currentUser || n.userId === currentUser.id || n.userId === 'all')
      ).length,
    [notifications, currentUser]
  );

  const value: AuctionContextValue = {
    lang,
    setLang,
    toggleLang,
    view,
    setView,
    loading,
    wsConnected,
    onlineCount,
    nowMs,
    demoMode,
    adminClaimRequired,
    token,
    currentUser,
    settings,
    categories,
    auctions,
    lots,
    pulse,
    notifications: currentUser
      ? notifications.filter((n) => n.userId === currentUser.id || n.userId === 'all')
      : [],
    unreadCount,
    feeRules,
    myAutoBids,
    roleMatrix,
    selectedLotId,
    setSelectedLotId,
    theaterLotId,
    setTheaterLotId,
    compareLotIds,
    toggleCompareLot,
    clearCompare,
    compareOpen,
    setCompareOpen,
    authModalOpen,
    setAuthModalOpen,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    selectedAuctionFilter,
    setSelectedAuctionFilter,
    dialog,
    setDialog,
    showNotice,
    hasPermission,
    apiFetch,
    refreshBootstrap,
    switchDemoRole,
    setAuthSession,
    logout,
    toggleFavorite,
    markAllNotificationsRead,
    placeBid,
    configureAutoBid,
    cancelAutoBid,
    acceptTerms,
  };

  return <AuctionContext.Provider value={value}>{children}</AuctionContext.Provider>;
};

export function useAuction() {
  const ctx = useContext(AuctionContext);
  if (!ctx) throw new Error('useAuction must be used within AuctionProvider');
  return ctx;
}
