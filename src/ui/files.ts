/**
 * Offer a file to the player: inside Claude through the host's downloads
 * capability (the page itself may not download), elsewhere with a plain link.
 */
type Downloads = { save: (r: { filename: string; data: Blob | string }) => Promise<unknown> };

let downloads: Downloads | null = null;
const host = (window as unknown as { claude?: { use?: (n: string) => Promise<Downloads | null> } })
  .claude;
host
  ?.use?.('downloads')
  .then((d) => (downloads = d))
  .catch(() => (downloads = null));

export async function offerFile(filename: string, data: Blob | string, mime: string) {
  if (downloads) {
    try {
      await downloads.save({ filename, data });
    } catch {
      // Declined or unavailable: nothing else to do.
    }
    return;
  }
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Turn a data: URL into a Blob without fetch (which a page policy may block). */
export function dataUrlToBlob(url: string, mime: string) {
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
