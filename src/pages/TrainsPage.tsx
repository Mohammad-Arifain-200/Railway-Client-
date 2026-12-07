import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Gauge,
  Info,
  MapPin,
  Search,
  Sparkles,
  Train,
} from 'lucide-react';
import {
  IMAGES,
  SEAT_CLASSES,
  TRAINS,
  localizeCategory,
  localizeStation,
} from '../data/railwayData';
import { Language, TrainItem } from '../types';
import { apiFetch, getDateWindow } from '../utils/bookingUtils';

interface TrainsPageProps {
  language: Language;
  onBookTrain: (trainId: string) => void;
}

const CATEGORIES = [
  'All Trains',
  'Non-Stop Express',
  'Intercity Express',
  'Scenic Coastal',
  'Night Mail',
] as const;

type SortMode = 'departure' | 'departure_desc' | 'price_asc' | 'price_desc';

function parseDepartureMinutes(timeStr: string): number {
  const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 0;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  const mer = m[3].toUpperCase();
  if (mer === 'PM' && hh !== 12) hh += 12;
  if (mer === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
}

function getMinFare(train: TrainItem): number {
  return Math.min(...train.classes.map((c) => c.fare));
}

export function TrainsPage({ language, onBookTrain }: TrainsPageProps) {
  const isBn = language === 'bn';
  const [trainsCatalog, setTrainsCatalog] = useState<TrainItem[]>(TRAINS);
  const [advanceDays, setAdvanceDays] = useState<number>(7);
  const { minDate, maxDate } = useMemo(() => getDateWindow(advanceDays), [advanceDays]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Trains');
  const [searchFilter, setSearchFilter] = useState('');
  const [journeyDate, setJourneyDate] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortMode>('departure');
  const [expandedStopsId, setExpandedStopsId] = useState<string | null>('sonar-bangla');

  useEffect(() => {
    apiFetch<{
      trains?: TrainItem[];
      settings?: { advanceBookingDays?: number };
      journeyStatuses?: Record<string, string>;
    }>('/api/meta')
      .then((res) => {
        if (res.trains?.length) {
          setTrainsCatalog(
            res.trains.map((t) => ({
              ...t,
              status: (res.journeyStatuses?.[t.id] as TrainItem['status']) || t.status || 'On Time',
            }))
          );
        }
        if (res.settings?.advanceBookingDays) {
          setAdvanceDays(res.settings.advanceBookingDays);
        }
      })
      .catch(() => {
        // Offline / fallback keeps TRAINS
      });
  }, []);

  const categoryLabel = (cat: string) =>
    cat === 'All Trains'
      ? isBn
        ? 'সকল ট্রেন'
        : 'All Trains'
      : localizeCategory(cat, language);

  const classLabel = (code: string) => {
    const found = SEAT_CLASSES.find((c) => c.code === code);
    return found ? (isBn ? found.labelBn : found.label) : code;
  };

  const visibleTrains = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    const weekdayName = journeyDate
      ? new Date(`${journeyDate}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
      : '';

    const filtered = trainsCatalog.filter((train) => {
      const catOk = selectedCategory === 'All Trains' || train.category === selectedCategory;
      const dayOk =
        !weekdayName ||
        !train.offDay ||
        train.offDay.toLowerCase().includes('no ') ||
        train.offDay.toLowerCase().includes('daily') ||
        !train.offDay.toLowerCase().includes(weekdayName);
      const textOk =
        !q ||
        train.name.toLowerCase().includes(q) ||
        train.nameBn.toLowerCase().includes(q) ||
        train.from.toLowerCase().includes(q) ||
        train.to.toLowerCase().includes(q) ||
        train.number.includes(q) ||
        train.stops.some((s) => s.station.toLowerCase().includes(q));
      return catOk && dayOk && textOk;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'price_asc') return getMinFare(a) - getMinFare(b);
      if (sortBy === 'price_desc') return getMinFare(b) - getMinFare(a);
      if (sortBy === 'departure_desc') {
        return parseDepartureMinutes(b.departureTime) - parseDepartureMinutes(a.departureTime);
      }
      return parseDepartureMinutes(a.departureTime) - parseDepartureMinutes(b.departureTime);
    });
  }, [trainsCatalog, selectedCategory, searchFilter, journeyDate, sortBy]);

  return (
    <div className="bg-[#F7F5EE] min-h-screen">
      {/* Smart Architectural Fleet Dispatch Hero */}
      <section className="relative bg-[#062A18] text-white overflow-hidden pb-18 pt-12 sm:pt-16 sm:pb-22">
        <img
          src={IMAGES.sonarBangla}
          alt="Sonar Bangla Express moving through lush green Bangladeshi countryside"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-35"
        />
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #E4C28E 1px, transparent 1px), linear-gradient(to bottom, #E4C28E 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(100deg, #062A18 0%, rgba(6,42,24,0.94) 50%, rgba(6,42,24,0.68) 100%)',
          }}
        />

        <div className="relative z-10 w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.22em] uppercase text-[#E4C28E] mb-3.5">
                <span className="w-8 h-[1.5px] bg-[#C8462E]" />
                <span>
                  {isBn
                    ? 'আন্তঃনগর বহর ও লাইভ সময়সূচি'
                    : 'INTERCITY FLEET & LIVE TIMETABLES'}
                </span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[56px] font-bold leading-[1.04] tracking-tight">
                {isBn
                  ? 'বাংলাদেশ রেলওয়ের আধুনিক ট্রেন বহর'
                  : 'Flagship Expresses & Smart Schedules'}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
                {isBn
                  ? `ব্রড-গেজ ও মিটার-গেজ করিডোরে পরিচালিত সকল ${TRAINS.length}টি আন্তঃনগর এক্সপ্রেস দেখুন। যাত্রার তারিখ, ছাড়ার সময় ও টিকিটের মূল্য অনুযায়ী ফিল্টার ও সর্ট করুন।`
                  : `Explore all ${TRAINS.length} premier intercity expresses across broad-gauge and meter-gauge corridors. Filter by journey date, sort by departure or fare, and book instantly.`}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onBookTrain('sonar-bangla')}
                  className="inline-flex items-center gap-2 bg-[#C8462E] hover:bg-[#B23B25] text-white text-xs sm:text-sm font-bold px-5 py-3 rounded-lg shadow-md transition-colors cursor-pointer"
                >
                  <span>{isBn ? 'ফ্ল্যাগশিপ ট্রেন বুক করুন' : 'Book Flagship Train'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {(['Non-Stop Express', 'Scenic Coastal'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-3 rounded-lg border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-white text-[#062A18] border-white'
                        : 'border-white/25 hover:bg-white/10 text-white'
                    }`}
                  >
                    {localizeCategory(cat, language)}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-[#FAF9F4] text-[#0B3B24] rounded-2xl p-3.5 shadow-[0_26px_65px_rgba(0,0,0,0.42)] border border-[#E4C28E]/45">
                <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#1D2B24] relative">
                  <img
                    src={IMAGES.coxsBazar}
                    alt="Cox's Bazar Express tourist coaches traveling through greenery"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#062A18]/85 to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#C8462E] text-white text-[10.5px] font-bold uppercase tracking-wider">
                    {isBn ? 'ফ্ল্যাগশিপ ট্যুরিস্ট রেক' : 'Flagship Tourist Rake'}
                  </span>
                  <span className="absolute bottom-3 left-3.5 font-serif text-base font-bold text-white">
                    {isBn ? 'কক্সবাজার এক্সপ্রেস · #814' : "Cox's Bazar Express · #814"}
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {[
                    {
                      id: 'sonar-bangla',
                      num: '#788',
                      name: isBn ? 'সোনার বাংলা এক্সপ্রেস' : 'Sonar Bangla Express',
                      route: isBn
                        ? 'ঢাকা → চট্টগ্রাম · সকাল ০৭:০০'
                        : 'Dhaka → Chattogram · 07:00 AM',
                    },
                    {
                      id: 'padma-express',
                      num: '#759',
                      name: isBn ? 'পদ্মা এক্সপ্রেস' : 'Padma Express',
                      route: isBn
                        ? 'ঢাকা → রাজশাহী · রাত ১০:৪৫'
                        : 'Dhaka → Rajshahi · 10:45 PM',
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onBookTrain(item.id)}
                      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white border border-[#0B3B24]/10 hover:border-[#C8462E]/50 text-left transition-colors cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#062A18] block truncate">
                          <span className="text-[#C8462E] tabular-nums mr-1.5">{item.num}</span>
                          {item.name}
                        </span>
                        <span className="text-[11px] text-[#4A5D52] block tabular-nums">
                          {item.route}
                        </span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-[#062A18] group-hover:text-[#C8462E] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Filter, Journey Date & Sort Toolbar */}
      <section className="relative z-20 w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 -mt-9">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#0B3B24]/12 shadow-[0_14px_38px_rgba(11,59,36,0.1)] space-y-3">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#062A18] text-white'
                      : 'bg-[#F7F5EE] text-[#2F4538] hover:bg-[#0B3B24]/10'
                  }`}
                >
                  {categoryLabel(cat)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full xl:w-auto">
              {/* Search text */}
              <div className="relative min-w-[200px]">
                <Search className="w-4 h-4 text-[#6A7D72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder={
                    isBn
                      ? 'নাম, #788, বা স্টেশন...'
                      : 'Name, #788, or station...'
                  }
                  className="w-full pl-10 pr-3 py-2 rounded-xl border border-[#0B3B24]/18 bg-[#F7F5EE]/50 text-xs sm:text-sm text-[#0B3B24] placeholder:text-[#6A7D72] focus:outline-none focus:border-[#0B3B24]"
                />
              </div>

              {/* Journey Date Filter (excludes off-day trains) */}
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#C8462E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={journeyDate}
                  onChange={(e) => setJourneyDate(e.target.value)}
                  aria-label="Filter by journey date"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#0B3B24]/18 bg-[#F7F5EE]/50 text-xs sm:text-sm text-[#0B3B24] focus:outline-none focus:border-[#0B3B24]"
                />
              </div>

              {/* Sort by Departure Time or Ticket Price */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                aria-label="Sort trains"
                className="px-3 py-2 rounded-xl border border-[#0B3B24]/18 bg-[#F7F5EE]/50 text-xs sm:text-sm font-semibold text-[#0B3B24] focus:outline-none focus:border-[#0B3B24] cursor-pointer"
              >
                <option value="departure">
                  {isBn ? 'সময়: সকাল থেকে রাত' : 'Departure: Earliest First'}
                </option>
                <option value="departure_desc">
                  {isBn ? 'সময়: রাত থেকে সকাল' : 'Departure: Latest First'}
                </option>
                <option value="price_asc">
                  {isBn ? 'ভাড়া: কম থেকে বেশি' : 'Ticket Price: Low to High'}
                </option>
                <option value="price_desc">
                  {isBn ? 'ভাড়া: বেশি থেকে কম' : 'Ticket Price: High to Low'}
                </option>
              </select>
            </div>
          </div>

          {journeyDate && (
            <div className="flex items-center justify-between text-xs text-[#4A5D52] pt-1 border-t border-[#0B3B24]/10">
              <span>
                {isBn
                  ? `${journeyDate} তারিখে চলাচলকারী সকল ট্রেন দেখানো হচ্ছে (কোনো সাপ্তাহিক ছুটি নেই)`
                  : `Showing all daily trains operating on ${journeyDate} (no weekly holiday)`}
              </span>
              <button
                type="button"
                onClick={() => setJourneyDate('')}
                className="font-bold text-[#C8462E] hover:underline cursor-pointer"
              >
                {isBn ? 'তারিখ মুছুন' : 'Clear Date'}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Fleet Grid */}
      <section className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-20">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5D52] mb-5">
          <span className="font-semibold uppercase tracking-wider">
            {isBn
              ? `${visibleTrains.length}টি নির্ধারিত এক্সপ্রেস প্রদর্শিত হচ্ছে`
              : `Showing ${visibleTrains.length} Scheduled Express${
                  visibleTrains.length === 1 ? '' : 'es'
                }`}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#0B3B24] font-medium">
            <Sparkles className="w-3.5 h-3.5 text-[#C8462E]" />
            {isBn
              ? 'সম্পূর্ণ বিবরণ ও দূরত্ব দেখতে "বিস্তারিত" বা "যাত্রাবিরতি" বাটনে ক্লিক করুন'
              : 'Open "Details" or "Stops" for complete route timetables'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleTrains.map((train) => {
            const isExpanded = expandedStopsId === train.id;
            const lowestFare = getMinFare(train);
            return (
              <article
                key={train.id}
                className="bg-white rounded-2xl border border-[#0B3B24]/12 shadow-sm hover:shadow-[0_14px_34px_rgba(11,59,36,0.1)] transition-shadow overflow-hidden flex flex-col"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  <div className="sm:col-span-5 relative aspect-[4/3] sm:aspect-auto sm:h-full bg-[#E9E6DA] overflow-hidden">
                    <img
                      src={train.image}
                      alt={isBn ? train.nameBn : train.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#062A18]/90 text-[#E4C28E] text-[11px] font-bold tabular-nums">
                      #{train.number}
                    </span>
                  </div>
                  <div className="sm:col-span-7 p-5 sm:p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold uppercase tracking-wider text-[#C8462E] text-[11px]">
                          {localizeCategory(train.category, language)}
                        </span>
                        <span className="text-[#6A7D72] tabular-nums">
                          {train.distanceKm} {isBn ? 'কিমি' : 'km'}
                        </span>
                      </div>
                      <h2 className="font-serif text-2xl font-bold text-[#0B3B24] mt-1">
                        <Link to={`/trains/${train.id}`} className="hover:text-[#C8462E] transition-colors">
                          {isBn ? train.nameBn : train.name}
                        </Link>
                      </h2>
                      <p className="text-sm font-semibold text-[#2F4538] mt-0.5">
                        {localizeStation(train.from, language)} →{' '}
                        {localizeStation(train.to, language)}
                      </p>

                      <div className="mt-4 grid grid-cols-3 gap-2 py-3 border-y border-[#0B3B24]/10 text-xs tabular-nums">
                        <div>
                          <span className="block text-[#6A7D72]">
                            {isBn ? 'ছাড়বে' : 'Departs'}
                          </span>
                          <span className="font-bold text-[#0B3B24] text-sm">
                            {train.departureTime}
                          </span>
                        </div>
                        <div className="text-center">
                          <span className="block text-[#6A7D72]">
                            {isBn ? 'সময়কাল' : 'Duration'}
                          </span>
                          <span className="font-bold text-[#0B3B24] inline-flex items-center gap-1 text-sm">
                            <Clock className="w-3.5 h-3.5 text-[#C8462E]" />
                            {train.duration}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="block text-[#6A7D72]">
                            {isBn ? 'পৌঁছাবে' : 'Arrives'}
                          </span>
                          <span className="font-bold text-[#0B3B24] text-sm">
                            {train.arrivalTime}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {train.classes.map((cls) => (
                          <span
                            key={cls.code}
                            className="px-2 py-1 rounded bg-[#F7F5EE] border border-[#0B3B24]/10 text-[11px] font-semibold text-[#0B3B24] tabular-nums"
                          >
                            {classLabel(cls.code)} · ৳{cls.fare}
                          </span>
                        ))}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#4A5D52]">
                        <span className="inline-flex items-center gap-1">
                          <Gauge className="w-3.5 h-3.5 text-[#0B3B24]" />
                          {train.locomotive}
                        </span>
                        <span>·</span>
                        <span>
                          {train.coaches} {isBn ? 'টি কোচ' : 'Coaches'}
                        </span>
                        <span>·</span>
                        <span className="text-emerald-700 font-semibold">
                          {isBn ? 'প্রতিদিন চালু (ছুটি নেই)' : 'Runs Daily (No Holiday)'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 pt-3.5 border-t border-[#0B3B24]/10 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-[#6A7D72] block">
                          {isBn ? 'সর্বনিম্ন ভাড়া' : 'Fares from'}
                        </span>
                        <span className="font-serif text-xl font-bold text-[#0B3B24] tabular-nums">
                          ৳{lowestFare}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/trains/${train.id}`}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs font-semibold text-[#0B3B24] hover:bg-[#0B3B24]/5"
                        >
                          <Info className="w-3.5 h-3.5 text-[#C8462E]" />
                          <span>{isBn ? 'বিস্তারিত' : 'Details'}</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => setExpandedStopsId(isExpanded ? null : train.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs font-semibold text-[#0B3B24] hover:bg-[#0B3B24]/5 cursor-pointer"
                        >
                          <span>
                            {isBn ? `যাত্রাবিরতি (${train.stops.length})` : `Stops (${train.stops.length})`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onBookTrain(train.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C8462E] hover:bg-[#B23B25] text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          <span>{isBn ? 'টিকিট বুকিং' : 'Book Ticket'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="bg-[#FAF8F1] border-t border-[#0B3B24]/10 px-6 py-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0B3B24] mb-3">
                      <Train className="w-4 h-4 text-[#C8462E]" />
                      <span>
                        {isBn ? 'স্টেশন সময়সূচি ও যাত্রাবিরতি' : 'Station Timetable & Halts'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                      {train.stops.map((stop, idx) => (
                        <div
                          key={stop.station}
                          className="bg-white rounded-lg px-3 py-2 border border-[#0B3B24]/10 text-xs"
                        >
                          <div className="flex items-center gap-1.5 font-semibold text-[#0B3B24]">
                            <MapPin className="w-3 h-3 text-[#C8462E] shrink-0" />
                            <span className="truncate">
                              {idx + 1}. {localizeStation(stop.station, language)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#4A5D52] mt-1 tabular-nums">
                            {isBn ? 'আগমন:' : 'Arr:'} {stop.arrival} · {isBn ? 'প্রস্থান:' : 'Dep:'}{' '}
                            {stop.departure} ({stop.halt})
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
