import { useMemo, useState } from 'react'
import { TrendingUp } from 'lucide-react'
import { StatCard, DistributionChart } from '../../SpeedRecords/stats/statsUi'
import type { BreedHubDefinition } from '../../../lib/breed-hubs-data'
import { formatSpeedText } from '../../../components/BreedCard/types'
import {
  summarizeBreeds,
  topBreedsBy,
  fciGroupBreakdown,
  speedHistogramValues,
  SPEED_BINS,
  type BreedMetric,
  type StatsMap,
} from './aggregates'
import RankedBreedsChart from './RankedBreedsChart'
import FciGroupsTable from './FciGroupsTable'
import ChampionsTable from './ChampionsTable'
import BreedPickerCompare from './BreedPickerCompare'

export interface BreedsAnalyticsProps {
  breeds: BreedHubDefinition[]
  statsMap: StatsMap
}

const METRIC_TABS: readonly { id: BreedMetric; label: string }[] = [
  { id: 'maxSpeed', label: 'Рекорд скорости' },
  { id: 'starts', label: 'Число забегов' },
  { id: 'gold', label: 'Золотые медали' },
]

export default function BreedsAnalytics({ breeds, statsMap }: BreedsAnalyticsProps) {
  const [metric, setMetric] = useState<BreedMetric>('maxSpeed')

  const summary = useMemo(() => summarizeBreeds(breeds, statsMap), [breeds, statsMap])
  const topRows = useMemo(() => topBreedsBy(breeds, statsMap, metric, 10), [breeds, statsMap, metric])
  const groupRows = useMemo(() => fciGroupBreakdown(breeds, statsMap), [breeds, statsMap])
  const histogramValues = useMemo(
    () => speedHistogramValues(breeds, statsMap),
    [breeds, statsMap]
  )

  const bestSpeedBreed = breeds.find((b) => b.slug === summary.bestSpeedBreedSlug)

  return (
    <div className="space-y-2.5 sm:space-y-4">
      <section className="rounded-2xl border border-old-money-200 bg-white/95 p-3.5 sm:p-4 shadow-2xs">
        <div className="flex items-center gap-2 border-b border-cream-200/80 pb-2 mb-3">
          <TrendingUp className="w-4 h-4 text-camel-700" />
          <h2 className="text-sm sm:text-base font-serif font-bold text-charcoal-900 tracking-tight">
            Аналитика по породам
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard label="Пород в каталоге" value={String(summary.breedsCount)} />
          <StatCard
            label="Собак в статистике"
            value={summary.dogsTotal.toLocaleString('ru-RU')}
            sub="хотя бы раз бегали"
          />
          <StatCard
            label="Всего забегов"
            value={summary.startsTotal.toLocaleString('ru-RU')}
            sub={`${summary.goldTotal.toLocaleString('ru-RU')} золотых медалей`}
          />
          <StatCard
            label="Рекорд скорости"
            value={formatSpeedText(summary.bestSpeed || undefined)}
            sub={bestSpeedBreed ? bestSpeedBreed.nameRu : undefined}
            highlight
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-4 items-start">
        <section
          aria-labelledby="chart-top10"
          className="bg-white rounded-xl border border-cream-300 p-4 sm:p-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
            <h2 id="chart-top10" className="font-bold text-charcoal-900 text-base sm:text-lg">
              Топ-10 пород
            </h2>
            <div role="group" aria-label="Метрика рейтинга" className="flex gap-1.5">
              {METRIC_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMetric(tab.id)}
                  aria-pressed={metric === tab.id}
                  className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    metric === tab.id
                      ? 'bg-camel-700 text-cream-50'
                      : 'text-charcoal-600 hover:text-camel-800 hover:bg-cream-100/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <RankedBreedsChart
            bare
            rows={topRows}
            formatValue={(v) => formatMetricValue(metric, v)}
            emptyText="Недостаточно данных для построения рейтинга"
          />
        </section>

        <div className="space-y-2.5 sm:space-y-4">
          <DistributionChart
            compact
            title="Распределение рекордов скорости"
            ranges={SPEED_BINS.map((bin) => ({ min: bin.min, max: bin.max, label: bin.label }))}
            values={histogramValues}
          />
          <ChampionsTable breeds={breeds} statsMap={statsMap} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-4 items-start">
        <BreedPickerCompare breeds={breeds} statsMap={statsMap} />
        <FciGroupsTable rows={groupRows} />
      </div>
    </div>
  )
}

function formatMetricValue(metric: BreedMetric, value: number): string {
  if (metric === 'maxSpeed') return formatSpeedText(value)
  return value.toLocaleString('ru-RU')
}
