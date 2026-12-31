// Strona zgody łącznika z logowaniem (#244): aplikacja AI (Claude, ChatGPT…) przysłała użytkownika na
// #/polacz-ai/<id>. Pokazujemy, kto prosi, i pozwalamy wybrać zakres – jak przy ręcznym kluczu: projekty (albo pełny
// dostęp), czytanie albo też zmiany, ważność. „Zezwól” tworzy klucz dostępu (widoczny w ustawieniach konta →
// Sztuczna inteligencja, do odebrania) i wraca do aplikacji AI z jednorazowym kodem; „Odmów” wraca z odmową.
// Okno rysuje React (interfejs/src/okna/PolaczAi.tsx).

import * as chmura from '../chmura.js';
import { $, powiadom } from '../ui.js';
import { trasa } from './kontekst.js';
import { wyborProjektow } from './dostep-ai.js';
import { t } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const POCZATEK = { klient: '', host: '', rola: 'edycja', dni: '90', zakres: 'wybrane', blad: '', trwa: false };
const sluchacze = new Set();
let widok = { ...POCZATEK };
let biezace = null; // { id, info, wybor }
const ustaw = (z) => { widok = { ...widok, ...z }; for (const f of sluchacze) f(); };

let dlg = null;
function okno() {
  if (dlg) return dlg;
  dlg = $('#dlg-polacz-ai');
  flushSync(() => zamontuj('polaczAi', dlg, {
    akcje: {
      sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
      stan: () => widok,
      ustaw,
      zezwol: () => odpowiedz(true),
      odmow: () => odpowiedz(false),
    },
  }));
  dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
  return dlg;
}

async function odpowiedz(tak) {
  if (!biezace || widok.trwa) return;
  const { id, info, wybor } = biezace;
  ustaw({ trwa: true, blad: '' });
  try {
    if (!tak) {
      const w = await chmura.oauthOdmow(id);
      dlg.close();
      if (w?.adres) location.href = w.adres;
      return;
    }
    const w = await chmura.oauthZatwierdz(id, { rola: widok.rola, dni: widok.dni === 'bez' ? null : Number(widok.dni), zakres: widok.zakres, projekty: widok.zakres === 'pelny' ? [] : wybor() });
    dlg.close();
    powiadom(t('polaczAi.polaczonoZMakietkaWracam', { klient: info.klient }));
    location.href = w.adres;
  } catch (er) {
    ustaw({ blad: chmura.komunikatBledu(er) });
  } finally { ustaw({ trwa: false }); }
}

export async function pokazZgode(id) {
  trasa.idz('projekty', {}, { zastap: true });
  let info;
  try { info = await chmura.oauthZadanie(id); } catch (e) { powiadom(chmura.komunikatBledu(e), true); return; }
  if (!info) { powiadom(t('polaczAi.taProsbaOPolaczenie'), true); return; }
  const d = okno();
  flushSync(() => ustaw({ ...POCZATEK, klient: info.klient, host: info.host }));
  const wybor = await wyborProjektow(d.querySelector('.polacz-projekty'));
  biezace = { id, info, wybor };
  d.showModal();
}
