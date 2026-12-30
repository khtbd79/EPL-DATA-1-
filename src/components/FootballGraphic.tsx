import React from 'react';
import type { NavSection } from '../types/epl';

interface FootballIconProps {
  className?: string;
}

export const FootballMark: React.FC<FootballIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="1.5" />
    <polygon
      points="16,10.2 21.4,14.1 19.3,20.4 12.7,20.4 10.6,14.1"
      fill="#0B111E"
      stroke="#0B111E"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <path
      d="M16 2.8V10.2M28.6 11.8L21.4 14.1M24 26.8L19.3 20.4M8 26.8L12.7 20.4M3.4 11.8L10.6 14.1"
      stroke="#0B111E"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const HeroFootballGraphic: React.FC<FootballIconProps> = ({
  className = 'h-full w-full',
}) => (
  <svg
    viewBox="0 0 540 320"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    preserveAspectRatio="xMaxYMid slice"
    className={className}
    aria-hidden="true"
  >
    <defs>
      {/* Subtle ambient crimson glow behind the ball */}
      <radialGradient id="heroRedGlow" cx="74%" cy="48%" r="54%">
        <stop offset="0%" stopColor="#D9232E" stopOpacity="0.28" />
        <stop offset="52%" stopColor="#8F1320" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#0E1626" stopOpacity="0" />
      </radialGradient>

      {/* Crisp low-opacity watermark sphere shading */}
      <radialGradient id="ballCrimsonBase" cx="40%" cy="32%" r="72%">
        <stop offset="0%" stopColor="#E63946" stopOpacity="0.46" />
        <stop offset="48%" stopColor="#A61421" stopOpacity="0.42" />
        <stop offset="86%" stopColor="#5C0913" stopOpacity="0.44" />
        <stop offset="100%" stopColor="#260309" stopOpacity="0.35" />
      </radialGradient>

      {/* Crisp highlighted panel gradient */}
      <linearGradient id="panelBright" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FF5A65" stopOpacity="0.26" />
        <stop offset="100%" stopColor="#B91C26" stopOpacity="0.14" />
      </linearGradient>

      {/* Crisp darker panel gradient */}
      <linearGradient id="panelDark" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#4F060E" stopOpacity="0.46" />
        <stop offset="100%" stopColor="#240207" stopOpacity="0.54" />
      </linearGradient>

      {/* Sweeping wave ribbon gradients */}
      <linearGradient id="waveRibbon1" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#C81924" stopOpacity="0" />
        <stop offset="48%" stopColor="#B91C26" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#EF2B36" stopOpacity="0.20" />
      </linearGradient>

      <linearGradient id="waveRibbon2" x1="10%" y1="100%" x2="95%" y2="15%">
        <stop offset="0%" stopColor="#7A0B17" stopOpacity="0" />
        <stop offset="55%" stopColor="#A61421" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#D9232E" stopOpacity="0.09" />
      </linearGradient>

      {/* Smooth horizontal fade from left text zone to right watermark */}
      <linearGradient id="leftFadeMaskGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="white" stopOpacity="0" />
        <stop offset="24%" stopColor="white" stopOpacity="0.4" />
        <stop offset="55%" stopColor="white" stopOpacity="0.88" />
        <stop offset="100%" stopColor="white" stopOpacity="1" />
      </linearGradient>

      <mask id="leftSoftFade">
        <rect x="0" y="0" width="540" height="320" fill="url(#leftFadeMaskGrad)" />
      </mask>

      {/* Crisp hexagonal mesh pattern */}
      <pattern
        id="hexMeshPattern"
        width="26"
        height="45"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(14)"
      >
        <path
          d="M13 0 L26 7.5 L26 22.5 L13 30 L0 22.5 L0 7.5 Z M13 30 L26 37.5 M13 30 L0 37.5"
          fill="none"
          stroke="#FF7078"
          strokeWidth="0.8"
          strokeOpacity="0.24"
        />
      </pattern>

      <clipPath id="heroBallClip">
        <circle cx="404" cy="144" r="142" />
      </clipPath>
    </defs>

    <g mask="url(#leftSoftFade)">
      {/* Subtle backlight */}
      <rect x="0" y="0" width="540" height="320" fill="url(#heroRedGlow)" />

      {/* Crisp ambient hex mesh texture on the right */}
      <circle cx="404" cy="144" r="208" fill="url(#hexMeshPattern)" opacity="0.34" />

      {/* Crisp curved crimson wave bands */}
      <path
        d="M110 330 C 235 280, 360 190, 548 35 L 548 165 C 400 250, 275 305, 165 330 Z"
        fill="url(#waveRibbon1)"
      />
      <path
        d="M55 325 C 210 290, 355 215, 548 115 L 548 255 C 390 295, 250 325, 110 330 Z"
        fill="url(#waveRibbon2)"
      />

      {/* Crisp dotted speed/motion arcs */}
      <path
        d="M80 315 C 215 280, 360 205, 545 88"
        stroke="#FF6B73"
        strokeOpacity="0.26"
        strokeWidth="1.5"
        strokeDasharray="3 7"
        strokeLinecap="round"
      />
      <path
        d="M115 325 C 245 292, 382 225, 545 122"
        stroke="#FF8A91"
        strokeOpacity="0.20"
        strokeWidth="1.3"
        strokeDasharray="2.5 6.5"
        strokeLinecap="round"
      />
      <path
        d="M155 332 C 280 302, 410 245, 545 156"
        stroke="#EF444E"
        strokeOpacity="0.18"
        strokeWidth="1.2"
        strokeDasharray="2 6"
        strokeLinecap="round"
      />

      {/* Crisp Watermark Football Sphere (sharp detail, subtle watermark transparency) */}
      <g clipPath="url(#heroBallClip)">
        <circle cx="404" cy="144" r="142" fill="url(#ballCrimsonBase)" />
        <circle cx="404" cy="144" r="142" fill="url(#hexMeshPattern)" opacity="0.68" />

        <polygon
          points="324,18 378,24 388,78 336,102 292,66"
          fill="url(#panelBright)"
          stroke="#FF8A91"
          strokeOpacity="0.24"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon
          points="446,16 508,42 522,102 468,124 422,74"
          fill="url(#panelBright)"
          stroke="#FF8A91"
          strokeOpacity="0.22"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon
          points="336,102 388,78 424,126 392,182 332,166"
          fill="url(#panelDark)"
          stroke="#FF6B73"
          strokeOpacity="0.26"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <polygon
          points="266,118 292,66 336,102 332,166 286,198 254,162"
          fill="url(#panelBright)"
          stroke="#FF8A91"
          strokeOpacity="0.24"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon
          points="332,166 392,182 406,244 352,276 302,244 286,198"
          fill="url(#panelBright)"
          stroke="#FF9CA3"
          strokeOpacity="0.26"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon
          points="424,126 468,124 504,178 466,228 406,244 392,182"
          fill="url(#panelDark)"
          stroke="#FF6B73"
          strokeOpacity="0.24"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <polygon
          points="406,244 466,228 504,268 456,294 388,288"
          fill="url(#panelDark)"
          stroke="#FF6B73"
          strokeOpacity="0.20"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        <path
          d="M378,24 L410,-4 M446,16 L418,-4 M292,66 L262,48 M522,102 L552,112 M504,178 L546,184 M352,276 L342,296 M302,244 L268,256"
          stroke="#FF8A91"
          strokeOpacity="0.24"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>

      {/* Clean subtle watermark perimeter stroke */}
      <circle
        cx="404"
        cy="144"
        r="142"
        stroke="#FF6B73"
        strokeOpacity="0.26"
        strokeWidth="1.4"
      />
    </g>
  </svg>
);

