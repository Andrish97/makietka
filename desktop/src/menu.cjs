// Menu programu. Na macOS pełne menu systemu z rejestru akcji aplikacji (js/akcje.js): pozycje biorą nazwę,
// skrót, dostępność i znaczek z aplikacji (js/menu-programu.js przysyła ich stan), a kliknięcie wykonuje tę samą
// czynność co przycisk. Skróty z rejestru menu tylko pokazuje (obsługuje je aplikacja, także w polach tekstowych).
// Na Windows i Linuksie bez paska menu – Makietka ma własny pasek i skróty w oknie.

/** Kod klawisza z tabeli skrótów (np. „Ctrl+Shift+KeyZ”, „Ctrl+K”) jako skrót Electrona („CmdOrCtrl+Shift+Z”). */
const KLAWISZE = {
  BracketLeft: '[', BracketRight: ']', Equal: '=', Minus: '-', Semicolon: ';', Quote: "'", Slash: '/', Backslash: '\\',
  Comma: ',', Period: '.', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc',
  Delete: 'Delete', Backspace: 'Backspace', Enter: 'Enter', Tab: 'Tab', PageUp: 'PageUp', PageDown: 'PageDown', Space: 'Space',
};
function skrotElectrona(kod) {
  if (typeof kod !== 'string' || !kod) return undefined;
  const czesci = kod.split('+');
  const klawisz = czesci.pop();
  const mod = czesci.map((m) => ({ Ctrl: 'CmdOrCtrl', Alt: 'Alt', Shift: 'Shift' }[m]));
  if (mod.includes(undefined)) return undefined;
  let k = KLAWISZE[klawisz];
  if (!k && /^Key[A-Z]$/.test(klawisz)) k = klawisz.slice(3);
  if (!k && /^Digit\d$/.test(klawisz)) k = klawisz.slice(5);
  if (!k && /^(F\d{1,2}|[A-Z0-9])$/.test(klawisz)) k = klawisz;
  return k ? [...mod, k].join('+') : undefined;
}

const SEP = '-';
// Układ menu: id z rejestru akcji, pozycje systemowe ({ rola }) i okienka w osobnych oknach ({ okno }).
// Pozycja { id, zamiast } – gdy akcji nie ma (np. poza edytorem), w jej miejscu pozycja systemowa.
const UKLAD = [
  { etykieta: 'Plik', pozycje: ['nowy-projekt', 'nowy-z-szablonu', SEP, { otworzPlik: true }, 'importuj-projekt', SEP, 'zapisz', SEP, 'do-projektow', SEP, { rola: 'close', tekst: 'Zamknij okno' }] },
  {
    etykieta: 'Edycja',
    pozycje: [
      { id: 'cofnij', zamiast: { rola: 'undo', tekst: 'Cofnij' } }, { id: 'ponow', zamiast: { rola: 'redo', tekst: 'Ponów' } }, SEP,
      { rola: 'cut', tekst: 'Wytnij' }, { rola: 'copy', tekst: 'Kopiuj' }, { rola: 'paste', tekst: 'Wklej' }, { rola: 'selectAll', tekst: 'Zaznacz wszystko' }, SEP,
      'duplikuj', 'usun', SEP, 'znajdz', 'zamien', SEP, 'malarz', 'malarz-naloz',
    ],
  },
  { etykieta: 'Wstaw', pozycje: ['dodaj-tekst', 'dodaj-prostokat', 'dodaj-elipse', 'dodaj-linie', 'dodaj-wielokat', 'rysuj', 'pioro', 'wstaw-obraz', SEP, 'nowa-strona'] },
  { etykieta: 'Obiekt', pozycje: ['grupuj', 'rozgrupuj', SEP, 'na-wierzch', 'warstwa-wyzej', 'warstwa-nizej', 'na-spod', SEP, 'zablokuj'] },
  { etykieta: 'Tekst', pozycje: ['pogrubienie', 'kursywa', 'podkreslenie'] },
  {
    etykieta: 'Widok',
    pozycje: [
      'paleta', SEP, 'powieksz', 'pomniejsz', 'dopasuj', 'zoom-100', SEP, 'prowadnice', 'siatka', 'do-siatki', 'linijki', SEP,
      'podglad', 'panel-prawy', 'ostrzezenia', SEP, 'strona-poprzednia', 'strona-nastepna', SEP, { rola: 'togglefullscreen', tekst: 'Pełny ekran' },
    ],
  },
  { etykieta: 'Okno', pozycje: [{ rola: 'minimize', tekst: 'Zwiń' }, { rola: 'zoom', tekst: 'Powiększ' }, SEP, { rola: 'front', tekst: 'Wszystkie na wierzch' }] },
  { etykieta: 'Pomoc', rola: 'help', pozycje: [{ okno: 'instrukcja', tekst: 'Instrukcja' }, 'skroty', SEP, { okno: 'kontakt', tekst: 'Kontakt' }, { okno: 'prywatnosc', tekst: 'Polityka prywatności' }] },
];

