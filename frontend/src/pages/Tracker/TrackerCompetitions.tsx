import { useState, useMemo, useEffect } from 'react';
import { ExternalLink } from 'lucide-react';
import type { TrackerCompetition, DisciplineKey, CompetitionStatusFilter } from './trackerTypes';
import { TrackerCompetitionRow } from './TrackerCompetitionRow';
import { TrackerCompetitionsToolbar } from './TrackerCompetitionsToolbar';
import {
  parseDateScore,
  formatShortDate,
} from './trackerCompetitionUtils';

interface TrackerCompetitionsProps {
  competitions: TrackerCompetition[];
  subscribedSet: Set<string>;
  onToggleSubscribed: (id: string) => void;
  updatedAt?: string | null;
}

export function TrackerCompetitions({
  competitions,
  subscribedSet,
  onToggleSubscribed,
  updatedAt,
}: TrackerCompetitionsProps) {
  const [season, setSeason] = useState<'2026' | '2027'>('2026');
  const [events2027, setEvents2027] = useState<TrackerCompetition[] | null>(null);
  const [discipline, setDiscipline] = useState<DisciplineKey>('Курсинг борзых');
  const [statusFilter, setStatusFilter] = useState<CompetitionStatusFilter>('all');
  const [onlySubscribed, setOnlySubscribed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (season !== '2027' || events2027 !== null) return;
    let cancelled = false;
    fetch('/data/v1/calendar/2027.json')
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data?.events) ? data.events : [];
        const mapped: TrackerCompetition[] = list.map((ev: any) => {
          const dStart = String(ev.date_start || '');
          const dEnd = String(ev.date_end || dStart);
          const s = dStart.split('-');
          const e = dEnd.split('-');
          const dateRaw =
            s.length === 3
              ? e.length === 3 && dEnd !== dStart && s[1] === e[1]
                ? `${s[2]}-${e[2]}.${s[1]}.${s[0]}`
                : `${s[2]}.${s[1]}.${s[0]}`
              : '';
          const notesStr = String(ev.notes || '').toLowerCase();
          const status: TrackerCompetition['status'] = notesStr.includes('задержан')
            ? 'DELAYED'
            : ev.confirmed === 1
            ? 'APPROVED'
            : 'PENDING';
          return {
            id: String(ev.id),
            sheetName: ev.competition_type || '',
            dateRaw,
            discipline: ev.competition_type || (ev.event_type === 'coursing' ? 'Курсинг борзых' : 'Бега борзых'),
            rank: ev.competition_kind || '',
            location: ev.location || ev.region || '',
            club: ev.host_club || ev.title || '',
            status,
            reglament: ev.rules_file || '',
            summary: '',
            judges: ev.judges || '',
            notes: ev.notes || '',
            eventId: typeof ev.id === 'number' ? ev.id : undefined,
          };
        });
        setEvents2027(mapped);
      })
      .catch(() => {
        if (!cancelled) setEvents2027([]);
      });
    return () => {
      cancelled = true;
    };
  }, [season, events2027]);

  const activeList = season === '2027' ? (events2027 || []) : competitions;

  const coursingCount = useMemo(
    () => activeList.filter((c) => c.discipline === 'Курсинг борзых').length,
    [activeList]
  );
  const racingCount = useMemo(
    () => activeList.filter((c) => c.discipline === 'Бега борзых').length,
    [activeList]
  );
  const bzmpCount = useMemo(
    () => activeList.filter((c) => c.discipline.includes('механической')).length,
    [activeList]
  );

  const disciplineItems: { key: DisciplineKey; label: string }[] = [
    { key: 'Курсинг борзых', label: `Курсинг (${coursingCount})` },
    { key: 'Бега борзых', label: `Бега борзых (${racingCount})` },
    { key: 'БЗМП', label: `БЗМП (${bzmpCount})` },
  ];

  const statusItems: { key: CompetitionStatusFilter; label: string; color: string }[] = [
    { key: 'all', label: 'Все статусы', color: 'bg-charcoal-400' },
    { key: 'APPROVED', label: 'Утверждено', color: 'bg-emerald-500' },
    { key: 'DELAYED', label: 'Задержано', color: 'bg-rose-500' },
    { key: 'PENDING', label: 'На согласовании', color: 'bg-amber-500' },
  ];

  const filteredCompetitions = useMemo(() => {
    const q = query.toLowerCase().trim();
    const result = activeList.filter((comp) => {
      // 1. Single Discipline match (strictly matches one selected discipline)
      if (discipline === 'БЗМП') {
        if (!comp.discipline.includes('механической') && !comp.discipline.includes('БЗМП')) {
          return false;
        }
      } else if (comp.discipline !== discipline) {
        return false;
      }

      // 2. Status match
      if (statusFilter !== 'all' && comp.status !== statusFilter) return false;

      // 3. Subscribed match
      if (onlySubscribed && !subscribedSet.has(comp.id)) return false;

      // 4. Search query match
      if (!q) return true;
      return (
        comp.club.toLowerCase().includes(q) ||
        comp.location.toLowerCase().includes(q) ||
        comp.rank.toLowerCase().includes(q) ||
        (comp.judges && comp.judges.toLowerCase().includes(q))
      );
    });

    // 5. Fixed sorting: from latest dates at top to earliest below
    result.sort((a, b) => parseDateScore(b.dateRaw) - parseDateScore(a.dateRaw));

    return result;
  }, [activeList, discipline, statusFilter, onlySubscribed, query, subscribedSet]);

  return (
    <div className="space-y-3">
      <TrackerCompetitionsToolbar
        season={season}
        onSeasonChange={setSeason}
        query={query}
        onQueryChange={setQuery}
        discipline={discipline}
        onDisciplineChange={setDiscipline}
        disciplineItems={disciplineItems}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        statusItems={statusItems}
        onlySubscribed={onlySubscribed}
        onToggleOnlySubscribed={() => setOnlySubscribed((prev) => !prev)}
        subscribedCount={subscribedSet.size}
      />

      {/* Monolithic Glass Table */}
      <div className="cs-glass-card bg-white rounded-2xl overflow-hidden shadow-2xs">
        <div className="relative flex min-h-9 items-center justify-between gap-2 border-b border-[rgba(195,168,128,0.55)] bg-cream-100/90 px-3 sm:px-4 py-1.5">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-charcoal-700">
            График согласования РКФ {season}
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="https://info.rkf.online/article/fb2b53ca-bdf2-5e35-bea2-2e973592e2d7"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-camel-800 hover:text-camel-950 transition-colors"
              title="Открыть официальный график и файл состязаний на info.rkf.online"
            >
              <span>Оригинал РКФ</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            {season === '2026' && updatedAt && (
              <span className="text-[11px] font-mono text-charcoal-500 shrink-0">
                {new Date(updatedAt).toLocaleTimeString('ru-RU', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
        </div>

        {filteredCompetitions.length === 0 ? (
          <div className="p-8 text-center text-xs text-charcoal-500">
            Соревнований по выбранным параметрам не найдено
          </div>
        ) : (
          <div className="divide-y divide-sand-200/60">
            {filteredCompetitions.map((comp, idx) => (
              <TrackerCompetitionRow
                key={`${comp.id}__${idx}`}
                comp={comp}
                isSubscribed={subscribedSet.has(comp.id)}
                onToggleSubscribed={onToggleSubscribed}
                formatShortDate={formatShortDate}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
