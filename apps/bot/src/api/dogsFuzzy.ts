import type { Dog } from '../types';

export function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length;
  const n = str2.length;

  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 3) return Math.max(m, n);

  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }

  return dp[m][n];
}

export function fuzzyMatchDogs(dogsIndex: Dog[], dogName: string, maxDistance: number = 2): Dog[] {
  const dogNameLower = dogName.toLowerCase();
  const results: { dog: Dog; distance: number }[] = [];

  for (const dog of dogsIndex) {
    const nameLat = (dog.name_lat || '').toLowerCase();
    const nameRu = (dog.name_ru || '').toLowerCase();
    const minDistance = Math.min(
      levenshteinDistance(dogNameLower, nameLat),
      levenshteinDistance(dogNameLower, nameRu),
    );

    if (minDistance <= maxDistance) {
      results.push({
        dog: {
          id: dog.id,
          name_lat: dog.name_lat || '',
          name_ru: dog.name_ru || '',
          breed: dog.breed || '',
          competition_count: dog.competition_count || 0,
        },
        distance: minDistance,
      });
    }
  }

  results.sort((a, b) => a.distance - b.distance);
  return results.map((r) => r.dog);
}
