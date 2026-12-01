import React from 'react';
import { Globe, Instagram, Linkedin, Mail, Phone, Youtube } from 'lucide-react';
import { useAuction, type AppView } from '../context/AuctionContext';
import { resolveBrandContact, resolveBrandName } from '../shared/brand';
import { BrandLogo } from './BrandLogo';

export const Footer: React.FC = () => {
  const { lang, settings, setView } = useAuction();
  const brandName = resolveBrandName(settings?.platformName);
  const contact = resolveBrandContact(settings);

  const go = (target: AppView) => {
    setView(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const links: { target: AppView; ar: string; en: string }[] = [
    { target: 'help', ar: 'حول ساهر', en: 'About SAHER' },
    { target: 'howto', ar: 'كيفية المشاركة', en: 'How to Bid' },
    { target: 'help', ar: 'الشروط والأحكام', en: 'Terms & Conditions' },
    { target: 'help', ar: 'سياسة الخصوصية', en: 'Privacy Policy' },
    { target: 'howto', ar: 'الأسئلة الشائعة', en: 'FAQs' },
    { target: 'help', ar: 'اتصل بنا', en: 'Contact Us' },
  ];

  const year = new Date().getFullYear();

  return (
    <footer className="relative overflow-hidden saaed-footer-bg text-white mt-10 pb-16 lg:pb-0 no-print">
      {/* Subtle flowing blue ribbon accent matching Master Visual Reference */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 120"
        className={`absolute inset-y-0 h-full w-auto opacity-30 pointer-events-none ${
          lang === 'ar' ? 'right-0 scale-x-[-1]' : 'left-0'
        }`}
        preserveAspectRatio="none"
      >
        <path d="M0,120 C85,55 190,18 360,0 L420,0 L420,120 Z" fill="#1D599E" />
        <path d="M0,120 C70,70 160,42 300,28 L0,90 Z" fill="#168DC2" />
      </svg>

      <div className="relative max-w-[1440px] mx-auto px-4 lg:px-6 py-6 flex flex-col lg:flex-row items-center justify-between gap-6">
        {/* Brand Block */}
        <button
          type="button"
          onClick={() => go('home')}
          className="flex items-center gap-3 shrink-0 text-start focus-visible:outline-none"
        >
          <BrandLogo src={settings?.logoUrl} size="sm" variant="dark" />
          <span className="h-9 w-px bg-white/25 hidden sm:block" aria-hidden="true" />
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-bold text-white">{brandName.ar}</span>
            <span className="text-[11px] font-medium text-slate-200">{brandName.en}</span>
          </div>
        </button>

        {/* Horizontal Institutional Links */}
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5"
        >
          {links.map((item) => (
            <button
              key={item.en}
              type="button"
              onClick={() => go(item.target)}
              className="flex flex-col items-center leading-tight text-white/95 hover:text-[#93D5FA] transition-colors"
            >
              <span className="text-xs font-bold">{lang === 'ar' ? item.ar : item.en}</span>
              <span className="text-[10px] text-slate-300/85">
                {lang === 'ar' ? item.en : item.ar}
              </span>
            </button>
          ))}
        </nav>

        {/* Social & Contact Icons + Copyright */}
        <div className="flex flex-col sm:flex-row items-center gap-4 lg:gap-5">
          <div className="flex items-center gap-2.5 text-white/90">
            <button
              type="button"
              onClick={() => go('help')}
              aria-label="LinkedIn"
              className="p-1.5 rounded-md hover:bg-white/10 transition-colors"
            >
              <Linkedin className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => go('help')}
              aria-label="Website"
              className="p-1.5 rounded-md hover:bg-white/10 transition-colors"
            >
              <Globe className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => go('help')}
              aria-label="YouTube"
              className="p-1.5 rounded-md hover:bg-white/10 transition-colors"
            >
              <Youtube className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => go('help')}
              aria-label="Instagram"
              className="p-1.5 rounded-md hover:bg-white/10 transition-colors"
            >
              <Instagram className="w-4 h-4" />
            </button>
          </div>

          <div className="text-center sm:text-end leading-relaxed text-[11px] text-slate-200/90">
            <div>
              {lang === 'ar'
                ? `جميع الحقوق محفوظة لمنصة ${brandName.ar} © ${year}`
                : `© ${year} ${brandName.en}. All Rights Reserved.`}
            </div>
            <div className="text-[10px] text-slate-300/80 flex flex-wrap items-center justify-center sm:justify-end gap-x-2.5 font-numeric">
              {contact.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  {contact.phone}
                </span>
              )}
              {contact.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3" />
                  {contact.email}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
