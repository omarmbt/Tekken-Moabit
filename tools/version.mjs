// Vor jedem Hochladen: node tools/version.mjs 1.1
// Hängt die Version an alle Dateien, damit Handys nie alte und neue Dateien mischen.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const v = process.argv[2]; if (!/^[\d.]+$/.test(v || '')) throw new Error('Version fehlt, z. B. 1.1');
const js = readdirSync('js', { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.js')).sort();
const imports = { three: './vendor/three/three.module.js', ...Object.fromEntries(js.map(f => [`./js/${f}`, `./js/${f}?v=${v}`])) };
let h = readFileSync('index.html', 'utf8');
h = h.replace(/<script type="importmap">[\s\S]*?<\/script>/, () => `<script type="importmap">\n${JSON.stringify({ imports }, null, 1)}\n</script>`)
  .replace(/style\.css(\?v=[\d.]+)?/, `style.css?v=${v}`).replace(/titel\.webp(\?v=[\d.]+)?/, `titel.webp?v=${v}`).replace(/src="js\/main\.js(\?v=[\d.]+)?"/, `src="js/main.js?v=${v}"`).replace(/<span id="ver">[^<]*/, `<span id="ver">${v}`);
writeFileSync('index.html', h); console.log('Version', v, js.length, 'Module');
