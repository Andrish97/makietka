// Współpraca między kontami (decyzja #86): okno „Współpraca” (zapraszanie, osoby z dostępem, role, opuszczenie
// projektu), skrzynka „Zaproszenia” na liście projektów, przyjmowanie zaproszenia z linku #/zaproszenie/<kod>
// i powiadomienia na żywo o nowych zaproszeniach. Lekka część aplikacji – działa bez edytora.
//
// Celowo prościej niż w Familiadzie: bez znajomych, społeczności i subskrybentów. Jest projekt, właściciel
// i osoby, które on zaprosił – z rolą „może edytować” albo „może oglądać”.

import * as wsp from '../wspolpraca-chmura.js';
import { komunikatBledu } from '../chmura.js';
import { $, powiadom, potwierdz, kiedy } from '../ui.js';
import { ikona } from '../ikony.js';
import { zPostepem } from '../postep.js';
import { stan, trasa } from './kontekst.js';
import { poprawnaNazwa, szukajNazw } from '../nazwa-uzytkownika.js';
import { t as tt, jezykDat } from '../jezyk.js';
import { ustawPasek } from '../pasek.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

// Adresat wyłączył e-maile o zaproszeniach (#206): zaproszenie czeka u niego w aplikacji.
export const BEZ_MAILA = 'wspolpraca.bezMaila';
const KROTKO = { edycja: 'edytuje', odczyt: 'ogląda', wlasciciel: 'właściciel' };
export const opisRoli = (rola) => (wsp.ROLE[rola] ? tt(wsp.ROLE[rola]) : rola);
export const krotkoRola = (rola) => KROTKO[rola] || rola;
const dlaMnie = (rola) => (rola === 'edycja' ? tt('wspolpraca.dlaMnieEdycja') : tt('wspolpraca.dlaMnieOdczyt'));
const inicjal = (tekst) => (String(tekst || '?').trim()[0] || '?').toUpperCase();
// Zaproszony: adres e-mail, jeśli zapraszający sam go wpisał, inaczej nazwa użytkownika z „@” (#100).
const ktoZaproszony = (o) => o.email || (o.nazwa ? `@${o.nazwa}` : '');
const kto = (o) => o.nazwa || o.email || '';

// Zależności z ekranu projektów i tras – podawane z zewnątrz, żeby ten moduł nie wciągał ich przy starcie.
let zalezne = {
  pokazProjekty: async () => {},
  otworzProjektPoId: async () => {},
  zapewnijNaKoncie: async () => {},
  usunKopieLokalna: async () => {},
};
export function ustawZaleznosci(z) { zalezne = { ...zalezne, ...z }; }

// ======================================================================
// Okno „Współpraca”
// ======================================================================

let otwarty = null; // { id, nazwa, wlasciciel (czy ja), rola }

