import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Ticket,
  TrainFront,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { RailEmblem } from '../components/RailEmblem';
import { useToast } from '../components/ToastProvider';
import {
  computeSegmentFare,
  localizeStation,
  resolveTrainSegment,
} from '../data/railwayData';
import {
  ConfirmedBooking,
  JourneyStatus,
  Language,
  PassengerUser,
  PaymentMethod,
  RefundRequest,
  SeatClassCode,
  ServiceAlert,
  ShiftNote,
  ShiftNoteCategory,
  TrainItem,
} from '../types';
import { apiFetch } from '../utils/bookingUtils';

const formatBDT = (amount: number): string =>
  `৳${Math.round(Number(amount) || 0).toLocaleString('en-BD')}`;

interface StaffDashboardPageProps {
  language: Language;
  currentUser: PassengerUser;
  onLogout: () => void;
  onToggleLanguage: (lang: Language) => void;
}

type StaffTab = 'verify' | 'schedule' | 'refunds' | 'notes';
type FleetScope = 'assigned' | 'station' | 'network';

interface StaffManifestResponse {
  mongoConnected: boolean;
  trains: TrainItem[];
  stationTrains: TrainItem[];
  networkTrains: TrainItem[];
  bookings: ConfirmedBooking[];
  refundRequests: RefundRequest[];
  shiftNotes: ShiftNote[];
  serviceAlerts: ServiceAlert[];
  journeyStatuses: Record<string, JourneyStatus>;
  assignedStation: string;
  dateWindow: { minDate: string; maxDate: string };
}

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'danger' | 'primary';
  action: () => Promise<void>;
}

const VALID_COACHES = ['KA', 'KHA', 'GA', 'GHA'] as const;

const STATUS_BN_MAP: Record<JourneyStatus, string> = {
  'On Time': 'সময়মতো চলছে',
  Boarding: 'বোর্ডিং চলছে',
  Departed: 'ছেড়ে গেছে',
  Delayed: 'বিলম্বিত',
  Arrived: 'পৌঁছেছে',
};

const JOURNEY_STATUS_STYLES: Record<JourneyStatus, string> = {
  'On Time': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Boarding: 'bg-sky-50 text-sky-800 border-sky-200',
  Departed: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Delayed: 'bg-amber-50 text-amber-800 border-amber-200',
  Arrived: 'bg-slate-100 text-slate-800 border-slate-300',
};

function normalizeStationName(val?: string): string {
  return (val || '').split('(')[0].trim().toLowerCase();
}

