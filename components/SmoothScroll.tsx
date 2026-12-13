'use client'

import 'lenis/dist/lenis.css'

import Lenis from 'lenis'
import { useEffect } from 'react'

/**
 * Lenis smooth scrolling for the whole app. Lenis turns itself off for reduced motion.
 *
 * Same-page hash links (`/#start` on `/`) are caught in the capture phase, before Next's <Link>
 * handles them: Next would jump instantly, leaving Lenis out of step. Here Lenis glides instead.
 */
export function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      // Let inner scrollers (the agent terminal, wide diagrams) scroll on their own.
      allowNestedScroll: true,
    })

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey
      ) {
        return
      }
      const link = (event.target as Element | null)?.closest?.('a[href*="#"]')
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank') {
        return
      }
      const url = new URL(link.href)
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) {
        return
      }
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)))
      if (!target) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      history.pushState(null, '', url.hash)
      // Both paths honor `scroll-padding-top` in globals.css, which clears the fixed header.
      if (lenis.isStopped || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        target.scrollIntoView()
      } else {
        lenis.scrollTo(target)
      }
    }
    document.addEventListener('click', onClick, true)

    return () => {
      document.removeEventListener('click', onClick, true)
      lenis.destroy()
    }
  }, [])

  return null
}
