import { useState } from 'react'

import { pixelQuestions, PixelPrompt, Output } from './Pixel'
import { glitchQuestions, GlitchPrompt } from './Glitch'
const questions = [
  ['Crack the Pattern', 'Find the missing number in the sequence.', ['82', '89', '93', '99']],
  [
    'Trace the Algorithm',
    'Predict the final output of the following pseudocode.',
    ['36', '48', '55', '60'],
  ],
  [
    'Unlock the PIN',
    'A digital locker is protected by a three-digit PIN. Each clue gives the exact number of matching digits.',
    ['240', '042', '062', '402'],
  ],
  [
    'Find the Shortest Path',
    'A robot must travel from S to E. Each path works both ways. The numbers show the energy used.',
    ['11 units', '12 units', '13 units', '14 units'],
  ],
  [
    'The Faulty Sensor',
    'Four sensors are installed in a machine. Exactly one sensor is faulty, and exactly one statement is true.',
    ['Sensor A', 'Sensor B', 'Sensor C', 'Sensor D'],
  ],
] as const
const points = { S: [28, 120], A: [138, 28], B: [138, 212], C: [310, 28], D: [310, 212], E: [420, 120] }
const edges = [
  ['S', 'A', 4],
  ['S', 'B', 2],
  ['A', 'B', 1],
  ['A', 'C', 5],
  ['A', 'D', 6],
  ['B', 'D', 8],
  ['C', 'E', 3],
  ['D', 'E', 2],
] as const
function Paths() {
  return (
    <svg
      viewBox="0 0 448 240"
      role="img"
      aria-label={edges.map(([a, b, w]) => a + ' to ' + b + ' costs ' + w).join(', ')}
      textAnchor="middle"
      fill="white"
      fontSize="22"
    >
      {edges.map(([a, b, w]) => {
        const [x, y] = points[a],
          [u, v] = points[b]
        return (
          <g key={a + b}>
            <line x1={x} y1={y} x2={u} y2={v} stroke="#c4976a" strokeWidth="3" />
            <g transform={'translate(' + (x + u) / 2 + ' ' + (y + v) / 2 + ')'}>
              <rect x="-16" y="-16" width="32" height="32" rx="8" fill="#644334" />
              <text y="8">{w}</text>
            </g>
          </g>
        )
      })}
      {Object.entries(points).map(([k, [x, y]]) => (
        <g key={k}>
          <circle
            cx={x}
            cy={y}
            r="23"
            fill={'SE'.includes(k) ? '#14624c' : '#324974'}
            stroke="#ffcf88"
          />
          <text x={x} y={y + 8}>
            {k}
          </text>
        </g>
      ))}
    </svg>
  )
}
function Prompt({ i }: { i: number }) {
  return (
    <div className="arena">
      <b>
        {i + 1} · {questions[i][0]}
      </b>
      <p>{questions[i][1]}</p>
      {i === 0 && (
        <div className="digits">
          {['3', '7', '16', '32', '57', '?'].map((n) => (
            <code key={n}>{n}</code>
          ))}
        </div>
      )}
      {i === 1 && (
        <pre>{'X = 3\nY = 2\n\nREPEAT 3 TIMES:\n    X = X + Y\n    Y = Y + 1\n\nDISPLAY X × Y'}</pre>
      )}
      {i === 2 && (
        <>
          {[
            ['682', 'One digit is correct and in the right position.'],
            ['614', 'One digit is correct but in the wrong position.'],
            ['206', 'Two digits are correct but both are in the wrong positions.'],
            ['738', 'None of the digits are correct.'],
            ['780', 'One digit is correct but in the wrong position.'],
          ].map(([n, t]) => (
            <div className="clue" key={n}>
              <code>{n}</code>
              {t}
            </div>
          ))}
          <p>What is the correct PIN?</p>
        </>
      )}
      {i === 3 && (
        <>
          <Paths />
          <p>What is the minimum energy required to reach E?</p>
        </>
      )}
      {i === 4 && (
        <>
          {[
            'Sensor B is faulty.',
            'Sensor D is faulty.',
            'I am not faulty.',
            'Sensor B’s statement is false.',
          ].map((s, j) => (
            <div className="clue" key={j}>
              <code>{'ABCD'[j]}</code>
              {s}
            </div>
          ))}
          <p>Which sensor is faulty?</p>
        </>
      )}
    </div>
  )
}
export function ArenaEditor({
  answers,
  pixel = false,
  glitch = false,
}: {
  answers: string
  pixel?: boolean
  glitch?: boolean
}) {
  return (
    <div className="span">
      <p>
        {glitch ? (
          'Ten questions · 7 points each · Eight minutes from Start.'
        ) : (
          <>
            Five questions ·{' '}
            {pixel
              ? '10 points each · Five minutes from Start · Faster times break ties.'
              : '20 points each · One hour from Start.'}
          </>
        )}{' '}
        Set a deadline below or leave blank for five days.
      </p>
      {(glitch ? glitchQuestions : pixel ? pixelQuestions : questions).map(([name, , options], i) => (
        <details key={name}>
          <summary>
            {i + 1} · {name}
          </summary>
          {glitch ? <GlitchPrompt i={i} /> : pixel ? <PixelPrompt i={i} editor /> : <Prompt i={i} />}
          <label>
            Correct answer
            <select name={'arena' + i} required defaultValue={answers[i] || ''}>
              <option value="">Select answer</option>
              {options.map((v, j) => (
                <option key={v} value={'ABCD'[j]}>
                  {pixel ? 'ABCD'[j] : v}
                </option>
              ))}
            </select>
          </label>
        </details>
      ))}
    </div>
  )
}
export function Arena({
  storage,
  busy,
  glitch = false,
  pixel = false,
}: {
  storage: string
  busy: boolean
  pixel?: boolean
  glitch?: boolean
}) {
  const bank = glitch ? glitchQuestions : pixel ? pixelQuestions : questions
  const count = bank.length
  const [answers, set] = useState(() => {
    try {
      const s = localStorage.getItem(storage)
      if (s && s.length === count && /^[A-D-]+$/.test(s)) return s
    } catch {}
    return '-'.repeat(count)
  })
  const [i, go] = useState(Math.max(0, answers.indexOf('-')))
  return (
    <div className={glitch ? 'humanQuiz glitchLab' : pixel ? 'humanQuiz pixelLab' : 'humanQuiz'}>
      <input type="hidden" name="answer" value={answers} />
      <div className="quizSteps" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
        {[...answers].map((c, j) => (
          <button
            type="button"
            key={j}
            aria-current={i === j ? 'step' : undefined}
            data-set={c !== '-'}
            onClick={() => go(j)}
          >
            {j + 1}
            {c !== '-' ? ' ✓' : ''}
          </button>
        ))}
      </div>
      {glitch ? <GlitchPrompt i={i} /> : pixel ? <PixelPrompt key={i} i={i} /> : <Prompt i={i} />}
      <div className={pixel && i === 1 ? 'quizOptions pixelImages' : 'quizOptions'}>
        {bank[i][2].map((v, j) => {
          const c = 'ABCD'[j]
          return (
            <button
              type="button"
              key={v}
              aria-pressed={answers[i] === c}
              onClick={() => {
                const s = answers.slice(0, i) + c + answers.slice(i + 1)
                set(s)
                try {
                  localStorage.setItem(storage, s)
                } catch {}
              }}
            >
              {pixel ? (
                <>
                  <span>{c}</span>
                  {i === 1 ? <Output n={j + 1} alt={v} /> : v}
                </>
              ) : (
                <>
                  {c} · {v}
                </>
              )}
            </button>
          )
        })}
      </div>
      <div className="taskRow">
        <button type="button" disabled={!i} onClick={() => go(i - 1)}>
          ← Back
        </button>
        {i < count - 1 || answers.includes('-') ? (
          <button
            className="btn"
            type="button"
            onClick={() => go(i < count - 1 ? i + 1 : answers.indexOf('-'))}
          >
            {i < count - 1 ? 'Next →' : 'Next unanswered'}
          </button>
        ) : (
          <button key="finish" className="btn" type="submit" disabled={busy}>
            Submit all {count}
          </button>
        )}
      </div>
    </div>
  )
}
