import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  ChevronDown,
  MapPin,
  Search,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { COPY, localizeStation, SEAT_CLASSES, STATIONS } from '../data/railwayData';
import { Language, SearchQuery, SeatClassCode } from '../types';
import { apiFetch, getDateWindow } from '../utils/bookingUtils';

interface BookingBarProps {
  language: Language;
  query: SearchQuery;
  onChange: (next: SearchQuery) => void;
  onSearch: () => void;
}

const POPULAR_HUBS = [
  'Dhaka (Kamalapur)',
  'Chattogram',
  "Cox's Bazar",
  'Sylhet',
  'Cumilla',
  'Rajshahi',
  'Khulna',
  'Rangpur',
];

interface SearchableStationFieldProps {
  language: Language;
  label: string;
  placeholder: string;
  value: string;
  stations: string[];
  onSelect: (station: string) => void;
  excludeStation?: string;
}

function SearchableStationField({
  language,
  label,
  placeholder,
  value,
  stations,
  onSelect,
  excludeStation,
}: SearchableStationFieldProps) {
  const isBn = language === 'bn';
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filteredStations = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return stations.filter((st) => {
      if (excludeStation && st.toLowerCase() === excludeStation.toLowerCase()) {
        return false;
      }
      const bnName = localizeStation(st, 'bn').toLowerCase();
      return !q || st.toLowerCase().includes(q) || bnName.includes(q);
    });
  }, [searchText, excludeStation, stations]);

  const handleOpen = () => {
    setOpen(true);
    setSearchText('');
    window.setTimeout(() => inputRef.current?.focus(), 20);
  };

  return (
    <div ref={wrapperRef} className="relative py-2 sm:py-1 sm:px-4">
      <div
        onClick={handleOpen}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen();
          }
        }}
        className="flex items-start gap-2.5 cursor-pointer group"
      >
        <MapPin
          className="w-[18px] h-[18px] text-[#4A5D52] group-hover:text-[#C8462E] mt-0.5 shrink-0 transition-colors"
          strokeWidth={1.7}
        />
        <div className="w-full min-w-0">
          <span className="block text-[11px] font-medium text-[#6A7D72]">{label}</span>
          <div className="flex items-center justify-between gap-1.5 mt-0.5">
            <span
              className={`text-xs sm:text-[13px] truncate ${
                value ? 'font-bold text-[#062A18]' : 'font-medium text-[#4A5D52]'
              }`}
            >
              {value ? localizeStation(value, language) : placeholder}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#6A7D72] shrink-0" />
          </div>
        </div>
      </div>

      {open && (
        <div className="absolute left-0 sm:left-2 top-full mt-3 w-[calc(100vw-3rem)] max-w-80 sm:w-80 bg-white rounded-2xl shadow-[0_22px_54px_rgba(6,42,24,0.22)] border border-[#0B3B24]/15 z-50 overflow-hidden">
          <div className="p-3 bg-[#FAF9F4] border-b border-[#0B3B24]/10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6A7D72] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={
                  isBn
                    ? `${stations.length}টি স্টেশন খুঁজুন...`
                    : `Search ${stations.length} stations...`
                }
                aria-label={`Search ${label} station`}
                className="w-full pl-8.5 pr-8 py-2 rounded-lg bg-white border border-[#0B3B24]/20 text-xs font-medium text-[#062A18] placeholder:text-[#6A7D72] focus:outline-none focus:border-[#062A18]"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="Clear station search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6A7D72] hover:text-[#062A18] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {!searchText.trim() && (
            <div className="px-3 py-2.5 border-b border-[#0B3B24]/8 bg-white">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6A7D72] mb-1.5">
                {isBn ? 'জনপ্রিয় স্টেশন' : 'Popular Hubs'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_HUBS.filter((h) => h !== excludeStation).map((hub) => (
                  <button
                    key={hub}
                    type="button"
                    onClick={() => {
                      onSelect(hub);
                      setOpen(false);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                      value === hub
                        ? 'bg-[#062A18] text-white'
                        : 'bg-[#F4F1E6] text-[#062A18] hover:bg-[#062A18]/12'
                    }`}
                  >
                    {localizeStation(hub, language).replace(' (Kamalapur)', '')}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto py-1">
            {value && (
              <button
                type="button"
                onClick={() => {
                  onSelect('');
                  setOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#C8462E] hover:bg-[#FAF9F4] border-b border-[#0B3B24]/6 cursor-pointer"
              >
                {isBn ? 'সকল স্টেশন (মুছে ফেলুন)' : 'All Stations (Clear selection)'}
              </button>
            )}
            {filteredStations.length === 0 ? (
              <p className="px-4 py-5 text-xs text-center text-[#6A7D72]">
                {isBn
                  ? `“${searchText}” নামের কোনো স্টেশন পাওয়া যায়নি`
                  : `No stations match "${searchText}"`}
              </p>
            ) : (
              filteredStations.map((station) => {
                const isSelected = value === station;
                return (
                  <button
                    key={station}
                    type="button"
                    onClick={() => {
                      onSelect(station);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#062A18] text-white font-bold'
                        : 'text-[#062A18] hover:bg-[#F4F1E6] font-medium'
                    }`}
                  >
                    <span>{localizeStation(station, language)}</span>
                    {isSelected && (
                      <span className="text-[10px] text-[#E4C28E]">
                        {isBn ? 'নির্বাচিত' : 'Selected'}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function BookingBar({ language, query, onChange, onSearch }: BookingBarProps) {
  const t = COPY[language];
  const [stationList, setStationList] = useState<string[]>(STATIONS);
  const [advanceDays, setAdvanceDays] = useState<number>(7);

  useEffect(() => {
    apiFetch<{ stations?: string[]; settings?: { advanceBookingDays?: number } }>('/api/meta')
      .then((res) => {
        if (res.stations?.length) {
          const merged = Array.from(new Set([...STATIONS, ...res.stations]));
          setStationList(merged);
        }
        if (res.settings?.advanceBookingDays) {
          setAdvanceDays(res.settings.advanceBookingDays);
        }
      })
      .catch(() => {
        // Offline / fallback preserves STATIONS
      });
  }, []);

  const { minDate, maxDate } = useMemo(() => getDateWindow(advanceDays), [advanceDays]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch();
  };

  const handleSwap = () => {
    onChange({
      ...query,
      from: query.to,
      to: query.from,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full bg-white rounded-2xl shadow-[0_18px_46px_rgba(6,42,24,0.12)] border border-[#0B3B24]/10 px-4 py-4 sm:px-7 sm:py-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3.5 border-b border-[#0B3B24]/10">
        <div className="inline-flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-md bg-[#062A18] text-[#E4C28E] flex items-center justify-center shrink-0">
            <Ticket className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs sm:text-[13px] font-extrabold tracking-[0.1em] text-[#062A18] uppercase">
            {`${t.bookingBar.labelTop} ${t.bookingBar.labelMid} ${t.bookingBar.labelBot}`}
          </span>
        </div>
        <span className="text-[11px] font-medium text-[#4A5D52]">
          {language === 'bn'
            ? `${stationList.length}টি স্টেশন সংযুক্ত · আজ থেকে ${advanceDays} দিন পর্যন্ত অগ্রিম টিকিট`
            : `${stationList.length} Stations Connected · ${advanceDays}-Day Advance Booking`}
        </span>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-0 min-w-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 flex-1 min-w-0 divide-y sm:divide-y-0 sm:divide-x divide-[#0B3B24]/12 items-center">
          <div className="relative min-w-0">
            <SearchableStationField
              language={language}
              label={t.bookingBar.from}
              placeholder={t.bookingBar.fromPlaceholder}
              value={query.from}
              stations={stationList}
              excludeStation={query.to}
              onSelect={(station) => onChange({ ...query, from: station })}
            />
            <button
              type="button"
              onClick={handleSwap}
              title={language === 'bn' ? 'স্টেশন অদলবদল করুন' : 'Swap From and To stations'}
              aria-label="Swap departure and destination"
              className="flex lg:flex absolute right-1 sm:-right-3.5 bottom-1.5 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 z-10 w-7 h-7 rounded-full bg-[#FAF9F4] border border-[#0B3B24]/18 text-[#062A18] hover:bg-[#062A18] hover:text-white items-center justify-center shadow-xs transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <SearchableStationField
            language={language}
            label={t.bookingBar.to}
            placeholder={t.bookingBar.toPlaceholder}
            value={query.to}
            stations={stationList}
            excludeStation={query.from}
            onSelect={(station) => onChange({ ...query, to: station })}
          />

          <label className="flex items-start gap-2.5 py-2.5 sm:py-1 sm:px-4 cursor-pointer">
            <Calendar className="w-[18px] h-[18px] text-[#4A5D52] mt-0.5 shrink-0" strokeWidth={1.7} />
            <div className="w-full min-w-0">
              <span className="block text-[11px] font-medium text-[#6A7D72]">
                {t.bookingBar.date}
              </span>
              <input
                type="date"
                min={minDate}
                max={maxDate}
                value={query.date}
                onChange={(e) => onChange({ ...query, date: e.target.value })}
                aria-label="Journey Date"
                className="w-full bg-transparent text-xs sm:text-[13px] font-bold text-[#062A18] focus:outline-none cursor-pointer tabular-nums mt-0.5"
              />
            </div>
          </label>

          <label className="flex items-start gap-2.5 py-2.5 sm:py-1 sm:px-4 cursor-pointer">
            <Users className="w-[18px] h-[18px] text-[#4A5D52] mt-0.5 shrink-0" strokeWidth={1.7} />
            <div className="w-full min-w-0">
              <span className="block text-[11px] font-medium text-[#6A7D72]">
                {t.bookingBar.classLabel}
              </span>
              <select
                value={query.seatClass}
                onChange={(e) =>
                  onChange({ ...query, seatClass: e.target.value as SeatClassCode })
                }
                aria-label="Seat Class"
                className="w-full bg-transparent text-xs sm:text-[13px] font-bold text-[#062A18] focus:outline-none cursor-pointer truncate pr-2 mt-0.5"
              >
                {SEAT_CLASSES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {language === 'bn' ? c.labelBn : c.label}
                  </option>
                ))}
              </select>
            </div>
          </label>
        </div>

        <div className="lg:pl-4 shrink-0">
          <button
            type="submit"
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2.5 bg-[#062A18] hover:bg-[#0B3B24] text-white text-xs sm:text-[13px] font-bold px-6 py-3.5 rounded-xl transition-colors duration-150 whitespace-nowrap cursor-pointer shadow-sm"
          >
            <span>{t.bookingBar.searchBtn}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </form>
  );
}
