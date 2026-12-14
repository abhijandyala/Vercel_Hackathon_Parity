'use client'

import { CalendarClock, Play } from 'lucide-react'
import { useState } from 'react'

import { getSchedule, nextCheck, saveSchedule } from '@/lib/aeo/source'
import type { AeoSchedule } from '@/lib/aeo/types'

import { Tile } from '../ui/Tile'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const FREQ: { id: AeoSchedule['frequency']; label: string }[] = [
  { id: 'daily', label: 'Every day' },
  { id: 'weekly', label: 'Every week' },
  { id: 'biweekly', label: 'Every 2 weeks' },
  { id: 'off', label: 'Off' },
]
const HOURS = [6, 7, 8, 9, 10, 12, 14, 17, 20]

const hourLabel = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'AM' : 'PM'}`

/** "Mon, Dec 14 · 9:00 AM". */
export function whenLabel(d: Date) {
  const day = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  return `${day} · ${hourLabel(d.getHours())}`
}

const select =
  'rounded-[8px] border border-black/[0.1] bg-white px-2 py-1.5 text-[13px] text-ink outline-offset-2'

/** "Check all assistants now", and when the checks run on their own. */
export function RunStrip({
  running,
  lastFull,
  onRun,
}: {
  running: boolean
  lastFull: string
  onRun: () => void
}) {
  const [schedule, setSchedule] = useState<AeoSchedule>(getSchedule)
  const next = nextCheck(schedule)

  function update(patch: Partial<AeoSchedule>) {
    const s = { ...schedule, ...patch }
    setSchedule(s)
    saveSchedule(s)
  }

  return (
    <Tile>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRun}
            disabled={running}
            className="flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-[14px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <Play aria-hidden className="h-4 w-4" />
            {running ? 'Checking all assistants…' : 'Check all assistants now'}
          </button>
          <span className="text-[13px] text-ink-muted">Last full check: {lastFull}</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-soft">
            <CalendarClock aria-hidden className="h-4 w-4 text-ink-muted" />
            <span>Check automatically</span>
            <select
              aria-label="How often"
              className={select}
              value={schedule.frequency}
              onChange={(e) => update({ frequency: e.target.value as AeoSchedule['frequency'] })}
            >
              {FREQ.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            {(schedule.frequency === 'weekly' || schedule.frequency === 'biweekly') && (
              <>
                <span>on</span>
                <select
                  aria-label="Day"
                  className={select}
                  value={schedule.day}
                  onChange={(e) => update({ day: Number(e.target.value) })}
                >
                  {DAYS.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </>
            )}
            {schedule.frequency !== 'off' && (
              <>
                <span>at</span>
                <select
                  aria-label="Time"
                  className={select}
                  value={schedule.hour}
                  onChange={(e) => update({ hour: Number(e.target.value) })}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
          <p className="text-[12px] text-ink-muted tabular-nums">
            {next ? `Next check: ${whenLabel(next)}` : 'Automatic checks are off'}
          </p>
        </div>
      </div>
    </Tile>
  )
}
