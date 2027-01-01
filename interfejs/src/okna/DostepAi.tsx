// Ustawienia → „Sztuczna inteligencja” (#dostep-ai, plan przejścia na React – etap okien edytora).
// Cztery drogi pracy z AI w przełączniku na górze. Trzy z kluczami (czat w Makietce, łącznik w aplikacji AI,
// czat otwierający strony) mają układ „Lista i szczegóły” (components.css .lista-szczegoly): po lewej „Jak to
// działa”, klucze i „Dodaj klucz”, po prawej wyjaśnienie albo ustawienia wybranego klucza, albo nowy klucz –
// bez osobnych okienek. Listę, wybór i nagłówek szczegółów prowadzi magazyn js/app/dostep-ai.js; formularze
// kluczy (nowy – NowyKluczAi niżej, w osobnej wyspie; ustawienia istniejącego – budowane w module) moduł
// wkłada do miejsca .ls-tresc wybranej drogi. Wybory, którymi steruje stary kod, są niesterowane.
import { useSyncExternalStore, type ReactNode } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { ADRES_LACZNIKA } from '../../../js/marka.js';
import { Ikona } from '../komponenty/Ikona';
import { WyborNiesterowany } from '../komponenty/PoleNiesterowane';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export type SposobAi = 'czat' | 'lacznik' | 'kopiuj' | 'zwykly';
export type DrogaZKluczami = 'czat' | 'lacznik' | 'zwykly';
export interface PozycjaKlucza { id: string; tytul: string; opis: string[] }
export interface StanPaneluAi {
  sekcja: SposobAi;
  /** null – „Jak to działa”; 'nowy' – nowy klucz; inaczej id pozycji z listy. */
  wybrana: string | null;
  /** Wąski ekran: widać szczegóły zamiast listy. */
  szczegoly: boolean;
  naglowek: { rodzaj: string; tytul: string };
  dostawcy: PozycjaKlucza[];
  klucze: Record<DrogaZKluczami, PozycjaKlucza[]>;
  sejf: 'otwarty' | 'zamkniety' | 'brak' | null;
}
export interface AkcjePaneluAi {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanPaneluAi;
  sekcja: (s: SposobAi) => void;
  wybierz: (id: string | null) => void;
  dodaj: (r: DrogaZKluczami) => void;
  wstecz: () => void;
  zamknijSejf: () => void;
  usunSejf: () => void;
}

const ZAKLADKI: [SposobAi, string][] = [
  ['czat', 'dostepAi.czatWMakietce'],
  ['lacznik', 'dostepAi.lacznikWAplikacjiAi'],
  ['kopiuj', 'dostepAi.kopiujIWklej'],
  ['zwykly', 'dostepAi.czatOtwierajacyStrony'],
];
const TYTUL_LISTY: Record<DrogaZKluczami, string> = { czat: 'dostepAi.twojeKluczeApi', lacznik: 'dostepAi.twojeLaczniki', zwykly: 'dostepAi.twojeKluczeDlaCzatu' };
const PUSTO: Record<DrogaZKluczami, string> = { czat: 'dostepAi.nieMaszJeszczeKluczy', lacznik: 'dostepAi.nieMaszJeszczeLacznikow', zwykly: 'dostepAi.nieMaszJeszczeKluczy2' };

// Punkt wyjaśnienia: pogrubiony początek i reszta zdania.
const Punkt = ({ b, children }: { b: string; children: ReactNode }) => <li><b>{t(b)}</b> {children}</li>;

