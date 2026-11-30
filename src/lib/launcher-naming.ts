/** Append the selected media's original filename (without its extension) to an ad name. */
export function appendMediaFilename(adName: string, fileName: string | null | undefined): string {
  const name = (fileName ?? '').trim().replace(/\.[^.]+$/, '').trim();
  return name ? `${adName}_${name}` : adName;
}
