import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  Car,
  ChevronDown,
  FileSpreadsheet,
  Gauge,
  Gavel,
  HelpCircle,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  Radio,
  Scale,
  ShieldCheck,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { useAuction, type AppView } from '../context/AuctionContext';
import { ROLE_LABELS, t } from '../shared/i18n';
import { resolveBrandName } from '../shared/brand';
import { BrandLogo } from './BrandLogo';

export const Navbar: React.FC = () => {
  const {
    lang,
    setLang,
    view,
    setView,
    currentUser,
    settings,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    compareLotIds,
    setCompareOpen,
    setAuthModalOpen,
    hasPermission,
    demoMode,
    switchDemoRole,
    logout,
    setSelectedLotId,
  } = useAuction();

  const [notifOpen, setNotifOpen] = useState(false);
  const [menuDropdownOpen, setMenuDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleBarVisible, setRoleBarVisible] = useState(true);

  const brandName = resolveBrandName(settings?.platformName);

  const go = (target: AppView) => {
    setView(target);
    setMenuDropdownOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const canProvider = hasPermission('submit_vehicle');
  const canAdmin =
    hasPermission('approve_vehicle') ||
    hasPermission('manage_auctions') ||
    hasPermission('manage_users');
  const canExecutive = hasPermission('view_executive');
  const canFinance = hasPermission('manage_finance');
  const canReports = hasPermission('export_reports');

  const isDashboardActive =
    view === 'workspace' ||
    view === 'provider' ||
    view === 'admin' ||
    view === 'executive' ||
    view === 'finance' ||
    view === 'reports' ||
    view === 'howto' ||
    view === 'help';

  const navItems: {
    id: AppView;
    ar: string;
    en: string;
    icon: React.ReactNode;
    active: boolean;
  }[] = [
    {
      id: 'home',
      ar: 'الرئيسية',
      en: 'Home',
      icon: null,
      active: view === 'home',
    },
    {
      id: 'live',
      ar: 'المزادات المباشرة',
      en: 'Live Auctions',
      icon: <Radio className="w-[18px] h-[18px] shrink-0" />,
      active: view === 'live' || view === 'theater',
    },
    {
      id: 'upcoming',
      ar: 'المزادات القادمة',
      en: 'Upcoming Auctions',
      icon: <CalendarDays className="w-[18px] h-[18px] shrink-0" />,
      active: view === 'upcoming',
    },
    {
      id: 'calendar',
      ar: 'التقويم',
      en: 'Calendar',
      icon: <CalendarDays className="w-[18px] h-[18px] shrink-0" />,
      active: view === 'calendar',
    },
    {
      id: 'catalog',
      ar: 'المركبات',
      en: 'Vehicles',
      icon: <Car className="w-[18px] h-[18px] shrink-0" />,
      active: view === 'catalog',
    },
    {
      id: 'results',
      ar: 'نتائج المزادات',
      en: 'Results',
      icon: <Gavel className="w-[18px] h-[18px] shrink-0" />,
      active: view === 'results',
    },
  ];

  return (
    <div className="sticky top-0 z-40 no-print">
      <header className="bg-white border-b border-[#E2E8F0] shadow-[0_2px_12px_rgba(15,35,71,0.06)]">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 h-[74px] flex items-center justify-between gap-3">
          {/* Zone 1: Official SAHER Logo + Vertical Separator + Bilingual Platform Title */}
          <button
            type="button"
            onClick={() => go('home')}
            className="flex items-center gap-3 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#163A70] rounded-lg py-1"
            aria-label={t(lang, 'brandShort')}
          >
            <BrandLogo src={settings?.logoUrl} size="md" />
            <span className="hidden sm:block h-9 w-[1.5px] bg-[#CBD5E1]" aria-hidden="true" />
            <div className="hidden sm:flex flex-col text-start leading-tight">
              <span className="text-[15px] font-bold text-[#142642] tracking-tight">
                {brandName.ar}
              </span>
              <span className="text-[11px] font-semibold text-[#2A446B]">
                {brandName.en}
              </span>
            </div>
          </button>

          {/* Zone 2: Reference-Matched Center Navigation (Icon + Stacked Bilingual Labels + Crimson Active Bar) */}
          <nav className="hidden xl:flex items-center gap-4 2xl:gap-6 h-full">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                className={`relative h-full inline-flex items-center gap-2 px-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  item.active
                    ? 'text-[#9E1F32]'
                    : 'text-[#142642] hover:text-[#1E4B8F]'
                }`}
              >
                {item.icon && (
                  <span className={item.active ? 'text-[#9E1F32]' : 'text-[#163A70]'}>
                    {item.icon}
                  </span>
                )}
                <span className="flex flex-col items-center leading-tight">
                  <span className="text-[13px] font-bold">
                    {lang === 'ar' ? item.ar : item.en}
                  </span>
                  <span
                    className={`text-[10.5px] font-medium ${
                      item.active ? 'text-[#9E1F32]/90' : 'text-[#5C6F88]'
                    }`}
                  >
                    {lang === 'ar' ? item.en : item.ar}
                  </span>
                </span>
                {item.active && (
                  <span className="absolute bottom-2 inset-x-1 h-[3px] rounded-full bg-[#9E1F32]" />
                )}
              </button>
            ))}

            {/* Dashboard & Portals Dropdown (Preserves ALL existing dashboards, portals, theater & guide) */}
            <div className="relative h-full flex items-center">
              <button
                type="button"
                onClick={() => setMenuDropdownOpen((o) => !o)}
                className={`relative h-full inline-flex items-center gap-2 px-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  isDashboardActive
                    ? 'text-[#9E1F32]'
                    : 'text-[#142642] hover:text-[#1E4B8F]'
                }`}
              >
                <Gauge className={`w-[18px] h-[18px] shrink-0 ${isDashboardActive ? 'text-[#9E1F32]' : 'text-[#163A70]'}`} />
                <span className="flex flex-col items-center leading-tight">
                  <span className="text-[13px] font-bold inline-flex items-center gap-1">
                    <span>{lang === 'ar' ? 'لوحة التحكم' : 'Dashboard'}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </span>
                  <span className={`text-[10.5px] font-medium ${isDashboardActive ? 'text-[#9E1F32]/90' : 'text-[#5C6F88]'}`}>
                    {lang === 'ar' ? 'Dashboard' : 'لوحة التحكم'}
                  </span>
                </span>
                {isDashboardActive && (
                  <span className="absolute bottom-2 inset-x-1 h-[3px] rounded-full bg-[#9E1F32]" />
                )}
              </button>

              {menuDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuDropdownOpen(false)} />
                  <div
                    className={`absolute top-full mt-1 w-72 bg-white border border-[#DDE5EE] rounded-xl shadow-[0_14px_34px_rgba(15,35,71,0.14)] py-2 z-20 ${
                      lang === 'ar' ? 'left-0' : 'right-0'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => go('theater')}
                      className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                    >
                      <Radio className="w-4 h-4 text-[#9E1F32]" />
                      <span className="font-medium">{t(lang, 'enterTheater')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => go('calendar')}
                      className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                    >
                      <CalendarDays className="w-4 h-4 text-[#163A70]" />
                      <span>{t(lang, 'navCalendar')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => go('howto')}
                      className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                    >
                      <HelpCircle className="w-4 h-4 text-[#163A70]" />
                      <span>{t(lang, 'navHowTo')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => go('help')}
                      className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#163A70]" />
                      <span>{t(lang, 'navHelp')}</span>
                    </button>

                    {(currentUser || canProvider || canAdmin || canExecutive || canFinance || canReports) && (
                      <div className="my-1.5 border-t border-[#E2E8F0]" />
                    )}

                    {currentUser && (
                      <button
                        type="button"
                        onClick={() => go('workspace')}
                        className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                      >
                        <Briefcase className="w-4 h-4 text-[#163A70]" />
                        <span>{t(lang, 'navWorkspace')}</span>
                      </button>
                    )}
                    {canProvider && (
                      <button
                        type="button"
                        onClick={() => go('provider')}
                        className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                      >
                        <Building2 className="w-4 h-4 text-[#163A70]" />
                        <span>{t(lang, 'navProvider')}</span>
                      </button>
                    )}
                    {canAdmin && (
                      <button
                        type="button"
                        onClick={() => go('admin')}
                        className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#9E1F32]" />
                        <span>{t(lang, 'navAdmin')}</span>
                      </button>
                    )}
                    {canExecutive && (
                      <button
                        type="button"
                        onClick={() => go('executive')}
                        className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                      >
                        <BarChart3 className="w-4 h-4 text-[#168DC2]" />
                        <span>{t(lang, 'navExecutive')}</span>
                      </button>
                    )}
                    {canFinance && (
                      <button
                        type="button"
                        onClick={() => go('finance')}
                        className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                      >
                        <Wallet className="w-4 h-4 text-[#163A70]" />
                        <span>{t(lang, 'navFinance')}</span>
                      </button>
                    )}
                    {canReports && (
                      <button
                        type="button"
                        onClick={() => go('reports')}
                        className="w-full px-4 py-2.5 text-sm flex items-center gap-2.5 hover:bg-[#F4F6F9] text-[#142642]"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-[#163A70]" />
                        <span>{t(lang, 'navReports')}</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </nav>

          {/* Zone 3: Compare, Notifications, Crimson Login Button & Navy Segmented Language Switch */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {compareLotIds.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-[#163A70] bg-[#F4F6F9] border border-[#CBD5E1] rounded-lg hover:bg-[#E8EEF6] whitespace-nowrap shrink-0"
              >
                <Scale className="w-3.5 h-3.5" />
                <span>{t(lang, 'compare')}</span>
                <span className="font-numeric">({compareLotIds.length})</span>
              </button>
            )}

            {currentUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    if (!notifOpen && unreadCount > 0) {
                      markAllNotificationsRead();
                    }
                  }}
                  className="relative p-2 text-[#163A70] hover:bg-[#F4F6F9] rounded-lg border border-[#DDE5EE]"
                  aria-label={t(lang, 'notifications')}
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-[#9E1F32] rounded-full flex items-center justify-center font-numeric">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setNotifOpen(false)} />
                    <div
                      className={`absolute top-full mt-2 w-80 sm:w-96 bg-white border border-[#DDE5EE] rounded-xl shadow-xl z-20 overflow-hidden ${
                        lang === 'ar' ? 'left-0' : 'right-0'
                      }`}
                    >
                      <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                        <span className="text-sm font-bold text-[#142642]">{t(lang, 'notifications')}</span>
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-xs font-semibold text-[#163A70] hover:underline"
                        >
                          {t(lang, 'markAllRead')}
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-[#EDF2F7]">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-8 text-center text-xs text-[#5C6F88]">
                            {t(lang, 'noNotifications')}
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                if (n.lotId) setSelectedLotId(n.lotId);
                              }}
                              className="w-full text-start px-4 py-3 hover:bg-[#F4F6F9] transition-colors"
                            >
                              <div className="text-xs font-semibold text-[#142642]">{n.title[lang]}</div>
                              <div className="text-xs text-[#5C6F88] mt-0.5 leading-relaxed">{n.message[lang]}</div>
                              <div className="text-[11px] text-[#8395AB] mt-1 font-numeric">
                                {new Date(n.createdAt).toLocaleString('en-GB')}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Crimson Institutional Login Button (Exact Reference Match) */}
            {currentUser ? (
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => go(canAdmin ? 'admin' : canProvider ? 'provider' : canExecutive ? 'executive' : 'workspace')}
                  className="saaed-btn-crimson inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white rounded-lg transition-all whitespace-nowrap shrink-0"
                >
                  <UserIcon className="w-4 h-4 shrink-0" />
                  <span className="flex flex-col text-start leading-tight max-w-[125px]">
                    <span className="truncate">{currentUser.fullName[lang]}</span>
                    <span className="text-[10px] font-medium text-white/80 truncate">
                      {ROLE_LABELS[currentUser.primaryRole][lang]}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="p-2 text-[#5C6F88] hover:text-[#9E1F32] border border-[#DDE5EE] rounded-lg hover:bg-[#F4F6F9]"
                  title={t(lang, 'signOut')}
                  aria-label={t(lang, 'signOut')}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="saaed-btn-crimson inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 text-white rounded-lg transition-all whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-4 h-4 shrink-0" />
                <span className="flex flex-col text-start leading-tight">
                  <span className="text-xs font-bold">{lang === 'ar' ? 'تسجيل الدخول' : 'Login'}</span>
                  <span className="text-[10px] text-white/85 font-medium hidden sm:block">
                    {lang === 'ar' ? 'Login' : 'تسجيل الدخول'}
                  </span>
                </span>
              </button>
            )}

            {/* Reference-Matched Segmented Language Switcher [ العربية | EN ] */}
            <div
              className="inline-flex items-center rounded-lg border border-[#CBD5E1] bg-white p-0.5 shrink-0"
              role="group"
              aria-label="Language Switcher"
            >
              <button
                type="button"
                onClick={() => setLang('ar')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors ${
                  lang === 'ar'
                    ? 'bg-[#142E5C] text-white shadow-xs'
                    : 'text-[#142642] hover:text-[#1E4B8F]'
                }`}
              >
                العربية
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors ${
                  lang === 'en'
                    ? 'bg-[#142E5C] text-white shadow-xs'
                    : 'text-[#142642] hover:text-[#1E4B8F]'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((m) => !m)}
              className="xl:hidden p-2 text-[#142642] border border-[#DDE5EE] rounded-lg hover:bg-[#F4F6F9]"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Enterprise Sandbox Role Switcher (Slim & Collapsible — Preserves Full 6-Tier RBAC Evaluation) */}
        {demoMode && roleBarVisible && (
          <div className="bg-[#0F2347] text-white border-t border-white/10">
            <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-200">
                <span className="inline-block w-2 h-2 rounded-full bg-[#22C55E]" />
                <span className="font-semibold text-[#93D5FA]">
                  {lang === 'ar' ? 'وضع الاختبار المؤسسي:' : 'Enterprise Sandbox:'}
                </span>
                <span className="hidden md:inline text-slate-300">
                  {lang === 'ar'
                    ? 'بدّل بين الأدوار الستة لاختبار الصلاحيات المباشرة على الخادم.'
                    : 'Switch across all 6 server-enforced RBAC roles live.'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="demo-role-select" className="sr-only">
                  {t(lang, 'switchRole')}
                </label>
                <select
                  id="demo-role-select"
                  value={
                    !currentUser
                      ? 'guest'
                      : currentUser.id === 'usr-bidder-1'
                        ? 'verified_bidder'
                        : currentUser.id === 'usr-bidder-2'
                          ? 'verified_bidder_2'
                          : currentUser.id === 'usr-prov-1'
                            ? 'service_provider'
                            : currentUser.id === 'usr-prov-2'
                              ? 'service_provider_2'
                              : currentUser.id === 'usr-ops'
                                ? 'auction_supervisor'
                                : currentUser.id === 'usr-finance'
                                  ? 'finance_officer'
                                  : currentUser.id === 'usr-exec'
                                    ? 'executive_readonly'
                                    : currentUser.id === 'usr-admin'
                                      ? 'super_admin'
                                      : 'registered_user'
                  }
                  onChange={(e) => switchDemoRole(e.target.value)}
                  className="bg-[#1B396A] text-white border border-white/20 rounded-md px-2.5 py-1 text-xs font-medium focus:outline-none focus:border-[#168DC2]"
                >
                  <option value="guest">{ROLE_LABELS.guest[lang]}</option>
                  <option value="registered_user">{ROLE_LABELS.registered_user[lang]}</option>
                  <option value="verified_bidder">
                    {ROLE_LABELS.verified_bidder[lang]} (BID-4821)
                  </option>
                  <option value="verified_bidder_2">
                    {ROLE_LABELS.verified_bidder[lang]} #2 (BID-7194)
                  </option>
                  <option value="service_provider">
                    {ROLE_LABELS.service_provider[lang]} — {lang === 'ar' ? 'أبوظبي' : 'AD Fleet'}
                  </option>
                  <option value="service_provider_2">
                    {ROLE_LABELS.service_provider[lang]} — {lang === 'ar' ? 'الإمارات' : 'ECM'}
                  </option>
                  <option value="auction_supervisor">{ROLE_LABELS.auction_supervisor[lang]}</option>
                  <option value="finance_officer">{ROLE_LABELS.finance_officer[lang]}</option>
                  <option value="executive_readonly">{ROLE_LABELS.executive_readonly[lang]}</option>
                  <option value="super_admin">{ROLE_LABELS.super_admin[lang]}</option>
                </select>
                <button
                  type="button"
                  onClick={() => setRoleBarVisible(false)}
                  className="text-slate-400 hover:text-white p-0.5"
                  aria-label="Hide sandbox bar"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile & Tablet Drawer Menu */}
        {mobileMenuOpen && (
          <div className="xl:hidden bg-white border-t border-[#E2E8F0] px-4 py-4 space-y-3 shadow-xl max-h-[75vh] overflow-y-auto">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ['home', t(lang, 'navHome')],
                  ['live', t(lang, 'navLive')],
                  ['upcoming', t(lang, 'navUpcoming')],
                  ['calendar', t(lang, 'navCalendar')],
                  ['catalog', t(lang, 'navCatalog')],
                  ['results', t(lang, 'navResults')],
                  ['theater', t(lang, 'enterTheater')],
                  ['howto', t(lang, 'navHowTo')],
                  ['help', t(lang, 'navHelp')],
                ] as [AppView, string][]
              ).map(([target, label]) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => go(target)}
                  className={`px-3 py-2.5 text-xs font-semibold rounded-lg text-start border transition-colors ${
                    view === target
                      ? 'bg-[#9E1F32] text-white border-[#9E1F32]'
                      : 'bg-[#F4F6F9] text-[#142642] border-[#DDE5EE]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {currentUser && (
              <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#142642]">
                    {currentUser.fullName[lang]} · {ROLE_LABELS[currentUser.primaryRole][lang]}
                  </span>
                  <button
                    type="button"
                    onClick={logout}
                    className="text-[#9E1F32] font-semibold hover:underline"
                  >
                    {t(lang, 'signOut')}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button type="button" onClick={() => go('workspace')} className="px-3 py-2 text-xs font-semibold bg-[#EDF2F7] rounded-lg text-[#142642]">
                    {t(lang, 'navWorkspace')}
                  </button>
                  {canProvider && (
                    <button type="button" onClick={() => go('provider')} className="px-3 py-2 text-xs font-semibold bg-[#EDF2F7] rounded-lg text-[#142642]">
                      {t(lang, 'navProvider')}
                    </button>
                  )}
                  {canAdmin && (
                    <button type="button" onClick={() => go('admin')} className="px-3 py-2 text-xs font-semibold bg-[#EDF2F7] rounded-lg text-[#142642]">
                      {t(lang, 'navAdmin')}
                    </button>
                  )}
                  {canExecutive && (
                    <button type="button" onClick={() => go('executive')} className="px-3 py-2 text-xs font-semibold bg-[#EDF2F7] rounded-lg text-[#142642]">
                      {t(lang, 'navExecutive')}
                    </button>
                  )}
                  {canFinance && (
                    <button type="button" onClick={() => go('finance')} className="px-3 py-2 text-xs font-semibold bg-[#EDF2F7] rounded-lg text-[#142642]">
                      {t(lang, 'navFinance')}
                    </button>
                  )}
                  {canReports && (
                    <button type="button" onClick={() => go('reports')} className="px-3 py-2 text-xs font-semibold bg-[#EDF2F7] rounded-lg text-[#142642]">
                      {t(lang, 'navReports')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white border-t border-[#DDE5EE] grid grid-cols-5 items-center shadow-[0_-4px_14px_rgba(15,35,71,0.06)] no-print"
      >
        <button
          type="button"
          onClick={() => go('home')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            view === 'home' ? 'text-[#9E1F32]' : 'text-[#5C6F88]'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>{t(lang, 'navHome')}</span>
        </button>
        <button
          type="button"
          onClick={() => go('theater')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            view === 'theater' || view === 'live' ? 'text-[#9E1F32]' : 'text-[#5C6F88]'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>{lang === 'ar' ? 'المباشر' : 'Live'}</span>
        </button>
        <button
          type="button"
          onClick={() => go('catalog')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            view === 'catalog' ? 'text-[#9E1F32]' : 'text-[#5C6F88]'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>{lang === 'ar' ? 'المركبات' : 'Vehicles'}</span>
        </button>
        <button
          type="button"
          onClick={() => (canAdmin ? go('admin') : canProvider ? go('provider') : go('results'))}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            view === 'admin' || view === 'provider' || view === 'results' ? 'text-[#9E1F32]' : 'text-[#5C6F88]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>
            {canAdmin
              ? lang === 'ar'
                ? 'الإدارة'
                : 'Admin'
              : canProvider
                ? lang === 'ar'
                  ? 'المورد'
                  : 'Seller'
                : lang === 'ar'
                  ? 'النتائج'
                  : 'Results'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => (currentUser ? go('workspace') : setAuthModalOpen(true))}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            view === 'workspace' ? 'text-[#9E1F32]' : 'text-[#5C6F88]'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>{currentUser ? (lang === 'ar' ? 'حسابي' : 'Account') : lang === 'ar' ? 'دخول' : 'Sign In'}</span>
        </button>
      </nav>
    </div>
  );
};
