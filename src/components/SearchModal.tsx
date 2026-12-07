import { useMemo, useState } from 'react';
import { ArrowRight, MapPin, Search, Train, X } from 'lucide-react';
import { STATIONS, TRAINS } from '../data/railwayData';
import { PageId } from '../types';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTrain: (trainId: string) => void;
  onSelectStation: (station: string) => void;
  onNavigate: (page: PageId) => void;
}

export function SearchModal({
  isOpen,
  onClose,
  onSelectTrain,
  onSelectStation,
  onNavigate,
}: SearchModalProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedTrains = TRAINS.filter(
      (t) =>
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.from.toLowerCase().includes(q) ||
        t.to.toLowerCase().includes(q) ||
        t.number.includes(q)
    ).slice(0, 4);

    const matchedStations = STATIONS.filter(
      (s) => !q || s.toLowerCase().includes(q)
    ).slice(0, 6);

    return { matchedTrains, matchedStations };
  }, [query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-[#0B3B24]/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Railway Search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FAF9F4] rounded-2xl shadow-2xl border border-[#0B3B24]/15 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#0B3B24]/10 bg-white">
          <Search className="w-5 h-5 text-[#0B3B24]/60 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search train name, number (e.g. 788), or station..."
            className="w-full text-sm sm:text-base text-[#0B3B24] placeholder:text-[#6A7D72] bg-transparent focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4A5D52] hover:bg-[#0B3B24]/8 cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 max-h-[65vh] overflow-y-auto space-y-6">
          {/* Trains */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6A7D72]">
                Intercity & Express Trains
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('trains');
                }}
                className="text-xs font-semibold text-[#0B3B24] hover:underline cursor-pointer"
              >
                Browse all trains →
              </button>
            </div>
            {results.matchedTrains.length === 0 ? (
              <p className="text-sm text-[#6A7D72] py-2">No trains match "{query}".</p>
            ) : (
              <div className="space-y-2">
                {results.matchedTrains.map((train) => (
                  <button
                    key={train.id}
                    type="button"
                    onClick={() => {
                      onSelectTrain(train.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-white border border-[#0B3B24]/10 hover:border-[#0B3B24]/35 hover:shadow-sm transition-all text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#0B3B24]/8 text-[#0B3B24] flex items-center justify-center shrink-0">
                        <Train className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#0B3B24]">
                          {train.name}{' '}
                          <span className="text-xs font-normal text-[#6A7D72] tabular-nums">
                            ({train.number})
                          </span>
                        </p>
                        <p className="text-xs text-[#4A5D52]">
                          {train.from} → {train.to} · {train.departureTime} · {train.duration}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#0B3B24]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Stations */}
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6A7D72] mb-2.5">
              Quick Book to Station
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {results.matchedStations.map((station) => (
                <button
                  key={station}
                  type="button"
                  onClick={() => {
                    onSelectStation(station);
                    onClose();
                  }}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-[#0B3B24]/10 hover:border-[#0B3B24]/35 transition-all text-left cursor-pointer text-xs font-semibold text-[#0B3B24]"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#B67B42] shrink-0" />
                  <span>{station}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
