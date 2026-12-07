import { useEffect, useState } from 'react';
import { Armchair, ArrowRight, Clock, Leaf, MapPin, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { BookingBar } from '../components/BookingBar';
import { LiveTrainTracker } from '../components/LiveTrainTracker';
import {
  COPY,
  IMAGES,
  TRAINS,
  localizeCategory,
  localizeStation,
} from '../data/railwayData';
import { Language, PageId, SearchQuery, TrainItem } from '../types';
import { apiFetch } from '../utils/bookingUtils';

interface HomePageProps {
  language: Language;
  searchQuery: SearchQuery;
  onChangeSearch: (next: SearchQuery) => void;
  onExecuteSearch: () => void;
  onNavigate: (page: PageId) => void;
  onBookTrain: (trainId: string) => void;
}

export function HomePage({
  language,
  searchQuery,
  onChangeSearch,
  onExecuteSearch,
  onNavigate,
  onBookTrain,
}: HomePageProps) {
  const isBn = language === 'bn';
  const t = COPY[language];
  const [trainsCatalog, setTrainsCatalog] = useState<TrainItem[]>(TRAINS);

  useEffect(() => {
    apiFetch<{ trains: TrainItem[] }>('/api/meta')
      .then((res) => {
        if (res.trains?.length) setTrainsCatalog(res.trains);
      })
      .catch(() => {
        // Fallback preserves bundled TRAINS
      });
  }, []);

  const featuredTrains = trainsCatalog.filter((train) => train.featuredOnHome).slice(0, 6);
  const serviceIcons = [ShieldCheck, Armchair, Leaf, MapPin];

  return (
    <div className="w-full bg-[#F7F5EE] overflow-x-clip">
      {/* 1. CLEAN FULL-BLEED LUSH FOREST TRAIN HERO */}
      <section className="relative w-full">
        <div className="relative w-full h-[300px] sm:h-[490px] lg:h-[570px] overflow-hidden bg-[#0A2616]">
          <motion.img
            initial={{ scale: 1.03 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            src={IMAGES.hero}
            alt="Bangladesh Railway express locomotive emerging through a lush sunlit green forest canopy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-[72%_45%] sm:object-[center_45%] select-none"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#062112]/45 to-transparent" />
        </div>

        {/* Full-Width Elevated Booking Bar */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          className="relative z-20 w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 -mt-12 sm:-mt-14"
        >
          <BookingBar
            language={language}
            query={searchQuery}
            onChange={onChangeSearch}
            onSearch={onExecuteSearch}
          />
        </motion.div>
      </section>

      {/* Architectural Network Strip with Authentic National Rail Facts */}
      <section className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-2">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-4 border-b border-[#0B3B24]/10 text-center md:text-left">
          <div>
            <span className="font-serif text-xl sm:text-2xl font-bold text-[#062A18] tabular-nums">
              {isBn ? '৩,৪২৮ কিমি' : '3,428 km'}
            </span>
            <span className="block text-[11px] uppercase tracking-wider text-[#4A5D52] mt-0.5">
              {isBn ? 'মোট রেলপথ নেটওয়ার্ক' : 'Total Railway Network'}
            </span>
          </div>
          <div>
            <span className="font-serif text-xl sm:text-2xl font-bold text-[#062A18] tabular-nums">
              {isBn ? '৫৩৩টি' : '533'}
            </span>
            <span className="block text-[11px] uppercase tracking-wider text-[#4A5D52] mt-0.5">
              {isBn ? 'রেলওয়ে স্টেশন' : 'Railway Stations'}
            </span>
          </div>
          <div>
            <span className="font-serif text-xl sm:text-2xl font-bold text-[#062A18] tabular-nums">
              {isBn ? '৩৩৭টি' : '337'}
            </span>
            <span className="block text-[11px] uppercase tracking-wider text-[#4A5D52] mt-0.5">
              {isBn ? 'দৈনিক যাত্রীবাহী ট্রেন সেবা' : 'Daily Passenger Train Services'}
            </span>
          </div>
          <div>
            <span className="font-serif text-xl sm:text-2xl font-bold text-[#C8462E] tabular-nums">
              {isBn ? '৪৯টি' : '49'}
            </span>
            <span className="block text-[11px] uppercase tracking-wider text-[#4A5D52] mt-0.5">
              {isBn ? 'সংযুক্ত জেলা' : 'Districts Connected'}
            </span>
          </div>
        </div>
      </section>

      {/* 2. SIGNATURE POPULAR TRAINS */}
      <section className="py-12 sm:py-16 bg-[#F7F5EE]">
        <div className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
            <div>
              <div className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4A5D52] mb-2">
                <span>{t.popular.kicker}</span>
                <span className="w-8 h-[1.5px] bg-[#C8462E]" />
              </div>
              <h2 className="font-serif text-3xl sm:text-[42px] font-bold text-[#062A18] leading-tight">
                {t.popular.title}
              </h2>
              <p className="mt-2.5 text-sm sm:text-[15px] text-[#4A5D52] max-w-xl leading-relaxed">
                {t.popular.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('trains')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0B3B24]/18 bg-white text-sm font-semibold text-[#062A18] hover:border-[#0B3B24] hover:shadow-xs transition-all whitespace-nowrap self-start sm:self-end cursor-pointer"
            >
              <span>{t.popular.viewAll}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredTrains.map((train) => {
              const lowestFare = Math.min(...train.classes.map((c) => c.fare));
              return (
                <motion.button
                  key={train.id}
                  type="button"
                  whileHover={{ y: -4 }}
                  onClick={() => onBookTrain(train.id)}
                  className="group text-left bg-white rounded-2xl overflow-hidden shadow-[0_8px_28px_rgba(11,59,36,0.06)] hover:shadow-[0_20px_44px_rgba(11,59,36,0.14)] border border-[#0B3B24]/10 transition-shadow cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E9E6DA]">
                    <img
                      src={train.image}
                      alt={`${train.name} express train`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-350 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#062A18]/85 to-transparent" />
                    <span className="absolute bottom-2.5 left-3.5 text-[10.5px] font-bold uppercase tracking-wider text-[#E4C28E]">
                      {localizeCategory(train.category, language)}
                    </span>
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-[#062A18]/90 text-white text-[11px] font-bold tabular-nums">
                      #{train.number}
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-serif text-[21px] font-bold text-[#062A18] group-hover:text-[#082B1A]">
                        {isBn ? train.nameBn : train.name}
                      </h3>
                      <p className="text-xs sm:text-[13px] font-medium text-[#4A5D52] mt-1 tabular-nums">
                        {localizeStation(train.from, language)} →{' '}
                        {localizeStation(train.to, language)} · {train.departureTime}
                      </p>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-[#0B3B24]/8 flex items-center justify-between text-xs text-[#4A5D52]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums font-semibold text-[#062A18]">
                        <Clock className="w-3.5 h-3.5 text-[#C8462E]" />
                        {train.duration} · {isBn ? `৳${lowestFare} থেকে` : `From ৳${lowestFare}`}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-[#062A18] group-hover:text-[#C8462E] transition-colors">
                        <span className="text-[11px]">{isBn ? 'টিকিট কাটুন' : 'Book Ticket'}</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. LIVE RAIL TRACKER */}
      <LiveTrainTracker
        language={language}
        onBookTrain={onBookTrain}
        onViewAllTrains={() => onNavigate('trains')}
      />

      {/* 5. WHY TRAVEL BY TRAIN ("OUR SERVICES") */}
      <section className="py-16 sm:py-22 bg-[#F7F5EE]">
        <div className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <div className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4A5D52] mb-2">
                <span>{t.services.kicker}</span>
                <span className="w-8 h-[1.5px] bg-[#C8462E]" />
              </div>
              <h2 className="font-serif text-3xl sm:text-[40px] font-bold text-[#062A18] leading-tight">
                {t.services.title}
              </h2>
              <p className="mt-2 text-sm sm:text-[15px] text-[#4A5D52] max-w-xl leading-relaxed">
                {t.services.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('services')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0B3B24]/18 bg-white text-sm font-semibold text-[#062A18] hover:border-[#0B3B24] transition-all self-start md:self-end cursor-pointer"
            >
              <span>{isBn ? 'সেবাসমূহ দেখুন' : 'Explore Services'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {t.services.items.map((srv, idx) => {
              const Icon = serviceIcons[idx] ?? ShieldCheck;
              return (
                <motion.button
                  key={srv.title}
                  type="button"
                  whileHover={{ y: -3 }}
                  onClick={() => onNavigate('services')}
                  className="group text-left bg-white rounded-2xl p-6 border border-[#0B3B24]/10 shadow-[0_6px_22px_rgba(11,59,36,0.05)] hover:shadow-[0_16px_36px_rgba(11,59,36,0.12)] transition-shadow cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-2xl bg-[#062A18] group-hover:bg-[#C8462E] text-[#E4C28E] group-hover:text-white flex items-center justify-center transition-colors duration-200">
                        <Icon className="w-5 h-5" strokeWidth={1.7} />
                      </div>
                      <span className="font-serif text-xl font-bold text-[#0B3B24]/18 tabular-nums">
                        0{idx + 1}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#062A18] group-hover:text-[#C8462E] transition-colors">
                      {srv.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-[13px] text-[#4A5D52] leading-relaxed">
                      {srv.desc}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
