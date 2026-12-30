export const glitchQuestions = [
  [
    'The Loop Error',
    'This Python code should print the numbers from 1 to 5. What is the glitch?',
    [
      'It prints numbers from 0 to 5',
      'It prints numbers from 1 to 4',
      'It runs infinitely',
      'It produces an error',
    ],
  ],
  [
    'The Hidden List Glitch',
    'This Python program is expected to print [10, 20, 30]. What is the actual output?',
    ['[10, 20, 30]', '[10, 20, 30, 40]', '[40]', 'Error'],
  ],
  [
    'The Calculation Glitch',
    'The expected output of this JavaScript code is 25. What is the actual output?',
    ['25', '100', 'Error', '205'],
  ],
  [
    'The Faulty Checkout',
    'Identify the calculation error in the shopping bill.',
    [
      'The discount is incorrect',
      'The correct total is ₹1,750',
      'The correct total is ₹1,650',
      'There is no error',
    ],
  ],
  [
    'The Circuit Glitch',
    'This voltage divider is expected to produce 6 V. What is the actual output voltage with no external load?',
    ['4 V', '8 V', '12 V', '6 V'],
  ],
  [
    'The Infinite Trap',
    'What is the logical error in this Python program?',
    [
      'The loop executes only once',
      'The variable is not initialized',
      'The loop never terminates',
      'The print statement is incorrect',
    ],
  ],
  [
    'The Sensor Malfunction',
    'The temperature should change by no more than 5°C per second. Which reading violates this limit compared with the previous reading?',
    ['28°C at 1 second', '31°C at 2 seconds', '49°C at 3 seconds', '54°C at 5 seconds'],
  ],
  [
    'The Flowchart Failure',
    'This flowchart should determine whether a number is even or odd. Identify the glitch.',
    [
      'The input is incorrect',
      'The even and odd outputs are interchanged',
      'The condition is incorrect',
      'There is no error',
    ],
  ],
  [
    'The Network Error',
    'Which IPv4 address is invalid?',
    ['192.168.1.10', '172.16.0.25', '192.168.256.1', '10.0.0.100'],
  ],
  [
    'The Discount Bug',
    'A customer purchases products worth ₹6,000. What discount will the customer actually receive?',
    ['20%', '30%', '0%', '10%'],
  ],
] as const
const code: Record<number, string> = {
  0: 'for i in range(1, 5):\n    print(i)',
  1: 'a = [10, 20, 30]\nb = a\nb.append(40)\nprint(a)',
  2: 'let a = "20";\nlet b = 5;\nconsole.log(a + b);',
  5: 'x = 10\n\nwhile x > 0:\n    print(x)\n    x = x + 2',
  9: 'amount = 6000\n\nif amount >= 1000:\n    discount = 10\nelif amount >= 5000:\n    discount = 20\nelse:\n    discount = 0\n\nprint(discount)',
}
const readings = [25, 28, 31, 49, 51, 54]
function Sensor() {
  return (
    <svg
      viewBox="0 0 320 190"
      role="img"
      aria-label={'Temperature in Celsius at seconds zero through five: ' + readings.join(', ')}
    >
      {[20, 30, 40, 50, 60].map((t) => (
        <g key={t}>
          <path d={'M38 ' + (220 - 3 * t) + 'h268'} stroke="#44535c" />
          <text x="18" y={225 - 3 * t}>
            {t}°
          </text>
        </g>
      ))}
      <polyline
        fill="none"
        stroke="#64eed6"
        strokeWidth="3"
        points={readings.map((t, j) => [50 + j * 49, 220 - t * 3].join(',')).join(' ')}
      />
      {readings.map((t, j) => (
        <g key={j} transform={'translate(' + (50 + j * 49) + ' 0)'}>
          <circle cy={220 - t * 3} r="5" fill="#64eed6" />
          <text y={208 - t * 3}>{t}°</text>
          <text y="182">{j}s</text>
        </g>
      ))}
    </svg>
  )
}
function Circuit() {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label="12 volts connected through 2 kiloohms to the output, then 1 kiloohm to ground"
    >
      <path
        d="M124 15V180 M124 100H241 M104 180H144 M111 186H137 M118 192H130"
        fill="none"
        stroke="#64eed6"
        strokeWidth="3"
      />
      {[36, 120].map((y, j) => (
        <g key={y}>
          <rect x="114" y={y} width="20" height="42" fill="#143c41" stroke="#64eed6" strokeWidth="2" />
          <text x="78" y={y + 26}>
            {2 - j} kΩ
          </text>
        </g>
      ))}
      <circle cx="124" cy="100" r="5" fill="#64eed6" />
      <circle cx="124" cy="15" r="5" />
      <text x="78" y="21">
        +12 V
      </text>
      <text x="245" y="89">
        Vout
      </text>
      <text x="78" y="187">
        0 V
      </text>
    </svg>
  )
}
function Flow() {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label="Input n. If n modulo 2 equals zero, display Odd. Otherwise display Even."
    >
      <g stroke="#64eed6" strokeWidth="2" fill="#143c41">
        <rect x="103" y="5" width="114" height="32" rx="8" />
        <path d="M160 37V57 M155 50L160 57L165 50 M160 57L239 99L160 141L81 99Z M81 99H47V157 M42 150L47 157L52 150 M239 99H273V157 M268 150L273 157L278 150" />
        <rect x="6" y="157" width="82" height="34" rx="8" />
        <rect x="232" y="157" width="82" height="34" rx="8" />
      </g>
      <text x="160" y="27">
        Input n
      </text>
      <text x="160" y="105">
        n % 2 == 0?
      </text>
      <text x="48" y="88">
        Yes
      </text>
      <text x="273" y="88">
        No
      </text>
      <text x="47" y="180">
        Odd
      </text>
      <text x="273" y="180">
        Even
      </text>
    </svg>
  )
}
export function GlitchPrompt({ i }: { i: number }) {
  return (
    <div className="glitchPrompt">
      <small>GLITCH HUNT　/　{String(i + 1).padStart(2, '0')} OF 10</small>
      <h4>{glitchQuestions[i][0]}</h4>
      <p>{glitchQuestions[i][1]}</p>
      {code[i] && (
        <pre>
          <small>{i === 2 ? 'JavaScript' : 'Python'}</small>
          {code[i]}
        </pre>
      )}
      {i === 3 && (
        <div className="receipt">
          <small>CHECKOUT SUMMARY</small>
          {[
            ['Headphones', '₹1,200'],
            ['Keyboard', '₹800'],
            ['Discount (15%)', '−₹300'],
            ['Delivery charge', '₹50'],
            ['Total payable', '₹1,850'],
          ].map(([label, value]) => (
            <div key={label}>
              {label}
              <span>{value}</span>
            </div>
          ))}
        </div>
      )}
      {i === 4 && <Circuit />}
      {i === 6 && <Sensor />}
      {i === 7 && <Flow />}
    </div>
  )
}
