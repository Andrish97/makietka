// Lista formatów w oknach Sekcja i Zmiana formatu (#453): formaty ogólne (A4, A5…), grupa „Komiks” (zeszyt
// amerykański, album, powieść graficzna, manga) i „Własny”. Nazwy formatów komiksu – w języku interfejsu.

import { FORMATY, FORMATY_KOMIKSU } from '../projekt.js';
import { t } from '../jezyk.js';

export const etykietaFormatu = (id) => (FORMATY[id] ? id : FORMATY_KOMIKSU[id] ? t(`formatKomiksu.${id}`) : id);

export function opcjeFormatow(sel) {
  sel.replaceChildren();
  for (const [nazwa, [sz, wy]] of Object.entries(FORMATY)) sel.add(new Option(`${nazwa} (${sz} × ${wy} mm)`, nazwa));
  const grupa = document.createElement('optgroup');
  grupa.label = t('formatKomiksu.grupa');
  for (const [id, [sz, wy]] of Object.entries(FORMATY_KOMIKSU)) grupa.append(new Option(`${etykietaFormatu(id)} (${sz} × ${wy} mm)`, id));
  sel.append(grupa);
  sel.add(new Option(t('formatKomiksu.wlasny'), 'wlasny'));
}

// To samo dla własnej listy w React (interfejs/src/komponenty/Lista.tsx): płaska lista, formaty komiksu z nazwą grupy.
export function listaFormatow() {
  const grupa = t('formatKomiksu.grupa');
  return [
    ...Object.entries(FORMATY).map(([nazwa, [sz, wy]]) => ({ wartosc: nazwa, tekst: `${nazwa} (${sz} × ${wy} mm)` })),
    ...Object.entries(FORMATY_KOMIKSU).map(([id, [sz, wy]]) => ({ wartosc: id, tekst: `${grupa}: ${etykietaFormatu(id)} (${sz} × ${wy} mm)` })),
    { wartosc: 'wlasny', tekst: t('formatKomiksu.wlasny') },
  ];
}
