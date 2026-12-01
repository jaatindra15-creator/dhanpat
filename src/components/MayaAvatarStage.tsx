import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Volume2, Waves } from 'lucide-react';
import type { FemaleVoiceName, LanguageMode } from '../types/maya';

interface MayaAvatarStageProps {
  isListening: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  isWorking: boolean;
  audioLevels: number[];
  voice: FemaleVoiceName;
  language: LanguageMode;
  liveTranscript: string;
}

export function MayaAvatarStage({
  isListening,
  isSpeaking,
  isMuted,
  isWorking,
  audioLevels,
  voice,
  language,
  liveTranscript,
}: MayaAvatarStageProps) {
  const barCount = 48;
  const [isBlinking, setIsBlinking] = useState(false);

  // Natural periodic anime eye blink
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 2200;
      timeoutId = setTimeout(() => {
        setIsBlinking(true);
        setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };
    scheduleBlink();
    return () => clearTimeout(timeoutId);
  }, []);

  // Compute live lip openness (0 = cute smile, 1 = full open vowel) from real audioLevels
  const avgLevel =
    audioLevels.length > 0
      ? audioLevels.reduce((acc, v) => acc + v, 0) / audioLevels.length
      : 0.1;
  const mouthOpen = isSpeaking
    ? Math.max(0.18, Math.min(1, (avgLevel - 0.06) * 2.4))
    : 0;

  return (
    <div className="relative flex flex-col items-center justify-center py-2 sm:py-4 select-none">
      {/* Holographic orbital aura & circular audio waveform */}
      <div className="relative w-52 h-52 sm:w-68 sm:h-68 md:w-76 md:h-76 flex items-center justify-center">
        {/* Ambient radial soft light */}
        <div
          className={`absolute inset-4 rounded-full blur-3xl transition-opacity duration-500 ${
            isSpeaking
              ? 'bg-gradient-to-tr from-pink-500/40 via-violet-500/35 to-cyan-400/30 opacity-100'
              : isListening
                ? 'bg-gradient-to-tr from-cyan-500/35 via-violet-500/25 to-pink-500/25 opacity-90'
                : 'bg-gradient-to-tr from-violet-700/25 via-pink-600/15 to-cyan-500/15 opacity-80'
          }`}
        />

        {/* Circular audio waveform SVG */}
        <svg
          viewBox="0 0 320 320"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="mayaWaveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F472B6" />
              <stop offset="50%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
          <circle
            cx="160"
            cy="160"
            r="116"
            fill="none"
            stroke="rgba(244,114,182,0.18)"
            strokeWidth="1"
          />
          {Array.from({ length: barCount }).map((_, i) => {
            const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
            const level = audioLevels[i % audioLevels.length] ?? 0.1;
            const amp = isSpeaking
              ? 10 + level * 32
              : isListening && !isMuted
                ? 6 + level * 26
                : isWorking
                  ? 5 + Math.abs(Math.sin(i * 0.4)) * 12
                  : 4 + level * 8;
            const r1 = 118;
            const r2 = r1 + amp;
            const x1 = 160 + Math.cos(angle) * r1;
            const y1 = 160 + Math.sin(angle) * r1;
            const x2 = 160 + Math.cos(angle) * r2;
            const y2 = 160 + Math.sin(angle) * r2;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="url(#mayaWaveGrad)"
                strokeWidth={isSpeaking || isListening ? 2.4 : 1.6}
                strokeLinecap="round"
                opacity={isSpeaking || isListening ? 0.92 : 0.45}
              />
            );
          })}
        </svg>

        {/* Slowly rotating holographic ring */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-6 rounded-full border border-dashed border-pink-400/30 pointer-events-none"
        />

        {/* Cute Animated Anime Girlfriend Character */}
        <motion.div
          animate={{
            y: isSpeaking ? [0, -3, 1, -2, 0] : [0, -3.5, 0],
            rotate: isSpeaking ? [-1.5, 1.8, -1, 1.2, -1.5] : [-0.9, 0.9, -0.9],
            scale: isSpeaking ? [1, 1.025, 1.008, 1.02, 1] : [1, 1.012, 1],
          }}
          transition={{
            duration: isSpeaking ? 1.4 : 3.8,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="relative w-36 h-36 sm:w-48 sm:h-48 md:w-52 md:h-52 rounded-full overflow-hidden border border-pink-400/40 bg-gradient-to-b from-[#13193A] via-[#0B1026] to-[#060918] shadow-[0_0_55px_rgba(244,114,182,0.24)]"
        >
          <svg
            viewBox="0 0 220 220"
            className="w-full h-full"
            role="img"
            aria-label="MAYA Cute Anime Girlfriend Avatar"
          >
            <defs>
              <radialGradient id="bgGlow" cx="50%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#4C1D95" stopOpacity="0.65" />
                <stop offset="60%" stopColor="#1E1B4B" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#050816" stopOpacity="0.95" />
              </radialGradient>
              <linearGradient id="hairMain" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#311B4E" />
                <stop offset="55%" stopColor="#4A236A" />
                <stop offset="100%" stopColor="#24133D" />
              </linearGradient>
              <linearGradient id="hairShine" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#F472B6" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#C084FC" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55" />
              </linearGradient>
              <linearGradient id="skinTone" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFF0EA" />
                <stop offset="100%" stopColor="#FCD8CB" />
              </linearGradient>
              <linearGradient id="eyeIris" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#312E81" />
                <stop offset="55%" stopColor="#9333EA" />
                <stop offset="100%" stopColor="#F472B6" />
              </linearGradient>
              <linearGradient id="hoodieGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#7C3AED" />
              </linearGradient>
            </defs>

            {/* Backdrop */}
            <rect width="220" height="220" fill="url(#bgGlow)" />

            {/* Soft sparkles */}
            <circle cx="38" cy="48" r="1.8" fill="#F9A8D4" opacity="0.8" />
            <circle cx="184" cy="54" r="2.1" fill="#67E8F9" opacity="0.85" />
            <circle cx="172" cy="128" r="1.4" fill="#F472B6" opacity="0.7" />

            {/* Back Hair with gentle sway */}
            <motion.g
              animate={{ rotate: [-1.2, 1.2, -1.2] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '110px 60px' }}
            >
              <path
                d="M44 92 C34 135, 38 188, 52 220 L168 220 C182 188, 186 135, 176 92 C168 42, 144 22, 110 22 C76 22, 52 42, 44 92 Z"
                fill="url(#hairMain)"
              />
            </motion.g>

            {/* Shoulders & Cute Pastel Hoodie / Collar */}
            <path
              d="M48 220 C52 184, 74 170, 110 170 C146 170, 168 184, 172 220 Z"
              fill="url(#hoodieGrad)"
            />
            <path
              d="M84 172 Q110 194 136 172 L130 188 Q110 202 90 188 Z"
              fill="#FDF2F8"
              opacity="0.92"
            />
            {/* Neck */}
            <path
              d="M97 148 L97 176 Q110 185 123 176 L123 148 Z"
              fill="url(#skinTone)"
            />
            <ellipse cx="110" cy="158" rx="13" ry="5" fill="#F5B7A6" opacity="0.55" />

            {/* Head & Face Group (subtle breathing tilt) */}
            <motion.g
              animate={{
                y: isSpeaking ? [0, 1.5, -1, 0] : [0, 1.2, 0],
                rotate: isSpeaking ? [-1, 1.2, -0.8, 0] : [-0.5, 0.5, -0.5],
              }}
              transition={{
                duration: isSpeaking ? 0.9 : 3.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              style={{ transformOrigin: '110px 115px' }}
            >
              {/* Ears */}
              <ellipse cx="64" cy="112" rx="6.5" ry="10" fill="#FAD2C3" />
              <ellipse cx="156" cy="112" rx="6.5" ry="10" fill="#FAD2C3" />

              {/* Cute Anime Face Contour */}
              <path
                d="M65 94 C64 128, 76 154, 110 158 C144 154, 156 128, 155 94 C155 62, 136 46, 110 46 C84 46, 65 62, 65 94 Z"
                fill="url(#skinTone)"
              />

              {/* Rosy Blush Cheeks */}
              <ellipse cx="78" cy="122" rx="10" ry="5.5" fill="#FB7185" opacity="0.34" />
              <ellipse cx="142" cy="122" rx="10" ry="5.5" fill="#FB7185" opacity="0.34" />
              <line x1="74" y1="121" x2="77" y2="124" stroke="#F43F5E" strokeWidth="1" opacity="0.45" />
              <line x1="79" y1="121" x2="82" y2="124" stroke="#F43F5E" strokeWidth="1" opacity="0.45" />
              <line x1="138" y1="121" x2="141" y2="124" stroke="#F43F5E" strokeWidth="1" opacity="0.45" />
              <line x1="143" y1="121" x2="146" y2="124" stroke="#F43F5E" strokeWidth="1" opacity="0.45" />

              {/* Eyebrows */}
              <path
                d="M76 86 Q88 80 98 85"
                fill="none"
                stroke="#3B1D5E"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M122 85 Q132 80 144 86"
                fill="none"
                stroke="#3B1D5E"
                strokeWidth="2.1"
                strokeLinecap="round"
              />

              {/* Left & Right Expressive Anime Eyes with Natural Blinking */}
              {isBlinking ? (
                <g stroke="#2D124D" strokeWidth="2.8" strokeLinecap="round" fill="none">
                  <path d="M76 105 Q88 111 100 105" />
                  <path d="M120 105 Q132 111 144 105" />
                </g>
              ) : (
                <g>
                  {/* Left Eye */}
                  <ellipse cx="88" cy="105" rx="11.5" ry="13.5" fill="#FFFFFF" />
                  <ellipse cx="88.5" cy="106" rx="8.5" ry="10.8" fill="url(#eyeIris)" />
                  <ellipse cx="88.5" cy="106.5" rx="4.2" ry="5.5" fill="#1E1038" />
                  <circle cx="85" cy="101" r="3" fill="#FFFFFF" />
                  <circle cx="92" cy="111" r="1.4" fill="#FDE68A" />
                  <path
                    d="M75 99 Q88 89 101 98"
                    fill="none"
                    stroke="#24103B"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />

                  {/* Right Eye */}
                  <ellipse cx="132" cy="105" rx="11.5" ry="13.5" fill="#FFFFFF" />
                  <ellipse cx="131.5" cy="106" rx="8.5" ry="10.8" fill="url(#eyeIris)" />
                  <ellipse cx="131.5" cy="106.5" rx="4.2" ry="5.5" fill="#1E1038" />
                  <circle cx="128" cy="101" r="3" fill="#FFFFFF" />
                  <circle cx="135" cy="111" r="1.4" fill="#FDE68A" />
                  <path
                    d="M119 98 Q132 89 145 99"
                    fill="none"
                    stroke="#24103B"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Delicate Anime Nose */}
              <path
                d="M109.5 119 L111 123 L109 124"
                fill="none"
                stroke="#E59885"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Real-Time Audio-Synced Animated Lips & Mouth */}
              {mouthOpen > 0.05 ? (
                <g>
                  {/* Open animated mouth matching voice amplitude */}
                  <path
                    d={`M ${100 - mouthOpen * 1.5} 135 Q 110 ${133 - mouthOpen * 1.5} ${120 + mouthOpen * 1.5} 135 Q 110 ${138 + mouthOpen * 12} ${100 - mouthOpen * 1.5} 135 Z`}
                    fill="#9F1239"
                    stroke="#BE185D"
                    strokeWidth="1.3"
                  />
                  {/* Upper teeth subtle highlight */}
                  <path
                    d={`M 103 135.2 Q 110 134.5 117 135.2 L 116 ${136 + mouthOpen * 2} Q 110 ${136.5 + mouthOpen * 2} 104 ${136 + mouthOpen * 2} Z`}
                    fill="#FFF1F2"
                  />
                  {/* Cute tongue when wide vowel */}
                  {mouthOpen > 0.35 && (
                    <ellipse
                      cx="110"
                      cy={138.5 + mouthOpen * 3.5}
                      rx={4.5 + mouthOpen * 1.5}
                      ry={1.8 + mouthOpen * 1.6}
                      fill="#FB7185"
                    />
                  )}
                </g>
              ) : (
                /* Sweet relaxed closed smile */
                <path
                  d="M101 135 Q110 140.5 119 135"
                  fill="none"
                  stroke="#BE185D"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
              )}

              {/* Front Bangs & Cute Side Hair Locks */}
              <path
                d="M60 98 C58 52, 82 32, 110 32 C138 32, 162 52, 160 98 C154 78, 146 66, 136 62 C138 76, 135 88, 127 96 C125 80, 120 68, 112 62 C110 78, 105 90, 96 96 C95 80, 91 68, 84 63 C77 72, 68 84, 60 98 Z"
                fill="url(#hairMain)"
              />
              {/* Side framing hair locks */}
              <path
                d="M59 86 C53 116, 56 150, 68 176 C66 146, 66 116, 68 92 Z"
                fill="url(#hairMain)"
              />
              <path
                d="M161 86 C167 116, 164 150, 152 176 C154 146, 154 116, 152 92 Z"
                fill="url(#hairMain)"
              />

              {/* Glossy Anime Hair Highlight */}
              <path
                d="M78 60 Q110 49 142 60 Q110 56 78 60 Z"
                fill="url(#hairShine)"
                opacity="0.7"
              />

              {/* Cute Pink Hairpin */}
              <rect
                x="133"
                y="72"
                width="14"
                height="4.5"
                rx="2.2"
                transform="rotate(18 140 74)"
                fill="#F472B6"
              />
            </motion.g>
          </svg>
        </motion.div>
      </div>

      {/* Clean unboxed identity & state readout */}
      <div className="mt-3 text-center max-w-xl px-4">
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400 tabular-nums">
          <span className="font-medium text-pink-300">
            {isSpeaking ? (
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" />
                MAYA Speaking (Lip-Sync Live)
              </span>
            ) : isListening ? (
              <span className="inline-flex items-center gap-1.5">
                <Waves className="w-3.5 h-3.5" />
                {isMuted ? 'Microphone Muted' : 'Sun rahi hoon Jaan...'}
              </span>
            ) : isWorking ? (
              'Kaam kar rahi hoon Jaan...'
            ) : (
              'Tumhari MAYA Ready Hai Jaan'
            )}
          </span>
          <span aria-hidden="true">·</span>
          <span>Voice: {voice}</span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">{language}</span>
        </div>

        {liveTranscript ? (
          <p className="mt-2.5 text-sm sm:text-base text-slate-100 leading-relaxed text-balance">
            “{liveTranscript}”
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-400 text-balance">
            “Haan Jaan, bolo na kya karoon? Website kholni ho ya copy-paste, bas bolo!”
          </p>
        )}
      </div>
    </div>
  );
}
