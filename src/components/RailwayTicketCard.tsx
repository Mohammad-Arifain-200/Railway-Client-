import {
  Armchair,
  Calendar,
  Clock,
  MapPin,
  Ticket,
  TrainFront,
  User,
} from 'lucide-react';
import { SEAT_CLASSES, localizeStation } from '../data/railwayData';
import type { ConfirmedBooking, Language, PassengerSeatEntry } from '../types';
import { RailEmblem } from './RailEmblem';

interface RailwayTicketCardProps {
  booking: ConfirmedBooking;
  passenger: PassengerSeatEntry;
  ticketIndex: number;
  totalTickets: number;
  qrDataUrl: string;
  language: Language;
  notchBgClass?: string;
}

function formatReadableDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getSeatAndCoach(seatStr: string, defaultCoach: string): { coach: string; seat: string } {
  const trimmed = seatStr.trim();
  if (trimmed.includes('-')) {
    const [coachPart, ...rest] = trimmed.split('-');
    return { coach: coachPart || defaultCoach, seat: rest.join('-') || trimmed };
  }
  return { coach: defaultCoach, seat: trimmed };
}

function generateBarcodeBars(seed: string): { x: number; w: number }[] {
  const bars: { x: number; w: number }[] = [];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let cursor = 2;
  // Guard bars start
  bars.push({ x: cursor, w: 1.8 });
  cursor += 3.2;
  bars.push({ x: cursor, w: 1.8 });
  cursor += 3.8;

  for (let i = 0; i < 34; i++) {
    hash ^= i * 37 + 13;
    hash = Math.imul(hash, 16777619);
    const width = ((hash >>> 0) % 3) + 1;
    const gap = ((hash >>> 4) % 2) + 1.3;
    bars.push({ x: cursor, w: width * 0.9 });
    cursor += width * 0.9 + gap;
  }

  // Guard bars end
  bars.push({ x: cursor, w: 1.8 });
  cursor += 3.2;
  bars.push({ x: cursor, w: 1.8 });
  return bars;
}

