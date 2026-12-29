import { Rating } from '../../types';

export { formatDogCard } from './dogCard';

export function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Русское склонение числительных: plural(5, 'забег', 'забега', 'забегов') -> 'забегов'
 */
export function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.floor(Number(n) || 0));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 19) return many;
  const mod10 = abs % 10;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

/**
 * Возвращает отображаемое имя из рейтинга
 * Предпочитает русское имя, затем латинское, затем общее имя
 * @param rating - объект рейтинга с полями name_ru, name_lat, name
 * @returns отображаемое имя для пользователя
 */
export function getDisplayName(rating: Rating): string {
  // Prefer Russian name, fallback to Latin, then generic name
  if (rating.name_ru && !rating.name_ru.includes('/')) {
    return rating.name_ru;
  }
  if (rating.name_lat && !rating.name_lat.includes('/')) {
    return rating.name_lat;
  }
  // If both have slash, take the Russian part
  if (rating.name_ru && rating.name_ru.includes('/')) {
    return rating.name_ru.split('/')[0].trim();
  }
  if (rating.name_lat && rating.name_lat.includes('/')) {
    return rating.name_lat.split('/')[0].trim();
  }
  return rating.name || 'Без клички';
}
