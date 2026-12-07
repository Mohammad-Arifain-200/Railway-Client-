import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Settings,
  Ticket,
  X,
} from 'lucide-react';
import { COPY } from '../data/railwayData';
import { Language, PageId, PassengerUser } from '../types';
import { RailEmblem } from './RailEmblem';

interface NavbarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onTrackLive: () => void;
  user: PassengerUser | null;
  onLogout: () => void;
  language: Language;
  onToggleLanguage: (lang: Language) => void;
}

type MainNavKey = 'home' | 'book-ticket' | 'trains' | 'services' | 'about';
const MAIN_NAV_ITEMS: MainNavKey[] = ['home', 'book-ticket', 'trains', 'services', 'about'];

export function Navbar({
  activePage,
  onNavigate,
  onTrackLive,
  user,
  onLogout,
  language,
  onToggleLanguage,
}: NavbarProps) {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const t = COPY[language];

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleNavClick = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  const handleTrackClick = () => {
    onTrackLive();
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  const goDashboard = (section?: 'tickets' | 'profile') => {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    if (!user) {
      navigate('/login');
      return;
    }
    const basePath =
      user.role === 'admin'
        ? '/admin/dashboard'
        : user.role === 'staff'
        ? '/staff/dashboard'
        : '/dashboard/passenger';
    navigate(section && user.role === 'passenger' ? `${basePath}?section=${section}` : basePath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((s) => s[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'BR';

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F4]/95 backdrop-blur-md border-b border-[#0B3B24]/12 shadow-[0_6px_24px_rgba(6,42,24,0.05)]">
      {/* Subtle architectural emerald-terracotta heritage top rule */}
      <div className="h-[2.5px] w-full bg-gradient-to-r from-[#062A18] via-[#C8462E] to-[#062A18]" />

      <div className="w-full max-w-[1880px] mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-19 flex items-center justify-between lg:grid lg:grid-cols-[1fr_auto_1fr] gap-2 sm:gap-4">
        {/* LEFT: Emblem & Brand */}
        <div className="flex items-center justify-start min-w-0 flex-1 lg:flex-none">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2 sm:gap-3 text-left group min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3B24] rounded-md"
          >
            <RailEmblem
              variant="green"
              className="w-8 h-9 sm:w-11 sm:h-12 transition-transform duration-200 group-hover:scale-105 shrink-0"
            />
            <div className="leading-tight min-w-0">
              <span className="block font-serif text-[15px] sm:text-[19px] font-bold tracking-tight text-[#062A18] truncate">
                {t.brand}
              </span>
              <span className="hidden sm:block text-[10.5px] font-medium text-[#4A5D52] whitespace-nowrap">
                {t.tagline}
              </span>
            </div>
          </button>
        </div>

        {/* CENTER: Centered Architectural Navigation Tray */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center justify-center bg-[#EFECE0]/85 border border-[#0B3B24]/12 rounded-xl p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] gap-1"
        >
          {MAIN_NAV_ITEMS.map((page) => {
            const isActive = activePage === page;
            return (
              <button
                key={page}
                type="button"
                onClick={() => handleNavClick(page)}
                className={`relative px-4 py-2 rounded-lg text-[13px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3B24] flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#062A18] text-white font-bold shadow-[0_4px_12px_rgba(6,42,24,0.22)]'
                    : 'text-[#2F4538] font-semibold hover:bg-white/85 hover:text-[#062A18]'
                }`}
              >
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E4C28E] shrink-0" />
                )}
                <span>{t.nav[page]}</span>
              </button>
            );
          })}
        </nav>

        {/* RIGHT SIDE: Live Track + Profile Dropdown (when authenticated) + Language Toggle */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={handleTrackClick}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#062A18] hover:bg-[#0B3B24] text-white border border-[#E4C28E]/40 shadow-[0_6px_16px_rgba(6,42,24,0.16)] text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <Radio className="w-3.5 h-3.5 text-[#E4C28E]" />
            <span>{language === 'bn' ? 'লাইভ ট্রেন' : 'Live Track'}</span>
          </button>

          {user && (
            <div className="relative hidden md:block pl-2 border-l border-[#0B3B24]/15" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  activePage === 'portal' || profileMenuOpen
                    ? 'bg-[#062A18] text-white border-[#062A18]'
                    : 'bg-[#EFECE0] border-[#0B3B24]/15 text-[#062A18] hover:border-[#062A18]'
                }`}
              >
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name}
                    className="w-6 h-6 rounded-full object-cover border border-white/40"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[#C8462E] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                )}
                <span className="max-w-[96px] truncate">{user.name.split(' ')[0]}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-[#0B3B24]/15 shadow-[0_18px_40px_rgba(6,42,24,0.18)] py-2 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[#0B3B24]/10">
                    <p className="text-xs font-bold text-[#062A18] truncate">{user.name}</p>
                    <p className="text-[11px] text-[#4A5D52] truncate">{user.email}</p>
                    <span className="mt-1 inline-block text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#EFECE0] text-[#062A18]">
                      {user.role}
                    </span>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => goDashboard()}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-[#062A18] hover:bg-[#FAF9F4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4 text-[#0B3B24]" />
                      <span>{language === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => goDashboard('tickets')}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-[#062A18] hover:bg-[#FAF9F4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Ticket className="w-4 h-4 text-[#C8462E]" />
                      <span>{language === 'bn' ? 'আমার টিকিটসমূহ' : 'My Tickets'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => goDashboard('profile')}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-[#062A18] hover:bg-[#FAF9F4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-[#4A5D52]" />
                      <span>{language === 'bn' ? 'প্রোফাইল সেটিংস' : 'Profile Settings'}</span>
                    </button>
                  </div>

                  <div className="pt-1 border-t border-[#0B3B24]/10">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-bold text-[#C8462E] hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{language === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Language Switcher */}
          <div
            className="flex items-center text-[11px] sm:text-[12px] font-medium bg-[#EFECE0]/85 border border-[#0B3B24]/12 rounded-lg p-0.5 gap-0.5"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => onToggleLanguage('en')}
              className={`cursor-pointer whitespace-nowrap px-1.5 sm:px-2 py-1 rounded-md transition-colors ${
                language === 'en'
                  ? 'bg-white text-[#062A18] font-bold shadow-xs'
                  : 'text-[#6A7D72] hover:text-[#062A18]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onToggleLanguage('bn')}
              className={`cursor-pointer whitespace-nowrap px-1.5 sm:px-2 py-1 rounded-md transition-colors ${
                language === 'bn'
                  ? 'bg-white text-[#062A18] font-bold shadow-xs'
                  : 'text-[#6A7D72] hover:text-[#062A18]'
              }`}
            >
              বাংলা
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle mobile menu"
            className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg border border-[#0B3B24]/15 bg-white text-[#062A18] hover:bg-[#EFECE0] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#FAF9F4] border-t border-[#0B3B24]/10 px-6 py-4 space-y-1.5">
          {MAIN_NAV_ITEMS.map((page) => {
            const isActive = activePage === page;
            return (
              <button
                key={page}
                type="button"
                onClick={() => handleNavClick(page)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                  isActive
                    ? 'bg-[#062A18] text-white'
                    : 'text-[#2F4538] hover:bg-[#0B3B24]/8'
                }`}
              >
                <span>{t.nav[page]}</span>
                {isActive && <span className="w-2 h-2 rounded-full bg-[#E4C28E]" />}
              </button>
            );
          })}

          <div className="pt-2 border-t border-[#0B3B24]/10 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleTrackClick}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#062A18] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Radio className="w-4 h-4 text-[#E4C28E]" />
              <span>{language === 'bn' ? 'লাইভ ট্রেন ট্র্যাক' : 'Live Track'}</span>
            </button>

            {user ? (
              <div className="rounded-xl bg-[#EFECE0] p-3 space-y-2 text-xs text-[#062A18]">
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="truncate">{user.name}</span>
                  <span className="uppercase font-mono text-[10px] px-2 py-0.5 rounded bg-white shrink-0">
                    {user.role}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => goDashboard()}
                    className="py-2 px-2 rounded-lg bg-white font-semibold cursor-pointer"
                  >
                    {language === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard'}
                  </button>
                  <button
                    type="button"
                    onClick={() => goDashboard('tickets')}
                    className="py-2 px-2 rounded-lg bg-white font-semibold cursor-pointer"
                  >
                    {language === 'bn' ? 'টিকিট' : 'My Tickets'}
                  </button>
                  <button
                    type="button"
                    onClick={() => goDashboard('profile')}
                    className="py-2 px-2 rounded-lg bg-white font-semibold cursor-pointer"
                  >
                    {language === 'bn' ? 'প্রোফাইল' : 'Profile'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 px-2 rounded-lg bg-rose-50 text-[#C8462E] font-bold cursor-pointer"
                  >
                    {language === 'bn' ? 'সাইন আউট' : 'Sign Out'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNavClick('login')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 bg-white text-[#062A18] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{language === 'bn' ? 'সাইন ইন / অ্যাকাউন্ট তৈরি' : 'Sign In / Create Account'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
