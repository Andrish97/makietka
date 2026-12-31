// Czat AI w Makietce (#217): rozmowa z wybranym modelem (własny klucz dostawcy, kilku dostawców, wybór modelu),
// który działa na otwartym projekcie tymi samymi narzędziami co łącznik MCP (js/ai-narzedzia-rdzen.js) – u siebie,
// w przeglądarce. Uprawnienia: jednodniowy klucz dostępu AI tylko do tego projektu (czytanie albo zmiany), widoczny
// i do odebrania w Ustawieniach konta → Sztuczna inteligencja. Zmiany AI wracają do edytora jak każda zmiana z konta.
// Klucze dostawców leżą tylko na tym urządzeniu (localStorage); rozmowa idzie prosto do dostawcy.

import { $, powiadom } from '../ui.js';
import * as chmura from '../chmura.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../konfiguracja.js';
import { DOSTAWCY, nowaRozmowa, zapytaj, modelAutomatyczny } from '../ai-dostawcy.js';
import { otwartySejf, sejfKonta, maKluczeDoPrzeniesienia } from './sejf-ai.js';
import { stan } from './kontekst.js';
import { zapiszTeraz, sprawdzKonto, synchronizuj } from './zapis.js';
import { wymagaZgody } from '../zgoda-ai.js';
import { NARZEDZIA_LOKALNE, nazwyLokalne, wykonajLokalne } from './czat-narzedzia-lokalne.js';
import { t as tt, biezacyJezyk } from '../jezyk.js';
import { zamontuj, flushSync } from '../react/wyspy.js';
import { dodajUchwyt } from '../zaslonki.js';

const dlg = $('#dlg-czat-ai');
const PAMIEC = 'makietka-czat-ai';
const PAMIEC_KLUCZY = 'makietka-czat-ai-dostep';

let rozmowa = null;
let narzedzia = null; // { serwer, stanSesji, lista, instrukcje, projekt, rola }
let przerwano = false;
let trwa = false;
let zawszePozwalaj = false; // „Zawsze pozwalaj w tej rozmowie” (#255) – do nowej rozmowy

