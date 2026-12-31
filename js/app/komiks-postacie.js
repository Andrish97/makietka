// Okno „Postacie i świat” trybu Komiks (#368, plan komiksu A9; przebudowa – docs/PLAN-KOMIKS-AI-2.md): karty postaci,
// miejsc i rekwizytów rysuje okno React (interfejs/src/komiks/Obsada.tsx), dane i czynności – js/app/komiks-obsada.js.
// Ten moduł zostaje jako wejście z menu („komiks-postacie”) – otwiera studio komiksu na sekcji postaci.

import { stan } from './kontekst.js';

export async function oknoPostaci() {
  if (!stan.projekt) return;
  (await import('./komiks-okno.js')).oknoKomiksu('postacie');
}
