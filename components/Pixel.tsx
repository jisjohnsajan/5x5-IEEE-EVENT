import { useState } from 'react'
import { Sparkles } from 'lucide-react'
export const pixelQuestions = [
  [
    'Reverse the Prompt',
    'Which prompt best describes the image above?',
    [
      'A futuristic city at sunset with golden lighting and crowded streets.',
      'A modern city at night with natural lighting and clear skies.',
      'A futuristic cyberpunk city at night with neon lights and rain-soaked streets.',
      'A futuristic city with neon lights, snowy streets and a peaceful atmosphere.',
    ],
  ],
  [
    'Find the Perfect Pixel',
    'Which image matches the prompt most closely?',
    [
      'Astronaut on a crescent moon with a red balloon and purple galaxy',
      'Astronaut on a crescent moon holding a glowing star against a purple galaxy',
      'Astronaut on a ringed planet holding a glowing star against a purple galaxy',
      'Astronaut on a crescent moon holding a glowing star against a green galaxy',
    ],
  ],
  [
    'The Prompt Conflict',
    'A designer wants a realistic photograph of a mountain landscape. Which prompt contains conflicting visual instructions?',
    [
      'A snowy mountain landscape with warm sunrise lighting.',
      'A realistic mountain landscape with a cinematic atmosphere.',
      'A detailed mountain landscape with soft background blur.',
      'A completely black-and-white mountain photograph with vivid red and green colours throughout.',
    ],
  ],
  [
    'Fix the Prompt',
    'Change only the time of day and the colour of the car. Which revision preserves everything else?',
    [
      'A blue sports car driving along a mountain road at night, realistic photography.',
      'A blue sports car parked along a mountain road at night, realistic photography.',
      'A blue sports car driving through a city at night, realistic photography.',
      'A blue sports car driving along a mountain road at night, digital painting.',
    ],
  ],
  [
    'The AI Christmas Challenge',
    'Which prompt satisfies every requirement?',
    [
      'A robot wearing a Santa hat beside three gifts, snowy background, Merry Christmas lettering, 1:1 aspect ratio.',
      'A robot wearing a Santa hat beside three gifts, snowy background, no text, 16:9 aspect ratio.',
      'A robot wearing a Santa hat beside exactly three gift boxes, snowy background, no text, 1:1 aspect ratio.',
      'A robot wearing a Santa hat beside several gift boxes, snowy background, no text, 1:1 aspect ratio.',
    ],
  ],
] as const
export function Output({ n, alt }: { n: number; alt: string }) {
  const [retry, set] = useState(0)
  return (
    <img
      className="pixelArt"
      alt={alt}
      src={'/pixel/' + n + '.webp' + (retry ? '?retry=1' : '')}
      onError={() => set(1)}
    />
  )
}
export function PixelPrompt({ i, editor = false }: { i: number; editor?: boolean }) {
  return (
    <div className="pixelTerminal">
      <small>
        <Sparkles size={15} /> AI GENERATION LAB · 0{i + 1} / 05
      </small>
      <h4>{pixelQuestions[i][0]}</h4>
      {i === 0 && <Output n={0} alt="Rain reflecting neon towers and elevated trains at night" />}
      {(i === 1 || i === 3 || i === 4) && (
        <blockquote>
          <small>{i === 4 ? 'POSTER BRIEF' : 'INPUT PROMPT'}</small>
          {i === 1
            ? 'A small astronaut sitting on a crescent moon, holding a glowing star, with a purple galaxy in the background, digital illustration.'
            : i === 3
              ? 'A red sports car driving along a mountain road during the day, realistic photography.'
              : 'A robot wearing a Santa hat · Exactly three gift boxes · Snowy background · No text · Square format'}
        </blockquote>
      )}
      {i === 3 && <Output n={5} alt="Red sports car in motion on an alpine road in daylight" />}
      <p>{pixelQuestions[i][1]}</p>
      {editor && (
        <div className={i === 1 ? 'pixelImages' : ''}>
          {pixelQuestions[i][2].map((v, j) => (
            <div key={v}>
              {'ABCD'[j]} · {i === 1 ? <Output n={j + 1} alt={v} /> : v}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