export function RailwayTicketCard({
  booking,
  passenger,
  ticketIndex,
  totalTickets,
  qrDataUrl,
  language,
  notchBgClass = 'bg-[#F7F5EE]',
}: RailwayTicketCardProps) {
  const isBn = language === 'bn';
  const ticketNo =
    totalTickets > 1 ? `${booking.pnr}-${ticketIndex + 1}` : booking.pnr;
  const perTicketFare = Math.round(
    booking.totalFare / Math.max(1, booking.passengers.length)
  );
  const clsFound = SEAT_CLASSES.find((c) => c.code === booking.seatClass);
  const classNameDisplay = clsFound
    ? isBn
      ? clsFound.labelBn
      : clsFound.label
    : booking.seatClass;
  const { coach, seat } = getSeatAndCoach(passenger.seat, booking.coach);
  const rawFrom = booking.fromStation || booking.train.from;
  const rawTo = booking.toStation || booking.train.to;
  const fromStation = localizeStation(rawFrom, language);
  const toStation = localizeStation(rawTo, language);
  const departureTimeDisplay = booking.departureTime || booking.train.departureTime;
  const trainName = isBn ? booking.train.nameBn : booking.train.name;
  const formattedDate = formatReadableDate(booking.date);
  const bars = generateBarcodeBars(ticketNo);
  const totalBarWidth = (bars[bars.length - 1]?.x || 120) + 4;

  return (
    <article
      className="relative w-full max-w-[920px] mx-auto bg-white rounded-2xl shadow-[0_14px_34px_rgba(6,42,24,0.12)] border border-[#0B5A34]/25 overflow-hidden break-inside-avoid print:shadow-none print:border-[#0B5A34]/40"
      aria-label={`Train Ticket ${ticketNo}`}
    >
      {/* Subtle Side Perforation Notches on Desktop */}
      <span
        aria-hidden="true"
        className={`hidden md:block absolute -left-2.5 top-[44%] w-5 h-5 rounded-full ${notchBgClass} border-r border-[#0B5A34]/25 z-20`}
      />
      <span
        aria-hidden="true"
        className={`hidden md:block absolute -right-2.5 top-[44%] w-5 h-5 rounded-full ${notchBgClass} border-l border-[#0B5A34]/25 z-20`}
      />

      <div className="flex flex-col md:flex-row">
        {/* ================= LEFT MAIN BOARDING PASS (~72%) ================= */}
        <div className="md:w-[72%] flex flex-col justify-between bg-white relative">
          {/* Top Emerald Banner */}
          <div>
            <div className="bg-[#0B5A34] text-white px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <RailEmblem variant="white" className="w-11 h-11 sm:w-12 sm:h-12 shrink-0" />
                <div className="h-9 w-[1.5px] bg-white/65 shrink-0" />
                <div className="min-w-0 leading-tight">
                  <p className="text-base sm:text-xl font-bold tracking-tight truncate">
                    বাংলাদেশ রেলওয়ে
                  </p>
                  <p className="text-[11px] sm:text-[13px] font-extrabold tracking-[0.12em] uppercase text-white/95 truncate">
                    BANGLADESH RAILWAY
                  </p>
                </div>
              </div>

              <div className="shrink-0 px-3.5 sm:px-5 py-1.5 rounded-full border-2 border-white/90 text-[11px] sm:text-sm font-extrabold tracking-[0.12em] uppercase whitespace-nowrap">
                {isBn ? 'ট্রেন টিকিট' : 'TRAIN TICKET'}
              </div>
            </div>
            {/* Double Accent Line under Header */}
            <div className="h-[3px] bg-[#E3EEE7]" />
            <div className="h-[2px] bg-[#0B5A34]" />
          </div>

          {/* Ticket Body with Subtle National Memorial Watermark */}
          <div className="relative px-5 sm:px-6 py-4 space-y-3.5 overflow-hidden">
            {/* National Martyrs' Memorial Watermark SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 240 160"
              className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-40 opacity-[0.07] text-[#0B5A34]"
              fill="none"
            >
              <polygon points="120,8 92,148 148,148" fill="currentColor" />
              <polygon points="120,26 68,148 94,148" fill="currentColor" opacity="0.82" />
              <polygon points="120,26 172,148 146,148" fill="currentColor" opacity="0.82" />
              <polygon points="120,48 44,148 70,148" fill="currentColor" opacity="0.62" />
              <polygon points="120,48 196,148 170,148" fill="currentColor" opacity="0.62" />
              <polygon points="120,74 20,148 46,148" fill="currentColor" opacity="0.44" />
              <polygon points="120,74 220,148 194,148" fill="currentColor" opacity="0.44" />
              <rect x="10" y="148" width="220" height="4" fill="currentColor" />
            </svg>

            {/* Top Section: Passenger/Ticket/Route on Left + QR on Right */}
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex-1 space-y-3">
                {/* Row 1: Passenger Name + Ticket No */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2.5 border-b border-[#0B5A34]/30">
                  <div className="flex items-start gap-2.5">
                    <User className="w-5 h-5 text-[#0B5A34] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-[11px] font-bold text-[#0B5A34]">
                        {isBn ? 'যাত্রীর নাম' : 'Passenger Name'}
                      </span>
                      <span className="block text-sm sm:text-[15px] font-extrabold text-[#111827] truncate">
                        {passenger.name}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Ticket className="w-5 h-5 text-[#0B5A34] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-[11px] font-bold text-[#0B5A34]">
                        {isBn ? 'টিকিট নং' : 'Ticket No.'}
                      </span>
                      <span className="block text-sm sm:text-[15px] font-extrabold text-[#111827] font-mono tabular-nums tracking-tight">
                        {ticketNo}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Row 2: From -> To */}
                <div className="flex flex-wrap items-center gap-3 sm:gap-5 pt-0.5">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-5 h-5 text-[#0B5A34] mt-0.5 shrink-0" />
                    <div>
                      <span className="block text-[11px] font-bold text-[#0B5A34]">
                        {isBn ? 'প্রস্থান' : 'From'}
                      </span>
                      <span className="block text-sm sm:text-[15px] font-extrabold text-[#111827]">
                        {fromStation}
                      </span>
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className="text-xl font-bold text-[#0B5A34] px-1 select-none"
                  >
                    →
                  </span>

                  <div className="flex items-start gap-2">
                    <MapPin className="w-5 h-5 text-[#0B5A34] mt-0.5 shrink-0" />
                    <div>
                      <span className="block text-[11px] font-bold text-[#0B5A34]">
                        {isBn ? 'গন্তব্য' : 'To'}
                      </span>
                      <span className="block text-sm sm:text-[15px] font-extrabold text-[#111827]">
                        {toStation}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* QR Verification Square */}
              <div className="shrink-0 self-start sm:self-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR verification code for ${ticketNo}`}
                    className="w-24 h-24 rounded-md border border-[#0B5A34]/25 bg-white p-1"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-md border border-[#0B5A34]/20 bg-[#F7F5EE] flex items-center justify-center text-[10px] font-mono text-[#0B5A34]">
                    QR
                  </div>
                )}
              </div>
            </div>

            {/* Divider */}
            <div className="relative z-10 border-t border-[#0B5A34]/30" />

            {/* Row 3: Train Name | Train No. | Class | Seat / Coach */}
            <div className="relative z-10 grid grid-cols-2 sm:grid-cols-12 gap-y-3 sm:gap-y-0">
              <div className="sm:col-span-4 flex items-start gap-2 sm:pr-3 sm:border-r border-[#0B5A34]/35">
                <TrainFront className="w-5 h-5 text-[#0B5A34] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[11px] font-bold text-[#0B5A34]">
                    {isBn ? 'ট্রেনের নাম' : 'Train Name'}
                  </span>
                  <span className="block text-xs sm:text-[13.5px] font-extrabold text-[#111827] truncate">
                    {trainName}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-2 sm:px-3 sm:border-r border-[#0B5A34]/35">
                <span className="block text-[11px] font-bold text-[#0B5A34]">
                  {isBn ? 'ট্রেন নং' : 'Train No.'}
                </span>
                <span className="block text-xs sm:text-[13.5px] font-extrabold text-[#111827] tabular-nums">
                  {booking.train.number}
                </span>
              </div>

              <div className="sm:col-span-3 sm:px-3 sm:border-r border-[#0B5A34]/35">
                <span className="block text-[11px] font-bold text-[#0B5A34]">
                  {isBn ? 'শ্রেণি' : 'Class'}
                </span>
                <span className="block text-xs sm:text-[13.5px] font-extrabold text-[#111827] truncate">
                  {classNameDisplay}
                </span>
              </div>

              <div className="sm:col-span-3 flex items-start gap-2 sm:pl-3">
                <Armchair className="w-5 h-5 text-[#0B5A34] mt-0.5 shrink-0" />
                <div>
                  <span className="block text-[11px] font-bold text-[#0B5A34]">
                    {isBn ? 'আসন / কোচ' : 'Seat / Coach'}
                  </span>
                  <span className="block text-xs sm:text-[13.5px] font-extrabold text-[#111827] tabular-nums">
                    {coach} / {seat}
                  </span>
                </div>
              </div>
            </div>

            {/* Divider */}
            <div className="relative z-10 border-t border-[#0B5A34]/30" />

            {/* Row 4: Date | Departure Time | Fare */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-y-3 sm:gap-y-0 pb-1">
              <div className="flex items-start gap-2.5 sm:pr-3 sm:border-r border-[#0B5A34]/35">
                <Calendar className="w-5 h-5 text-[#0B5A34] mt-0.5 shrink-0" />
                <div>
                  <span className="block text-[11px] font-bold text-[#0B5A34]">
                    {isBn ? 'যাত্রার তারিখ' : 'Date'}
                  </span>
                  <span className="block text-sm font-extrabold text-[#111827] tabular-nums">
                    {formattedDate}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 sm:px-4 sm:border-r border-[#0B5A34]/35">
                <Clock className="w-5 h-5 text-[#0B5A34] mt-0.5 shrink-0" />
                <div>
                  <span className="block text-[11px] font-bold text-[#0B5A34]">
                    {isBn ? 'ছাড়ার সময়' : 'Departure Time'}
                  </span>
                  <span className="block text-sm font-extrabold text-[#111827] tabular-nums">
                    {departureTimeDisplay}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 sm:pl-4">
                <span className="text-xl font-black text-[#0B5A34] leading-none mt-1 select-none">
                  ৳
                </span>
                <div>
                  <span className="block text-[11px] font-bold text-[#0B5A34]">
                    {isBn ? 'ভাড়া (টাকা)' : 'Fare'}
                  </span>
                  <span className="block text-sm sm:text-base font-extrabold text-[#111827] tabular-nums">
                    {perTicketFare.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Emerald Accent Footer */}
          <div>
            <div className="h-[2px] bg-[#0B5A34]" />
            <div className="h-[3px] bg-[#E3EEE7]" />
            <div className="h-3.5 bg-[#0B5A34]" />
          </div>
        </div>

        {/* ================= PERFORATED VERTICAL DIVIDER ================= */}
        <div className="relative hidden md:flex flex-col items-center justify-between w-0">
          <span
            aria-hidden="true"
            className={`absolute -top-2.5 -left-2.5 w-5 h-5 rounded-full ${notchBgClass} border-b border-[#0B5A34]/35 z-20`}
          />
          <div className="h-full border-l-2 border-dashed border-[#0B5A34]/65" />
          <span
            aria-hidden="true"
            className={`absolute -bottom-2.5 -left-2.5 w-5 h-5 rounded-full ${notchBgClass} border-t border-[#0B5A34]/35 z-20`}
          />
        </div>

        {/* Mobile Horizontal Perforation */}
        <div className="md:hidden border-t-2 border-dashed border-[#0B5A34]/50" />

        {/* ================= RIGHT TEAR-OFF COUNTER STUB (~28%) ================= */}
        <div className="md:w-[28%] flex flex-col justify-between bg-white">
          <div className="px-4 sm:px-5 pt-4 pb-3 space-y-2.5">
            {/* Stub Crest + Bilingual Brand */}
            <div className="flex items-center gap-2">
              <RailEmblem variant="green" className="w-9 h-9 shrink-0" />
              <div className="h-7 w-[1.5px] bg-[#0B5A34]/75 shrink-0" />
              <div className="min-w-0 leading-tight">
                <p className="text-[12px] font-extrabold text-[#0B5A34] truncate">
                  বাংলাদেশ রেলওয়ে
                </p>
                <p className="text-[8.5px] font-extrabold tracking-[0.08em] uppercase text-[#0B5A34] truncate">
                  BANGLADESH RAILWAY
                </p>
              </div>
            </div>

            {/* Solid Dark Green Pill */}
            <div className="w-full py-1.5 px-3 rounded-full bg-[#0B5A34] text-white text-center text-xs font-extrabold tracking-[0.14em] uppercase">
              {isBn ? 'ট্রেন টিকিট' : 'TRAIN TICKET'}
            </div>

            {/* Compact Summary Fields */}
            <div className="space-y-2 pt-0.5 text-xs">
              <div className="flex items-start gap-2">
                <User className="w-4 h-4 text-[#0B5A34] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-[#0B5A34]">
                    {isBn ? 'যাত্রীর নাম' : 'Passenger Name'}
                  </span>
                  <span className="block text-xs font-extrabold text-[#111827] truncate">
                    {passenger.name}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Ticket className="w-4 h-4 text-[#0B5A34] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-[#0B5A34]">
                    {isBn ? 'টিকিট নং' : 'Ticket No.'}
                  </span>
                  <span className="block text-xs font-extrabold text-[#111827] font-mono tabular-nums">
                    {ticketNo}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#0B5A34] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-[#0B5A34]">
                    {isBn ? 'প্রস্থান' : 'From'}
                  </span>
                  <span className="block text-xs font-extrabold text-[#111827] truncate">
                    {fromStation}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#0B5A34] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-[#0B5A34]">
                    {isBn ? 'গন্তব্য' : 'To'}
                  </span>
                  <span className="block text-xs font-extrabold text-[#111827] truncate">
                    {toStation}
                  </span>
                </div>
              </div>
            </div>

            {/* Deterministic 1D Barcode */}
            <div className="pt-1.5 text-center">
              <svg
                viewBox={`0 0 ${totalBarWidth} 28`}
                className="w-full h-9 text-[#111827]"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {bars.map((bar, idx) => (
                  <rect
                    key={idx}
                    x={bar.x}
                    y={1}
                    width={bar.w}
                    height={26}
                    fill="currentColor"
                  />
                ))}
              </svg>
              <span className="block text-[10.5px] font-extrabold font-mono text-[#111827] tracking-wider tabular-nums mt-0.5">
                {ticketNo}
              </span>
            </div>
          </div>

          {/* Matching Bottom Emerald Accent Footer */}
          <div>
            <div className="h-[2px] bg-[#0B5A34]" />
            <div className="h-[3px] bg-[#E3EEE7]" />
            <div className="h-3.5 bg-[#0B5A34]" />
          </div>
        </div>
      </div>
    </article>
  );
}
