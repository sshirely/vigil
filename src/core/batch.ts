/** Split URLs into batches of at most `size` (default 10, the check-links API limit). */
export function chunkUrls(urls: string[], size = 10): string[][] {
  const batches: string[][] = [];
  for (let i = 0; i < urls.length; i += size) {
    batches.push(urls.slice(i, i + size));
  }
  return batches;
}
