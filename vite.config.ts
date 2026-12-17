import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Image manifest – lets the UI use an image by its name (e.g. "hero/farm-scene") whatever its extension is,
 * so replacing banner.jpg with banner.png (or a sharper file with the same name) just works.
 * Every URL carries the file's modified time, so browsers never show a stale copy.
 * Add/replace files in /public/images and (in dev) the page reloads by itself.
 */
const IMG = /\.(png|jpe?g|webp|avif|gif|svg)$/i;

function dimensions(file: string): { w: number; h: number } | null {
  try {
    const b = fs.readFileSync(file);
    if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const marker = b[i + 1];
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        i += 2 + b.readUInt16BE(i + 2);
      }
    }
    if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' && b.toString('ascii', 12, 16) === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  } catch { /* unreadable image → no size hint */ }
  return null;
}

function imageManifest(): Plugin {
  const virtualId = 'virtual:images';
  const resolved = '\0' + virtualId;
  const dir = path.resolve(process.cwd(), 'public/images');

  const scan = (): Record<string, { src: string; width?: number; height?: number }> => {
    const out: Record<string, { src: string; width?: number; height?: number; t: number }> = {};
    const walk = (d: string) => {
      if (!fs.existsSync(d)) return;
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, e.name);
        if (e.isDirectory()) { walk(full); continue; }
        if (!IMG.test(e.name)) continue;
        const rel = path.relative(dir, full).split(path.sep).join('/');
        const key = rel.replace(IMG, '');
        const t = fs.statSync(full).mtimeMs;
        // same name with several extensions → the newest file wins
        if (!out[key] || t > out[key].t) {
          const size = dimensions(full);
          out[key] = { src: `/images/${rel}?v=${Math.round(t)}`, width: size?.w, height: size?.h, t };
        }
      }
    };
    walk(dir);
    return Object.fromEntries(Object.entries(out).map(([k, { t: _t, ...v }]) => [k, v]));
  };

  return {
    name: 'yb-image-manifest',
    resolveId: (id) => (id === virtualId ? resolved : undefined),
    load: (id) => (id === resolved ? `export default ${JSON.stringify(scan())};` : undefined),
    configureServer(server) {
      const reload = (file: string) => {
        if (!IMG.test(file) || !file.split(path.sep).join('/').includes('/public/images/')) return;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.add(dir);
      server.watcher.on('add', reload).on('change', reload).on('unlink', reload);
    },
  };
}

export default defineConfig({
  plugins: [react(), imageManifest()],
});
