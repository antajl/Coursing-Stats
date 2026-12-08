/**
 * Fetches an XLSX export from Google Sheets with timeout and retry on transient failures.
 */
export async function fetchSheetXlsxBuffer(
  url: string,
  label: string,
  maxAttempts = 3,
  timeoutMs = 30_000,
): Promise<Buffer> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        const err = new Error(`Failed to fetch ${label}: ${response.status} ${response.statusText}`);
        if (!retryable || attempt === maxAttempts) {
          throw err;
        }
        lastError = err;
      } else {
        const arrayBuffer = await response.arrayBuffer();
        return Buffer.from(arrayBuffer);
      }
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts) {
        throw err;
      }
    }

    const delayMs = attempt * 2_000;
    console.warn(`Retry ${attempt}/${maxAttempts} for ${label} in ${delayMs}ms...`);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  throw lastError instanceof Error ? lastError : new Error(`Failed to fetch ${label}`);
}
