// Wąski most dla aplikacji (okno ma izolację kontekstu i sandbox, bez Node).
// Kanał jest dostępny od razu (js/marka.js wybiera po nim adres API przy wczytaniu modułu).
const { contextBridge, ipcRenderer } = require('electron');

const arg = (nazwa) => process.argv.find((a) => a.startsWith(`--makietka-${nazwa}=`))?.split('=').slice(1).join('=') || null;

contextBridge.exposeInMainWorld('makietkaDesktop', Object.freeze({
  kanal: arg('kanal') === 'stabilny' ? 'stabilny' : 'test',
  wersja: arg('wersja'),
  platforma: process.platform,
  /** Pliki projektu otwarte z systemu. Słuchacz dostaje {nazwa, dane: Uint8Array}; najpierw te, które czekały. */
  onOtworzPlik(sluchacz) {
    if (typeof sluchacz !== 'function') return () => {};
    const obsluga = (_e, plik) => sluchacz(plik);
    ipcRenderer.on('plik:otworz', obsluga);
    ipcRenderer.send('plik:gotowe');
    return () => ipcRenderer.removeListener('plik:otworz', obsluga);
  },
}));
