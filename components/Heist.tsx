import { useState } from 'react'
import { LockKeyhole, GraduationCap, Terminal } from 'lucide-react'
const titles = [
  'The Intercepted Message',
  'The Password Paradox',
  'The Suspicious QR Code',
  'The Stolen Account',
  'The Midnight Breach',
]
const options = [
  [],
  [
    'P@ssw0rd!2026',
    'IEEE@123456789',
    'Qwerty!@#S123',
    'MangoRiverCloudSpoon (four randomly selected words)',
  ],
  [
    'The website is genuine because it uses HTTPS.',
    'HTTPS alone cannot establish whether the website is trustworthy.',
    'The website is definitely malicious because it requests a password.',
    'The website is safe because the QR code was displayed inside the college.',
  ],
  [
    'Revoke all existing login sessions.',
    'Enable two-factor authentication.',
    'Change the password a second time.',
    'Clear the browser history and cookies on their own device.',
  ],
  ['Alex', 'Sam', 'Ryan', 'Chris'],
]
function Prompt({ i }: { i: number }) {
  return (
    <div className="heist">
      <h5>
        Question {i + 1} – {titles[i]}
      </h5>
      {
        [
          <>
            <p>
              A security monitor reports one status for each incident. Study the completed report and
              identify the missing status in the next one.
            </p>
            <div className="signal">
              <LockKeyhole />
              <small>EXAMPLE · ALERT 23:50</small>
              <code>
                23:41 IDLE ✓<br />
                23:46 LOCKED ✓<br />
                23:48 OPEN ✕<br />
                23:51 RESET ✓
              </code>
              <b>LOCKED</b>
            </div>
            <div className="signal">
              <LockKeyhole />
              <small>INTERCEPTED MESSAGE · ALERT 00:08</small>
              <code>
                00:01 OPEN ✓<br />
                00:05 SECURE ✓<br />
                00:07 RESET ✕<br />
                00:09 IDLE ✓
              </code>
              <b>?</b>
            </div>
            <p>✓ Confirmed · ✕ Failed. What status belongs in the report?</p>
          </>,
          <>
            <p>
              A hacker already knows your name, birthday and college name. Assume all the following
              passwords are newly created and have never been leaked.
            </p>
            <p>Which password would generally be the hardest to guess?</p>
          </>,
          <>
            <p>
              A student scans a QR code displayed on a college noticeboard. The resulting website has
              HTTPS, the official college logo and a professionally designed login page.
            </p>
            <div className="mock">
              <small>https://student-verification.example</small>
              <GraduationCap />
              <h5>Student Verification Portal</h5>
              <span>Student ID</span>
              <span>Password</span>
              <span>Verify account</span>Secure connection
            </div>
            <p>Which statement is definitely true based on the information provided?</p>
          </>,
          <>
            <p>
              A student discovers that their email account has been compromised. They change their
              password immediately, but the attacker had already logged in on another device.
            </p>
            <p>
              What should the student do to prevent the attacker from continuing to use an existing login
              session?
            </p>
          </>,
          <>
            <p>A confidential file was stolen from a server at exactly 12:08 AM.</p>
            <p>
              Investigators confirmed the account was logged in, had download permission and transferred
              the file from Terminal T2.
            </p>
            <div className="signal log">
              <Terminal /> FORENSIC ACCESS LOG
              <table>
                <thead>
                  <tr>
                    {['User', 'Login', 'Logout', 'Terminal', 'Download'].map((v) => (
                      <th key={v}>{v}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    'Alex 23:55 00:06 T2 Yes',
                    'Sam 00:02 00:15 T1 Yes',
                    'Ryan 23:58 00:12 T2 Yes',
                    'Chris 00:05 00:20 T2 No',
                  ].map((r) => (
                    <tr key={r}>
                      {r.split(' ').map((c) => (
                        <td key={c}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <span style={{ color: '#ff8989' }}>
                [00:08] ALERT: Unauthorized file transfer detected.
              </span>
            </div>
            <p>
              Times use the 24-hour clock. Sessions starting before midnight continue into the next day.
              Assuming complete and accurate logs, which account matches all three conditions?
            </p>
          </>,
        ][i]
      }
    </div>
  )
}
export function HeistEditor({ answer }: { answer: string }) {
  return (
    <div className="span">
      <p>Five questions · 20 points each · One hour from Start</p>
      {titles.map((title, i) => (
        <details key={title}>
          <summary>
            {i + 1} · {title}
          </summary>
          <Prompt i={i} />
          <label>
            Correct answer
            {i === 0 ? (
              <input
                name="heist0"
                required
                pattern="[A-Z]+"
                maxLength={32}
                defaultValue={answer.split('|')[0]}
              />
            ) : (
              <select name={'heist' + i} defaultValue={answer.split('|')[i]}>
                {options[i].map((v, j) => (
                  <option key={v} value={'ABCD'[j]}>
                    {v}
                  </option>
                ))}
              </select>
            )}
          </label>
        </details>
      ))}
    </div>
  )
}
export function Heist({ storage, busy }: { storage: string; busy: boolean }) {
  const [answers, set] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storage)
      if (saved && /^[A-Z]{0,32}(\|[A-D]?){4}$/.test(saved)) return saved.split('|')
    } catch {}
    return Array(5).fill('')
  })
  const missing = answers.indexOf('')
  const [i, go] = useState(Math.max(0, missing))
  function choose(v: string) {
    const next = answers.slice()
    next[i] = v
    set(next)
    try {
      localStorage.setItem(storage, next.join('|'))
    } catch {}
  }
  return (
    <div className="humanQuiz">
      <input type="hidden" name="answer" value={answers.join('|')} />
      <div className="quizSteps" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>
        {answers.map((a, j) => (
          <button
            type="button"
            key={j}
            aria-current={i === j ? 'step' : undefined}
            data-set={!!a}
            onClick={() => go(j)}
          >
            {j + 1}
            {a ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="heistPanel">
        <Prompt i={i} />
        {i === 0 ? (
          <label>
            Answer in CAPITAL LETTERS only
            <input
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={32}
              value={answers[0]}
              onChange={(e) => choose(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault()
              }}
            />
          </label>
        ) : (
          options[i].map((v, j) => (
            <label className="heistChoice" key={v}>
              <input
                type="radio"
                name="pick"
                checked={answers[i] === 'ABCD'[j]}
                onChange={() => choose('ABCD'[j])}
              />
              {v}
            </label>
          ))
        )}
      </div>
      <div className="taskRow">
        <button type="button" disabled={!i} onClick={() => go(i - 1)}>
          ← Back
        </button>
        {i < 4 || missing >= 0 ? (
          <button type="button" className="btn" onClick={() => go(i < 4 ? i + 1 : missing)}>
            {i < 4 ? 'Next →' : 'Next unanswered'}
          </button>
        ) : (
          <button key="finish" type="submit" className="btn" disabled={busy}>
            Submit all 5
          </button>
        )}
      </div>
    </div>
  )
}