export function StaffDashboardPage({
  language,
  currentUser,
  onLogout,
  onToggleLanguage,
}: StaffDashboardPageProps) {
  const isBn = language === 'bn';
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<StaffTab>('verify');
  const [loading, setLoading] = useState(true);
  const [staffData, setStaffData] = useState<StaffManifestResponse>({
    mongoConnected: false,
    trains: [],
    stationTrains: [],
    networkTrains: [],
    bookings: [],
    refundRequests: [],
    shiftNotes: [],
    serviceAlerts: [],
    journeyStatuses: {},
    assignedStation: currentUser.assignedStation || '',
    dateWindow: {
      minDate: new Date().toISOString().slice(0, 10),
      maxDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    },
  });

  // Confirmation modal
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Tab 1: Counter & PNR Verification + Lookup
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<ConfirmedBooking[] | null>(null);
  const [searchingLookup, setSearchingLookup] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<ConfirmedBooking | null>(null);
  const [verifyingPnr, setVerifyingPnr] = useState(false);
  const [manifestFilter, setManifestFilter] = useState('');

  // Assisted Counter Booking Modal
  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [counterTrainId, setCounterTrainId] = useState('');
  const [counterFromStation, setCounterFromStation] = useState('');
  const [counterToStation, setCounterToStation] = useState('');
  const [counterDate, setCounterDate] = useState('');
  const [counterClass, setCounterClass] = useState<Exclude<SeatClassCode, 'All Classes'>>('SNIGDHA');
  const [counterCoach, setCounterCoach] = useState<(typeof VALID_COACHES)[number]>('KA');
  const [occupiedSeats, setOccupiedSeats] = useState<string[]>([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [counterPassengers, setCounterPassengers] = useState<
    Array<{ seat: string; name: string; phone: string; age: string; gender: 'Male' | 'Female' | 'Other' }>
  >([]);
  const [counterNid, setCounterNid] = useState('');
  const [counterEmail, setCounterEmail] = useState('');
  const [counterPayment, setCounterPayment] = useState<PaymentMethod>('bkash');
  const [counterSubmitting, setCounterSubmitting] = useState(false);

  // Tab 2: Live Schedule & Operations
  const [fleetScope, setFleetScope] = useState<FleetScope>('station');
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [opsDrafts, setOpsDrafts] = useState<
    Record<string, { status: JourneyStatus; delayMinutes: number; platform: string }>
  >({});
  const [savingTrainId, setSavingTrainId] = useState<string | null>(null);

  // Tab 3: Cancellation & Refund Requests
  const [refundPnr, setRefundPnr] = useState('');
  const [refundReason, setRefundReason] = useState('Passenger requested counter cancellation');
  const [refundNotes, setRefundNotes] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  // Tab 4: Shift & Support Notes
  const [noteCategory, setNoteCategory] = useState<ShiftNoteCategory>('handover');
  const [noteRelatedTrain, setNoteRelatedTrain] = useState('');
  const [noteRelatedPnr, setNoteRelatedPnr] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteFilter, setNoteFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [savingNote, setSavingNote] = useState(false);

  const loadStaffData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<StaffManifestResponse>(
        '/api/staff/manifest',
        {},
        currentUser.token
      );
      setStaffData(res);

      const nextOps: Record<
        string,
        { status: JourneyStatus; delayMinutes: number; platform: string }
      > = {};
      for (const tr of res.networkTrains) {
        nextOps[tr.id] = {
          status: tr.status || res.journeyStatuses[tr.id] || 'On Time',
          delayMinutes: tr.delayMinutes ?? 0,
          platform: tr.platform || 'Platform 1',
        };
      }
      setOpsDrafts(nextOps);

      setCounterDate((prev) => prev || res.dateWindow.minDate);
      setCounterTrainId((prev) => {
        if (prev && res.networkTrains.some((t) => t.id === prev)) return prev;
        return res.stationTrains[0]?.id || res.networkTrains[0]?.id || '';
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load staff manifest.';
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [currentUser.token, showToast]);

  useEffect(() => {
    loadStaffData();
  }, [loadStaffData]);

  // Keep selectedBooking fresh when manifest refreshes
  useEffect(() => {
    if (!selectedBooking) return;
    const updated = staffData.bookings.find((b) => b.pnr === selectedBooking.pnr);
    if (updated) {
      setSelectedBooking(updated);
    }
  }, [staffData.bookings, selectedBooking]);

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  // ==================== COUNTER & PNR LOOKUP HANDLERS ====================
  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = lookupQuery.trim();
    if (!q) {
      setLookupResults(null);
      return;
    }
    setSearchingLookup(true);
    try {
      const res = await apiFetch<{ bookings: ConfirmedBooking[] }>(
        `/api/staff/lookup?q=${encodeURIComponent(q)}`,
        {},
        currentUser.token
      );
      setLookupResults(res.bookings);
      if (res.bookings.length === 1) {
        setSelectedBooking(res.bookings[0]);
      } else if (res.bookings.length === 0) {
        showToast('info', isBn ? `'${q}' এর জন্য কোনো টিকিট পাওয়া যায়নি।` : `No tickets matched "${q}".`);
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Ticket lookup failed.');
    } finally {
      setSearchingLookup(false);
    }
  };

  const handleVerifyBooking = async (pnr: string) => {
    setVerifyingPnr(true);
    try {
      const res = await apiFetch<{ booking: ConfirmedBooking }>(
        '/api/staff/verify',
        { method: 'POST', body: JSON.stringify({ pnr }) },
        currentUser.token
      );
      showToast(
        'success',
        isBn
          ? `যাচাইকৃত পিএনআর ${res.booking.pnr} · ${res.booking.passengerName}`
          : `Verified PNR ${res.booking.pnr} · ${res.booking.passengerName}`
      );
      setSelectedBooking(res.booking);
      if (lookupResults) {
        setLookupResults((prev) =>
          prev ? prev.map((b) => (b.pnr === res.booking.pnr ? res.booking : b)) : prev
        );
      }
      await loadStaffData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to verify ticket.');
    } finally {
      setVerifyingPnr(false);
    }
  };

  // ==================== ASSISTED COUNTER BOOKING ====================
  const selectedCounterTrain = useMemo(
    () => staffData.networkTrains.find((t) => t.id === counterTrainId) || null,
    [staffData.networkTrains, counterTrainId]
  );

  useEffect(() => {
    if (!selectedCounterTrain) return;
    if (!selectedCounterTrain.classes.some((c) => c.code === counterClass)) {
      const fallbackClass = selectedCounterTrain.classes[0]?.code;
      if (fallbackClass) setCounterClass(fallbackClass);
    }
    const seg = resolveTrainSegment(selectedCounterTrain, counterFromStation, counterToStation);
    if (!counterFromStation || !counterToStation || !seg.isValid) {
      const def = resolveTrainSegment(selectedCounterTrain);
      setCounterFromStation(def.fromStation);
      setCounterToStation(def.toStation);
    }
  }, [selectedCounterTrain, counterClass, counterFromStation, counterToStation]);

  const fetchCounterSeats = useCallback(async () => {
    if (!counterModalOpen || !counterTrainId || !counterDate) return;
    setLoadingSeats(true);
    try {
      const res = await apiFetch<{ occupiedSeats: string[] }>(
        `/api/seats/availability?trainId=${encodeURIComponent(counterTrainId)}&date=${encodeURIComponent(
          counterDate
        )}&coach=${encodeURIComponent(counterCoach)}`
      );
      setOccupiedSeats(res.occupiedSeats || []);
    } catch {
      setOccupiedSeats([]);
    } finally {
      setLoadingSeats(false);
    }
  }, [counterModalOpen, counterTrainId, counterDate, counterCoach]);

  useEffect(() => {
    fetchCounterSeats();
  }, [fetchCounterSeats]);

  // Sync passenger forms with selectedSeats
  useEffect(() => {
    setCounterPassengers((prev) =>
      selectedSeats.map((seat, idx) => {
        const existing = prev.find((p) => p.seat === seat);
        if (existing) return existing;
        return {
          seat,
          name: idx === 0 && prev[0]?.name ? prev[0].name : '',
          phone: idx === 0 && prev[0]?.phone ? prev[0].phone : '',
          age: '',
          gender: 'Male',
        };
      })
    );
  }, [selectedSeats]);

  const toggleCounterSeat = (seatId: string) => {
    if (occupiedSeats.includes(seatId)) return;
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) return prev.filter((s) => s !== seatId);
      if (prev.length >= 5) {
        showToast('info', isBn ? 'একবারে সর্বোচ্চ ৫টি আসন নির্বাচন করা যায়।' : 'Maximum 5 seats per counter booking.');
        return prev;
      }
      return [...prev, seatId];
    });
  };

  const counterFareEstimate = useMemo(() => {
    if (!selectedCounterTrain) return 0;
    const cls = selectedCounterTrain.classes.find((c) => c.code === counterClass);
    const unitFare = computeSegmentFare(
      cls?.fare || 0,
      selectedCounterTrain,
      counterFromStation,
      counterToStation
    );
    return (unitFare + 20) * selectedSeats.length;
  }, [selectedCounterTrain, counterClass, counterFromStation, counterToStation, selectedSeats.length]);

  const handleSubmitCounterBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterTrainId || selectedSeats.length === 0) {
      showToast('error', isBn ? 'অন্তত একটি আসন নির্বাচন করুন।' : 'Select at least one seat.');
      return;
    }
    setCounterSubmitting(true);
    try {
      const res = await apiFetch<{ booking: ConfirmedBooking }>(
        '/api/staff/bookings/assisted',
        {
          method: 'POST',
          body: JSON.stringify({
            trainId: counterTrainId,
            fromStation: counterFromStation || undefined,
            toStation: counterToStation || undefined,
            date: counterDate,
            seatClass: counterClass,
            coach: counterCoach,
            seats: selectedSeats,
            passengers: counterPassengers,
            nidOrPassport: counterNid.trim(),
            passengerEmail: counterEmail.trim() || undefined,
            paymentMethod: counterPayment,
          }),
        },
        currentUser.token
      );
      showToast(
        'success',
        isBn
          ? `কাউন্টার টিকিট ইস্যু সম্পন্ন · ${res.booking.pnr}`
          : `Counter ticket issued · ${res.booking.pnr}`
      );
      setCounterModalOpen(false);
      setSelectedSeats([]);
      setCounterPassengers([]);
      setCounterNid('');
      setCounterEmail('');
      setSelectedBooking(res.booking);
      await loadStaffData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to issue counter ticket.');
    } finally {
      setCounterSubmitting(false);
    }
  };

  // ==================== SCHEDULE & OPERATIONS HANDLERS ====================
  const canStaffModifyTrain = useCallback(
    (train: TrainItem) => {
      if (currentUser.role === 'admin') return true;
      if (train.staffId === currentUser.id) return true;
      const stationNorm = normalizeStationName(staffData.assignedStation || currentUser.assignedStation);
      if (!stationNorm) return true;
      return train.stops.some((s) => normalizeStationName(s.station) === stationNorm);
    },
    [currentUser.role, currentUser.id, currentUser.assignedStation, staffData.assignedStation]
  );

  const handleSaveTrainOps = async (trainId: string) => {
    const draft = opsDrafts[trainId];
    if (!draft) return;
    setSavingTrainId(trainId);
    try {
      await apiFetch(
        '/api/staff/journey-status',
        {
          method: 'POST',
          body: JSON.stringify({
            trainId,
            status: draft.status,
            delayMinutes: Number(draft.delayMinutes) || 0,
            platform: draft.platform.trim() || 'Platform 1',
          }),
        },
        currentUser.token
      );
      showToast('success', isBn ? 'ট্রেনের সময়সূচী ও প্ল্যাটফর্ম আপডেট হয়েছে।' : 'Train status & platform updated.');
      await loadStaffData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update train status.');
    } finally {
      setSavingTrainId(null);
    }
  };

  // ==================== REFUND REQUEST HANDLERS ====================
  const handleCreateRefundRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundPnr.trim()) return;
    setSubmittingRefund(true);
    try {
      const res = await apiFetch<{ refundRequest: RefundRequest }>(
        '/api/staff/refund-requests',
        {
          method: 'POST',
          body: JSON.stringify({
            pnr: refundPnr.trim().toUpperCase(),
            reason: refundReason.trim(),
            notes: refundNotes.trim() || undefined,
          }),
        },
        currentUser.token
      );
      showToast(
        'success',
        isBn
          ? `রিফান্ড অনুরোধ পাঠানো হয়েছে (${res.refundRequest.pnr})`
          : `Refund request submitted for ${res.refundRequest.pnr}`
      );
      setRefundPnr('');
      setRefundNotes('');
      await loadStaffData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to submit refund request.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  // ==================== SHIFT NOTES HANDLERS ====================
  const handleCreateShiftNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await apiFetch(
        '/api/staff/shift-notes',
        {
          method: 'POST',
          body: JSON.stringify({
            category: noteCategory,
            note: noteText.trim(),
            relatedTrain: noteRelatedTrain.trim() || undefined,
            relatedPnr: noteRelatedPnr.trim().toUpperCase() || undefined,
          }),
        },
        currentUser.token
      );
      setNoteText('');
      setNoteRelatedPnr('');
      showToast('success', isBn ? 'শিফট নোট সংরক্ষিত হয়েছে।' : 'Shift note saved.');
      await loadStaffData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save shift note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleToggleNoteResolved = async (note: ShiftNote) => {
    try {
      await apiFetch(
        `/api/staff/shift-notes/${encodeURIComponent(note.id)}`,
        { method: 'PATCH', body: JSON.stringify({ resolved: !note.resolved }) },
        currentUser.token
      );
      showToast('success', note.resolved ? 'Note reopened.' : 'Note marked resolved.');
      await loadStaffData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update note.');
    }
  };

  const requestDeleteNote = (note: ShiftNote) => {
    setConfirmState({
      title: isBn ? 'শিফট নোট মুছবেন?' : 'Delete Shift Note?',
      description: isBn
        ? 'এই শিফট হ্যান্ডওভার নোটটি স্থায়ীভাবে মুছে ফেলা হবে।'
        : 'This removes the shift log entry permanently.',
      confirmLabel: isBn ? 'নোট মুছুন' : 'Delete Note',
      variant: 'danger',
      action: async () => {
        try {
          await apiFetch(
            `/api/staff/shift-notes/${encodeURIComponent(note.id)}`,
            { method: 'DELETE' },
            currentUser.token
          );
          showToast('success', isBn ? 'নোট মুছে ফেলা হয়েছে।' : 'Shift note deleted.');
          await loadStaffData();
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : 'Unable to delete note.');
        }
      },
    });
  };

  // ==================== DERIVED DATA ====================
  const verifiedCount = useMemo(
    () => staffData.bookings.filter((b) => Boolean(b.verifiedByStaff)).length,
    [staffData.bookings]
  );

  const openRefundsCount = useMemo(
    () => staffData.refundRequests.filter((r) => r.status === 'pending').length,
    [staffData.refundRequests]
  );

  const filteredManifest = useMemo(() => {
    const q = manifestFilter.trim().toLowerCase();
    if (!q) return staffData.bookings;
    return staffData.bookings.filter(
      (b) =>
        b.pnr.toLowerCase().includes(q) ||
        b.passengerName.toLowerCase().includes(q) ||
        b.passengerPhone.toLowerCase().includes(q) ||
        b.train.name.toLowerCase().includes(q)
    );
  }, [staffData.bookings, manifestFilter]);

  const scopedFleet = useMemo(() => {
    const base =
      fleetScope === 'assigned'
        ? staffData.trains
        : fleetScope === 'station'
        ? staffData.stationTrains
        : staffData.networkTrains;
    const q = scheduleSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.number.toLowerCase().includes(q) ||
        t.from.toLowerCase().includes(q) ||
        t.to.toLowerCase().includes(q)
    );
  }, [fleetScope, staffData.trains, staffData.stationTrains, staffData.networkTrains, scheduleSearch]);

  const filteredNotes = useMemo(() => {
    if (noteFilter === 'open') return staffData.shiftNotes.filter((n) => !n.resolved);
    if (noteFilter === 'resolved') return staffData.shiftNotes.filter((n) => n.resolved);
    return staffData.shiftNotes;
  }, [staffData.shiftNotes, noteFilter]);

  const tabs: Array<{ id: StaffTab; label: string; badge?: number; icon: typeof Ticket }> = [
    {
      id: 'verify',
      label: isBn ? 'কাউন্টার ও যাচাই' : 'Counter & Verify',
      badge: staffData.bookings.length,
      icon: ClipboardCheck,
    },
    {
      id: 'schedule',
      label: isBn ? 'সময়সূচী ও আসন' : 'Live Schedule & Seats',
      badge: staffData.stationTrains.length,
      icon: TrainFront,
    },
    {
      id: 'refunds',
      label: isBn ? 'বাতিল ও রিফান্ড' : 'Refund Requests',
      badge: openRefundsCount,
      icon: RotateCcw,
    },
    {
      id: 'notes',
      label: isBn ? 'শিফট নোট' : 'Shift & Support Notes',
      badge: staffData.shiftNotes.filter((n) => !n.resolved).length,
      icon: FileText,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F3EC] text-[#0A1612] flex flex-col">
      {/* Isolated Staff Operations Top Bar */}
      <header className="sticky top-0 z-30 bg-[#062A18] text-white border-b border-[#E4C28E]/20 shadow-sm">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <RailEmblem variant="white" className="w-9 h-10 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif text-base sm:text-lg font-bold truncate">
                  {isBn ? 'স্টেশন অপারেশন ডেস্ক' : 'Railway Staff Operations'}
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#E4C28E]/15 border border-[#E4C28E]/35 text-[10px] font-bold uppercase tracking-wider text-[#E4C28E]">
                  {isBn ? 'রেলওয়ে স্টাফ' : 'Railway Staff'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-white/75">
                <span className="inline-flex items-center gap-1 font-semibold text-[#E4C28E]">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {currentUser.employeeId || 'BR-STAFF'}
                </span>
                <span className="truncate">{currentUser.name}</span>
                {(staffData.assignedStation || currentUser.assignedStation) && (
                  <span className="hidden md:inline-flex items-center gap-1 text-white/85">
                    <MapPin className="w-3 h-3 text-[#E4C28E]" />
                    {staffData.assignedStation || currentUser.assignedStation}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap ${
                staffData.mongoConnected
                  ? 'bg-emerald-950/60 border-emerald-400/35 text-emerald-200'
                  : 'bg-amber-950/50 border-amber-400/35 text-amber-200'
              }`}
            >
              <Database className="w-3 h-3" />
              {staffData.mongoConnected ? 'MongoDB Synced' : 'Local Memory Mode'}
            </span>

            <button
              type="button"
              onClick={loadStaffData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>

            <div className="flex items-center bg-white/10 rounded-lg p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => onToggleLanguage('en')}
                className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                  language === 'en' ? 'bg-[#E4C28E] text-[#062A18]' : 'text-white/80'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onToggleLanguage('bn')}
                className={`px-2 py-1 rounded-md font-bold cursor-pointer ${
                  language === 'bn' ? 'bg-[#E4C28E] text-[#062A18]' : 'text-white/80'
                }`}
              >
                বাংলা
              </button>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8462E] hover:bg-[#B23B24] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isBn ? 'সাইন আউট' : 'Sign Out'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Compact Shift & KPI Header */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl p-4 border border-[#0B3B24]/10 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A6D62]">
              {isBn ? 'বরাদ্দকৃত ট্রেন' : 'Assigned Trains'}
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-serif text-2xl font-bold text-[#062A18] tabular-nums">
                {staffData.trains.length}
              </span>
              <span className="text-[11px] text-[#5A6D62] tabular-nums">
                {staffData.stationTrains.length} {isBn ? 'স্টেশন রুটে' : 'at station'}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-[#0B3B24]/10 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A6D62]">
              {isBn ? 'স্টেশন ম্যানিফেস্ট' : 'Station Manifest'}
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-serif text-2xl font-bold text-[#062A18] tabular-nums">
                {staffData.bookings.length}
              </span>
              <span className="text-[11px] text-[#5A6D62]">
                {staffData.assignedStation || currentUser.assignedStation || 'All Stations'}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-[#0B3B24]/10 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A6D62]">
              {isBn ? 'বোর্ডিং যাচাইকৃত' : 'PNRs Verified'}
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-serif text-2xl font-bold text-emerald-700 tabular-nums">
                {verifiedCount}
              </span>
              <span className="text-[11px] text-[#5A6D62] tabular-nums">
                {staffData.bookings.length > 0
                  ? `${Math.round((verifiedCount / staffData.bookings.length) * 100)}% checked`
                  : 'Ready'}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-[#0B3B24]/10 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A6D62]">
              {isBn ? 'অপেক্ষমান রিফান্ড' : 'Open Refunds'}
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-serif text-2xl font-bold text-[#C8462E] tabular-nums">
                {openRefundsCount}
              </span>
              <span className="text-[11px] text-[#5A6D62] tabular-nums">
                {staffData.refundRequests.length} {isBn ? 'মোট অনুরোধ' : 'total'}
              </span>
            </div>
          </div>
        </section>

        {/* Active Service Alerts Strip */}
        {staffData.serviceAlerts.length > 0 && (
          <section className="space-y-2">
            {staffData.serviceAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-xl px-4 py-3 border flex flex-wrap items-start justify-between gap-3 text-xs ${
                  alert.severity === 'critical'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : alert.severity === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-sky-50 border-sky-200 text-sky-950'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-bold">{alert.title}</span>
                    {alert.station && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-white/70 border border-black/10 text-[10px] font-semibold">
                        {alert.station}
                      </span>
                    )}
                    <p className="mt-0.5 opacity-90">{alert.message}</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 shrink-0">
                  {alert.severity}
                </span>
              </div>
            ))}
          </section>
        )}

        {/* Workspace Navigation Bar + Assisted Counter Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl p-2.5 border border-[#0B3B24]/10 shadow-2xs">
          <nav className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0" aria-label="Staff workspaces">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#062A18] text-white'
                      : 'text-[#314A3E] hover:bg-[#FAF9F4]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                        isActive ? 'bg-[#E4C28E] text-[#062A18]' : 'bg-[#0B3B24]/8 text-[#062A18]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setCounterModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#C8462E] hover:bg-[#B23B24] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isBn ? 'কাউন্টার টিকিট ইস্যু' : 'Issue Counter Ticket'}</span>
          </button>
        </div>

        {/* Loading Skeleton */}
        {loading && staffData.networkTrains.length === 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 h-72 rounded-2xl bg-white/80 border border-[#0B3B24]/10 animate-pulse" />
            <div className="lg:col-span-7 h-72 rounded-2xl bg-white/80 border border-[#0B3B24]/10 animate-pulse" />
          </div>
        )}

        {/* ==================== TAB 1: COUNTER & PNR VERIFICATION ==================== */}
        {activeTab === 'verify' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Column: Multi-field Lookup & Selected Ticket Detail */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-4">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#C8462E]" />
                    <span>{isBn ? 'টিকিট / পিএনআর অনুসন্ধান' : 'Passenger & PNR Lookup'}</span>
                  </h2>
                  <p className="text-xs text-[#5A6D62] mt-0.5">
                    {isBn
                      ? 'পিএনআর কোড, যাত্রীর নাম, মোবাইল নম্বর বা ইমেইল দিয়ে খুঁজুন।'
                      : 'Search by PNR code, passenger name, phone number, or email.'}
                  </p>
                </div>

                <form onSubmit={handleLookup} className="flex gap-2">
                  <input
                    type="text"
                    placeholder={isBn ? 'যেমন BR-788412 বা 017...' : 'e.g. BR-788412, 017..., or name'}
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 text-sm focus:outline-none focus:border-[#062A18]"
                  />
                  <button
                    type="submit"
                    disabled={searchingLookup}
                    className="px-4 py-2.5 rounded-xl bg-[#062A18] hover:bg-[#0B4D2B] text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {searchingLookup ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isBn ? (
                      'খুঁজুন'
                    ) : (
                      'Lookup'
                    )}
                  </button>
                </form>

                {lookupResults && (
                  <div className="space-y-2 border-t border-[#0B3B24]/10 pt-3">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#5A6D62]">
                      <span>
                        {isBn
                          ? `অনুসন্ধান ফলাফল (${lookupResults.length})`
                          : `Lookup Matches (${lookupResults.length})`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLookupResults(null);
                          setLookupQuery('');
                        }}
                        className="text-[#C8462E] hover:underline cursor-pointer"
                      >
                        {isBn ? 'পরিষ্কার করুন' : 'Clear'}
                      </button>
                    </div>
                    {lookupResults.length === 0 ? (
                      <p className="text-xs text-[#5A6D62] py-2">
                        {isBn ? 'কোনো মিল পাওয়া যায়নি।' : 'No tickets matched this search.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto">
                        {lookupResults.map((b) => (
                          <button
                            key={b.pnr}
                            type="button"
                            onClick={() => setSelectedBooking(b)}
                            className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                              selectedBooking?.pnr === b.pnr
                                ? 'bg-[#062A18]/5 border-[#062A18]'
                                : 'bg-[#FAF9F4] border-[#0B3B24]/10 hover:border-[#0B3B24]/30'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-[#062A18]">{b.pnr}</span>
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white border border-[#0B3B24]/15">
                                {b.bookingStatus}
                              </span>
                            </div>
                            <span className="block text-[#314A3E] mt-0.5">
                              {b.passengerName} · {b.passengerPhone}
                            </span>
                            <span className="block text-[11px] text-[#5A6D62]">
                              #{b.train.number} {b.train.name} ({localizeStation(b.fromStation || b.train.from, language)} → {localizeStation(b.toStation || b.train.to, language)}) · {b.date} · {b.seats.join(', ')}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Ticket Inspection & Verification Card */}
              <div className="bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-4">
                <h3 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-[#C8462E]" />
                  <span>{isBn ? 'টিকিট ও বোর্ডিং সারাংশ' : 'Ticket & Boarding Summary'}</span>
                </h3>

                {!selectedBooking ? (
                  <div className="rounded-xl bg-[#FAF9F4] border border-dashed border-[#0B3B24]/20 p-6 text-center text-xs text-[#5A6D62]">
                    {isBn
                      ? 'বোর্ডিং যাচাই করতে বামদিকে অনুসন্ধান করুন অথবা ম্যানিফেস্ট থেকে একটি টিকিট নির্বাচন করুন।'
                      : 'Select any booking from the manifest or search by PNR/Phone above to inspect passenger seats and mark boarded.'}
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#0B3B24]/10">
                      <div>
                        <span className="font-mono text-base font-bold text-[#062A18]">
                          {selectedBooking.pnr}
                        </span>
                        <span className="block text-[#5A6D62] mt-0.5">
                          #{selectedBooking.train.number}{' '}
                          {isBn ? selectedBooking.train.nameBn : selectedBooking.train.name}
                        </span>
                        <span className="block text-[#5A6D62] tabular-nums">
                          {localizeStation(selectedBooking.fromStation || selectedBooking.train.from, language)} →{' '}
                          {localizeStation(selectedBooking.toStation || selectedBooking.train.to, language)} ·{' '}
                          {selectedBooking.date} ·{' '}
                          {selectedBooking.departureTime || selectedBooking.train.departureTime}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-serif text-lg font-bold text-[#062A18] tabular-nums">
                          {formatBDT(selectedBooking.totalFare)}
                        </span>
                        <span className="block text-[10px] font-bold uppercase text-[#5A6D62]">
                          {selectedBooking.bookingStatus}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 bg-[#FAF9F4] p-3 rounded-xl border border-[#0B3B24]/8">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#5A6D62] block">
                          {isBn ? 'যাত্রী ও যোগাযোগ' : 'Lead Passenger'}
                        </span>
                        <span className="font-semibold text-[#062A18]">
                          {selectedBooking.passengerName}
                        </span>
                        <span className="block text-[#5A6D62] tabular-nums">
                          {selectedBooking.passengerPhone}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#5A6D62] block">
                          {isBn ? 'শ্রেণি ও আসন' : 'Class & Seats'}
                        </span>
                        <span className="font-semibold text-[#062A18]">
                          {selectedBooking.seatClass} · Coach {selectedBooking.coach}
                        </span>
                        <span className="block text-[#5A6D62] font-mono">
                          {selectedBooking.seats.join(', ')}
                        </span>
                      </div>
                    </div>

                    {selectedBooking.passengers.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6D62] block">
                          {isBn ? 'আসনভিত্তিক যাত্রী তালিকা' : 'Passenger Roster'}
                        </span>
                        <div className="divide-y divide-[#0B3B24]/8 border border-[#0B3B24]/10 rounded-xl overflow-hidden">
                          {selectedBooking.passengers.map((p) => (
                            <div
                              key={p.seat}
                              className="px-3 py-2 bg-white flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-[#062A18]">
                                {p.name}{' '}
                                <span className="text-[#5A6D62]">({p.phone})</span>
                              </span>
                              <span className="font-mono font-bold text-[#062A18] bg-[#FAF9F4] px-2 py-0.5 rounded border border-[#0B3B24]/10">
                                {p.seat}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      {selectedBooking.verifiedByStaff ? (
                        <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {isBn
                              ? `যাচাইকৃত (${selectedBooking.verifiedByStaff})`
                              : `Boarded · Verified by ${selectedBooking.verifiedByStaff}`}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            verifyingPnr || selectedBooking.bookingStatus !== 'CONFIRMED'
                          }
                          onClick={() => handleVerifyBooking(selectedBooking.pnr)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#062A18] hover:bg-[#0B4D2B] text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          {verifyingPnr ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          <span>{isBn ? 'বোর্ডিং যাচাই করুন' : 'Mark Verified / Boarded'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setRefundPnr(selectedBooking.pnr);
                          setActiveTab('refunds');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#0B3B24]/20 text-[#314A3E] hover:bg-[#FAF9F4] font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isBn ? 'রিফান্ড অনুরোধ' : 'Request Refund'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Scoped Manifest Table */}
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-[#0B3B24]/12 flex flex-col space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#062A18]">
                    {isBn ? 'স্টেশন ও বরাদ্দকৃত ট্রেনের ম্যানিফেস্ট' : 'Active Station & Assigned Manifest'}
                  </h2>
                  <p className="text-xs text-[#5A6D62]">
                    {staffData.assignedStation
                      ? `Filtered for ${staffData.assignedStation} and assigned trains`
                      : 'Showing active passenger tickets across station fleet'}
                  </p>
                </div>

                <input
                  type="text"
                  placeholder={isBn ? 'ম্যানিফেস্ট ফিল্টার...' : 'Filter manifest...'}
                  value={manifestFilter}
                  onChange={(e) => setManifestFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#0B3B24]/20 text-xs w-full sm:w-56 focus:outline-none focus:border-[#062A18]"
                />
              </div>

              {filteredManifest.length === 0 ? (
                <div className="rounded-xl bg-[#FAF9F4] border border-dashed border-[#0B3B24]/20 p-8 text-center text-xs text-[#5A6D62]">
                  {isBn
                    ? 'কোনো যাত্রী বুকিং পাওয়া যায়নি। নতুন কাউন্টার টিকিট ইস্যু করতে উপরের বাটনে ক্লিক করুন।'
                    : 'No passenger bookings match your filter. Use "Issue Counter Ticket" above to create a counter booking.'}
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#0B3B24]/10 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF9F4] text-[#5A6D62] uppercase text-[10px] tracking-wider border-b border-[#0B3B24]/10">
                      <tr>
                        <th className="py-3 px-3.5">PNR</th>
                        <th className="py-3 px-3.5">{isBn ? 'যাত্রী' : 'Passenger'}</th>
                        <th className="py-3 px-3.5">{isBn ? 'ট্রেন ও তারিখ' : 'Train & Date'}</th>
                        <th className="py-3 px-3.5">{isBn ? 'আসন' : 'Seats'}</th>
                        <th className="py-3 px-3.5 text-right">{isBn ? 'অবস্থা' : 'Boarding'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0B3B24]/8">
                      {filteredManifest.map((b) => (
                        <tr
                          key={b.pnr}
                          onClick={() => setSelectedBooking(b)}
                          className={`cursor-pointer transition-colors ${
                            selectedBooking?.pnr === b.pnr ? 'bg-[#062A18]/5' : 'hover:bg-[#FAF9F4]/80'
                          }`}
                        >
                          <td className="py-3 px-3.5 font-mono font-bold text-[#062A18] whitespace-nowrap">
                            {b.pnr}
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="font-semibold text-[#062A18] block">
                              {b.passengerName}
                            </span>
                            <span className="text-[11px] text-[#5A6D62] tabular-nums">
                              {b.passengerPhone}
                            </span>
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="font-medium text-[#062A18] block">
                              #{b.train.number} {isBn ? b.train.nameBn : b.train.name}
                            </span>
                            <span className="text-[11px] text-[#5A6D62] tabular-nums">
                              {localizeStation(b.fromStation || b.train.from, language)} →{' '}
                              {localizeStation(b.toStation || b.train.to, language)} · {b.date}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-[11px]">
                            <span className="font-semibold">{b.coach}</span> · {b.seats.join(', ')}
                          </td>
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            {b.verifiedByStaff ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                Boarded
                              </span>
                            ) : b.bookingStatus === 'CONFIRMED' ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleVerifyBooking(b.pnr);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#062A18] hover:bg-[#0B4D2B] text-white text-[11px] font-bold cursor-pointer"
                              >
                                {isBn ? 'যাচাই' : 'Verify'}
                              </button>
                            ) : (
                              <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">
                                {b.bookingStatus}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: LIVE SCHEDULE, DELAYS & SEATS ==================== */}
        {activeTab === 'schedule' && (
          <div className="bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFleetScope('assigned')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    fleetScope === 'assigned'
                      ? 'bg-[#062A18] text-white'
                      : 'bg-[#FAF9F4] text-[#314A3E] border border-[#0B3B24]/15'
                  }`}
                >
                  {isBn ? 'আমার বরাদ্দ ট্রেন' : `My Assigned (${staffData.trains.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setFleetScope('station')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    fleetScope === 'station'
                      ? 'bg-[#062A18] text-white'
                      : 'bg-[#FAF9F4] text-[#314A3E] border border-[#0B3B24]/15'
                  }`}
                >
                  {isBn ? 'স্টেশনের ট্রেন' : `Station Fleet (${staffData.stationTrains.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setFleetScope('network')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    fleetScope === 'network'
                      ? 'bg-[#062A18] text-white'
                      : 'bg-[#FAF9F4] text-[#314A3E] border border-[#0B3B24]/15'
                  }`}
                >
                  {isBn ? 'সকল ট্রেন' : `Full Network (${staffData.networkTrains.length})`}
                </button>
              </div>

              <input
                type="text"
                placeholder={isBn ? 'ট্রেন নম্বর বা রুট খুঁজুন...' : 'Search train # or route...'}
                value={scheduleSearch}
                onChange={(e) => setScheduleSearch(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-[#0B3B24]/20 text-xs w-full md:w-64 focus:outline-none focus:border-[#062A18]"
              />
            </div>

            {scopedFleet.length === 0 ? (
              <div className="rounded-xl bg-[#FAF9F4] border border-dashed border-[#0B3B24]/20 p-8 text-center text-xs text-[#5A6D62]">
                {fleetScope === 'assigned'
                  ? isBn
                    ? 'আপনার আইডিতে কোনো ট্রেন সরাসরি বরাদ্দ নেই। স্টেশনের ট্রেন দেখতে "Station Fleet" ট্যাবে ক্লিক করুন।'
                    : 'No trains are directly assigned to your staff ID yet. Switch to "Station Fleet" to manage trains serving your station.'
                  : isBn
                  ? 'কোনো ট্রেন খুঁজে পাওয়া যায়নি।'
                  : 'No trains match your filter.'}
              </div>
            ) : (
              <div className="space-y-3">
                {scopedFleet.map((tr) => {
                  const editable = canStaffModifyTrain(tr);
                  const draft = opsDrafts[tr.id] || {
                    status: tr.status || 'On Time',
                    delayMinutes: tr.delayMinutes ?? 0,
                    platform: tr.platform || 'Platform 1',
                  };
                  const totalSeats = tr.classes.reduce((sum, c) => sum + c.availableSeats, 0);

                  return (
                    <div
                      key={tr.id}
                      className="rounded-2xl p-4 bg-[#FAF9F4] border border-[#0B3B24]/10 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#062A18] text-[#E4C28E]">
                            #{tr.number}
                          </span>
                          <h3 className="font-serif text-base font-bold text-[#062A18]">
                            {isBn ? tr.nameBn : tr.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                              JOURNEY_STATUS_STYLES[draft.status]
                            }`}
                          >
                            {isBn ? STATUS_BN_MAP[draft.status] : draft.status}
                          </span>
                          {draft.delayMinutes > 0 && (
                            <span className="text-[11px] font-bold text-amber-800 tabular-nums">
                              +{draft.delayMinutes}m delay
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[#4A5D52]">
                          {localizeStation(tr.from, language)} → {localizeStation(tr.to, language)} ·{' '}
                          <span className="tabular-nums font-medium">
                            {tr.departureTime} – {tr.arrivalTime}
                          </span>{' '}
                          · {tr.duration} · Off: {tr.offDay}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {tr.classes.map((cls) => (
                            <span
                              key={cls.code}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#0B3B24]/12 text-[11px] tabular-nums"
                            >
                              <span className="font-bold text-[#062A18]">{cls.code}:</span>
                              <span className="text-[#314A3E]">{cls.availableSeats} seats</span>
                              <span className="text-[#5A6D62]">(৳{cls.fare})</span>
                            </span>
                          ))}
                          <span className="text-[11px] font-semibold text-[#5A6D62] ml-1 tabular-nums">
                            Total: {totalSeats}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          disabled={!editable}
                          value={draft.status}
                          onChange={(e) =>
                            setOpsDrafts((prev) => ({
                              ...prev,
                              [tr.id]: { ...draft, status: e.target.value as JourneyStatus },
                            }))
                          }
                          aria-label={`Status for ${tr.name}`}
                          className="px-3 py-2 rounded-xl bg-white border border-[#0B3B24]/20 text-xs font-semibold text-[#062A18] disabled:opacity-50"
                        >
                          {(
                            ['On Time', 'Boarding', 'Departed', 'Delayed', 'Arrived'] as JourneyStatus[]
                          ).map((st) => (
                            <option key={st} value={st}>
                              {isBn ? STATUS_BN_MAP[st] : st}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-1 bg-white border border-[#0B3B24]/20 rounded-xl px-2.5 py-1.5">
                          <span className="text-[11px] text-[#5A6D62]">Delay(m)</span>
                          <input
                            type="number"
                            min={0}
                            max={720}
                            disabled={!editable}
                            value={draft.delayMinutes}
                            onChange={(e) =>
                              setOpsDrafts((prev) => ({
                                ...prev,
                                [tr.id]: { ...draft, delayMinutes: Number(e.target.value) || 0 },
                              }))
                            }
                            className="w-12 text-xs font-bold text-[#062A18] tabular-nums focus:outline-none disabled:opacity-50"
                          />
                        </div>

                        <input
                          type="text"
                          disabled={!editable}
                          value={draft.platform}
                          onChange={(e) =>
                            setOpsDrafts((prev) => ({
                              ...prev,
                              [tr.id]: { ...draft, platform: e.target.value },
                            }))
                          }
                          placeholder="Platform 1"
                          className="w-28 px-3 py-2 rounded-xl bg-white border border-[#0B3B24]/20 text-xs font-medium text-[#062A18] disabled:opacity-50"
                        />

                        {editable ? (
                          <button
                            type="button"
                            disabled={savingTrainId === tr.id}
                            onClick={() => handleSaveTrainOps(tr.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#062A18] hover:bg-[#0B4D2B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {savingTrainId === tr.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>{isBn ? 'সেভ' : 'Update'}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#5A6D62] px-2">
                            {isBn ? 'ভিন্ন স্টেশন' : 'Read-only'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: CANCELLATION & REFUND REQUESTS ==================== */}
        {activeTab === 'refunds' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-4">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-[#C8462E]" />
                  <span>{isBn ? 'বাতিল ও রিফান্ড অনুরোধ জমা' : 'Submit Cancellation / Refund Request'}</span>
                </h2>
                <p className="text-xs text-[#5A6D62] mt-0.5">
                  {isBn
                    ? 'কাউন্টার থেকে যাত্রীর টিকিট বাতিলের অনুরোধ অ্যাডমিন অনুমোদনের জন্য পাঠান।'
                    : 'Log a passenger refund request for Admin approval and settlement.'}
                </p>
              </div>

              <form onSubmit={handleCreateRefundRequest} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'টিকিট পিএনআর কোড' : 'Ticket PNR Code'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="BR-XXXXXX"
                    value={refundPnr}
                    onChange={(e) => setRefundPnr(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 font-mono text-sm focus:outline-none focus:border-[#062A18]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'বাতিলের কারণ' : 'Cancellation Reason'}
                  </label>
                  <input
                    type="text"
                    required
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 text-sm focus:outline-none focus:border-[#062A18]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'কাউন্টার নোট (ঐচ্ছিক)' : 'Counter Verification Notes (Optional)'}
                  </label>
                  <textarea
                    rows={3}
                    value={refundNotes}
                    onChange={(e) => setRefundNotes(e.target.value)}
                    placeholder={
                      isBn
                        ? 'যাত্রীর এনআইডি/মোবাইল যাচাই সংক্রান্ত তথ্য লিখুন...'
                        : 'Note NID verification or counter circumstances...'
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#0B3B24]/20 text-sm focus:outline-none focus:border-[#062A18]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingRefund}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C8462E] hover:bg-[#B23B24] text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {submittingRefund ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RotateCcw className="w-4 h-4" />
                  )}
                  <span>{isBn ? 'রিফান্ড অনুরোধ পাঠান' : 'Submit Refund Request'}</span>
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold text-[#062A18]">
                  {isBn ? 'রিফান্ড অনুরোধ তালিকা' : 'Refund Queue & Status'}
                </h3>
                <span className="text-xs font-semibold text-[#5A6D62] tabular-nums">
                  {staffData.refundRequests.length} {isBn ? 'টি রেকর্ড' : 'records'}
                </span>
              </div>

              {staffData.refundRequests.length === 0 ? (
                <div className="rounded-xl bg-[#FAF9F4] border border-dashed border-[#0B3B24]/20 p-8 text-center text-xs text-[#5A6D62]">
                  {isBn ? 'কোনো রিফান্ড অনুরোধ এখনো জমা হয়নি।' : 'No refund requests submitted yet.'}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {staffData.refundRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3.5 rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/10 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#062A18]">{req.pnr}</span>
                          <span className="font-semibold text-[#314A3E]">{req.passengerName}</span>
                          <span className="text-[#5A6D62] tabular-nums">{req.passengerPhone}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#062A18] tabular-nums">
                            {formatBDT(req.amount)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              req.status === 'refunded'
                                ? 'bg-emerald-100 text-emerald-800'
                                : req.status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                      </div>
                      <p className="text-[#314A3E]">{req.reason}</p>
                      {req.notes && <p className="text-[#5A6D62] italic">Note: {req.notes}</p>}
                      <div className="flex flex-wrap items-center justify-between text-[11px] text-[#5A6D62] pt-1">
                        <span>Requested by {req.requestedBy}</span>
                        {req.reviewedBy && <span>Reviewed by {req.reviewedBy}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: SHIFT & SUPPORT NOTES ==================== */}
        {activeTab === 'notes' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-4">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#C8462E]" />
                  <span>{isBn ? 'নতুন শিফট / সাপোর্ট নোট' : 'Log Shift Handover or Incident Note'}</span>
                </h2>
                <p className="text-xs text-[#5A6D62] mt-0.5">
                  {isBn
                    ? 'পরবর্তী শিফটের অপারেটরদের জন্য প্ল্যাটফর্ম বা যাত্রী সহায়তা নোট লিখে রাখুন।'
                    : 'Record platform updates, passenger assistance, or handover instructions.'}
                </p>
              </div>

              <form onSubmit={handleCreateShiftNote} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'ধরন' : 'Category'}
                  </label>
                  <select
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value as ShiftNoteCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 bg-white font-semibold"
                  >
                    <option value="handover">{isBn ? 'শিফট হ্যান্ডওভার' : 'Shift Handover'}</option>
                    <option value="assistance">{isBn ? 'যাত্রী সহায়তা' : 'Passenger Assistance'}</option>
                    <option value="incident">{isBn ? 'অপারেশন ঘটনা' : 'Station Incident'}</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-[#062A18] mb-1">
                      {isBn ? 'সংশ্লিষ্ট ট্রেন (ঐচ্ছিক)' : 'Train (Optional)'}
                    </label>
                    <input
                      type="text"
                      placeholder="#788 Sonar Bangla"
                      value={noteRelatedTrain}
                      onChange={(e) => setNoteRelatedTrain(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#062A18] mb-1">
                      {isBn ? 'পিএনআর (ঐচ্ছিক)' : 'PNR (Optional)'}
                    </label>
                    <input
                      type="text"
                      placeholder="BR-XXXXXX"
                      value={noteRelatedPnr}
                      onChange={(e) => setNoteRelatedPnr(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'বিস্তারিত নোট' : 'Note Details'}
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder={
                      isBn
                        ? 'প্ল্যাটফর্ম পরিবর্তন, হুইলচেয়ার সহায়তা বা হ্যান্ডওভার নির্দেশনা লিখুন...'
                        : 'Describe platform changes, passenger assistance, or shift handover notes...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingNote}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#062A18] hover:bg-[#0B4D2B] text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{isBn ? 'নোট সংরক্ষণ করুন' : 'Save Shift Note'}</span>
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-bold text-[#062A18]">
                  {isBn ? 'শিফট লগ ও সাপোর্ট ফিড' : 'Shift Log & Support Feed'}
                </h3>
                <div className="flex items-center gap-1.5 text-xs">
                  {(['all', 'open', 'resolved'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setNoteFilter(f)}
                      className={`px-2.5 py-1 rounded-lg font-semibold capitalize cursor-pointer ${
                        noteFilter === f
                          ? 'bg-[#062A18] text-white'
                          : 'bg-[#FAF9F4] text-[#4A5D52] border border-[#0B3B24]/10'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredNotes.length === 0 ? (
                <div className="rounded-xl bg-[#FAF9F4] border border-dashed border-[#0B3B24]/20 p-8 text-center text-xs text-[#5A6D62]">
                  {isBn ? 'এই ফিল্টারে কোনো নোট পাওয়া যায়নি।' : 'No shift notes in this view.'}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {filteredNotes.map((note) => {
                    const canDelete =
                      currentUser.role === 'admin' || note.authorId === currentUser.id;
                    return (
                      <div
                        key={note.id}
                        className={`p-4 rounded-xl border text-xs space-y-2 ${
                          note.resolved
                            ? 'bg-emerald-50/40 border-emerald-200/70'
                            : 'bg-[#FAF9F4] border-[#0B3B24]/12'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                note.category === 'incident'
                                  ? 'bg-red-100 text-red-800'
                                  : note.category === 'assistance'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-[#E4C28E]/40 text-[#062A18]'
                              }`}
                            >
                              {note.category}
                            </span>
                            {note.relatedTrain && (
                              <span className="font-semibold text-[#062A18]">{note.relatedTrain}</span>
                            )}
                            {note.relatedPnr && (
                              <span className="font-mono font-bold text-[#C8462E]">
                                {note.relatedPnr}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleNoteResolved(note)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                                note.resolved
                                  ? 'bg-white border-[#0B3B24]/20 text-[#314A3E]'
                                  : 'bg-emerald-700 border-emerald-700 text-white'
                              }`}
                            >
                              {note.resolved ? (isBn ? 'পুনরায় খুলুন' : 'Reopen') : isBn ? 'সমাধান' : 'Resolve'}
                            </button>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => requestDeleteNote(note)}
                                aria-label="Delete shift note"
                                className="p-1.5 rounded-lg text-[#C8462E] hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-[#0A1612] text-sm leading-relaxed">{note.note}</p>

                        <div className="flex flex-wrap items-center justify-between text-[11px] text-[#5A6D62]">
                          <span>
                            {note.authorName} {note.station ? `· ${note.station}` : ''}
                          </span>
                          <span>{new Date(note.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ==================== ASSISTED COUNTER BOOKING MODAL ==================== */}
      {counterModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="counter-modal-title"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full border border-[#0B3B24]/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="bg-[#062A18] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Ticket className="w-5 h-5 text-[#E4C28E]" />
                <div>
                  <h2 id="counter-modal-title" className="font-serif text-lg font-bold">
                    {isBn ? 'কাউন্টার সহায়তাপ্রাপ্ত টিকিট ইস্যু' : 'Assisted Counter Ticket Issuance'}
                  </h2>
                  <p className="text-[11px] text-white/75">
                    {isBn
                      ? 'স্টাফ কাউন্টার থেকে সরাসরি আসন নির্বাচন ও তাৎক্ষণিক টিকিট কনফার্ম করুন।'
                      : 'Select seats and issue an immediately confirmed counter boarding pass.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCounterModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitCounterBooking}
              className="p-5 overflow-y-auto space-y-5 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'ট্রেন নির্বাচন' : 'Train'}
                  </label>
                  <select
                    value={counterTrainId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setCounterTrainId(nextId);
                      setSelectedSeats([]);
                      const tr = staffData.networkTrains.find((t) => t.id === nextId);
                      if (tr) {
                        const def = resolveTrainSegment(tr);
                        setCounterFromStation(def.fromStation);
                        setCounterToStation(def.toStation);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20 bg-white font-semibold"
                  >
                    {staffData.networkTrains.map((t) => (
                      <option key={t.id} value={t.id}>
                        #{t.number} {t.name} ({t.from} → {t.to})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'যাত্রার তারিখ' : 'Journey Date'}
                  </label>
                  <input
                    type="date"
                    required
                    min={staffData.dateWindow.minDate}
                    max={staffData.dateWindow.maxDate}
                    value={counterDate}
                    onChange={(e) => {
                      setCounterDate(e.target.value);
                      setSelectedSeats([]);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20 tabular-nums"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'শ্রেণি' : 'Seat Class'}
                  </label>
                  <select
                    value={counterClass}
                    onChange={(e) =>
                      setCounterClass(e.target.value as Exclude<SeatClassCode, 'All Classes'>)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20 bg-white font-semibold"
                  >
                    {(selectedCounterTrain?.classes || []).map((c) => {
                      const segFare = selectedCounterTrain
                        ? computeSegmentFare(
                            c.fare,
                            selectedCounterTrain,
                            counterFromStation,
                            counterToStation
                          )
                        : c.fare;
                      return (
                        <option key={c.code} value={c.code}>
                          {c.code} · ৳{segFare} ({c.availableSeats} left)
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Boarding & Destination Stop Selectors */}
              {selectedCounterTrain && selectedCounterTrain.stops.length >= 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#062A18] mb-1">
                      {isBn ? 'বোর্ডিং স্টেশন' : 'Boarding Station'}
                    </label>
                    <select
                      value={counterFromStation}
                      onChange={(e) => {
                        const nextFrom = e.target.value;
                        const stops = selectedCounterTrain.stops;
                        const nextFromIdx = stops.findIndex((s) => s.station === nextFrom);
                        const currToIdx = stops.findIndex((s) => s.station === counterToStation);
                        setCounterFromStation(nextFrom);
                        if (currToIdx <= nextFromIdx && nextFromIdx + 1 < stops.length) {
                          setCounterToStation(stops[stops.length - 1].station);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20 bg-white font-semibold"
                    >
                      {selectedCounterTrain.stops.slice(0, -1).map((stop) => (
                        <option key={stop.station} value={stop.station}>
                          {localizeStation(stop.station, language)} ({stop.departure})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#062A18] mb-1">
                      {isBn ? 'গন্তব্য স্টেশন' : 'Destination Station'}
                    </label>
                    <select
                      value={counterToStation}
                      onChange={(e) => setCounterToStation(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20 bg-white font-semibold"
                    >
                      {selectedCounterTrain.stops
                        .filter((_, idx) => {
                          const fromIdx = selectedCounterTrain.stops.findIndex(
                            (s) => s.station === counterFromStation
                          );
                          return idx > (fromIdx >= 0 ? fromIdx : 0);
                        })
                        .map((stop) => (
                          <option key={stop.station} value={stop.station}>
                            {localizeStation(stop.station, language)} (
                            {stop.arrival !== 'Origin' ? stop.arrival : stop.departure})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Coach & Seat Picker */}
              <div className="rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/12 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[#062A18] mr-1">
                      {isBn ? 'কোচ:' : 'Coach:'}
                    </span>
                    {VALID_COACHES.map((coach) => (
                      <button
                        key={coach}
                        type="button"
                        onClick={() => {
                          setCounterCoach(coach);
                          setSelectedSeats([]);
                        }}
                        className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                          counterCoach === coach
                            ? 'bg-[#062A18] text-white'
                            : 'bg-white border border-[#0B3B24]/15 text-[#062A18]'
                        }`}
                      >
                        {coach}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-[#5A6D62] tabular-nums">
                    {loadingSeats
                      ? 'Checking seats...'
                      : `Selected: ${selectedSeats.length}/5 · Occupied: ${occupiedSeats.length}`}
                  </span>
                </div>

                <div className="grid grid-cols-8 gap-1.5">
                  {Array.from({ length: 32 }, (_, idx) => {
                    const seatId = `${counterCoach}-${idx + 1}`;
                    const isOccupied = occupiedSeats.includes(seatId);
                    const isPicked = selectedSeats.includes(seatId);
                    return (
                      <button
                        key={seatId}
                        type="button"
                        disabled={isOccupied}
                        onClick={() => toggleCounterSeat(seatId)}
                        className={`py-1.5 rounded-lg font-mono text-[11px] font-bold border transition-colors ${
                          isOccupied
                            ? 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed'
                            : isPicked
                            ? 'bg-[#C8462E] border-[#C8462E] text-white cursor-pointer'
                            : 'bg-white border-[#0B3B24]/20 text-[#062A18] hover:border-[#062A18] cursor-pointer'
                        }`}
                      >
                        {seatId}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Passenger Inputs per Seat */}
              {counterPassengers.length > 0 && (
                <div className="space-y-2.5">
                  <span className="font-bold text-[#062A18] block">
                    {isBn ? 'যাত্রীর তথ্য' : 'Passenger Details per Seat'}
                  </span>
                  {counterPassengers.map((p, idx) => (
                    <div
                      key={p.seat}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/10 items-center"
                    >
                      <span className="sm:col-span-2 font-mono font-bold text-[#062A18]">
                        {p.seat}
                      </span>
                      <input
                        type="text"
                        required
                        placeholder="Passenger Full Name"
                        value={p.name}
                        onChange={(e) =>
                          setCounterPassengers((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx ? { ...row, name: e.target.value } : row
                            )
                          )
                        }
                        className="sm:col-span-4 px-3 py-2 rounded-lg bg-white border border-[#0B3B24]/20"
                      />
                      <input
                        type="tel"
                        required
                        placeholder="017XXXXXXXX"
                        value={p.phone}
                        onChange={(e) =>
                          setCounterPassengers((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx ? { ...row, phone: e.target.value } : row
                            )
                          )
                        }
                        className="sm:col-span-3 px-3 py-2 rounded-lg bg-white border border-[#0B3B24]/20 tabular-nums"
                      />
                      <input
                        type="text"
                        placeholder="Age"
                        value={p.age}
                        onChange={(e) =>
                          setCounterPassengers((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx ? { ...row, age: e.target.value } : row
                            )
                          )
                        }
                        className="sm:col-span-1 px-2 py-2 rounded-lg bg-white border border-[#0B3B24]/20 tabular-nums"
                      />
                      <select
                        value={p.gender}
                        onChange={(e) =>
                          setCounterPassengers((prev) =>
                            prev.map((row, rIdx) =>
                              rIdx === idx
                                ? { ...row, gender: e.target.value as 'Male' | 'Female' | 'Other' }
                                : row
                            )
                          )
                        }
                        className="sm:col-span-2 px-2 py-2 rounded-lg bg-white border border-[#0B3B24]/20"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'এনআইডি / পাসপোর্ট' : 'NID / Passport Number'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    placeholder="1995XXXXXXXXX"
                    value={counterNid}
                    onChange={(e) => setCounterNid(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                  </label>
                  <input
                    type="email"
                    placeholder="passenger@example.com"
                    value={counterEmail}
                    onChange={(e) => setCounterEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#062A18] mb-1">
                    {isBn ? 'পেমেন্ট মাধ্যম' : 'Settlement Method'}
                  </label>
                  <select
                    value={counterPayment}
                    onChange={(e) => setCounterPayment(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 rounded-xl border border-[#0B3B24]/20 bg-white font-semibold"
                  >
                    <option value="bkash">bKash Counter</option>
                    <option value="nagad">Nagad Counter</option>
                    <option value="rocket">Rocket</option>
                    <option value="card">POS Card</option>
                    <option value="netbanking">Net Banking / Counter</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#0B3B24]/10">
                <div>
                  <span className="text-[11px] text-[#5A6D62] block">
                    {isBn ? 'মোট ভাড়া (সার্ভার যাচাইকৃত)' : 'Total Fare (Server-Calculated)'}
                  </span>
                  <span className="font-serif text-xl font-bold text-[#062A18] tabular-nums">
                    {formatBDT(counterFareEstimate)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCounterModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-[#0B3B24]/20 font-semibold text-[#314A3E] cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={counterSubmitting || selectedSeats.length === 0}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#062A18] hover:bg-[#0B4D2B] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {counterSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Activity className="w-4 h-4" />
                    )}
                    <span>{isBn ? 'টিকিট নিশ্চিত করুন' : 'Issue Counter Ticket'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        cancelLabel={isBn ? 'বাতিল' : 'Cancel'}
        variant={confirmState?.variant}
        loading={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={executeConfirm}
      />
    </div>
  );
}
