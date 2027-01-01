// Okno „Udostępnij podgląd” (wzorzec „lista i szczegóły”): linki projektu po lewej, ustawienia jednego po prawej
// (nazwa, adres, ochrona, znak wodny, makieta 3D) i jedno „Zapisz zmiany” w stopce. Stan, zapis i publikacja są
// w js/app/podglad-ekran.js (akcjeUdostepniania); przyciski stopki działają przez data-akcja (js/app/edytor-start.js).
// Identyfikatory pól jak w dawnym HTML (testy). Napisy z modułu idą przez t() – część jest zapisana po polsku.
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Pola {
  nazwa: string; hasloWl: boolean; haslo: string; terminWl: boolean; termin: string;
  znakWl: boolean; znakTekst: string; znakKrycie: string; makietaWl: boolean; makietaModel: string; makietaUjecie: string;
}
interface Opcja { wartosc: string; tekst: string }
interface OpisLinku { i: number; nazwa: string; adres: string; cechy: string; wybrany: boolean; kod: boolean }
interface StanOkna {
  pola: Pola; widok: 'lista' | 'szczegoly'; komunikat: string; sukces: boolean; zajety: boolean; zmienione: number;
  nazwaPlaceholder: string;
  makietaOpcje: { domyslny: string; modele: Opcja[]; inne: Opcja[]; ujecieDomyslne: string; ujecia: Opcja[] };
  opis: null | {
    linki: OpisLinku[]; nazwaWybranego: string | null; adres: string; stanLinku: string; zKontem: boolean; jestLink: boolean;
    zKodem: boolean; hasloZapisane: boolean; ochronaStan: string; znakStan: string; makietaStan: string;
  };
}
interface AkcjeUdostepniania {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanOkna;
  pole: <K extends keyof Pola>(klucz: K, wartosc: Pola[K]) => void;
  wybierz: (i: number | null) => void;
  kopiuj: (i: number) => void;
  rysujZnak: (c: HTMLCanvasElement, tekst: string, krycie: string) => void;
}

function Przelacznik({ id, wl, onZmiana, children }: { id: string; wl: boolean; onZmiana: (w: boolean) => void; children: ReactNode }) {
  return <label className="przelacznik"><input type="checkbox" id={id} checked={wl} onChange={(e) => onZmiana(e.target.checked)} /><span>{children}</span></label>;
}

function PodgladZnaku({ akcje, tekst, krycie }: { akcje: AkcjeUdostepniania; tekst: string; krycie: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (c.current) akcje.rysujZnak(c.current, tekst, krycie); }, [akcje, tekst, krycie]);
  return <canvas className="znak-podglad" id="udostepnij-znak-podglad" ref={c} width={480} height={180} aria-label={t('Podgląd znaku wodnego')} />;
}

