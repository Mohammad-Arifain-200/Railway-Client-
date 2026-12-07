interface RailEmblemProps {
  variant?: 'green' | 'white';
  className?: string;
}

export function RailEmblem({ variant = 'green', className = 'w-11 h-11' }: RailEmblemProps) {
  const outerStroke = variant === 'white' ? '#F8DF8C' : '#D8A21A';
  const ringBg = variant === 'white' ? '#0C5B2D' : '#086330';
  const accentText = '#F6D147';

  return (
    <svg
      viewBox="0 0 120 132"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Bangladesh Railway Crest"
    >
      {/* Top Shapla (Water Lily) Medallion */}
      <circle cx="60" cy="17" r="13" fill="#FFFFFF" stroke={outerStroke} strokeWidth="3.2" />
      <circle cx="60" cy="17" r="10.5" fill="#F9FAFB" stroke={ringBg} strokeWidth="0.9" />
      {/* Stylized National Shapla Petals */}
      <path d="M60 8 C58 13, 58 18, 60 22 C62 18, 62 13, 60 8 Z" fill="#086330" />
      <path d="M53 11 C53 16, 55 20, 58.5 22.5 C57 18, 55.5 13.5, 53 11 Z" fill="#086330" />
      <path d="M67 11 C67 16, 65 20, 61.5 22.5 C63 18, 64.5 13.5, 67 11 Z" fill="#086330" />
      <path d="M49 16 C51.5 20, 54.5 22, 58 23.5 C55 20.5, 52 18, 49 16 Z" fill="#0A7A3B" />
      <path d="M71 16 C68.5 20, 65.5 22, 62 23.5 C65 20.5, 68 18, 71 16 Z" fill="#0A7A3B" />
      <path d="M52 24.5 Q60 26.5 68 24.5" stroke="#086330" strokeWidth="1.4" strokeLinecap="round" />

      {/* Outer Gold Rope Ring */}
      <circle cx="60" cy="70" r="48" fill="#FFFFFF" stroke={outerStroke} strokeWidth="3.6" />
      <circle cx="60" cy="70" r="44.5" fill={ringBg} />
      <circle cx="60" cy="70" r="32.5" fill="#FFFFFF" stroke={outerStroke} strokeWidth="2.2" />

      {/* Curved Top Bangla Text Path */}
      <defs>
        <path id="brTopArc" d="M 21,70 A 39,39 0 0,1 99,70" />
      </defs>
      <text
        fill={accentText}
        fontSize="8.8"
        fontWeight="800"
        letterSpacing="0.5"
        fontFamily="Noto Sans Bengali, sans-serif"
      >
        <textPath href="#brTopArc" startOffset="50%" textAnchor="middle">
          বাংলাদেশ রেলওয়ে
        </textPath>
      </text>

      {/* Bottom Establishment Rope Knot & Gold Ornamental Finial */}
      <path
        d="M52 114 L60 128 L68 114 C65 117, 55 117, 52 114 Z"
        fill="#EAB82E"
        stroke="#A4740E"
        strokeWidth="1.2"
      />
      <rect x="52" y="106" width="16" height="9" rx="3" fill={ringBg} stroke={outerStroke} strokeWidth="1.4" />
      <text x="60" y="113" textAnchor="middle" fill={accentText} fontSize="6.5" fontWeight="700">
        ১৯৭১
      </text>

      {/* Ornamental Red & Gold Cross Quadrants inside Inner Ring */}
      <path d="M60 39 L70 50 L60 58 L50 50 Z" fill="#D42F27" stroke={outerStroke} strokeWidth="1" />
      <path d="M60 101 L70 90 L60 82 L50 90 Z" fill="#D42F27" stroke={outerStroke} strokeWidth="1" />
      <path d="M29 70 L40 60 L48 70 L40 80 Z" fill="#D42F27" stroke={outerStroke} strokeWidth="1" />
      <path d="M91 70 L80 60 L72 70 L80 80 Z" fill="#D42F27" stroke={outerStroke} strokeWidth="1" />

      {/* Top Quadrant: Royal Bengal Tiger Emblem */}
      <g transform="translate(60, 44)">
        <ellipse cx="0" cy="0" rx="7.5" ry="5.5" fill="#F29F24" stroke="#3B2106" strokeWidth="0.9" />
        <circle cx="-4.5" cy="-4" r="1.6" fill="#F29F24" stroke="#3B2106" strokeWidth="0.7" />
        <circle cx="4.5" cy="-4" r="1.6" fill="#F29F24" stroke="#3B2106" strokeWidth="0.7" />
        <path d="M-4 -1.5 L-1.5 -0.5 M4 -1.5 L1.5 -0.5" stroke="#1E1308" strokeWidth="1" />
        <circle cx="-2.4" cy="-0.6" r="0.8" fill="#1E1308" />
        <circle cx="2.4" cy="-0.6" r="0.8" fill="#1E1308" />
        <ellipse cx="0" cy="2.2" rx="2.3" ry="1.6" fill="#FFF2D6" />
        <path d="M-1 1.5 L1 1.5 L0 2.7 Z" fill="#2A120A" />
      </g>

      {/* Left Quadrant: Green Jute / Sugarcane Stalks */}
      <g stroke="#0A6633" strokeWidth="1.3" strokeLinecap="round">
        <line x1="33.5" y1="62" x2="33.5" y2="79" />
        <line x1="37" y1="60" x2="37" y2="80" />
        <line x1="40.5" y1="62" x2="40.5" y2="79" />
        <path d="M31.5 65 L33.5 62 L35.5 65 M35 63 L37 60 L39 63 M38.5 65 L40.5 62 L42.5 65" fill="none" />
      </g>

      {/* Right Quadrant: Golden Paddy Sheaves */}
      <g stroke="#CA9314" strokeWidth="1.2" strokeLinecap="round">
        <path d="M83 80 Q80 71 78 62" />
        <path d="M83 80 Q84 70 85 60" />
        <path d="M83 80 Q87 72 89 64" />
        <ellipse cx="78" cy="64" rx="1.4" ry="2.2" fill="#E6B830" stroke="none" />
        <ellipse cx="85" cy="62" rx="1.4" ry="2.4" fill="#E6B830" stroke="none" />
        <ellipse cx="88.5" cy="66" rx="1.3" ry="2.1" fill="#E6B830" stroke="none" />
      </g>

      {/* Bottom Quadrant: Heritage Elephant */}
      <g transform="translate(60, 95.5)">
        <ellipse cx="0" cy="0" rx="5.5" ry="3.5" fill="#6F7779" />
        <circle cx="-4.2" cy="-1.2" r="2.5" fill="#6F7779" />
        <path d="M-6.5 -1 Q-8.2 1.5 -6.2 2.5" stroke="#6F7779" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        <line x1="-3" y1="2.5" x2="-3" y2="5.5" stroke="#535A5C" strokeWidth="1.3" />
        <line x1="3" y1="2.5" x2="3" y2="5.5" stroke="#535A5C" strokeWidth="1.3" />
      </g>

      {/* Center Crimson & Gold Medallion Ring */}
      <circle cx="60" cy="70" r="18.5" fill="#D42F27" stroke="#FFFFFF" strokeWidth="1.4" />
      <circle cx="60" cy="70" r="14.5" fill="#F2C849" stroke="#FFFFFF" strokeWidth="1" />

      {/* Iconic Blue-Yellow-Red Bangladesh Railway Locomotive Front View */}
      <g transform="translate(60, 70)">
        {/* Loco Body */}
        <rect x="-8.5" y="-10" width="17" height="17" rx="3" fill="#175C8B" stroke="#0C2338" strokeWidth="0.9" />
        {/* Roof & Dual Headlights */}
        <rect x="-4.5" y="-12" width="9" height="2.4" rx="1" fill="#324B5C" />
        <circle cx="-1.8" cy="-10.8" r="0.8" fill="#FFF3B0" />
        <circle cx="1.8" cy="-10.8" r="0.8" fill="#FFF3B0" />
        {/* Cab Windshields */}
        <rect x="-6.5" y="-8" width="5.3" height="4.2" rx="0.8" fill="#D9EEF7" stroke="#0C2338" strokeWidth="0.6" />
        <rect x="1.2" y="-8" width="5.3" height="4.2" rx="0.8" fill="#D9EEF7" stroke="#0C2338" strokeWidth="0.6" />
        {/* Signature Yellow V-Chevron & Red BR Monogram */}
        <path d="M-8.5 -2.2 L0 3 L8.5 -2.2 L8.5 3.8 L-8.5 3.8 Z" fill="#F5D042" />
        <circle cx="0" cy="-1.2" r="2.7" fill="#D42F27" stroke="#FFFFFF" strokeWidth="0.6" />
        {/* Marker Lights */}
        <circle cx="-5.5" cy="1.6" r="1" fill="#FFF199" />
        <circle cx="5.5" cy="1.6" r="1" fill="#FFF199" />
        {/* Lower Crimson Buffer & Cowcatcher */}
        <rect x="-8.5" y="3.8" width="17" height="3.2" fill="#D42F27" />
        <path d="M-9.5 7 L9.5 7 L7 11.2 L-7 11.2 Z" fill="#B5211A" stroke="#0C2338" strokeWidth="0.7" />
        <line x1="-4" y1="7" x2="-3" y2="11.2" stroke="#F5D042" strokeWidth="0.6" />
        <line x1="0" y1="7" x2="0" y2="11.2" stroke="#F5D042" strokeWidth="0.6" />
        <line x1="4" y1="7" x2="3" y2="11.2" stroke="#F5D042" strokeWidth="0.6" />
      </g>
    </svg>
  );
}
