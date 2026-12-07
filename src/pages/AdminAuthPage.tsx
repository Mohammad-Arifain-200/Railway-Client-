import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Phone,
  Shield,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { RailEmblem } from '../components/RailEmblem';
import { useToast } from '../components/ToastProvider';
import { Language, PassengerUser } from '../types';
import { apiFetch, evaluatePassword, isValidBdPhone } from '../utils/bookingUtils';

interface AdminAuthPageProps {
  language: Language;
  initialMode?: 'login' | 'register';
  onAuthenticated: (user: PassengerUser) => void;
  onToggleLanguage: (lang: Language) => void;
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

export function AdminAuthPage({
  language,
  initialMode = 'login',
  onAuthenticated,
  onToggleLanguage,
}: AdminAuthPageProps) {
  const isBn = language === 'bn';
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [division, setDivision] = useState('Dhaka');
  const [adminPasscode, setAdminPasscode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode]);

  const pwdCheck = evaluatePassword(password);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
    navigate(next === 'register' ? '/admin/register' : '/admin/login', { replace: true });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError(
        isBn
          ? 'অ্যাডমিন ইমেইল বা মোবাইল নম্বর এবং পাসওয়ার্ড দিন।'
          : 'Enter your Admin email or mobile number and password.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ user: PassengerUser }>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      showToast(
        'success',
        isBn ? `স্বাগতম, ${res.user.name}` : `Signed in to Admin Console: ${res.user.name}`
      );
      onAuthenticated(res.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : isBn ? 'অ্যাডমিন লগইন ব্যর্থ হয়েছে।' : 'Admin login failed.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError(
        isBn ? 'অ্যাডমিনের পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।' : 'Administrator name must be at least 2 characters.'
      );
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError(isBn ? 'সঠিক অ্যাডমিন ইমেইল ঠিকানা দিন।' : 'Enter a valid administrator email address.');
      return;
    }
    if (!isValidBdPhone(phone)) {
      setError(
        isBn ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)।' : 'Enter a valid 11-digit BD mobile number.'
      );
      return;
    }
    if (adminPasscode.trim().length < 6) {
      setError(
        isBn
          ? 'অ্যাডমিন অনুমোদন পাসকোড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Admin authorization passcode must be at least 6 characters.'
      );
      return;
    }
    if (!pwdCheck.isValid) {
      setError(
        isBn
          ? 'পাসওয়ার্ডে কমপক্ষে ৬ অক্ষর, একটি বড় হাতের (A-Z) ও একটি ছোট হাতের (a-z) অক্ষর থাকতে হবে।'
          : 'Password must be at least 6 characters with uppercase (A-Z) and lowercase (a-z).'
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(isBn ? 'পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মিলছে না।' : 'Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ user: PassengerUser }>('/api/admin/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          division,
          adminPasscode: adminPasscode.trim(),
          password,
        }),
      });
      showToast(
        'success',
        isBn ? 'সিস্টেম অ্যাডমিন অ্যাকাউন্ট নিবন্ধিত হয়েছে!' : 'System Admin account registered and active!'
      );
      onAuthenticated(res.user);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : isBn ? 'অ্যাডমিন নিবন্ধন ব্যর্থ হয়েছে।' : 'Admin registration failed.';
      setError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1510] text-white flex flex-col">
      {/* Isolated Admin Executive Header */}
      <header className="border-b border-[#E4C28E]/20 bg-[#070E0B]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <RailEmblem variant="white" className="w-9 h-10 shrink-0" />
            <div>
              <span className="block font-serif text-base sm:text-lg font-bold tracking-tight text-white">
                {isBn ? 'বাংলাদেশ রেলওয়ে · সিস্টেম অ্যাডমিন' : 'Bangladesh Railway · System Admin'}
              </span>
              <span className="block text-[11px] uppercase tracking-[0.18em] text-[#C8462E] font-bold">
                {isBn ? 'এক্সিকিউটিভ কমান্ড পোর্টাল' : 'Executive Command Portal'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-lg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onToggleLanguage('en')}
              className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                language === 'en' ? 'bg-[#C8462E] text-white' : 'text-white/75 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onToggleLanguage('bn')}
              className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                language === 'bn' ? 'bg-[#C8462E] text-white' : 'text-white/75 hover:text-white'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg bg-white text-[#062A18] rounded-3xl shadow-[0_28px_72px_rgba(0,0,0,0.55)] border border-[#C8462E]/35 p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#C8462E] text-white flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#062A18]">
                {mode === 'login'
                  ? isBn
                    ? 'অ্যাডমিন লগইন'
                    : 'Administrator Sign In'
                  : isBn
                  ? 'অ্যাডমিন নিবন্ধন'
                  : 'Administrator Registration'}
              </h1>
              <p className="text-xs text-[#4A5D52]">
                {mode === 'login'
                  ? isBn
                    ? 'রেলওয়ে ফ্লিট, স্টাফ ও রাজস্ব কনসোলে প্রবেশ করুন'
                    : 'Access railway fleet, staff assignment, and revenue ledger'
                  : isBn
                  ? 'অ্যাডমিন অনুমোদন পাসকোড দিয়ে নতুন অ্যাডমিন অ্যাকাউন্ট খুলুন'
                  : 'Provision a new System Admin using your Admin Authorization Passcode'}
              </p>
            </div>
          </div>

          {/* Dedicated Admin Login / Register Switch */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F4EFEA] border border-[#C8462E]/15 mb-6">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                mode === 'login' ? 'bg-[#C8462E] text-white shadow-sm' : 'text-[#4A5D52]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isBn ? 'অ্যাডমিন লগইন' : 'Admin Login'}</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                mode === 'register' ? 'bg-[#C8462E] text-white shadow-sm' : 'text-[#4A5D52]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{isBn ? 'অ্যাডমিন নিবন্ধন' : 'Admin Register'}</span>
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <User className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={isBn ? 'অ্যাডমিন ইমেইল বা মোবাইল নম্বর' : 'Admin Email or Mobile Number'}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#D4DFD8] bg-[#FAFCFA] text-sm focus:outline-none focus:border-[#C8462E]"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isBn ? 'পাসওয়ার্ড দিন' : 'Enter Password'}
                  className="w-full pl-10 pr-10 py-3 rounded-xl border border-[#D4DFD8] bg-[#FAFCFA] text-sm focus:outline-none focus:border-[#C8462E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#4A5D52] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#9B2C2C] bg-[#FEE2E2] px-4 py-2.5 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#C8462E] hover:bg-[#AE3923] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {loading
                    ? isBn
                      ? 'প্রবেশ হচ্ছে...'
                      : 'Signing in...'
                    : isBn
                    ? 'অ্যাডমিন কনসোলে প্রবেশ করুন'
                    : 'Sign In to Admin Console'}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="relative">
                <User className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={isBn ? 'অ্যাডমিনের পূর্ণ নাম *' : 'Administrator Full Name *'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFCFA] text-sm focus:outline-none focus:border-[#C8462E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isBn ? 'অ্যাডমিন ইমেইল *' : 'Admin Email *'}
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFCFA] text-sm focus:outline-none focus:border-[#C8462E]"
                  />
                </div>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX *"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFCFA] text-sm focus:outline-none focus:border-[#C8462E]"
                  />
                </div>
              </div>

              <div className="relative">
                <Building2 className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <select
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  aria-label="Division"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFCFA] text-sm focus:outline-none focus:border-[#C8462E]"
                >
                  {BD_DIVISIONS.map((d) => (
                    <option key={d.en} value={d.en}>
                      {isBn ? d.bn : d.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder={isBn ? 'অ্যাডমিন অনুমোদন পাসকোড *' : 'Admin Authorization Passcode *'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#C8462E]/40 bg-[#FFF9F7] text-sm focus:outline-none focus:border-[#C8462E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isBn ? 'পাসওয়ার্ড তৈরি করুন *' : 'Create Password *'}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFCFA] text-sm focus:outline-none focus:border-[#C8462E]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A5D52] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#C8462E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={isBn ? 'পাসওয়ার্ড নিশ্চিত করুন *' : 'Confirm Password *'}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFCFA] text-sm focus:outline-none focus:border-[#C8462E]"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#F4EFEA] border border-[#C8462E]/15 px-3.5 py-2.5 text-xs flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1 font-bold text-[#062A18]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C8462E]" />
                  {isBn ? 'পাসওয়ার্ড:' : 'Password:'}
                </span>
                <span className={`inline-flex items-center gap-1 ${pwdCheck.hasMinLen ? 'text-emerald-700 font-bold' : 'text-[#4A5D52]'}`}>
                  <Check className="w-3 h-3" /> {isBn ? '৬+ অক্ষর' : '6+ chars'}
                </span>
                <span className={`inline-flex items-center gap-1 ${pwdCheck.hasUpper ? 'text-emerald-700 font-bold' : 'text-[#4A5D52]'}`}>
                  <Check className="w-3 h-3" /> A-Z
                </span>
                <span className={`inline-flex items-center gap-1 ${pwdCheck.hasLower ? 'text-emerald-700 font-bold' : 'text-[#4A5D52]'}`}>
                  <Check className="w-3 h-3" /> a-z
                </span>
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#9B2C2C] bg-[#FEE2E2] px-4 py-2.5 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#C8462E] hover:bg-[#AE3923] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {loading
                    ? isBn
                      ? 'নিবন্ধন হচ্ছে...'
                      : 'Registering Admin...'
                    : isBn
                    ? 'অ্যাডমিন অ্যাকাউন্ট নিবন্ধন করুন'
                    : 'Register Admin Account'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
