import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.cwd());
const distDir = join(root, 'dist');
const publicDir = join(root, 'public');
const siteDir = join(root, 'site');

mkdirSync(siteDir, { recursive: true });

const distHtmlPath = join(distDir, 'index.html');
if (!existsSync(distHtmlPath)) {
  throw new Error('dist/index.html bulunamadı. Önce `vite build` çalıştırın.');
}

let html = readFileSync(distHtmlPath, 'utf8');

// Inline stylesheet(s) from dist/assets/*.css
html = html.replace(
  /<link\s+rel="stylesheet"[^>]*href="\/?([^"]+\.css)"[^>]*>/g,
  (_match, relPath) => {
    const cssPath = join(distDir, relPath.replace(/^\//, ''));
    const css = readFileSync(cssPath, 'utf8');
    return `<style>\n${css}\n</style>`;
  },
);

// Inline module script(s) from dist/assets/*.js (escape closing script tags safely)
html = html.replace(
  /<script\s+type="module"[^>]*src="\/?([^"]+\.js)"[^>]*><\/script>/g,
  (_match, relPath) => {
    const jsPath = join(distDir, relPath.replace(/^\//, ''));
    const js = readFileSync(jsPath, 'utf8').replace(/<\/script/gi, '<\\/script');
    return `<script type="module">\n${js}\n</script>`;
  },
);

// Switch PWA/icon links to relative paths so site/ works cleanly under subpaths or locally
html = html
  .replace(/href="\/manifest\.webmanifest"/g, 'href="./manifest.webmanifest"')
  .replace(/href="\/icon\.svg"/g, 'href="./icon.svg"');

const outHtmlPath = join(siteDir, 'index.html');
writeFileSync(outHtmlPath, html, 'utf8');

for (const file of ['icon.svg', 'manifest.webmanifest', 'sw.js']) {
  const src = join(publicDir, file);
  if (existsSync(src)) {
    copyFileSync(src, join(siteDir, file));
  }
}

console.log(`Standalone site ready at: ${outHtmlPath}`);
console.log(`Size: ${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB`);
