function formatUtcExcelSerial(serial: number): string {
  const excelDate = new Date(Math.round((serial - 25569) * 86400 * 1000));
  const year = excelDate.getUTCFullYear();
  const month = String(excelDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(excelDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function convertExcelDate(dateValue: unknown): string {
  if (typeof dateValue === 'number') {
    return formatUtcExcelSerial(dateValue);
  }
  if (typeof dateValue === 'string') {
    const trimmed = dateValue.trim();
    if (!trimmed) return '';
    if (/^\d{5}$/.test(trimmed)) {
      return formatUtcExcelSerial(parseInt(trimmed, 10));
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const normalized = trimmed.replace(/[;,\/\-]/g, '.');
    const parts = normalized.split('.');
    if (parts.length === 3) {
      const p0 = parts[0].trim();
      const p1 = parts[1].trim();
      const p2 = parts[2].trim();
      if (/^\d{4}$/.test(p0)) {
        return `${p0}-${p1.padStart(2, '0')}-${p2.padStart(2, '0')}`;
      }
      const year = /^\d{2}$/.test(p2) ? `20${p2}` : p2;
      return `${year}-${p1.padStart(2, '0')}-${p0.padStart(2, '0')}`;
    }
    return trimmed;
  }
  return dateValue ? String(dateValue) : '';
}
