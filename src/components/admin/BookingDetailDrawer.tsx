import { useEffect } from 'react';
import {
  CheckCircle2,
  CreditCard,
  RotateCcw,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { localizeStation } from '../../data/railwayData';
import { ConfirmedBooking, Language } from '../../types';

interface BookingDetailDrawerProps {
  booking: ConfirmedBooking | null;
  language: Language;
  refundPercentage: number;
  busy: boolean;
  onClose: () => void;
  onRefund: (booking: ConfirmedBooking) => void;
  onDelete: (booking: ConfirmedBooking) => void;
}

export function BookingDetailDrawer({
  booking,
  language,
  refundPercentage,
  busy,
  onClose,
  onRefund,
  onDelete,
}: BookingDetailDrawerProps) {
  const isBn = language === 'bn';

  useEffect(() => {
    if (!booking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [booking, busy, onClose]);

  if (!booking) return null;

  const canRefund =
    booking.status !== 'cancelled' && booking.status !== 'completed';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#07120D]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="w-full max-w-lg bg-white h-full flex flex-col border-l border-[#0B3B24]/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#062A18] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <span className="text-[11px] text-[#E4C28E] font-semibold">
              {isBn ? 'টিকিট ও পেমেন্ট বিস্তারিত' : 'Ticket & Payment Inspection'}
            </span>
            <h3 className="font-mono text-lg font-bold tracking-tight">
              {booking.pnr}
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close booking details"
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* Status Summary */}
          <div className="p-4 rounded-xl bg-[#F7F5EE] border border-[#0B3B24]/12 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#062A18] text-sm">
                #{booking.train.number} {isBn ? booking.train.nameBn : booking.train.name}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded font-bold text-[11px] ${
                  booking.bookingStatus === 'CONFIRMED' || booking.bookingStatus === 'COMPLETED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : booking.bookingStatus === 'PENDING_PAYMENT'
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-red-100 text-[#9B2C2C]'
                }`}
              >
                {booking.bookingStatus}
              </span>
            </div>
            <p className="text-[#4A5D52]">
              {localizeStation(booking.fromStation || booking.train.from, language)} →{' '}
              {localizeStation(booking.toStation || booking.train.to, language)}
              {booking.departureTime ? ` · ${booking.departureTime}` : ''}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#4A5D52] pt-1 border-t border-[#0B3B24]/10 tabular-nums">
              <span>
                {isBn ? 'তারিখ:' : 'Journey Date:'}{' '}
                <strong className="text-[#062A18]">{booking.date}</strong>
              </span>
              <span>
                {isBn ? 'শ্রেণি ও কোচ:' : 'Class / Coach:'}{' '}
                <strong className="text-[#062A18]">
                  {booking.seatClass} · {booking.coach}
                </strong>
              </span>
              <span>
                {isBn ? 'আসন:' : 'Seats:'}{' '}
                <strong className="font-mono text-[#062A18]">
                  {booking.seats.join(', ')}
                </strong>
              </span>
            </div>
          </div>

          {/* Primary Contact & Verification */}
          <div className="space-y-2">
            <h4 className="font-serif text-sm font-bold text-[#062A18]">
              {isBn ? 'যাত্রীর তথ্য' : 'Passenger Roster'}
            </h4>
            <div className="p-3.5 rounded-xl border border-[#0B3B24]/12 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#4A5D52]">{isBn ? 'প্রধান যাত্রী' : 'Primary Contact'}</span>
                <span className="font-bold text-[#062A18]">{booking.passengerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A5D52]">{isBn ? 'মোবাইল' : 'Mobile'}</span>
                <span className="font-mono text-[#062A18]">{booking.passengerPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A5D52]">{isBn ? 'ইমেইল' : 'Email'}</span>
                <span className="text-[#062A18]">{booking.passengerEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A5D52]">NID / Passport</span>
                <span className="font-mono text-[#062A18]">{booking.nidOrPassport}</span>
              </div>
              {booking.verifiedByStaff && (
                <div className="flex items-center justify-between pt-1.5 border-t border-[#0B3B24]/10 text-emerald-700 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5" />
                    {isBn ? 'বোর্ডিং যাচাইকৃত' : 'Boarded / Verified'}
                  </span>
                  <span>
                    {booking.verifiedByStaff} ({booking.verifiedAt})
                  </span>
                </div>
              )}
            </div>

            <div className="divide-y divide-[#0B3B24]/10 rounded-xl border border-[#0B3B24]/12 overflow-hidden">
              {booking.passengers.map((p) => (
                <div
                  key={`${p.seat}-${p.name}`}
                  className="px-3.5 py-2.5 flex items-center justify-between bg-white"
                >
                  <div>
                    <span className="font-bold text-[#062A18]">{p.name}</span>
                    <span className="block text-[11px] text-[#4A5D52] font-mono">
                      {p.phone} {p.age ? `· Age ${p.age}` : ''} {p.gender ? `· ${p.gender}` : ''}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[#062A18] px-2 py-0.5 rounded bg-[#F7F5EE] border border-[#0B3B24]/10">
                    {p.seat}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Payment Summary */}
          <div className="space-y-2">
            <h4 className="font-serif text-sm font-bold text-[#062A18] flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#C8462E]" />
              <span>{isBn ? 'পেমেন্ট সারসংক্ষেপ' : 'Payment Settlement'}</span>
            </h4>
            <div className="p-3.5 rounded-xl border border-[#0B3B24]/12 space-y-1.5 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#4A5D52]">{isBn ? 'গেটওয়ে' : 'Gateway'}</span>
                <span className="uppercase font-bold text-[#062A18]">{booking.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A5D52]">{isBn ? 'ট্রানজ্যাকশন আইডি' : 'Transaction ID'}</span>
                <span className="font-mono text-[#062A18]">{booking.transactionId || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A5D52]">{isBn ? 'মোট ভাড়া' : 'Total Paid'}</span>
                <span className="font-bold text-[#062A18]">৳{booking.totalFare.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A5D52]">{isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status'}</span>
                <span className="inline-flex items-center gap-1 font-bold text-[#062A18]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {booking.paymentStatus}
                </span>
              </div>
              {booking.refundAmount !== undefined && booking.refundAmount > 0 && (
                <div className="flex justify-between text-[#9B2C2C] font-bold pt-1 border-t border-[#0B3B24]/10">
                  <span>{isBn ? 'রিফান্ড পরিমাণ' : 'Refunded Amount'}</span>
                  <span>৳{booking.refundAmount.toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Actions Footer */}
        <div className="p-4 border-t border-[#0B3B24]/12 bg-[#FAF9F4] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(booking)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#9B2C2C] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isBn ? 'বুকিং মুছে ফেলুন' : 'Delete Record'}</span>
          </button>

          {canRefund && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onRefund(booking)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C8462E] hover:bg-[#AE3923] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? `বাতিল ও ${refundPercentage}% রিফান্ড`
                  : `Cancel & Refund (${refundPercentage}%)`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
