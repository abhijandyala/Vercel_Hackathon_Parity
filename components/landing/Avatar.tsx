/**
 * Illustrated portraits of the fictional people in the sample story. Drawn as SVG so they ship with
 * the app; swap `PEOPLE[*].photo` for a generated photo in /public when one is available.
 */
export const PEOPLE = {
  sarah: {
    name: 'Sarah Mitchell',
    role: 'Founder, Luma Botanics',
    skin: '#f1c7a5',
    hair: '#6b4428',
    shirt: '#efe6d6',
    bg: '#e7f3fc',
    style: 'long',
    photo: null as string | null,
  },
  maya: {
    name: 'Maya Chen',
    role: 'New customer (test shopper)',
    skin: '#e9bf98',
    hair: '#1f1a17',
    shirt: '#9cc8ef',
    bg: '#eef6ee',
    style: 'curly',
    photo: null as string | null,
  },
  daniel: {
    name: 'Daniel Ortiz',
    role: 'Returning customer (control)',
    skin: '#c99068',
    hair: '#4a4440',
    shirt: '#2f3f63',
    bg: '#f3eefb',
    style: 'short',
    photo: null as string | null,
  },
} as const

export type PersonKey = keyof typeof PEOPLE

export function Avatar({
  person,
  size = 40,
  className = '',
}: {
  person: PersonKey
  size?: number
  className?: string
}) {
  const p = PEOPLE[person]

  if (p.photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={p.photo}
        alt=""
        width={size}
        height={size}
        className={`shrink-0 rounded-full object-cover ring-1 ring-black/5 ${className}`}
      />
    )
  }

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 rounded-full ring-1 ring-black/5 ${className}`}
    >
      <rect width="64" height="64" fill={p.bg} />
      {/* hair behind the head */}
      {p.style === 'long' && <path d="M14 30c0-12 8-20 18-20s18 8 18 20v18H14z" fill={p.hair} />}
      {p.style === 'curly' && (
        <g fill={p.hair}>
          {[16, 22, 28, 34, 40, 46, 48, 16].map((x, i) => (
            <circle key={i} cx={x} cy={i === 7 ? 34 : i === 6 ? 32 : 18 - (i % 2) * 3} r="7" />
          ))}
        </g>
      )}
      {/* shoulders */}
      <path d="M8 64c2-12 12-17 24-17s22 5 24 17z" fill={p.shirt} />
      <path d="M27 46h10v5c0 3-2 5-5 5s-5-2-5-5z" fill={p.skin} />
      {/* head */}
      <ellipse cx="32" cy="31" rx="12" ry="14" fill={p.skin} />
      {/* hair on top */}
      {p.style === 'long' && (
        <path d="M19 28c2-10 9-14 15-14 7 0 12 5 12 12-7 0-13-3-16-7-2 4-6 8-11 9z" fill={p.hair} />
      )}
      {p.style === 'curly' && (
        <path d="M20 26c1-8 6-12 12-12s11 4 12 12c-4-3-8-5-12-5s-8 2-12 5z" fill={p.hair} />
      )}
      {p.style === 'short' && (
        <>
          <path d="M20 27c0-9 6-13 12-13s12 4 12 13c-3-4-7-6-12-6s-9 2-12 6z" fill={p.hair} />
          <path
            d="M22 36c1 7 5 11 10 11s9-4 10-11c-2 3-5 4-10 4s-8-1-10-4z"
            fill={p.hair}
            opacity=".55"
          />
        </>
      )}
      {/* face */}
      <circle cx="27" cy="31" r="1.3" fill="#2b2420" />
      <circle cx="37" cy="31" r="1.3" fill="#2b2420" />
      <path
        d="M28.5 37.5c2 1.6 5 1.6 7 0"
        stroke="#8a4f3a"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}
