import s from './Home.module.css'

function Reindeer({ lead = false }: { lead?: boolean }) {
  return (
    <g transform={lead ? 'translate(2 8) scale(.72)' : 'translate(96 24) scale(.69)'}>
      <g className={lead ? s.lead : s.deer}>
        <g fill="#784027">
          <path d="M46 80Q51 91 37 100l-7 14 9 2 8-13 15-14Z" />
          <path d="M88 80l-4 19 18 15 6-5-12-15 6-16Z" />
        </g>
        <path d="M98 61q12 2 20-12 3 20-16 23" fill="#ffedca" />
        <path
          d="M31 42Q28 74 43 88Q54 97 76 88Q94 92 104 83C119 64 103 51 81 56Q51 64 48 38Z"
          fill="url(#coat)"
          stroke="#52200e"
          strokeWidth="2"
        />
        <path d="M32 48q-5 28 12 43l3-7 7 2q-14-15-11-37Z" fill="#ffdfad" />
        <g className={s.stride}>
          <path d="M55 79Q53 98 31 91L17 102l-6-7 18-15 14 1Z" fill="#c76b34" />
          <path d="M17 90l-9 7 6 9 9-9Z" fill="#341625" />
        </g>
        <g className={s.kick}>
          <path d="M84 72q-1 20 23 23l16 10 5-8-17-14-9-13Z" fill="#b86030" />
          <path d="M123 92l10 7-6 10-10-8Z" fill="#341625" />
        </g>
        <path d="M30 59q12 4 25-10M62 59l5 30" fill="none" stroke="#9c0a1e" strokeWidth="8" />
        <path d="M31 58q12 4 24-10M62 59l5 30" fill="none" stroke="#ffce5e" strokeWidth="2" />
        <circle cx="37" cy="65" r="6" fill="url(#runner)" stroke="#6a3512" />
        <path d="M34 67h6" stroke="#6a3512" strokeWidth="2" />
        <g fill="none" stroke="#f4bb73" strokeWidth="4.5" strokeLinecap="round">
          <path d="M29 31Q17 21 17 6m3 14L8 13M38 31Q54 20 52 4M46 23Q62 20 66 10M50 15l-7-7M29 28l1-13" />
        </g>
        <path d="M39 36q13-15 27-10-6 16-24 14" fill="#ca723e" stroke="#6c331b" strokeWidth="2" />
        <path d="M42 36l17-7q-6 8-17 7" fill="#ffbd97" />
        <path
          d="M11 41C14 17 49 18 49 39Q46 57 24 56Q5 57 6 45Z"
          fill="url(#coat)"
          stroke="#672918"
          strokeWidth="2"
        />
        <ellipse cx="18" cy="48" rx="14" ry="9" fill="#ffe1b6" />
        <path d="M15 51q6 5 11-1" fill="none" stroke="#612412" strokeWidth="2" />
        <ellipse cx="9" cy="43" rx="8" ry="7" fill={lead ? '#ff2336' : '#391824'} />
        <circle cx="7" cy="40" r="2" fill="white" />
        <ellipse cx="28" cy="37" rx="5" ry="6" fill="#240e17" stroke="#ffebd3" strokeWidth="2" />
        <circle cx="27" cy="35" r="1.8" fill="white" />
        <ellipse cx="36" cy="45" rx="5" ry="3" fill="#f58b64" />
        <path d="M76 65h1m7-4h1m5 6h1" stroke="#ffddaf" strokeWidth="4" strokeLinecap="round" />
      </g>
    </g>
  )
}

