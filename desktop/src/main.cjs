// Proces główny aplikacji Makietka na komputer.
// Okno wczytuje tę samą aplikację co strona, z plików w paczce (app://makietka/), więc działa bez sieci
// i startuje bez pobierania kodu. Bezpieczeństwo: izolacja kontekstu, sandbox, brak Node w oknie, blokada
// nawigacji poza aplikację i uprawnień, wąski most w preload.cjs.
const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const { join } = require('node:path');
const { konfiguracjaKanalu } = require('./kanal.cjs');
const { ZRODLO, sciezkaPliku, typPliku, adresAplikacji } = require('./protokol.cjs');
const { plikiZArgumentow, wczytajPlikProjektu } = require('./pliki.cjs');
const { OKNA, adresOkna, oknoZOdnosnika } = require('./okna.cjs');
const { szablonMenu } = require('./menu.cjs');
const { jezykStartu, stronaBledu } = require('./blad-startu.cjs');
const { adresLogowaniaAi, powrotDoAplikacji } = require('./logowanie-ai.cjs');

const PAKIET = join(__dirname, '..');
const KATALOG_APLIKACJI = join(PAKIET, 'web');
const zPaczki = (() => { try { return JSON.parse(fs.readFileSync(join(PAKIET, 'kanal.json'), 'utf8')); } catch { return {}; } })();
const kanal = konfiguracjaKanalu((!app.isPackaged && process.env.MAKIETKA_KANAL) || zPaczki.kanal || 'test');
const wersja = `${app.getVersion()}${zPaczki.kod ? ` (${zPaczki.kod})` : ''}`;

// Testy automatyczne: własny katalog danych i podmienione pliki aplikacji (np. js/konfiguracja.js z atrapą bazy).
// Nigdy w kanale stabilnym spakowanego programu.
const testyDozwolone = !app.isPackaged || kanal.kanal === 'test';
const katalogPodmian = testyDozwolone ? process.env.MAKIETKA_TEST_PODMIANY || null : null;

app.setName(kanal.nazwa);
app.setPath('userData', (testyDozwolone && process.env.MAKIETKA_DANE) || join(app.getPath('appData'), kanal.nazwa));
if (process.platform === 'win32') app.setAppUserModelId(kanal.appId);

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: false, stream: true, codeCache: true } },
]);

if (!app.requestSingleInstanceLock()) app.quit();

// ---------- Pliki projektu otwierane z systemu ----------

const czekajace = plikiZArgumentow(process.argv.slice(1));
let gotowe = null; // webContents okna, które słucha plików

async function przekazPliki() {
  if (!gotowe || gotowe.isDestroyed()) return;
  while (czekajace.length) {
    const sciezka = czekajace.shift();
    try { gotowe.send('plik:otworz', await wczytajPlikProjektu(sciezka)); } catch (e) { console.warn('Plik projektu:', sciezka, e.message); }
  }
}

function dodajPliki(sciezki) {
  if (!sciezki.length) return;
  czekajace.push(...sciezki);
  pokazOkno();
  void przekazPliki();
}

app.on('open-file', (e, sciezka) => { e.preventDefault(); dodajPliki([sciezka]); }); // macOS
app.on('second-instance', (_e, argv, katalogRoboczy) => {
  pokazOkno();
  dodajPliki(plikiZArgumentow(argv.slice(1), katalogRoboczy));
});

ipcMain.on('plik:gotowe', (e) => {
  if (!glowne || e.sender !== glowne.webContents || !adresAplikacji(e.senderFrame?.url)) return;
  gotowe = e.sender;
  void przekazPliki();
});

async function otworzZMenu() {
  const w = await dialog.showOpenDialog(glowne ?? undefined, {
    title: 'Otwórz plik projektu',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Projekt Makietki', extensions: ['makietka'] }],
  });
  if (!w.canceled) dodajPliki(w.filePaths);
}

// ---------- Okno ----------

