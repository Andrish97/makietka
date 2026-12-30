// Budowanie nowego interfejsu Makietki (React) – plan przejścia, etap 1.
// Wynik: js/react/wyspy.js (+ wspólne kawałki) – zwykły moduł ES, który strona wczytuje jak każdy inny plik z js/.
// Istniejące moduły aplikacji (js/*.js, np. rejestr akcji, dymki) NIE są wklejane do paczki: import '../../js/…'
// zostaje importem, więc stara i nowa część używają tego samego modułu i tego samego stanu.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const KATALOG = path.dirname(fileURLToPath(import.meta.url));
const JS = path.resolve(KATALOG, '../js');
const WYNIK = path.join(JS, 'react');

export default defineConfig({
  plugins: [react()],
  logLevel: 'warn',
  build: {
    outDir: WYNIK,
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    lib: { entry: path.join(KATALOG, 'src/wyspy.tsx'), formats: ['es'], fileName: () => 'wyspy.js' },
    rollupOptions: {
      // Moduł starej części aplikacji → zewnętrzny, ze ścieżką względną od js/react/.
      external: (id, rodzic) => {
        if (!id.startsWith('.') || !rodzic) return false;
        const pelna = path.resolve(path.dirname(rodzic), id);
        return pelna.startsWith(JS + path.sep) && !pelna.startsWith(WYNIK + path.sep);
      },
      output: {
        paths: (id) => (path.isAbsolute(id) ? './' + path.relative(WYNIK, id).split(path.sep).join('/') : id),
        chunkFileNames: '[name]-[hash].js',
        minify: true,
      },
    },
  },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
});