// Okno w React (interfejs/src/okna/Wspolpraca.tsx): magazyn – projekt, osoby, wybrana pozycja, widok (wąski
// ekran: lista albo szczegóły), gotowe zaproszenie. Dane osób z bazy zostają tu (osobyDane), React dostaje opisy.
let widokW = { projekt: '', wlasciciel: true, opis: '', osoby: null, blad: '', wybrana: 'zapros', widok: 'szczegoly', gotowe: null };
const sluchaczeW = new Set();
const ustawW = (zmiana) => { widokW = { ...widokW, ...zmiana }; flushSync(() => { for (const f of sluchaczeW) f(); }); };
let osobyDane = new Map();
let udostepnianie = null; // treść do „Udostępnij…” (navigator.share) ostatniego zaproszenia
const akcjeWspolpracy = {
  sluchaj: (f) => { sluchaczeW.add(f); return () => sluchaczeW.delete(f); },
  stan: () => widokW,
  wybierz: (id) => ustawW({ wybrana: id, widok: 'szczegoly' }),
  doListy: () => ustawW({ widok: 'lista' }),
  zmienRole: async (id, rola) => {
    const o = osobyDane.get(id);
    if (!o || rola === o.rola) return;
    try { await wsp.zmienRole(otwarty.id, o.id, rola); powiadom(tt('wspolpraca.zmianaRoli', { kto: kto(o), rola: opisRoli(rola) })); } catch (e) { powiadom(komunikatBledu(e), true); }
    odswiezOsoby();
  },
  odbierz: async (id) => {
    const o = osobyDane.get(id);
    if (!o || !await potwierdz(tt('wspolpraca.odebracDostep'), tt('wspolpraca.straciDostepDoProjektu', { kto: kto(o), nazwa: otwarty.nazwa }), tt('wspolpraca.odbierz'), true)) return;
    try { await wsp.usunZProjektu(otwarty.id, o.id); powiadom(tt('wspolpraca.dostepOdebrany')); ustawW({ wybrana: 'zapros', widok: 'lista' }); } catch (e) { powiadom(komunikatBledu(e), true); }
    odswiezOsoby();
  },
  kopiujLink: (kod) => kopiuj(wsp.linkZaproszenia(kod), tt('wspolpraca.linkSkopiowany')),
  wyslijPonownie: async (id) => {
    const o = osobyDane.get(id);
    if (!o) return;
    const m = await wsp.wyslijZaproszenieMailem(o.id);
    if (m.wyslano) powiadom(o.email ? tt('wspolpraca.wyslanoEMailZ', { email: o.email }) : tt('wspolpraca.wyslanoEMailZ2', { ktoZaproszony: ktoZaproszony(o) }));
    else if (m.powod === 'adresat-wylaczyl') powiadom(tt(BEZ_MAILA));
    else powiadom(m.powod === 'brak-konfiguracji' ? tt('wspolpraca.aplikacjaNieWysylaJeszcze') : (m.blad || tt('wspolpraca.eMailNieWyszedl')), true);
  },
  cofnij: async (id) => {
    const o = osobyDane.get(id);
    if (!o) return;
    try { await wsp.cofnijZaproszenie(o.id); powiadom(tt('wspolpraca.zaproszenieCofnieteLinkPrzestal')); ustawW({ wybrana: 'zapros', widok: 'lista' }); } catch (e) { powiadom(komunikatBledu(e), true); }
    odswiezOsoby();
  },
  udostepnij: () => { if (udostepnianie) navigator.share(udostepnianie).catch(() => {}); },
};
const dlgWspolpracy = $('#dlg-wspolpraca');
flushSync(() => zamontuj('wspolpraca', dlgWspolpracy, { akcje: akcjeWspolpracy }));
dodajUchwyt(dlgWspolpracy);

// Opis osoby dla listy i szczegółów (w języku interfejsu).
function opisOsoby(o) {
  if (o.typ === 'zaproszenie') return tt('wspolpraca.zaproszenieWyslaneWazneDo', { kiedy: kiedy(o.od), opisRoli: opisRoli(o.rola), toLocaleDateString: new Date(o.wazne_do).toLocaleDateString(jezykDat()) });
  if (o.typ === 'wlasciciel') return tt('wspolpraca.wlasciciel2', { x: o.email ? `${o.email} · ` : '' });
  return `${o.email ? `${o.email} · ` : ''}${opisRoli(o.rola)}`;
}
const osobaDoWidoku = (o) => ({
  id: String(o.id), typ: o.typ, tytul: o.typ === 'zaproszenie' ? ktoZaproszony(o) : kto(o), opis: opisOsoby(o),
  znak: o.typ === 'zaproszenie' ? '@' : inicjal(kto(o)), kolor: o.typ === 'zaproszenie' ? null : wsp.kolorOsoby(o.id),
  rola: o.rola || '', kod: o.kod || null, ja: Boolean(o.ja),
});
const opisDostepu = () => (otwarty.wlasciciel
  ? tt('wspolpraca.zaprosOsobyDoTego')
  : tt('wspolpraca.udostepniaCiTenProjekt', { x: otwarty.udzial?.nazwa || tt('wspolpraca.wlasciciel'), x2: otwarty.udzial?.rola === 'edycja' ? tt('wspolpraca.mozeszGoEdytowacRazem') : tt('wspolpraca.mozeszGoOgladac') }));

