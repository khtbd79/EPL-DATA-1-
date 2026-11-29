import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function generateOfflineHtml() {
  const result = await build({
    configFile: false,
    root: rootDir,
    publicDir: false,
    logLevel: 'warn',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    build: {
      write: false,
      minify: true,
      cssCodeSplit: false,
      assetsInlineLimit: 100000000,
      lib: {
        entry: path.resolve(rootDir, 'src/main.tsx'),
        name: 'EplAnalysisOffline',
        formats: ['iife'],
        fileName: () => 'epl-offline.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });

  const outputs = Array.isArray(result) ? result : [result];
  let jsCode = '';
  const cssParts = [];

  for (const out of outputs) {
    if (!('output' in out)) continue;
    for (const item of out.output) {
      if (item.type === 'chunk' && item.isEntry) {
        jsCode = item.code;
      } else if (item.type === 'asset' && item.fileName.endsWith('.css')) {
        cssParts.push(typeof item.source === 'string' ? item.source : Buffer.from(item.source).toString('utf8'));
      }
    }
  }

  if (!jsCode) {
    throw new Error('Offline build did not produce an entry JavaScript bundle.');
  }

  const safeJsCode = jsCode.replace(/<\/script/gi, '<\\/script');
  const cssCode = cssParts.join('\n').replace(/<\/style/gi, '<\\/style');

  const html = [
    '<!doctype html>',
    '<html lang="en" class="dark">',
    '  <head>',
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '    <title>EPL ANALYSIS</title>',
    '    <!--__EPL_SEED_MARKER__-->',
    `    <style>${cssCode}</style>`,
    '  </head>',
    '  <body class="bg-[#16181D] text-slate-100 antialiased selection:bg-[#F6C945]/30 selection:text-[#181A1F]">',
    '    <div id="root"></div>',
    `    <script>${safeJsCode}</script>`,
    '  </body>',
    '</html>',
    '',
  ].join('\n');

  const outPath = path.resolve(rootDir, 'public/epl-offline.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`Generated offline bundle: ${path.relative(rootDir, outPath)} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
}

generateOfflineHtml().catch((err) => {
  console.error(err);
  process.exit(1);
});
