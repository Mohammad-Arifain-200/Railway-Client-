import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, Train } from 'lucide-react';
import { Language } from '../types';

export function NotFoundPage({ language }: { language: Language }) {
  const isBn = language === 'bn';
  return (
    <div className="min-h-[75vh] bg-[#F7F5EE] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-[#0B3B24]/12 shadow-[0_20px_50px_rgba(6,42,24,0.1)] p-8 sm:p-10 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#062A18] text-[#E4C28E] flex items-center justify-center">
          <Train className="w-8 h-8" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#C8462E]">
            {isBn ? 'ত্রুটি ৪০৪ · রুট পাওয়া যায়নি' : 'ERROR 404 · TRACK NOT FOUND'}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#062A18] mt-2">
            {isBn ? 'এই পেজটি পাওয়া যায়নি' : 'Page Not Found on This Route'}
          </h1>
          <p className="text-sm text-[#4A5D52] mt-2 leading-relaxed">
            {isBn
              ? 'আপনি যে ঠিকানাটি খুঁজছেন তা সরানো হয়েছে বা সঠিক নয়। অনুগ্রহ করে হোম পেজ বা ট্রেনের তালিকা দেখুন।'
              : 'The Bangladesh Railway route or page you requested could not be found. Return to the main concourse or browse active intercity trains.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#062A18] hover:bg-[#0B3B24] text-white text-xs sm:text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isBn ? 'হোম পেজে যান' : 'Return Home'}</span>
          </Link>
          <Link
            to="/trains"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#0B3B24]/20 bg-[#FAF9F4] text-[#062A18] text-xs sm:text-sm font-bold"
          >
            <Compass className="w-4 h-4 text-[#C8462E]" />
            <span>{isBn ? 'সকল ট্রেন দেখুন' : 'View All Trains'}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