// Zgoda na groźną zmianę (#255): pytanie w rozmowie z przyciskami (React: interfejs/src/okna/CzatAi.tsx).
// Zwraca true – wolno, false – nie.
const czekaNaZgode = new Map(); // id wiadomości → gotowe(wolno)
function zapytajOZgode(opis) {
  if (zawszePozwalaj) return Promise.resolve(true);
  return new Promise((gotowe) => { czekaNaZgode.set(dopisz('zgoda', tt('kod.czatAi.aiChce', { opis }), { zgoda: 'pyta' }), gotowe); });
}
// ---------- Zdjęcia w rozmowie (#260) ----------
// Dołączone zdjęcia: AI widzi je w wiadomości (pomniejszone do 1568 px – tyle i tak biorą modele), a oryginał
// Makietka wgrywa do projektu (okno „Obrazy projektu”), żeby AI mogło go wstawić na stronę.
let zalaczniki = []; // [{ plik, url }]
const MAKS_ZALACZNIK = 5 * 1024 * 1024;
function rysujZalaczniki() { ustaw({ zalaczniki: zalaczniki.map((z) => ({ url: z.url, nazwa: z.plik.name })) }); }
function dolacz(pliki) {
  for (const plik of pliki) {
    if (plik.size > MAKS_ZALACZNIK) { powiadom(tt('czatAi.maPonad5Mb', { name: plik.name }), true); continue; }
    zalaczniki.push({ plik, url: URL.createObjectURL(plik) });
  }
  rysujZalaczniki();
}
const base64Pliku = (plik) => new Promise((ok, zle) => { const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, '')); r.onerror = () => zle(r.error); r.readAsDataURL(plik); });
async function podgladDlaAi(z) {
  const img = await new Promise((ok, zle) => { const i = new Image(); i.onload = () => ok(i); i.onerror = zle; i.src = z.url; });
  const skala = Math.min(1, 1568 / Math.max(img.naturalWidth, img.naturalHeight));
  if (skala === 1 && z.plik.size < 1.5 * 1024 * 1024 && z.plik.type !== 'image/gif') return { typ: z.plik.type, dane: await base64Pliku(z.plik) };
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * skala), height: Math.round(img.naturalHeight * skala) });
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return { typ: 'image/jpeg', dane: c.toDataURL('image/jpeg', 0.85).replace(/^data:[^,]*,/, '') };
}
// Wgrywa dołączone zdjęcia do projektu; zwraca { opis dla AI, podglady dla modelu }.
async function przygotujZalaczniki(n, { podglad = true } = {}) {
  const linie = [];
  const podglady = [];
  for (const z of zalaczniki) {
    dopisz('narzedzie', `🔧 wgraj_obraz (${z.plik.name})`);
    try {
      const r = await n.wolaj('tools/call', { name: 'wgraj_obraz', arguments: { nazwa: z.plik.name, dane_base64: await base64Pliku(z.plik) } });
      const t = (r?.content || []).map((c) => c.text || '').join(' ').replace(/\s+/g, ' ').slice(0, 300);
      linie.push(r?.isError ? tt('czatAi.nieUdaloSieWgrac', { name: z.plik.name, t }) : tt('czatAi.wgranyDoProjektu', { name: z.plik.name, t }));
    } catch (e) { linie.push(tt('czatAi.nieUdaloSieWgrac2', { name: z.plik.name, message: e.message })); }
    if (podglad) podglady.push(await podgladDlaAi(z).catch(() => null));
    URL.revokeObjectURL(z.url);
  }
  zalaczniki = [];
  rysujZalaczniki();
  return { opis: linie.length ? tt('czatAi.dolaczoneZdjeciaMakietkaWgrala', { join: linie.join('\n') }) : '', podglady: podglady.filter(Boolean) };
}

// Wynik narzędzia, gdy użytkownik nie pozwolił – AI dostaje go jak błąd i ma zapytać, co dalej.
const ODMOWA = 'Użytkownik nie pozwolił na tę zmianę – niczego nie zmieniono. Nie ponawiaj jej; zapytaj, co zrobić zamiast tego.';

const czytaj = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const zapisz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bez pamięci – na tę sesję */ } };
const ustawienia = () => czytaj(PAMIEC, { dostawca: 'anthropic', rola: 'edycja', dostawcy: {} });
// Klucz dostawcy – tylko z sejfu (#241); w pamięci przeglądarki zostają dostawca, model i adres.
const ustDostawcy = (u = ustawienia(), id = u.dostawca) => ({ model: DOSTAWCY[id]?.modele[0] || '', ...(u.dostawcy[id] || {}), klucz: sejfKonta()?.klucz(id) || '' });


// ---------- Widok (React rysuje go w interfejs/src/okna/CzatAi.tsx) ----------
const sluchacze = new Set();
let widok = { kto: '', wiadomosci: [], zalaczniki: [], trwa: false, moznaPrzerwac: false };
const ustaw = (zmiany) => { widok = { ...widok, ...zmiany }; for (const f of sluchacze) f(); };
let nrWiadomosci = 0;
// Dopisuje wiadomość do rozmowy, zwraca jej id (do zmiany tekstu przy streamingu albo usunięcia).
function dopisz(rodzaj, tekst, dodatki = {}) {
  nrWiadomosci += 1;
  ustaw({ wiadomosci: [...widok.wiadomosci, { id: nrWiadomosci, rodzaj, tekst, ...dodatki }] });
  return nrWiadomosci;
}
const wiadomosc = (id) => widok.wiadomosci.find((w) => w.id === id);
const zmienW = (id, zmiany) => ustaw({ wiadomosci: widok.wiadomosci.map((w) => (w.id === id ? { ...w, ...(typeof zmiany === 'function' ? zmiany(w) : zmiany) } : w)) });
const usunW = (id) => { if (wiadomosc(id)) ustaw({ wiadomosci: widok.wiadomosci.filter((w) => w.id !== id) }); };
async function doSchowka(tekst) {
  try { await navigator.clipboard.writeText(tekst); return true; } catch { powiadom(tt('czatAi.przegladarkaNiePozwolilaSkopiowac'), true); return false; }
}

