import type { FciGroupRow } from './aggregates'
import { formatSpeedText } from '../../../components/BreedCard/types'

export interface FciGroupsTableProps {
  rows: FciGroupRow[]
}

const pluralBreeds = (n: number): string => {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 14) return 'пород'
  if (mod10 === 1) return 'порода'
  if (mod10 >= 2 && mod10 <= 4) return 'породы'
  return 'пород'
}

export default function FciGroupsTable({ rows }: FciGroupsTableProps) {
  return (
    <section
      aria-labelledby="fci-groups-heading"
      className="bg-white rounded-xl border border-cream-300 p-4 sm:p-5"
    >
      <h2 id="fci-groups-heading" className="font-bold text-charcoal-900 mb-3 text-base sm:text-lg">
        Распределение по группам FCI
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-charcoal-500">
          Недостаточно данных для построения распределения по группам
        </p>
      ) : (
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="text-left text-charcoal-500 border-b border-old-money-100">
              <th scope="col" className="px-2.5 sm:px-4 py-2.5 font-semibold">Группа</th>
              <th scope="col" className="hidden sm:table-cell px-2 sm:px-3 py-2.5 font-semibold text-right">Породы</th>
              <th scope="col" className="px-2 sm:px-3 py-2.5 font-semibold text-right">Собаки</th>
              <th scope="col" className="hidden sm:table-cell px-2 sm:px-3 py-2.5 font-semibold text-right">Забеги</th>
              <th scope="col" className="hidden sm:table-cell px-2.5 sm:px-4 py-2.5 font-semibold text-right">Рекорд</th>
            </tr>
          </thead>
            <tbody className="divide-y divide-old-money-100">
              {rows.map((row) => (
                <tr key={row.group} className="hover:bg-cream-50/60 transition-colors">
                  <td className="px-2.5 sm:px-4 py-2.5 font-semibold text-charcoal-800">
                    {row.shortName}
                    <span className="sm:hidden text-charcoal-500 font-normal tabular-nums">
                      {' '}· {row.breedsCount}
                    </span>
                  </td>
                  <td className="hidden sm:table-cell px-2 sm:px-3 py-2.5 text-right text-charcoal-700 tabular-nums whitespace-nowrap">
                    {row.breedsCount}{' '}
                    <span className="text-charcoal-500">{pluralBreeds(row.breedsCount)}</span>
                  </td>
                  <td className="px-2 sm:px-3 py-2.5 text-right text-charcoal-700 tabular-nums">
                    {row.dogs.toLocaleString('ru-RU')}
                  </td>
                  <td className="hidden sm:table-cell px-2 sm:px-3 py-2.5 text-right text-charcoal-700 tabular-nums">
                    {row.starts.toLocaleString('ru-RU')}
                  </td>
                  <td className="hidden sm:table-cell px-2.5 sm:px-4 py-2.5 text-right font-semibold text-charcoal-800 tabular-nums whitespace-nowrap">
                    {formatSpeedText(row.bestSpeed || undefined)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
      )}
    </section>
  )
}