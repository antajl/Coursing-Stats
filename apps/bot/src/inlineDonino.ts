import { InlineKeyboard } from 'grammy';
import { botStartLink } from './constants';
import { escapeHtml } from './handlers/utils/helpers';
import type { CoursingRecord, SpeedRecord } from './types';
import {
  bestDoninoCoursingRecords,
  bestDoninoSpeedRecords,
  formatDoninoDate,
  formatDoninoSex,
  getSpeedKmh,
  type DoninoDiscipline,
  type DoninoDogHit,
} from './inlineDoninoData';

export * from './inlineDoninoData';

const SITE_URL = 'https://coursing-stats.ru';
const DONINO_SITE = `${SITE_URL}/speed-records/`;
const RUNNINGDOG_URL = 'https://runningdog.ru/';

function doninoDogSiteUrl(name: string, breed: string) {
  return `${SITE_URL}/donino-dog/${encodeURIComponent(name)}/${encodeURIComponent(breed)}`;
}

function doninoSiteUrl(breeds?: string[]) {
  if (!breeds?.length) return DONINO_SITE;
  return `${DONINO_SITE}?breeds=${encodeURIComponent(breeds.join(','))}`;
}

export function doninoMarkup(breeds?: string[]) {
  return new InlineKeyboard()
    .url('Открыть Курсинг Донино', RUNNINGDOG_URL)
    .row()
    .url('Открыть в боте', botStartLink('donino'))
    .url('Открыть на сайте', doninoSiteUrl(breeds));
}

export function doninoDogMarkup(name: string, breed: string, screenshotUrl?: string) {
  const keyboard = new InlineKeyboard()
    .url('Открыть Курсинг Донино', RUNNINGDOG_URL)
    .row()
    .url('Открыть в боте', botStartLink('donino'))
    .url('Открыть на сайте', doninoDogSiteUrl(name, breed));

  if (screenshotUrl) {
    keyboard.row().url('Открыть скриншот', screenshotUrl);
  }

  return keyboard;
}

export function buildDoninoNotFoundResult(term: string) {
  const safeTerm = escapeHtml(term);
  return [{
    type: 'article' as const,
    id: 'donino_not_found',
    title: 'Ничего не найдено',
    description: `«${term}» — нет в рекордах Донино`,
    input_message_content: {
      message_text:
        `<b>Ничего не найдено</b>\n\n` +
        `По запросу «${safeTerm}» нет рекордов Донино.\n\n` +
        `<i>Примеры:\n` +
        `донино &lt;порода&gt; — донино салюки\n` +
        `донино &lt;кличка&gt; — донино тайга</i>`,
      parse_mode: 'HTML' as const,
    },
    reply_markup: doninoMarkup(),
  }];
}

/** @deprecated use buildDoninoNotFoundResult */
export function buildDoninoBreedNotFoundResult(breedQuery: string) {
  return buildDoninoNotFoundResult(breedQuery);
}

export function buildInlineDoninoDogResults(dogs: DoninoDogHit[]) {
  return dogs.map((dog, index) => {
    const parts: string[] = [];
    if (dog.speed) parts.push(`${getSpeedKmh(dog.speed)} км/ч`);
    if (dog.coursing) parts.push(`${dog.coursing.time_seconds} сек`);
    const stats = parts.join(' · ') || 'нет данных';

    const sexLabel = formatDoninoSex(dog.sex || dog.speed?.sex);
    const headerBits = [escapeHtml(dog.breed), escapeHtml(sexLabel)].filter(Boolean).join(' · ');

    const blocks: string[] = [];
    if (dog.speed) {
      const meta = [
        formatDoninoDate(dog.speed.date),
        dog.speed.track_type ? escapeHtml(dog.speed.track_type) : '',
        dog.speed.status === 'improved' ? 'обновлён' : '',
      ].filter(Boolean).join(' · ');
      const timeline = dog.speedTimeline ?? [];
      const historyLines =
        timeline.length > 1
          ? timeline.map((r) => `${formatDoninoDate(r.date)} — ${getSpeedKmh(r)} км/ч`).join('\n')
          : '';
      blocks.push(
        `⏱ Скорость: <b>${getSpeedKmh(dog.speed)} км/ч</b>` +
        (meta ? `\n${meta}` : '') +
        (historyLines ? `\n${historyLines}` : ''),
      );
    }
    if (dog.coursing) {
      const meta = [
        formatDoninoDate(dog.coursing.date),
        dog.coursing.status === 'improved' ? 'обновлён' : '',
      ].filter(Boolean).join(' · ');
      const timeline = dog.coursingTimeline ?? [];
      const historyLines =
        timeline.length > 1
          ? timeline.map((r) => `${formatDoninoDate(r.date)} — ${r.time_seconds} сек`).join('\n')
          : '';
      blocks.push(
        `🐕 Рейсинг 350м: <b>${dog.coursing.time_seconds} сек</b>` +
        (meta ? `\n${meta}` : '') +
        (historyLines ? `\n${historyLines}` : ''),
      );
    }

    return {
      type: 'article' as const,
      id: `donino_dog_v5:${dog.name}:${dog.breed}:${index}`,
      title: `${dog.name} (${dog.breed})`,
      description: stats,
      input_message_content: {
        message_text:
          `<b>${escapeHtml(dog.name)}</b>${headerBits ? ` (${headerBits})` : ''}\n\n` +
          `${blocks.join('\n\n')}`,
        parse_mode: 'HTML' as const,
      },
      reply_markup: doninoDogMarkup(dog.name, dog.breed, dog.speed?.screenshot_url),
    };
  });
}