// Barwy z css/style/tokens.css: tło okna (--papier) oraz pasek aplikacji (--powierzchnia) i jego znaki (--tusz).
const BARWY = {
  jasny: { papier: '#f4f3ef', pasek: '#ffffff', znaki: '#1c1b19' },
  ciemny: { papier: '#151412', pasek: '#1e1d1a', znaki: '#f1efe9' },
};
const WYSOKOSC_PASKA = 55; // --pasek bez dolnej linii paska
/** Motyw zgłoszony przez aplikację (js/motyw.js); przed pierwszym zgłoszeniem – motyw systemu. */
let motyw = null;
const barwy = () => BARWY[motyw || (nativeTheme.shouldUseDarkColors ? 'ciemny' : 'jasny')];
const kolorTla = () => barwy().papier;
/**
 * Pasek aplikacji jest paskiem tytułu okna: natywne zostają tylko przyciski okna. macOS – przyciski w lewym
 * rogu na wysokości paska; Windows i Linux – nakładka systemowa z prawej w barwach paska.
 */
const pasekOkna = () => (process.platform === 'darwin'
  ? { titleBarStyle: 'hidden', trafficLightPosition: { x: 18, y: 21 } }
  : { titleBarStyle: 'hidden', titleBarOverlay: { color: barwy().pasek, symbolColor: barwy().znaki, height: WYSOKOSC_PASKA } });

ipcMain.on('okno:motyw', (e, ciemny) => {
  if (!adresAplikacji(e.senderFrame?.url)) return;
  motyw = ciemny === true ? 'ciemny' : 'jasny';
  for (const okno of BrowserWindow.getAllWindows()) {
    okno.setBackgroundColor(kolorTla());
    if (process.platform !== 'darwin' && (okno === glowne || oknaPomocnicze.has(okno))) okno.setTitleBarOverlay({ color: barwy().pasek, symbolColor: barwy().znaki, height: WYSOKOSC_PASKA });
  }
});
const ustawieniaStrony = () => ({
  preload: join(__dirname, 'preload.cjs'),
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webSecurity: true,
  webviewTag: false,
  spellcheck: true,
  additionalArguments: [`--makietka-kanal=${kanal.kanal}`, `--makietka-wersja=${wersja}`],
});

/** @type {BrowserWindow | null} */
let glowne = null;

function utworzOkno() {
  const okno = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    title: kanal.nazwa,
    backgroundColor: kolorTla(),
    ...pasekOkna(),
    show: false,
    autoHideMenuBar: true,
    webPreferences: ustawieniaStrony(),
  });
  glowne = okno;
  okno.on('closed', () => {
    if (glowne === okno) { glowne = null; gotowe = null; }
    // Okienka należą do okna głównego: zamknięcie programu (okna głównego) zamyka też je.
    for (const o of oknaPomocnicze) if (!o.isDestroyed()) o.close();
  });
  okno.once('ready-to-show', () => okno.show());
  okno.webContents.on('did-start-navigation', (_e, _adres, wStronie, glownaRamka) => {
    if (glownaRamka && !wStronie && gotowe === okno.webContents) gotowe = null; // przeładowanie: czeka na nowe „gotowe”
  });
  void okno.loadURL(`${ZRODLO}/index.html`);
  return okno;
}

function pokazOkno() {
  if (!app.isReady()) return;
  if (!glowne) { utworzOkno(); return; }
  if (glowne.isMinimized()) glowne.restore();
  glowne.focus();
}

// ---------- Okienka w osobnych oknach ----------

/** @type {Map<string, BrowserWindow>} po jednym oknie na okienko */
const okienka = new Map();
const oknaPomocnicze = new Set();

function otworzOkienko(nazwa, adres) {
  const url = adresOkna(ZRODLO, nazwa, adres);
  if (!url) return;
  const istniejace = okienka.get(nazwa);
  if (istniejace && !istniejace.isDestroyed()) {
    if (adres && istniejace.webContents.getURL() !== url) void istniejace.loadURL(url);
    if (istniejace.isMinimized()) istniejace.restore();
    istniejace.focus();
    return;
  }
  const o = OKNA[nazwa];
  const okno = new BrowserWindow({
    width: o.szerokosc, height: o.wysokosc, minWidth: o.minSzerokosc, minHeight: o.minWysokosc,
    title: kanal.nazwa, backgroundColor: kolorTla(), ...pasekOkna(), show: false, autoHideMenuBar: true,
    webPreferences: ustawieniaStrony(),
  });
  okienka.set(nazwa, okno);
  oknaPomocnicze.add(okno);
  okno.on('closed', () => { oknaPomocnicze.delete(okno); if (okienka.get(nazwa) === okno) okienka.delete(nazwa); });
  okno.once('ready-to-show', () => okno.show());
  void okno.loadURL(url);
}