function Wyjasnienie({ droga }: { droga: SposobAi }) {
  switch (droga) {
    case 'czat': return (
      <div className="wyjasnienie-ai">
        <p><b>{t('panelAi.czatTytul')}</b> {t('panelAi.czatOpis')}</p>
        <ul className="punkty-ai">
          <Punkt b="panelAi.czegoPotrzebujesz">{t('panelAi.czatPotrzebujesz')}</Punkt>
          <Punkt b="panelAi.ileKosztuje">{t('panelAi.czatKoszt')}</Punkt>
          <Punkt b="panelAi.bezpieczenstwo">{t('panelAi.czatBezpieczenstwo')}</Punkt>
          <Punkt b="panelAi.bezKlucza">{t('panelAi.zakladkaKopiuj')}</Punkt>
        </ul>
      </div>
    );
    case 'lacznik': return (
      <div className="wyjasnienie-ai">
        <p><b>{t('panelAi.lacznikTytul')}</b> {t('panelAi.lacznikOpis')}</p>
        <ul className="punkty-ai">
          <Punkt b="panelAi.czegoPotrzebujesz">{t('panelAi.lacznikPotrzebujesz')}</Punkt>
          <Punkt b="panelAi.najprosciejBezKlucza">{t('panelAi.lacznikNajprosciej', { adres: ADRES_LACZNIKA })}</Punkt>
          <Punkt b="panelAi.zKluczem">{t('panelAi.lacznikZKluczem')}</Punkt>
          <Punkt b="panelAi.ileKosztuje">{t('panelAi.lacznikKoszt')}</Punkt>
        </ul>
      </div>
    );
    case 'kopiuj': return (
      <div className="wyjasnienie-ai">
        <p><b>{t('panelAi.kopiujTytul')}</b> {t('panelAi.kopiujOpis')}</p>
        <ol className="punkty-ai">
          {[1, 2, 3, 4].map((n) => <li key={n}>{t(`panelAi.kopiujKrok${n}`)}</li>)}
        </ol>
        <ul className="punkty-ai">
          <Punkt b="panelAi.czegoPotrzebujesz">{t('panelAi.kopiujPotrzebujesz')}</Punkt>
          <Punkt b="panelAi.bezpieczenstwo">{t('panelAi.kopiujBezpieczenstwo')}</Punkt>
        </ul>
      </div>
    );
    default: return (
      <div className="wyjasnienie-ai">
        <p><b>{t('panelAi.zwyklyTytul')}</b> {t('panelAi.zwyklyOpis')}</p>
        <ul className="punkty-ai">
          <Punkt b="panelAi.czegoPotrzebujesz">{t('panelAi.zwyklyPotrzebujesz')}</Punkt>
          <Punkt b="panelAi.doZmianBezPlanu">{t('panelAi.zakladkaKopiuj')}</Punkt>
          <Punkt b="panelAi.ileKosztuje">{t('panelAi.zwyklyKoszt')}</Punkt>
          <Punkt b="panelAi.bezpieczenstwo">{t('panelAi.zwyklyBezpieczenstwo')}</Punkt>
        </ul>
      </div>
    );
  }
}

function Pozycja({ p, wybrana, onWybierz }: { p: PozycjaKlucza; wybrana: boolean; onWybierz: () => void }) {
  return (
    <li data-id={p.id}>
      <button type="button" className="link-wybor" aria-current={wybrana || undefined} onClick={onWybierz}>
        <strong>{p.tytul}</strong>
        {p.opis.map((o, i) => <span key={i} className="ciche">{o}</span>)}
      </button>
    </li>
  );
}

