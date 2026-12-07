import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Gauge,
  Loader2,
  MapPin,
  Train,
} from 'lucide-react';
import { localizeCategory, localizeStation, SEAT_CLASSES } from '../data/railwayData';
import { Language, TrainItem } from '../types';
import { apiFetch } from '../utils/bookingUtils';

interface TrainDetailsPageProps {
  language: Language;
  onBookTrain: (trainId: string) => void;
}

export function TrainDetailsPage({ language, onBookTrain }: TrainDetailsPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isBn = language === 'bn';

  const [train, setTrain] = useState<TrainItem | null>(null);
  const [liveStatus, setLiveStatus] = useState<string>('On Time');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    apiFetch<{ train: TrainItem; status: string }>(`/api/trains/${encodeURIComponent(id || '')}`)
      .then((res) => {
        if (!active) return;
        setTrain(res.train);
        setLiveStatus(res.status || 'On Time');
      })
      .catch((err) => {
        if (!active) return;
        setTrain(null);
        setErrorMsg(err instanceof Error ? err.message : 'Train not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const classLabel = (code: string) => {
    const found = SEAT_CLASSES.find((c) => c.code === code);
    return found ? (isBn ? found.labelBn : found.label) : code;
  };

  if (loading) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center bg-[#F7F5EE] text-[#062A18] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#C8462E]" />
        <p className="text-sm font-semibold">
          {isBn ? 'ট্রেনের তথ্য লোড হচ্ছে...' : 'Loading express schedule...'}
        </p>
      </div>
    );
  }

  if (!train || errorMsg) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#F7F5EE] px-4 py-16">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#0B3B24]/15 p-8 text-center shadow-lg space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-[#C8462E] flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#062A18]">
            {isBn ? 'ট্রেনটি খুঁজে পাওয়া যায়নি (৪০৪)' : 'Train Not Found (404)'}
          </h1>
          <p className="text-sm text-[#4A5D52]">
            {errorMsg ||
              (isBn
                ? 'অনুরোধকৃত ট্রেনের আইডি সঠিক নয় বা বর্তমানে চালু নেই।'
                : 'The requested train identifier does not match any scheduled Bangladesh Railway express.')}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/trains"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#062A18] text-white text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isBn ? 'সকল ট্রেন দেখুন' : 'Browse All Trains'}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F7F5EE] min-h-screen pb-20">
      {/* Dark Emerald Hero Header */}
      <section className="relative bg-[#062A18] text-white py-12 sm:py-16 overflow-hidden">
        <img
          src={train.image}
          alt={train.name}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#062A18] via-[#062A18]/90 to-[#062A18]/65" />

        <div className="relative z-10 max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/trains')}
            className="inline-flex items-center gap-2 text-xs font-bold text-[#E4C28E] hover:text-white mb-5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isBn ? 'সকল ট্রেনে ফিরে যান' : 'Back to All Trains'}</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold uppercase tracking-wider mb-2">
                <span className="px-2.5 py-1 rounded bg-[#C8462E] text-white tabular-nums">
                  #{train.number}
                </span>
                <span className="text-[#E4C28E]">{localizeCategory(train.category, language)}</span>
                <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  {liveStatus}
                </span>
              </div>
              <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-tight">
                {isBn ? train.nameBn : train.name}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-white/85 tabular-nums">
                {localizeStation(train.from, language)} ({train.departureTime}) →{' '}
                {localizeStation(train.to, language)} ({train.arrivalTime}) · {train.distanceKm}{' '}
                {isBn ? 'কিমি' : 'km'} · {train.duration}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onBookTrain(train.id)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#C8462E] hover:bg-[#B23B25] text-white text-sm font-bold shadow-lg cursor-pointer shrink-0"
            >
              <span>{isBn ? 'আসন বুক করুন' : 'Book Ticket Now'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-20 space-y-8">
        {/* Rolling Stock Specs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-[#0B3B24]/12 shadow-xs">
            <span className="text-[11px] font-semibold text-[#6A7D72] uppercase">
              {isBn ? 'লোকোমোটিভ' : 'Locomotive'}
            </span>
            <p className="mt-1 text-sm font-bold text-[#062A18] flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-[#C8462E]" />
              {train.locomotive}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-[#0B3B24]/12 shadow-xs">
            <span className="text-[11px] font-semibold text-[#6A7D72] uppercase">
              {isBn ? 'মোট কোচ' : 'Rake Composition'}
            </span>
            <p className="mt-1 text-sm font-bold text-[#062A18] tabular-nums">
              {train.coaches} {isBn ? 'টি আধুনিক কোচ' : 'Modern Coaches'}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-[#0B3B24]/12 shadow-xs">
            <span className="text-[11px] font-semibold text-[#6A7D72] uppercase">
              {isBn ? 'চলাচলের সময়সূচি' : 'Service Schedule'}
            </span>
            <p className="mt-1 text-sm font-bold text-emerald-700">
              {isBn ? 'প্রতিদিন চালু (সাপ্তাহিক ছুটি নেই)' : 'Runs Daily (No Holiday)'}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-[#0B3B24]/12 shadow-xs">
            <span className="text-[11px] font-semibold text-[#6A7D72] uppercase">
              {isBn ? 'মোট দূরত্ব ও সময়' : 'Distance & Duration'}
            </span>
            <p className="mt-1 text-sm font-bold text-[#062A18] tabular-nums flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#C8462E]" />
              {train.distanceKm} km · {train.duration}
            </p>
          </div>
        </div>

        {/* Classes & Fares */}
        <div className="bg-white rounded-2xl p-6 border border-[#0B3B24]/12 shadow-xs">
          <h2 className="font-serif text-2xl font-bold text-[#062A18] mb-4">
            {isBn ? 'আসন শ্রেণি ও সরকারি ভাড়া' : 'Coach Classes & Official Fares'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {train.classes.map((cls) => (
              <div
                key={cls.code}
                className="rounded-xl p-4 bg-[#FAF9F4] border border-[#0B3B24]/12 flex items-center justify-between"
              >
                <div>
                  <span className="text-xs font-bold text-[#062A18] block">
                    {classLabel(cls.code)}
                  </span>
                  <span className="text-[11px] text-[#4A5D52] tabular-nums">
                    {cls.availableSeats} {isBn ? 'টি আসন খালি' : 'seats available'}
                  </span>
                </div>
                <span className="font-serif text-xl font-bold text-[#C8462E] tabular-nums">
                  ৳{cls.fare}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-[#0B3B24]/10 flex flex-wrap gap-2">
            {train.amenities.map((am) => (
              <span
                key={am}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EDF5EF] text-xs font-semibold text-[#062A18]"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                {am}
              </span>
            ))}
          </div>
        </div>

        {/* Complete Stop-by-Stop Timetable */}
        <div className="bg-white rounded-2xl p-6 border border-[#0B3B24]/12 shadow-xs">
          <h2 className="font-serif text-2xl font-bold text-[#062A18] mb-4 flex items-center gap-2">
            <Train className="w-5 h-5 text-[#C8462E]" />
            <span>{isBn ? 'সম্পূর্ণ যাত্রাবিরতি ও দূরত্ব তালিকা' : 'Complete Station Timetable & Distance'}</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#0B3B24]/15 text-[#4A5D52] uppercase text-[11px]">
                  <th className="py-3 pr-4">#</th>
                  <th className="py-3 pr-4">{isBn ? 'স্টেশন' : 'Station'}</th>
                  <th className="py-3 pr-4">{isBn ? 'দূরত্ব' : 'Distance'}</th>
                  <th className="py-3 pr-4">{isBn ? 'আগমন' : 'Arrival'}</th>
                  <th className="py-3 pr-4">{isBn ? 'প্রস্থান' : 'Departure'}</th>
                  <th className="py-3">{isBn ? 'বিরতি' : 'Halt'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B3B24]/10 tabular-nums">
                {train.stops.map((stop, idx) => (
                  <tr key={stop.station} className="hover:bg-[#FAF9F4]">
                    <td className="py-3 pr-4 font-bold text-[#6A7D72]">{idx + 1}</td>
                    <td className="py-3 pr-4 font-bold text-[#062A18] flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#C8462E] shrink-0" />
                      {localizeStation(stop.station, language)}
                    </td>
                    <td className="py-3 pr-4 text-[#4A5D52]">
                      {stop.kmFromOrigin ?? Math.round((idx / Math.max(1, train.stops.length - 1)) * train.distanceKm)} km
                    </td>
                    <td className="py-3 pr-4 text-[#062A18]">{stop.arrival}</td>
                    <td className="py-3 pr-4 text-[#062A18]">{stop.departure}</td>
                    <td className="py-3 font-semibold text-[#C8462E]">{stop.halt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
