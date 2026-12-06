import { getUiStrings, type Language } from '../game/i18n';
import type { DinoAbilityId } from '../game/types';

export function JurassicTitleEmblem({ language = 'it' }: { language?: Language }) {
  const t = getUiStrings(language);
  return (
    <svg
      viewBox="0 0 460 156"
      className="w-full max-w-[430px] h-auto drop-shadow-[0_10px_22px_rgba(8,14,10,0.72)]"
      role="img"
      aria-label={t.emblemAriaLabel}
    >
      <defs>
        <linearGradient id="amberCarve" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="52%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="fernRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1f4d32" />
          <stop offset="50%" stopColor="#2e6f46" />
          <stop offset="100%" stopColor="#1f4d32" />
        </linearGradient>
      </defs>

      {/* Carved Jurassic stone crest emblem behind lockup */}
      <path
        d="M22 38 L52 14 L104 20 L132 10 L176 22 L396 18 L440 44 L428 118 L382 142 L68 144 L16 116 Z"
        fill="#132117"
        fillOpacity="0.88"
        stroke="#d99b38"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />

      {/* Subtle prehistoric fern silhouettes on corners */}
      <path
        d="M28 112 Q45 88 74 96 Q52 104 42 124 Z"
        fill="#3e8e52"
        opacity="0.72"
      />
      <path
        d="M428 52 Q404 40 384 56 Q408 58 422 72 Z"
        fill="#3e8e52"
        opacity="0.72"
      />

      {/* Three claw slash accents on top-right */}
      <path
        d="M372 28 L392 48 M386 24 L408 46 M402 28 L418 46"
        stroke="#fbbf24"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.82"
      />

      {/* Main carved title text */}
      <text
        x="230"
        y="84"
        textAnchor="middle"
        fontFamily="Fredoka, Plus Jakarta Sans, sans-serif"
        fontWeight="700"
        fontSize="54"
        letterSpacing="2"
        fill="url(#amberCarve)"
        stroke="#0e1710"
        strokeWidth="7"
        paintOrder="stroke fill"
      >
        {t.emblemTitle}
      </text>

      {/* Lower jungle plaque ribbon */}
      <path
        d="M78 102 L382 102 L392 128 L68 128 Z"
        fill="url(#fernRibbon)"
        stroke="#d99b38"
        strokeWidth="2"
      />
      <text
        x="230"
        y="121"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontWeight="800"
        fontSize="14.5"
        letterSpacing="3.4"
        fill="#fef3c7"
      >
        {t.emblemSubtitle}
      </text>
    </svg>
  );
}

export function HeartSocketIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 28 28" className="w-7 h-7" aria-hidden="true">
      <path
        d="M14 24.5C14 24.5 3.5 18 3.5 10.2C3.5 6.4 6.5 3.5 10 3.5C12 3.5 13.3 4.6 14 5.9C14.7 4.6 16 3.5 18 3.5C21.5 3.5 24.5 6.4 24.5 10.2C24.5 18 14 24.5 14 24.5Z"
        fill={filled ? '#ef4444' : '#18241c'}
        stroke="#0c140e"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {filled ? (
        <>
          <path
            d="M8.5 8.5C9.3 7.3 10.7 6.8 11.9 7.3"
            stroke="#fecaca"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M14 21.8C14 21.8 6.4 16.8 6.4 10.8"
            stroke="#b91c1c"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.55"
          />
        </>
      ) : (
        <path
          d="M9.5 10.5 L12.5 13.5 L16 11 L18.5 15"
          stroke="#4b5e50"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}

export function AmberGemIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 20,9 16.5,22 7.5,22 4,9"
        fill="#f59e0b"
        stroke="#121c14"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon points="12,4 17.5,9.5 12,13 6.5,9.5" fill="#fde68a" opacity="0.85" />
      <polygon points="12,13 17.5,9.5 15,20 12,20" fill="#b45309" opacity="0.65" />
    </svg>
  );
}

export function GoldenEggIcon({
  collected = true,
  className = 'w-6 h-6',
}: {
  collected?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5C8.3 2.5 5 9.2 5 14.5C5 18.8 8.1 21.5 12 21.5C15.9 21.5 19 18.8 19 14.5C19 9.2 15.7 2.5 12 2.5Z"
        fill={collected ? '#facc15' : '#1b291f'}
        stroke="#101812"
        strokeWidth="2"
      />
      {collected ? (
        <>
          <ellipse cx="9.6" cy="9.5" rx="1.6" ry="3" fill="#fef9c3" opacity="0.85" />
          <circle cx="14.5" cy="14.5" r="1.6" fill="#ca8a04" opacity="0.7" />
          <circle cx="11.2" cy="17.2" r="1.2" fill="#ca8a04" opacity="0.7" />
        </>
      ) : (
        <path
          d="M9 13 L11.5 15 L15 11.5"
          stroke="#4b6352"
          strokeWidth="1.4"
          strokeLinecap="round"
          fill="none"
          opacity="0.6"
        />
      )}
    </svg>
  );
}

export function StarIcon({
  earned = true,
  className = 'w-4 h-4',
}: {
  earned?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.4L14.9 8.3L21.4 9.2L16.7 13.8L17.8 20.3L12 17.2L6.2 20.3L7.3 13.8L2.6 9.2L9.1 8.3L12 2.4Z"
        fill={earned ? '#fbbf24' : '#1b291f'}
        stroke={earned ? '#92400e' : '#3a5442'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {earned && (
        <path
          d="M12 5.4L13.7 8.9L17.5 9.5"
          stroke="#fef9c3"
          strokeWidth="1.4"
          strokeLinecap="round"
          fill="none"
          opacity="0.85"
        />
      )}
    </svg>
  );
}

export function AbilityIcon({
  id,
  className = 'w-6 h-6',
}: {
  id: DinoAbilityId;
  className?: string;
}) {
  if (id === 'doubleJump') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M4 18C6 11 11 5 20 4C18 10 15 14 11 16L13 20L8 18L4 18Z"
          fill="#38bdf8"
          stroke="#0c1720"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path d="M9 13 L17 7" stroke="#e0f2fe" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'charge') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M3 16L10 6L13 11L21 8L15 19L11 15L3 16Z"
          fill="#f59e0b"
          stroke="#1c1308"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path d="M11 11L17 9.5" stroke="#fef3c7" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'roar') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r="4"
          fill="#ef4444"
          stroke="#1c0d0d"
          strokeWidth="1.8"
        />
        <path
          d="M6.5 6.5C3.5 9.5 3.5 14.5 6.5 17.5M17.5 6.5C20.5 9.5 20.5 14.5 17.5 17.5"
          stroke="#fca5a5"
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5L20 6V12.5C20 17.2 16.4 20.4 12 22C7.6 20.4 4 17.2 4 12.5V6L12 2.5Z"
        fill="#eab308"
        stroke="#1c1607"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M12 5.5V18.5" stroke="#fef9c3" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}
