/** A photo of the site's own folder, served by Next's image optimizer at a width (WebP or AVIF, cached); other sources unchanged. */
export const sized = (src: string, width: 384 | 828) =>
  src.startsWith("/img/") ? `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75` : src;
