import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import { Language, SeatClassCode, TrainClassFare, TrainItem, TrainStop } from '../../types';

const ALL_CLASS_OPTIONS: Array<{
  code: Exclude<SeatClassCode, 'All Classes'>;
  label: string;
  defaultFare: number;
  defaultSeats: number;
}> = [
  { code: 'AC_B', label: 'AC Berth', defaultFare: 1290, defaultSeats: 16 },
  { code: 'AC_S', label: 'AC Seat', defaultFare: 920, defaultSeats: 24 },
  { code: 'SNIGDHA', label: 'Snigdha (AC Chair)', defaultFare: 855, defaultSeats: 40 },
  { code: 'F_BERTH', label: 'First Berth', defaultFare: 760, defaultSeats: 24 },
  { code: 'S_CHAIR', label: 'Shovon Chair', defaultFare: 450, defaultSeats: 80 },
  { code: 'SHOVON', label: 'Shovon', defaultFare: 320, defaultSeats: 96 },
];

export interface TrainEditorPayload {
  number: string;
  name: string;
  nameBn: string;
  category: TrainItem['category'];
  from: string;
  to: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  distanceKm: number;
  offDay: string;
  locomotive: string;
  coaches: number;
  platform: string;
  isActive: boolean;
  classes: TrainClassFare[];
  stops: TrainStop[];
}

interface TrainEditorModalProps {
  open: boolean;
  language: Language;
  stations: string[];
  initialTrain: TrainItem | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: TrainEditorPayload, editTrainId?: string) => void;
}

