import { useState } from 'react'
import { Bot, UserRound, Trophy } from 'lucide-react'
export type Bank = { texts: string[]; key: string }

export function QuizEditor({ bank }: { bank?: Bank }) {
  const count = bank?.texts.length || 5
  return (
    <div className="span quizEditor">
      <p>
        Each player gets five passages and five photos in random order. One hour from Start, 10 points
        per correct answer. Leave the deadline blank for five days, or set the final event deadline
        below.
      </p>
      <small>Include at least two human and two AI items in each part. Answers stay private.</small>
      {Array.from({ length: count + 11 }, (_, i) => (
        <div key={i}>
          {i === 0 && <h4>Part I · Passages</h4>}
          {i === count && <h4>Part II · Photos</h4>}
          {i < count ? (
            <label>
              Passage {i + 1}
              <textarea
                required
                rows={3}
                maxLength={2000}
                name="passage"
                defaultValue={bank?.texts[i]}
              />
            </label>
          ) : (
            <img
              loading="lazy"
              src={'/api/event?photo=' + (i - count + 1)}
              alt={'Photo ' + (i - count + 1)}
            />
          )}
          <label>
            Correct answer
            <select required name={'choice' + i} defaultValue={bank?.key[i] || ''}>
              <option value="">Select origin</option>
              <option value="H">Human</option>
              <option value="A">AI</option>
            </select>
          </label>
        </div>
      ))}
    </div>
  )
}

export function HumanAI({
  id,
  texts,
  tag,
  busy,
}: {
  id: number
  texts: string[]
  tag: string
  busy: boolean
}) {
  const storage = 'sleigh:quiz:' + id + ':' + tag
  const [answers, set] = useState(() => {
    try {
      const saved = localStorage.getItem(storage)
      if (saved && /^[HA-]{10}$/.test(saved)) return saved
    } catch {}
    return '----------'
  })
  const [index, go] = useState(Math.max(0, answers.indexOf('-')))
  const choose = (v: string) => {
    const next = answers.slice(0, index) + v + answers.slice(index + 1)
    set(next)
    try {
      localStorage.setItem(storage, next)
    } catch {}
  }
  const move = (i: number) => {
    go(i)
  }
  const done = 10 - answers.split('-').length + 1
  return (
    <div className="humanQuiz">
      <input type="hidden" name="answer" value={answers} />
      <div className="taskRow">
        <b>
          {index < 5 ? 'I · Text' : 'II · Photo'} · {index + 1}/10
        </b>
        <small>{done} answered</small>
      </div>
      <div className="quizSteps">
        {[...answers].map((a, i) => (
          <button
            type="button"
            key={i}
            aria-label={'Question ' + (i + 1) + (a === '-' ? '' : ' answered')}
            data-set={a !== '-'}
            aria-current={i === index ? 'step' : undefined}
            onClick={() => move(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="quizPrompt">
        {index < 5 && <p>{texts[index]}</p>}
        {/* Keep all five photos mounted so revisiting a question needs no new request. */}
        {Array.from({ length: 5 }, (_, i) => (
          <Photo key={i} number={i + 1} active={index === i + 5} activity={id} />
        ))}
      </div>
      <div className="quizOptions">
        {['H', 'A'].map((v) => (
          <button key={v} type="button" aria-pressed={answers[index] === v} onClick={() => choose(v)}>
            {v === 'H' ? (
              <>
                <UserRound size={18} />
                Human
              </>
            ) : (
              <>
                <Bot size={18} />
                AI
              </>
            )}
          </button>
        ))}
      </div>
      <div className="taskRow">
        <button type="button" disabled={!index} onClick={() => move(index - 1)}>
          ← Back
        </button>
        {index < 9 ? (
          <button type="button" className="btn" onClick={() => move(index + 1)}>
            Next →
          </button>
        ) : done < 10 ? (
          <button type="button" className="btn" onClick={() => move(answers.indexOf('-'))}>
            Next unanswered
          </button>
        ) : (
          <button key="submit" type="submit" className="btn" disabled={busy}>
            <Trophy size={16} /> Submit all 10
          </button>
        )}
      </div>
    </div>
  )
}

function Photo({ number, active, activity }: { number: number; active: boolean; activity: number }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  return (
    <div hidden={!active}>
      {state === 'error' ? (
        <button type="button" onClick={() => setState('loading')}>
          Photo unavailable · Retry
        </button>
      ) : (
        <>
          {active && state === 'loading' && <small role="status">Loading photo…</small>}
          <img
            loading="eager"
            decoding="async"
            fetchPriority={active ? 'high' : 'low'}
            src={'/api/event?activity=' + activity + '&photo=' + number}
            alt={'Scene ' + number + ' for classification'}
            onLoad={() => setState('ready')}
            onError={() => setState('error')}
          />
        </>
      )}
    </div>
  )
}
