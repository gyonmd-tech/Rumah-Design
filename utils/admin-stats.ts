// Pure helpers behind the studio charts (ADR-010). No DOM, so they are unit-tested.

export type SeoGrade = 'A' | 'B' | 'C' | 'D'
export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'

/** Badge tone for an SEO grade from analyzeSeoQuality(). */
export function gradeTone(grade: SeoGrade): Tone {
  return grade === 'A' ? 'success' : grade === 'B' ? 'accent' : grade === 'C' ? 'warning' : 'danger'
}

export interface Point { x: number, y: number }

/**
 * Maps values onto a width × height box (y grows downwards), padded vertically.
 * Pass `max` to share one scale between several series.
 */
export function scalePoints(values: number[], width: number, height: number, pad = 2, max = Math.max(...values, 1)): Point[] {
  if (!values.length) return []
  const step = values.length > 1 ? width / (values.length - 1) : 0
  return values.map((value, index) => ({
    x: values.length > 1 ? index * step : width / 2,
    y: pad + (height - pad * 2) * (1 - value / max),
  }))
}

const round = (n: number) => Math.round(n * 100) / 100

/** SVG path through the points (straight segments keep small series honest). */
export function linePath(points: Point[]) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${round(p.x)} ${round(p.y)}`).join(' ')
}

/** Closed area under the line, down to the bottom edge. */
export function areaPath(points: Point[], height: number) {
  if (!points.length) return ''
  const first = points[0]
  const last = points[points.length - 1]
  return `${linePath(points)} L${round(last.x)} ${height} L${round(first.x)} ${height} Z`
}

export interface Segment { key: string, label: string, value: number }

/** Largest groups first; anything past `limit` is folded into one "Lainnya" group. */
export function groupTop(segments: Segment[], limit = 4, otherLabel = 'Lainnya'): Segment[] {
  const sorted = segments.filter(s => s.value > 0).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
  if (sorted.length <= limit) return sorted
  const head = sorted.slice(0, limit - 1)
  const rest = sorted.slice(limit - 1).reduce((sum, s) => sum + s.value, 0)
  return [...head, { key: 'other', label: otherLabel, value: rest }]
}

/** Stroke-dash segments for a donut whose circumference is `circumference`. */
export function donutArcs(values: number[], circumference: number, gap = 0) {
  const total = values.reduce((sum, v) => sum + v, 0)
  if (!total) return []
  let offset = 0
  return values.map((value) => {
    const length = Math.max(0, (value / total) * circumference - (value ? gap : 0))
    const arc = { dash: `${round(length)} ${round(circumference)}`, offset: round(-offset) }
    offset += (value / total) * circumference
    return arc
  })
}

/** Percentage change, or null when there is no previous value to compare. */
export function percentChange(current: number, previous: number) {
  if (!previous) return null
  return Math.round(((current - previous) / previous) * 100)
}

export interface DailyClicks { day: string, demo: number, repo: number }

/** Sums the last `days` entries and the `days` before them, for a trend delta. */
export function splitPeriods(series: DailyClicks[], key: 'demo' | 'repo', days: number) {
  const values = series.map(d => Number(d[key]) || 0)
  const current = values.slice(-days).reduce((a, b) => a + b, 0)
  const previous = values.slice(-days * 2, -days).reduce((a, b) => a + b, 0)
  return { current, previous }
}
