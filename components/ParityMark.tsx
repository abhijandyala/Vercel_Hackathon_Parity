/**
 * The Parity "P": five flat blue blocks on a stepped grid, no rounding, as in the logo artwork.
 * Colors are measured from the artwork. `app/icon.svg` holds the same shapes for the browser tab.
 */
export const PARITY_MARK_BLOCKS = [
  { x: 0, y: 0, w: 201, h: 460, fill: '#3589cf' }, // stem
  { x: 0, y: 460, w: 201, h: 277, fill: '#1361af' }, // foot
  { x: 201, y: 0, w: 327, h: 122, fill: '#54a5d9' }, // top bar
  { x: 452, y: 122, w: 181, h: 228, fill: '#79c4eb' }, // bowl, stepped out
  { x: 201, y: 350, w: 331, h: 110, fill: '#4b9dd3' }, // lower bar
] as const

export function ParityMark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="-52 0 737 737"
      aria-hidden="true"
      shapeRendering="crispEdges"
      className={className}
    >
      {PARITY_MARK_BLOCKS.map((b) => (
        <rect key={`${b.x}-${b.y}`} x={b.x} y={b.y} width={b.w} height={b.h} fill={b.fill} />
      ))}
    </svg>
  )
}