export default function Santa({ paused }: { paused: boolean }) {
  return (
    <svg aria-hidden="true" className={s.sleigh} data-paused={paused} viewBox="0 0 480 128">
      <defs>
        <linearGradient id="runner" x2="0" y2="1">
          <stop stopColor="#fff8ae" />
          <stop offset=".5" stopColor="#ffbd43" />
          <stop offset="1" stopColor="#c87012" />
        </linearGradient>
        <linearGradient id="velvet" x2=".3" y2="1">
          <stop stopColor="#ff5142" />
          <stop offset=".5" stopColor="#cc1122" />
          <stop offset="1" stopColor="#74091e" />
        </linearGradient>
        <path id="sleighSpark" d="M0-8 2-2 7 0 2 2 0 8-2 2-7 0-2-2Z" />
        <linearGradient id="coat" x2=".2" y2="1">
          <stop stopColor="#ffca80" />
          <stop offset=".5" stopColor="#c76a31" />
          <stop offset="1" stopColor="#763419" />
        </linearGradient>
      </defs>
      <g className={s.sign}>
        <path d="M387 79v42" stroke="#733312" strokeWidth="15" />
        <path d="M384 79v42" stroke="#ffc26b" strokeWidth="4" />
        <path d="M356 123q15-10 25-7 14-6 38 7Z" fill="#fff5dc" />
        <rect
          x="302"
          y="38"
          width="170"
          height="61"
          rx="13"
          fill="#460c13"
          stroke="url(#runner)"
          strokeWidth="4"
        />
        <path d="M302 49Q302 34 320 35h133q19-1 19 12l-34-4q-6 12-10 0h-83q-4 8-10 0Z" fill="#fff8ea" />
        <text
          x="387"
          y="79"
          textLength="146"
          lengthAdjust="spacingAndGlyphs"
          textAnchor="middle"
          fill="#ffe197"
          fontSize="27"
          fontWeight="700"
          fontFamily="Georgia,serif"
        >
          100% online
        </text>
      </g>
      <g className={s.flight}>
        <path
          d="M33 51Q90 112 158 57M102 68Q139 86 158 57"
          fill="none"
          stroke="#f4b648"
          strokeWidth="3"
        />
        <Reindeer />
        <Reindeer lead />
        <g transform="translate(7 0)">
          <g fill="#ffe48b">
            <use href="#sleighSpark" x="288" y="90" />
            <use href="#sleighSpark" x="285" y="38" />
            <circle cx="289" cy="106" r="2" />
          </g>
          <g fill="none" stroke="url(#runner)" strokeWidth="5" strokeLinecap="round">
            <path d="M165 103c4-15-21-14-14 4q4 10 23 10h105l10-5" />
            <path d="m184 116 10-18m59 18-8-18" />
          </g>
          <g transform="rotate(12 249 66)">
            <rect x="229" y="39" width="43" height="45" rx="4" fill="#006055" />
            <path d="M226 44h49m-25-5v44" stroke="#ffc447" strokeWidth="8" />
            <path
              d="M250 39c-30-6-14-28 0 0 12-28 31-9 0 0Z"
              fill="none"
              stroke="#ffda66"
              strokeWidth="4"
            />
          </g>
          <path fill="url(#velvet)" d="M164 51q18 21 28 2 40-15 46 35h-52l-2-14-27-12Z" />
          <path fill="#fffbeb" d="M164 48l9 6-9 16-10-7Z" />
          <path fill="url(#velvet)" d="M185 28Q204-12 241 29l-9 5-17-7-2 8Z" />
          <g fill="#fff8e4">
            <circle cx="238" cy="32" r="8" />
            <path d="M184 28Q168 54 187 64L179 69Q222 80 224 40L213 31Z" />
            <rect x="179" y="23" width="46" height="13" rx="6" transform="rotate(6 202 30)" />
          </g>
          <ellipse cx="197" cy="42" rx="15" ry="10" fill="#ffbc8b" />
          <circle cx="188" cy="39" r="2" />
          <circle cx="201" cy="40" r="2" />
          <path fill="#782029" d="M188 50q8 15 15 0Z" />
          <path fill="white" d="M194 46q-10-4-16 6 9 5 16-2 9 9 19 2-8-10-19-6" />
          <ellipse cx="194" cy="45" rx="6" ry="4" fill="#fa7058" />
          <path
            fill="url(#velvet)"
            stroke="url(#runner)"
            strokeWidth="3"
            d="M160 74Q179 85 221 80C250 78 247 53 279 60L269 86Q264 105 243 105H193Q172 104 160 74Z"
          />
          <path
            d="M161 74Q182 87 223 80C250 78 247 53 279 60"
            stroke="#fff3c4"
            strokeWidth="5"
            fill="none"
          />
          <use href="#sleighSpark" x="222" y="93" fill="#ffde78" />
          <path
            fill="#107461"
            stroke="#053e34"
            strokeWidth="1.5"
            d="M161 54q-4-12-9-4-15-4-9 10 5 8 16 3Z"
          />
        </g>
      </g>
    </svg>
  )
}
