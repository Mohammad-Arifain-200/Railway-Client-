import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Lock,
  Printer,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Timer,
  Train,
  UserCheck,
  Users,
} from 'lucide-react';
import { z } from 'zod';
import { BookingBar } from '../components/BookingBar';
import { RailwayTicketCard } from '../components/RailwayTicketCard';
import { useToast } from '../components/ToastProvider';
import {
  IMAGES,
  SEAT_CLASSES,
  TRAINS,
  computeSegmentFare,
  findStopIndex,
  localizeCategory,
  localizeStation,
  resolveTrainSegment,
} from '../data/railwayData';
import {
  ConfirmedBooking,
  Language,
  PassengerSeatEntry,
  PassengerUser,
  PaymentMethod,
  SearchQuery,
  SeatClassCode,
  SeatHold,
  TrainItem,
} from '../types';
import {
  apiFetch,
  getDateWindow,
  isDateWithinWindow,
  isValidBdPhone,
} from '../utils/bookingUtils';
import { downloadTicketPdf, generateQrDataUrl } from '../utils/pdfTicket';

interface BookTicketPageProps {
  language: Language;
  currentUser: PassengerUser | null;
  searchQuery: SearchQuery;
  onChangeSearch: (next: SearchQuery) => void;
  onRequireAuth: () => void;
  preselectedTrainId: string | null;
  onClearPreselectedTrain: () => void;
}

const COACHES = ['KA', 'KHA', 'GA', 'GHA'];
const COACH_LABELS_BN: Record<string, string> = {
  KA: 'ক',
  KHA: 'খ',
  GA: 'গ',
  GHA: 'ঘ',
};

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  labelBn: string;
  sub: string;
  subBn: string;
  accent: string;
}[] = [
  {
    id: 'bkash',
    label: 'bKash',
    labelBn: 'বিকাশ',
    sub: 'Mobile Wallet · Instant TXN',
    subBn: 'মোবাইল ওয়ালেট · তাৎক্ষণিক পেমেন্ট',
    accent: '#E2136E',
  },
  {
    id: 'nagad',
    label: 'Nagad',
    labelBn: 'নগদ',
    sub: 'Postal Wallet · Instant TXN',
    subBn: 'পোস্টাল ওয়ালেট · তাৎক্ষণিক পেমেন্ট',
    accent: '#F26522',
  },
  {
    id: 'rocket',
    label: 'Rocket',
    labelBn: 'রকেট',
    sub: 'DBBL Mobile · Instant TXN',
    subBn: 'ডাচ-বাংলা মোবাইল · তাৎক্ষণিক পেমেন্ট',
    accent: '#8B2D8A',
  },
  {
    id: 'card',
    label: 'Card Payment',
    labelBn: 'কার্ড পেমেন্ট',
    sub: 'Visa / Mastercard / Amex',
    subBn: 'ভিসা / মাস্টারকার্ড / অ্যামেক্স',
    accent: '#062A18',
  },
  {
    id: 'netbanking',
    label: 'Internet Banking',
    labelBn: 'ইন্টারনেট ব্যাংকিং',
    sub: 'Sonali / BRAC / City Bank',
    subBn: 'সোনালী / ব্র্যাক / সিটি ব্যাংক',
    accent: '#1E40AF',
  },
];