// projekt: { id, nazwa, wspolpraca_chmury? } – otwarty projekt albo wpis z listy.
export async function otworzWspolprace(projekt) {
  if (!projekt) return;
  if (!stan.uzytkownik) { powiadom(tt('wspolpraca.wspolpracaWymagaZalogowania'), true); return; }
  const udzial = projekt.wspolpraca_chmury || projekt.wspolpraca || null;
  otwarty = { id: projekt.id, nazwa: projekt.nazwa, wlasciciel: !udzial, rola: udzial?.rola || 'wlasciciel', udzial };
  osobyDane = new Map();
  udostepnianie = null;
  ustawW({ projekt: projekt.nazwa || tt('wspolpraca.bezNazwy'), wlasciciel: otwarty.wlasciciel, opis: opisDostepu(), osoby: null, blad: '', wybrana: otwarty.wlasciciel ? 'zapros' : 'dostep', widok: 'szczegoly', gotowe: null });
  $('#wspolpraca-email').value = '';
  $('#wspolpraca-rola').value = 'edycja';
  $('#wspolpraca-rola').dispatchEvent(new Event('change', { bubbles: true }));
  if (!dlgWspolpracy.open) dlgWspolpracy.showModal();
  if (otwarty.wlasciciel) {
    try { await zalezne.zapewnijNaKoncie(projekt); } catch (e) { powiadom(komunikatBledu(e), true); }
  }
  await odswiezOsoby();
}

export function zamknijWspolprace() {
  dlgWspolpracy.close();
}

async function odswiezOsoby() {
  if (!otwarty) return;
  let osoby = [];
  try {
    osoby = await zPostepem('Wczytywanie osób z dostępem…', () => wsp.osobyProjektu(otwarty.id));
  } catch (e) {
    ustawW({ osoby: [], blad: komunikatBledu(e) });
    return;
  }
  osobyDane = new Map(osoby.map((o) => [String(o.id), o]));
  const wybrana = osobyDane.has(widokW.wybrana) || ['zapros', 'dostep'].includes(widokW.wybrana) ? widokW.wybrana : (otwarty.wlasciciel ? 'zapros' : 'dostep');
  ustawW({ osoby: osoby.map(osobaDoWidoku), blad: '', wybrana });
}
// Zmiana języka: opisy osób i dostępu od nowa (napisy okna tłumaczy React).
document.addEventListener('jezyk', () => {
  if (!otwarty || !dlgWspolpracy.open) return;
  ustawW({ opis: opisDostepu(), osoby: [...osobyDane.values()].map(osobaDoWidoku) });
});

async function kopiuj(tekst, komunikat) {
  try {
    await navigator.clipboard.writeText(tekst);
    powiadom(komunikat);
  } catch {
    // Bez schowka: link w polu „Zaproszenie gotowe” – zaznaczony do skopiowania skrótem.
    ustawW({ wybrana: 'zapros', widok: 'szczegoly', gotowe: { link: tekst, opis: '', mail: null, udostepnij: false, ...(widokW.gotowe || {}), ...(widokW.gotowe?.link === tekst ? {} : { link: tekst }) } });
    $('#wspolpraca-link')?.select();
    powiadom(tt('wspolpraca.zaznaczylemLinkSkopiujGo'));
  }
}

function trescMaila(nazwaProjektu, rola, link) {
  const kto = stan.uzytkownik?.user_metadata?.nazwa || stan.uzytkownik?.email || '';
  return {
    temat: tt('wspolpraca.mailTemat', { nazwa: nazwaProjektu }),
    tresc: tt(kto ? 'wspolpraca.mailTrescKto' : 'wspolpraca.mailTresc', { kto, nazwa: nazwaProjektu, rola: opisRoli(rola), link }),
  };
}