ipcMain.on('okno:otworz', (e, nazwa, adres) => {
  if (!adresAplikacji(e.senderFrame?.url) || typeof nazwa !== 'string') return;
  otworzOkienko(nazwa, typeof adres === 'string' ? adres : undefined);
});
// Okienko zamyka się samo, gdy aplikacja w nim skończy (np. wysłany formularz, zamknięta instrukcja).
ipcMain.on('okno:zamknij', (e) => {
  const okno = BrowserWindow.fromWebContents(e.sender);
  if (okno && oknaPomocnicze.has(okno) && adresAplikacji(e.senderFrame?.url)) okno.close();
});

// ---------- Menu programu (macOS) ----------

/** Stan pozycji z aplikacji okna głównego (js/menu-programu.js); przed pierwszym – samo menu systemowe. */
let stanMenu = {};
let zbudowaneMenu = null;
function odswiezMenu() {
  const szablon = szablonMenu({
    nazwa: kanal.nazwa, mac: process.platform === 'darwin', testowy: kanal.kanal === 'test', stan: stanMenu,
    otworzPlik: () => void otworzZMenu(),
    okno: (nazwa) => otworzOkienko(nazwa),
    akcja: (id) => { if (glowne) { glowne.webContents.send('menu:akcja', id); glowne.focus(); } },
  });
  const opis = szablon && JSON.stringify(szablon);
  if (opis === zbudowaneMenu && opis !== null) return;
  zbudowaneMenu = opis;
  Menu.setApplicationMenu(szablon ? Menu.buildFromTemplate(szablon) : null);
}
ipcMain.on('menu:stan', (e, stan) => {
  if (!glowne || e.sender !== glowne.webContents || !adresAplikacji(e.senderFrame?.url)) return;
  if (process.platform !== 'darwin' || !stan || typeof stan !== 'object') return;
  stanMenu = stan;
  odswiezMenu();
});

// ---------- Błąd startu ----------

let stronaBleduStartu = null;
const ADRES_BLEDU = `${ZRODLO}/__blad-startu`;

function pokazBladStartu(szczegol) {
  stronaBleduStartu = stronaBledu(jezykStartu(app.getLocale()), szczegol);
  const okno = new BrowserWindow({ width: 480, height: 300, resizable: false, title: kanal.nazwa, backgroundColor: kolorTla(), autoHideMenuBar: true, webPreferences: { ...ustawieniaStrony(), preload: undefined } });
  // Przyciski to odnośniki #ponow i #zamknij – przejście w obrębie strony.
  okno.webContents.on('did-navigate-in-page', (_e, adres) => {
    const wybor = adres.split('#')[1];
    if (wybor === 'zamknij') app.quit();
    if (wybor === 'ponow') { ponawiam = true; okno.destroy(); start(); }
  });
  let ponawiam = false; // „Spróbuj ponownie” zamyka okno błędu, ale nie program
  okno.on('closed', () => { if (!glowne && !ponawiam) app.quit(); });
  void okno.loadURL(ADRES_BLEDU);
}

// ---------- Logowanie do dostawcy AI ----------

let oknoLogowaniaAi = null;
/** Okno aplikacji, z którego ruszyło logowanie (główne albo okienko, np. Ustawienia konta) – tam wraca kod. */
let zrodloLogowaniaAi = null;
function otworzLogowanieAi(adres, zrodlo = glowne) {
  zrodloLogowaniaAi = zrodlo;
  if (oknoLogowaniaAi && !oknoLogowaniaAi.isDestroyed()) { oknoLogowaniaAi.loadURL(adres); oknoLogowaniaAi.focus(); return; }
  const okno = new BrowserWindow({
    parent: glowne ?? undefined, width: 520, height: 720, title: kanal.nazwa, autoHideMenuBar: true, backgroundColor: kolorTla(),
    webPreferences: { partition: 'logowanie-ai', contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false },
  });
  oknoLogowaniaAi = okno;
  okno.on('closed', () => { if (oknoLogowaniaAi === okno) oknoLogowaniaAi = null; });
  const przechwyc = (e, cel) => {
    const powrot = powrotDoAplikacji(cel, kanal.strona, ZRODLO);
    if (!powrot) return;
    e.preventDefault();
    okno.destroy();
    const cel2 = zrodloLogowaniaAi && !zrodloLogowaniaAi.isDestroyed() ? zrodloLogowaniaAi : glowne;
    if (!cel2) return;
    // Okienko zostaje sobą: ?okno=<nazwa> i jego adres (weryfikator logowania leży w pamięci sesji tego okna).
    const okienko = [...okienka].find(([, o]) => o === cel2)?.[0];
    void cel2.loadURL(okienko ? powrot.replace('/index.html?', `/index.html?okno=${okienko}&`) + (OKNA[okienko].adres || '') : powrot);
    cel2.focus();
  };
  okno.webContents.on('will-redirect', przechwyc);
  okno.webContents.on('will-navigate', przechwyc);
  okno.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  void okno.loadURL(adres);
}

