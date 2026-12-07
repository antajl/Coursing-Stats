export type CriteriaTuple = [number, number, number, number, number]

export interface DogCoursingCriteriaSummary {
  events_count: number
  heats_count: number
  dog_avg: CriteriaTuple
  breed_avg: CriteriaTuple | null
  breed_heats_count: number
  is_global_baseline?: boolean
  run1_avg: CriteriaTuple | null
  run2_avg: CriteriaTuple | null
  breed_last_avg?: CriteriaTuple | null
  breed_last_heats_count?: number
  is_last_global_baseline?: boolean
}

export type CriteriaCompareMode = 'breed' | 'rounds'

export interface CriterionMeta {
  key: 'М' | 'Р' | 'В' | 'П' | 'Э'
  label: string
  shortLabel: string
  summary: string
}

export const COURSING_CRITERIA_ITEMS: readonly CriterionMeta[] = [
  {
    key: 'М',
    label: 'Маневренность',
    shortLabel: 'Маневр.',
    summary: 'Способность быстро менять направление вслед за резкими виражами приманки без потери темпа.',
  },
  {
    key: 'Р',
    label: 'Резвость',
    shortLabel: 'Резвость',
    summary: 'Скорость движения на дистанции, ускорение при отрыве приманки и бросок на финише.',
  },
  {
    key: 'В',
    label: 'Выносливость',
    shortLabel: 'Выносл.',
    summary: 'Физическая стойкость и сохранение темпа на всей дистанции и во втором круге.',
  },
  {
    key: 'П',
    label: 'Преследование',
    shortLabel: 'Преслед.',
    summary: 'Концентрация на приманке и выбор точной траектории перехвата без срезания углов.',
  },
  {
    key: 'Э',
    label: 'Энтузиазм',
    shortLabel: 'Энтуз.',
    summary: 'Охотничий азарт, настойчивость при потере приманки из вида и активная атака на финише.',
  },
] as const

export interface CriteriaInsight {
  strongestLabel: string
  strongestScore: number
  strongestDelta: number | null
}

export function buildCriteriaInsights(
  criteria: DogCoursingCriteriaSummary,
  mode: CriteriaCompareMode = 'breed',
): CriteriaInsight {
  const isLastRound = mode === 'rounds' && Boolean(criteria.run2_avg)
  const values = isLastRound ? criteria.run2_avg! : criteria.dog_avg
  const isLegacyGlobal = isLastRound
    ? Boolean(criteria.is_last_global_baseline)
    : Boolean(criteria.is_global_baseline)
  const baseline = isLegacyGlobal
    ? null
    : isLastRound
      ? (criteria.breed_last_avg ?? null)
      : criteria.breed_avg
  let bestIdx = 0
  let bestScore = -1
  let bestDelta: number | null = null

  for (let i = 0; i < 5; i++) {
    const score = values[i]
    const delta = baseline ? score - baseline[i] : null
    if (
      score > bestScore ||
      (score === bestScore && delta !== null && (bestDelta === null || delta > bestDelta))
    ) {
      bestScore = score
      bestDelta = delta
      bestIdx = i
    }
  }

  return {
    strongestLabel: COURSING_CRITERIA_ITEMS[bestIdx].label,
    strongestScore: bestScore,
    strongestDelta: baseline && bestDelta !== null ? Math.round(bestDelta * 10) / 10 : null,
  }
}
