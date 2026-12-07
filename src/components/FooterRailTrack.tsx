export function FooterRailTrack() {
  const coaches = [4, 62, 120, 178, 236, 294];

  return (
    <div
      className="relative w-full h-[58px] sm:h-[68px] overflow-hidden select-none leading-none bg-gradient-to-b from-[#F4F2E7] via-[#DFE7DA] to-[#17462F]"
      aria-hidden="true"
    >
      {/* Distant Drifting Morning Mist */}
      <div className="pointer-events-none absolute inset-x-0 top-1 flex justify-around opacity-60 animate-footer-cloud">
        <div className="w-20 h-2.5 rounded-full bg-white/65 blur-[1px]" />
        <div className="w-28 h-3 rounded-full bg-white/45 blur-[1px] mt-1.5" />
        <div className="w-16 h-2.5 rounded-full bg-white/55 blur-[1px]" />
      </div>

      {/* Scenic Horizon, Rolling Bengal Hills & Signal Gantry */}
      <svg
        viewBox="0 0 1440 68"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="footerSleekSky" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F4F2E7" stopOpacity="1" />
            <stop offset="48%" stopColor="#D7E4D5" stopOpacity="0.96" />
            <stop offset="82%" stopColor="#7EA38D" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#1B4D34" stopOpacity="1" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="1440" height="68" fill="url(#footerSleekSky)" />

        {/* Soft Distant Hills */}
        <path
          d="M0 49 Q210 34 430 47 T860 40 T1240 48 T1440 39 L1440 68 L0 68 Z"
          fill="#628571"
          opacity="0.25"
        />
        <path
          d="M0 53 Q290 40 580 51 T1080 44 T1440 50 L1440 68 L0 68 Z"
          fill="#35664C"
          opacity="0.32"
        />

        {/* Delicate Palm & Countryside Tree Silhouettes */}
        <g fill="#2C5A41" opacity="0.32">
          <path d="M52 53 L56 34 L60 53 Z" />
          <path d="M78 53 L83 30 L88 53 Z" />
          <circle cx="170" cy="46" r="7" />
          <circle cx="182" cy="47" r="5.5" />
          <path d="M510 53 L514 37 L518 53 Z" />
          <circle cx="815" cy="47" r="7.5" />
          <path d="M1110 53 L1114 35 L1118 53 Z" />
          <path d="M1345 53 L1350 32 L1355 53 Z" />
        </g>

        {/* Kilometer Milestone Post */}
        <g transform="translate(335, 34)" opacity="0.82">
          <rect x="0" y="6" width="2" height="14" fill="#183F2B" />
          <rect x="-5" y="0" width="12" height="7" rx="1.2" fill="#FAF9F4" stroke="#0B3B24" strokeWidth="0.7" />
          <rect x="-5" y="0" width="12" height="2" fill="#E4C28E" />
        </g>

        {/* Green Clear Signal Gantry */}
        <g transform="translate(1168, 22)" opacity="0.88">
          <rect x="0" y="0" width="2" height="31" fill="#183F2B" />
          <rect
            x="-2.5"
            y="1.5"
            width="7"
            height="10.5"
            rx="1.5"
            fill="#0B3B24"
            stroke="#E4C28E"
            strokeWidth="0.6"
          />
          <circle cx="1" cy="5.2" r="1.6" fill="#34D399" />
          <circle cx="1" cy="9" r="1.3" fill="#4B5563" />
        </g>
      </svg>

      {/* Detailed Multi-Layer Ballast, Sleepers & Dual Steel Rail Line */}
      <div className="absolute inset-x-0 bottom-0 h-[17px]">
        {/* Concrete Ballast Shoulder */}
        <div
          className="w-full h-[3px] opacity-75"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #98A39A 0px, #98A39A 3px, #586A5F 3px, #586A5F 6px)',
          }}
        />
        {/* Polished Champagne-Steel Upper Rail Head */}
        <div className="w-full h-[2px] bg-gradient-to-r from-[#A5B4AB] via-[#F2E2B6] to-[#A5B4AB] shadow-[0_1px_0_rgba(6,42,24,0.45)]" />
        {/* Timber / Concrete Cross-Sleepers */}
        <div
          className="w-full h-[5px] bg-[#1D432E]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #3D2B1F 0px, #3D2B1F 5px, #1B462F 5px, #1B462F 11px)',
          }}
        />
        {/* Lower Track Bed */}
        <div className="w-full h-[7px] bg-gradient-to-b from-[#133A25] to-[#082214]" />
      </div>

      {/* Compact, Sleek Long Multi-Coach Express Train */}
      <div className="absolute bottom-[13px] left-0 z-20 animate-footer-train pointer-events-none">
        <svg
          viewBox="0 0 460 22"
          className="w-[330px] sm:w-[450px] h-[17px] sm:h-[22px] overflow-visible drop-shadow-[0_2px_4px_rgba(6,26,17,0.28)]"
        >
          <defs>
            <linearGradient id="sleekFooterBeam" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#FFF099" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#FFF6C4" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#FFFCE6" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Soft Exhaust Smoke */}
          <g transform="translate(425, 3)">
            <circle cx="0" cy="0" r="1.8" fill="#E5EBE6" className="animate-smoke-1" style={{ transformOrigin: '0px 0px' }} />
            <circle cx="0" cy="0" r="2.1" fill="#F1F4EE" className="animate-smoke-2" style={{ transformOrigin: '0px 0px' }} />
            <circle cx="0" cy="0" r="1.9" fill="#DCE3DC" className="animate-smoke-3" style={{ transformOrigin: '0px 0px' }} />
          </g>

          {/* Warm Headlight Beam */}
          <path
            d="M448 11 L524 3 L524 19 Z"
            fill="url(#sleekFooterBeam)"
            className="animate-headlight-glow"
          />

          <g className="animate-train-chug">
            {/* 6 Sleek Compact Coaches */}
            {coaches.map((xPos, idx) => (
              <g key={xPos}>
                <path
                  d={`M${xPos} 7 Q${xPos + 27} 4.5 ${xPos + 54} 7 L${xPos + 54} 8.5 L${xPos} 8.5 Z`}
                  fill="#0A3520"
                  stroke="#E4C28E"
                  strokeWidth="0.45"
                />
                <rect
                  x={xPos}
                  y="8.5"
                  width="54"
                  height="9"
                  rx="1"
                  fill="#0E472A"
                  stroke="#E4C28E"
                  strokeWidth="0.45"
                />
                <rect
                  x={xPos + 0.8}
                  y="9.5"
                  width="52.4"
                  height="4.8"
                  rx="0.6"
                  fill={idx === 0 || idx === 5 ? '#145333' : '#C8462E'}
                />
                {[4, 12, 20, 28, 36, 44].map((wx) => (
                  <rect
                    key={wx}
                    x={xPos + wx}
                    y="10.4"
                    width="5.2"
                    height="3"
                    rx="0.6"
                    fill="#FFF3BA"
                    stroke="#082817"
                    strokeWidth="0.4"
                  />
                ))}
                <rect x={xPos} y="15.2" width="54" height="0.9" fill="#E4C28E" />
                <rect x={xPos + 1.5} y="17.5" width="51" height="1.4" rx="0.5" fill="#072214" />
                {/* Gangway */}
                <rect
                  x={xPos + 53.5}
                  y="9.5"
                  width="5"
                  height="7.5"
                  rx="0.5"
                  fill="#152B20"
                  stroke="#E4C28E"
                  strokeWidth="0.3"
                />
              </g>
            ))}

            {/* Sleek Express Locomotive */}
            <g>
              <path
                d="M352 6 L422 6 C432 6, 439 8.5, 443 11 L352 11 Z"
                fill="#0B3B24"
                stroke="#E4C28E"
                strokeWidth="0.45"
              />
              <rect
                x="420"
                y="3.8"
                width="6"
                height="2.2"
                rx="0.6"
                fill="#192823"
                stroke="#E4C28E"
                strokeWidth="0.4"
              />
              <path
                d="M352 8 L428 8 C437 8, 445 11.5, 448 17.5 L352 17.5 Z"
                fill="#0B3B24"
                stroke="#E4C28E"
                strokeWidth="0.5"
              />
              <path d="M425 8 L428 8 C437 8, 445 11.5, 448 17.5 L435 17.5 L425 12 Z" fill="#C8462E" />
              <path d="M352 14.5 L436 14.5 L446 16.2 L352 16.2 Z" fill="#E4C28E" />

              <rect x="359" y="9.8" width="12" height="3.2" rx="0.5" fill="#174E33" stroke="#E4C28E" strokeWidth="0.4" />
              <rect x="374" y="9.8" width="12" height="3.2" rx="0.5" fill="#174E33" stroke="#E4C28E" strokeWidth="0.4" />
              <rect x="389" y="9.8" width="9" height="3.2" rx="0.5" fill="#FFF3BA" stroke="#E4C28E" strokeWidth="0.4" />
              <path
                d="M402 9 L416 9 C420 9, 424 11, 427 13.5 L402 13.5 Z"
                fill="#FFF8D8"
                stroke="#E4C28E"
                strokeWidth="0.45"
              />

              <rect x="352" y="17.5" width="92" height="1.6" rx="0.4" fill="#072214" />
              <path d="M442 17 L452 20.2 L441 20.2 Z" fill="#C8462E" stroke="#E4C28E" strokeWidth="0.4" />
              <circle cx="445.5" cy="14.5" r="1.2" fill="#FFE873" />
            </g>
          </g>

          {/* Crisp Spinning Bogie Wheels */}
          {coaches.flatMap((xPos) => [xPos + 10, xPos + 17, xPos + 37, xPos + 44]).map((cx) => (
            <g key={cx} transform={`translate(${cx}, 20)`}>
              <g className="animate-wheel-spin-fast" style={{ transformOrigin: '0px 0px' }}>
                <circle cx="0" cy="0" r="1.8" fill="#C8462E" stroke="#E4C28E" strokeWidth="0.45" />
                <line x1="-1.2" y1="0" x2="1.2" y2="0" stroke="#FAF4E1" strokeWidth="0.35" />
                <line x1="0" y1="-1.2" x2="0" y2="1.2" stroke="#FAF4E1" strokeWidth="0.35" />
              </g>
            </g>
          ))}
          {[362, 371, 412, 421].map((cx) => (
            <g key={cx} transform={`translate(${cx}, 19.8)`}>
              <g className="animate-wheel-spin-fast" style={{ transformOrigin: '0px 0px' }}>
                <circle cx="0" cy="0" r="2.1" fill="#0B3B24" stroke="#E4C28E" strokeWidth="0.5" />
                <line x1="-1.4" y1="0" x2="1.4" y2="0" stroke="#FAF4E1" strokeWidth="0.4" />
                <line x1="0" y1="-1.4" x2="0" y2="1.4" stroke="#FAF4E1" strokeWidth="0.4" />
              </g>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
