/** Only the raster data URLs produced by native publication may render as retained images. */
export function isRetainedImage(source: string): boolean {
  return source.length <= 2_000_000 && /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(source)
}
