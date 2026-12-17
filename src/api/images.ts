import manifest from 'virtual:images';

/**
 * Local images live in /public/images. Ask for them by name WITHOUT extension, e.g. img('hero/farm-scene'):
 * jpg / png / webp all work and the URL changes whenever the file changes (no stale cache).
 */
export const imageUrl = (name: string): string => manifest[name]?.src ?? `/images/${name}`;

/** src + width + height for <img {...imgProps('banners/cows')} /> */
export const imgProps = (name: string) => {
  const m = manifest[name];
  return { src: m?.src ?? `/images/${name}`, width: m?.width, height: m?.height };
};

/** Maps "/images/hero/farm-scene.jpg" (e.g. from the API or an old reference) to the real current file. */
export const localImage = (path: string): string => {
  const key = path.replace(/^\/?images\//, '').replace(/\?.*$/, '').replace(/\.(png|jpe?g|webp|avif|gif|svg)$/i, '');
  return manifest[key]?.src ?? path;
};
