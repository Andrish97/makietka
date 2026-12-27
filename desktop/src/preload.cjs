// Wąski most dla aplikacji (okno ma izolację kontekstu i sandbox, bez Node).
// Kanał jest dostępny od razu (js/marka.js wybiera po nim adres API przy wczytaniu modułu).
const { contextBridge, ipcRenderer } = require('electron');

const arg = (nazwa) => process.argv.find((a) => a.startsWith(`--makietka-${nazwa}=`))?.split('=').slice(1).join('=') || null;

contextBridge.exposeInMainWorld('makietkaDesktop', Object.freeze({
  kanal: arg('kanal') === 'stabilny' ? 'stabilny' : 'test',
  wersja: arg('wersja'),
  platforma: process.platform,
  /** Motyw aplikacji: barwy tła okna i przycisków okna na pasku (Windows, Linux). */
  ustawMotywOkna(ciemny) { ipcRenderer.send('okno:motyw', ciemny === true); },
  /** Okienko w osobnym oknie systemu: konto, instrukcja, kontakt, prywatnosc; adres np. „#/konto/profil”. */
  otworzOkno(nazwa, adres) { ipcRenderer.send('okno:otworz', String(nazwa), adres == null ? undefined : String(adres)); },
  /** Zamyka okienko, w którym działa strona (w oknie głównym nic nie robi). */
  zamknijOkno() { ipcRenderer.send('okno:zamknij'); },
  /** Menu programu na macOS: stan pozycji z rejestru akcji (js/menu-programu.js). */
  ustawMenu(stan) { ipcRenderer.send('menu:stan', stan); },
  /** Kliknięta pozycja menu programu: słuchacz dostaje id akcji. */
  onAkcjaMenu(sluchacz) {
    if (typeof sluchacz !== 'function') return () => {};
    const obsluga = (_e, id) => sluchacz(String(id));
    ipcRenderer.on('menu:akcja', obsluga);
    return () => ipcRenderer.removeListener('menu:akcja', obsluga);
  },
  /** Pliki projektu otwarte z systemu. Słuchacz dostaje {nazwa, dane: Uint8Array}; najpierw te, które czekały. */
  onOtworzPlik(sluchacz) {
    if (typeof sluchacz !== 'function') return () => {};
    const obsluga = (_e, plik) => sluchacz(plik);
    ipcRenderer.on('plik:otworz', obsluga);
    ipcRenderer.send('plik:gotowe');
    return () => ipcRenderer.removeListener('plik:otworz', obsluga);
  },
}));
