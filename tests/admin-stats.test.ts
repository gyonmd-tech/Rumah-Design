import { describe, expect, it } from 'vitest'
import { areaPath, donutArcs, gradeTone, groupTop, linePath, percentChange, scalePoints, splitPeriods } from '~/utils/admin-stats'

describe('gradeTone', () => {
  it('maps grades to badge tones', () => {
    expect(['A', 'B', 'C', 'D'].map(g => gradeTone(g as 'A'))).toEqual(['success', 'accent', 'warning', 'danger'])
  })
})

describe('scalePoints / paths', () => {
  it('spreads values across the width and scales to the max', () => {
    const points = scalePoints([0, 5, 10], 100, 20, 0)
    expect(points).toEqual([{ x: 0, y: 20 }, { x: 50, y: 10 }, { x: 100, y: 0 }])
    expect(linePath(points)).toBe('M0 20 L50 10 L100 0')
    expect(areaPath(points, 20)).toBe('M0 20 L50 10 L100 0 L100 20 L0 20 Z')
  })

  it('can share a scale between series', () => {
    expect(scalePoints([5], 100, 20, 0, 10)).toEqual([{ x: 50, y: 10 }])
  })

  it('handles empty, single and all-zero series without NaN', () => {
    expect(scalePoints([], 100, 20)).toEqual([])
    expect(areaPath([], 20)).toBe('')
    expect(scalePoints([3], 100, 20, 0)).toEqual([{ x: 50, y: 0 }])
    expect(linePath(scalePoints([0, 0, 0], 100, 20))).not.toMatch(/NaN|Infinity/)
  })
})

describe('groupTop', () => {
  it('keeps the largest groups and folds the rest', () => {
    const groups = groupTop([
      { key: 'a', label: 'A', value: 1 },
      { key: 'b', label: 'B', value: 5 },
      { key: 'c', label: 'C', value: 3 },
      { key: 'd', label: 'D', value: 2 },
      { key: 'e', label: 'E', value: 0 },
    ], 3)
    expect(groups).toEqual([
      { key: 'b', label: 'B', value: 5 },
      { key: 'c', label: 'C', value: 3 },
      { key: 'other', label: 'Lainnya', value: 3 },
    ])
  })
})

describe('donutArcs', () => {
  it('splits the circumference proportionally with cumulative offsets', () => {
    expect(donutArcs([1, 1, 2], 100)).toEqual([
      { dash: '25 100', offset: -0 },
      { dash: '25 100', offset: -25 },
      { dash: '50 100', offset: -50 },
    ])
    expect(donutArcs([0, 0], 100)).toEqual([])
  })
})

describe('trend deltas', () => {
  it('compares the last period with the one before', () => {
    const series = [1, 1, 2, 2, 3, 5].map((n, i) => ({ day: `d${i}`, demo: n, repo: 0 }))
    expect(splitPeriods(series, 'demo', 3)).toEqual({ current: 10, previous: 4 })
    expect(percentChange(10, 4)).toBe(150)
    expect(percentChange(10, 0)).toBeNull()
  })
})