// Bez separatorów na początku, na końcu i po sobie.
function oczyscSeparatory(lista) {
  const wynik = [];
  for (const p of lista) {
    if (p.type === 'separator' && (!wynik.length || wynik[wynik.length - 1].type === 'separator')) continue;
    wynik.push(p);
  }
  while (wynik.length && wynik[wynik.length - 1].type === 'separator') wynik.pop();
  return wynik;
}

/**
 * Szablon menu (Menu.buildFromTemplate). stan – z aplikacji: { akcje: { id: { tekst, klawisze, wylaczone, zaznaczona } },
 * zalogowany }; akcja(id), okno(nazwa), otworzPlik() – co robi kliknięcie.
 */
function szablonMenu({ nazwa, mac, testowy, stan = {}, akcja = () => {}, okno = () => {}, otworzPlik = () => {} }) {
  if (!mac) return null;
  const akcje = stan.akcje && typeof stan.akcje === 'object' ? stan.akcje : {};
  const zalogowany = stan.zalogowany === true;
  const zRejestru = (id) => {
    const a = Object.prototype.hasOwnProperty.call(akcje, id) ? akcje[id] : null;
    if (!a || typeof a.tekst !== 'string' || !a.tekst) return null;
    const p = { label: a.tekst.slice(0, 120), enabled: a.wylaczone !== true, click: () => akcja(id) };
    const skrot = skrotElectrona(a.klawisze);
    if (skrot) Object.assign(p, { accelerator: skrot, registerAccelerator: false });
    if (typeof a.zaznaczona === 'boolean') Object.assign(p, { type: 'checkbox', checked: a.zaznaczona });
    return p;
  };
  const pozycja = (p) => {
    if (p === SEP) return { type: 'separator' };
    if (typeof p === 'string') return zRejestru(p);
    if (p.id) return zRejestru(p.id) || pozycja(p.zamiast);
    if (p.rola) return { role: p.rola, label: p.tekst };
    if (p.otworzPlik) return { label: 'Otwórz plik projektu…', accelerator: 'CmdOrCtrl+O', click: otworzPlik };
    if (p.okno) return { label: p.tekst, click: () => okno(p.okno) };
    return null;
  };
  const menu = [
    {
      label: nazwa,
      submenu: [
        { role: 'about', label: `O programie ${nazwa}` },
        { type: 'separator' },
        { label: 'Ustawienia konta…', accelerator: 'CmdOrCtrl+,', enabled: zalogowany, click: () => okno('konto') },
        { type: 'separator' },
        { role: 'hide', label: `Ukryj ${nazwa}` },
        { role: 'hideOthers', label: 'Ukryj pozostałe' },
        { role: 'unhide', label: 'Pokaż wszystkie' },
        { type: 'separator' },
        { role: 'quit', label: `Zakończ ${nazwa}` },
      ],
    },
  ];
  for (const m of UKLAD) {
    const pozycje = m.pozycje.map(pozycja).filter(Boolean);
    if (m.etykieta === 'Widok' && testowy) pozycje.push({ type: 'separator' }, { role: 'reload', label: 'Wczytaj ponownie' }, { role: 'toggleDevTools', label: 'Narzędzia programisty' });
    const submenu = oczyscSeparatory(pozycje);
    // Menu bez żadnej czynności (np. Wstaw poza edytorem) znika.
    if (!submenu.some((p) => p.type !== 'separator')) continue;
    menu.push({ label: m.etykieta, ...(m.rola ? { role: m.rola } : {}), submenu });
  }
  return menu;
}

module.exports = { szablonMenu, skrotElectrona, UKLAD };