type WatermarkAsset = 'player-volley' | 'player-control' | 'goal-net' | 'crimson-ball';

interface WatermarkConfig {
  asset: WatermarkAsset;
  side: 'left' | 'right';
  flipX?: boolean;
  alt: string;
}

const WATERMARK_IMAGE_SRC: Record<WatermarkAsset, string> = {
  'player-volley': '/src/assets/images/real_player_volley_1797338063032.jpg',
  'player-control': '/src/assets/images/real_player_control_1797338064835.jpg',
  'goal-net': '/src/assets/images/real_goal_net_1797338066803.jpg',
  'crimson-ball': '/src/assets/images/real_crimson_ball_1797338066466.jpg',
};

const SECTION_WATERMARK_MAP: Record<NavSection, WatermarkConfig> = {
  dashboard: {
    asset: 'player-control',
    side: 'left',
    alt: 'Football player controlling the ball watermark',
  },
  standing: {
    asset: 'goal-net',
    side: 'left',
    flipX: true,
    alt: 'Stadium goal bar and net watermark',
  },
  formation: {
    asset: 'player-volley',
    side: 'right',
    alt: 'Football player executing volley kick watermark',
  },
  'data-entry': {
    asset: 'crimson-ball',
    side: 'left',
    flipX: true,
    alt: 'Crimson studio football watermark',
  },
  fixtures: {
    asset: 'goal-net',
    side: 'right',
    alt: 'Stadium goal net and match ball watermark',
  },
  'match-analysis': {
    asset: 'player-volley',
    side: 'right',
    alt: 'Football player volley kick watermark',
  },
  'ai-team': {
    asset: 'player-control',
    side: 'left',
    alt: 'Football player dribbling ball watermark',
  },
  invest: {
    asset: 'goal-net',
    side: 'right',
    alt: 'Stadium goal bar and net watermark',
  },
  settings: {
    asset: 'crimson-ball',
    side: 'right',
    alt: 'Crimson studio football watermark',
  },
};

