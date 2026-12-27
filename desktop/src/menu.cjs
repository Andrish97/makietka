// Menu programu. Na macOS pełne menu systemu (bez niego nie działają skróty kopiowania i wklejania w polach),
// na Windows i Linuksie bez paska menu – Makietka ma własny pasek i skróty w oknie.
// Cofanie i ponawianie obsługuje aplikacja (jedna historia projektu), więc menu ich nie przechwytuje.

function szablonMenu({ nazwa, mac, otworzPlik, testowy }) {
  if (!mac) return null;
  return [
    {
      label: nazwa,
      submenu: [
        { role: 'about', label: `O programie ${nazwa}` },
        { type: 'separator' },
        { role: 'hide', label: `Ukryj ${nazwa}` },
        { role: 'hideOthers', label: 'Ukryj pozostałe' },
        { role: 'unhide', label: 'Pokaż wszystkie' },
        { type: 'separator' },
        { role: 'quit', label: `Zakończ ${nazwa}` },
      ],
    },
    {
      label: 'Plik',
      submenu: [
        { label: 'Otwórz plik projektu…', accelerator: 'CmdOrCtrl+O', click: otworzPlik },
        { type: 'separator' },
        { role: 'close', label: 'Zamknij okno' },
      ],
    },
    {
      label: 'Edycja',
      submenu: [
        { role: 'cut', label: 'Wytnij' },
        { role: 'copy', label: 'Kopiuj' },
        { role: 'paste', label: 'Wklej' },
        { role: 'selectAll', label: 'Zaznacz wszystko' },
      ],
    },
    {
      label: 'Widok',
      submenu: [
        { role: 'togglefullscreen', label: 'Pełny ekran' },
        ...(testowy ? [{ type: 'separator' }, { role: 'reload', label: 'Wczytaj ponownie' }, { role: 'toggleDevTools', label: 'Narzędzia programisty' }] : []),
      ],
    },
    {
      label: 'Okno',
      submenu: [
        { role: 'minimize', label: 'Zwiń' },
        { role: 'zoom', label: 'Powiększ' },
        { type: 'separator' },
        { role: 'front', label: 'Wszystkie na wierzch' },
      ],
    },
  ];
}

module.exports = { szablonMenu };
