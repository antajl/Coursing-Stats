import type { ApplicationItem, StatusGroup } from './types';

function cleanToken(token: string): string {
  return String(token || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^Bearer\s+/i, '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
}

export function determineStatusGroup(status: string): StatusGroup {
  const s = (status || '').toLowerCase();
  if (
    s.includes('изготовлен') ||
    s.includes('выдан') ||
    s.includes('выдач') ||
    s.includes('выполнен') ||
    s.includes('готов')
  ) {
    return 'ready';
  }
  if (s.includes('отклон') || s.includes('отказ') || s.includes('аннулир')) {
    return 'rejected';
  }
  return 'active';
}

async function fetchFeed(filterType: number, headers: Record<string, string>): Promise<any[]> {
  const all: any[] = [];
  let page = 1;
  let iterations = 0;
  const MAX_ITERATIONS = 10;

  while (iterations < MAX_ITERATIONS) {
    iterations++;
    try {
      const url = `https://rkf.online/api/article/articles_feed?start_element=${page}&size=50&filter_type=${filterType}`;
      const res = await fetch(url, { headers });
      if (!res.ok) break;
      const data = (await res.json()) as { result?: { articles?: any[]; articles_count?: number } | any[] };
      const list = Array.isArray(data?.result)
        ? data.result
        : Array.isArray(data?.result?.articles)
          ? data.result.articles
          : [];
      if (!list.length) break;
      all.push(...list);
      const total = !Array.isArray(data?.result) ? (data?.result?.articles_count || 0) : list.length;
      if (all.length >= total) break;
      page += list.length;
    } catch {
      break;
    }
  }
  return all;
}

export async function validateRkfToken(token: string): Promise<boolean> {
  const clean = cleanToken(token);
  if (!clean || clean.length < 10) return false;
  try {
    const res = await fetch('https://rkf.online/api/article/articles_feed_counters', {
      headers: { authorization: `Bearer ${clean}`, accept: 'application/json' },
    });
    return res.status === 200;
  } catch {
    return false;
  }
}

export async function fetchRkfApplications(
  token: string,
  receivedBarcodes: string[] = [],
): Promise<ApplicationItem[]> {
  const clean = cleanToken(token);
  const headers = { authorization: `Bearer ${clean}`, accept: 'application/json' };

  const ping = await fetch('https://rkf.online/api/article/articles_feed_counters', { headers });
  if (ping.status === 401 || ping.status === 403) {
    throw new Error('AUTH_EXPIRED');
  }

  const [feed6, feed9, ownerDocsRes, healthDocsRes] = await Promise.all([
    fetchFeed(6, headers),
    fetchFeed(9, headers),
    fetch('https://rkf.online/api/requests/get_rkf_document_request/ownergetrkfdocumentrequest/register_of_requests', { headers })
      .then((r) => r.json())
      .catch(() => ({})),
    fetch('https://rkf.online/api/requests/dog_health_check_request/ownerdoghealthcheckrequest/register_of_requests', {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ type_id: 1 }),
    })
      .then((r) => r.json())
      .catch(() => ({})),
  ]);

  const metaMap: Record<string, any> = {};
  for (const doc of (ownerDocsRes as any).result || []) {
    if (doc.barcode) {
      metaMap[String(doc.barcode)] = {
        dogName: doc.dog_name,
        documentName: doc.document_short_name,
        pedigreeNumber: doc.pedigree_number,
        status: doc.status_name,
        date: doc.date_change || doc.date_create,
      };
    }
  }
  for (const doc of (healthDocsRes as any).result || []) {
    if (doc.barcode) {
      metaMap[String(doc.barcode)] = {
        dogName: doc.dog_name,
        documentName: doc.type_name || 'Проверка на дисплазию',
        pedigreeNumber: doc.pedigree_number,
        status: doc.status_name,
        date: doc.date_change || doc.date_create,
      };
    }
  }

  const apps: Record<string, ApplicationItem> = {};
  for (const item of [...feed6, ...feed9]) {
    const content = item.content || item.title || '';
    const numMatch = content.match(/№\s*(\d+)/) || item.redirect_link?.match(/barcode=(\d+)/);
    if (!numMatch) continue;
    const barcode = numMatch[1];
    const statusMatch = content.match(/присвоен статус "(.*?)"/) || content.match(/статус:?\s*"(.*?)"/);
    const status = statusMatch ? statusMatch[1] : null;

    if (!apps[barcode]) {
      const m = metaMap[barcode] || {};
      const docName =
        m.documentName || (content.includes('дисплази') ? 'Проверка на дисплазию' : 'Оформление титула');
      apps[barcode] = {
        barcode,
        dogName: m.dogName || '',
        documentName: docName,
        pedigreeNumber: m.pedigreeNumber || '',
        currentStatus: m.status || 'В обработке',
        lastUpdated: m.date || item.create_date || new Date().toISOString(),
        statusGroup: 'active',
        isReceived: receivedBarcodes.includes(barcode),
        history: [],
      };
    }
    if (status) apps[barcode].history.push({ date: item.create_date || '', status });
  }

  if (Object.keys(apps).length === 0) {
    for (const [barcode, m] of Object.entries(metaMap)) {
      apps[barcode] = {
        barcode,
        dogName: m.dogName || '',
        documentName: m.documentName || 'Заявка РКФ',
        pedigreeNumber: m.pedigreeNumber || '',
        currentStatus: m.status || 'В обработке',
        lastUpdated: m.date || new Date().toISOString(),
        statusGroup: determineStatusGroup(m.status || ''),
        isReceived: receivedBarcodes.includes(barcode),
        history: m.status ? [{ date: m.date || '', status: m.status }] : [],
      };
    }
  }

  for (const app of Object.values(apps)) {
    const seen = new Set<string>();
    const cleanHist = [];
    for (const h of app.history) {
      const key = `${h.date}_${h.status}`;
      if (!seen.has(key)) {
        seen.add(key);
        cleanHist.push(h);
      }
    }
    cleanHist.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    app.history = cleanHist;
    const metaFallback = metaMap[app.barcode] || {};
    app.currentStatus = cleanHist[cleanHist.length - 1]?.status || metaFallback.status || 'В обработке';
    app.lastUpdated = cleanHist[cleanHist.length - 1]?.date || metaFallback.date || new Date().toISOString();
    app.statusGroup = determineStatusGroup(app.currentStatus);
    app.isReceived = receivedBarcodes.includes(app.barcode);
  }

  const getWeight = (x: ApplicationItem): number => {
    if (x.statusGroup === 'active') return 1;
    if (x.statusGroup === 'ready' && !x.isReceived) return 2;
    if (x.statusGroup === 'rejected') return 3;
    return 4;
  };

  return Object.values(apps).sort((a, b) => {
    const wa = getWeight(a);
    const wb = getWeight(b);
    if (wa !== wb) return wa - wb;
    return new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime();
  });
}
