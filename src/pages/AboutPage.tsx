import { useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, MapPin, Phone, Train } from 'lucide-react';
import { IMAGES, RAILWAY_HISTORY_MILESTONES } from '../data/railwayData';
import { Language } from '../types';
import { apiFetch } from '../utils/bookingUtils';

interface AboutPageProps {
  language: Language;
  onExploreTrains: () => void;
}

export function AboutPage({ language, onExploreTrains }: AboutPageProps) {
  const isBn = language === 'bn';
  const [activeMilestoneIdx, setActiveMilestoneIdx] = useState(3);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const activeMilestone = RAILWAY_HISTORY_MILESTONES[activeMilestoneIdx];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim() || submitting) return;
    setSubmitError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/support/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
        }),
      });
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : isBn
          ? 'বার্তা পাঠানো যায়নি।'
          : 'Unable to submit inquiry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToChronicle = () => {
    const el = document.getElementById('heritage-chronicle');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="bg-[#F7F5EE] min-h-screen">
      {/* Smart Architectural National Heritage Hero */}
      <section className="relative bg-[#062A18] text-white pt-14 pb-24 sm:pt-18 sm:pb-28 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #E4C28E 1px, transparent 1px), linear-gradient(to bottom, #E4C28E 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-[520px] h-[520px] rounded-full opacity-20"
          style={{
            background: 'radial-gradient(circle, #E4C28E 0%, transparent 65%)',
          }}
        />

        <div className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.22em] uppercase text-[#E4C28E] mb-4">
                <span className="w-9 h-[1.5px] bg-[#C8462E]" />
                <span>
                  {isBn
                    ? 'ঐতিহ্য ও জাতীয় রূপকল্প · স্থাপিত ১৮৬২'
                    : 'HERITAGE & NATIONAL VISION · EST. 1862'}
                </span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[56px] font-bold leading-[1.03] tracking-tight">
                {isBn
                  ? '১৮৬২ থেকে আধুনিক বাংলাদেশের রেলপথ'
                  : 'Sixteen Decades of Uniting Bangladesh'}
              </h1>
              <p className="mt-5 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
                {isBn
                  ? '১৮৬২ সালে জগতীতে প্রথম ব্রডগেজ রেললাইন স্থাপনের পর থেকে বাংলাদেশ রেলওয়ে বিশাল ব-দ্বীপের নদী, চা বাগান ও উপকূলীয় বন্দরগুলোকে এক সুতোয় গেঁথে রেখেছে।'
                  : 'Since the first broad-gauge tracks laid at Jagati in 1862, Bangladesh Railway has bridged mighty delta rivers, tea valleys, and coastal ports into one enduring national lifeline.'}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onExploreTrains}
                  className="inline-flex items-center gap-2 bg-[#C8462E] hover:bg-[#B23B25] text-white text-xs sm:text-sm font-bold px-6 py-3 rounded-lg shadow-md transition-colors cursor-pointer"
                >
                  <span>{isBn ? 'আধুনিক ট্রেন বহর দেখুন' : 'Explore Modern Fleet'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={scrollToChronicle}
                  className="px-5 py-3 rounded-lg border border-white/25 hover:bg-white/10 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  {isBn ? '১৮৬২–বর্তমান সময়রেখা' : '1862–Present Timeline'}
                </button>
              </div>

              {/* Interactive Era Quick Switcher */}
              <div className="mt-8 pt-6 border-t border-white/15">
                <span className="block text-[10.5px] font-bold uppercase tracking-widest text-[#E4C28E] mb-2.5">
                  {isBn ? 'ঐতিহাসিক মাইলফলক বেছে নিন' : 'Jump to Historical Milestone'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {RAILWAY_HISTORY_MILESTONES.map((m, idx) => (
                    <button
                      key={m.year}
                      type="button"
                      onClick={() => {
                        setActiveMilestoneIdx(idx);
                        scrollToChronicle();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer border ${
                        activeMilestoneIdx === idx
                          ? 'bg-[#E4C28E] text-[#062A18] border-[#E4C28E]'
                          : 'bg-white/8 text-white/85 border-white/15 hover:bg-white/16'
                      }`}
                    >
                      {isBn ? `${m.yearBn} · ${m.titleBn}` : `${m.year} · ${m.title.split(' ')[0]}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <figure className="relative bg-[#FAF9F4] p-3.5 sm:p-4 rounded-2xl shadow-[0_26px_70px_rgba(0,0,0,0.42)] border border-[#E4C28E]/50">
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#1D2B24] relative">
                  <img
                    src={IMAGES.sunsetBridge}
                    alt="Historic steel truss railway bridge over a golden sunset river in Bangladesh"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#062A18]/85 to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#C8462E] text-white text-[10.5px] font-bold uppercase tracking-wider">
                    {isBn ? 'স্থাপিত ১৯১৫ · প্রকৌশল নিদর্শন' : 'Est. 1915 · Engineering Icon'}
                  </span>
                  <span className="absolute bottom-3 left-4 font-serif text-base font-bold text-white">
                    {isBn ? 'হার্ডিঞ্জ ও পদ্মা রেল সেতু' : 'Hardinge & Padma Rail Crossings'}
                  </span>
                </div>
                <figcaption className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-white rounded-xl p-3 border border-[#0B3B24]/10">
                    <span className="text-[10px] uppercase tracking-wider text-[#C8462E] font-bold block">
                      {isBn ? 'প্রথম স্টিল লাইন' : 'First Steel Line'}
                    </span>
                    <span className="font-serif text-sm font-bold text-[#062A18] mt-0.5 block">
                      {isBn ? '১৫ নভেম্বর, ১৮৬২' : 'Nov 15, 1862'}
                    </span>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-[#0B3B24]/10">
                    <span className="text-[10px] uppercase tracking-wider text-[#C8462E] font-bold block">
                      {isBn ? 'ট্রাস সেতু দৈর্ঘ্য' : 'Truss Crossing'}
                    </span>
                    <span className="font-serif text-sm font-bold text-[#062A18] mt-0.5 block">
                      {isBn ? '১.৮ কিমি স্টিল স্প্যান' : '1.8 km Steel Span'}
                    </span>
                  </div>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* Network Scale Figures */}
      <section className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-20">
        <div className="bg-white rounded-2xl shadow-lg border border-[#0B3B24]/10 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x divide-[#0B3B24]/10 p-5 sm:p-8">
          <div className="px-2 sm:px-4 py-2">
            <span className="font-serif text-2xl sm:text-4xl font-bold text-[#0B3B24] tabular-nums">
              {isBn ? '৩,৪২৮ কিমি' : '3,428 km'}
            </span>
            <p className="text-xs text-[#4A5D52] mt-1">
              {isBn ? 'মোট রেলপথ নেটওয়ার্ক' : 'Total Railway Network'}
            </p>
          </div>
          <div className="px-2 sm:px-4 py-2">
            <span className="font-serif text-2xl sm:text-4xl font-bold text-[#0B3B24] tabular-nums">
              {isBn ? '৫৩৩' : '533'}
            </span>
            <p className="text-xs text-[#4A5D52] mt-1">
              {isBn ? 'দেশব্যাপী রেলওয়ে স্টেশন' : 'Railway Stations'}
            </p>
          </div>
          <div className="px-2 sm:px-4 py-2">
            <span className="font-serif text-2xl sm:text-4xl font-bold text-[#0B3B24] tabular-nums">
              {isBn ? '৩৩৭' : '337'}
            </span>
            <p className="text-xs text-[#4A5D52] mt-1">
              {isBn ? 'দৈনিক যাত্রীবাহী ট্রেন সেবা' : 'Daily Passenger Train Services'}
            </p>
          </div>
          <div className="px-2 sm:px-4 py-2">
            <span className="font-serif text-2xl sm:text-4xl font-bold text-[#0B3B24] tabular-nums">
              {isBn ? '৪৯' : '49'}
            </span>
            <p className="text-xs text-[#4A5D52] mt-1">
              {isBn ? 'রেল সংযুক্ত জেলা' : 'Districts Connected'}
            </p>
          </div>
        </div>
      </section>

      {/* Animated Heritage Rail Timeline */}
      <section
        id="heritage-chronicle"
        className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4A5D52]">
              {isBn ? 'রেলওয়ের ইতিহাস' : 'RAILWAY CHRONICLE'}
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0B3B24] mt-1">
              {isBn ? 'রেলপথের ঐতিহাসিক মাইলফলক' : 'Milestones on the Track'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onExploreTrains}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B3B24] hover:opacity-75 cursor-pointer"
          >
            <span>{isBn ? 'আধুনিক ট্রেন দেখুন' : 'Explore Modern Fleet'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Sliding Track */}
        <div className="relative py-6 mb-8">
          <div className="h-[2px] bg-[#0B3B24]/20 w-full relative">
            <div
              className="h-[2px] bg-[#0B3B24] transition-all duration-500 ease-out"
              style={{
                width: `${((activeMilestoneIdx + 0.5) / RAILWAY_HISTORY_MILESTONES.length) * 100}%`,
              }}
            />
            {/* Gliding Train Indicator */}
            <div
              className="absolute -top-4 transition-all duration-500 ease-out -translate-x-1/2 pointer-events-none"
              style={{
                left: `${((activeMilestoneIdx + 0.5) / RAILWAY_HISTORY_MILESTONES.length) * 100}%`,
              }}
            >
              <div className="bg-[#0B3B24] text-white px-2.5 py-1 rounded-full shadow-md flex items-center gap-1 text-[10px] font-bold">
                <Train className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  {isBn ? activeMilestone.yearBn : activeMilestone.year}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
            {RAILWAY_HISTORY_MILESTONES.map((item, idx) => {
              const isActive = activeMilestoneIdx === idx;
              return (
                <button
                  key={item.year}
                  type="button"
                  onClick={() => setActiveMilestoneIdx(idx)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0B3B24] text-white border-[#0B3B24] shadow-md'
                      : 'bg-white text-[#0B3B24] border-[#0B3B24]/10 hover:border-[#0B3B24]/35'
                  }`}
                >
                  <span
                    className={`font-serif text-2xl font-bold tabular-nums ${
                      isActive ? 'text-[#E4C28E]' : 'text-[#0B3B24]'
                    }`}
                  >
                    {isBn ? item.yearBn : item.year}
                  </span>
                  <h3 className="text-sm font-bold mt-1">{isBn ? item.titleBn : item.title}</h3>
                  <p className={`text-xs mt-1 ${isActive ? 'text-white/80' : 'text-[#4A5D52]'}`}>
                    {isBn ? item.subtitleBn : item.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Milestone Story */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#0B3B24]/10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#B67B42] tabular-nums">
              {isBn
                ? `যুগ ${activeMilestone.yearBn} · ${activeMilestone.subtitleBn}`
                : `Era ${activeMilestone.year} · ${activeMilestone.subtitle}`}
            </span>
            <h3 className="font-serif text-2xl font-bold text-[#0B3B24] mt-1">
              {isBn ? activeMilestone.titleBn : activeMilestone.title}
            </h3>
            <p className="text-sm sm:text-base text-[#2F4538] mt-2 leading-relaxed">
              {isBn ? activeMilestone.descriptionBn : activeMilestone.description}
            </p>
          </div>
          <div className="shrink-0 text-xs text-[#4A5D52] bg-[#F7F5EE] px-5 py-4 rounded-xl border border-[#0B3B24]/10">
            <span className="font-semibold text-[#0B3B24] block">
              {isBn ? 'প্রধান কার্যালয়' : 'Headquarters'}
            </span>
            <span>{isBn ? 'রেল ভবন, ১৬ আব্দুল গণি রোড' : 'Rail Bhaban, 16 Abdul Gani Road'}</span>
            <span className="block">{isBn ? 'ঢাকা ১০০০, বাংলাদেশ' : 'Dhaka 1000, Bangladesh'}</span>
          </div>
        </div>
      </section>

      {/* Contact & Passenger Support Form */}
      <section className="bg-[#EFECE0]/70 border-t border-[#0B3B24]/10 py-14 sm:py-16">
        <div className="w-full max-w-[1880px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4A5D52]">
              {isBn ? 'যাত্রী সহায়তা' : 'PASSENGER ASSISTANCE'}
            </span>
            <h2 className="font-serif text-3xl font-bold text-[#0B3B24]">
              {isBn ? 'আমাদের সাথে যোগাযোগ করুন' : 'Get in Touch with Us'}
            </h2>
            <p className="text-sm text-[#4A5D52] leading-relaxed">
              {isBn
                ? 'টিকিট রিফান্ড, দলবদ্ধ রিজার্ভেশন, হারানো মালামাল বা স্টেশন সুবিধা সম্পর্কে কোনো প্রশ্ন থাকলে সরাসরি আমাদের যাত্রী সেবা ডেস্কে লিখুন।'
                : 'Questions regarding ticket refunds, group charter reservations, lost luggage, or station accessibility? Reach our passenger support desk directly.'}
            </p>

            <div className="space-y-3 pt-2 text-sm text-[#0B3B24]">
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#B67B42]" />
                <span className="tabular-nums font-medium">
                  {isBn
                    ? 'রেলওয়ে কল সেন্টার: ১৩১ / +৮৮০ ২-৯৫৬১২০০'
                    : 'Rail Call Center: 131 / +880 2-9561200'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#B67B42]" />
                <span className="font-medium">support@railway.gov.bd</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-[#B67B42]" />
                <span className="font-medium">
                  {isBn
                    ? 'কমলাপুর কেন্দ্রীয় টার্মিনাল ও রেল ভবন, ঢাকা'
                    : 'Kamalapur Central Terminal & Rail Bhaban, Dhaka'}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-[#0B3B24]/10 shadow-sm">
            {submitted ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-[#0B3B24] mx-auto" />
                <h3 className="font-serif text-2xl font-bold text-[#0B3B24]">
                  {isBn ? 'আপনার বার্তা গৃহীত হয়েছে' : 'Inquiry Received'}
                </h3>
                <p className="text-sm text-[#4A5D52] max-w-md mx-auto">
                  {isBn ? (
                    <>
                      ধন্যবাদ, <strong>{name}</strong>। আমাদের যাত্রী সেবা ডেস্ক আপনার অনুরোধ
                      নথিভুক্ত করেছে এবং শীঘ্রই {email} ঠিকানায় উত্তর দেবে।
                    </>
                  ) : (
                    <>
                      Thank you, <strong>{name}</strong>. Our Passenger Care Desk has logged your
                      request and will respond to {email} shortly.
                    </>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setName('');
                    setEmail('');
                    setMessage('');
                  }}
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B3B24] text-white text-xs font-semibold cursor-pointer"
                >
                  {isBn ? 'আরেকটি বার্তা পাঠান' : 'Send Another Inquiry'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B3B24] mb-1">
                      {isBn ? 'পূর্ণ নাম' : 'Full Name'}
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={isBn ? 'আপনার নাম লিখুন' : 'Your name'}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B3B24]/20 text-sm text-[#0B3B24] focus:outline-none focus:border-[#0B3B24]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B3B24] mb-1">
                      {isBn ? 'ইমেইল ঠিকানা' : 'Email Address'}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B3B24]/20 text-sm text-[#0B3B24] focus:outline-none focus:border-[#0B3B24]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B3B24] mb-1">
                    {isBn ? 'বার্তা বা পিএনআর নম্বর' : 'Message or PNR Reference'}
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={
                      isBn
                        ? 'আপনার ট্রেন যাত্রা সংক্রান্ত কীভাবে সহায়তা করতে পারি তা লিখুন...'
                        : 'Tell us how we can assist with your rail journey...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B3B24]/20 text-sm text-[#0B3B24] focus:outline-none focus:border-[#0B3B24]"
                  />
                </div>
                {submitError && (
                  <p className="text-xs font-semibold text-[#9B2C2C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
                    {submitError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0B3B24] hover:bg-[#082B1A] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>
                    {submitting
                      ? isBn
                        ? 'পাঠানো হচ্ছে...'
                        : 'Submitting...'
                      : isBn
                      ? 'বার্তা পাঠান'
                      : 'Submit Inquiry'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