// ---------- Ustawienia (N1, 23.11) ----------
// Dostawca, model i uprawnienia ustawia się w Ustawieniach konta → Sztuczna inteligencja; czat tylko je pokazuje.

const otworzUstawieniaAi = async () => { dlg.close(); (await import('./dostep-ai.js')).otworzDostepAi(); };

// Krótko nad rozmową: czym rozmawiasz („Claude (Anthropic) · claude-… · czyta i zmienia”).
function pokazKto() {
  const u = ustawienia();
  const d = DOSTAWCY[u.dostawca];
  const ust = ustDostawcy(u);
  const czesci = [d ? (d.bezKlucza ? tt('czatAi.kopiujIWklej') : d.nazwa) : tt('czatAi.brakDostawcy')];
  if (d && !d.bezKlucza) czesci.push(ust.model || tt('czatAi.modelZalecanyKrotko'));
  czesci.push(tt(u.rola === 'odczyt' ? 'czatAi.tylkoCzyta' : 'czatAi.czytaIZmienia'));
  ustaw({ kto: czesci.join(' · ') });
}

// Brak klucza wybranego dostawcy: wiadomość w rozmowie z przyciskiem do ustawień zamiast pól w oknie czatu.
function brakKlucza() { dopisz('blad', tt('czatAi.brakKluczaDostawcy'), { ustawienia: true }); }

// OpenRouter: po powrocie z logowania (sessionStorage) – obsługa w ustawieniach konta.
// ---------- Narzędzia projektu ----------

// Jednodniowy klucz dostępu AI do otwartego projektu (z wybraną rolą), zapamiętany na urządzeniu do wygaśnięcia.
// Pamiętany w sejfie (gdy otwarty) albo tylko w pamięci tej karty – nigdy jawnie w pamięci przeglądarki (#241).
const kluczeKarty = new Map();
async function kluczDostepu(projektId, rola) {
  try { localStorage.removeItem(PAMIEC_KLUCZY); } catch { /* starsza wersja trzymała je jawnie */ }
  const nazwa = `czat:${projektId}:${rola}`;
  const s = await otwartySejf({ pytaj: false });
  let k = kluczeKarty.get(nazwa);
  if (!k && s?.klucz(nazwa)) { try { k = JSON.parse(s.klucz(nazwa)); kluczeKarty.set(nazwa, k); } catch { k = null; } }
  if (k && new Date(k.wazny_do).getTime() > Date.now() + 10 * 60 * 1000) return k.klucz;
  const w = await chmura.utworzDostepAi(projektId, { opis: tt('czatAi.czatWMakietce'), rola, dni: 1 });
  k = { klucz: w.klucz, wazny_do: w.wazny_do || new Date(Date.now() + 864e5).toISOString() };
  kluczeKarty.set(nazwa, k);
  if (s) await s.ustaw(nazwa, JSON.stringify(k)).catch(() => {});
  return w.klucz;
}

// Usługa składu w aplikacji (#436): przelewanie wątków, wysokości, sprawdzenie, podgląd – tym samym kodem co serwer
// łącznika (js/sklad-uslugi.js), tutaj, bez przeglądarki serwera (czcionki i obrazy są już wczytane).
async function skladanieLokalne({ projekt, dzialania }) {
  const [{ skladaj }, { przygotujDoRysowania }, { normalizuj }] = await Promise.all([import('../sklad-uslugi.js'), import('./zapis.js'), import('../projekt.js')]);
  const p = normalizuj(JSON.parse(JSON.stringify(projekt)));
  // Widok AI nie ma ścieżek ani treści plików (czcionki projektu, obrazy) – bierzemy je z otwartego projektu,
  // inaczej podgląd dla AI miałby zastępczą czcionkę, a przelanie liczyłoby się złą czcionką.
  const otwarty = stan.projekt?.id === p.id ? stan.projekt : null;
  if (otwarty) {
    for (const [k, v] of Object.entries(p.zasoby || {})) {
      const o = otwarty.zasoby?.[k];
      if (o) p.zasoby[k] = { ...o, ...v, sciezka: o.sciezka, dataUrl: o.dataUrl };
    }
  }
  await przygotujDoRysowania(p);
  return skladaj(p, dzialania);
}