function DrogaKluczy({ droga, s, a }: { droga: DrogaZKluczami; s: StanPaneluAi; a: AkcjePaneluAi }) {
  const klucze = s.klucze[droga];
  const dostawcy = droga === 'czat' ? s.dostawcy : [];
  const pusto = !klucze.length && !dostawcy.length;
  const aktywna = s.sekcja === droga;
  const wybrana = aktywna ? s.wybrana : null;
  return (
    <section className="sekcja-kluczy-ai" data-sposob={droga} role="tabpanel">
      <div className={`lista-szczegoly z-lista${aktywna && s.szczegoly ? ' ls-widok-szczegoly' : ''}`}>
        <div className="ls-kolumna-listy">
          <ul className="ls-lista lista-linkow">
            <li>
              <button type="button" className="link-wybor" aria-current={wybrana === null || undefined} onClick={() => a.wybierz(null)}>
                <strong>{t('panelAi.jakToDziala')}</strong>
                <span className="ciche">{t(droga === 'czat' ? 'panelAi.jakToDzialaCzat' : 'panelAi.jakToDzialaInne')}</span>
              </button>
            </li>
          </ul>
          <h3 className="ls-tytul-listy">{t(TYTUL_LISTY[droga])}</h3>
          {droga === 'czat' && (
            <ul className="ls-lista lista-linkow lista-kluczy-ai" id="ai-dostawcy-lista">
              {dostawcy.map((p) => <Pozycja key={p.id} p={p} wybrana={wybrana === p.id} onWybierz={() => a.wybierz(p.id)} />)}
            </ul>
          )}
          <ul className="ls-lista lista-linkow lista-kluczy-ai" id={`dostep-ai-lista-${droga}`}>
            {klucze.map((p) => <Pozycja key={p.id} p={p} wybrana={wybrana === p.id} onWybierz={() => a.wybierz(p.id)} />)}
          </ul>
          {pusto && <p className="podpowiedz pusto-kluczy">{t(PUSTO[droga])}</p>}
          <ul className="ls-lista">
            <li className="nowy">
              <button type="button" className="link-wybor ls-dodaj" data-dodaj-klucz-ai={droga} aria-current={wybrana === 'nowy' || undefined} onClick={() => a.dodaj(droga)}>
                <Ikona nazwa="plus" /><span>{t('dostepAi.dodajKlucz')}</span>
              </button>
            </li>
          </ul>
          {droga === 'czat' && s.sejf === 'otwarty' && (
            <div className="ai-sejf-akcje" id="ai-sejf-akcje">
              <button type="button" className="przycisk maly przezroczysty" onClick={() => a.zamknijSejf()}>{t('dostepAi.zamknijKluczeNaTym')}</button>
              <button type="button" className="przycisk maly przezroczysty niebezpieczny" onClick={() => a.usunSejf()}>{t('dostepAi.usunWszystkieZaszyfrowaneKlucze')}</button>
            </div>
          )}
        </div>
        <section className="ls-szczegoly">
          <header className="ls-naglowek">
            <button type="button" className="przycisk maly ls-wstecz" onClick={() => a.wstecz()}><Ikona nazwa="wstecz" />{t('panelAi.wszystkieKlucze')}</button>
            <span className="ls-rodzaj">{wybrana === null ? t(ZAKLADKI.find(([z]) => z === droga)![1]) : t(s.naglowek.rodzaj)}</span>
            <h3 className="ls-tytul">{wybrana === null ? t('panelAi.jakToDziala') : t(s.naglowek.tytul)}</h3>
          </header>
          {wybrana === null && <Wyjasnienie droga={droga} />}
          {droga === 'czat' && (
            // N1 (23.11): czym rozmawia Asystent AI – tu, nie w oknie czatu. Wybory wypełnia moduł, więc zostają w drzewie.
            <div className="formularz asystent-ustawienia" id="asystent-ustawienia" hidden={wybrana !== null}>
              <label className="pole"><span>{t('dostepAi.asystentUzywa')}</span><WyborNiesterowany id="asystent-dostawca" /></label>
              <label className="pole"><span>{t('dostepAi.asystentMoze')}</span>
                <WyborNiesterowany id="asystent-rola" opcje={[{ wartosc: 'edycja', tekst: t('czatAiUstawienia.czytacIZmieniac') }, { wartosc: 'odczyt', tekst: t('czatAiUstawienia.tylkoCzytac') }]} />
              </label>
              <p className="podpowiedz">{t('dostepAi.modelWKluczu')}</p>
            </div>
          )}
          <div className="ls-tresc" data-tresc-ai={droga} />
        </section>
      </div>
    </section>
  );
}