async function zapros(e) {
  e.preventDefault();
  if (!otwarty?.wlasciciel) return;
  const pole = $('#wspolpraca-email');
  const email = pole.value.trim();
  const bezMalpy = email.replace(/^@/, '');
  const poprawne = bezMalpy.includes('@') ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(bezMalpy) : poprawnaNazwa(bezMalpy);
  if (!email || !poprawne) { powiadom(tt('wspolpraca.wpiszAdresEMail'), true); pole.focus(); return; }
  zamknijPodpowiedzi();
  const b = $('#wspolpraca-zapros');
  b.disabled = true;
  try {
    const rola = $('#wspolpraca-rola').value;
    const z = await wsp.zaprosDoProjektu(otwarty.id, email, rola);
    const link = wsp.linkZaproszenia(z.kod);
    const mail = trescMaila(otwarty.nazwa, rola, link);
    udostepnianie = { title: mail.temat, text: mail.tresc };
    // Zaproszenie po nazwie: adresu tej osoby nie znamy (i nie pokazujemy) – bez „Wyślij ze swojej poczty”.
    const gotowe = {
      link, opis: tt('wspolpraca.wysylamEMailZ'), udostepnij: Boolean(navigator.share),
      mail: z.email ? `mailto:${encodeURIComponent(z.email)}?subject=${encodeURIComponent(mail.temat)}&body=${encodeURIComponent(mail.tresc)}` : null,
    };
    ustawW({ gotowe });
    const opisGotowych = (opis) => { if (widokW.gotowe?.link === link) ustawW({ gotowe: { ...widokW.gotowe, opis } }); };
    const gdzie = z.konto
      ? 'Zaproszenie czeka też u tej osoby w aplikacji (Projekty → Zaproszenia).'
      : 'Po założeniu konta projekt pojawi się na liście tej osoby.';
    // E-mail idzie z poczty aplikacji (Brevo); gdy poczta nie jest skonfigurowana – link do wysłania samemu.
    wsp.wyslijZaproszenieMailem(z.id).then((m) => {
      // Maile idą przez kolejkę z limitami (decyzja #95): zwykle od razu, czasem po chwili albo – przy zbyt
      // częstym wysyłaniu – dopiero po odstępie.
      const powody = {
        'brak-konfiguracji': tt('dawne.aplikacjaNieWysylaJeszczeE'),
        'za-czesto': tt('wspolpraca.zaCzesto', { za: m.za || tt('wspolpraca.chwile') }),
      };
      opisGotowych(m.powod === 'adresat-wylaczyl'
        ? tt(BEZ_MAILA)
        : m.wyslano
        ? tt('wspolpraca.wyslanoEMailZ3', { x: z.email ? tt('wspolpraca.naAdres', { email: z.email }) : `do ${ktoZaproszony(z)}`, gdzie })
        : m.powod === 'w-kolejce'
          ? tt('wspolpraca.eMailZZaproszeniem', { x: z.email ? tt('wspolpraca.naAdres', { email: z.email }) : `do ${ktoZaproszony(z)}`, gdzie })
          : tt('wspolpraca.wyslijLinkSamSkopiuj', { x: powody[m.powod] || tt('wspolpraca.eMailNieWyszedl2', { x: m.blad ? ` (${m.blad})` : '' }), gdzie }));
    }).catch(() => { opisGotowych(tt('wspolpraca.wyslijLinkSamSkopiuj2', { gdzie })); });
    pole.value = '';
    powiadom(tt('wspolpraca.zaproszono', { x: z.email || ktoZaproszony(z) }));
  } catch (err) {
    powiadom(komunikatBledu(err), true);
  } finally {
    b.disabled = false;
  }
  odswiezOsoby();
}

