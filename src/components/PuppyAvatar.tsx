import React from 'react';
import {
  PUPPY_BREEDS,
  PUPPY_COLLARS,
  type PuppyAccessory,
  type PuppyBreed,
  type PuppyCollar,
  type PuppyMood,
} from '../lib/couplePet';

interface PuppyAvatarProps {
  breed: PuppyBreed;
  accessory: PuppyAccessory;
  collarColor: PuppyCollar;
  mood: PuppyMood;
  bouncing: boolean;
  level?: number;
  className?: string;
}

export const PuppyAvatar: React.FC<PuppyAvatarProps> = ({
  breed,
  accessory,
  collarColor,
  mood,
  bouncing,
  level = 1,
  className = '',
}) => {
  const b = PUPPY_BREEDS.find((item) => item.id === breed) || PUPPY_BREEDS[0];
  const collar = PUPPY_COLLARS.find((item) => item.id === collarColor) || PUPPY_COLLARS[0];

  const isJoyful =
    mood === 'happy' ||
    mood === 'eating' ||
    mood === 'playing' ||
    mood === 'bath' ||
    mood === 'dance' ||
    mood === 'spin';
  const isSleepy = mood === 'sleepy';
  const isFloppy = breed === 'golden' || breed === 'poodle';
  const isExcited =
    isJoyful ||
    mood === 'kiss' ||
    mood === 'love' ||
    mood === 'giggle' ||
    mood === 'zoomies' ||
    mood === 'advice' ||
    bouncing;

  const bodyAnimClass =
    mood === 'spin'
      ? 'animate-puppy-spin'
      : mood === 'dance'
        ? 'animate-puppy-dance'
        : mood === 'giggle'
          ? 'animate-puppy-giggle'
          : mood === 'zoomies'
            ? 'animate-puppy-zoomies'
            : mood === 'kiss'
              ? 'animate-puppy-kiss'
              : bouncing
                ? 'animate-puppy-jump'
                : 'animate-puppy-breathe';

  const showAura = level >= 4 || mood === 'love' || mood === 'dance' || mood === 'advice';

  return (
    <svg
      viewBox="0 0 220 200"
      className={`select-none ${className}`}
      role="img"
      aria-label="Ortak tatlı köpeğimiz Tiramisu"
    >
      {/* Soft growth / affection aura */}
      {showAura && (
        <ellipse
          cx="110"
          cy="110"
          rx="78"
          ry="68"
          fill={
            mood === 'advice'
              ? 'rgba(253, 224, 71, 0.22)'
              : mood === 'dance'
                ? 'rgba(196, 181, 253, 0.25)'
                : 'rgba(244, 114, 182, 0.20)'
          }
          className="animate-puppy-aura"
        />
      )}

      {/* Ground soft shadow */}
      <ellipse cx="110" cy="176" rx="58" ry="11" fill="rgba(120, 92, 118, 0.14)" />

      {/* Animated breathing/jumping/dancing/spinning body group */}
      <g className={bodyAnimClass}>
        {/* Wagging Tail (behind body) */}
        <g className={isExcited ? 'animate-puppy-wag-fast' : 'animate-puppy-wag'}>
          <path
            d={
              breed === 'corgi'
                ? 'M 62 138 Q 42 126 48 110 Q 58 108 66 126 Z'
                : 'M 64 138 Q 36 124 38 98 Q 48 94 56 112 Q 60 126 70 132 Z'
            }
            fill={b.furMain}
            stroke={b.furDark}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {breed !== 'corgi' && <circle cx="43" cy="100" r="6" fill={b.furBelly} opacity="0.85" />}
        </g>

        {/* Body */}
        <ellipse
          cx="110"
          cy="142"
          rx="45"
          ry="34"
          fill={b.furMain}
          stroke={b.furDark}
          strokeWidth="2.8"
        />
        {/* Fluffy cream belly patch */}
        <ellipse cx="110" cy="147" rx="26" ry="23" fill={b.furBelly} />

        {/* Back little feet peeking */}
        <ellipse
          cx="73"
          cy="168"
          rx="13"
          ry="9"
          fill={b.furMain}
          stroke={b.furDark}
          strokeWidth="2.5"
        />
        <ellipse
          cx="147"
          cy="168"
          rx="13"
          ry="9"
          fill={b.furMain}
          stroke={b.furDark}
          strokeWidth="2.5"
        />

        {/* Front sitting paws */}
        <ellipse
          cx="92"
          cy="170"
          rx="13"
          ry="10"
          fill={b.furBelly}
          stroke={b.furDark}
          strokeWidth="2.5"
        />
        <ellipse
          cx="128"
          cy="170"
          rx="13"
          ry="10"
          fill={b.furBelly}
          stroke={b.furDark}
          strokeWidth="2.5"
        />
        {/* Tiny toe lines */}
        <path
          d="M 88 172 v 4 M 96 172 v 4 M 124 172 v 4 M 132 172 v 4"
          stroke={b.furDark}
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Collar Band & Heart Charm */}
        <path
          d="M 76 116 Q 110 130 144 116"
          fill="none"
          stroke={collar.hex}
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M 78 116 Q 110 128 142 116"
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Heart Charm */}
        <g transform="translate(110, 128)">
          <circle r="7.5" fill={collar.charm} stroke={collar.hex} strokeWidth="2" />
          <path
            d="M 0 3.2 C -4 0.5 -4.4 -3.2 -1.8 -3.4 C -0.6 -3.5 0 -2.4 0 -1.9 C 0 -2.4 0.6 -3.5 1.8 -3.4 C 4.4 -3.2 4 0.5 0 3.2 Z"
            fill={collar.hex}
          />
        </g>

        {/* Scarf Accessory (around neck, over collar) */}
        {accessory === 'scarf' && (
          <g>
            <path
              d="M 70 112 Q 110 131 150 112 Q 152 122 146 125 Q 110 140 74 125 Q 68 122 70 112 Z"
              fill="#F2A4BE"
              stroke="#C96B8C"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M 124 124 L 138 152 Q 130 156 122 151 L 114 126 Z"
              fill="#F2A4BE"
              stroke="#C96B8C"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M 88 120 v 10 M 102 124 v 10 M 116 124 v 10 M 134 119 v 9" stroke="#FFF4F8" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 120 138 l 12 -4 M 124 146 l 11 -3" stroke="#FFF4F8" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {/* Ears (Behind/Beside Head) */}
        {isFloppy ? (
          <>
            {/* Floppy Golden / Poodle ears */}
            <path
              d="M 65 62 Q 44 68 42 102 Q 42 119 56 118 Q 70 116 74 90 Z"
              fill={breed === 'poodle' ? b.furDark : b.furMain}
              stroke={b.furDark}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path
              d="M 155 62 Q 176 68 178 102 Q 178 119 164 118 Q 150 116 146 90 Z"
              fill={breed === 'poodle' ? b.furDark : b.furMain}
              stroke={b.furDark}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {breed === 'poodle' && (
              <>
                <circle cx="48" cy="108" r="9" fill={b.furDark} />
                <circle cx="172" cy="108" r="9" fill={b.furDark} />
              </>
            )}
          </>
        ) : (
          <>
            {/* Perky Corgi / Husky ears */}
            <path
              d="M 62 72 Q 46 30 68 24 Q 84 22 92 54 Z"
              fill={breed === 'husky' ? b.furDark : b.furMain}
              stroke={b.furDark}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path d="M 66 63 Q 56 38 70 34 Q 79 34 83 54 Z" fill={b.earInner} />
            <path
              d="M 158 72 Q 174 30 152 24 Q 136 22 128 54 Z"
              fill={breed === 'husky' ? b.furDark : b.furMain}
              stroke={b.furDark}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path d="M 154 63 Q 164 38 150 34 Q 141 34 137 54 Z" fill={b.earInner} />
          </>
        )}

        {/* Head */}
        <ellipse
          cx="110"
          cy="86"
          rx="52"
          ry="44"
          fill={b.furMain}
          stroke={b.furDark}
          strokeWidth="2.8"
        />

        {/* Poodle fluffy head puff */}
        {breed === 'poodle' && (
          <g fill={b.furBelly} stroke={b.furDark} strokeWidth="2.2">
            <circle cx="94" cy="46" r="13" />
            <circle cx="110" cy="42" r="15" />
            <circle cx="126" cy="46" r="13" />
          </g>
        )}

        {/* Corgi / Husky forehead & cheek mask */}
        {(breed === 'corgi' || breed === 'husky') && (
          <>
            <path
              d={
                breed === 'husky'
                  ? 'M 110 43 C 88 43 68 62 66 86 C 64 114 84 128 110 128 C 136 128 156 114 154 86 C 152 62 132 43 110 43 Z'
                  : 'M 110 43 C 102 68 78 72 68 92 C 66 114 84 127 110 127 C 136 127 154 114 152 92 C 142 72 118 68 110 43 Z'
              }
              fill={b.furBelly}
            />
            {breed === 'husky' && (
              <>
                <path d="M 110 43 Q 90 48 80 68 Q 97 65 110 56 Q 123 65 140 68 Q 130 48 110 43 Z" fill={b.furDark} />
              </>
            )}
          </>
        )}

        {/* Lower muzzle fluff for Golden / Poodle */}
        {(breed === 'golden' || breed === 'poodle') && (
          <ellipse cx="110" cy="99" rx="28" ry="20" fill={b.furBelly} opacity="0.92" />
        )}

        {/* Rosy Blush Cheeks */}
        <ellipse
          cx="78"
          cy="96"
          rx={mood === 'love' || mood === 'kiss' ? 11.5 : 9}
          ry={mood === 'love' || mood === 'kiss' ? 7 : 5.5}
          fill={mood === 'love' || mood === 'kiss' ? '#F472B6' : '#F5A6BE'}
          opacity={mood === 'love' || mood === 'kiss' ? 0.78 : 0.58}
        />
        <ellipse
          cx="142"
          cy="96"
          rx={mood === 'love' || mood === 'kiss' ? 11.5 : 9}
          ry={mood === 'love' || mood === 'kiss' ? 7 : 5.5}
          fill={mood === 'love' || mood === 'kiss' ? '#F472B6' : '#F5A6BE'}
          opacity={mood === 'love' || mood === 'kiss' ? 0.78 : 0.58}
        />

        {/* Eyes */}
        {isSleepy ? (
          <g fill="none" stroke={b.eyeColor} strokeWidth="3.2" strokeLinecap="round">
            <path d="M 81 84 Q 90 91 99 84" />
            <path d="M 121 84 Q 130 91 139 84" />
          </g>
        ) : mood === 'love' ? (
          <g fill="#EC4899">
            <path d="M 90 92 C 80 85 78 75 84.5 74 C 87.5 73.6 89.5 76 90 77.6 C 90.5 76 92.5 73.6 95.5 74 C 102 75 100 85 90 92 Z" />
            <path d="M 130 92 C 120 85 118 75 124.5 74 C 127.5 73.6 129.5 76 130 77.6 C 130.5 76 132.5 73.6 135.5 74 C 142 75 140 85 130 92 Z" />
          </g>
        ) : mood === 'kiss' ? (
          <g fill="none" stroke={b.eyeColor} strokeWidth="3.4" strokeLinecap="round">
            <path d="M 81 84 Q 90 76 99 84" />
            <path d="M 121 84 Q 130 90 139 84" />
          </g>
        ) : mood === 'giggle' ? (
          <g fill="none" stroke={b.eyeColor} strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 82 78 L 94 83 L 82 88" />
            <path d="M 138 78 L 126 83 L 138 88" />
          </g>
        ) : mood === 'beg' ? (
          <g>
            {/* Extra-large sparkly puppy-dog eyes */}
            <circle cx="90" cy="83" r="9.8" fill={b.eyeColor} />
            <circle cx="86.6" cy="79.2" r="3.4" fill="#FFFFFF" />
            <circle cx="93.5" cy="85.8" r="1.8" fill="#FFFFFF" opacity="0.9" />
            <circle cx="89.5" cy="88.5" r="1.1" fill="#FFFFFF" opacity="0.7" />
            <circle cx="130" cy="83" r="9.8" fill={b.eyeColor} />
            <circle cx="126.6" cy="79.2" r="3.4" fill="#FFFFFF" />
            <circle cx="133.5" cy="85.8" r="1.8" fill="#FFFFFF" opacity="0.9" />
            <circle cx="129.5" cy="88.5" r="1.1" fill="#FFFFFF" opacity="0.7" />
          </g>
        ) : isJoyful ? (
          <g fill="none" stroke={b.eyeColor} strokeWidth="3.4" strokeLinecap="round">
            <path d="M 81 86 Q 90 74 99 86" />
            <path d="M 121 86 Q 130 74 139 86" />
          </g>
        ) : (
          <g>
            {/* Left Eye */}
            <circle cx="90" cy="83" r="8.2" fill={b.eyeColor} />
            <circle cx="87.2" cy="79.8" r="2.9" fill="#FFFFFF" />
            <circle cx="93.2" cy="85.8" r="1.4" fill="#FFFFFF" opacity="0.85" />
            {/* Right Eye */}
            <circle cx="130" cy="83" r="8.2" fill={b.eyeColor} />
            <circle cx="127.2" cy="79.8" r="2.9" fill="#FFFFFF" />
            <circle cx="133.2" cy="85.8" r="1.4" fill="#FFFFFF" opacity="0.85" />
            {mood === 'advice' && (
              <>
                <circle cx="94" cy="77" r="1.2" fill="#FEF08A" />
                <circle cx="134" cy="77" r="1.2" fill="#FEF08A" />
              </>
            )}
          </g>
        )}

        {/* Cute Eyebrows for Corgi/Golden */}
        {breed === 'corgi' && (
          <g fill="#FFF8EE" opacity="0.9">
            <ellipse cx="89" cy="68" rx="6" ry="3.2" />
            <ellipse cx="131" cy="68" rx="6" ry="3.2" />
          </g>
        )}

        {/* Cute Sunglasses Accessory */}
        {accessory === 'glasses' && (
          <g>
            <rect x="74" y="72" width="29" height="20" rx="9" fill="#2A2438" stroke="#1E182B" strokeWidth="2.2" />
            <rect x="117" y="72" width="29" height="20" rx="9" fill="#2A2438" stroke="#1E182B" strokeWidth="2.2" />
            <path d="M 103 80 Q 110 76 117 80" stroke="#1E182B" strokeWidth="2.6" fill="none" />
            <path d="M 80 78 L 88 86" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 123 78 L 131 86" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}

        {/* Snout Nose */}
        <path
          d="M 103 93 Q 110 89 117 93 Q 116 100 110 101 Q 104 100 103 93 Z"
          fill={b.noseColor}
        />
        <ellipse cx="107.5" cy="94" rx="2.5" ry="1.2" fill="rgba(255,255,255,0.4)" />

        {/* Mouth & Happy Pink Tongue */}
        <path
          d="M 100 104 Q 105 110 110 103 Q 115 110 120 104"
          fill="none"
          stroke={b.noseColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {(isJoyful || mood === 'giggle' || mood === 'love' || bouncing) && (
          <path
            d="M 105 106 Q 110 121 115 106 Z"
            fill="#F48AA8"
            stroke="#D66286"
            strokeWidth="1.4"
          />
        )}

        {/* Cute waving paw when begging / missing Baba or Anne */}
        {mood === 'beg' && (
          <g className="animate-puppy-giggle">
            <ellipse
              cx="68"
              cy="132"
              rx="11"
              ry="9"
              fill={b.furBelly}
              stroke={b.furDark}
              strokeWidth="2.4"
              transform="rotate(-24 68 132)"
            />
            <path d="M 62 131 l 3 3 M 68 128 l 2 4" stroke={b.furDark} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        )}

        {/* Head Accessories */}
        {accessory === 'bow' && (
          <g transform="translate(138, 48) rotate(18)">
            <ellipse cx="-10" cy="0" rx="9" ry="6.5" fill="#F294B4" stroke="#C76086" strokeWidth="2" />
            <ellipse cx="10" cy="0" rx="9" ry="6.5" fill="#F294B4" stroke="#C76086" strokeWidth="2" />
            <circle cx="0" cy="0" r="4.5" fill="#FDE2EC" stroke="#C76086" strokeWidth="1.8" />
          </g>
        )}

        {accessory === 'flower' && (
          <g transform="translate(136, 48) rotate(14)">
            <circle cx="0" cy="-7" r="5" fill="#FFFFFF" stroke="#E5C8A8" strokeWidth="1.2" />
            <circle cx="6.5" cy="-2" r="5" fill="#FFFFFF" stroke="#E5C8A8" strokeWidth="1.2" />
            <circle cx="4" cy="5.5" r="5" fill="#FFFFFF" stroke="#E5C8A8" strokeWidth="1.2" />
            <circle cx="-4" cy="5.5" r="5" fill="#FFFFFF" stroke="#E5C8A8" strokeWidth="1.2" />
            <circle cx="-6.5" cy="-2" r="5" fill="#FFFFFF" stroke="#E5C8A8" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="4.5" fill="#FFD166" />
          </g>
        )}

        {accessory === 'crown' && (
          <g transform="translate(110, 34)">
            <path
              d="M -20 12 L -16 -6 L -6 4 L 0 -12 L 6 4 L 16 -6 L 20 12 Z"
              fill="#FCD34D"
              stroke="#D97706"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="5" r="3" fill="#EC4899" />
            <circle cx="-11" cy="7" r="2" fill="#FFFFFF" />
            <circle cx="11" cy="7" r="2" fill="#FFFFFF" />
          </g>
        )}

        {accessory === 'halo' && (
          <g transform="translate(110, 22)">
            <ellipse
              cx="0"
              cy="0"
              rx="28"
              ry="7"
              fill="none"
              stroke="#FBBF24"
              strokeWidth="4.5"
              opacity="0.92"
            />
            <ellipse
              cx="0"
              cy="0"
              rx="28"
              ry="7"
              fill="none"
              stroke="#FEF3C7"
              strokeWidth="1.6"
            />
          </g>
        )}

        {/* Contextual Action Props */}
        {mood === 'eating' && (
          <text x="164" y="118" fontSize="28" className="animate-bounce">
            🦴
          </text>
        )}
        {mood === 'playing' && (
          <text x="166" y="138" fontSize="26" className="animate-bounce">
            🎾
          </text>
        )}
        {mood === 'bath' && (
          <g className="animate-puppy-z">
            <circle cx="62" cy="52" r="7" fill="rgba(186,230,253,0.75)" stroke="#7DD3FC" strokeWidth="1.8" />
            <circle cx="158" cy="60" r="9" fill="rgba(224,242,254,0.8)" stroke="#7DD3FC" strokeWidth="1.8" />
            <circle cx="76" cy="34" r="5" fill="rgba(224,242,254,0.8)" stroke="#7DD3FC" strokeWidth="1.5" />
          </g>
        )}
        {mood === 'happy' && (
          <text x="158" y="54" fontSize="22" className="animate-puppy-z">
            💕
          </text>
        )}
        {mood === 'love' && (
          <g className="animate-puppy-z">
            <text x="34" y="58" fontSize="21">
              💖
            </text>
            <text x="160" y="52" fontSize="22">
              💕
            </text>
          </g>
        )}
        {mood === 'kiss' && (
          <g className="animate-puppy-z">
            <text x="156" y="64" fontSize="24">
              💋
            </text>
            <text x="38" y="54" fontSize="18">
              💕
            </text>
          </g>
        )}
        {mood === 'beg' && (
          <g className="animate-puppy-z">
            <text x="36" y="56" fontSize="20">
              🥺
            </text>
            <text x="162" y="52" fontSize="18">
              ✨
            </text>
          </g>
        )}
        {mood === 'giggle' && (
          <g className="animate-puppy-z">
            <text x="158" y="54" fontSize="22">
              😂
            </text>
            <text x="38" y="56" fontSize="18">
              ✨
            </text>
          </g>
        )}
        {mood === 'dance' && (
          <g className="animate-puppy-z">
            <text x="34" y="56" fontSize="21">
              🎵
            </text>
            <text x="162" y="50" fontSize="21">
              🎶
            </text>
          </g>
        )}
        {mood === 'spin' && (
          <g className="animate-puppy-z">
            <text x="34" y="54" fontSize="20">
              🌟
            </text>
            <text x="162" y="52" fontSize="20">
              💫
            </text>
          </g>
        )}
        {mood === 'zoomies' && (
          <g className="animate-puppy-z">
            <text x="20" y="106" fontSize="22">
              💨
            </text>
            <text x="174" y="106" fontSize="22">
              💨
            </text>
          </g>
        )}
        {mood === 'advice' && (
          <g className="animate-puppy-z">
            <text x="156" y="44" fontSize="24">
              💡
            </text>
            <text x="38" y="54" fontSize="16">
              ✨
            </text>
          </g>
        )}
        {isSleepy && (
          <text x="154" y="54" fontSize="18" fontWeight="700" fill="#8F73D8" className="animate-puppy-z">
            zZz
          </text>
        )}
      </g>
    </svg>
  );
};