export function PanelAi({ akcje: a }: { akcje: AkcjePaneluAi }) {
  useJezyk();
  const s = useSyncExternalStore(a.sluchaj, a.stan);
  return (
    <>
      <p className="ciche">{t('panelAi.wstep')}</p>
      <div className="przelacznik-segmentowy zakladki-ai" role="tablist" aria-label={t('panelAi.sposobPracy')}>
        {ZAKLADKI.map(([z, k]) => (
          <button key={z} type="button" role="tab" data-sekcja-ai={z} aria-selected={s.sekcja === z} onClick={() => a.sekcja(z)}>{t(k)}</button>
        ))}
      </div>
      <DrogaKluczy droga="czat" s={s} a={a} />
      <DrogaKluczy droga="lacznik" s={s} a={a} />
      <section className="sekcja-kluczy-ai" data-sposob="kopiuj" role="tabpanel">
        <Wyjasnienie droga="kopiuj" />
        <div className="rzad-przyciskow otworz-kopiuj-ai">
          <label className="pole"><span>{t('dostepAi.projekt')}</span><WyborNiesterowany id="ai-kopiuj-projekt" /></label>
          <button type="button" className="przycisk glowny" data-akcja="ai-kopiuj-otworz">{t('dostepAi.otworzZAsystentemAi')}</button>
        </div>
        <p className="podpowiedz">{t('panelAi.kopiujWEdytorze')}</p>
      </section>
      <DrogaKluczy droga="zwykly" s={s} a={a} />
    </>
  );
}