export function buildInlineDoninoResults(
  speed: SpeedRecord[],
  coursing: CoursingRecord[],
  options?: {
    limit?: number;
    breedLabel?: string;
    siteBreeds?: string[];
    only?: DoninoDiscipline;
  },
) {
  const limit = options?.limit ?? 10;
  const siteBreeds = options?.siteBreeds;
  const idSuffix = options?.breedLabel ? `:${options.breedLabel}` : '';
  const only = options?.only;

  const topSpeed = only === 'racing' ? [] : bestDoninoSpeedRecords(speed, limit);
  const topCoursing = only === 'speed' ? [] : bestDoninoCoursingRecords(coursing, limit);

  const speedLines = topSpeed
    .map((r, i) => `${i + 1}. ${escapeHtml(r.name)} — ${getSpeedKmh(r)} км/ч (${escapeHtml(r.breed)})`)
    .join('\n');

  const coursingLines = topCoursing
    .map((r, i) => `${i + 1}. ${escapeHtml(r.name)} — ${r.time_seconds} сек (${escapeHtml(r.breed)})`)
    .join('\n');

  const results = [];

  if (topSpeed.length > 0) {
    const leader = topSpeed[0];
    const title = options?.breedLabel
      ? `Рекорд скорости | Курсинг · ${options.breedLabel}`
      : 'Рекорд скорости | Курсинг';
    results.push({
      type: 'article' as const,
      id: `donino_speed_v8${idSuffix}${only ? ':only' : ''}`,
      title,
      description: `${leader.name} — ${getSpeedKmh(leader)} км/ч (${leader.breed})`,
      input_message_content: {
        message_text: `<b>${escapeHtml(title)}</b>\n\n${speedLines}`,
        parse_mode: 'HTML' as const,
      },
      reply_markup: doninoMarkup(siteBreeds),
    });
  }

  if (topCoursing.length > 0) {
    const leader = topCoursing[0];
    const title = options?.breedLabel
      ? `Рекорд времени | Рейсинг 350м · ${options.breedLabel}`
      : 'Рекорд времени | Рейсинг 350м';
    results.push({
      type: 'article' as const,
      id: `donino_coursing_v8${idSuffix}${only ? ':only' : ''}`,
      title,
      description: `${leader.name} — ${leader.time_seconds} сек (${leader.breed})`,
      input_message_content: {
        message_text: `<b>${escapeHtml(title)}</b>\n\n${coursingLines}`,
        parse_mode: 'HTML' as const,
      },
      reply_markup: doninoMarkup(siteBreeds),
    });
  }

  return results;
}

/** Chat-mode text for a Donino top list (same body as inline). */
export function formatDoninoTopChatText(
  speed: SpeedRecord[],
  coursing: CoursingRecord[],
  options?: { limit?: number; breedLabel?: string; siteBreeds?: string[]; only?: DoninoDiscipline },
): string {
  const results = buildInlineDoninoResults(speed, coursing, { ...options, only: options?.only ?? 'speed' });
  return results[0]?.input_message_content.message_text ?? 'Нет данных по рекордам Донино';
}

/** Chat-mode text for one or more Donino dog cards (same body as inline). */
export function formatDoninoDogChatText(dogs: DoninoDogHit[]): string {
  const results = buildInlineDoninoDogResults(dogs);
  if (results.length === 0) return 'Нет данных по рекордам Донино';
  return results.map((r) => r.input_message_content.message_text).join('\n\n————\n\n');
}
