// Okno „Eksport” (#dlg-eksport; silnik eksportów, krok 1): wszystkie formaty w jednym miejscu, w układzie
// „Lista i szczegóły” – po lewej formaty w grupach (Druk, Obrazy, Inne programy, Tekst), po prawej do czego służy
// wybrany format, co obejmuje i jaki plik powstanie. „Eksportuj” wykonuje go od razu, „Dalej…” otwiera okno jego
// ustawień (PDF, druk w domu, obrazy stron, seria). Formaty stron mają zakres (cały projekt, sekcje, strony),
// zapamiętany w projekcie razem z formatem. Spis formatów: js/eksport-formaty.js, okno: js/app/eksport-okno.js.
// Formaty „wbudowane” (PDF, Drukuj w domu) mają pełne ustawienia tu, w szczegółach – pojemnik #eksport-pdf wypełnia
// js/okno-pdf.js (okna/Pdf.tsx), a #eksport-druk js/okno-druku.js (okna/Druk.tsx), każdy osobnym korzeniem Reacta;
// React tego okna nie rysuje w nich nic, więc pojemniki zostają nietknięte.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { Lista } from '../komponenty/Lista';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface FormatEksportu { id: string; grupa: string; ikona: string; nazwa: string; opis: string; zakres: 'projekt' | 'strona' | 'wybor'; dalej?: boolean; wyborZakresu?: boolean; ustawienia?: 'obrazy' | 'program'; wbudowane?: boolean; rozszerzenie: string }
export interface UstawieniaObrazow { format: string; dpi: string; spad: boolean }
// Zakres formatów stron (krok 2): tryb, sekcje w wydruku, zaznaczone, wpisane strony, kłopot i podsumowanie.
export interface ZakresEksportu { tryb: string; sekcje: { id: string; nazwa: string; ile: number }[]; wybrane: string[]; strony: string; ileStron: number; ile: number }
export interface StanEksportu {
  grupy: { id: string; nazwa: string }[];
  formaty: FormatEksportu[];
  wybrany: string;
  szczegoly: boolean; // wąski ekran: widok szczegółów zamiast listy
  zakres: ZakresEksportu;
  obrazy: UstawieniaObrazow;
  pdf: { gotowy: boolean; wylaczony: boolean; trwa: boolean }; // ustawienia PDF wczytane, eksport niemożliwy, plik w trakcie
  druk: { gotowy: boolean; trwa: boolean }; // ustawienia druku w domu wczytane, plik do druku w trakcie
  program: string; // „Seria dla innego programu”: indesign | scribus | word
}
export interface AkcjeEksportu {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanEksportu;
  wybierz: (id: string) => void;
  doListy: () => void;
  ustawZakres: (tryb: string) => void;
  przelaczSekcje: (id: string, wlaczona: boolean) => void;
  ustawStrony: (strony: string) => void;
  ustawObrazy: (zmiany: Partial<UstawieniaObrazow>) => void;
  ustawProgram: (program: string) => void;
  uwagaStron: (strony: string, ile: number) => string | null; // js/zakres-eksportu.js – poza paczką startową
  eksportuj: () => void;
  pobierzDruk: () => void; // „Pobierz PDF do druku” przy „Drukuj w domu”
  zamknij: () => void;
}

// „Seria dla innego programu” (dawniej osobne okno #dlg-seria-programy): program wybierany tu, w szczegółach.
const PROGRAMY = [
  { wartosc: 'indesign', nazwa: 'InDesign / Affinity Publisher', opis: 'seriaProgramyOkno.opisIndesign' },
  { wartosc: 'scribus', nazwa: 'Scribus (ScribusGenerator)', opis: 'seriaProgramyOkno.opisScribus' },
  { wartosc: 'word', nazwa: 'Word / Publisher', opis: 'seriaProgramyOkno.opisWord' },
];

const ZAKRES = { projekt: 'eksport.zakresProjekt', strona: 'eksport.zakresStrona', wybor: 'eksport.zakresWybor' } as const;

