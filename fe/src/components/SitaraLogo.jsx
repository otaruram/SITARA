import React from 'react';

/**
 * SitaraLogo — Official Hallmark Civic Insignia for SITARA (sitara.biz.id)
 * Features the 8-pointed guiding star of vigilance, civic shield, and emergency triage beacon.
 */
export default function SitaraLogo({ 
  size = 'md', 
  variant = 'mark', 
  showDomain = false,
  showBadge = true,
  className = '' 
}) {
  // Sizing tokens
  const sizeMap = {
    xs: { dim: 24, text: 'text-base', sub: 'text-[9px]' },
    sm: { dim: 32, text: 'text-lg', sub: 'text-[10px]' },
    md: { dim: 40, text: 'text-xl sm:text-2xl', sub: 'text-[11px]' },
    lg: { dim: 48, text: 'text-2xl sm:text-3xl', sub: 'text-xs' },
    xl: { dim: 56, text: 'text-3xl sm:text-4xl', sub: 'text-xs' },
  };

  const currentSize = typeof size === 'string' ? sizeMap[size] || sizeMap.md : { dim: size, text: 'text-xl', sub: 'text-[11px]' };
  const px = currentSize.dim;

  // The Pure Vector Emblem
  const EmblemMark = (
    <div 
      style={{ width: `${px}px`, height: `${px}px` }} 
      className={`relative shrink-0 rounded-lg overflow-hidden shadow-sm border border-stone-800/80 bg-stone-900 group-hover:border-orange-500/60 transition-all ${className}`}
    >
      <svg 
        viewBox="0 0 512 512" 
        width="100%" 
        height="100%" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="block"
      >
        <defs>
          <radialGradient id={`logo-bg-${px}`} cx="50%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#24221E"/>
            <stop offset="100%" stopColor="#12110F"/>
          </radialGradient>
          <linearGradient id={`logo-gold-${px}`} x1="120" y1="80" x2="392" y2="432" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A"/>
            <stop offset="35%" stopColor="#F59E0B"/>
            <stop offset="100%" stopColor="#B45309"/>
          </linearGradient>
          <linearGradient id={`logo-vermilion-${px}`} x1="200" y1="140" x2="350" y2="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF6B35"/>
            <stop offset="50%" stopColor="#EA580C"/>
            <stop offset="100%" stopColor="#9A3412"/>
          </linearGradient>
          <linearGradient id={`logo-ivory-${px}`} x1="180" y1="120" x2="320" y2="320" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF"/>
            <stop offset="100%" stopColor="#E7E5E4"/>
          </linearGradient>
        </defs>

        {/* Squircle Plinth & Hairline Borders */}
        <rect width="512" height="512" fill={`url(#logo-bg-${px})`}/>
        <rect x="12" y="12" width="488" height="488" rx="72" stroke="#38342E" strokeWidth="4" fill="none"/>
        <rect x="22" y="22" width="468" height="468" rx="64" stroke="#EA580C" strokeWidth="2" strokeOpacity="0.35" fill="none"/>

        {/* Concentric Compass Ticks */}
        <circle cx="256" cy="256" r="195" stroke="#3F3931" strokeWidth="3" strokeDasharray="6 10" fill="none"/>
        <line x1="256" y1="44" x2="256" y2="68" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round"/>
        <line x1="256" y1="444" x2="256" y2="468" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round"/>
        <line x1="44" y1="256" x2="68" y2="256" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round"/>
        <line x1="444" y1="256" x2="468" y2="256" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round"/>

        {/* Civic Heraldic Shield Contour */}
        <path 
          d="M256 82 L384 154 V276 C384 350 326 408 256 434 C186 408 128 350 128 276 V154 L256 82 Z" 
          fill="#191815" 
          stroke={`url(#logo-gold-${px})`} 
          strokeWidth="6" 
          strokeLinejoin="round"
        />
        
        {/* Inner Shield Facet */}
        <path 
          d="M256 106 L360 166 V266 C360 328 312 380 256 404 C200 380 152 328 152 266 V166 L256 106 Z" 
          fill="#131210" 
          stroke="#443D34" 
          strokeWidth="2.5" 
          strokeLinejoin="round"
        />

        {/* 8-Pointed Sitara Star Points */}
        <polygon points="256,122 266,220 256,232 246,220" fill={`url(#logo-gold-${px})`}/>
        <polygon points="256,384 266,286 256,274 246,286" fill={`url(#logo-gold-${px})`}/>
        <polygon points="384,253 286,243 274,253 286,263" fill={`url(#logo-gold-${px})`}/>
        <polygon points="128,253 226,243 238,253 226,263" fill={`url(#logo-gold-${px})`}/>
        <polygon points="346,163 275,235 267,243 277,251" fill="#D97706" opacity="0.8"/>
        <polygon points="166,163 237,235 245,243 235,251" fill="#D97706" opacity="0.8"/>
        <polygon points="346,343 275,271 267,263 277,255" fill="#D97706" opacity="0.8"/>
        <polygon points="166,343 237,271 245,263 235,255" fill="#D97706" opacity="0.8"/>

        {/* Architectural Monogram 'S' */}
        <path 
          d="M298 172 C330 172 344 192 340 216 C336 240 312 254 286 262 L250 274 C228 281 216 290 214 304 C211 322 228 334 254 334 C282 334 306 322 316 312 L328 332 C312 348 284 362 250 362 C206 362 182 338 186 300 C190 268 220 252 248 244 L282 232 C304 225 312 216 314 206 C316 194 306 186 288 186 C264 186 240 198 228 208 L216 188 C234 174 266 172 298 172 Z" 
          fill={`url(#logo-ivory-${px})`}
        />

        {/* Emergency Vermilion Beacon Core */}
        <polygon points="256,220 274,250 256,280 238,250" fill={`url(#logo-vermilion-${px})`}/>
        <circle cx="256" cy="250" r="8" fill="#FFFFFF"/>
        <circle cx="256" cy="250" r="16" stroke="#EA580C" strokeWidth="3" fill="none"/>
      </svg>
    </div>
  );

  if (variant === 'mark') {
    return EmblemMark;
  }

  // Full Horizontal Lockup
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {EmblemMark}

      <div>
        <div className="flex items-center gap-2">
          <span className={`${currentSize.text} font-serif-display font-bold tracking-tight text-[var(--text-primary)] leading-none`}>
            SITARA
          </span>
          {showBadge && (
            <span className="font-mono-code text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded border border-orange-500/30 text-orange-600 bg-orange-500/10">
              AI Triage
            </span>
          )}
        </div>
        <p className={`${currentSize.sub} font-mono-code text-[var(--text-muted)] tracking-tight`}>
          {showDomain ? 'sitara.biz.id • Portal RT/RW' : 'Wilayah Tanggap Mandiri Warga & RT'}
        </p>
      </div>
    </div>
  );
}
