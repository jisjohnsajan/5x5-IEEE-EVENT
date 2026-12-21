import Image from 'next/image'
import s from './Home.module.css'

export default function Santa({ paused }: { paused: boolean }) {
  return (
    <div className={s.sleigh} data-paused={paused}>
      <Image
        className={s.sign}
        src="/online-sign.webp"
        alt="100% online. Join from anywhere."
        width={630}
        height={560}
        loading="eager"
        unoptimized
      />
      <Image
        className={s.flight}
        src="/santa-flight.webp"
        alt=""
        width={1512}
        height={363}
        loading="eager"
        unoptimized
      />
    </div>
  )
}