export function BookTicketPage({
  language,
  currentUser,
  searchQuery,
  onChangeSearch,
  onRequireAuth,
  preselectedTrainId,
  onClearPreselectedTrain,
}: BookTicketPageProps) {
  const isBn = language === 'bn';
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const [systemSettings, setSystemSettings] = useState<{
    maxTicketsPerBooking: number;
    advanceBookingDays: number;
  }>({ maxTicketsPerBooking: 5, advanceBookingDays: 7 });
  const { minDate, maxDate } = useMemo(
    () => getDateWindow(systemSettings.advanceBookingDays),
    [systemSettings.advanceBookingDays]
  );
  const [serverTrains, setServerTrains] = useState<TrainItem[]>(TRAINS);
  const [stripeConfigured, setStripeConfigured] = useState<boolean>(false);
  const [selectedTrain, setSelectedTrain] = useState<TrainItem | null>(null);
  const [bookingFromStation, setBookingFromStation] = useState<string>('');
  const [bookingToStation, setBookingToStation] = useState<string>('');
  const [selectedClass, setSelectedClass] =
    useState<Exclude<SeatClassCode, 'All Classes'>>('SNIGDHA');
  const [selectedCoach, setSelectedCoach] = useState<string>('KA');
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [serverOccupied, setServerOccupied] = useState<string[]>([]);

  // Seat Hold + Multi-Step Checkout
  const [activeHold, setActiveHold] = useState<SeatHold | null>(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number>(0);
  const [checkoutStep, setCheckoutStep] = useState<'seats' | 'passengers' | 'payment'>('seats');

  // Per-Seat Mandatory Passenger Details
  const [passengerForms, setPassengerForms] = useState<PassengerSeatEntry[]>([]);
  const [nidOrPassport, setNidOrPassport] = useState('');
  const [passengerEmail, setPassengerEmail] = useState(currentUser?.email || '');

  // Payment Gateway State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bkash');
  const [paymentAccountInput, setPaymentAccountInput] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const [formError, setFormError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<ConfirmedBooking | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const classLabel = (code: SeatClassCode) => {
    const found = SEAT_CLASSES.find((c) => c.code === code);
    return found ? (isBn ? found.labelBn : found.label) : code;
  };

  const coachDisplay = (coach: string) =>
    isBn ? `${COACH_LABELS_BN[coach] || coach} (${coach})` : coach;

  // Verify Stripe Checkout return URL (?payment=success&session_id=... or ?payment=cancelled)
  useEffect(() => {
    const paymentState = searchParams.get('payment');
    const sessionId = searchParams.get('session_id');
    const pnr = searchParams.get('pnr');
    if (!paymentState) return;

    if (paymentState === 'cancelled') {
      showToast(
        'info',
        isBn
          ? 'কার্ড পেমেন্ট বাতিল করা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Card checkout was cancelled. Your booking remains pending payment.'
      );
      setSearchParams({}, { replace: true });
      return;
    }

    if (paymentState === 'success' && sessionId && currentUser) {
      const qs = new URLSearchParams({
        session_id: sessionId,
        ...(pnr ? { pnr } : {}),
      });
      apiFetch<{ paid: boolean; booking?: ConfirmedBooking }>(
        `/api/payments/verify-session?${qs.toString()}`,
        {},
        currentUser.token
      )
        .then((res) => {
          if (res.booking) {
            setConfirmedBooking(res.booking);
            setActiveHold(null);
            setCheckoutStep('seats');
            showToast(
              'success',
              isBn
                ? `পেমেন্ট সম্পন্ন! টিকিট ${res.booking.pnr} নিশ্চিত হয়েছে।`
                : `Payment verified! Ticket ${res.booking.pnr} is confirmed.`
            );
          }
          setSearchParams({}, { replace: true });
        })
        .catch((err) => {
          const msg =
            err instanceof Error
              ? err.message
              : isBn
              ? 'স্ট্রাইপ পেমেন্ট যাচাই করা যায়নি।'
              : 'Could not verify Stripe payment session.';
          setFormError(msg);
          showToast('error', msg);
        });
    }
  }, [searchParams, setSearchParams, currentUser, isBn, showToast]);

  // Load live train inventory, settings, and payment providers from Express backend
  useEffect(() => {
    apiFetch<{
      trains: TrainItem[];
      settings?: { maxTicketsPerBooking?: number; advanceBookingDays?: number };
    }>('/api/meta')
      .then((res) => {
        if (res.trains?.length) setServerTrains(res.trains);
        if (res.settings) {
          setSystemSettings({
            maxTicketsPerBooking: res.settings.maxTicketsPerBooking ?? 5,
            advanceBookingDays: res.settings.advanceBookingDays ?? 7,
          });
        }
      })
      .catch((err) => {
        console.error('Failed to load train metadata:', err);
      });

    apiFetch<{ stripeConfigured?: boolean }>('/api/auth/providers')
      .then((res) => setStripeConfigured(Boolean(res.stripeConfigured)))
      .catch(() => {
        // Fallback keeps stripeConfigured = false
      });
  }, []);

  useEffect(() => {
    if (currentUser?.email && !passengerEmail) {
      setPassengerEmail(currentUser.email);
    }
  }, [currentUser?.email, passengerEmail]);

  useEffect(() => {
    if (preselectedTrainId) {
      const found = serverTrains.find((t) => t.id === preselectedTrainId);
      if (found) {
        const seg = resolveTrainSegment(found, searchQuery.from, searchQuery.to);
        setSelectedTrain(found);
        setBookingFromStation(seg.fromStation);
        setBookingToStation(seg.toStation);
        const defaultCls = found.classes[0]?.code ?? 'S_CHAIR';
        setSelectedClass(defaultCls);
        setSelectedSeats([]);
        setActiveHold(null);
        setCheckoutStep('seats');
        setConfirmedBooking(null);
      }
      onClearPreselectedTrain();
    }
  }, [preselectedTrainId, serverTrains, onClearPreselectedTrain, searchQuery.from, searchQuery.to]);

  // Fetch occupied/held seats for selected train + date + coach
  useEffect(() => {
    if (!selectedTrain) return;
    const journeyDate = isDateWithinWindow(searchQuery.date) ? searchQuery.date : minDate;
    const params = new URLSearchParams({
      trainId: selectedTrain.id,
      date: journeyDate,
      coach: selectedCoach,
      ...(activeHold?.holdId ? { holdId: activeHold.holdId } : {}),
    });
    apiFetch<{ occupiedSeats: string[] }>(`/api/seats/availability?${params.toString()}`)
      .then((res) => setServerOccupied(res.occupiedSeats || []))
      .catch((err) => {
        console.error('Failed to fetch seat availability:', err);
        setServerOccupied([]);
      });
  }, [selectedTrain, selectedCoach, searchQuery.date, minDate, activeHold?.holdId]);

  // Countdown timer for active seat hold
  useEffect(() => {
    if (!activeHold) {
      setHoldSecondsLeft(0);
      return;
    }
    const updateTimer = () => {
      const secs = Math.max(0, Math.floor((activeHold.expiresAt - Date.now()) / 1000));
      setHoldSecondsLeft(secs);
      if (secs === 0) {
        setActiveHold(null);
        setSelectedSeats([]);
        setCheckoutStep('seats');
        setFormError(
          isBn
            ? 'আপনার ১০ মিনিটের আসন লক সময় শেষ হয়েছে এবং আসনগুলো স্বয়ংক্রিয়ভাবে উন্মুক্ত করা হয়েছে।'
            : 'Your 10-minute seat hold expired and the seats were automatically released.'
        );
      }
    };
    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [activeHold, isBn]);

  // Generate QR Code image when booking is confirmed
  useEffect(() => {
    if (!confirmedBooking) {
      setQrDataUrl('');
      return;
    }
    generateQrDataUrl(confirmedBooking.qrPayload)
      .then(setQrDataUrl)
      .catch((err) => {
        console.error('QR generation failed:', err);
        setQrDataUrl('');
      });
  }, [confirmedBooking]);

  // Sync passengerForms array whenever selectedSeats changes
  useEffect(() => {
    setPassengerForms((prev) =>
      selectedSeats.map((seat, idx) => {
        const existing = prev.find((p) => p.seat === seat);
        if (existing) return existing;
        if (idx === 0 && currentUser) {
          return {
            seat,
            name: currentUser.name,
            phone: currentUser.phone || '',
            age: '',
            gender: 'Male',
          };
        }
        return { seat, name: '', phone: '', age: '', gender: 'Male' };
      })
    );
  }, [selectedSeats, currentUser]);

  const filteredTrains = useMemo(() => {
    const reqFrom = searchQuery.from.trim();
    const reqTo = searchQuery.to.trim();

    return serverTrains.filter((train) => {
      const stops =
        train.stops && train.stops.length >= 2
          ? train.stops
          : [{ station: train.from }, { station: train.to }];
      const fromIdx = reqFrom ? findStopIndex(stops, reqFrom) : -1;
      const toIdx = reqTo ? findStopIndex(stops, reqTo) : -1;

      const matchFrom = !reqFrom || fromIdx >= 0;
      const matchTo = !reqTo || toIdx >= 0;
      const matchDirection = !reqFrom || !reqTo || (fromIdx >= 0 && toIdx > fromIdx);
      const matchClass =
        searchQuery.seatClass === 'All Classes' ||
        train.classes.some((c) => c.code === searchQuery.seatClass);
      return matchFrom && matchTo && matchDirection && matchClass;
    });
  }, [serverTrains, searchQuery]);

  const activeClassInfo = useMemo(() => {
    if (!selectedTrain) return null;
    return (
      selectedTrain.classes.find((c) => c.code === selectedClass) ?? selectedTrain.classes[0]
    );
  }, [selectedTrain, selectedClass]);

  const activeSegment = useMemo(() => {
    if (!selectedTrain) return null;
    return resolveTrainSegment(
      selectedTrain,
      bookingFromStation || searchQuery.from,
      bookingToStation || searchQuery.to
    );
  }, [selectedTrain, bookingFromStation, bookingToStation, searchQuery.from, searchQuery.to]);

  const activeUnitFare = useMemo(() => {
    if (!selectedTrain || !activeClassInfo) return 0;
    return computeSegmentFare(
      activeClassInfo.fare,
      selectedTrain,
      activeSegment?.fromStation,
      activeSegment?.toStation
    );
  }, [selectedTrain, activeClassInfo, activeSegment]);

  const handleSearchAction = () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (searchQuery.date && !isDateWithinWindow(searchQuery.date)) {
      setFormError(
        isBn
          ? `অনুগ্রহ করে ${minDate} থেকে ${maxDate} (৭ দিনের মধ্যে) একটি যাত্রার তারিখ নির্বাচন করুন।`
          : `Please choose a journey date between ${minDate} and ${maxDate} (7-day window).`
      );
      return;
    }
    setFormError('');
    setSelectedTrain(null);
  };

  const handleSelectTrain = (
    train: TrainItem,
    clsCode?: Exclude<SeatClassCode, 'All Classes'>
  ) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const seg = resolveTrainSegment(train, searchQuery.from, searchQuery.to);
    setSelectedTrain(train);
    setBookingFromStation(seg.fromStation);
    setBookingToStation(seg.toStation);
    setSelectedClass(clsCode ?? train.classes[0]?.code ?? 'S_CHAIR');
    setSelectedCoach('KA');
    setSelectedSeats([]);
    setActiveHold(null);
    setCheckoutStep('seats');
    setFormError('');
    setConfirmedBooking(null);
  };

  const maxSeatsAllowed = systemSettings.maxTicketsPerBooking;

  const toggleSeat = (seatLabel: string) => {
    setFormError('');
    setSelectedSeats((prev) => {
      if (prev.includes(seatLabel)) {
        return prev.filter((s) => s !== seatLabel);
      }
      if (prev.length >= maxSeatsAllowed) {
        setFormError(
          isBn
            ? `একটি বুকিংয়ে সর্বোচ্চ ${maxSeatsAllowed}টি আসন নির্বাচন করা যাবে।`
            : `Maximum ${maxSeatsAllowed} seats can be booked in a single booking.`
        );
        return prev;
      }
      return [...prev, seatLabel];
    });
  };

  const handleLockSeatsAndContinue = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!selectedTrain || !activeClassInfo) return;

    const advDays = systemSettings.advanceBookingDays;
    const validDate = isDateWithinWindow(searchQuery.date, advDays) ? searchQuery.date : minDate;
    if (searchQuery.date && !isDateWithinWindow(searchQuery.date, advDays)) {
      setFormError(
        isBn
          ? `যাত্রার তারিখ আজ (${minDate}) থেকে +${advDays} দিন (${maxDate})-এর মধ্যে হতে হবে।`
          : `Date must be within Today (${minDate}) and +${advDays} Days (${maxDate}).`
      );
      return;
    }

    const schema = z
      .array(z.string())
      .min(1, isBn ? 'কমপক্ষে ১টি আসন নির্বাচন করুন।' : 'Select at least 1 seat.')
      .max(
        maxSeatsAllowed,
        isBn
          ? `সর্বোচ্চ ${maxSeatsAllowed}টি আসন নির্বাচন করা যাবে।`
          : `Max ${maxSeatsAllowed} seats allowed.`
      );
    const parsed = schema.safeParse(selectedSeats);
    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ||
          (isBn ? `১ থেকে ${maxSeatsAllowed}টি আসন নির্বাচন করুন।` : `Select 1 to ${maxSeatsAllowed} seats.`)
      );
      return;
    }

    setFormError('');
    try {
      const res = await apiFetch<{ hold: SeatHold }>(
        '/api/holds',
        {
          method: 'POST',
          body: JSON.stringify({
            trainId: selectedTrain.id,
            date: validDate,
            seatClass: activeClassInfo.code,
            coach: selectedCoach,
            seats: selectedSeats,
          }),
        },
        currentUser.token
      );
      setActiveHold(res.hold);
      setCheckoutStep('passengers');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isBn
          ? 'নির্বাচিত আসন লক করা যায়নি।'
          : 'Unable to lock selected seats.'
      );
    }
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    for (let i = 0; i < passengerForms.length; i++) {
      const p = passengerForms[i];
      if (!p.name.trim() || p.name.trim().length < 2) {
        setFormError(
          isBn
            ? `অনুগ্রহ করে যাত্রী ${i + 1} (আসন ${p.seat})-এর পূর্ণ নাম লিখুন।`
            : `Please enter full name for Passenger ${i + 1} (Seat ${p.seat}).`
        );
        return;
      }
      if (!isValidBdPhone(p.phone)) {
        setFormError(
          isBn
            ? `যাত্রী ${i + 1} (আসন ${p.seat})-এর জন্য সঠিক বাংলাদেশি মোবাইল নম্বর (01XXXXXXXXX) দিন।`
            : `Enter a valid BD mobile number (01XXXXXXXXX) for Passenger ${i + 1} (Seat ${p.seat}).`
        );
        return;
      }
    }

    if (!nidOrPassport.trim() || nidOrPassport.trim().length < 4) {
      setFormError(
        isBn
          ? 'অনুগ্রহ করে মূল এনআইডি বা পাসপোর্ট নম্বর লিখুন।'
          : 'Please enter your primary NID or Passport number.'
      );
      return;
    }

    setCheckoutStep('payment');
  };

  const handleExecutePayment = async (simulateFailure = false) => {
    if (!currentUser || !selectedTrain || !activeClassInfo) return;
    setFormError('');

    const acct = paymentAccountInput.trim();
    if (!simulateFailure) {
      if (paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'rocket') {
        if (!isValidBdPhone(acct)) {
          setFormError(
            isBn
              ? `সঠিক ১১ সংখ্যার ${paymentMethod.toUpperCase()} মোবাইল নম্বর দিন (01XXXXXXXXX)।`
              : `Enter a valid 11-digit ${paymentMethod.toUpperCase()} wallet mobile number (01XXXXXXXXX).`
          );
          return;
        }
      } else if (paymentMethod === 'netbanking') {
        if (acct.length < 5) {
          setFormError(
            isBn
              ? 'সঠিক ব্যাংক অ্যাকাউন্ট বা রেফারেন্স নম্বর দিন।'
              : 'Enter a valid bank account or IBAN reference number.'
          );
          return;
        }
      } else if (paymentMethod === 'card' && !stripeConfigured) {
        if (acct.replace(/\D/g, '').length < 4) {
          setFormError(
            isBn
              ? 'কার্ড নম্বর বা শেষ ৪ অঙ্ক দিন।'
              : 'Enter your card number or last 4 digits.'
          );
          return;
        }
      }
    }

    setIsProcessingPayment(true);

    const validDate = isDateWithinWindow(searchQuery.date, systemSettings.advanceBookingDays)
      ? searchQuery.date
      : minDate;

    try {
      // Step 1: Create initial booking record in 'pending payment' state
      const pendingRes = await apiFetch<{ booking: ConfirmedBooking }>(
        '/api/bookings',
        {
          method: 'POST',
          body: JSON.stringify({
            holdId: activeHold?.holdId,
            trainId: selectedTrain.id,
            fromStation: activeSegment?.fromStation,
            toStation: activeSegment?.toStation,
            date: validDate,
            seatClass: activeClassInfo.code,
            coach: selectedCoach,
            seats: selectedSeats,
            passengers: passengerForms,
            nidOrPassport: nidOrPassport.trim(),
            passengerEmail: passengerEmail.trim() || currentUser.email,
            paymentMethod,
          }),
        },
        currentUser.token
      );

      // Step 2: Execute payment checkout (Stripe Checkout Session or BD gateway settlement)
      const payRes = await apiFetch<{
        stripeMode?: boolean;
        checkoutUrl?: string;
        booking?: ConfirmedBooking;
      }>(
        '/api/payments/checkout',
        {
          method: 'POST',
          body: JSON.stringify({
            pnr: pendingRes.booking.pnr,
            paymentMethod,
            simulateFailure,
          }),
        },
        currentUser.token
      );

      if (payRes.stripeMode && payRes.checkoutUrl) {
        window.location.assign(payRes.checkoutUrl);
        return;
      }

      if (payRes.booking) {
        setConfirmedBooking(payRes.booking);
        setActiveHold(null);
        setCheckoutStep('seats');
        showToast(
          'success',
          isBn
            ? `টিকিট ${payRes.booking.pnr} সফলভাবে নিশ্চিত হয়েছে!`
            : `E-Ticket ${payRes.booking.pnr} confirmed successfully!`
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isBn
          ? 'পেমেন্ট প্রক্রিয়া ব্যর্থ হয়েছে।'
          : 'Payment processing failed.';
      setFormError(msg);
      showToast('error', msg);
      if (simulateFailure) {
        setActiveHold(null);
        setSelectedSeats([]);
        setCheckoutStep('seats');
      }
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const resetFilters = () => {
    onChangeSearch({
      from: '',
      to: '',
      date: minDate,
      seatClass: 'All Classes',
    });
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const isCoachSoldOut = activeClassInfo?.availableSeats === 0;

  return (
    <div className="bg-[#F7F5EE] min-h-screen">
      {/* Reservation Hero */}
      <section className="relative bg-[#062A18] text-white overflow-hidden pb-20 pt-12 sm:pt-16 sm:pb-24">
        <img
          src={IMAGES.sunriseExpress}
          alt="Bangladesh Railway express crossing a sunlit viaduct at sunrise"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, #062A18 0%, rgba(6,42,24,0.92) 48%, rgba(6,42,24,0.45) 100%)',
          }}
        />
        <div className="relative z-10 w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E4C28E] mb-3">
                <span className="w-8 h-[1.5px] bg-[#C8462E]" />
                <span>
                  {isBn
                    ? 'অফিশিয়াল ই-টিকিটিং পোর্টাল · ৭ দিনের অগ্রিম বুকিং'
                    : 'OFFICIAL E-TICKETING PORTAL · 7-DAY WINDOW'}
                </span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.05] tracking-tight">
                {isBn
                  ? 'বাংলাদেশ জুড়ে সর্বোচ্চ ৫টি আসন বুক করুন'
                  : 'Reserve Up to 5 Seats Across Bangladesh'}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
                {isBn
                  ? 'আজ থেকে আগামী ৭ দিনের মধ্যে তারিখ নির্বাচন করুন, ১০ মিনিটের লাইভ লকসহ আসন বাছাই করুন, যাত্রীদের তথ্য দিন এবং বিকাশ/নগদ/রকেট/কার্ডে পেমেন্ট করে QR PDF টিকিট ডাউনলোড করুন।'
                  : 'Select dates from today up to 7 days ahead, lock seats with a live 10-minute hold timer, enter per-seat passenger info, pay securely with bKash/Nagad/Rocket/Card, and download your QR PDF ticket.'}
              </p>

              <div className="mt-7 flex flex-wrap gap-2">
                {[
                  { from: 'Dhaka', to: 'Chattogram' },
                  { from: 'Dhaka', to: "Cox's Bazar" },
                  { from: 'Dhaka', to: 'Rajshahi' },
                  { from: 'Dhaka', to: 'Sylhet' },
                  { from: 'Dhaka', to: 'Dinajpur' },
                  { from: 'Dhaka', to: 'Benapole' },
                ].map((route) => (
                  <button
                    key={`${route.from}-${route.to}`}
                    type="button"
                    onClick={() => {
                      onChangeSearch({ ...searchQuery, from: route.from, to: route.to });
                      if (!currentUser) {
                        onRequireAuth();
                        return;
                      }
                      setSelectedTrain(null);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    {localizeStation(route.from, language)} → {localizeStation(route.to, language)}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-[#FAF9F4] text-[#0B3B24] rounded-2xl p-5 sm:p-6 shadow-2xl border border-[#E4C28E]/40 max-w-md lg:ml-auto">
                <div className="flex items-center justify-between pb-4 border-b border-dashed border-[#0B3B24]/20">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-[#B67B42]">
                      {isBn ? 'সক্রিয় বুকিং নীতিমালা' : 'Active Booking Rules'}
                    </span>
                    <h2 className="font-serif text-xl font-bold mt-0.5">
                      {isBn ? 'যাত্রী সুরক্ষা নির্দেশিকা' : 'Passenger Safeguards'}
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-[#0B3B24] text-white tabular-nums">
                    {isBn ? 'সর্বোচ্চ ৫' : 'MAX 5'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 py-4 text-xs">
                  <div>
                    <span className="text-[#6A7D72] block">
                      {isBn ? 'তারিখের সীমা' : 'Date Window'}
                    </span>
                    <span className="font-bold text-sm">
                      {isBn ? 'আজ → +৭ দিন' : 'Today → +7 Days'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6A7D72] block">
                      {isBn ? 'আসন লক' : 'Seat Hold'}
                    </span>
                    <span className="font-bold text-sm">
                      {isBn ? '১০ মিনিট লক' : '10 Min Lock'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6A7D72] block">
                      {isBn ? 'পেমেন্ট মাধ্যম' : 'Payment Gateways'}
                    </span>
                    <span className="font-bold text-sm">
                      {isBn ? 'বিকাশ / নগদ / কার্ড' : 'bKash / Nagad / Card'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6A7D72] block">
                      {isBn ? 'বোর্ডিং পাস' : 'Boarding Pass'}
                    </span>
                    <span className="font-bold text-sm">
                      {isBn ? 'QR ও তাৎক্ষণিক PDF' : 'QR + Instant PDF'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Embedded Booking Bar (triggers Auth on Search if unauthenticated) */}
      <div className="relative z-20 w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 -mt-10">
        <BookingBar
          language={language}
          query={searchQuery}
          onChange={onChangeSearch}
          onSearch={handleSearchAction}
        />

        {!currentUser && (
          <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <span className="inline-flex items-center gap-2 font-medium">
              <Lock className="w-4 h-4 text-[#0B5A34] shrink-0" />
              {isBn
                ? 'প্রস্থান, গন্তব্য, যাত্রার তারিখ ও শ্রেণি নির্বাচন করে "ট্রেন খুঁজুন" বাটনে ক্লিক করলে স্বয়ংক্রিয়ভাবে লগইন / অ্যাকাউন্ট তৈরির পেজে নিয়ে যাওয়া হবে।'
                : 'Select From, To, Journey Date & Class above and click Search Trains to continue to Login or Create Account (with Continue with Google).'}
            </span>
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-3.5 py-1.5 rounded-lg bg-[#062A18] text-white font-bold hover:bg-[#0B5A34] transition-colors cursor-pointer"
            >
              {isBn ? 'লগইন / অ্যাকাউন্ট তৈরি' : 'Login / Create Account'}
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <section className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {confirmedBooking ? (
          /* CONFIRMED E-TICKET BOARDING PASSES (1-5 INDIVIDUAL TICKETS + SINGLE COMBINED PDF) */
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="bg-white rounded-2xl shadow-md border border-[#0B5A34]/15 px-5 sm:px-7 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0B5A34] uppercase tracking-wider">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    {isBn
                      ? `ই-টিকিট নিশ্চিত হয়েছে · ${confirmedBooking.passengers.length}টি টিকিট`
                      : `E-Ticket Confirmed · ${confirmedBooking.passengers.length} Ticket${
                          confirmedBooking.passengers.length > 1 ? 's' : ''
                        } Issued`}
                  </span>
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#062A18] mt-1">
                  {isBn ? confirmedBooking.train.nameBn : confirmedBooking.train.name} (#
                  {confirmedBooking.train.number})
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A5D52]">
                  <span>
                    {isBn ? 'পিএনআর:' : 'PNR:'}{' '}
                    <strong className="font-mono text-[#062A18]">{confirmedBooking.pnr}</strong>
                  </span>
                  <span>
                    {isBn ? 'ট্রানজেকশন:' : 'TXN:'}{' '}
                    <strong className="font-mono text-[#062A18]">
                      {confirmedBooking.transactionId}
                    </strong>
                  </span>
                  <span>
                    {isBn ? 'মোট পরিশোধ:' : 'Total Paid:'}{' '}
                    <strong className="text-[#062A18] tabular-nums">
                      ৳{confirmedBooking.totalFare.toLocaleString()}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => downloadTicketPdf(confirmedBooking)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C8462E] hover:bg-[#B23B25] text-white text-sm font-bold transition-colors cursor-pointer shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>{isBn ? 'ডাউনলোড' : 'Download'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0B3B24]/25 text-sm font-semibold text-[#0B3B24] hover:bg-[#0B3B24]/5 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{isBn ? 'প্রিন্ট' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setSelectedTrain(null);
                    setSelectedSeats([]);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B3B24] text-white text-sm font-semibold hover:bg-[#082B1A] transition-colors cursor-pointer"
                >
                  <span>{isBn ? 'আরেকটি যাত্রা বুক করুন' : 'Book Another'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-6">
              {confirmedBooking.passengers.map((passenger, idx) => (
                <RailwayTicketCard
                  key={passenger.seat}
                  booking={confirmedBooking}
                  passenger={passenger}
                  ticketIndex={idx}
                  totalTickets={confirmedBooking.passengers.length}
                  qrDataUrl={qrDataUrl}
                  language={language}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: Available Trains List */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B3B24]">
                    {isBn
                      ? `উপলব্ধ ট্রেনসমূহ (${filteredTrains.length})`
                      : `Available Trains (${filteredTrains.length})`}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4A5D52] mt-0.5">
                    {searchQuery.from || searchQuery.to
                      ? isBn
                        ? `রুট প্রদর্শিত হচ্ছে ${
                            searchQuery.from ? localizeStation(searchQuery.from, language) : ''
                          } ${
                            searchQuery.to ? `→ ${localizeStation(searchQuery.to, language)}` : ''
                          }`
                        : `Showing routes ${searchQuery.from ? `from ${searchQuery.from}` : ''} ${
                            searchQuery.to ? `to ${searchQuery.to}` : ''
                          }`
                      : isBn
                      ? 'সকল নির্ধারিত আন্তঃনগর ও এক্সপ্রেস ট্রেন প্রদর্শিত হচ্ছে'
                      : 'Showing all scheduled intercity & express departures'}
                  </p>
                </div>
                {(searchQuery.from || searchQuery.to || searchQuery.seatClass !== 'All Classes') && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B24] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isBn ? 'সব ট্রেন দেখুন' : 'Show All Trains'}</span>
                  </button>
                )}
              </div>

              {filteredTrains.map((train) => {
                const isSelected = selectedTrain?.id === train.id;
                const cardSegment = resolveTrainSegment(train, searchQuery.from, searchQuery.to);
                return (
                  <div
                    key={train.id}
                    className={`bg-white rounded-2xl border transition-all overflow-hidden ${
                      isSelected
                        ? 'border-[#0B3B24] shadow-[0_12px_30px_rgba(11,59,36,0.12)]'
                        : 'border-[#0B3B24]/10 hover:border-[#0B3B24]/30 shadow-sm'
                    }`}
                  >
                    <div className="p-5 sm:p-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#0B3B24]/8">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#6A7D72]">
                            <span>
                              {isBn ? `ট্রেন #${train.number}` : `Train #${train.number}`}
                            </span>
                            <span>·</span>
                            <span>{localizeCategory(train.category, language)}</span>
                            <span>·</span>
                            <span className="text-emerald-700 font-semibold">
                              {isBn ? 'প্রতিদিন চালু (ছুটি নেই)' : 'Runs Daily (No Holiday)'}
                            </span>
                          </div>
                          <h3 className="font-serif text-xl font-bold text-[#0B3B24] mt-1">
                            {isBn ? train.nameBn : train.name}
                          </h3>
                          {!cardSegment.isFullRoute && (
                            <span className="inline-block text-[11px] text-[#6A7D72] mt-0.5">
                              {isBn ? 'মূল রুট:' : 'Full route:'}{' '}
                              {localizeStation(train.from, language)} →{' '}
                              {localizeStation(train.to, language)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-4 text-sm tabular-nums">
                          <div>
                            <span className="block font-bold text-[#0B3B24]">
                              {cardSegment.departureTime}
                            </span>
                            <span className="text-xs text-[#6A7D72]">
                              {localizeStation(cardSegment.fromStation, language)}
                            </span>
                          </div>
                          <div className="flex flex-col items-center px-2">
                            <span className="text-[11px] text-[#6A7D72] inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {cardSegment.isFullRoute
                                ? train.duration
                                : `${cardSegment.segmentKm} km`}
                            </span>
                            <div className="w-16 h-[1.5px] bg-[#0B3B24]/25 my-1 relative">
                              <span className="absolute right-0 -top-[3px] w-2 h-2 rounded-full bg-[#0B3B24]" />
                            </div>
                          </div>
                          <div>
                            <span className="block font-bold text-[#0B3B24]">
                              {cardSegment.arrivalTime}
                            </span>
                            <span className="text-xs text-[#6A7D72]">
                              {localizeStation(cardSegment.toStation, language)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {train.classes.map((cls) => {
                          const activeCls = isSelected && selectedClass === cls.code;
                          const soldOut = cls.availableSeats <= 0;
                          const segFare = computeSegmentFare(
                            cls.fare,
                            train,
                            cardSegment.fromStation,
                            cardSegment.toStation
                          );
                          return (
                            <button
                              key={cls.code}
                              type="button"
                              onClick={() => handleSelectTrain(train, cls.code)}
                              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                activeCls
                                  ? 'bg-[#0B3B24] text-white border-[#0B3B24]'
                                  : soldOut
                                  ? 'bg-red-50/70 text-[#9B2C2C] border-red-200'
                                  : 'bg-[#F7F5EE]/70 text-[#0B3B24] border-[#0B3B24]/12 hover:border-[#0B3B24]/40'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-semibold opacity-85 truncate">
                                  {classLabel(cls.code)}
                                </span>
                                {soldOut && (
                                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#C8462E] text-white shrink-0">
                                    {isBn ? 'বিক্রিত' : 'Sold Out'}
                                  </span>
                                )}
                              </div>
                              <span className="block font-serif text-lg font-bold tabular-nums mt-0.5">
                                ৳{segFare}
                              </span>
                              <span
                                className={`block text-[11px] mt-1 tabular-nums ${
                                  activeCls ? 'text-white/80' : 'text-[#4A5D52]'
                                }`}
                              >
                                {soldOut
                                  ? isBn
                                    ? 'অন্য কোচ দেখুন'
                                    : 'Try alt coach'
                                  : isBn
                                  ? `${cls.availableSeats}টি আসন বাকি`
                                  : `${cls.availableSeats} seats left`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* RIGHT COLUMN: Multi-Step Seat Hold -> Passenger Details -> Payment */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              {!selectedTrain ? (
                <div className="bg-white rounded-2xl p-7 border border-[#0B3B24]/10 shadow-sm text-center">
                  <div className="w-12 h-12 rounded-full bg-[#0B3B24]/8 text-[#0B3B24] flex items-center justify-center mx-auto mb-4">
                    <Train className="w-6 h-6" />
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#0B3B24]">
                    {isBn ? 'একটি ট্রেন ও শ্রেণি নির্বাচন করুন' : 'Select a Train & Class'}
                  </h3>
                  <p className="text-sm text-[#4A5D52] mt-2 leading-relaxed">
                    {isBn
                      ? 'বাম পাশ থেকে যেকোনো ট্রেন ও কোচ শ্রেণি নির্বাচন করে ইন্টারেক্টিভ আসন ম্যাপ (সর্বোচ্চ ৫টি আসন) এবং ১০ মিনিটের আসন লক টাইমার চালু করুন।'
                      : 'Choose any train and cabin class on the left to open the interactive coach seat map (max 5 seats) and 10-minute seat hold timer.'}
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-6 border border-[#0B3B24]/15 shadow-lg space-y-5">
                  {/* Top Header + Active Hold Countdown */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#0B3B24]/10">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B67B42]">
                        {checkoutStep === 'seats'
                          ? isBn
                            ? 'ধাপ ১ · কোচের আসন নির্বাচন'
                            : 'Step 1 · Coach Seat Selection'
                          : checkoutStep === 'passengers'
                          ? isBn
                            ? 'ধাপ ২ · যাত্রীর তথ্য'
                            : 'Step 2 · Passenger Details'
                          : isBn
                          ? 'ধাপ ৩ · পেমেন্ট'
                          : 'Step 3 · Payment'}
                      </span>
                      <h3 className="font-serif text-xl font-bold text-[#0B3B24]">
                        {isBn ? selectedTrain.nameBn : selectedTrain.name}
                      </h3>
                      <p className="text-xs text-[#4A5D52]">
                        {classLabel(selectedClass)} · {isBn ? 'কোচ' : 'Coach'}{' '}
                        {coachDisplay(selectedCoach)} · ৳{activeUnitFare}/
                        {isBn ? 'আসন' : 'seat'}
                      </p>
                      {activeSegment && (
                        <p className="text-[11px] font-semibold text-[#0B3B24] mt-1 tabular-nums">
                          {localizeStation(activeSegment.fromStation, language)} (
                          {activeSegment.departureTime}) →{' '}
                          {localizeStation(activeSegment.toStation, language)} (
                          {activeSegment.arrivalTime})
                        </p>
                      )}
                    </div>

                    {activeHold ? (
                      <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 flex items-center gap-1.5 text-xs font-bold tabular-nums shrink-0">
                        <Timer className="w-3.5 h-3.5 text-[#C8462E]" />
                        <span>
                          {isBn ? 'লক' : 'Hold'} {formatTimer(holdSecondsLeft)}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 bg-[#F7F5EE] p-1 rounded-lg">
                        {COACHES.map((coach) => (
                          <button
                            key={coach}
                            type="button"
                            onClick={() => {
                              setSelectedCoach(coach);
                              setSelectedSeats([]);
                              setFormError('');
                            }}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                              selectedCoach === coach
                                ? 'bg-[#0B3B24] text-white'
                                : 'text-[#4A5D52] hover:text-[#0B3B24]'
                            }`}
                          >
                            {isBn ? COACH_LABELS_BN[coach] || coach : coach}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Boarding & Destination Stop Selector for this Journey */}
                  {selectedTrain.stops && selectedTrain.stops.length >= 2 && checkoutStep === 'seats' && !activeHold && (
                    <div className="grid grid-cols-2 gap-2.5 bg-[#FAF9F4] p-3 rounded-xl border border-[#0B3B24]/10 text-xs">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6A7D72] mb-1">
                          {isBn ? 'বোর্ডিং স্টেশন' : 'Boarding From'}
                        </label>
                        <select
                          value={activeSegment?.fromStation || selectedTrain.stops[0].station}
                          onChange={(e) => {
                            const nextFrom = e.target.value;
                            const stops = selectedTrain.stops;
                            const nextFromIdx = stops.findIndex((s) => s.station === nextFrom);
                            const currToIdx = stops.findIndex(
                              (s) => s.station === (activeSegment?.toStation || bookingToStation)
                            );
                            setBookingFromStation(nextFrom);
                            if (currToIdx <= nextFromIdx && nextFromIdx + 1 < stops.length) {
                              setBookingToStation(stops[stops.length - 1].station);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#0B3B24]/20 font-semibold text-[#0B3B24]"
                        >
                          {selectedTrain.stops.slice(0, -1).map((stop) => (
                            <option key={stop.station} value={stop.station}>
                              {localizeStation(stop.station, language)} ({stop.departure})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6A7D72] mb-1">
                          {isBn ? 'গন্তব্য স্টেশন' : 'Destination To'}
                        </label>
                        <select
                          value={
                            activeSegment?.toStation ||
                            selectedTrain.stops[selectedTrain.stops.length - 1].station
                          }
                          onChange={(e) => setBookingToStation(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#0B3B24]/20 font-semibold text-[#0B3B24]"
                        >
                          {selectedTrain.stops
                            .filter((_, idx) => {
                              const fromIdx = selectedTrain.stops.findIndex(
                                (s) => s.station === (activeSegment?.fromStation || bookingFromStation)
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

                  {/* STEP 1: SEAT SELECTION */}
                  {checkoutStep === 'seats' && (
                    <>
                      {isCoachSoldOut ? (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 space-y-2.5">
                          <div className="flex items-center gap-2 font-bold text-[#C8462E]">
                            <AlertTriangle className="w-4 h-4" />
                            <span>
                              {isBn
                                ? `কোচ ${coachDisplay(selectedCoach)} এই মুহূর্তে পূর্ণ হয়ে গেছে`
                                : `Coach ${selectedCoach} is Currently Sold Out`}
                            </span>
                          </div>
                          <p>
                            {isBn
                              ? 'তাৎক্ষণিক নিশ্চিত আসনের জন্য কোচ খ (KHA) / গ (GA) অথবা শোভন চেয়ার নির্বাচন করুন।'
                              : 'Try switching to Coach KHA / GA or selecting Shovon Chair (S_CHAIR) for immediate confirmed seats.'}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedCoach('KHA')}
                              className="px-3 py-1.5 rounded-lg bg-[#062A18] text-white font-semibold cursor-pointer"
                            >
                              {isBn ? 'কোচ খ-তে যান' : 'Switch to Coach KHA'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const alt = selectedTrain.classes.find(
                                  (c) => c.availableSeats > 0
                                );
                                if (alt) setSelectedClass(alt.code);
                                setSelectedCoach('KA');
                              }}
                              className="px-3 py-1.5 rounded-lg border border-[#0B3B24]/25 font-semibold cursor-pointer"
                            >
                              {isBn ? 'বিকল্প শ্রেণি দেখুন' : 'Alternative Class'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-[11px] text-[#4A5D52]">
                            <div className="flex items-center gap-3">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-3 h-3 rounded border border-[#0B3B24]/30 bg-[#F7F5EE]" />
                                {isBn ? 'খালি' : 'Free'}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-3 h-3 rounded bg-[#0B3B24]" />
                                {isBn ? 'নির্বাচিত' : 'Selected'}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-3 h-3 rounded bg-[#D7D4C8]" />
                                {isBn ? 'বুকড' : 'Booked'}
                              </span>
                            </div>
                            <span className="font-bold text-[#0B3B24] tabular-nums">
                              {isBn
                                ? `নির্বাচিত: ${selectedSeats.length} / ৫`
                                : `Selected: ${selectedSeats.length} / 5`}
                            </span>
                          </div>

                          <div className="bg-[#F7F5EE] rounded-xl p-3.5 border border-[#0B3B24]/10">
                            <div className="grid grid-cols-5 gap-2 text-center">
                              {Array.from({ length: 8 }).map((_, rowIdx) => {
                                const base = rowIdx * 4 + 1;
                                return [0, 1, 'aisle', 2, 3].map((col, cIdx) => {
                                  if (col === 'aisle') {
                                    return (
                                      <div
                                        key={`aisle-${rowIdx}-${cIdx}`}
                                        className="flex items-center justify-center text-[10px] text-[#6A7D72]/70 font-mono"
                                      >
                                        {rowIdx + 1}
                                      </div>
                                    );
                                  }
                                  const seatNum = base + (col as number);
                                  const seatLabel = `${selectedCoach}-${seatNum}`;
                                  const isBooked = serverOccupied.includes(seatLabel);
                                  const isPicked = selectedSeats.includes(seatLabel);

                                  return (
                                    <button
                                      key={seatLabel}
                                      type="button"
                                      disabled={isBooked}
                                      onClick={() => toggleSeat(seatLabel)}
                                      className={`h-8 rounded-md text-[11px] font-semibold tabular-nums transition-all ${
                                        isBooked
                                          ? 'bg-[#D7D4C8] text-[#7D857E] cursor-not-allowed'
                                          : isPicked
                                          ? 'bg-[#0B3B24] text-white shadow-sm cursor-pointer'
                                          : 'bg-white text-[#0B3B24] border border-[#0B3B24]/20 hover:border-[#0B3B24] cursor-pointer'
                                      }`}
                                    >
                                      {seatNum}
                                    </button>
                                  );
                                });
                              })}
                            </div>
                          </div>
                        </>
                      )}

                      {formError && (
                        <p className="text-xs font-medium text-[#9B2C2C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
                          {formError}
                        </p>
                      )}

                      <div className="pt-3 border-t border-[#0B3B24]/10 flex items-center justify-between">
                        <div>
                          <span className="block text-[11px] text-[#6A7D72]">
                            {isBn
                              ? `মোট (${selectedSeats.length}টি আসন + প্রতি আসনে ৳২০ ফি)`
                              : `Total (${selectedSeats.length} seat${
                                  selectedSeats.length === 1 ? '' : 's'
                                } + ৳20/seat fee)`}
                          </span>
                          <span className="font-serif text-2xl font-bold text-[#0B3B24] tabular-nums">
                            ৳
                            {((activeUnitFare + 20) * selectedSeats.length).toLocaleString()}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={selectedSeats.length === 0 || isCoachSoldOut}
                          onClick={handleLockSeatsAndContinue}
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0B3B24] hover:bg-[#082B1A] disabled:opacity-45 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                          <span>{isBn ? 'লক করুন ও এগিয়ে যান' : 'Hold & Continue'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}

                  {/* STEP 2: PER-SEAT PASSENGER DETAILS */}
                  {checkoutStep === 'passengers' && (
                    <form onSubmit={handleProceedToPayment} className="space-y-4">
                      {currentUser?.coTravelers && currentUser.coTravelers.length > 0 && (
                        <div className="rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/10 p-3">
                          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#4A5D52] flex items-center gap-1.5 mb-2">
                            <Users className="w-3.5 h-3.5 text-[#C8462E]" />
                            {isBn ? 'সংরক্ষিত সহযাত্রী দ্রুত পূরণ' : 'Quick-Fill Saved Co-Travelers'}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {currentUser.coTravelers.map((ct) => (
                              <button
                                key={ct.id}
                                type="button"
                                onClick={() => {
                                  const emptyIdx = passengerForms.findIndex((p) => !p.name.trim());
                                  const targetIdx =
                                    emptyIdx >= 0 ? emptyIdx : passengerForms.length - 1;
                                  if (targetIdx < 0) return;
                                  setPassengerForms((prev) =>
                                    prev.map((row, idx) =>
                                      idx === targetIdx
                                        ? {
                                            ...row,
                                            name: ct.name,
                                            phone: ct.phone,
                                            age: ct.age || '',
                                            gender: ct.gender || 'Male',
                                          }
                                        : row
                                    )
                                  );
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white border border-[#0B3B24]/15 text-[11px] font-semibold text-[#062A18] hover:border-[#062A18] cursor-pointer"
                              >
                                + {ct.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="max-h-72 overflow-y-auto space-y-3 pr-1">
                        {passengerForms.map((p, idx) => (
                          <div
                            key={p.seat}
                            className="rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/12 p-3 space-y-2.5"
                          >
                            <div className="flex items-center justify-between text-xs font-bold text-[#062A18]">
                              <span className="inline-flex items-center gap-1.5">
                                <UserCheck className="w-3.5 h-3.5 text-[#C8462E]" />
                                {isBn
                                  ? `যাত্রী ${idx + 1} · আসন ${p.seat}`
                                  : `Passenger ${idx + 1} · Seat ${p.seat}`}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                required
                                placeholder={isBn ? 'পূর্ণ নাম *' : 'Full Name *'}
                                value={p.name}
                                onChange={(e) =>
                                  setPassengerForms((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx ? { ...row, name: e.target.value } : row
                                    )
                                  )
                                }
                                className="px-3 py-2 rounded-lg bg-white border border-[#0B3B24]/20 text-xs text-[#062A18] focus:outline-none focus:border-[#062A18]"
                              />
                              <input
                                type="tel"
                                required
                                placeholder={
                                  isBn ? 'মোবাইল (01XXXXXXXXX) *' : 'BD Mobile (01XXXXXXXXX) *'
                                }
                                value={p.phone}
                                onChange={(e) =>
                                  setPassengerForms((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx ? { ...row, phone: e.target.value } : row
                                    )
                                  )
                                }
                                className="px-3 py-2 rounded-lg bg-white border border-[#0B3B24]/20 text-xs text-[#062A18] focus:outline-none focus:border-[#062A18]"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                min={1}
                                max={110}
                                placeholder={isBn ? 'বয়স (ঐচ্ছিক)' : 'Age (optional)'}
                                value={p.age || ''}
                                onChange={(e) =>
                                  setPassengerForms((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx ? { ...row, age: e.target.value } : row
                                    )
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-white border border-[#0B3B24]/18 text-xs text-[#062A18] focus:outline-none"
                              />
                              <select
                                value={p.gender || 'Male'}
                                onChange={(e) =>
                                  setPassengerForms((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx
                                        ? {
                                            ...row,
                                            gender: e.target.value as 'Male' | 'Female' | 'Other',
                                          }
                                        : row
                                    )
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-white border border-[#0B3B24]/18 text-xs text-[#062A18] focus:outline-none"
                              >
                                <option value="Male">{isBn ? 'পুরুষ' : 'Male'}</option>
                                <option value="Female">{isBn ? 'নারী' : 'Female'}</option>
                                <option value="Other">{isBn ? 'অন্যান্য' : 'Other'}</option>
                              </select>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          placeholder={
                            isBn ? 'মূল এনআইডি / পাসপোর্ট নম্বর *' : 'Primary NID / Passport *'
                          }
                          value={nidOrPassport}
                          onChange={(e) => setNidOrPassport(e.target.value)}
                          className="px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 text-xs text-[#062A18] focus:outline-none focus:border-[#062A18]"
                        />
                        <input
                          type="email"
                          placeholder={isBn ? 'PDF টিকিটের জন্য ইমেইল' : 'Email for PDF Ticket'}
                          value={passengerEmail}
                          onChange={(e) => setPassengerEmail(e.target.value)}
                          className="px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 text-xs text-[#062A18] focus:outline-none focus:border-[#062A18]"
                        />
                      </div>

                      {formError && (
                        <p className="text-xs font-medium text-[#9B2C2C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
                          {formError}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#0B3B24]/10">
                        <button
                          type="button"
                          onClick={() => setCheckoutStep('seats')}
                          className="px-4 py-2.5 rounded-xl border border-[#0B3B24]/20 text-xs font-bold text-[#062A18] cursor-pointer"
                        >
                          {isBn ? 'আসন নির্বাচনে ফিরুন' : 'Back to Seats'}
                        </button>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C8462E] hover:bg-[#B23B25] text-white text-xs sm:text-sm font-bold cursor-pointer"
                        >
                          <span>
                            {isBn ? 'পেমেন্টে এগিয়ে যান' : 'Proceed to Payment'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </form>
                  )}

                  {/* STEP 3: BANGLADESH PAYMENT GATEWAYS */}
                  {checkoutStep === 'payment' && (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/12 p-3 text-xs flex items-center justify-between">
                        <span className="text-[#4A5D52]">
                          {isBn ? 'পরিশোধযোগ্য পরিমাণ (ফি সহ):' : 'Payable Amount (incl. fee):'}
                        </span>
                        <span className="font-serif text-xl font-bold text-[#062A18] tabular-nums">
                          ৳{((activeUnitFare + 20) * selectedSeats.length).toLocaleString()}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {PAYMENT_OPTIONS.map((opt) => {
                          const active = paymentMethod === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setPaymentMethod(opt.id)}
                              className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#062A18] text-white border-[#062A18]'
                                  : 'bg-white text-[#062A18] border-[#0B3B24]/15 hover:border-[#0B3B24]'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <span
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                                  style={{ backgroundColor: opt.accent }}
                                >
                                  {opt.id === 'card' ? (
                                    <CreditCard className="w-4 h-4" />
                                  ) : opt.id === 'netbanking' ? (
                                    <Building2 className="w-4 h-4" />
                                  ) : (
                                    <Smartphone className="w-4 h-4" />
                                  )}
                                </span>
                                <div>
                                  <span className="block text-xs font-bold">
                                    {isBn ? opt.labelBn : opt.label}
                                  </span>
                                  <span
                                    className={`block text-[10.5px] ${
                                      active ? 'text-white/75' : 'text-[#6A7D72]'
                                    }`}
                                  >
                                    {isBn ? opt.subBn : opt.sub}
                                  </span>
                                </div>
                              </div>
                              {active && <CheckCircle2 className="w-4 h-4 text-[#E4C28E]" />}
                            </button>
                          );
                        })}
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4A5D52] mb-1">
                          {paymentMethod === 'card'
                            ? isBn
                              ? 'কার্ড নম্বর / শেষ ৪ অঙ্ক'
                              : 'Card Number / Last 4 Digits'
                            : paymentMethod === 'netbanking'
                            ? isBn
                              ? 'ব্যাংক অ্যাকাউন্ট / রেফারেন্স নম্বর'
                              : 'Bank Account / Reference Number'
                            : isBn
                            ? `${
                                paymentMethod === 'bkash'
                                  ? 'বিকাশ'
                                  : paymentMethod === 'nagad'
                                  ? 'নগদ'
                                  : 'রকেট'
                              } মোবাইল ওয়ালেট নম্বর`
                            : `${paymentMethod.toUpperCase()} Wallet Mobile Number`}
                        </label>
                        <input
                          type="text"
                          value={paymentAccountInput}
                          onChange={(e) => setPaymentAccountInput(e.target.value)}
                          placeholder={
                            paymentMethod === 'card'
                              ? '4532 •••• •••• 4242'
                              : paymentMethod === 'netbanking'
                              ? isBn
                                ? 'ব্যাংক অ্যাকাউন্ট নম্বর'
                                : 'Account / IBAN Number'
                              : '017XXXXXXXX'
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 text-xs text-[#062A18] focus:outline-none focus:border-[#062A18]"
                        />
                      </div>

                      {formError && (
                        <p className="text-xs font-medium text-[#9B2C2C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
                          {formError}
                        </p>
                      )}

                      <div className="space-y-2 pt-2 border-t border-[#0B3B24]/10">
                        <button
                          type="button"
                          disabled={isProcessingPayment}
                          onClick={() => handleExecutePayment(false)}
                          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0B3B24] hover:bg-[#082B1A] text-white text-sm font-bold cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4 text-[#E4C28E]" />
                          <span>
                            {isProcessingPayment
                              ? isBn
                                ? 'পেমেন্ট যাচাই হচ্ছে...'
                                : 'Processing Payment...'
                              : isBn
                              ? `পেমেন্ট সম্পন্ন করুন ও টিকিট নিশ্চিত করুন (${paymentMethod.toUpperCase()})`
                              : `Pay & Confirm Ticket (${paymentMethod.toUpperCase()})`}
                          </span>
                        </button>

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setCheckoutStep('passengers')}
                            className="px-3.5 py-2 rounded-lg border border-[#0B3B24]/20 text-[11px] font-semibold text-[#062A18] cursor-pointer"
                          >
                            {isBn ? 'যাত্রীর তথ্য সম্পাদনা' : 'Edit Passengers'}
                          </button>
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#6A7D72]">
                            <Lock className="w-3 h-3 text-[#0B5A34]" />
                            {isBn ? 'সুরক্ষিত ২৫৬-বিট পেমেন্ট গেটওয়ে' : '256-bit Encrypted Checkout'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