$('#form-zaproszenia').addEventListener('submit', zapros);

// ---------- Podpowiedzi nazw użytkownika przy zapraszaniu (#100) ----------
// Tylko nazwy zaczynające się od wpisanego tekstu (co najmniej 2 znaki, bez „@” w środku) – najwyżej 5.
const listaPodp = $('#wspolpraca-podpowiedzi');
const polePodp = $('#wspolpraca-email');
let nrPodp = 0;
let czasPodp = null;
function zamknijPodpowiedzi() {
  listaPodp.hidden = true;
  listaPodp.replaceChildren();
  polePodp.setAttribute('aria-expanded', 'false');
}
function wybierzPodpowiedz(nazwa) {
  polePodp.value = nazwa;
  zamknijPodpowiedzi();
  polePodp.focus();
}
async function pokazPodpowiedzi() {
  const nr = (nrPodp += 1);
  const t = polePodp.value.trim().replace(/^@/, '');
  if (t.length < 2 || t.includes('@')) { zamknijPodpowiedzi(); return; }
  let nazwy = [];
  try { nazwy = await szukajNazw(t); } catch { nazwy = []; }
  if (nr !== nrPodp) return;
  if (!nazwy.length || (nazwy.length === 1 && nazwy[0].toLowerCase() === t.toLowerCase())) { zamknijPodpowiedzi(); return; }
  listaPodp.replaceChildren(...nazwy.map((n, i) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    li.id = `wspolpraca-podp-${i}`;
    li.textContent = `@${n}`;
    li.dataset.nazwa = n;
    li.addEventListener('pointerdown', (e) => { e.preventDefault(); wybierzPodpowiedz(n); });
    return li;
  }));
  listaPodp.hidden = false;
  polePodp.setAttribute('aria-expanded', 'true');
}
polePodp.addEventListener('input', () => { clearTimeout(czasPodp); czasPodp = setTimeout(pokazPodpowiedzi, 250); });
polePodp.addEventListener('blur', () => setTimeout(zamknijPodpowiedzi, 150));
polePodp.addEventListener('keydown', (e) => {
  if (listaPodp.hidden) return;
  const opcje = [...listaPodp.children];
  const i = opcje.findIndex((li) => li.getAttribute('aria-selected') === 'true');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const n = e.key === 'ArrowDown' ? (i + 1) % opcje.length : (i <= 0 ? opcje.length - 1 : i - 1);
    opcje.forEach((li, k) => li.setAttribute('aria-selected', String(k === n)));
    polePodp.setAttribute('aria-activedescendant', opcje[n].id);
  } else if (e.key === 'Enter' && i >= 0) {
    e.preventDefault();
    wybierzPodpowiedz(opcje[i].dataset.nazwa);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    zamknijPodpowiedzi();
  }
});

export const kopiujLinkZaproszenia = () => kopiuj(widokW.gotowe?.link || '', tt('wspolpraca.linkSkopiowany'));

// Współpracownik opuszcza projekt: znika z jego listy (także kopia na tym urządzeniu).
export async function opuscProjekt(projekt = otwarty) {
  if (!projekt) return;
  const nazwa = projekt.nazwa || 'Bez nazwy';
  if (!await potwierdz(tt('wspolpraca.opuscic', { nazwa }), tt('wspolpraca.projektZniknieZTwojej'), tt('wspolpraca.opuscProjekt'), true)) return;
  try {
    await wsp.usunZProjektu(projekt.id, stan.uzytkownik.id);
  } catch (e) {
    powiadom(komunikatBledu(e), true);
    return;
  }
  if (dlgWspolpracy.open) zamknijWspolprace();
  await zalezne.usunKopieLokalna(projekt.id);
  powiadom(tt('wspolpraca.opuszczonoProjekt', { nazwa }));
  if (stan.projekt?.id === projekt.id) {
    stan.projekt = null;
    document.dispatchEvent(new CustomEvent('seriodruk:projekt', { detail: null }));
  }
  await zalezne.pokazProjekty();
}

