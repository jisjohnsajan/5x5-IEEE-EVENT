import s from './Home.module.css'

export default function Santa({ paused }: { paused: boolean }) {
  return (
    <svg aria-hidden="true" className={s.sleigh} data-paused={paused} viewBox="0 0 320 128">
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
      </defs>
      <g fill="#ffe48b">
        <use href="#sleighSpark" x="288" y="90" />
        <use href="#sleighSpark" x="307" y="70" />
        <circle cx="297" cy="106" r="2" />
        <circle cx="313" cy="96" r="3" />
      </g>
      <g fill="none" stroke="url(#runner)" strokeWidth="5" strokeLinecap="round">
        <path d="M165 103c4-15-21-14-14 4q4 10 23 10h105l10-5" />
        <path d="m184 116 10-18m59 18-8-18" />
      </g>
      <g transform="rotate(12 249 66)">
        <rect x="229" y="39" width="43" height="45" rx="4" fill="#006055" />
        <path d="M226 44h49m-25-5v44" stroke="#ffc447" strokeWidth="8" />
        <path d="M250 39c-30-6-14-28 0 0 12-28 31-9 0 0Z" fill="none" stroke="#ffda66" strokeWidth="4" />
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
      <g className={s.sign}>
        <path stroke="#f8bb58" strokeWidth="6" d="M151 20v62" />
        <rect
          x="4"
          y="22"
          width="149"
          height="48"
          rx="12"
          fill="#460c13"
          stroke="url(#runner)"
          strokeWidth="3"
        />
        <path d="M6 30Q5 18 23 19h111q17-1 18 9l-29-2q-6 11-10 0H42q-4 8-10 0Z" fill="#fff8ea" />
        <text
          x="75"
          textLength="120"
          lengthAdjust="spacingAndGlyphs"
          y="55"
          textAnchor="middle"
          fill="#ffe197"
          fontSize="23"
          fontWeight="700"
          fontFamily="Georgia,serif"
        >
          100% online
        </text>
      </g>
      <path
        fill="#107461"
        stroke="#053e34"
        strokeWidth="1.5"
        d="M161 54q-4-12-9-4-15-4-9 10 5 8 16 3Z"
      />
    </svg>
  )
}
