import { PixelField } from '@/components/landing/PixelField'

/**
 * Sign up and sign in: the hero's pixel clouds fill the screen under the header, with one card
 * centered on top. Nothing else on the page.
 */
export function AuthBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-[calc(100dvh-70px)] items-center justify-center overflow-hidden px-4 py-10">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <PixelField seed={11} layoutKind="hero" />
      </div>
      <div className="animate-fade-up w-full max-w-[440px]" style={{ animationDelay: '0.25s' }}>
        {children}
      </div>
    </main>
  )
}