interface PageWatermarkProps {
  activeSection: NavSection;
}

export const PageWatermark: React.FC<PageWatermarkProps> = ({ activeSection }) => {
  const { asset, side, flipX, alt } = SECTION_WATERMARK_MAP[activeSection];
  const isLeft = side === 'left';
  const isStanding = activeSection === 'standing';

  const positionClass = isStanding
    ? 'top-14 bottom-0 left-0 w-[68%] sm:w-[56%] lg:w-[50%]'
    : isLeft
      ? 'top-14 bottom-0 left-0 w-[320px] sm:w-[460px] lg:w-[600px]'
      : 'top-14 bottom-0 right-0 w-[320px] sm:w-[460px] lg:w-[600px]';

  const maskGradient = isStanding
    ? 'linear-gradient(90deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.88) 54%, rgba(0,0,0,0.38) 82%, rgba(0,0,0,0) 100%)'
    : isLeft
      ? 'radial-gradient(ellipse 92% 86% at 14% 62%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.78) 46%, rgba(0,0,0,0) 82%)'
      : 'radial-gradient(ellipse 92% 86% at 86% 62%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.78) 46%, rgba(0,0,0,0) 82%)';

  const layerClass = isStanding
    ? 'z-[5] opacity-[0.42] sm:opacity-[0.50]'
    : 'z-[15] opacity-[0.24] sm:opacity-[0.30]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed select-none overflow-hidden mix-blend-screen print:hidden ${layerClass} ${positionClass}`}
      style={{
        WebkitMaskImage: maskGradient,
        maskImage: maskGradient,
      }}
    >
      <div className="relative isolate h-full w-full">
        <img
          src={WATERMARK_IMAGE_SRC[asset]}
          alt={alt}
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover brightness-95 contrast-125 ${
            isStanding
              ? 'object-right'
              : isLeft
                ? 'object-left-bottom'
                : 'object-right-bottom'
          } ${flipX ? '-scale-x-100' : ''}`}
        />
        {/* Red-dark duotone wash so the real photo integrates natively as a crimson watermark */}
        <div className="pointer-events-none absolute inset-0 bg-[#D9232E]/40 mix-blend-color" />
        <div
          className="pointer-events-none absolute inset-0 mix-blend-multiply"
          style={{
            background: isLeft
              ? 'linear-gradient(135deg, rgba(110, 12, 22, 0.32) 0%, rgba(11, 17, 30, 0.42) 100%)'
              : 'linear-gradient(225deg, rgba(110, 12, 22, 0.32) 0%, rgba(11, 17, 30, 0.42) 100%)',
          }}
        />
      </div>
    </div>
  );
};