// Nowy klucz (#dodaj-klucz-ai): jeden formularz dla trzech dróg (data-tryb), pokazuje się w szczegółach wybranej.
// Pola wypełnia i czyta moduł przez identyfikatory; przyciski w stopce zależą od drogi (data-dla) i od tego,
// czy klucz już powstał (data-gotowy – wtedy tylko „Gotowe”).
export function NowyKluczAi() {
  useJezyk();
  const kopiuj = (akcja: string, napis: string, etykieta = napis) => (
    <button type="button" className="przycisk-ikona" data-akcja={akcja} title={t(napis)} aria-label={t(etykieta)}><Ikona nazwa="kopiuj" /></button>
  );
  return (
    <>
      <fieldset className="grupa-pol" data-dla="czat" id="ai-nowy-dostawca-pola">
        <label className="pole"><span>{t('aiNowyDostawcaPola.dostawca')}</span><WyborNiesterowany id="ai-nowy-dostawca" /></label>
        <label className="pole"><span>{t('aiNowyDostawcaPola.kluczApi')}</span>
          <input id="ai-nowy-klucz" type="password" autoComplete="off" spellCheck={false} placeholder={t('nowyKluczAi.wklejKluczApi')} />
        </label>
        <p className="podpowiedz"><a id="ai-nowy-gdzie" target="_blank" rel="noopener" href="#">{t('aiNowyGdzie.gdzieWziacKlucz')}</a> {t('nowyKluczAi.szyfrowanie')}</p>
      </fieldset>
      <p className="podpowiedz polacz-oauth" data-dla="lacznik"><b>{t('nowyKluczAi.oauthTytul')}</b> {t('nowyKluczAi.oauthOpis', { adres: ADRES_LACZNIKA })}</p>
      <details className="podpowiedz uwaga-planu" data-dla="lacznik"><summary>{t('nowyKluczAi.planTytul')}</summary><p>{t('nowyKluczAi.planOpis')}</p></details>
      <p className="podpowiedz" data-dla="zwykly">{t('nowyKluczAi.zwyklyOpis')}</p>
      <fieldset className="grupa-pol" id="dostep-ai-nowy" data-dla="lacznik zwykly">
        <label className="pole"><span>{t('dostepAiNowy.opisDlaCiebie')}</span>
          <input id="dostep-ai-opis" maxLength={120} placeholder={t('dostepAiOpis.npClaudePoprawkiKalendarza')} />
        </label>
        <div className="rzad">
          <label className="pole"><span>{t('dostepAiNowy.aiMoze')}</span>
            <WyborNiesterowany id="dostep-ai-rola" opcje={[{ wartosc: 'edycja', tekst: t('dostepAiRola.czytacIZmieniac') }, { wartosc: 'odczyt', tekst: t('dostepAiRola.tylkoCzytac') }]} />
          </label>
          <label className="pole"><span>{t('dostepAiNowy.waznyPrzez')}</span>
            <WyborNiesterowany id="dostep-ai-dni" opcje={[
              { wartosc: '1', tekst: t('dostepAiDni.1Dzien') }, { wartosc: '7', tekst: t('dostepAiDni.7Dni') }, { wartosc: '30', tekst: t('dostepAiDni.30Dni') },
              { wartosc: '90', tekst: t('dostepAiDni.90Dni') }, { wartosc: '365', tekst: t('dostepAiDni.rok') }, { wartosc: 'bez', tekst: t('dostepAiDni.bezTerminu') }]} />
          </label>
        </div>
        <div className="zakres-klucza" role="radiogroup" aria-label={t('dostepAiNowy.zakresKlucza')}>
          <label className="przelacznik"><input type="radio" name="dostep-ai-zakres" value="wybrane" defaultChecked /><span>{t('dostepAiNowy.wybraneProjekty')}</span></label>
          <label className="przelacznik"><input type="radio" name="dostep-ai-zakres" value="pelny" /><span>{t('dostepAiNowy.pelnyDostepWszystkieProjekty')}</span></label>
        </div>
        <div className="lista-projektow-klucza" id="dostep-ai-projekty"></div>
        <fieldset className="uprawnienia-klucza" id="dostep-ai-uprawnienia"><legend>{t('dostepAiUprawnienia.przyZmianachAiMoze')}</legend></fieldset>
      </fieldset>
      <fieldset className="grupa-pol" id="dostep-ai-gotowy" hidden>
        <legend>{t('dostepAiGotowy.adresLacznikaSkopiujGo')}</legend>
        <p className="podpowiedz">{t('nowyKluczAi.gotowyOpis')}</p>
        <label className="pole" data-dla="lacznik"><span>{t('dostepAiGotowy.adresLacznikaDlaAi')}</span>
          <span className="z-przyciskiem"><input id="dostep-ai-adres" type="text" readOnly />{kopiuj('dostep-ai-kopiuj-adres', 'dostepAiGotowy.kopiujAdres', 'dostepAiGotowy.kopiujAdresLacznika')}</span>
        </label>
        <p className="podpowiedz" data-dla="lacznik">{t('dostepAiGotowy.terazDodajTenAdres')}</p>
        <div className="dostep-ai-polecenie" data-dla="zwykly">
          <div className="prompt-naglowek"><b>{t('nowyKluczAi.zwyklyPolecenie')}</b>
            <button type="button" className="przycisk" data-akcja="dostep-ai-kopiuj-zwykly"><Ikona nazwa="kopiuj" />{t('dostepAiGotowy.kopiujDlaZwyklegoCzatu')}</button>
          </div>
          <pre id="dostep-ai-polecenie-zwykly"></pre>
          <p className="podpowiedz">{t('nowyKluczAi.zwyklyNieMoze')}</p>
        </div>
        <details className="dostep-ai-jak" data-dla="lacznik">
          <summary>{t('dostepAiGotowy.dlaZaawansowanychSamKlucz')}</summary>
          <label className="pole"><span>{t('dostepAiGotowy.kluczDostepu')}</span>
            <span className="z-przyciskiem"><input id="dostep-ai-klucz" type="text" readOnly />{kopiuj('dostep-ai-kopiuj', 'dostepAiGotowy.kopiujKlucz')}</span>
          </label>
          <p className="podpowiedz">{t('dostepAiGotowy.claudeCodeZdalnyLacznik')}</p>
          <pre id="dostep-ai-claude-code"></pre>
          <p className="podpowiedz">
            {t('nowyKluczAi.serwer1')} <a href="ai/mcp/makietka-mcp.mjs" download="makietka-mcp.mjs">makietka-mcp.mjs</a> {t('nowyKluczAi.serwer2')} <code>mcpServers</code> {t('nowyKluczAi.serwer3')}
          </p>
          <pre id="dostep-ai-claude-desktop"></pre>
          <p className="podpowiedz">{t('nowyKluczAi.opisNarzedzi')} <a href="ai/api.md" target="_blank" rel="noopener">ai/api.md</a>.</p>
        </details>
      </fieldset>
      <fieldset className="grupa-pol dostep-ai-pomoc" data-dla="lacznik">
        <legend>{t('dodajKluczAi.jakPodlaczyc')}</legend>
        <div className="dostep-ai-polecenie">
          <div className="prompt-naglowek"><b>{t('dodajKluczAi.nieWieszJakPodlaczyc')}</b>
            <button type="button" className="przycisk" data-akcja="dostep-ai-kopiuj-polecenie"><Ikona nazwa="kopiuj" />{t('dodajKluczAi.kopiujPolecenie')}</button>
          </div>
          <pre id="dostep-ai-polecenie"></pre>
        </div>
        <div className="dostep-ai-rozszerzenie">
          <a className="przycisk" id="dostep-ai-pobierz-mcpb" href="https://makietka.app/ai/mcp/makietka.mcpb" download="makietka.mcpb"><Ikona nazwa="pobierz" />{t('dostepAiPobierzMcpb.pobierzRozszerzenieDlaClaude')}</a>
          <p className="podpowiedz">{t('dodajKluczAi.kliknijDwukrotniePobranyPlik')}</p>
        </div>
        <details className="dostep-ai-jak" id="dostep-ai-aplikacje">
          <summary>{t('dostepAiAplikacje.krotkoDlaKazdejAplikacji')}</summary>
          <ul className="dostep-ai-kroki">
            <li><b>{t('dostepAiAplikacje.claude')}</b>: <i>{t('dostepAiAplikacje.dostosuj')}</i> → <i>{t('dostepAiAplikacje.laczniki')}</i> → <b>+</b> → <i>{t('dostepAiAplikacje.dodajWlasnyLacznik')}</i>; {t('nowyKluczAi.krokClaude')} <i>{t('dostepAiAplikacje.bezLogowania')}</i>.</li>
            <li><b>{t('dostepAiAplikacje.claudeDesktop')}</b>: {t('nowyKluczAi.krokClaudeDesktop')}</li>
            <li><b>{t('dostepAiAplikacje.claudeCode')}</b>: <code id="dostep-ai-polecenie-code">{t('dostepAiPolecenieCode.claudeMcpAddTransport')}</code></li>
            <li><b>{t('dostepAiAplikacje.chatgpt')}</b>: <i>{t('dostepAiAplikacje.chatgptComPlugins')}</i> → <b>+</b> → <i>{t('dostepAiAplikacje.addCustomMcpServer')}</i>; {t('nowyKluczAi.krokChatgpt')} <i>{t('dostepAiAplikacje.noAuthentication')}</i>.</li>
            <li><b>{t('dostepAiAplikacje.inne')}</b> {t('nowyKluczAi.krokInne')} <a href="ai/api.md" target="_blank" rel="noopener">ai/api.md</a>.</li>
          </ul>
          <p className="podpowiedz"><b>{t('dostepAiAplikacje.ograniczenia')}</b> {t('nowyKluczAi.ograniczeniaOpis')}</p>
        </details>
      </fieldset>
      <div className="przyciski-dialogu ls-przyciski">
        <button type="button" className="przycisk" data-akcja="dodaj-klucz-ai-zamknij" data-przed-utworzeniem>{t('nowyKluczAi.anuluj')}</button>
        <button type="button" className="przycisk" id="ai-nowy-openrouter" data-akcja="ai-zaloguj-openrouter" data-dla="czat" hidden><Ikona nazwa="klucz" />{t('czatAiOpenrouter.zalogujPrzezOpenrouter')}</button>
        <button type="button" className="przycisk glowny" data-akcja="ai-zapisz-klucz-dostawcy" data-dla="czat"><Ikona nazwa="plus" />{t('aiNowyDostawcaPola.zapiszKlucz')}</button>
        <button type="button" className="przycisk glowny" data-akcja="dostep-ai-utworz" data-dla="lacznik zwykly" data-przed-utworzeniem><Ikona nazwa="plus" />{t('dostepAiNowy.utworzKlucz')}</button>
        <button type="button" className="przycisk glowny" data-akcja="dodaj-klucz-ai-zamknij" data-po-utworzeniu>{t('dostepAiGotowy.gotowe')}</button>
      </div>
    </>
  );
}