export function OknoEksportu({ akcje }: { akcje: AkcjeEksportu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const f = s.formaty.find((x) => x.id === s.wybrany) || s.formaty[0];
  const z = s.zakres;
  // Jak w oknie PDF: uwaga (zły numer, brak sekcji) ostrzega, a eksport blokuje tylko pusty zakres.
  const uwaga = z.tryb === 'strony' ? akcje.uwagaStron(z.strony, z.ileStron) || '' : z.tryb === 'sekcje' && !z.wybrane.length ? t('eksport.zakresBezSekcji') : '';
  const zakresZly = Boolean(f.wyborZakresu && !z.ile);
  const pdf = f.id === 'pdf';
  const druk = f.id === 'drukuj';
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="eksport-tytul">{t('eksport.tytul')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('eksport.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className={`lista-szczegoly z-lista okno-eksportu${s.szczegoly ? ' ls-widok-szczegoly' : ''}`}>
        <div className="ls-kolumna-listy">
          {s.grupy.map((g) => (
            <div key={g.id} className="grupa-eksportu">
              <h3 className="ls-tytul-listy">{t(g.nazwa)}</h3>
              <ul className="ls-lista lista-linkow lista-formatow" data-grupa={g.id}>
                {s.formaty.filter((x) => x.grupa === g.id).map((x) => (
                  <li key={x.id}>
                    <button type="button" className="link-wybor format-wybor" data-format={x.id} aria-current={x.id === f.id ? 'true' : undefined} onClick={() => akcje.wybierz(x.id)}>
                      <Ikona nazwa={x.ikona} /><span className="format-nazwa">{t(x.nazwa)}</span>{x.rozszerzenie && x.rozszerzenie !== t(x.nazwa) && <small className="format-plik">{x.rozszerzenie}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="ls-szczegoly">
          <div className="ls-naglowek">
            <button type="button" className="przycisk maly ls-wstecz" onClick={akcje.doListy}><Ikona nazwa="wstecz" />{t('eksport.wszystkie')}</button>
            <span className="ls-rodzaj">{t(s.grupy.find((g) => g.id === f.grupa)?.nazwa || '')}</span>
            <h3 className="ls-tytul" id="eksport-format">{t(f.nazwa)}</h3>
          </div>
          <p className="opis-formatu-eksportu">{t(f.opis)}</p>
          {/* Ustawienia PDF (js/okno-pdf.js) – pojemnik zawsze na tym samym miejscu, schowany przy innych formatach. */}
          <div id="eksport-pdf" className="ustawienia-wbudowane" hidden={!pdf} />
          <div id="eksport-druk" className="ustawienia-wbudowane" hidden={!druk} />
          {f.ustawienia === 'obrazy' && (
            <div className="zakres-eksportu" id="eksport-ustawienia-obrazow">
              <div className="pole" id="eksport-pole-rodzaj"><span>{t('obrazyStron.format')}</span>
                <Lista etykieta={t('obrazyStron.format')} wartosc={s.obrazy.format} onZmiana={(format) => akcje.ustawObrazy({ format })} opcje={[
                  { wartosc: 'png', tekst: t('obrazyStron.png') }, { wartosc: 'jpg', tekst: t('obrazyStron.jpg') },
                ]} />
              </div>
              <div className="pole" id="eksport-pole-dpi"><span>{t('obrazyStron.rozdzielczosc')}</span>
                <Lista etykieta={t('obrazyStron.rozdzielczosc')} wartosc={s.obrazy.dpi} onZmiana={(dpi) => akcje.ustawObrazy({ dpi })} opcje={[
                  { wartosc: '96', tekst: t('obrazyStron.dpi96') }, { wartosc: '150', tekst: t('obrazyStron.dpi150') }, { wartosc: '300', tekst: t('obrazyStron.dpi300') },
                ]} />
              </div>
              <label className="przelacznik"><input type="checkbox" name="spad" checked={s.obrazy.spad} onChange={(e) => akcje.ustawObrazy({ spad: e.target.checked })} /><span>{t('obrazyStron.spad')}</span></label>
            </div>
          )}
          {f.ustawienia === 'program' && (
            <fieldset className="grupa-pol" id="seria-programy-lista"><legend>{t('eksport.seriaProgram')}</legend>
              {PROGRAMY.map((p) => (
                <label key={p.wartosc} className="karta-typu">
                  <input type="radio" name="program" value={p.wartosc} checked={s.program === p.wartosc} onChange={() => akcje.ustawProgram(p.wartosc)} />
                  <span><strong>{p.nazwa}</strong><small>{t(p.opis)}</small></span>
                </label>
              ))}
            </fieldset>
          )}
          {f.wyborZakresu && (
            <div className="zakres-eksportu" id="eksport-zakres">
              <div className="pole" id="eksport-pole-zakres"><span>{t('eksport.zakresPole')}</span>
                <Lista etykieta={t('eksport.zakresPole')} wartosc={z.tryb} onZmiana={akcje.ustawZakres} opcje={[
                  { wartosc: 'wszystko', tekst: t('eksport.zakresCaly') },
                  ...(z.sekcje.length > 1 || z.tryb === 'sekcje' ? [{ wartosc: 'sekcje', tekst: t('eksport.zakresSekcje') }] : []),
                  { wartosc: 'strony', tekst: t('eksport.zakresStronyOpcja') },
                ]} />
              </div>
              {z.tryb === 'sekcje' && (
                <fieldset className="lista-sekcji-eksportu" id="eksport-sekcje"><legend>{t('eksport.sekcje')}</legend>
                  {z.sekcje.map((x) => (
                    <label key={x.id} className="przelacznik"><input type="checkbox" name="sekcje_eksportu" value={x.id} checked={z.wybrane.includes(x.id)} onChange={(e) => akcje.przelaczSekcje(x.id, e.target.checked)} /><span>{t('eksport.sekcja', { nazwa: x.nazwa, n: x.ile })}</span></label>
                  ))}
                </fieldset>
              )}
              {z.tryb === 'strony' && (
                <label className="pole" id="eksport-pole-strony"><span>{t('eksport.strony')}</span>
                  <input name="strony" type="text" autoComplete="off" placeholder={t('eksport.stronyPrzyklad')} value={z.strony} aria-invalid={uwaga ? true : undefined} onChange={(e) => akcje.ustawStrony(e.target.value)} />
                  <small className="ciche">{t('oknaEksportu.numeryPodpowiedz')} {t('oknaEksportu.numeryWCalymWydruku')}</small>
                </label>
              )}
              {uwaga && <p className="uwaga-zakresu" id="eksport-uwaga" role="alert">{uwaga}</p>}
            </div>
          )}
          {!f.wbudowane && <dl className="fakty-eksportu">
            <dt>{t('eksport.zakres')}</dt><dd id="eksport-obejmuje">{f.wyborZakresu ? (z.ile ? t('eksport.zakresStron', { n: z.ile }) : '–') : t(ZAKRES[f.zakres])}</dd>
            <dt>{t('eksport.plik')}</dt><dd>{f.rozszerzenie || t('eksport.plikBezPliku')}</dd>
          </dl>}
          {f.wyborZakresu && <p className="ciche">{t('eksport.zakresPamiec')}</p>}
        </div>
      </div>
      {/* Przyciski zawsze w stopce na samym dole okna (na wąskim ekranie tylko w widoku szczegółów – components.css). */}
      <div className="przyciski-dialogu">
        <span className="odstep" />
        <Przycisk id={pdf ? 'pdf-anuluj' : undefined} onClick={akcje.zamknij}>{pdf && s.pdf.trwa ? t('oknoPdf.przerwij') : t('eksport.anuluj')}</Przycisk>
        {druk ? <>
          <Przycisk id="druk-pobierz" ikona="pobierz" disabled={!s.druk.gotowy || s.druk.trwa} onClick={akcje.pobierzDruk}>{t('drukPobierz.pobierzPdfDoDruku')}</Przycisk>
          <Przycisk rodzaj="glowny" id="druk-drukuj" ikona="drukarka" disabled={!s.druk.gotowy || s.druk.trwa} onClick={akcje.eksportuj}>{t('drukDrukuj.drukuj')}</Przycisk>
        </> : (
          <Przycisk rodzaj="glowny" id={pdf ? 'pdf-eksportuj' : 'eksport-wykonaj'} ikona={f.dalej ? undefined : 'pobierz'} disabled={pdf ? !s.pdf.gotowy || s.pdf.wylaczony : zakresZly} onClick={akcje.eksportuj}>{t(f.dalej ? 'eksport.dalej' : 'eksport.eksportuj')}</Przycisk>
        )}
      </div>
    </div>
  );
}
