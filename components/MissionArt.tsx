import { BrainCircuit, Image as ImageIcon, LockKeyhole, Waypoints } from 'lucide-react'
import s from './Public.module.css'

export const accents = ['#61bbff', '#65efac', '#ff505a', '#d59bff', '#ffbf4b']
const symbols = [BrainCircuit, Waypoints, LockKeyhole, ImageIcon]

export function MissionArt({ index }: { index: number }) {
  const Icon = symbols[index]
  return (
    <svg className={s.art} viewBox="0 0 180 160" fill="none" stroke="currentColor" aria-hidden>
      {Array.from({ length: 65 }, (_, i) => (
        <circle
          key={i}
          cx={(i * i * 53 + i * 13 + index * 17) % 179}
          cy={(i * i * 13 + i * 7 + index * 27) % 157}
          r={i % 9 === 0 ? 1.4 : 0.6}
          opacity={0.15 + (i % 5) * 0.16}
          stroke="none"
          fill="currentColor"
        />
      ))}
      {[38, 54, 68].map((r, i) => (
        <circle
          key={r}
          cx="90"
          cy="81"
          r={r}
          opacity={i === 0 ? 0.4 : 0.24}
          strokeWidth=".8"
          strokeDasharray={['2 3', '44 10 2 8', '1 6'][i]}
          transform={`rotate(${index * 30} 90 81)`}
        />
      ))}
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle + index * 11} 90 81)`}>
          <path strokeWidth=".8" opacity=".56" d="M82 4V20L76 26V35M88 14V25L93 30V36M98 21V33" />
          <circle cx="76" cy="35" r="1.5" />
          <circle cx="98" cy="21" r="1.5" />
        </g>
      ))}
      <g className={s.glow}>
        {index === 1 && <path d="M90 37L128 59V103L90 125 52 103V59Z" strokeWidth="2" />}
        {Icon ? (
          <Icon
            x={index === 1 ? 62 : 54}
            y={index === 1 ? 53 : 45}
            width={index === 1 ? 56 : 72}
            height={index === 1 ? 56 : 72}
            strokeWidth={1.1}
          />
        ) : (
          <g strokeWidth="2.8">
            <path d="M62 117V76a28 28 0 0 1 56 0v41M68 117V76a22 22 0 0 1 44 0v41M57 117H123M53 123H127" />
            <path d="M90 60L95 82 91 106 85 82Z" stroke="#aefaff" fill="#eefaff" />
          </g>
        )}
        <path d="M29 65h12M35 59v12M135 110h10M140 105v10M123 28h6M126 25v6" />
      </g>
      <ellipse cx="90" cy="145" rx="43" ry="6" opacity=".65" />
      <ellipse cx="90" cy="145" rx="52" ry="10" opacity=".26" />
    </svg>
  )
}
