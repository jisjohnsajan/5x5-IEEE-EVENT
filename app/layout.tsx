import '@fontsource-variable/bodoni-moda/standard.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/cormorant-garamond/latin-700.css'
import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/inter/index.css'
import './globals.css'
import './globe-backup.css'
export const metadata = {
  title: 'IEEE 5×5 — Sleigh The Code',
  description: 'A Christmas of Code, Curiosity & Creation. Five days of online challenges from IEEE.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
