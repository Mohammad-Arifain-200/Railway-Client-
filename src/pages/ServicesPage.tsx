import { useMemo, useState } from 'react';
import {
  Armchair,
  ArrowRight,
  ChevronDown,
  Coffee,
  Luggage,
  Package,
  ShieldCheck,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { FAQS, IMAGES, STATIONS, localizeStation } from '../data/railwayData';
import { Language } from '../types';

interface ServicesPageProps {
  language: Language;
  onBookNow: () => void;
}

const CABIN_SHOWCASE = [
  {
    code: 'AC_B',
    title: 'First Class AC Berth',
    titleBn: 'প্রথম শ্রেণি এসি বার্থ',
    subtitle: 'Private 2- & 4-berth overnight sleeping compartments',
    subtitleBn: 'রাতের ভ্রমণের জন্য ২ ও ৪ আসনের ব্যক্তিগত শীতাতপনিয়ন্ত্রিত স্লিপার কেবিন',
    luggage: '35 kg free allowance',
    luggageBn: '৩৫ কেজি ফ্রি লাগেজ সুবিধা',
    climate: 'Individual thermostat & fresh linen provided',
    climateBn: 'স্বতন্ত্র তাপমাত্রা নিয়ন্ত্রণ ও পরিষ্কার চাদর-বালিশ',
    seating: 'Convertible leather day-sofa to full sleeper berth',
    seatingBn: 'দিনের সোফা থেকে রাতে পূর্ণাঙ্গ স্লিপার বার্থে রূপান্তরযোগ্য',
    sampleFare: '৳1,290 – ৳1,725',
    amenities: ['Reading Lamps', 'Power Outlets', 'Complimentary Water', 'Cabin Attendant'],
    amenitiesBn: ['রিডিং ল্যাম্প', 'পাওয়ার সকেট', 'ফ্রি পানি', 'কেবিন অ্যাটেনডেন্ট'],
  },
  {
    code: 'SNIGDHA',
    title: 'Snigdha (AC Chair)',
    titleBn: 'স্নিগ্ধা (এসি চেয়ার)',
    subtitle: 'Panoramic reclining air-conditioned coach seating',
    subtitleBn: 'প্যানোরামিক জানালাসহ আরামদায়ক হেলানো যায় এমন এসি চেয়ার কোচ',
    luggage: '25 kg overhead rack allowance',
    luggageBn: '২৫ কেজি ওভারহেড লাগেজ সুবিধা',
    climate: 'Centralized dual-zone climate control',
    climateBn: 'সেন্ট্রালাইজড ডুয়াল-জোন শীতাতপ ব্যবস্থা',
    seating: '2+2 wide plush reclining seats with footrests',
    seatingBn: '২+২ প্রশস্ত রিক্লাইনিং আসন ও ফুটরেস্ট',
    sampleFare: '৳615 – ৳1,105',
    amenities: ['Tray Tables', 'Tinted Panoramic Glass', 'Charging Sockets', 'Overhead Lockers'],
    amenitiesBn: ['ট্রে টেবিল', 'টিন্টেড প্যানোরামিক গ্লাস', 'চার্জিং সকেট', 'ওভারহেড লকার'],
  },
  {
    code: 'F_BERTH',
    title: 'First Class Non-AC Berth',
    titleBn: 'প্রথম শ্রেণি নন-এসি বার্থ',
    subtitle: 'Breezy spacious sleeping cabins for traditional rail travel',
    subtitleBn: 'ঐতিহ্যবাহী ট্রেন ভ্রমণের জন্য প্রশস্ত ও বাতাস চলাচলযুক্ত স্লিপার কেবিন',
    luggage: '30 kg allowance',
    luggageBn: '৩০ কেজি লাগেজ সুবিধা',
    climate: 'High-flow ceiling fans & wide louver windows',
    climateBn: 'উচ্চগতির সিলিং ফ্যান ও প্রশস্ত জানালা',
    seating: 'Lockable 4-berth family compartment',
    seatingBn: 'লকযোগ্য ৪-বার্থ পারিবারিক কম্পার্টমেন্ট',
    sampleFare: '৳880 – ৳1,050',
    amenities: ['Lockable Door', 'Washbasin Access', 'Open River Views', 'Dining Car Delivery'],
    amenitiesBn: ['লকযোগ্য দরজা', 'ওয়াশবেসিন সুবিধা', 'নদীর খোলা দৃশ্য', 'ডাইনিং ডেলিভারি'],
  },
  {
    code: 'S_CHAIR',
    title: 'Shovon Chair',
    titleBn: 'শোভন চেয়ার',
    subtitle: 'Value-focused comfortable forward-facing intercity seating',
    subtitleBn: 'সাশ্রয়ী মূল্যে আরামদায়ক মুখোমুখি ও সামনের দিকের আন্তঃনগর আসন',
    luggage: '20 kg allowance',
    luggageBn: '২০ কেজি লাগেজ সুবিধা',
    climate: 'Cross-ventilated coaches with ceiling fans',
    climateBn: 'ক্রস-ভেন্টিলেশন ও সিলিং ফ্যান সমৃদ্ধ কোচ',
    seating: '3+2 ergonomic cushioned chairs',
    seatingBn: '৩+২ এরগোনমিক কুশন চেয়ার',
    sampleFare: '৳140 – ৳695',
    amenities: ['Affordable Fares', 'Overhead Racks', 'Pantry Trolley', 'Frequent Departures'],
    amenitiesBn: ['সাশ্রয়ী ভাড়া', 'ওভারহেড র‍্যাক', 'প্যান্ট্রি ট্রলি', 'নিয়মিত যাত্রা'],
  },
];

const DINING_MENU = [
  {
    name: 'Railway Classic Breakfast',
    nameBn: 'রেলওয়ে ক্লাসিক ব্রেকফাস্ট',
    desc: 'Buttered toast, masala omelette, chicken cutlet & spiced Sylheti tea.',
    descBn: 'বাটার টোস্ট, মশলা অমলেট, চিকেন কাটলেট ও সিলেটি স্পেশাল চা।',
    price: '৳180',
  },
  {
    name: 'Dhaka–Chattogram Mezbani Box',
    nameBn: 'ঢাকা–চট্টগ্রাম মেজবানি বক্স',
    desc: 'Steamed aromatic rice with traditional slow-braised beef & lentil dal.',
    descBn: 'সুগন্ধি সাদা ভাতের সাথে ঐতিহ্যবাহী মেজবানি মাংস ও ডাল।',
    price: '৳290',
  },
  {
    name: 'Sreemangal Seven-Layer Tea',
    nameBn: 'শ্রীমঙ্গল স্পেশাল চা',
    desc: 'Signature blended regional tea served warm in recyclable paper cups.',
    descBn: 'বিশেষভাবে তৈরি পরিবেশবান্ধব কাপে গরম চা।',
    price: '৳65',
  },
  {
    name: 'Light Evening Snack Pack',
    nameBn: 'সান্ধ্যকালীন স্ন্যাকস প্যাক',
    desc: 'Vegetable singara, savory Chanachur mix, and chilled mineral water.',
    descBn: 'গরম সিঙ্গারা, ঝাল চানাচুর মিক্স ও মিনারেল ওয়াটার।',
    price: '৳95',
  },
];

export function ServicesPage({ language, onBookNow }: ServicesPageProps) {
  const isBn = language === 'bn';
  const [activeCabinCode, setActiveCabinCode] = useState<string>('AC_B');
  const [parcelFrom, setParcelFrom] = useState('Dhaka (Kamalapur)');
  const [parcelTo, setParcelTo] = useState('Chattogram');
  const [parcelWeight, setParcelWeight] = useState(15);
  const [parcelType, setParcelType] = useState<'standard' | 'fragile' | 'perishable'>('standard');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const activeCabin =
    CABIN_SHOWCASE.find((c) => c.code === activeCabinCode) ?? CABIN_SHOWCASE[0];

  const estimatedParcelFee = useMemo(() => {
    const base = 120;
    const ratePerKg = parcelType === 'fragile' ? 24 : parcelType === 'perishable' ? 20 : 14;
    const distanceFactor = parcelFrom === parcelTo ? 0.5 : 1.15;
    return Math.round((base + parcelWeight * ratePerKg) * distanceFactor);
  }, [parcelFrom, parcelTo, parcelWeight, parcelType]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const parcelTypeLabel = (type: 'standard' | 'fragile' | 'perishable') => {
    if (!isBn) return `${type} Cargo`;
    if (type === 'standard') return 'সাধারণ পার্সেল';
    if (type === 'fragile') return 'ভঙ্গুর পণ্য';
    return 'পচনশীল পণ্য';
  };

  return (
    <div className="bg-[#F7F5EE] min-h-screen">
      {/* Smart Passenger Concierge & Hospitality Hero */}
      <section className="relative bg-[#062A18] text-white overflow-hidden">
        <img
          src={IMAGES.mohanagarProvati}
          alt="Mohanagar Provati intercity express gliding through lush green countryside"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-35"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #E4C28E 1px, transparent 1px), linear-gradient(to bottom, #E4C28E 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, #062A18 0%, rgba(6,42,24,0.94) 50%, rgba(6,42,24,0.68) 100%)',
          }}
        />

        <div className="relative z-10 w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.22em] uppercase text-[#E4C28E] mb-3.5">
                <span className="w-9 h-[1.5px] bg-[#C8462E]" />
                <span>
                  {isBn ? 'যাত্রীসেবা ও অনবোর্ড আতিথেয়তা' : 'PASSENGER CARE & ONBOARD HOSPITALITY'}
                </span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[56px] font-bold leading-[1.04] tracking-tight text-white">
                {isBn
                  ? 'আরামদায়ক ভ্রমণ ও আধুনিক যাত্রীসেবা'
                  : 'First-Class Hospitality on Every Rail Line'}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
                {isBn
                  ? 'শীতাতপনিয়ন্ত্রিত স্নিগ্ধা চেয়ার ও ব্যক্তিগত এসি স্লিপিং বার্থ থেকে শুরু করে টাটকা রেল ক্যাফে খাবার এবং দেশব্যাপী দ্রুত পার্সেল সেবা।'
                  : 'From climate-controlled Snigdha chairs and private overnight AC sleeping berths to fresh Rail Café dining and next-day brake-van parcel logistics across Bangladesh.'}
              </p>

              {/* Quick Action & Section Jumps */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBookNow}
                  className="relative inline-flex items-center gap-2 bg-[#C8462E] hover:bg-[#B23B25] text-white text-xs sm:text-sm font-bold px-6 py-3 rounded-lg shadow-md transition-colors cursor-pointer"
                >
                  <span>{isBn ? 'কেবিন আসন বুক করুন' : 'Reserve Cabin Seat'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('cabin-classes')}
                  className="px-4 py-3 rounded-lg border border-white/25 hover:bg-white/10 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  {isBn ? 'শ্রেণিসমূহ তুলনা করুন' : 'Compare Classes'}
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('rail-cafe-parcel')}
                  className="px-4 py-3 rounded-lg border border-white/25 hover:bg-white/10 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  {isBn ? 'রেল ক্যাফে ও পার্সেল' : 'Rail Café & Parcel'}
                </button>
              </div>

              {/* Clean Metric Summary */}
              <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5 max-w-lg text-xs">
                <div>
                  <span className="font-serif text-xl sm:text-2xl font-bold text-[#E4C28E] block tabular-nums">
                    {isBn ? '৪টি শ্রেণি' : '4 Tiers'}
                  </span>
                  <span className="text-white/75 mt-0.5 block">
                    {isBn ? 'এসি বার্থ থেকে শোভন' : 'AC Berth to Shovon'}
                  </span>
                </div>
                <div>
                  <span className="font-serif text-xl sm:text-2xl font-bold text-white block tabular-nums">
                    24/7 GRP
                  </span>
                  <span className="text-white/75 mt-0.5 block">
                    {isBn ? 'চলন্ত ট্রেনে নিরাপত্তা' : 'Onboard Security Escort'}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="font-serif text-xl sm:text-2xl font-bold text-white block">
                    {isBn ? 'পরদিন ডেলিভারি' : 'Next-Day'}
                  </span>
                  <span className="text-white/75 mt-0.5 block">
                    {isBn ? 'ব্রেক-ভ্যান পার্সেল' : 'Brake-Van Parcel'}
                  </span>
                </div>
              </div>
            </div>

            {/* Smart Interactive Hospitality & Class Selector Card */}
            <div className="lg:col-span-5">
              <div className="bg-[#FAF9F4] text-[#0B3B24] rounded-2xl p-3.5 shadow-[0_26px_65px_rgba(0,0,0,0.42)] border border-[#E4C28E]/45">
                <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#1D2B24] relative">
                  <img
                    src={IMAGES.padmaExpress}
                    alt="Padma Express traversing a sunlit Bangladesh river bridge"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#062A18]/85 to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#C8462E] text-white text-[10.5px] font-bold uppercase tracking-wider">
                    {isBn ? 'অনবোর্ড মানদণ্ড' : 'Onboard Standards'}
                  </span>
                  <span className="absolute bottom-3 left-3.5 font-serif text-base font-bold text-white">
                    {isBn ? 'স্মার্ট কোচ ও ডাইনিং সেবা' : 'Smart Coach & Dining Care'}
                  </span>
                </div>

                {/* 4 Smart Clickable Hospitality Tiles */}
                <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCabinCode('AC_B');
                      scrollToSection('cabin-classes');
                    }}
                    className="bg-white hover:border-[#C8462E]/50 rounded-xl p-3 border border-[#0B3B24]/10 text-left transition-colors cursor-pointer"
                  >
                    <span className="text-[10px] uppercase tracking-wider text-[#C8462E] font-bold block">
                      {isBn ? 'ব্যক্তিগত স্লিপার' : 'Private Sleeper'}
                    </span>
                    <span className="font-serif text-sm font-bold text-[#062A18] mt-0.5 block">
                      {isBn ? 'এসি বার্থ কেবিন' : 'AC Berth Cabin'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCabinCode('SNIGDHA');
                      scrollToSection('cabin-classes');
                    }}
                    className="bg-white hover:border-[#C8462E]/50 rounded-xl p-3 border border-[#0B3B24]/10 text-left transition-colors cursor-pointer"
                  >
                    <span className="text-[10px] uppercase tracking-wider text-[#C8462E] font-bold block">
                      {isBn ? 'প্যানোরামিক ভিউ' : 'Panoramic View'}
                    </span>
                    <span className="font-serif text-sm font-bold text-[#062A18] mt-0.5 block">
                      {isBn ? 'স্নিগ্ধা এসি চেয়ার' : 'Snigdha AC Chair'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('rail-cafe-parcel')}
                    className="bg-white hover:border-[#C8462E]/50 rounded-xl p-3 border border-[#0B3B24]/10 text-left transition-colors cursor-pointer"
                  >
                    <span className="text-[10px] uppercase tracking-wider text-[#C8462E] font-bold block">
                      {isBn ? 'টাটকা খাবার' : 'Hot Meals'}
                    </span>
                    <span className="font-serif text-sm font-bold text-[#062A18] mt-0.5 block">
                      {isBn ? 'রেল ক্যাফে মেনু' : 'Rail Café Menu'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('rail-cafe-parcel')}
                    className="bg-white hover:border-[#C8462E]/50 rounded-xl p-3 border border-[#0B3B24]/10 text-left transition-colors cursor-pointer"
                  >
                    <span className="text-[10px] uppercase tracking-wider text-[#C8462E] font-bold block">
                      {isBn ? 'দ্রুত কার্গো' : 'Express Cargo'}
                    </span>
                    <span className="font-serif text-sm font-bold text-[#062A18] mt-0.5 block">
                      {isBn ? 'পার্সেল ক্যালকুলেটর' : 'Parcel Calculator'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Cabin Class Explorer */}
      <section id="cabin-classes" className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4A5D52]">
              {isBn ? 'কোচের শ্রেণিসমূহ' : 'COACH CLASSES'}
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0B3B24] mt-1">
              {isBn ? 'ভ্রমণ শ্রেণি তুলনা করুন' : 'Compare Travel Classes'}
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5 bg-[#EFECE0] p-1.5 rounded-xl">
            {CABIN_SHOWCASE.map((cabin) => (
              <button
                key={cabin.code}
                type="button"
                onClick={() => setActiveCabinCode(cabin.code)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeCabinCode === cabin.code
                    ? 'bg-[#0B3B24] text-white'
                    : 'text-[#2F4538] hover:text-[#0B3B24]'
                }`}
              >
                {isBn ? cabin.titleBn : cabin.title}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#0B3B24]/12 shadow-sm p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B67B42]">
              <Armchair className="w-4 h-4" />
              <span>
                {isBn ? `শ্রেণি কোড: ${activeCabin.code}` : `Class Code: ${activeCabin.code}`}
              </span>
            </div>
            <h3 className="font-serif text-3xl font-bold text-[#0B3B24]">
              {isBn ? activeCabin.titleBn : activeCabin.title}
            </h3>
            <p className="text-sm sm:text-base text-[#2F4538]">
              {isBn ? activeCabin.subtitleBn : activeCabin.subtitle}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#0B3B24]/10 text-xs">
              <div>
                <span className="text-[#6A7D72] block">
                  {isBn ? 'আসন বিন্যাস' : 'Seating Layout'}
                </span>
                <span className="font-semibold text-[#0B3B24] mt-1 block">
                  {isBn ? activeCabin.seatingBn : activeCabin.seating}
                </span>
              </div>
              <div>
                <span className="text-[#6A7D72] block">
                  {isBn ? 'শীতাতপ ও বাতাস' : 'Climate & Air'}
                </span>
                <span className="font-semibold text-[#0B3B24] mt-1 block">
                  {isBn ? activeCabin.climateBn : activeCabin.climate}
                </span>
              </div>
              <div>
                <span className="text-[#6A7D72] block">
                  {isBn ? 'লাগেজ সীমা' : 'Baggage Policy'}
                </span>
                <span className="font-semibold text-[#0B3B24] mt-1 block">
                  {isBn ? activeCabin.luggageBn : activeCabin.luggage}
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#0B3B24]">
              {(isBn ? activeCabin.amenitiesBn : activeCabin.amenities).map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#B67B42]" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#FAF8F1] rounded-xl p-6 border border-[#0B3B24]/10 space-y-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#4A5D52]">
              {isBn ? 'আন্তঃনগর ভাড়ার সাধারণ পরিসীমা' : 'Typical Intercity Fare Range'}
            </span>
            <p className="font-serif text-3xl font-bold text-[#0B3B24] tabular-nums">
              {activeCabin.sampleFare}
            </p>
            <p className="text-xs text-[#4A5D52] leading-relaxed">
              {isBn
                ? 'নির্ধারিত আসন সংরক্ষণ এবং ডিজিটাল পিএনআর যাচাইকরণ অন্তর্ভুক্ত। প্রবীণ নাগরিক ও শিক্ষার্থীদের জন্য স্টেশন কাউন্টারে বিশেষ ছাড় প্রযোজ্য।'
                : 'Includes complimentary seat reservation and digital PNR verification. Senior citizen and student concessions available at station counters.'}
            </p>
            <button
              type="button"
              onClick={onBookNow}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0B3B24] hover:bg-[#082B1A] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>
                {isBn ? `${activeCabin.titleBn} বুক করুন` : `Book ${activeCabin.title}`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Dining & Parcel Estimator Split */}
      <section
        id="rail-cafe-parcel"
        className="bg-[#EFECE0]/70 border-y border-[#0B3B24]/10 py-14 sm:py-16"
      >
        <div className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Onboard Dining */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-6 sm:p-8 border border-[#0B3B24]/10">
            <div className="flex items-center gap-2.5 text-[#B67B42] text-xs font-semibold uppercase tracking-wider mb-2">
              <Coffee className="w-4 h-4" />
              <span>
                {isBn ? 'অনবোর্ড প্যান্ট্রি ও ডাইনিং কার' : 'ONBOARD PANTRY & DINING CAR'}
              </span>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B3B24]">
              {isBn ? 'রেল ক্যাফে মেনু' : 'Rail Café Menu'}
            </h3>
            <p className="text-xs sm:text-sm text-[#4A5D52] mt-1 mb-6">
              {isBn
                ? 'সোনার বাংলা, সুবর্ণ ও কক্সবাজার এক্সপ্রেসে সরাসরি আপনার আসনে গরম ও স্বাস্থ্যসম্মত খাবার পরিবেশন করা হয়।'
                : "Freshly prepared meals served directly to your seat across Sonar Bangla, Suborno, and Cox's Bazar Express routes."}
            </p>

            <div className="divide-y divide-[#0B3B24]/10">
              {DINING_MENU.map((item) => (
                <div key={item.name} className="py-3.5 flex items-start justify-between gap-4">
                  <div>
                    <h4 className="text-sm font-bold text-[#0B3B24]">
                      {isBn ? item.nameBn : item.name}
                    </h4>
                    <p className="text-xs text-[#4A5D52] mt-0.5">
                      {isBn ? item.descBn : item.desc}
                    </p>
                  </div>
                  <span className="font-serif text-base font-bold text-[#0B3B24] tabular-nums shrink-0">
                    {item.price}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Parcel & Luggage Estimator */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-6 sm:p-8 border border-[#0B3B24]/10 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 text-[#B67B42] text-xs font-semibold uppercase tracking-wider mb-2">
                <Package className="w-4 h-4" />
                <span>{isBn ? 'লাগেজ ও পার্সেল লজিস্টিকস' : 'LUGGAGE & PARCEL LOGISTICS'}</span>
              </div>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B3B24]">
                {isBn ? 'পার্সেল ভাড়া ক্যালকুলেটর' : 'Parcel Tariff Estimator'}
              </h3>
              <p className="text-xs sm:text-sm text-[#4A5D52] mt-1 mb-6">
                {isBn
                  ? 'বাণিজ্যিক মালামাল, বাইসাইকেল বা অতিরিক্ত লাগেজের জন্য এক্সপ্রেস ব্রেক-ভ্যান পার্সেল ভাড়া হিসাব করুন।'
                  : 'Estimate express brake-van parcel charges for commercial goods, tea crates, bicycles, or extra luggage.'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0B3B24] mb-1">
                    {isBn ? 'প্রেরণ স্টেশন' : 'Origin Station'}
                  </label>
                  <select
                    value={parcelFrom}
                    onChange={(e) => setParcelFrom(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#0B3B24]/20 text-sm text-[#0B3B24] bg-[#F7F5EE]/50 focus:outline-none"
                  >
                    {STATIONS.map((s) => (
                      <option key={s} value={s}>
                        {localizeStation(s, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B3B24] mb-1">
                    {isBn ? 'গন্তব্য স্টেশন' : 'Destination Station'}
                  </label>
                  <select
                    value={parcelTo}
                    onChange={(e) => setParcelTo(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#0B3B24]/20 text-sm text-[#0B3B24] bg-[#F7F5EE]/50 focus:outline-none"
                  >
                    {STATIONS.map((s) => (
                      <option key={s} value={s}>
                        {localizeStation(s, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0B3B24] mb-1.5">
                  <span>{isBn ? 'ওজন (কেজি)' : 'Weight (kg)'}</span>
                  <span className="tabular-nums">
                    {parcelWeight} {isBn ? 'কেজি' : 'kg'}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={parcelWeight}
                  onChange={(e) => setParcelWeight(Number(e.target.value))}
                  className="w-full accent-[#0B3B24] cursor-pointer"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {(['standard', 'fragile', 'perishable'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setParcelType(type)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer border transition-colors ${
                      parcelType === type
                        ? 'bg-[#0B3B24] text-white border-[#0B3B24]'
                        : 'bg-[#F7F5EE] text-[#2F4538] border-[#0B3B24]/15'
                    }`}
                  >
                    {parcelTypeLabel(type)}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#0B3B24]/10 flex items-center justify-between">
              <div>
                <span className="text-xs text-[#6A7D72] block">
                  {isBn ? 'আনুমানিক এক্সপ্রেস ব্রেক-ভ্যান ভাড়া' : 'Estimated Express Brake-Van Tariff'}
                </span>
                <span className="font-serif text-3xl font-bold text-[#0B3B24] tabular-nums">
                  ৳{estimatedParcelFee.toLocaleString()}
                </span>
              </div>
              <div className="text-right text-xs text-[#4A5D52] space-y-0.5">
                <span className="inline-flex items-center gap-1 font-semibold text-[#0B3B24]">
                  <Luggage className="w-3.5 h-3.5 text-[#B67B42]" />
                  {isBn ? 'পরদিন ডেলিভারি' : 'Next-Day Delivery'}
                </span>
                <span className="block">
                  {isBn ? 'পার্সেল কাউন্টারে বুকিং দিন' : 'Drop-off at Parcel Counter'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Station Amenities + FAQs */}
      <section className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4A5D52]">
              {isBn ? 'যাত্রী সনদ' : 'PASSENGER CHARTER'}
            </span>
            <h2 className="font-serif text-3xl font-bold text-[#0B3B24]">
              {isBn ? 'স্টেশন লাউঞ্জ ও নিরাপত্তা' : 'Station Lounges & Safety'}
            </h2>
            <p className="text-sm text-[#4A5D52] leading-relaxed">
              {isBn
                ? 'ঢাকা কমলাপুর, চট্টগ্রাম, রাজশাহী, সিলেট ও কক্সবাজার আইকনিক স্টেশনে রয়েছে আধুনিক বিশ্রামাগার, হুইলচেয়ার র‍্যাম্প ও ২৪ ঘণ্টা রেলওয়ে পুলিশ (জিআরপি) সহায়তা।'
                : "Major hubs including Dhaka Kamalapur, Chattogram, Rajshahi, Sylhet, and Cox's Bazar Oyster Terminal offer dedicated waiting lounges, wheelchair ramps, and Railway Police (GRP) assistance round the clock."}
            </p>
            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-3 p-4 rounded-xl bg-white border border-[#0B3B24]/10">
                <ShieldCheck className="w-5 h-5 text-[#0B3B24] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-[#0B3B24]">
                    {isBn ? '২৪/৭ রেলওয়ে নিরাপত্তা' : '24/7 Railway Security'}
                  </h4>
                  <p className="text-xs text-[#4A5D52] mt-0.5">
                    {isBn
                      ? 'প্রতিটি আন্তঃনগর ট্রেনে সার্বক্ষণিক জিআরপি ও আরএনবি নিরাপত্তা দল নিয়োজিত।'
                      : 'Dedicated GRP & RNB personnel stationed on every intercity departure.'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-4 rounded-xl bg-white border border-[#0B3B24]/10">
                <Wifi className="w-5 h-5 text-[#0B3B24] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-[#0B3B24]">
                    {isBn ? 'আধুনিক টার্মিনাল লাউঞ্জ' : 'Modern Terminal Lounges'}
                  </h4>
                  <p className="text-xs text-[#4A5D52] mt-0.5">
                    {isBn
                      ? 'ডিজিটাল সময়সূচি বোর্ড, অগ্রাধিকার বোর্ডিং লেন এবং পরিচ্ছন্ন নামাজ ঘর।'
                      : 'Digital departure boards, priority boarding lanes, and clean prayer facilities.'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h3 className="font-serif text-2xl font-bold text-[#0B3B24] mb-4">
              {isBn ? 'সচরাচর জিজ্ঞাসিত প্রশ্নাবলি' : 'Frequently Asked Questions'}
            </h3>
            {FAQS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={faq.question}
                  className="bg-white rounded-xl border border-[#0B3B24]/10 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left gap-4 cursor-pointer"
                  >
                    <span className="text-sm font-bold text-[#0B3B24]">
                      {isBn ? faq.questionBn : faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#0B3B24] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[#4A5D52] leading-relaxed border-t border-[#0B3B24]/8 pt-3">
                      {isBn ? faq.answerBn : faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