// ---------- Ochrona okien ----------

app.on('web-contents-created', (_e, contents) => {
  contents.on('will-navigate', (e, adres) => {
    if (adresAplikacji(adres)) return;
    if (contents === oknoLogowaniaAi?.webContents) return; // strony dostawcy w oknie logowania (bez mostu)
    e.preventDefault();
    const oknoAplikacji = BrowserWindow.fromWebContents(contents);
    if (oknoAplikacji && (oknoAplikacji === glowne || oknaPomocnicze.has(oknoAplikacji)) && adresLogowaniaAi(adres)) { otworzLogowanieAi(adres, oknoAplikacji); return; }
    if (/^https:\/\//.test(adres)) void shell.openExternal(adres);
  });
  contents.on('will-attach-webview', (e) => e.preventDefault());
  contents.setWindowOpenHandler(({ url }) => {
    const okienko = oknoZOdnosnika(ZRODLO, url);
    if (okienko) { otworzOkienko(okienko); return { action: 'deny' }; }
    // Okna aplikacji (np. plik do druku z blob:) zostają w programie, z tymi samymi zabezpieczeniami.
    if (adresAplikacji(url)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: kolorTla(), webPreferences: ustawieniaStrony() } };
    if (/^(https|mailto):/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
});

const UPRAWNIENIA = new Set(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'notifications']);
const zAplikacji = (adres) => typeof adres === 'string' && (adres === ZRODLO || adres.startsWith(`${ZRODLO}/`));

function zabezpieczSesje(s) {
  s.setPermissionRequestHandler((wc, uprawnienie, odpowiedz, szczegoly) => odpowiedz(UPRAWNIENIA.has(uprawnienie) && zAplikacji(szczegoly.requestingUrl || wc.getURL())));
  s.setPermissionCheckHandler((_wc, uprawnienie, zrodlo) => UPRAWNIENIA.has(uprawnienie) && zAplikacji(zrodlo));
  s.protocol.handle('app', async (zapytanie) => {
    if (stronaBleduStartu && zapytanie.url.split('#')[0] === ADRES_BLEDU) {
      return new Response(stronaBleduStartu, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    const plik = sciezkaPliku(KATALOG_APLIKACJI, zapytanie.url);
    if (!plik) return new Response('Nie znaleziono', { status: 404 });
    let zrodlo = plik;
    if (katalogPodmian) {
      const podmiana = sciezkaPliku(katalogPodmian, zapytanie.url);
      if (podmiana && fs.existsSync(podmiana)) zrodlo = podmiana;
    }
    try {
      const dane = await fs.promises.readFile(zrodlo);
      return new Response(dane, { headers: { 'content-type': typPliku(plik), 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' } });
    } catch {
      return new Response('Nie znaleziono', { status: 404 });
    }
  });
}

// ---------- Start ----------

function start() {
  if (!fs.existsSync(join(KATALOG_APLIKACJI, 'index.html'))) {
    pokazBladStartu(`Brak plików aplikacji: ${KATALOG_APLIKACJI}`);
    return;
  }
  utworzOkno();
}

void app.whenReady().then(() => {
  zabezpieczSesje(session.defaultSession);
  odswiezMenu();
  app.setAboutPanelOptions?.({ applicationName: kanal.nazwa, applicationVersion: wersja, copyright: 'Makietka' });
  start();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) start(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