export function TrainEditorModal({
  open,
  language,
  stations,
  initialTrain,
  saving,
  onClose,
  onSubmit,
}: TrainEditorModalProps) {
  const isBn = language === 'bn';
  const isEdit = Boolean(initialTrain);

  const [number, setNumber] = useState('');
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [category, setCategory] = useState<TrainItem['category']>('Intercity Express');
  const [from, setFrom] = useState('Dhaka (Kamalapur)');
  const [to, setTo] = useState('Chattogram');
  const [departureTime, setDepartureTime] = useState('07:00 AM');
  const [arrivalTime, setArrivalTime] = useState('12:30 PM');
  const [duration, setDuration] = useState('5h 30m');
  const [distanceKm, setDistanceKm] = useState(320);
  const [offDay, setOffDay] = useState('No Off Day');
  const [locomotive, setLocomotive] = useState('EMD 3000 Class Diesel-Electric');
  const [coaches, setCoaches] = useState(14);
  const [platform, setPlatform] = useState('Platform 1');
  const [isActive, setIsActive] = useState(true);
  const [classes, setClasses] = useState<TrainClassFare[]>([]);
  const [stops, setStops] = useState<TrainStop[]>([]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError('');
    if (initialTrain) {
      setNumber(initialTrain.number);
      setName(initialTrain.name);
      setNameBn(initialTrain.nameBn || initialTrain.name);
      setCategory(initialTrain.category);
      setFrom(initialTrain.from);
      setTo(initialTrain.to);
      setDepartureTime(initialTrain.departureTime);
      setArrivalTime(initialTrain.arrivalTime);
      setDuration(initialTrain.duration);
      setDistanceKm(initialTrain.distanceKm || 240);
      setOffDay(initialTrain.offDay || 'No Off Day');
      setLocomotive(initialTrain.locomotive || 'EMD 3000 Class Diesel-Electric');
      setCoaches(initialTrain.coaches || 14);
      setPlatform(initialTrain.platform || 'Platform 1');
      setIsActive(initialTrain.isActive !== false);
      setClasses(initialTrain.classes.map((c) => ({ ...c })));
      setStops(initialTrain.stops.map((s) => ({ ...s })));
    } else {
      setNumber('');
      setName('');
      setNameBn('');
      setCategory('Intercity Express');
      setFrom(stations[0] || 'Dhaka (Kamalapur)');
      setTo(stations[1] || 'Chattogram');
      setDepartureTime('07:00 AM');
      setArrivalTime('12:30 PM');
      setDuration('5h 30m');
      setDistanceKm(320);
      setOffDay('No Off Day');
      setLocomotive('EMD 3000 Class Diesel-Electric');
      setCoaches(14);
      setPlatform('Platform 1');
      setIsActive(true);
      setClasses([
        { code: 'AC_B', name: 'AC Berth', fare: 1290, availableSeats: 16 },
        { code: 'SNIGDHA', name: 'Snigdha (AC Chair)', fare: 855, availableSeats: 40 },
        { code: 'S_CHAIR', name: 'Shovon Chair', fare: 450, availableSeats: 80 },
      ]);
      setStops([
        {
          station: stations[0] || 'Dhaka (Kamalapur)',
          arrival: 'Origin',
          departure: '07:00 AM',
          halt: '—',
          kmFromOrigin: 0,
        },
        {
          station: stations[1] || 'Chattogram',
          arrival: '12:30 PM',
          departure: 'Destination',
          halt: '—',
          kmFromOrigin: 320,
        },
      ]);
    }
  }, [open, initialTrain, stations]);

  if (!open) return null;

  const handleAddStop = () => {
    setStops((prev) => [
      ...prev,
      {
        station: stations[0] || 'Dhaka Airport',
        arrival: '08:00 AM',
        departure: '08:03 AM',
        halt: '3m',
        kmFromOrigin: 50,
      },
    ]);
  };

  const handleRemoveStop = (idx: number) => {
    setStops((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleToggleClass = (opt: (typeof ALL_CLASS_OPTIONS)[number]) => {
    setClasses((prev) => {
      const exists = prev.some((c) => c.code === opt.code);
      if (exists) {
        return prev.filter((c) => c.code !== opt.code);
      }
      return [
        ...prev,
        { code: opt.code, name: opt.label, fare: opt.defaultFare, availableSeats: opt.defaultSeats },
      ];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (number.trim().length < 2 || name.trim().length < 3) {
      setFormError(
        isBn
          ? 'ট্রেন নম্বর (কমপক্ষে ২ অক্ষর) ও ট্রেনের নাম দিন।'
          : 'Enter a valid train number (min 2 chars) and train name (min 3 chars).'
      );
      return;
    }
    if (from.trim() === to.trim()) {
      setFormError(
        isBn
          ? 'প্রস্থান এবং গন্তব্য স্টেশন ভিন্ন হতে হবে।'
          : 'Origin and destination stations must be different.'
      );
      return;
    }
    if (classes.length === 0) {
      setFormError(
        isBn
          ? 'কমপক্ষে একটি আসন শ্রেণি ও ভাড়া নির্ধারণ করুন।'
          : 'Select and configure at least one seat class and fare.'
      );
      return;
    }
    if (stops.length < 2) {
      setFormError(
        isBn
          ? 'কমপক্ষে প্রস্থান এবং গন্তব্য স্টেশন স্টপেজ যোগ করুন।'
          : 'Configure at least two stoppages (origin and destination).'
      );
      return;
    }

    onSubmit(
      {
        number: number.trim(),
        name: name.trim(),
        nameBn: nameBn.trim() || name.trim(),
        category,
        from: from.trim(),
        to: to.trim(),
        departureTime: departureTime.trim(),
        arrivalTime: arrivalTime.trim(),
        duration: duration.trim(),
        distanceKm: Number(distanceKm) || 240,
        offDay: offDay.trim() || 'No Off Day',
        locomotive: locomotive.trim() || 'EMD 3000 Class',
        coaches: Number(coaches) || 12,
        platform: platform.trim() || 'Platform 1',
        isActive,
        classes: classes.map((c) => ({
          ...c,
          fare: Math.max(50, Number(c.fare) || 100),
          availableSeats: Math.max(0, Number(c.availableSeats) || 0),
        })),
        stops: stops.map((s) => ({
          ...s,
          kmFromOrigin: Math.max(0, Number(s.kmFromOrigin) || 0),
        })),
      },
      initialTrain?.id
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#07120D]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-[#0B3B24]/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 bg-[#062A18] text-white flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-serif text-lg sm:text-xl font-bold">
              {isEdit
                ? isBn
                  ? `ট্রেন সম্পাদনা · #${initialTrain?.number}`
                  : `Edit Train Schedule · #${initialTrain?.number}`
                : isBn
                ? 'নতুন ট্রেন ও রুট যুক্ত করুন'
                : 'Create New Train & Route'}
            </h2>
            <p className="text-[11px] text-[#E4C28E]">
              {isBn
                ? 'সময়সূচি, স্টপেজ তালিকা, আসন শ্রেণি ও ভাড়া নির্ধারণ করুন'
                : 'Configure timetable, stoppages, seat capacities, and fare structure'}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close train editor"
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 text-xs">
          {/* Core Identity & Route */}
          <div className="space-y-3">
            <h3 className="font-serif text-sm font-bold text-[#062A18] border-b border-[#0B3B24]/10 pb-1.5">
              {isBn ? '১. ট্রেন ও রুট পরিচিতি' : '1. Train Identity & Schedule'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'ট্রেন নম্বর *' : 'Train Number *'}
                </span>
                <input
                  type="text"
                  required
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="788"
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'নাম (ইংরেজি) *' : 'Train Name (EN) *'}
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sonar Bangla Express"
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'নাম (বাংলা)' : 'Train Name (BN)'}
                </span>
                <input
                  type="text"
                  value={nameBn}
                  onChange={(e) => setNameBn(e.target.value)}
                  placeholder="সোনার বাংলা এক্সপ্রেস"
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'ক্যাটাগরি' : 'Category'}
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TrainItem['category'])}
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 bg-white"
                >
                  <option value="Intercity Express">Intercity Express</option>
                  <option value="Non-Stop Express">Non-Stop Express</option>
                  <option value="Scenic Coastal">Scenic Coastal</option>
                  <option value="Night Mail">Night Mail</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'প্রস্থান স্টেশন *' : 'Origin Station *'}
                </span>
                <input
                  type="text"
                  required
                  list="br-station-datalist"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'গন্তব্য স্টেশন *' : 'Destination Station *'}
                </span>
                <input
                  type="text"
                  required
                  list="br-station-datalist"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'ছাড়ার সময় *' : 'Departure Time *'}
                </span>
                <input
                  type="text"
                  required
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  placeholder="07:00 AM"
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'পৌঁছানোর সময় *' : 'Arrival Time *'}
                </span>
                <input
                  type="text"
                  required
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  placeholder="12:30 PM"
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'ভ্রমণ সময়' : 'Duration'}
                </span>
                <input
                  type="text"
                  required
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="5h 30m"
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'দূরত্ব (কিমি)' : 'Distance (km)'}
                </span>
                <input
                  type="number"
                  min={1}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 tabular-nums"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'প্ল্যাটফর্ম' : 'Default Platform'}
                </span>
                <input
                  type="text"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  placeholder="Platform 1"
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'সাপ্তাহিক বন্ধ' : 'Weekly Off Day'}
                </span>
                <input
                  type="text"
                  value={offDay}
                  onChange={(e) => setOffDay(e.target.value)}
                  placeholder="Wednesday"
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="block sm:col-span-2">
                <span className="font-semibold text-[#4A5D52] block mb-1">
                  {isBn ? 'লোকোমোটিভ ও বগি' : 'Locomotive Model'}
                </span>
                <input
                  type="text"
                  value={locomotive}
                  onChange={(e) => setLocomotive(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20"
                />
              </label>
              <div className="flex items-center gap-3">
                <label className="block flex-1">
                  <span className="font-semibold text-[#4A5D52] block mb-1">
                    {isBn ? 'কোচ সংখ্যা' : 'Coaches'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={coaches}
                    onChange={(e) => setCoaches(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 tabular-nums"
                  />
                </label>
                <label className="inline-flex items-center gap-2 pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#062A18]"
                  />
                  <span className="font-bold text-[#062A18]">
                    {isBn ? 'সক্রিয় ট্রেন' : 'Active in Public'}
                  </span>
                </label>
              </div>
            </div>

            <datalist id="br-station-datalist">
              {stations.map((st) => (
                <option key={st} value={st} />
              ))}
            </datalist>
          </div>

          {/* Seat Classes & Fares */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B3B24]/10 pb-1.5">
              <h3 className="font-serif text-sm font-bold text-[#062A18]">
                {isBn ? '২. আসন শ্রেণি, আসন সংখ্যা ও ভাড়া' : '2. Seat Classes, Capacities & Fares'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {ALL_CLASS_OPTIONS.map((opt) => {
                  const selected = classes.some((c) => c.code === opt.code);
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => handleToggleClass(opt)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#062A18] text-white border-[#062A18]'
                          : 'bg-[#F6F4EE] text-[#4A5D52] border-[#0B3B24]/15 hover:border-[#062A18]/40'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {opt.code}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {classes.map((cls, idx) => (
                <div
                  key={cls.code}
                  className="p-3 rounded-xl bg-[#F8F7F2] border border-[#0B3B24]/12 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#062A18]">{cls.code}</span>
                    <span className="text-[11px] text-[#4A5D52] truncate max-w-[140px]">
                      {cls.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] font-semibold text-[#4A5D52] block">
                        {isBn ? 'ভাড়া (৳)' : 'Fare (BDT)'}
                      </span>
                      <input
                        type="number"
                        min={50}
                        value={cls.fare}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setClasses((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, fare: val } : item))
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-semibold text-[#4A5D52] block">
                        {isBn ? 'আসন সংখ্যা' : 'Seats'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={cls.availableSeats}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setClasses((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, availableSeats: val } : item
                            )
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white tabular-nums"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Stoppages Editor */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#0B3B24]/10 pb-1.5">
              <h3 className="font-serif text-sm font-bold text-[#062A18]">
                {isBn ? `৩. স্টপেজ তালিকা (${stops.length})` : `3. Route Stoppages (${stops.length})`}
              </h3>
              <button
                type="button"
                onClick={handleAddStop}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF3ED] hover:bg-[#DCECE1] text-[#062A18] text-[11px] font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isBn ? 'স্টপেজ যুক্ত করুন' : 'Add Stop'}</span>
              </button>
            </div>

            <div className="space-y-2">
              {stops.map((stop, idx) => (
                <div
                  key={`${idx}-${stop.station}`}
                  className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#F8F7F2] border border-[#0B3B24]/10"
                >
                  <input
                    type="text"
                    required
                    list="br-station-datalist"
                    placeholder="Station"
                    value={stop.station}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStops((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, station: val } : s))
                      );
                    }}
                    className="col-span-2 sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Arrival"
                    value={stop.arrival}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStops((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, arrival: val } : s))
                      );
                    }}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Departure"
                    value={stop.departure}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStops((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, departure: val } : s))
                      );
                    }}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Halt"
                    value={stop.halt}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStops((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, halt: val } : s))
                      );
                    }}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white"
                  />
                  <div className="sm:col-span-2 flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      placeholder="km"
                      value={stop.kmFromOrigin ?? 0}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setStops((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, kmFromOrigin: val } : s))
                        );
                      }}
                      className="w-full px-2 py-1.5 rounded-lg border border-[#0B3B24]/20 bg-white tabular-nums"
                    />
                    {stops.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveStop(idx)}
                        aria-label="Remove stoppage"
                        className="p-1.5 rounded-lg text-[#9B2C2C] hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {formError && (
            <p className="text-xs font-semibold text-[#9B2C2C] bg-[#FEE2E2] px-4 py-2.5 rounded-xl">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#0B3B24]/12">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#0B3B24]/20 text-xs font-semibold text-[#062A18] hover:bg-[#F6F4EE] cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#062A18] hover:bg-[#0B5A34] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {isEdit
                  ? isBn
                    ? 'পরিবর্তন সংরক্ষণ করুন'
                    : 'Save Train Changes'
                  : isBn
                  ? 'নতুন ট্রেন তৈরি করুন'
                  : 'Create Train Schedule'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