// ======================================================================
// Zaproszenia do mnie: skrzynka na liście projektów
// ======================================================================

let mojeZaproszenia = [];

export async function odswiezZaproszenia() {
  if (!stan.uzytkownik) return [];
  try {
    mojeZaproszenia = await wsp.mojeZaproszenia();
  } catch {
    mojeZaproszenia = [];
  }
  ustawPasek({ zaproszenia: mojeZaproszenia.length }); // przycisk w pasku projektów (React)
  sluchaczeZaproszen.forEach((f) => f());
  return mojeZaproszenia;
}

// Okna „Zaproszenia do projektów” i „Zaproszenie do projektu” rysuje React (interfejs/src/ekrany/Zaproszenia.tsx).
const sluchaczeZaproszen = new Set();
const akcjeZaproszen = {
  sluchaj: (f) => { sluchaczeZaproszen.add(f); return () => sluchaczeZaproszen.delete(f); },
  lista: () => mojeZaproszenia,
  opis: (z) => tt('wspolpraca.zaprasza', { od: z.od, dlaMnie: dlaMnie(z.rola), kiedy: kiedy(z.utworzono) }),
  inicjal,
  async odrzuc(z) {
    try { await wsp.odrzucZaproszenie(z.kod); } catch (e) { powiadom(komunikatBledu(e), true); }
    await odswiezZaproszenia();
  },
  przyjmij: (z) => przyjmij(z.kod, z.projekt),
  zamknij: () => $('#dlg-zaproszenia').close(),
};

async function montuj(dlg, nazwa, wlasciwosci) {
  const { zamontuj, flushSync } = await import('../react/wyspy.js');
  flushSync(() => zamontuj(nazwa, dlg, wlasciwosci));
  (await import('../zaslonki.js')).dodajUchwyt(dlg); // React wyczyścił okno razem z uchwytem zasłonki
}

export async function otworzZaproszenia() {
  await odswiezZaproszenia();
  const dlg = $('#dlg-zaproszenia');
  if (!dlg.dataset.react) await montuj(dlg, 'zaproszenia', { akcje: akcjeZaproszen });
  if (!dlg.open) dlg.showModal();
}

async function przyjmij(kod, nazwa) {
  try {
    const w = await zPostepem(tt('wspolpraca.dolaczanie', { nazwa: nazwa || tt('wspolpraca.projekt') }), () => wsp.przyjmijZaproszenie(kod));
    for (const id of ['#dlg-zaproszenia', '#dlg-zaproszenie']) if ($(id).open) $(id).close();
    powiadom(tt('wspolpraca.dolaczonoDoProjektu', { x: nazwa || tt('wspolpraca.projekt'), dlaMnie: dlaMnie(w.rola) }));
    await odswiezZaproszenia();
    await zalezne.otworzProjektPoId(w.projekt_id);
  } catch (e) {
    powiadom(komunikatBledu(e), true);
    await odswiezZaproszenia();
  }
}

// ======================================================================
// Zaproszenie z linku: #/zaproszenie/<kod>
// ======================================================================

