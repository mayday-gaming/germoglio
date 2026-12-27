import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Icons and the web manifest only make sense on the hosted site, not in the single-file build. */
const appIcons = (): Plugin => ({
  name: 'app-icons',
  transformIndexHtml: (html) =>
    html.replace(
      '</head>',
      `    <link rel="icon" type="image/png" href="./favicon.png" />
    <link rel="apple-touch-icon" href="./apple-touch-icon.png" />
    <link rel="manifest" href="./manifest.webmanifest" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
  </head>`,
    ),
});

// `--mode single` bundles everything into one HTML file (handy for quick sharing).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [appIcons()],
  publicDir: mode === 'single' ? false : 'public',
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', target: 'es2022' },
}));
