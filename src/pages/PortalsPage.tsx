import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bell,
  Download,
  LifeBuoy,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useToast } from '../components/ToastProvider';
import { localizeStation } from '../data/railwayData';
import {
  AppNotification,
  ConfirmedBooking,
  CoTraveler,
  JourneyStatus,
  Language,
  PassengerUser,
  SystemSettings,
} from '../types';
import { apiFetch, isValidBdPhone } from '../utils/bookingUtils';
import { downloadTicketPdf } from '../utils/pdfTicket';

export type PortalTab = 'passenger' | 'pnr' | 'helpline';

interface PortalsPageProps {
  language: Language;
  currentUser: PassengerUser | null;
  onUpdateUser: (next: PassengerUser) => void;
  onGoToLogin: () => void;
  forcedTab?: PortalTab;
}

const STATUS_BN_MAP: Record<JourneyStatus, string> = {
  'On Time': 'সময়মতো চলছে',
  Boarding: 'বোর্ডিং চলছে',
  Departed: 'ছেড়ে গেছে',
  Delayed: 'বিলম্বিত',
  Arrived: 'পৌঁছেছে',
};

export function PortalsPage({
  language,
  currentUser,
  onUpdateUser,
  onGoToLogin,
  forcedTab,
}: PortalsPageProps) {
  const isBn = language === 'bn';
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const activeSection = searchParams.get('section') || 'all';

  const defaultTab: PortalTab = forcedTab || (currentUser ? 'passenger' : 'pnr');

  const [tab, setTab] = useState<PortalTab>(defaultTab);
  const [loadingPortal, setLoadingPortal] = useState(false);
  const [myBookings, setMyBookings] = useState<ConfirmedBooking[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [coTravelers, setCoTravelers] = useState<CoTraveler[]>(currentUser?.coTravelers || []);
  const [ctName, setCtName] = useState('');
  const [ctPhone, setCtPhone] = useState('');
  const [ctAge, setCtAge] = useState('');

  // Profile Edit State
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phone || '');
  const [profileDivision, setProfileDivision] = useState(currentUser?.division || 'Dhaka');
  const [savingProfile, setSavingProfile] = useState(false);

  // PNR Lookup
  const [pnrQuery, setPnrQuery] = useState('BR-788412');
  const [pnrPhone, setPnrPhone] = useState('');
  const [pnrResult, setPnrResult] = useState<{
    booking: ConfirmedBooking;
    liveStatus: string;
  } | null>(null);
  const [pnrError, setPnrError] = useState('');
  const [refundPercentage, setRefundPercentage] = useState<number>(85);

  useEffect(() => {
    if (forcedTab) {
      setTab(forcedTab);
    }
  }, [forcedTab]);

  useEffect(() => {
    apiFetch<{ settings?: SystemSettings }>('/api/meta')
      .then((res) => {
        if (typeof res.settings?.refundPercentage === 'number') {
          setRefundPercentage(res.settings.refundPercentage);
        }
      })
      .catch(() => {
        // Keep default 85% if offline
      });
  }, []);

  const loadPassengerData = useCallback(async () => {
    if (!currentUser) return;
    setLoadingPortal(true);
    try {
      const [bookingsRes, profileRes] = await Promise.all([
        apiFetch<{ bookings: ConfirmedBooking[] }>('/api/bookings/mine', {}, currentUser.token),
        apiFetch<{ user: PassengerUser; notifications: AppNotification[] }>(
          '/api/profile/me',
          {},
          currentUser.token
        ),
      ]);
      setMyBookings(bookingsRes.bookings || []);
      setNotifications(profileRes.notifications || []);
      if (profileRes.user?.coTravelers) {
        setCoTravelers(profileRes.user.coTravelers);
      }
      if (profileRes.user) {
        setProfileName(profileRes.user.name);
        setProfilePhone(profileRes.user.phone || '');
        setProfileDivision(profileRes.user.division || 'Dhaka');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load passenger portal data.';
      console.error('loadPassengerData error:', err);
      showToast('error', msg);
    } finally {
      setLoadingPortal(false);
    }
  }, [currentUser, showToast]);

  useEffect(() => {
    loadPassengerData();
  }, [loadPassengerData]);

  const handleCancelTicket = async (pnr: string) => {
    if (!currentUser) return;
    try {
      await apiFetch<{ booking: ConfirmedBooking }>(
        `/api/bookings/${pnr}/cancel`,
        { method: 'POST' },
        currentUser.token
      );
      showToast(
        'success',
        isBn ? `টিকিট ${pnr} বাতিল ও রিফান্ড সম্পন্ন হয়েছে।` : `Ticket ${pnr} cancelled and refunded.`
      );
      await loadPassengerData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to cancel ticket.';
      showToast('error', msg);
    }
  };

  const handleAddCoTraveler = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !ctName.trim() || !isValidBdPhone(ctPhone)) {
      showToast(
        'error',
        isBn ? 'সঠিক নাম ও ১১ সংখ্যার মোবাইল নম্বর দিন।' : 'Enter a valid name and 11-digit BD mobile number.'
      );
      return;
    }
    try {
      const res = await apiFetch<{ coTravelers: CoTraveler[] }>(
        '/api/profile/co-travelers',
        {
          method: 'POST',
          body: JSON.stringify({ name: ctName.trim(), phone: ctPhone.trim(), age: ctAge.trim() }),
        },
        currentUser.token
      );
      setCoTravelers(res.coTravelers);
      onUpdateUser({ ...currentUser, coTravelers: res.coTravelers });
      setCtName('');
      setCtPhone('');
      setCtAge('');
      showToast('success', isBn ? 'সহযাত্রী সংরক্ষিত হয়েছে।' : 'Co-traveler saved.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save co-traveler.');
    }
  };

  const handleDeleteCoTraveler = async (id: string) => {
    if (!currentUser) return;
    try {
      const res = await apiFetch<{ coTravelers: CoTraveler[] }>(
        `/api/profile/co-travelers/${id}`,
        { method: 'DELETE' },
        currentUser.token
      );
      setCoTravelers(res.coTravelers);
      onUpdateUser({ ...currentUser, coTravelers: res.coTravelers });
      showToast('info', isBn ? 'সহযাত্রী তালিকা থেকে মুছে ফেলা হয়েছে।' : 'Co-traveler removed.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to remove co-traveler.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (profileName.trim().length < 2) {
      showToast('error', isBn ? 'সঠিক নাম লিখুন।' : 'Enter a valid full name.');
      return;
    }
    if (profilePhone.trim() && !isValidBdPhone(profilePhone.trim())) {
      showToast(
        'error',
        isBn ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।' : 'Enter a valid 11-digit BD mobile number.'
      );
      return;
    }
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: PassengerUser }>(
        '/api/profile/me',
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: profileName.trim(),
            phone: profilePhone.trim(),
            division: profileDivision,
          }),
        },
        currentUser.token
      );
      onUpdateUser({ ...res.user, token: currentUser.token });
      setEditingProfile(false);
      showToast('success', isBn ? 'প্রোফাইল তথ্য হালনাগাদ হয়েছে।' : 'Profile updated successfully.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLookupPnr = async (e: React.FormEvent) => {
    e.preventDefault();
    setPnrError('');
    setPnrResult(null);
    if (!pnrQuery.trim()) return;
    try {
      const qs = pnrPhone.trim() ? `?phone=${encodeURIComponent(pnrPhone.trim())}` : '';
      const res = await apiFetch<{ booking: ConfirmedBooking; liveStatus: string }>(
        `/api/pnr/${encodeURIComponent(pnrQuery.trim())}${qs}`
      );
      setPnrResult(res);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : isBn ? 'পিএনআর খুঁজে পাওয়া যায়নি।' : 'PNR not found.';
      setPnrError(msg);
      showToast('error', msg);
    }
  };

  return (
    <div className="bg-[#F7F5EE] min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-[1880px] mx-auto space-y-6">
        {/* Top Passenger Portal Header */}
        <div className="bg-[#062A18] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E4C28E]">
              {isBn
                ? 'বাংলাদেশ রেলওয়ে যাত্রী সেবা ও ই-টিকিট পোর্টাল'
                : 'BANGLADESH RAILWAY PASSENGER E-TICKETS'}
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold mt-1">
              {currentUser
                ? isBn
                  ? `${currentUser.name} · যাত্রী পোর্টাল`
                  : `${currentUser.name} · Passenger Portal`
                : isBn
                ? 'পিএনআর যাচাই ও রেলওয়ে হেল্পলাইন'
                : 'PNR Lookup & Railway Helpline'}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {currentUser && (
              <button
                type="button"
                onClick={() => setTab('passenger')}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  tab === 'passenger'
                    ? 'bg-[#C8462E] text-white'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {isBn ? 'আমার বুকিং ও প্রোফাইল' : 'My Bookings & Profile'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('pnr')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                tab === 'pnr'
                  ? 'bg-[#C8462E] text-white'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {isBn ? 'পিএনআর স্ট্যাটাস চেকার' : 'PNR Status Checker'}
            </button>
            <button
              type="button"
              onClick={() => setTab('helpline')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                tab === 'helpline'
                  ? 'bg-[#C8462E] text-white'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {isBn ? 'হেল্পলাইন ও নির্দেশিকা' : 'Helpline & Guidelines'}
            </button>
          </div>
        </div>

        {loadingPortal && (
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4A5D52] bg-white px-4 py-2.5 rounded-xl border border-[#0B3B24]/10 w-fit">
            <Loader2 className="w-4 h-4 animate-spin text-[#C8462E]" />
            <span>{isBn ? 'ডেটা লোড হচ্ছে...' : 'Loading live records...'}</span>
          </div>
        )}

        {/* PASSENGER DASHBOARD */}
        {tab === 'passenger' &&
          (!currentUser ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-[#0B3B24]/12">
              <p className="text-sm text-[#4A5D52] mb-4">
                {isBn
                  ? 'আপনার টিকিট ও সংরক্ষিত সহযাত্রী তালিকা দেখতে লগইন করুন।'
                  : 'Sign in to view your tickets and saved travelers.'}
              </p>
              <button
                type="button"
                onClick={onGoToLogin}
                className="px-5 py-2.5 rounded-xl bg-[#062A18] text-white text-xs font-bold cursor-pointer"
              >
                {isBn ? 'লগইনে যান' : 'Go to Sign In'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Bookings & Refunds */}
              <div className="lg:col-span-8 space-y-4">
                <h2 className="font-serif text-2xl font-bold text-[#062A18]">
                  {isBn
                    ? `আমার রিজার্ভেশনসমূহ (${myBookings.length})`
                    : `My Reservations (${myBookings.length})`}
                </h2>

                {myBookings.length === 0 ? (
                  <div className="bg-white rounded-2xl p-8 border border-[#0B3B24]/10 text-center text-sm text-[#4A5D52]">
                    {isBn
                      ? 'আপনার অ্যাকাউন্টে এখনো কোনো বুকিং নেই। ট্রেন খুঁজে টিকিট বুক করলে আপনার QR ও PDF ই-টিকিট এখানে প্রদর্শিত হবে।'
                      : 'No bookings recorded yet for your account. Search and reserve a train to see your QR PDF tickets here.'}
                  </div>
                ) : (
                  myBookings.map((b) => {
                    const estRefund = Math.round(b.totalFare * (refundPercentage / 100));
                    return (
                      <div
                        key={b.pnr}
                        className="bg-white rounded-2xl p-5 border border-[#0B3B24]/12 shadow-sm space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#0B3B24]/10">
                          <div>
                            <span className="font-mono text-xs font-bold text-[#C8462E]">
                              {b.pnr} · {b.transactionId}
                            </span>
                            <h3 className="font-serif text-xl font-bold text-[#062A18]">
                              {isBn ? b.train.nameBn : b.train.name} (#{b.train.number})
                            </h3>
                            <p className="text-xs text-[#4A5D52]">
                              {localizeStation(b.fromStation || b.train.from, language)} →{' '}
                              {localizeStation(b.toStation || b.train.to, language)} · {b.date} ·{' '}
                              {b.departureTime || b.train.departureTime} · {b.coach} (
                              {b.seats.join(', ')})
                            </p>
                          </div>

                          <span
                            className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                              b.bookingStatus === 'CONFIRMED'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {isBn
                              ? b.bookingStatus === 'CONFIRMED'
                                ? 'নিশ্চিতকৃত'
                                : 'বাতিলকৃত'
                              : b.bookingStatus}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="text-[#4A5D52]">
                            {isBn ? 'পরিশোধিত' : 'Paid'}{' '}
                            <strong className="text-[#062A18]">
                              ৳{b.totalFare.toLocaleString()}
                            </strong>{' '}
                            {isBn ? 'মাধ্যম:' : 'via'} {b.paymentMethod.toUpperCase()}
                            {b.refundAmount
                              ? isBn
                                ? ` · রিফান্ড ৳${b.refundAmount.toLocaleString()}`
                                : ` · Refunded ৳${b.refundAmount.toLocaleString()}`
                              : ''}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => downloadTicketPdf(b)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062A18] text-white font-semibold cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{isBn ? 'PDF ই-টিকিট' : 'PDF E-Ticket'}</span>
                            </button>
                            {b.bookingStatus === 'CONFIRMED' && (
                              <button
                                type="button"
                                onClick={() => handleCancelTicket(b.pnr)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-[#9B2C2C] font-semibold hover:bg-red-100 cursor-pointer"
                              >
                                <span>
                                  {isBn
                                    ? `বাতিল করুন (${refundPercentage}% রিফান্ড: ৳${estRefund})`
                                    : `Cancel (${refundPercentage}% Refund: ৳${estRefund})`}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Saved Co-Travelers, Profile Settings & Notifications */}
              <div className="lg:col-span-4 space-y-5">
                <div
                  className={`bg-white rounded-2xl p-5 border space-y-3 ${
                    activeSection === 'profile'
                      ? 'border-[#C8462E] ring-2 ring-[#C8462E]/20'
                      : 'border-[#0B3B24]/12'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#0B5A34]" />
                      <span>{isBn ? 'প্রোফাইল সেটিংস' : 'Profile Settings'}</span>
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#062A18] text-[#E4C28E] text-[10px] font-bold uppercase tracking-wider">
                        {isBn ? 'যাত্রী' : 'PASSENGER'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileName(currentUser.name);
                          setProfilePhone(currentUser.phone || '');
                          setProfileDivision(currentUser.division || 'Dhaka');
                          setEditingProfile((prev) => !prev);
                        }}
                        className="text-[11px] font-bold text-[#C8462E] hover:underline cursor-pointer"
                      >
                        {editingProfile ? (isBn ? 'বাতিল' : 'Cancel') : isBn ? 'সম্পাদনা' : 'Edit'}
                      </button>
                    </div>
                  </div>
                  {editingProfile ? (
                    <form onSubmit={handleSaveProfile} className="space-y-2.5 text-xs bg-[#FAF9F4] rounded-xl p-3.5 border border-[#0B3B24]/12">
                      <div>
                        <label className="text-[#6A7D72] block text-[10px] uppercase font-bold mb-1">
                          {isBn ? 'পূর্ণ নাম' : 'Full Name'}
                        </label>
                        <input
                          type="text"
                          required
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-[#0B3B24]/20 text-xs font-semibold text-[#062A18]"
                        />
                      </div>
                      <div>
                        <label className="text-[#6A7D72] block text-[10px] uppercase font-bold mb-1">
                          {isBn ? 'মোবাইল নম্বর' : 'Mobile Phone'}
                        </label>
                        <input
                          type="tel"
                          placeholder="017XXXXXXXX"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-[#0B3B24]/20 text-xs font-semibold text-[#062A18]"
                        />
                      </div>
                      <div>
                        <label className="text-[#6A7D72] block text-[10px] uppercase font-bold mb-1">
                          {isBn ? 'বিভাগ' : 'Division'}
                        </label>
                        <select
                          value={profileDivision}
                          onChange={(e) => setProfileDivision(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-[#0B3B24]/20 text-xs font-semibold text-[#062A18]"
                        >
                          {['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Sylhet', 'Rangpur', 'Barishal', 'Mymensingh'].map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="w-full py-2 rounded-lg bg-[#062A18] text-white text-xs font-bold hover:bg-[#0B5A34] cursor-pointer disabled:opacity-60"
                      >
                        {savingProfile
                          ? isBn
                            ? 'সংরক্ষণ হচ্ছে...'
                            : 'Saving...'
                          : isBn
                          ? 'প্রোফাইল সংরক্ষণ করুন'
                          : 'Save Profile'}
                      </button>
                    </form>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 text-xs bg-[#FAF9F4] rounded-xl p-3.5 border border-[#0B3B24]/8">
                      <div>
                        <span className="text-[#6A7D72] block text-[10px] uppercase font-bold">
                          {isBn ? 'পূর্ণ নাম' : 'Full Name'}
                        </span>
                        <span className="font-bold text-[#062A18]">{currentUser.name}</span>
                      </div>
                      <div>
                        <span className="text-[#6A7D72] block text-[10px] uppercase font-bold">
                          {isBn ? 'ইমেইল' : 'Email'}
                        </span>
                        <span className="font-semibold text-[#062A18] break-all">
                          {currentUser.email}
                        </span>
                      </div>
                      {currentUser.phone && (
                        <div>
                          <span className="text-[#6A7D72] block text-[10px] uppercase font-bold">
                            {isBn ? 'মোবাইল নম্বর' : 'Mobile Phone'}
                          </span>
                          <span className="font-semibold text-[#062A18] tabular-nums">
                            {currentUser.phone}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1 border-t border-[#0B3B24]/10">
                        <span className="text-[#6A7D72]">
                          {isBn ? 'বিভাগ:' : 'Division:'}{' '}
                          <strong className="text-[#062A18]">
                            {currentUser.division || 'Dhaka'}
                          </strong>
                        </span>
                        {currentUser.createdAt && (
                          <span className="text-[10.5px] text-[#6A7D72] tabular-nums">
                            {new Date(currentUser.createdAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-3">
                  <h3 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#C8462E]" />
                    <span>{isBn ? 'সংরক্ষিত সহযাত্রী' : 'Saved Co-Travelers'}</span>
                  </h3>
                  <form onSubmit={handleAddCoTraveler} className="space-y-2">
                    <input
                      type="text"
                      required
                      placeholder={isBn ? 'সহযাত্রীর নাম' : 'Traveler Name'}
                      value={ctName}
                      onChange={(e) => setCtName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="tel"
                        required
                        placeholder="017XXXXXXXX"
                        value={ctPhone}
                        onChange={(e) => setCtPhone(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                      />
                      <input
                        type="number"
                        placeholder={isBn ? 'বয়স' : 'Age'}
                        value={ctAge}
                        onChange={(e) => setCtAge(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[#0B3B24]/20 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#062A18] text-white text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isBn ? 'সহযাত্রী সংরক্ষণ করুন' : 'Save Co-Traveler'}</span>
                    </button>
                  </form>

                  <div className="space-y-2 pt-2">
                    {coTravelers.map((ct) => (
                      <div
                        key={ct.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAF9F4] text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#062A18] block">{ct.name}</span>
                          <span className="text-[#4A5D52] tabular-nums">{ct.phone}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCoTraveler(ct.id)}
                          className="text-[#9B2C2C] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-[#0B3B24]/12 space-y-3">
                  <h3 className="font-serif text-lg font-bold text-[#062A18] flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#C8462E]" />
                    <span>
                      {isBn
                        ? `সতর্কতা ও এসএমএস লগ (${notifications.length})`
                        : `Alerts & SMS Log (${notifications.length})`}
                    </span>
                  </h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className="p-2.5 rounded-lg bg-[#FAF9F4] border border-[#0B3B24]/8 text-xs"
                      >
                        <div className="flex justify-between font-bold text-[#062A18]">
                          <span>{n.title}</span>
                          <span className="text-[10px] text-[#6A7D72]">{n.createdAt}</span>
                        </div>
                        <p className="text-[#4A5D52] mt-0.5">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}

        {/* PNR STATUS CHECKER */}
        {tab === 'pnr' && (
          <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 sm:p-8 border border-[#0B3B24]/12 space-y-5">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#062A18]">
                {isBn ? 'পিএনআর ও ই-টিকিট স্ট্যাটাস অনুসন্ধান' : 'PNR & E-Ticket Status Lookup'}
              </h2>
              <p className="text-xs text-[#4A5D52] mt-1">
                {isBn ? (
                  <>
                    নমুনা পিএনআর <span className="font-mono font-bold">BR-788412</span> অথবা আপনার বুক
                    করা যেকোনো টিকিটের পিএনআর লিখে পরীক্ষা করুন।
                  </>
                ) : (
                  <>
                    Try sample PNR <span className="font-mono font-bold">BR-788412</span> or any
                    ticket you booked.
                  </>
                )}
              </p>
            </div>

            <form onSubmit={handleLookupPnr} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder={isBn ? 'পিএনআর (যেমন BR-788412)' : 'PNR (e.g. BR-788412)'}
                value={pnrQuery}
                onChange={(e) => setPnrQuery(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 text-sm font-mono text-[#062A18]"
              />
              <input
                type="tel"
                placeholder={isBn ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Phone (optional)'}
                value={pnrPhone}
                onChange={(e) => setPnrPhone(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[#0B3B24]/20 text-sm text-[#062A18]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#062A18] text-white text-sm font-bold cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>{isBn ? 'পিএনআর যাচাই করুন' : 'Verify PNR'}</span>
              </button>
            </form>

            {pnrError && (
              <p className="text-xs font-semibold text-[#9B2C2C] bg-[#FEE2E2] px-4 py-2.5 rounded-xl">
                {pnrError}
              </p>
            )}

            {pnrResult && (
              <div className="rounded-xl bg-[#FAF9F4] border border-[#0B3B24]/15 p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#0B3B24]/10">
                  <span className="font-serif text-lg font-bold text-[#062A18]">
                    {isBn ? pnrResult.booking.train.nameBn : pnrResult.booking.train.name} (#
                    {pnrResult.booking.train.number})
                  </span>
                  <span className="px-2.5 py-1 rounded bg-[#062A18] text-[#E4C28E] font-bold">
                    {isBn ? 'ট্রেনের অবস্থা:' : 'Train Status:'}{' '}
                    {isBn
                      ? STATUS_BN_MAP[pnrResult.liveStatus as JourneyStatus] || pnrResult.liveStatus
                      : pnrResult.liveStatus}
                  </span>
                </div>
                <p>
                  <strong>{isBn ? 'যাত্রী:' : 'Passenger:'}</strong>{' '}
                  {pnrResult.booking.passengerName} ·{' '}
                  <strong>{isBn ? 'রুট:' : 'Route:'}</strong>{' '}
                  {localizeStation(pnrResult.booking.fromStation || pnrResult.booking.train.from, language)} →{' '}
                  {localizeStation(pnrResult.booking.toStation || pnrResult.booking.train.to, language)}
                </p>
                <p>
                  <strong>{isBn ? 'তারিখ:' : 'Date:'}</strong> {pnrResult.booking.date} ·{' '}
                  <strong>{isBn ? 'কোচ/আসন:' : 'Coach/Seats:'}</strong> {pnrResult.booking.coach}{' '}
                  ({pnrResult.booking.seats.join(', ')})
                </p>
                <p>
                  <strong>{isBn ? 'বুকিং অবস্থা:' : 'Booking Status:'}</strong>{' '}
                  {pnrResult.booking.bookingStatus} ·{' '}
                  <strong>{isBn ? 'পরিশোধিত ভাড়া:' : 'Fare Paid:'}</strong> ৳
                  {pnrResult.booking.totalFare.toLocaleString()}
                </p>
                {pnrResult.booking.verifiedByStaff && (
                  <p className="text-emerald-700 font-bold">
                    ✓{' '}
                    {isBn
                      ? `যাচাই করেছেন: ${pnrResult.booking.verifiedByStaff} (${pnrResult.booking.verifiedAt})`
                      : `Checked onboard by ${pnrResult.booking.verifiedByStaff} at ${pnrResult.booking.verifiedAt}`}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* RAILWAY HELPLINE & GUIDELINES */}
        {tab === 'helpline' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-[#0B3B24]/12 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-[#062A18] flex items-center gap-2">
                <LifeBuoy className="w-5 h-5 text-[#C8462E]" />
                <span>{isBn ? 'যাত্রী ভ্রমণ নির্দেশিকা' : 'Passenger Travel Guidelines'}</span>
              </h2>
              <ul className="space-y-2.5 text-xs sm:text-sm text-[#3B5244] leading-relaxed">
                {isBn ? (
                  <>
                    <li>
                      • ট্রেন ছাড়ার নির্ধারিত সময়ের কমপক্ষে <strong>৩০ মিনিট আগে</strong> প্রস্থান
                      স্টেশনের প্ল্যাটফর্মে উপস্থিত থাকুন।
                    </li>
                    <li>
                      • আপনার প্রিন্ট করা বা মোবাইল QR ই-টিকিট এবং বৈধ জাতীয় পরিচয়পত্র (NID) /
                      পাসপোর্ট সাথে রাখুন।
                    </li>
                    <li>
                      • এক যাত্রী প্রতি যাত্রায় <strong>৭ দিনের অগ্রিম সময়সীমার</strong> মধ্যে সর্বোচ্চ{' '}
                      <strong>৫টি টিকিট</strong> বুক করতে পারবেন।
                    </li>
                    <li>
                      • ট্রেনে দাহ্য তরল, গ্যাস সিলিন্ডার, বিস্ফোরক বা ঝুঁকিপূর্ণ মালামাল বহন সম্পূর্ণ নিষিদ্ধ।
                    </li>
                    <li>
                      • টিকিট হারিয়ে গেলে যেকোনো সময় প্যাসেঞ্জার ড্যাশবোর্ড বা পিএনআর যাচাই থেকে পুনরায়
                      PDF ডাউনলোড করা যাবে।
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      • Arrive at your departure station platform at least{' '}
                      <strong>30 minutes prior</strong> to scheduled departure.
                    </li>
                    <li>
                      • Carry your printed or mobile QR e-ticket along with valid National ID /
                      Passport.
                    </li>
                    <li>
                      • Maximum <strong>5 tickets</strong> may be booked per passenger per journey
                      within the <strong>7-day advance window</strong>.
                    </li>
                    <li>
                      • Strictly prohibited onboard: flammable liquids, gas cylinders, explosives,
                      and hazardous cargo.
                    </li>
                    <li>
                      • Lost Ticket Policy: Digital PDF tickets can be re-downloaded anytime via your
                      Passenger Dashboard or PNR Lookup.
                    </li>
                  </>
                )}
              </ul>
            </div>

            <div className="bg-[#062A18] text-white rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-2xl font-bold text-[#E4C28E]">
                {isBn
                  ? '২৪/৭ রেলওয়ে হেল্পলাইন ও তথ্য ডেস্ক'
                  : '24/7 Rail Helpline & Information Desk'}
              </h2>
              <div className="rounded-xl bg-white/10 p-4 space-y-1.5 text-sm">
                <span className="block text-xs uppercase tracking-wider text-[#E4C28E] font-bold">
                  {isBn ? 'জরুরি ও হারানো মালামাল ডেস্ক' : 'Emergency & Lost Property Desk'}
                </span>
                <p className="font-serif text-2xl font-bold">
                  {isBn ? 'হটলাইন: ১৩১ · +৮৮০ ২-৯৫৬১২০০' : 'Hotline: 131 · +880 2-9561200'}
                </p>
              </div>
              <div className="rounded-xl bg-white/8 border border-white/15 p-4 text-xs text-white/85 leading-relaxed">
                {isBn ? (
                  <>
                    <strong>যাত্রী সহায়তা কেন্দ্র:</strong> টিকিট রিফান্ড, আসন পরিবর্তন, অনবোর্ড
                    নিরাপত্তা বা হারানো লাগেজ সংক্রান্ত যেকোনো সহায়তার জন্য ২৪ ঘণ্টা ১৩১ নম্বরে কল
                    করুন অথবা স্টেশন মাস্টার অফিসে যোগাযোগ করুন।
                  </>
                ) : (
                  <>
                    <strong>Passenger Assistance Center:</strong> Call 131 round the clock or visit
                    the Station Master office for boarding support, refund guidance, onboard safety,
                    and lost property inquiries.
                  </>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
