import { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { COPY } from '../data/railwayData';
import { Language, PageId } from '../types';
import { apiFetch } from '../utils/bookingUtils';
import { FooterRailTrack } from './FooterRailTrack';
import { RailEmblem } from './RailEmblem';

interface FooterProps {
  language: Language;
  onNavigate: (page: PageId) => void;
  onTrackLive: () => void;
  onOpenPolicyModal: (topic: 'faqs' | 'contact' | 'terms' | 'privacy') => void;
}

export function Footer({ language, onNavigate, onTrackLive, onOpenPolicyModal }: FooterProps) {
  const t = COPY[language];
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [subError, setSubError] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || subscribing) return;
    setSubError('');
    setSubscribing(true);
    try {
      await apiFetch('/api/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setSubscribed(true);
      setEmail('');
    } catch (err) {
      setSubError(
        err instanceof Error
          ? err.message
          : language === 'bn'
          ? 'সাবস্ক্রাইব করা যায়নি।'
          : 'Unable to subscribe right now.'
      );
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <footer className="w-full bg-[#F4F2E7] text-[#0B3B24] border-t border-[#0B3B24]/10">
      <div className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-8">
        {/* 4-Column Light Cream Editorial Footer */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12">
          {/* Column 1: Brand Emblem & Tagline */}
          <div className="lg:col-span-3 flex items-start gap-3">
            <RailEmblem variant="green" className="w-12 h-13 shrink-0" />
            <div>
              <h3 className="font-serif text-xl font-bold text-[#0B3B24] tracking-tight leading-snug">
                {t.brand}
              </h3>
              <p className="text-xs text-[#4A5D52] mt-1 leading-relaxed">{t.tagline}</p>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-3">
            <h4 className="text-sm font-bold text-[#0B3B24] mb-4">{t.footer.quickLinks}</h4>
            <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#3B5244]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {t.nav.home}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onTrackLive}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'লাইভ ট্রেন' : 'Live Trains'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('book-ticket')}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {t.nav['book-ticket']}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('trains')}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {t.nav.trains}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('portal')}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'পিএনআর যাচাই ও সহায়তা' : 'PNR Verification & Helpline'}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Help & Support */}
          <div className="lg:col-span-3">
            <h4 className="text-sm font-bold text-[#0B3B24] mb-4">{t.footer.helpSupport}</h4>
            <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#3B5244]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicyModal('faqs')}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'সচরাচর জিজ্ঞাসা (FAQ)' : 'FAQ'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicyModal('contact')}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'যোগাযোগ' : 'Contact Us'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicyModal('privacy')}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicyModal('terms')}
                  className="hover:text-[#0B3B24] hover:underline transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'ব্যবহারের শর্তাবলী' : 'Terms & Conditions'}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Subscribe Email Input + Social Icons */}
          <div className="lg:col-span-3">
            <h4 className="text-sm font-bold text-[#0B3B24] mb-1.5">
              {language === 'bn' ? 'সাবস্ক্রাইব করুন' : 'Subscribe'}
            </h4>
            <p className="text-xs text-[#4A5D52] mb-3.5">
              {language === 'bn'
                ? 'নতুন আপডেট পেতে আপনার ইমেইল দিন'
                : 'Get route alerts and schedule updates'}
            </p>

            {subscribed ? (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-white border border-[#0B3B24]/15 text-xs font-semibold text-[#0B3B24]">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  {language === 'bn'
                    ? 'সফলভাবে সাবস্ক্রাইব সম্পন্ন হয়েছে'
                    : 'Subscribed for rail alerts'}
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-1.5 max-w-xs">
                <div className="flex items-center">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={language === 'bn' ? 'আপনার ইমেইল ঠিকানা' : 'Your email address'}
                    aria-label="Email address for updates"
                    className="flex-1 min-w-0 h-10 px-3.5 rounded-l-lg bg-white border border-r-0 border-[#0B3B24]/15 text-xs text-[#0B3B24] placeholder:text-[#6A7D72] focus:outline-none focus:border-[#0B3B24]"
                  />
                  <button
                    type="submit"
                    disabled={subscribing}
                    aria-label="Subscribe"
                    className="h-10 w-10 rounded-r-lg bg-[#0B3B24] hover:bg-[#082B1A] disabled:opacity-60 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                {subError && <p className="text-[11px] font-semibold text-[#9B2C2C]">{subError}</p>}
              </form>
            )}

            {/* Social Media Circles */}
            <div className="flex items-center gap-3 mt-4">
              <button
                type="button"
                onClick={() => onOpenPolicyModal('contact')}
                aria-label="Facebook"
                className="w-7 h-7 rounded-full border border-[#0B3B24]/20 text-[#0B3B24] hover:bg-[#0B3B24] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current">
                  <path d="M13.5 9H16V6h-2.5C11.57 6 10 7.57 10 9.5V11H8v3h2v7h3v-7h2.3l.7-3H13v-1.5c0-.28.22-.5.5-.5z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => onOpenPolicyModal('contact')}
                aria-label="YouTube"
                className="w-7 h-7 rounded-full border border-[#0B3B24]/20 text-[#0B3B24] hover:bg-[#0B3B24] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current">
                  <path d="M21 8.5s-.2-1.4-.8-2c-.8-.8-1.6-.8-2-.9C15.4 5.4 12 5.4 12 5.4s-3.4 0-6.2.2c-.4.1-1.2.1-2 .9-.6.6-.8 2-.8 2S2.8 10.1 2.8 11.7v1.5c0 1.6.2 3.2.2 3.2s.2 1.4.8 2c.8.8 1.8.8 2.2.9 1.6.2 6 .2 6 .2s3.4 0 6.2-.2c.4-.1 1.2-.1 2-.9.6-.6.8-2 .8-2s.2-1.6.2-3.2v-1.5c0-1.6-.2-3.2-.2-3.2zM10 14.8V9.2l5 2.8-5 2.8z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => onOpenPolicyModal('contact')}
                aria-label="X"
                className="w-7 h-7 rounded-full bg-[#0B3B24] text-white hover:bg-[#082B1A] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => onOpenPolicyModal('contact')}
                aria-label="Instagram"
                className="w-7 h-7 rounded-full border border-[#0B3B24]/20 text-[#0B3B24] hover:bg-[#0B3B24] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 stroke-current" fill="none" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Copyright & National Motto Row */}
        <div className="pt-6 border-t border-[#0B3B24]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-[#4A5D52]">{t.footer.copyright}</span>
          <span className="font-medium text-[#0B3B24]">
            {language === 'bn'
              ? 'বাংলাদেশ রেলওয়ে | নিরাপদ যাত্রা, সুন্দর ভবিষ্যৎ'
              : 'Bangladesh Railway | Safe Journey, Brighter Future'}
          </span>
        </div>
      </div>

      {/* Misty Horizon Animated Train Strip at Very Bottom */}
      <FooterRailTrack />
    </footer>
  );
}