export function OknoUdostepniania({ akcje }: { akcje: AkcjeUdostepniania }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const o = s.opis;
  const p = s.pola;
  const ustaw = akcje.pole;
  const maLinki = Boolean(o?.linki.length);
  const mozna = Boolean(o?.zKontem);
  const tytul = o?.jestLink ? o.nazwaWybranego : (p.nazwa.trim() || s.nazwaPlaceholder);
  const m = s.makietaOpcje;
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2>{t('dlgUdostepnij.udostepnijPodglad')}</h2>
        <button type="button" className="przycisk-ikona" data-akcja="udostepnij-zamknij" data-ikona="zamknij" aria-label={t('dlgUdostepnij.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche" id="udostepnij-opis">{t('udostepnijOpis.kilkaLinkow')}</p>

      <div className={`lista-szczegoly${maLinki ? ' z-lista' : ''}${s.widok === 'szczegoly' ? ' ls-widok-szczegoly' : ''}`} id="udostepnij-uklad">
        <div className="ls-kolumna-listy" id="udostepnij-lista-kolumna" hidden={!maLinki}>
          <h3 className="ls-tytul-listy">{t('dlgUdostepnij.linkiProjektu')}</h3>
          <ul className="lista-linkow ls-lista" id="udostepnij-linki">
            {o?.linki.map((L) => (
              <li key={L.i} className={L.wybrany ? 'wybrany' : ''}>
                <button type="button" className="link-wybor" aria-current={L.wybrany ? 'true' : undefined} onClick={() => akcje.wybierz(L.i)}>
                  <strong>{L.nazwa}</strong><span className="ciche">{L.adres}</span><span className="ciche">{t(L.cechy)}</span>
                </button>
                {L.kod && (
                  <button type="button" className="przycisk-ikona" data-ikona="kopiuj" title={t('podgladEkran.kopiujLinkTytul')} aria-label={t('podgladEkran.kopiujLinkTytul')} onClick={() => akcje.kopiuj(L.i)}>
                    <Ikona nazwa="kopiuj" />
                  </button>
                )}
              </li>
            ))}
            <li className={o?.jestLink ? 'nowy' : 'wybrany nowy'}>
              <button type="button" className="link-wybor ls-dodaj" data-ikona="plus" aria-current={o?.jestLink ? undefined : 'true'} onClick={() => akcje.wybierz(null)}>
                <Ikona nazwa="plus" /><span>{t('podgladEkran.nowyLink')}</span>
              </button>
            </li>
          </ul>
        </div>
        <section className="ls-szczegoly" aria-labelledby="udostepnij-szczegoly-tytul">
          <header className="ls-naglowek">
            <button type="button" className="przycisk maly ls-wstecz" data-akcja="udostepnij-do-listy" data-ikona="wstecz"><Ikona nazwa="wstecz" />{t('dlgUdostepnij.wszystkieLinki')}</button>
            <span className="ls-rodzaj" id="udostepnij-szczegoly-rodzaj">{o ? (o.jestLink ? t('podgladEkran.ustawieniaLinku') : t('podgladEkran.tworzyszNowyLink')) : ''}</span>
            <h3 className="ls-tytul" id="udostepnij-szczegoly-tytul">{o ? tytul : ''}</h3>
          </header>

          <div className="pole" id="udostepnij-nazwa-pole" hidden={!mozna}>
            <label htmlFor="udostepnij-nazwa">{t('udostepnijNazwa.nazwaLinku')}</label>
            <input id="udostepnij-nazwa" type="text" maxLength={60} autoComplete="off" value={p.nazwa} placeholder={s.nazwaPlaceholder} onChange={(e) => ustaw('nazwa', e.target.value)} />
          </div>

          <div id="udostepnij-link-blok" hidden={!o?.zKodem}>
            <label className="pole"><span>{t('udostepnijLinkBlok.linkDoPodgladu')}</span>
              <span className="z-przyciskiem">
                <input id="udostepnij-link" type="text" readOnly value={o?.adres || ''} />
                <button type="button" className="przycisk-ikona" data-akcja="udostepnij-kopiuj" data-ikona="kopiuj" title={t('udostepnijLinkBlok.kopiujLink')} aria-label={t('udostepnijLinkBlok.kopiujLink')}><Ikona nazwa="kopiuj" /></button>
              </span>
            </label>
            <p className="podpowiedz" id="udostepnij-stan">{o?.stanLinku && t(o.stanLinku)}</p>
          </div>

          <fieldset className="grupa-pol ochrona-linku" id="udostepnij-ochrona" hidden={!mozna}>
            <legend>{t('udostepnijOchrona.ochronaLinku')}</legend>
            <Przelacznik id="udostepnij-haslo-wl" wl={p.hasloWl} onZmiana={(w) => ustaw('hasloWl', w)}>{t('udostepnijOchrona.hasloBezNiegoPodgladu')}</Przelacznik>
            <label className="pole" id="udostepnij-haslo-pole" hidden={!p.hasloWl}><span>{t('udostepnijHasloPole.hasloDoLinku')}</span>
              <input id="udostepnij-haslo" type="password" autoComplete="new-password" minLength={4} value={p.haslo} onChange={(e) => ustaw('haslo', e.target.value)}
                placeholder={o?.hasloZapisane ? t('podgladEkran.bezZmianWpiszNowe') : t('podgladEkran.coNajmniej4Znaki')} />
            </label>
            <Przelacznik id="udostepnij-termin-wl" wl={p.terminWl} onZmiana={(w) => ustaw('terminWl', w)}>{t('udostepnijOchrona.waznyDoWybranegoDnia')}</Przelacznik>
            <label className="pole" id="udostepnij-termin-pole" hidden={!p.terminWl}><span>{t('udostepnijTerminPole.ostatniDzienWaznosci')}</span>
              <input id="udostepnij-termin" type="date" min="dzis" value={p.termin} onChange={(e) => ustaw('termin', e.target.value)} />
            </label>
            <p className="podpowiedz" id="udostepnij-ochrona-stan">{o?.ochronaStan && t(o.ochronaStan)}</p>
          </fieldset>

          {/* Znak wodny (#191): napis wtopiony w obrazy stron linku – oglądający nie usunie go z obrazu. */}
          <fieldset className="grupa-pol ochrona-linku" id="udostepnij-znak" hidden={!mozna}>
            <legend>{t('udostepnijZnak.znakWodny')}</legend>
            <Przelacznik id="udostepnij-znak-wl" wl={p.znakWl} onZmiana={(w) => ustaw('znakWl', w)}>{t('udostepnijZnak.napisUkosnieNaKazdej')}</Przelacznik>
            <label className="pole" id="udostepnij-znak-pole" hidden={!p.znakWl}><span>{t('udostepnijZnakPole.tekstZnakuWodnego')}</span>
              <input id="udostepnij-znak-tekst" type="text" maxLength={40} placeholder={t('udostepnijZnakTekst.podglad')} value={p.znakTekst} onChange={(e) => ustaw('znakTekst', e.target.value)} />
            </label>
            <div id="udostepnij-znak-krycie-pole" hidden={!p.znakWl}>
              <label className="makieta-suwak"><span>{t('udostepnijZnakKryciePole.krycie')}</span>
                <input type="range" id="udostepnij-znak-krycie" min="5" max="50" step="1" value={p.znakKrycie} onChange={(e) => ustaw('znakKrycie', e.target.value)} />
                <output htmlFor="udostepnij-znak-krycie">{`${Number(p.znakKrycie) || ''}%`}</output>
              </label>
              {p.znakWl && <PodgladZnaku akcje={akcje} tekst={p.znakTekst} krycie={p.znakKrycie} />}
            </div>
            <p className="podpowiedz" id="udostepnij-znak-stan">{o?.znakStan && t(o.znakStan)}</p>
          </fieldset>

          {/* Makieta 3D w linku (#325): czy oglądający ją widzi, w jakim rodzaju i ujęciu. */}
          <fieldset className="grupa-pol ochrona-linku" id="udostepnij-makieta" hidden={!mozna}>
            <legend>{t('Makieta 3D w linku')}</legend>
            <Przelacznik id="udostepnij-makieta-wl" wl={p.makietaWl} onZmiana={(w) => ustaw('makietaWl', w)}>{t('Oglądający może obejrzeć makietę 3D')}</Przelacznik>
            <div id="udostepnij-makieta-pola" hidden={!p.makietaWl}>
              <label className="pole"><span>{t('udostepnijMakietaPola.rodzaj')}</span>
                <select id="udostepnij-makieta-model" value={p.makietaModel} onChange={(e) => ustaw('makietaModel', e.target.value)}>
                  <option value="">{m.domyslny}</option>
                  {m.modele.map((x) => <option key={x.wartosc} value={x.wartosc}>{x.tekst}</option>)}
                  {m.inne.length > 0 && <optgroup label={t('Nie pasuje do projektu')}>{m.inne.map((x) => <option key={x.wartosc} value={x.wartosc}>{x.tekst}</option>)}</optgroup>}
                </select>
              </label>
              <label className="pole"><span>{t('udostepnijMakietaPola.ujecie')}</span>
                <select id="udostepnij-makieta-ujecie" value={p.makietaUjecie} onChange={(e) => ustaw('makietaUjecie', e.target.value)}>
                  <option value="">{m.ujecieDomyslne}</option>
                  {m.ujecia.map((x) => <option key={x.wartosc} value={x.wartosc}>{x.tekst}</option>)}
                </select>
              </label>
            </div>
            <p className="podpowiedz" id="udostepnij-makieta-stan">{o?.makietaStan && t(o.makietaStan)}</p>
          </fieldset>
        </section>
      </div>
      <p className={`komunikat${s.sukces ? ' sukces' : ''}`} id="udostepnij-komunikat" role="status">{s.komunikat && t(s.komunikat)}</p>
      <div className="przyciski-dialogu">
        <button type="button" className="przycisk niebezpieczny" id="udostepnij-wylacz" data-akcja="udostepnij-wylacz" hidden={!o?.jestLink}>{t('udostepnijWylacz.uniewaznijLink')}</button>
        <span className="odstep" />
        <button type="button" className="przycisk" id="udostepnij-teraz" data-akcja="udostepnij-utworz" hidden={!mozna || !o?.zKodem} disabled={s.zajety}>{t('udostepnijTeraz.aktualizujTeraz')}</button>
        <button type="button" className="przycisk glowny" id="udostepnij-zapisz" data-akcja="udostepnij-zapisz" hidden={!mozna || !o?.zKodem} disabled={s.zajety || !s.zmienione}>{t('dlgUdostepnij.zapiszZmiany')}</button>
        <button type="button" className="przycisk glowny" id="udostepnij-utworz" data-akcja="udostepnij-utworz" hidden={!mozna || Boolean(o?.jestLink)} disabled={s.zajety}>{t('udostepnijUtworz.utworzLink')}</button>
      </div>
    </div>
  );
}
