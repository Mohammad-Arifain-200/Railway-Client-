import { X } from 'lucide-react';
import { FAQS } from '../data/railwayData';
import { Language } from '../types';

export type PolicyTopic = 'faqs' | 'contact' | 'terms' | 'privacy' | null;

interface InfoModalProps {
  language: Language;
  topic: PolicyTopic;
  onClose: () => void;
  onGoToContact: () => void;
}

export function InfoModal({ language, topic, onClose, onGoToContact }: InfoModalProps) {
  if (!topic) return null;
  const isBn = language === 'bn';

  const titles: Record<Exclude<PolicyTopic, null>, string> = isBn
    ? {
        faqs: 'সচরাচর জিজ্ঞাসিত প্রশ্নোত্তর',
        contact: 'বাংলাদেশ রেলওয়ে যোগাযোগ',
        terms: 'যাত্রী পরিবহন শর্তাবলী',
        privacy: 'যাত্রী গোপনীয়তা নীতি',
      }
    : {
        faqs: 'Frequently Asked Questions',
        contact: 'Contact Bangladesh Railway',
        terms: 'Terms & Conditions of Carriage',
        privacy: 'Passenger Privacy Policy',
      };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B3B24]/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FAF9F4] rounded-2xl shadow-2xl border border-[#0B3B24]/15 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#0B3B24] text-white flex items-center justify-between">
          <h3 className="font-serif text-xl font-bold">{titles[topic]}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[65vh] overflow-y-auto space-y-4 text-sm text-[#2F4538]">
          {topic === 'faqs' &&
            FAQS.map((f) => (
              <div key={f.question} className="pb-3 border-b border-[#0B3B24]/10 last:border-0">
                <p className="font-bold text-[#0B3B24]">{isBn ? f.questionBn : f.question}</p>
                <p className="mt-1 text-xs sm:text-sm text-[#4A5D52] leading-relaxed">
                  {isBn ? f.answerBn : f.answer}
                </p>
              </div>
            ))}

          {topic === 'contact' && (
            <div className="space-y-3">
              <p>
                <strong>{isBn ? '২৪/৭ হেল্পলাইন:' : '24/7 Helpline:'}</strong>{' '}
                {isBn
                  ? 'দেশের যেকোনো মোবাইল নম্বর থেকে ১৩১ অথবা +৮৮০ ২-৯৫৬১২০০ নম্বরে কল করুন।'
                  : 'Dial 131 from any mobile network inside Bangladesh or +880 2-9561200.'}
              </p>
              <p>
                <strong>{isBn ? 'সদর দপ্তর:' : 'Headquarters:'}</strong>{' '}
                {isBn
                  ? 'রেল ভবন, ১৬ আব্দুল গণি রোড, ঢাকা ১০০০।'
                  : 'Rail Bhaban, 16 Abdul Gani Road, Dhaka 1000.'}
              </p>
              <p>
                <strong>{isBn ? 'ইমেইল:' : 'Email:'}</strong> support@railway.gov.bd
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToContact();
                }}
                className="mt-2 inline-flex items-center px-4 py-2 rounded-lg bg-[#0B3B24] text-white text-xs font-semibold cursor-pointer"
              >
                {isBn ? 'আমাদের সম্পর্কে পাতায় প্রশ্ন পাঠান' : 'Open Inquiry Form on About Page'}
              </button>
            </div>
          )}

          {topic === 'terms' && (
            <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed">
              {isBn ? (
                <>
                  <p>
                    ১. সকল ই-টিকিট অহস্তান্তরযোগ্য এবং কেবল টিকিটে উল্লেখিত যাত্রীর মূল NID বা পাসপোর্ট যাচাই সাপেক্ষে বৈধ।
                  </p>
                  <p>
                    ২. নির্ধারিত যাত্রা শুরুর অন্তত ৩০ মিনিট আগে স্টেশনের প্ল্যাটফর্মে উপস্থিত থাকার পরামর্শ দেওয়া হচ্ছে।
                  </p>
                  <p>
                    ৩. একজন যাত্রী একটি বুকিংয়ে সর্বোচ্চ ৫টি আসন এবং আজ থেকে ৭ দিনের মধ্যে অগ্রিম টিকিট কাটতে পারবেন।
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. All e-tickets are non-transferable and valid only for the passenger named on
                    the booking along with original NID/Passport verification.
                  </p>
                  <p>
                    2. Passengers are advised to arrive at the station platform at least 30 minutes
                    prior to scheduled departure.
                  </p>
                  <p>
                    3. Maximum 5 tickets per booking within the 7-day advance window; cancellations follow official cancellation refund rules.
                  </p>
                </>
              )}
            </div>
          )}

          {topic === 'privacy' && (
            <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed">
              {isBn ? (
                <>
                  <p>
                    বাংলাদেশ রেলওয়ে কেবল টিকিট ইস্যু, অনবোর্ড যাচাই এবং জরুরি নিরাপত্তা বার্তার জন্য যাত্রীর নাম, মোবাইল নম্বর ও পরিচয়পত্রের তথ্য সংগ্রহ করে।
                  </p>
                  <p>
                    ব্যক্তিগত তথ্য এনক্রিপ্টেড থাকে এবং অননুমোদিত তৃতীয় পক্ষের সাথে কখনোই শেয়ার করা হয় না।
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Bangladesh Railway collects passenger name, mobile number, and national ID strictly
                    for ticket issuance, onboard verification, and emergency safety alerts.
                  </p>
                  <p>
                    Personal passenger records are encrypted and never shared with unauthorized third
                    parties.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
