import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Train,
  TrainFront,
  User,
  UserPlus,
} from 'lucide-react';
import { RailEmblem } from '../components/RailEmblem';
import { useToast } from '../components/ToastProvider';
import { IMAGES, localizeStation } from '../data/railwayData';
import { Language, PassengerUser, SearchQuery } from '../types';
import { apiFetch, apiUrl, evaluatePassword, isValidBdPhone } from '../utils/bookingUtils';

interface LoginPageProps {
  language: Language;
  pendingSearch: SearchQuery;
  onAuthenticated: (user: PassengerUser) => void;
  onCancel: () => void;
}

const BD_DIVISIONS = [
  { en: 'Dhaka', bn: 'ঢাকা' },
  { en: 'Chattogram', bn: 'চট্টগ্রাম' },
  { en: 'Rajshahi', bn: 'রাজশাহী' },
  { en: 'Sylhet', bn: 'সিলেট' },
  { en: 'Khulna', bn: 'খুলনা' },
  { en: 'Rangpur', bn: 'রংপুর' },
  { en: 'Barishal', bn: 'বরিশাল' },
  { en: 'Mymensingh', bn: 'ময়মনসিংহ' },
];

export function LoginPage({
  language,
  pendingSearch,
  onAuthenticated,
  onCancel,
}: LoginPageProps) {
  const isBn = language === 'bn';
  const { showToast } = useToast();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [signupMethod, setSignupMethod] = useState<'phone' | 'email'>('phone');

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [division, setDivision] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Reset Password State
  const [resetRequested, setResetRequested] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState('');

  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const pwdCheck = evaluatePassword(password);
  const hasPendingRoute = Boolean(pendingSearch.from || pendingSearch.to);

  useEffect(() => {
    apiFetch<{ googleConfigured: boolean }>('/api/auth/providers')
      .then((res) => setGoogleConfigured(res.googleConfigured))
      .catch((err) => {
        console.error('Provider status check failed:', err);
      });

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('oauth_error');
    if (oauthError) {
      const msgMap: Record<string, string> = {
        google_not_configured: isBn
          ? 'Google OAuth এখনো কনফিগার করা হয়নি। অনুগ্রহ করে মোবাইল বা ইমেইল দিয়ে লগইন করুন।'
          : 'Google OAuth is not configured on the server yet. Please use Mobile Number or Email sign in.',
        account_blocked: isBn
          ? 'আপনার অ্যাকাউন্টটি বাংলাদেশ রেলওয়ে প্রশাসনের দ্বারা স্থগিত করা হয়েছে।'
          : 'Your account has been blocked by Bangladesh Railway administration.',
        oauth_session_missing: isBn
          ? 'গুগল সাইন-ইন সেশন পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Google sign-in session was not completed. Please try again.',
        oauth_start_failed: isBn
          ? 'গুগল সাইন-ইন শুরু করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।'
          : 'Unable to initiate Google sign-in. Please verify server OAuth settings and try again.',
        oauth_complete_failed: isBn
          ? 'গুগল সাইন-ইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Could not finalize Google sign-in. Please try again.',
        oauth_exchange_failed: isBn
          ? 'গুগল সাইন-ইন টোকেন যাচাই করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Google sign-in verification expired. Please try again.',
        access_denied: isBn
          ? 'আপনি গুগল সাইন-ইন বাতিল করেছেন।'
          : 'Google sign-in was cancelled.',
      };
      const friendlyMsg =
        msgMap[oauthError] ||
        (isBn
          ? `গুগল সাইন-ইন ত্রুটি (${oauthError})। আবার চেষ্টা করুন।`
          : `Google sign-in error (${oauthError}). Please try again.`);
      setError(friendlyMsg);
      showToast('error', friendlyMsg);
      params.delete('oauth_error');
      const remaining = params.toString();
      window.history.replaceState(
        null,
        '',
        remaining ? `${window.location.pathname}?${remaining}` : window.location.pathname
      );
    }
  }, [isBn, showToast]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!identifier.trim() || !password) {
      setError(
        isBn
          ? 'অনুগ্রহ করে আপনার মোবাইল নম্বর বা জিমেইল এবং পাসওয়ার্ড দিন।'
          : 'Please enter your Mobile Number or Gmail and Password.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ user: PassengerUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password, rememberMe }),
      });
      showToast('success', isBn ? `স্বাগতম, ${res.user.name}!` : `Welcome back, ${res.user.name}!`);
      onAuthenticated(res.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : isBn ? 'লগইন ব্যর্থ হয়েছে।' : 'Sign in failed.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!fullName.trim()) {
      setError(isBn ? 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।' : 'Please enter your full name.');
      return;
    }
    if (signupMethod === 'phone' && !isValidBdPhone(phone)) {
      setError(
        isBn
          ? 'অনুগ্রহ করে সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
          : 'Please enter a valid 11-digit BD mobile number (e.g., 017XXXXXXXX).'
      );
      return;
    }
    if (signupMethod === 'email' && (!email.trim() || !email.includes('@'))) {
      setError(
        isBn
          ? 'অনুগ্রহ করে সঠিক জিমেইল বা ইমেইল ঠিকানা দিন।'
          : 'Please enter a valid Gmail or email address.'
      );
      return;
    }
    if (phone.trim() && !isValidBdPhone(phone)) {
      setError(
        isBn
          ? 'মোবাইল নম্বরটি অবশ্যই ১১ সংখ্যার হতে হবে (01XXXXXXXXX)।'
          : 'Mobile number must be a valid 11-digit BD number (01XXXXXXXXX).'
      );
      return;
    }
    if (!pwdCheck.isValid) {
      setError(
        isBn
          ? 'পাসওয়ার্ডে অবশ্যই কমপক্ষে ৬ অক্ষর, একটি বড় হাতের অক্ষর (A-Z) এবং একটি ছোট হাতের অক্ষর (a-z) থাকতে হবে।'
          : 'Password must be at least 6 characters with 1 uppercase (A-Z) and 1 lowercase (a-z) letter.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(
        isBn
          ? 'পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মিলছে না।'
          : 'Password and Confirm Password do not match.'
      );
      return;
    }
    if (!agreedTerms) {
      setError(
        isBn
          ? 'অনুগ্রহ করে শর্তাবলী ও গোপনীয়তা নীতিতে সম্মতি দিন।'
          : 'Please agree to the Terms & Conditions and Privacy Policy.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ user: PassengerUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: fullName.trim(),
          method: signupMethod,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          division: division || undefined,
          password,
        }),
      });
      showToast(
        'success',
        isBn ? 'অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে!' : 'Account created and signed in!'
      );
      onAuthenticated(res.user);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isBn
          ? 'অ্যাকাউন্ট তৈরি ব্যর্থ হয়েছে।'
          : 'Account creation failed.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleOAuth = () => {
    setError('');
    if (!googleConfigured) {
      const msg = isBn
        ? 'Google OAuth এখনো কনফিগার করা হয়নি (.env এ GOOGLE_CLIENT_ID ও GOOGLE_CLIENT_SECRET সেট করুন)। অনুগ্রহ করে মোবাইল বা ইমেইল দিয়ে অ্যাকাউন্ট খুলুন।'
        : 'Google OAuth is not configured yet (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server environment). Please use Mobile Number or Email sign in above.';
      setError(msg);
      showToast('info', msg);
      return;
    }

    setLoading(true);
    const startUrl = apiUrl(
      `/api/auth/google/start?callbackURL=${encodeURIComponent(`${window.location.origin}/login`)}`
    );
    window.location.assign(startUrl);
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ demoResetCode: string; message: string }>(
        '/api/auth/request-reset',
        {
          method: 'POST',
          body: JSON.stringify({ identifier: identifier.trim() }),
        }
      );
      setResetRequested(true);
      setDemoOtpHint(res.demoResetCode);
      setSuccessMsg(
        isBn
          ? `আপনার ভেরিফিকেশন কোড তৈরি হয়েছে: ${res.demoResetCode}`
          : `Verification code generated: ${res.demoResetCode}`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isBn
          ? 'রিসেট কোড পাঠানো যায়নি।'
          : 'Could not send reset code.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!pwdCheck.isValid) {
      setError(
        isBn
          ? 'নতুন পাসওয়ার্ডে কমপক্ষে ৬ অক্ষর, ১টি বড় হাতের ও ১টি ছোট হাতের অক্ষর থাকতে হবে।'
          : 'New password must be at least 6 characters with uppercase (A-Z) and lowercase (a-z).'
      );
      return;
    }
    setLoading(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          code: resetCode.trim(),
          newPassword: password,
        }),
      });
      setMode('signin');
      setResetRequested(false);
      setPassword('');
      setConfirmPassword('');
      const msg = isBn
        ? 'পাসওয়ার্ড পরিবর্তন সম্পন্ন হয়েছে! নতুন পাসওয়ার্ড দিয়ে লগইন করুন।'
        : 'Password reset complete! Sign in with your new password.';
      setSuccessMsg(msg);
      showToast('success', msg);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isBn
          ? 'পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।'
          : 'Password reset failed.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-80px)] w-full overflow-hidden bg-[#D5E9F6]">
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={IMAGES.hero}
          alt="Bangladesh Railway blue-yellow-red locomotive in scenic greenery"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[22%_center] sm:object-[18%_center]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(115deg, rgba(166,214,242,0.78) 0%, rgba(188,225,244,0.45) 35%, rgba(235,245,238,0.52) 68%, rgba(6,62,33,0.42) 100%)',
          }}
        />
      </div>

      {/* Top Left Emerald & Gold Heritage Corner Sweep + Cable-Stayed Bridge Silhouette */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-0 w-full h-36 sm:h-48 z-10"
        aria-hidden="true"
      >
        <path d="M0 0 L280 0 C175 40, 82 95, 0 165 Z" fill="#064E29" />
        <path
          d="M275 0 C172 38, 80 94, 0 162"
          fill="none"
          stroke="#ECC22E"
          strokeWidth="6"
        />
        <g opacity="0.55" stroke="#1E4D3B" fill="none">
          <path d="M1260 155 L1315 28 L1370 155" strokeWidth="4" />
          <line x1="1315" y1="28" x2="1175" y2="155" strokeWidth="1.5" />
          <line x1="1315" y1="28" x2="1220" y2="155" strokeWidth="1.5" />
          <line x1="1315" y1="28" x2="1410" y2="155" strokeWidth="1.5" />
          <path d="M1140 165 Q1280 120 1440 155" strokeWidth="3" />
        </g>
        <g fill="#0A3D26" opacity="0.72">
          <path d="M1140 62 Q1148 56 1154 63 Q1160 56 1168 62 Q1160 62 1154 67 Q1148 62 1140 62 Z" />
          <path d="M1192 42 Q1199 37 1204 43 Q1209 37 1216 42 Q1209 42 1204 46 Q1199 42 1192 42 Z" />
          <path d="M1238 25 Q1244 21 1248 26 Q1252 21 1258 25 Q1252 25 1248 28 Q1244 25 1238 25 Z" />
        </g>
      </svg>

      {/* Main Content Container */}
      <div className="relative z-20 w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-32 sm:pb-36">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 sm:mb-8">
          <div className="flex items-center gap-3.5 sm:gap-4 bg-white/75 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-[#064E29]/12 shadow-sm">
            <RailEmblem className="w-12 h-13 sm:w-14 sm:h-15 shrink-0" />
            <div className="h-9 w-[2px] bg-[#064E29]/30 rounded-full" />
            <div>
              <span className="block font-sans text-lg sm:text-2xl font-extrabold text-[#063A1F] leading-tight tracking-tight">
                {isBn ? 'বাংলাদেশ রেলওয়ে' : 'Bangladesh Railway'}
              </span>
              <span className="block text-xs sm:text-sm italic font-medium text-[#145333]">
                {isBn ? 'নিরাপদ যাত্রা, সুন্দর বাংলাদেশ' : 'Safe Journey, Better Bangladesh'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/85 hover:bg-white text-[#063A1F] border border-[#064E29]/20 text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isBn ? 'হোমে ফিরে যান' : 'Back to Home'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-5 xl:col-span-6 space-y-5">
            {hasPendingRoute && (
              <div className="max-w-lg rounded-3xl bg-white/88 backdrop-blur-md border border-[#064E29]/20 p-5 shadow-[0_18px_42px_rgba(6,58,31,0.16)]">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#0A6334]">
                  <span className="inline-flex items-center gap-1.5">
                    <Train className="w-4 h-4 text-[#C8462E]" />
                    {isBn ? 'আপনার নির্বাচিত যাত্রা' : 'Your Selected Journey'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#064E29] text-white">
                    {pendingSearch.seatClass}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2 font-serif text-xl sm:text-2xl font-bold text-[#063A1F]">
                  <MapPin className="w-5 h-5 text-[#C8462E] shrink-0" />
                  <span>
                    {localizeStation(pendingSearch.from || 'Any Origin', language)} →{' '}
                    {localizeStation(pendingSearch.to || 'All Destinations', language)}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-[#2E5440] tabular-nums">
                  <Calendar className="w-4 h-4 text-[#0A6334]" />
                  <span>
                    {isBn ? 'যাত্রার তারিখ:' : 'Journey Date:'}{' '}
                    {pendingSearch.date || (isBn ? 'আজ – +৭ দিন' : 'Today – +7 Days')}
                  </span>
                </div>
              </div>
            )}

            <div className="max-w-lg mx-auto lg:mx-0 rounded-2xl lg:rounded-3xl bg-[#063A1F]/84 backdrop-blur-md text-white p-4 sm:p-6 border border-[#ECC22E]/35 shadow-xl space-y-2 sm:space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F6D147]">
                {isBn ? 'দ্রুত ও সুরক্ষিত ই-টিকিটিং' : 'FAST & SECURE E-TICKETING'}
              </span>
              <h2 className="font-serif text-xl sm:text-2xl xl:text-3xl font-bold leading-snug">
                {isBn
                  ? 'ট্রেন খুঁজতে ও আসন বুক করতে অনুগ্রহ করে সাইন ইন করুন'
                  : 'Sign In or Create an Account to Search & Reserve Seats'}
              </h2>
            </div>
          </div>

          <div className="lg:col-span-7 xl:col-span-6">
            <div className="relative max-w-xl mx-auto lg:ml-auto lg:mr-0 mt-7">
              <div className="absolute -top-9 left-1/2 -translate-x-1/2 z-30">
                <div className="w-18 h-18 rounded-full bg-[#F8FAF7] p-1.5 shadow-lg border-2 border-[#ECC22E]">
                  <div className="w-full h-full rounded-full bg-[#E5F2E8] flex items-center justify-center text-[#064E29]">
                    {mode === 'signup' ? (
                      <UserPlus className="w-8 h-8" strokeWidth={2.2} />
                    ) : (
                      <TrainFront className="w-8 h-8" strokeWidth={2.2} />
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-white/97 backdrop-blur-md rounded-[30px] shadow-[0_28px_72px_rgba(4,43,22,0.28)] border border-white px-6 sm:px-9 pt-12 pb-7">
                <div className="text-center mb-5">
                  <h1 className="font-sans text-2xl sm:text-[30px] font-extrabold text-[#063A1F] tracking-tight">
                    {mode === 'signin'
                      ? isBn
                        ? 'স্বাগতম!'
                        : 'Welcome Back!'
                      : mode === 'signup'
                      ? isBn
                        ? 'নতুন অ্যাকাউন্ট খুলুন'
                        : 'Create Account'
                      : isBn
                      ? 'পাসওয়ার্ড রিসেট করুন'
                      : 'Reset Password'}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#355442] mt-1">
                    {mode === 'signin'
                      ? isBn
                        ? 'আপনার বাংলাদেশ রেলওয়ে অ্যাকাউন্টে লগইন করুন'
                        : 'Login to your Bangladesh Railway account'
                      : mode === 'signup'
                      ? isBn
                        ? 'আরামদায়ক রেল ভ্রমণের জন্য নিবন্ধন করুন'
                        : 'Join Bangladesh Railway for a better journey'
                      : isBn
                      ? 'আপনার মোবাইল নম্বর বা জিমেইল দিয়ে যাচাই করুন'
                      : 'Verify your registered Mobile Number or Gmail'}
                  </p>
                </div>

                {/* SIGN IN MODE */}
                {mode === 'signin' && (
                  <form onSubmit={handleSignIn} className="space-y-3.5">
                    <div className="relative">
                      <User className="w-4 h-4 text-[#064E29] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={
                          isBn
                            ? 'মোবাইল নম্বর বা জিমেইল দিন'
                            : 'Enter Mobile Number or Email'
                        }
                        className="w-full pl-11 pr-4 py-3 rounded-full border border-[#D4DFD8] bg-[#FAFCFA] text-sm text-[#063A1F] placeholder:text-[#6B7F73] focus:outline-none focus:border-[#064E29] focus:bg-white transition-colors"
                      />
                    </div>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#064E29] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isBn ? 'পাসওয়ার্ড দিন' : 'Enter Password'}
                        className="w-full pl-11 pr-11 py-3 rounded-full border border-[#D4DFD8] bg-[#FAFCFA] text-sm text-[#063A1F] placeholder:text-[#6B7F73] focus:outline-none focus:border-[#064E29] focus:bg-white transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4C6858] hover:text-[#063A1F] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs px-1 pt-0.5">
                      <label className="inline-flex items-center gap-2 text-[#2E4839] font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded border-[#064E29]/30 accent-[#064E29] cursor-pointer"
                        />
                        <span>{isBn ? 'মনে রাখুন' : 'Remember Me'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setError('');
                          setSuccessMsg('');
                          setResetRequested(false);
                        }}
                        className="font-bold text-[#0A6B38] hover:underline cursor-pointer"
                      >
                        {isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot Password?'}
                      </button>
                    </div>

                    {error && (
                      <p className="text-xs font-semibold text-[#9B2C2C] bg-[#FEE2E2] px-4 py-2.5 rounded-2xl">
                        {error}
                      </p>
                    )}
                    {successMsg && (
                      <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-2xl">
                        {successMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-gradient-to-r from-[#0A6E3A] via-[#07522A] to-[#04391C] hover:brightness-110 disabled:opacity-60 text-white text-sm sm:text-base font-bold shadow-[0_10px_24px_rgba(6,78,41,0.35)] transition-all cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>
                        {loading
                          ? isBn
                            ? 'লগইন হচ্ছে...'
                            : 'Signing in...'
                          : isBn
                          ? 'লগইন করুন'
                          : 'Login'}
                      </span>
                    </button>
                  </form>
                )}

                {/* CREATE ACCOUNT MODE (Strictly assigns passenger role on server) */}
                {mode === 'signup' && (
                  <form onSubmit={handleSignUp} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-[#EDF4EF] border border-[#064E29]/12">
                      <button
                        type="button"
                        onClick={() => {
                          setSignupMethod('phone');
                          setError('');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          signupMethod === 'phone'
                            ? 'bg-[#064E29] text-white shadow-xs'
                            : 'text-[#315240] hover:text-[#063A1F]'
                        }`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{isBn ? 'ফোন নম্বর দিয়ে' : 'Phone Number'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSignupMethod('email');
                          setError('');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          signupMethod === 'email'
                            ? 'bg-[#064E29] text-white shadow-xs'
                            : 'text-[#315240] hover:text-[#063A1F]'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{isBn ? 'জিমেইল / ইমেইল' : 'Gmail / Email'}</span>
                      </button>
                    </div>

                    <div className="relative">
                      <User className="w-4 h-4 text-[#064E29] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={isBn ? 'আপনার পূর্ণ নাম *' : 'Full Name *'}
                        className="w-full pl-11 pr-4 py-2.5 rounded-full border border-[#D4DFD8] bg-[#FAFCFA] text-sm text-[#063A1F] placeholder:text-[#6B7F73] focus:outline-none focus:border-[#064E29] focus:bg-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#064E29] absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          required={signupMethod === 'phone'}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder={
                            signupMethod === 'phone'
                              ? isBn
                                ? 'মোবাইল নম্বর *'
                                : 'Mobile Number *'
                              : isBn
                              ? 'মোবাইল নম্বর (ঐচ্ছিক)'
                              : 'Mobile (Optional)'
                          }
                          className="w-full pl-10 pr-4 py-2.5 rounded-full border border-[#D4DFD8] bg-[#FAFCFA] text-sm text-[#063A1F] placeholder:text-[#6B7F73] focus:outline-none focus:border-[#064E29] focus:bg-white"
                        />
                      </div>

                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#064E29] absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required={signupMethod === 'email'}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={
                            signupMethod === 'email'
                              ? isBn
                                ? 'ইমেইল ঠিকানা *'
                                : 'Email Address *'
                              : isBn
                              ? 'ইমেইল (ঐচ্ছিক)'
                              : 'Email (Optional)'
                          }
                          className="w-full pl-10 pr-4 py-2.5 rounded-full border border-[#D4DFD8] bg-[#FAFCFA] text-sm text-[#063A1F] placeholder:text-[#6B7F73] focus:outline-none focus:border-[#064E29] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="relative">
                      <Building2 className="w-4 h-4 text-[#064E29] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={division}
                        onChange={(e) => setDivision(e.target.value)}
                        aria-label="Select Division"
                        className="w-full appearance-none pl-11 pr-10 py-2.5 rounded-full border border-[#D4DFD8] bg-[#FAFCFA] text-sm text-[#063A1F] focus:outline-none focus:border-[#064E29] focus:bg-white cursor-pointer"
                      >
                        <option value="">
                          {isBn ? 'বিভাগ নির্বাচন করুন' : 'Select Division'}
                        </option>
                        {BD_DIVISIONS.map((div) => (
                          <option key={div.en} value={div.en}>
                            {isBn ? div.bn : div.en}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#064E29] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#064E29] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isBn ? 'শক্তিশালী পাসওয়ার্ড তৈরি করুন *' : 'Create Password *'}
                        className="w-full pl-11 pr-11 py-2.5 rounded-full border border-[#D4DFD8] bg-[#FAFCFA] text-sm text-[#063A1F] placeholder:text-[#6B7F73] focus:outline-none focus:border-[#064E29] focus:bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4C6858] hover:text-[#063A1F] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Password Requirements Card (Min 6 chars, 1 Uppercase A-Z, 1 Lowercase a-z) */}
                    <div className="rounded-2xl bg-[#E7F3EA] border border-[#064E29]/12 px-4 py-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#063A1F]">
                          <ShieldCheck className="w-4 h-4 text-[#064E29]" />
                          {isBn ? 'পাসওয়ার্ডের শর্তাবলী:' : 'PASSWORD REQUIREMENTS:'}
                        </span>
                        {password && (
                          <span
                            className={`text-[11px] font-bold ${
                              pwdCheck.strengthLabel === 'Strong'
                                ? 'text-emerald-700'
                                : pwdCheck.strengthLabel === 'Fair'
                                ? 'text-amber-700'
                                : 'text-[#C8462E]'
                            }`}
                          >
                            {isBn
                              ? pwdCheck.strengthLabel === 'Strong'
                                ? 'শক্তিশালী'
                                : pwdCheck.strengthLabel === 'Fair'
                                ? 'মাঝারি'
                                : 'দুর্বল'
                              : pwdCheck.strengthLabel}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        <div
                          className={`flex items-center gap-2 ${
                            pwdCheck.hasUpper ? 'text-[#064E29] font-bold' : 'text-[#4B6355]'
                          }`}
                        >
                          <Check className={`w-3.5 h-3.5 shrink-0 ${pwdCheck.hasUpper ? 'text-emerald-600' : 'text-[#89A091]'}`} />
                          <span>{isBn ? 'বড় হাতের অক্ষর (A-Z)' : 'Uppercase (A-Z)'}</span>
                        </div>
                        <div
                          className={`flex items-center gap-2 ${
                            pwdCheck.hasLower ? 'text-[#064E29] font-bold' : 'text-[#4B6355]'
                          }`}
                        >
                          <Check className={`w-3.5 h-3.5 shrink-0 ${pwdCheck.hasLower ? 'text-emerald-600' : 'text-[#89A091]'}`} />
                          <span>{isBn ? 'ছোট হাতের অক্ষর (a-z)' : 'Lowercase (a-z)'}</span>
                        </div>
                        <div
                          className={`flex items-center gap-2 ${
                            pwdCheck.hasMinLen ? 'text-[#064E29] font-bold' : 'text-[#4B6355]'
                          }`}
                        >
                          <Check className={`w-3.5 h-3.5 shrink-0 ${pwdCheck.hasMinLen ? 'text-emerald-600' : 'text-[#89A091]'}`} />
                          <span>{isBn ? 'কমপক্ষে ৬টি অক্ষর' : 'Min 6 characters'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#064E29] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={isBn ? 'পাসওয়ার্ড নিশ্চিত করুন *' : 'Confirm Password *'}
                        className="w-full pl-11 pr-11 py-2.5 rounded-full border border-[#D4DFD8] bg-[#FAFCFA] text-sm text-[#063A1F] placeholder:text-[#6B7F73] focus:outline-none focus:border-[#064E29] focus:bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((p) => !p)}
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4C6858] hover:text-[#063A1F] cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#315240] px-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreedTerms}
                        onChange={(e) => setAgreedTerms(e.target.checked)}
                        className="w-4 h-4 rounded border-[#064E29]/30 accent-[#064E29] cursor-pointer"
                      />
                      <span>
                        {isBn ? (
                          <>
                            আমি <strong className="text-[#064E29]">শর্তাবলী</strong> ও{' '}
                            <strong className="text-[#064E29]">গোপনীয়তা নীতি</strong> মেনে নিচ্ছি
                          </>
                        ) : (
                          <>
                            I agree to the <strong className="text-[#064E29]">Terms &amp; Conditions</strong> and{' '}
                            <strong className="text-[#064E29]">Privacy Policy</strong>
                          </>
                        )}
                      </span>
                    </label>

                    {error && (
                      <p className="text-xs font-semibold text-[#9B2C2C] bg-[#FEE2E2] px-4 py-2.5 rounded-2xl">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-gradient-to-r from-[#0A6E3A] via-[#07522A] to-[#04391C] hover:brightness-110 disabled:opacity-60 text-white text-sm sm:text-base font-bold shadow-[0_10px_24px_rgba(6,78,41,0.35)] transition-all cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>
                        {loading
                          ? isBn
                            ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                            : 'Creating account...'
                          : isBn
                          ? 'নিবন্ধন করুন'
                          : 'Register'}
                      </span>
                    </button>
                  </form>
                )}

                {/* OR + BETTER AUTH GOOGLE OAUTH */}
                {(mode === 'signin' || mode === 'signup') && (
                  <div className="mt-4">
                    <div className="my-3.5 flex items-center gap-3 text-xs font-bold text-[#6A7D72]">
                      <span className="h-px flex-1 bg-[#DCE5DF]" />
                      <span>{isBn ? 'অথবা' : 'OR'}</span>
                      <span className="h-px flex-1 bg-[#DCE5DF]" />
                    </div>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleGoogleOAuth}
                      className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-full bg-white hover:bg-[#F7FAF8] border border-[#D4DFD8] hover:border-[#064E29]/45 text-sm font-bold text-[#1F2D24] shadow-xs transition-all cursor-pointer"
                    >
                      <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                        />
                      </svg>
                      <span>{isBn ? 'Google দিয়ে চালিয়ে যান' : 'Continue with Google'}</span>
                    </button>

                    <p className="mt-4 text-center text-xs sm:text-sm text-[#315240]">
                      {mode === 'signin' ? (
                        <>
                          {isBn ? 'অ্যাকাউন্ট নেই?' : "Don't have an account?"}{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setMode('signup');
                              setError('');
                              setSuccessMsg('');
                            }}
                            className="inline-flex items-center font-extrabold text-[#064E29] hover:text-[#C8462E] cursor-pointer ml-1"
                          >
                            <span>{isBn ? 'অ্যাকাউন্ট খুলুন' : 'Create Account'}</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          {isBn ? 'ইতিমধ্যে অ্যাকাউন্ট আছে?' : 'Already have an account?'}{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setMode('signin');
                              setError('');
                              setSuccessMsg('');
                            }}
                            className="inline-flex items-center font-extrabold text-[#064E29] hover:text-[#C8462E] cursor-pointer ml-1"
                          >
                            <span>{isBn ? 'লগইন করুন' : 'Login'}</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </p>
                  </div>
                )}

                {/* PASSWORD RESET FLOW */}
                {mode === 'reset' && (
                  <form
                    onSubmit={resetRequested ? handleCompleteReset : handleRequestReset}
                    className="space-y-4 mt-2"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-[#063A1F] mb-1">
                        {isBn ? 'নিবন্ধিত মোবাইল নম্বর বা জিমেইল' : 'Registered Mobile Number or Gmail'}
                      </label>
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="017XXXXXXXX or passenger@gmail.com"
                        className="w-full px-4 py-3 rounded-full border border-[#D4DFD8] text-sm text-[#063A1F] focus:outline-none focus:border-[#064E29]"
                      />
                    </div>

                    {resetRequested && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-[#063A1F] mb-1">
                            {isBn ? '৬-সংখ্যার কোড' : '6-Digit Verification Code'}{' '}
                            {demoOtpHint && `(${demoOtpHint})`}
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={6}
                            value={resetCode}
                            onChange={(e) => setResetCode(e.target.value)}
                            placeholder="Enter 6-digit code"
                            className="w-full px-4 py-3 rounded-full border border-[#D4DFD8] text-sm font-mono text-[#063A1F] focus:outline-none focus:border-[#064E29]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#063A1F] mb-1">
                            {isBn ? 'নতুন শক্তিশালী পাসওয়ার্ড' : 'New Strong Password'}
                          </label>
                          <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={isBn ? '৬+ অক্ষর, বড় ও ছোট হাতের অক্ষর' : 'Min 6 chars, A-Z and a-z'}
                            className="w-full px-4 py-3 rounded-full border border-[#D4DFD8] text-sm text-[#063A1F] focus:outline-none focus:border-[#064E29]"
                          />
                        </div>
                      </>
                    )}

                    {error && (
                      <p className="text-xs font-semibold text-[#9B2C2C] bg-[#FEE2E2] px-4 py-2.5 rounded-2xl">
                        {error}
                      </p>
                    )}
                    {successMsg && (
                      <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-2xl">
                        {successMsg}
                      </p>
                    )}

                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 py-3 rounded-full bg-[#064E29] hover:bg-[#053B1D] text-white text-sm font-bold cursor-pointer"
                      >
                        {resetRequested
                          ? isBn
                            ? 'পাসওয়ার্ড আপডেট করুন'
                            : 'Update Password'
                          : isBn
                          ? 'রিসেট কোড পাঠান'
                          : 'Generate Reset Code'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setError('');
                          setSuccessMsg('');
                        }}
                        className="px-5 py-3 rounded-full border border-[#064E29]/25 text-xs font-bold text-[#063A1F] cursor-pointer"
                      >
                        {isBn ? 'ফিরে যান' : 'Back'}
                      </button>
                    </div>
                  </form>
                )}

              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Emerald Wave Banner */}
      <div className="relative z-20 w-full pointer-events-none">
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="w-full h-14 sm:h-20 block"
          aria-hidden="true"
        >
          <path d="M0 32 C340 85, 860 88, 1440 24 L1440 120 L0 120 Z" fill="#064E29" />
          <path d="M0 32 C340 85, 860 88, 1440 24" fill="none" stroke="#ECC22E" strokeWidth="6" />
        </svg>

        <div className="bg-[#064E29] text-white px-4 sm:px-8 lg:px-12 pb-6 pt-1">
          <div className="max-w-[1880px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm sm:text-base italic font-bold text-white/95">
              {isBn ? (
                <>
                  একসাথে যাত্রা <span className="text-[#F6D147]">সবুজ বাংলাদেশের</span> জন্য
                </>
              ) : (
                <>
                  Travel Together for a <span className="text-[#F6D147]">Greener Bangladesh</span>
                </>
              )}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs font-bold text-white/90">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F6D147]" />
                <span>{isBn ? 'নিরাপদ ও বিশ্বস্ত' : 'Secure & Trusted'}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Headphones className="w-4 h-4 text-[#F6D147]" />
                <span>{isBn ? '২৪/৭ সহায়তা' : '24/7 Support'}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Train className="w-4 h-4 text-[#F6D147]" />
                <span>{isBn ? 'নির্ভরযোগ্য সেবা' : 'Reliable Service'}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
