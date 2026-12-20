import { Link } from 'react-router-dom'
import { championsByBreed, type StatsMap } from './aggregates'
import type { BreedHubDefinition } from '../../../lib/breed-hubs-data'

export interface ChampionsTableProps {
  breeds: BreedHubDefinition[]
  statsMap: StatsMap
}

export default function ChampionsTable({ breeds, statsMap }: ChampionsTableProps) {
  const rows = championsByBreed(breeds, statsMap, 8)

  if (rows.length === 0) return null

  return (
    <section
      aria-labelledby="champions-heading"
      className="bg-white rounded-xl border border-cream-300 p-4 sm:p-5"
    >
      <h2 id="champions-heading" className="font-bold text-charcoal-900 mb-3 text-base sm:text-lg">
        Чемпионы последних сезонов
      </h2>
      <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="text-left text-charcoal-500 border-b border-old-money-100">
              <th scope="col" className="px-2.5 sm:px-4 py-2.5 font-semibold">Порода</th>
              <th scope="col" className="px-2.5 sm:px-4 py-2.5 font-semibold text-right">Сезон</th>
              <th scope="col" className="hidden sm:table-cell px-2.5 sm:px-4 py-2.5 font-semibold">Leading dog</th>
              <th scope="col" className="hidden sm:table-cell px-2.5 sm:px-4 py-2.5 font-semibold text-right">Забеги</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-old-money-100">
            {rows.map((row) => (
              <tr key={row.slug} className="hover:bg-cream-50/60 transition-colors">
                <td className="px-2.5 sm:px-4 py-2.5 font-semibold">
                  <Link
                    to={`/breeds/${row.slug}`}
                    className="inline-flex items-center min-h-[44px] text-charcoal-800 hover:text-camel-800 hover:underline underline-offset-2"
                  >
                    {row.nameRu}
                  </Link>
                </td>
                <td className="px-2.5 sm:px-4 py-2.5 text-right text-charcoal-700 tabular-nums">
                  {row.year}
                </td>
                <td className="hidden sm:table-cell px-2.5 sm:px-4 py-2.5 text-charcoal-700 font-mono text-[11px] sm:text-xs">
                  {row.dogName}
                </td>
                <td className="hidden sm:table-cell px-2.5 sm:px-4 py-2.5 text-right text-charcoal-700 tabular-nums">
                  {row.starts.toLocaleString('ru-RU')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
    </section>
  )
}