// Narzędzia łącznika dla projektu (zadania od AI z kolejki – js/app/zadania-ai.js): klucz czatu z prawem zmian.
export const __dopiszDoTestu = (rodzaj, tekst) => dopisz(rodzaj, tekst); // testy (#428)

export async function wolajDlaProjektu(projektId) {
  const { utworzSerwer } = await import('../ai-narzedzia-rdzen.js');
  const serwer = utworzSerwer({ adres: SUPABASE_URL, kluczPubliczny: SUPABASE_ANON_KEY, klucz: await kluczDostepu(projektId, 'edycja'), projekt: projektId, skladanie: skladanieLokalne });
  const stanSesji = {};
  let nr = 0;
  const wolaj = async (method, params = {}) => {
    const w = await serwer.obsluz({ jsonrpc: '2.0', id: (nr += 1), method, params }, stanSesji);
    if (w?.error) throw new Error(w.error.message);
    return w?.result;
  };
  await wolaj('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'makietka-zadania', version: '1' } });
  return wolaj;
}

async function przygotujNarzedzia() {
  const projekt = stan.projekt.id;
  const rola = ustawienia().rola || 'edycja';
  // Klucz czatu jest jednodniowy (#429): przy karcie otwartej dłużej narzędzia łączą się od nowa z nowym kluczem,
  // zamiast po dobie odbijać się od wygasłego.
  if (narzedzia?.projekt === projekt && narzedzia.rola === rola && narzedzia.wazneDo > Date.now() + 10 * 60 * 1000) return narzedzia;
  const { utworzSerwer } = await import('../ai-narzedzia-rdzen.js');
  const serwer = utworzSerwer({ adres: SUPABASE_URL, kluczPubliczny: SUPABASE_ANON_KEY, klucz: await kluczDostepu(projekt, rola), projekt, skladanie: skladanieLokalne });
  const stanSesji = {};
  let nr = 0;
  const wolaj = async (method, params = {}) => {
    const w = await serwer.obsluz({ jsonrpc: '2.0', id: (nr += 1), method, params }, stanSesji);
    if (w?.error) throw new Error(w.error.message);
    return w?.result;
  };
  const init = await wolaj('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'makietka-czat', version: '1' } });
  // Czat działa na otwartym projekcie – bez narzędzi do innych projektów.
  // generuj_obraz, rysuj_kadry, ustaw_dymki – wersje aplikacji (NARZEDZIA_LOKALNE) zamiast kolejki łącznika.
  const POZA = new Set(['projekty', 'nowy_projekt', 'kopiuj_projekt', 'usun_projekt', ...NARZEDZIA_LOKALNE.map((x) => x.name)]);
  const { tools } = await wolaj('tools/list');
  const lista = tools.filter((t) => !POZA.has(t.name)).map((t) => {
    const { projekt: _p, ...reszta } = t.inputSchema.properties || {};
    return { name: t.name, description: t.description, inputSchema: { ...t.inputSchema, properties: reszta, required: (t.inputSchema.required || []).filter((r) => r !== 'projekt') } };
  });
  // Narzędzia aplikacji (#376): obraz z AI, kadry komiksu, dymki, koszt – tylko gdy AI może zmieniać projekt.
  if (rola === 'edycja') lista.push(...NARZEDZIA_LOKALNE);
  const waznyDo = new Date(kluczeKarty.get(`czat:${projekt}:${rola}`)?.wazny_do || 0).getTime();
  narzedzia = { projekt, rola, lista, instrukcje: init?.instructions || '', wolaj, wazneDo: waznyDo || Date.now() + 864e5 };
  return narzedzia;
}

function systemDla(n) {
  return [
    `Jesteś asystentem w Makietce – edytorze publikacji do druku. Pracujesz na otwartym projekcie „${stan.projekt.nazwa}” (id ${stan.projekt.id}); inne projekty są poza zasięgiem.`,
    n.rola === 'odczyt' ? 'Masz dostęp tylko do czytania: niczego nie zmieniaj, doradzaj i opisuj.' : 'Możesz czytać i zmieniać ten projekt – zmiany widać od razu w edytorze użytkownika.',
    `${({ en: 'Answer in English', uk: 'Відповідай українською' })[biezacyJezyk()] || 'Odpowiadaj po polsku'} (albo w języku, w którym pisze użytkownik), krótko i konkretnie. Przed zmianami zajrzyj do projektu narzędziem przeglad_projektu; zmieniaj małymi krokami i na końcu powiedz, co zrobiłeś.`,
    n.instrukcje,
  ].join('\n\n');
}

// ---------- Rozmowa ----------

// ---------- Kopiuj i wklej (#239): czat bez klucza API ----------

// Wiadomość z przyciskiem „Kopiuj” (schowek z przycisku działa zawsze; samoczynne kopiowanie – gdy przeglądarka pozwoli).
function dopiszDoSkopiowania(rodzaj, opis, tresc) {
  const id = dopisz(rodzaj, opis, { doSkopiowania: tresc });
  navigator.clipboard?.writeText(tresc).then(() => zmienW(id, { skopiowano: true }), () => {});
  return id;
}

// Wywołania narzędzi z odpowiedzi czatu: bloki ```makietka / ```json z [{ narzedzie, parametry }] (albo jednym obiektem).
export function wywolaniaZOdpowiedzi(tekst) {
  const bloki = [...String(tekst).matchAll(/```(?:makietka|json)?\s*([\s\S]*?)```/g)].map((m) => m[1]);
  if (!bloki.length && /^\s*[[{]/.test(tekst)) bloki.push(tekst);
  const wynik = [];
  for (const b of bloki) {
    let d;
    try { d = JSON.parse(b.trim()); } catch { continue; }
    for (const w of Array.isArray(d) ? d : [d]) {
      const nazwa = w?.narzedzie || w?.name || w?.tool;
      if (typeof nazwa === 'string') wynik.push({ nazwa, argumenty: w.parametry || w.arguments || w.args || {} });
    }
  }
  return wynik;
}

function opisNarzedzi(lista) {
  return lista.map((t) => {
    const p = Object.entries(t.inputSchema?.properties || {}).map(([n, d]) => `${n}${(t.inputSchema.required || []).includes(n) ? '*' : ''}: ${d.type || 'dowolny'}${d.enum ? ` (${d.enum.join('|')})` : ''}`).join(', ');
    return `- ${t.name}(${p}) – ${String(t.description || '').replace(/\s+/g, ' ')}`;
  }).join('\n');
}

async function wyslijPrzezSchowek(tekst) {
  if (!stan.uzytkownik) { powiadom(tt('czatAi.asystentAiDzialaNa'), true); return; }
  trwa = true;
  ustaw({ trwa: true });
  wyczyscPole();
  try {
    await zapiszTeraz();
    await synchronizuj({ wymus: true }).catch(() => {});
    const n = await przygotujNarzedzia();
    const wywolania = wywolaniaZOdpowiedzi(tekst);
    if (wywolania.length) {
      // Odpowiedź czatu wklejona: wykonujemy jego narzędzia i oddajemy wyniki do skopiowania.
      dopisz('ja', tt('kod.czatAi.wklejona', { n: wywolania.length }));
      const wyniki = [];
      let zmiany = false;
      for (const w of wywolania) {
        dopisz('narzedzie', `🔧 ${w.nazwa}`);
        const opisZgody = wymagaZgody(w.nazwa, w.argumenty);
        if (opisZgody && !await zapytajOZgode(opisZgody)) { wyniki.push(tt('czatAi.blad', { nazwa: w.nazwa, ODMOWA })); continue; }
        try {
          const r = await n.wolaj('tools/call', { name: w.nazwa, arguments: w.argumenty });
          const t = (r?.content || []).map((c) => c.text || '').join('\n') || '(brak treści)';
          wyniki.push(`${r?.isError ? 'BŁĄD' : 'WYNIK'} ${w.nazwa}:\n${t}`);
          if (!r?.isError && !/^(czytaj|przeglad|projekty|obrazy_projektu|komentarze|stan_eksportu|opis_formatu|kontrola)/.test(w.nazwa)) zmiany = true;
        } catch (e) { wyniki.push(tt('czatAi.blad2', { nazwa: w.nazwa, message: e.message })); }
      }
      if (zmiany) sprawdzKonto();
      dopiszDoSkopiowania('ai', tt('tresc.czatAi.wykonaneWynikiSaWSchowku'), `${tt('czatAi.wynikiZMakietki')}\n\n${wyniki.join('\n\n')}`);
      return;
    }
    // Polecenie użytkownika: składamy pełne polecenie dla czatu – zasady, narzędzia, stan projektu, zadanie.
    dopisz('ja', tekst);
    // Zdjęcia (#260): czat w przeglądarce ich nie zobaczy, ale są już w projekcie i może je wstawić.
    if (zalaczniki.length) tekst += (await przygotujZalaczniki(n, { podglad: false })).opis;
    const przeglad = await n.wolaj('tools/call', { name: 'przeglad_projektu', arguments: {} }).then((r) => (r?.content || []).map((c) => c.text || '').join('\n')).catch(() => '');
    const polecenie = `${systemDla(n)}

${tt('czatAi.jakOdpowiadac', { narzedzia: opisNarzedzi(n.lista), przeglad, tekst })}`;
    dopiszDoSkopiowania('ai', tt('tresc.czatAi.polecenieDlaCzatuJestW'), polecenie);
  } catch (e) {
    dopisz('blad', e.message);
  } finally {
    trwa = false;
    ustaw({ trwa: false });
  }
}

async function wyslij(tekst) {
  if (trwa || !tekst.trim()) return;
  const u = ustawienia();
  const ust = ustDostawcy(u);
  pokazKto();
  if (DOSTAWCY[u.dostawca]?.bezKlucza) { await wyslijPrzezSchowek(tekst); return; }
  // Hasło do kluczy tylko wtedy, gdy klucze są zapisane, a sejf zamknięty; bez kluczy – od razu wskazówka (N1).
  if (!ust.klucz && stan.uzytkownik && await sejfKonta()?.stan().catch(() => null) === 'zamkniety') { await otwartySejf(); Object.assign(ust, ustDostawcy(u)); }
  if (!DOSTAWCY[u.dostawca] || !ust.klucz) { brakKlucza(); return; }
  const wybranyModel = ust.model;
  if (!ust.model) ust.model = await modelAutomatyczny(u.dostawca, ust); // G1: puste pole – zalecany model dostawcy
  if (!ust.model) { brakKlucza(); return; }
  // Zmiana dostawcy albo modelu w ustawieniach – nowa rozmowa (model ma pasować do dostawcy, N2).
  if (rozmowa && (rozmowa.dostawcaCzatu !== u.dostawca || rozmowa.wybrany !== wybranyModel || rozmowa.klucz !== ust.klucz)) { rozmowa = null; zawszePozwalaj = false; }
  if (!stan.uzytkownik) { powiadom(tt('czatAi.asystentAiDzialaNa'), true); return; }
  trwa = true;
  przerwano = false;
  ustaw({ trwa: true, moznaPrzerwac: true });
  dopisz('ja', tekst);
  wyczyscPole();
  // „Myślę…” / „Narzędzie: …” – jedna wiadomość stanu, zawsze na końcu rozmowy, dopóki AI pracuje.
  let czeka = dopisz('narzedzie', tt('czatAi.mysle'));
  const stanCzekania = (tekst) => { if (wiadomosc(czeka)) zmienW(czeka, { tekst }); else czeka = dopisz('narzedzie', tekst); };
  try {
    await zapiszTeraz(); // AI ma widzieć to, co teraz na ekranie – także projekt, którego jeszcze nie ma na koncie
    await synchronizuj({ wymus: true }).catch(() => {});
    const n = await przygotujNarzedzia();
    const zal = zalaczniki.length ? await przygotujZalaczniki(n) : { opis: '', podglady: [] };
    if (!rozmowa || rozmowa.projekt !== n.projekt) { rozmowa = { ...nowaRozmowa({ dostawca: u.dostawca, model: ust.model, ust, system: systemDla(n), narzedzia: n.lista }), projekt: n.projekt, wybrany: wybranyModel, dostawcaCzatu: u.dostawca }; zawszePozwalaj = false; }
    let zmiany = false;
    // Streaming (#259): dymek odpowiedzi rośnie na bieżąco; każdy krok AI (przed narzędziami) – osobny dymek.
    let dymek = null;
    let strumien = false;
    const wynik = await zapytaj(rozmowa, tekst + zal.opis, {
      obrazy: zal.podglady,
      przerwij: () => przerwano,
      naTekst: (fragment) => {
        if (!dymek) { usunW(czeka); dymek = dopisz('ai', ''); }
        zmienW(dymek, (w) => ({ tekst: w.tekst + fragment }));
        strumien = true;
      },
      naKrok: (k) => {
        if (k.tekst && k.wywolania.length && !dymek) dopisz('ai', k.tekst);
        if (k.wywolania.length) { dymek = null; if (!wiadomosc(czeka)) czeka = dopisz('narzedzie', tt('czatAi.mysle')); }
      },
      wykonaj: async (nazwa, argumenty) => {
        usunW(czeka);
        dopisz('narzedzie', `🔧 ${nazwa}`);
        czeka = dopisz('narzedzie', tt('czatAi.narzedzie', { nazwa }));
        const opisZgody = wymagaZgody(nazwa, argumenty);
        if (opisZgody) {
          stanCzekania(tt('czatAi.czekamNaTwojaZgode'));
          if (!await zapytajOZgode(opisZgody)) return { tekst: ODMOWA, blad: true };
        }
        if (nazwyLokalne.has(nazwa)) {
          // Narzędzie w aplikacji (#376) działa na projekcie w edytorze: najpierw zmiany AI z konta (np. ramka dodana
          // przed chwilą przez dodaj_elementy), potem wysyłka tego, co zrobiło – kolejne narzędzia AI je widzą (#380).
          if (zmiany && (nazwa !== 'generuj_obraz' || argumenty?.popraw)) { await sprawdzKonto(); await synchronizuj().catch(() => {}); zmiany = false; }
          try {
            const tekst = await wykonajLokalne(nazwa, argumenty || {}, { wolaj: n.wolaj, informuj: (tekst) => dopisz('narzedzie', tekst) });
            if (tekst === null) return { tekst: ODMOWA, blad: true };
            if (nazwa === 'generuj_obraz') zmiany = true; else { await zapiszTeraz(); await synchronizuj().catch(() => {}); }
            return { tekst, blad: false };
          } catch (er) { return { tekst: er.message, blad: true }; }
        }
        const r = await n.wolaj('tools/call', { name: nazwa, arguments: argumenty });
        if (!/^(czytaj|przeglad|projekty|obrazy_projektu|komentarze|stan_eksportu|opis_formatu|kontrola)/.test(nazwa)) zmiany = true;
        return { tekst: (r?.content || []).map((c) => c.text || '').join('\n') || '(brak treści)', blad: Boolean(r?.isError) };
      },
    });
    usunW(czeka);
    if (!dymek || wynik.przerwano) dopisz('ai', wynik.przerwano ? (wynik.tekst && !strumien ? wynik.tekst : tt('dawne.przerwano')) : (wynik.tekst || tt('dawne.gotowe')));
    if (zmiany) sprawdzKonto(); // zmiany AI – od razu w edytorze
  } catch (e) {
    usunW(czeka);
    dopisz('blad', e.message);
  } finally {
    trwa = false;
    ustaw({ trwa: false, moznaPrzerwac: false });
  }
}

// Pole pisania (niesterowane, rysuje je React): po wysłaniu puste i znów na jedną linijkę.
function wyczyscPole() { const p = $('#czat-ai-tekst'); if (p) { p.value = ''; p.style.height = 'auto'; } }

flushSync(() => zamontuj('czat-ai', dlg, {
  akcje: {
    sluchaj: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); },
    stan: () => widok,
    wyslij: (tekst) => wyslij(tekst),
    przerwij: () => { przerwano = true; },
    zamknij: () => dlg.close(),
    ustawienia: otworzUstawieniaAi,
    zgoda: (id, wolno, zawsze = false) => {
      const gotowe = czekaNaZgode.get(id);
      if (!gotowe) return;
      czekaNaZgode.delete(id);
      if (zawsze) zawszePozwalaj = true;
      zmienW(id, { zgoda: wolno ? (zawsze ? 'zawsze' : 'tak') : 'nie' });
      gotowe(wolno);
    },
    kopiuj: async (id) => { const w = wiadomosc(id); if (w && await doSchowka(w.klucz ? tt(w.klucz) : w.tekst)) powiadom(tt('czatAi.wiadomoscSkopiowana')); },
    kopiujPolecenie: async (id) => { const w = wiadomosc(id); if (w && await doSchowka(w.doSkopiowania)) zmienW(id, { skopiowano: true }); },
    dolacz,
    usunZalacznik: (i) => { const z = zalaczniki[i]; if (!z) return; URL.revokeObjectURL(z.url); zalaczniki.splice(i, 1); rysujZalaczniki(); },
  },
}));
dodajUchwyt(dlg); // React wyczyścił okno przy pierwszym rysowaniu
// Pasek „dostawca · model · uprawnienia” liczy pokazKto() – po zmianie języka od nowa.
document.addEventListener('jezyk', () => { if (dlg.open) pokazKto(); });

// dostawca – od razu ten dostawca (np. 'schowek' – „kopiuj i wklej” z ustawień konta, #254).
export async function otworzCzatAi({ dostawca = null } = {}) {
  if (!stan.projekt) return;
  if (dostawca && DOSTAWCY[dostawca]) { const u = ustawienia(); if (u.dostawca !== dostawca) { u.dostawca = dostawca; zapisz(PAMIEC, u); } }
  if (stan.uzytkownik) await otwartySejf({ pytaj: maKluczeDoPrzeniesienia() }).catch(() => null);
  pokazKto();
  dlg.classList.toggle('obok-strony', window.matchMedia('(min-width: 901px)').matches);
  // Na komputerze panel obok strony (można pracować w edytorze); na telefonie i tablecie – okno na wierzchu wszystkiego
  // (N5: pasek narzędzi, zoom i dolne zakładki edytora nie zasłaniają rozmowy ani pola pisania).
  if (dlg.open && dlg.classList.contains('obok-strony') === dlg.matches(':modal')) dlg.close(); // zmiana szerokości okna – inny tryb
  if (!dlg.open) { if (dlg.classList.contains('obok-strony')) dlg.show(); else dlg.showModal(); }
  if (!widok.wiadomosci.length) dopisz('ai', '', { klucz: 'czatAi.powitanie' });
  $('#czat-ai-tekst').focus();
}
