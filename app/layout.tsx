import type { Metadata } from 'next'
import { JetBrains_Mono, Poppins } from 'next/font/google'
import './globals.css'

import { AppHeader } from '@/components/AppHeader'
import { SmoothScroll } from '@/components/SmoothScroll'

const poppins = Poppins({
  variable: '--font-poppins',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
})

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'Parity',
  description: 'Check whether people and AI shopping agents get the same offer.',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${poppins.variable} ${jetbrainsMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SmoothScroll />
        <AppHeader />
        {children}
      </body>
    </html>
  )
}
