import { describe, expect, it } from 'vitest'
import {
  buildDogCoursingCriteriaMap,
  extractHeatCriteriaTuples,
} from '../lib/coursing-criteria'

describe('coursing-criteria aggregator', () => {
  it('averages multiple judges per heat and skips disqualified heats', () => {
    const raw = JSON.stringify({
      heats: [
        {
          heat_number: 1,
          judges: [
            { scores: [18, 19, 17, 18, 19] },
            { scores: [16, 17, 17, 18, 17] },
          ],
          disqualified: false,
        },
        {
          heat_number: 2,
          judges: [{ scores: [10, 10, 10, 10, 10] }],
          disqualified: true,
        },
      ],
    })

    const tuples = extractHeatCriteriaTuples(raw)
    expect(tuples).toHaveLength(1)
    expect(tuples[0].roundNumber).toBe(1)
    expect(tuples[0].scores).toEqual([17, 18, 17, 18, 18])
  })

  it('ignores all-zero placeholder arrays and invalid lengths', () => {
    const raw = JSON.stringify({
      heats: [
        { heat_number: 1, judges: [{ scores: [0, 0, 0, 0, 0] }, { scores: [18, 17] }] },
      ],
    })
    expect(extractHeatCriteriaTuples(raw)).toEqual([])
  })

  it('computes peer breed baseline (excluding lone dog) and run1 vs run2 averages', () => {
    const rows = [
      {
        dog_id: 1,
        event_id: 100,
        raw_scores_json: JSON.stringify({
          heats: [
            { heat_number: 1, judges: [{ scores: [18, 19, 18, 17, 19] }] },
            { heat_number: 2, judges: [{ scores: [18, 18, 16, 17, 18] }] },
          ],
        }),
      },
      // Peer whippet runs (>= 5 total peer heats, >= 3 last-round peer heats)
      ...[2, 3, 4].map((dogId) => ({
        dog_id: dogId,
        event_id: 100,
        raw_scores_json: JSON.stringify({
          heats: [
            { heat_number: 1, judges: [{ scores: [16, 17, 17, 16, 17] }] },
            { heat_number: 2, judges: [{ scores: [15, 16, 16, 15, 16] }] },
          ],
        }),
      })),
      // Rare breed with only 1 dog -> solo mode (no breed baseline)
      {
        dog_id: 99,
        event_id: 100,
        raw_scores_json: JSON.stringify({
          heats: [{ heat_number: 1, judges: [{ scores: [15, 16, 15, 15, 16] }] }],
        }),
      },
    ]

    const breeds: Record<number, string> = {
      1: 'УИППЕТ',
      2: 'УИППЕТ',
      3: 'УИППЕТ',
      4: 'УИППЕТ',
      99: 'АЗАВАК',
    }

    const result = buildDogCoursingCriteriaMap(rows, (id) => breeds[id] || '')
    const whippet1 = result.get(1)!
    expect(whippet1.events_count).toBe(1)
    expect(whippet1.heats_count).toBe(2)
    expect(whippet1.dog_avg).toEqual([18, 18.5, 17, 17, 18.5])
    expect(whippet1.run1_avg).toEqual([18, 19, 18, 17, 19])
    expect(whippet1.run2_avg).toEqual([18, 18, 16, 17, 18])
    expect(whippet1.breed_avg).toEqual([15.5, 16.5, 16.5, 15.5, 16.5])
    expect(whippet1.breed_heats_count).toBe(6)
    expect('is_global_baseline' in whippet1).toBe(false)
    expect(whippet1.breed_last_avg).toEqual([15, 16, 16, 15, 16])
    expect(whippet1.breed_last_heats_count).toBe(3)
    expect('is_last_global_baseline' in whippet1).toBe(false)

    const azavak = result.get(99)!
    expect(azavak.breed_avg).toBeNull()
    expect(azavak.breed_heats_count).toBe(0)
    expect('is_global_baseline' in azavak).toBe(false)
    expect(azavak.run2_avg).toBeNull()
    expect(azavak.breed_last_avg).toBeNull()
  })

  it('compares a small breed with 2 dogs against the peer dog without global fallback', () => {
    const rows = [
      {
        dog_id: 10,
        event_id: 201,
        raw_scores_json: JSON.stringify({
          heats: [
            { heat_number: 1, judges: [{ scores: [16, 16, 16, 16, 16] }] },
            { heat_number: 2, judges: [{ scores: [14, 14, 14, 14, 14] }] },
          ],
        }),
      },
      {
        dog_id: 11,
        event_id: 201,
        raw_scores_json: JSON.stringify({
          heats: [
            { heat_number: 1, judges: [{ scores: [18, 18, 18, 18, 18] }] },
            { heat_number: 2, judges: [{ scores: [16, 16, 16, 16, 16] }] },
          ],
        }),
      },
    ]

    const result = buildDogCoursingCriteriaMap(rows, () => 'ГОЛЛАНДСКАЯ ОВЧАРКА')
    const dogA = result.get(10)!
    expect(dogA.dog_avg).toEqual([15, 15, 15, 15, 15])
    expect(dogA.breed_avg).toEqual([17, 17, 17, 17, 17])
    expect(dogA.breed_heats_count).toBe(2)
    expect(dogA.breed_last_avg).toEqual([16, 16, 16, 16, 16])
    expect(dogA.breed_last_heats_count).toBe(1)
  })

  it('keeps run1/run2 averages for a lone breed representative while leaving breed baselines null', () => {
    const rows = [
      {
        dog_id: 774,
        event_id: 301,
        raw_scores_json: JSON.stringify({
          heats: [
            { heat_number: 1, judges: [{ scores: [15, 16, 15, 15, 15] }] },
            { heat_number: 2, judges: [{ scores: [14, 15, 14, 14, 14] }] },
          ],
        }),
      },
    ]

    const result = buildDogCoursingCriteriaMap(rows, () => 'ВЕЙМАРАНЕР К-Ш')
    const solo = result.get(774)!
    expect(solo.dog_avg).toEqual([14.5, 15.5, 14.5, 14.5, 14.5])
    expect(solo.run1_avg).toEqual([15, 16, 15, 15, 15])
    expect(solo.run2_avg).toEqual([14, 15, 14, 14, 14])
    expect(solo.breed_avg).toBeNull()
    expect(solo.breed_heats_count).toBe(0)
    expect(solo.breed_last_avg).toBeNull()
    expect(solo.breed_last_heats_count).toBeUndefined()
  })
})