export async function pokazZaproszenieZLinku(kod) {
  trasa.idz('projekty', {}, { zastap: true });
  await zalezne.pokazProjekty();
  let info;
  try {
    info = await wsp.zaproszenieZKodu(kod);
  } catch (e) {
    powiadom(tt('wspolpraca.nieUdaloSieOdczytac', { komunikatBledu: komunikatBledu(e) }), true);
    return;
  }
  const komunikaty = {
    brak: 'Tego zaproszenia już nie ma – mogło zostać cofnięte. Poproś o nowe.',
    wygaslo: 'To zaproszenie wygasło. Poproś właściciela o nowe.',
    przyjete: 'To zaproszenie zostało już wykorzystane.',
    odrzucone: 'To zaproszenie zostało odrzucone.',
  };
  if (info.stan === 'wlasciciel' || info.stan === 'juz_masz') {
    powiadom(info.stan === 'wlasciciel' ? tt('wspolpraca.toTwojProjekt') : tt('wspolpraca.maszJuzDostepDo', { projekt: info.projekt }));
    await zalezne.otworzProjektPoId(info.projekt_id);
    return;
  }
  if (info.stan !== 'ok') { powiadom(komunikaty[info.stan] || tt('wspolpraca.nieMoznaPrzyjacTego'), true); return; }
  const inny = info.email && stan.uzytkownik?.email && info.email.toLowerCase() !== stan.uzytkownik.email.toLowerCase();
  const dlg = $('#dlg-zaproszenie');
  await montuj(dlg, 'zaproszenie', {
    projekt: info.projekt,
    opis: tt('wspolpraca.zapraszaCieDoWspolnej', { od: info.od, dlaMnie: dlaMnie(info.rola), x: inny ? tt('wspolpraca.zaproszeniePoszloNaAdres', { email: info.email, email2: stan.uzytkownik.email }) : '' }),
    przyjmij: () => przyjmij(kod, info.projekt),
    async odrzuc() {
      try { await wsp.odrzucZaproszenie(kod); powiadom(tt('wspolpraca.zaproszenieOdrzucone')); } catch (e) { powiadom(komunikatBledu(e), true); }
      dlg.close();
      odswiezZaproszenia();
    },
    pozniej: () => dlg.close(),
  });
  if (!dlg.open) dlg.showModal();
}

// ======================================================================
// Na żywo: nowe zaproszenie, przyjęte zaproszenie, odebrany dostęp
// ======================================================================

let znaneZaproszenia = new Set();
let timerListy = null;

export async function wlaczWspolprace(uzytkownik) {
  znaneZaproszenia = new Set((await odswiezZaproszenia()).map((z) => z.id));
  try {
    await wsp.sluchajZaproszen(uzytkownik, {
      naZaproszenie: async () => {
        const lista = await odswiezZaproszenia();
        const nowe = lista.filter((z) => !znaneZaproszenia.has(z.id));
        for (const z of lista) znaneZaproszenia.add(z.id);
        if (nowe.length) {
          const z = nowe[0];
          powiadom(tt('wspolpraca.zapraszaCieDoProjektu', { od: z.od, projekt: z.projekt }), false, { etykieta: tt('wspolpraca.pokaz'), fn: otworzZaproszenia });
        }
      },
      naDostep: () => {
        // Przyjęte zaproszenie albo zmiana dostępu: lista projektów i okno współpracy idą za tym.
        if (dlgWspolpracy.open) odswiezOsoby();
        clearTimeout(timerListy);
        timerListy = setTimeout(() => { if (!stan.projekt && document.body.dataset.ekran === 'projekty') zalezne.pokazProjekty({ cicho: true }); }, 600);
      },
    });
  } catch { /* bez kanału zaproszenia widać po odświeżeniu listy */ }
}

export async function wylaczWspolprace() {
  mojeZaproszenia = [];
  await wsp.przestanSluchacZaproszen();
}

// ---------- Projekt otwarty w edytorze: rola i przyciski tylko dla właściciela ----------
// body.wspolpracownik – projekt kogoś innego (bez linku podglądu i dostępu dla AI); body.tylko-ogladanie –
// rola „może oglądać”: tylko podgląd.
export function ustawTrybProjektu(projekt) {
  const udzial = projekt?.wspolpraca_chmury || null;
  document.body.classList.toggle('wspolpracownik', Boolean(udzial));
  document.body.classList.toggle('tylko-ogladanie', udzial?.rola === 'odczyt');
}

document.addEventListener('seriodruk:projekt', (e) => ustawTrybProjektu(e.detail));

export const ikonaWspolpracy = (rozmiar = 14) => ikona('uzytkownik', { rozmiar });
