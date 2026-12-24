/** Match the Sheet's PRODUCT_original-filename_TYPE convention without guessing a filename. */
export function mediaAdName(product: string, code: string, mediaType: string, filename: string | null | undefined): string | null {
  const productCode = product.trim().toUpperCase();
  const mediaCode = code.trim().toUpperCase();
  const type = mediaType.trim().toUpperCase();
  const format = type === 'VIDEO' || type === 'VID' ? 'VID' : type === 'IMAGE' || type === 'IMG' ? 'IMG' : '';
  const base = (filename ?? '').trim().replace(/\.[^.]+$/, '');
  if (!/^[A-Z0-9]+$/.test(productCode) || !/^M\d+$/.test(mediaCode) || !format || !base.toUpperCase().startsWith(`${mediaCode}_`) || !base.slice(mediaCode.length + 1).trim()) return null;
  return `${productCode}_${base}_${format}`;
}
