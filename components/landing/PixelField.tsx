'use client'

import { useEffect, useRef } from 'react'

export type Palette = { base: string; light: string[]; mid: string[] }

export const BLUE: Palette = {
  base: '#1166ba',
  light: ['#78c9ef', '#6cc0e8', '#5cb3e3'],
  mid: ['#3a99dc', '#2a87d3', '#1d7acd'],
}

const CELL = 7 // CSS px per pixel block, as measured in the reference

type Blob = {
  kind: 'light' | 'mid'
  x: number
  y: number
  r: number
  inner: RGB
  outer: RGB
  ax: number
  ay: number
  phase: number
  speed: number
}

function seeded(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

type RGB = [number, number, number]

const rgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16)

  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

const WHITE: RGB = [255, 255, 255]
const LEVELS = 9

/**
 * Hero composition, as fractions of the card (measured from the reference): light lobes on the
 * left and right thirds and along the top, the darkest blue behind the text, darker lobes rising
 * from the bottom edge.
 */
const HERO_LAYOUT: [number, number, number, 'light' | 'mid'][] = [
  // light lobes hugging the left edge
  [-0.02, 0.12, 0.17, 'light'],
  [0.04, 0.52, 0.17, 'light'],
  [0.02, 0.95, 0.17, 'light'],
  // light lobes hugging the right edge
  [1.0, 0.15, 0.17, 'light'],
  [0.96, 0.58, 0.17, 'light'],
  [0.86, 0.98, 0.16, 'light'],
  [0.5, -0.12, 0.13, 'light'],
  // mid lobes across the top, middle and bottom, drawn over the light ones
  [0.3, 0.02, 0.13, 'mid'],
  [0.72, 0.04, 0.12, 'mid'],
  [0.64, 0.5, 0.1, 'mid'],
  [0.4, 1.02, 0.14, 'mid'],
  [0.66, 1.04, 0.12, 'mid'],
]

/**
 * The reference's animated "pixel blob" field: soft radial blobs drawn at 1/7 resolution
 * and scaled up with hard edges, drifting about 8 px/s. Freezes when motion is reduced
 * or the field is off screen.
 */
export function PixelField({
  palette = BLUE,
  seed = 7,
  density = 1,
  layoutKind = 'scatter',
  className = '',
}: {
  palette?: Palette
  seed?: number
  /** Relative number of lobes for scattered fields. */
  density?: number
  /** 'hero' uses the measured reference composition; 'scatter' spreads lobes along a band or card. */
  layoutKind?: 'hero' | 'scatter'
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) {
      return
    }
    const random = seeded(seed)
    let blobs: Blob[] = []
    let w = 0
    let h = 0

    const layout = () => {
      const box = canvas.getBoundingClientRect()
      w = Math.max(1, Math.round(box.width / CELL))
      h = Math.max(1, Math.round(box.height / CELL))
      canvas.width = w
      canvas.height = h
      const pick = (list: string[]) => list[Math.floor(random() * list.length)]!
      const base = rgb(palette.base)
      const make = (x: number, y: number, r: number, kind: 'light' | 'mid'): Blob => {
        const c = rgb(pick(palette[kind]))

        return {
          kind,
          x,
          y,
          r,
          // Lightest at the center, sinking toward the base blue at the rim (sampled from the reference).
          inner: mix(c, WHITE, 0.04),
          outer: mix(c, base, kind === 'light' ? 0.5 : 0.35),
          ax: 0.015 + random() * 0.02,
          ay: 0.02 + random() * 0.03,
          phase: random() * Math.PI * 2,
          speed: 0.7 + random() * 0.6,
        }
      }
      if (layoutKind === 'hero') {
        blobs = HERO_LAYOUT.map(([fx, fy, fr, kind]) =>
          make(fx * w, fy * h, fr * Math.max(w, h * 1.6), kind),
        )
      } else {
        // Bands and cards: lobes sit on the top and bottom edges (half discs), alternating light and
        // mid, with a few full discs inside, as in the reference's 72 px section bands.
        const count = Math.max(6, Math.round((box.width / 110) * density))
        const tall = h > 30
        blobs = Array.from({ length: count }, (_, i) => {
          const edge = random()
          const y = tall
            ? random() * h
            : edge < 0.4
              ? 0
              : edge < 0.8
                ? h
                : h * (0.3 + random() * 0.4)
          const r = tall ? (0.18 + random() * 0.22) * Math.max(w, h) : 6 + random() * 9

          return make(
            (i / count) * w + random() * (w / count),
            y,
            r,
            random() > 0.5 ? 'light' : 'mid',
          )
        })
      }
      // Darker lobes sit on top of lighter ones.
      blobs.sort((a, b) => Number(a.kind === 'mid') - Number(b.kind === 'mid'))
    }

    // Every 7 px cell takes the color of the topmost lobe covering it, so lobe edges are hard
    // stair-steps (no canvas anti-aliasing) and the inside is a stepped radial gradient.
    const draw = (t: number) => {
      const base = rgb(palette.base)
      const img = ctx.createImageData(w, h)
      const px = img.data
      const pos = blobs.map((b) => {
        const k = (t / 1000) * 0.12 * b.speed

        return [
          b.x + Math.sin(k + b.phase) * w * b.ax,
          b.y + Math.cos(k * 0.8 + b.phase) * h * b.ay,
        ]
      })
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let c = base
          for (let i = blobs.length - 1; i >= 0; i--) {
            const b = blobs[i]!
            const dx = x + 0.5 - pos[i]![0]!
            const dy = y + 0.5 - pos[i]![1]!
            const d = Math.sqrt(dx * dx + dy * dy) / b.r
            if (d < 1) {
              // The gradient moves in visible steps (about 7 bands per lobe), not smoothly.
              const step = Math.min(LEVELS - 1, Math.floor(Math.pow(d, 1.6) * LEVELS))
              c = mix(b.inner, b.outer, step / (LEVELS - 1))
              break
            }
          }
          const o = (y * w + x) * 4
          px[o] = c[0]
          px[o + 1] = c[1]
          px[o + 2] = c[2]
          px[o + 3] = 255
        }
      }
      ctx.putImageData(img, 0, 0)
    }

    layout()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let visible = true
    let last = 0
    const start = performance.now()
    const tick = (now: number) => {
      // The field moves a block at a time, so ~12 fps is plenty and keeps it cheap.
      if (now - last > 80) {
        draw(now - start)
        last = now
      }
      frame = requestAnimationFrame(tick)
    }
    draw(0)
    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting)
      cancelAnimationFrame(frame)
      if (visible && !reduced) {
        frame = requestAnimationFrame(tick)
      }
    })
    io.observe(canvas)
    const ro = new ResizeObserver(() => {
      layout()
      draw(performance.now() - start)
    })
    ro.observe(canvas)

    return () => {
      cancelAnimationFrame(frame)
      io.disconnect()
      ro.disconnect()
    }
  }, [palette, seed, density, layoutKind])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ imageRendering: 'pixelated', backgroundColor: palette.base }}
    />
  )
}
