// Galeria „Gotowe sekcje” (#dlg-gotowe-sekcje, #166) – ta sama galeria pokazuje też szablony całych projektów
// w oknie „Nowy projekt” (#208; js/app/gotowe-sekcje-okno.js przenosi wtedy pojemnik .gotowe do tamtego okna).
// Karty z miniaturami, kategorie i szukanie; szczegóły szablonu z podglądem, pytaniami (rok, liczba stron), kolorami
// i wstawieniem. Budowa próbna, miniatury i wstawianie – gotowe-sekcje-okno.js; tu tylko rysowanie. Nazwy i opisy
// szablonów są w modułach danych po polsku i idą przez t() (słownik zna je jako polskie napisy).
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista } from '../komponenty/Lista';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
const bezOgonkow = (s: string) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');

export interface KartaGotowego { id: string; nazwa: string; opis: string; slowa?: string; kategoria: string; dane?: boolean; svg: string }
export interface Miniatura { url: string; stron: number; sekcji: number }
export interface PytanieGotowego { klucz: string; etykieta: string; typ?: string; opcje?: [string, string | (() => string)][]; min?: number; max?: number }
export interface SzczegolGotowego {
  id: string; nazwa: string; opis: string; dane?: boolean; pytania: PytanieGotowego[]; format?: [number, number]; paletaSzablonu: string;
}
export interface PodsumowanieGotowego { stron: number; szer: number; wys: number; sekcje?: string[] }
export interface StanGotowych {
  projekty: boolean; karty: KartaGotowego[]; kategorie: { id: string; nazwa: string }[]; miniatury: Record<string, Miniatura>;
  kategoria: string; zapytanie: string; szczegol: SzczegolGotowego | null; odpowiedzi: Record<string, string | number>;
  paleta: string; palety: { id: string; nazwa: string }[]; maMarke: boolean; wlasnyFormat: boolean; formatCelu: { szerokosc_mm: number; wysokosc_mm: number } | null;
  podglad: string[]; trwaPodglad: boolean; bladPodgladu: string; podsumowanie: PodsumowanieGotowego | null; trwa: boolean; nr: number;
}
export interface AkcjeGotowych {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanGotowych;
  ustaw: (z: Partial<StanGotowych>) => void;
  obserwuj: (el: HTMLElement | null) => void;
  pokaz: (id: string) => void;
  doGalerii: () => void;
  odpowiedz: (klucz: string, wartosc: string | number) => void;
  wstaw: () => void;
  zamknij: () => void;
}

const stron = (n: number) => t('gotowe.stron', { n });

export function Gotowe({ akcje: a }: { akcje: AkcjeGotowych }) {
  useJezyk();
  const s = useSyncExternalStore(a.sluchaj, a.stan);
  const wstaw = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (s.szczegol) wstaw.current?.focus(); }, [s.szczegol?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const slowa = bezOgonkow(s.zapytanie).split(/\s+/).filter(Boolean);
  const widoczna = (k: KartaGotowego) => !(s.kategoria && k.kategoria !== s.kategoria)
    && slowa.every((x) => bezOgonkow(`${t(k.nazwa)} ${k.nazwa} ${k.slowa ?? ''} ${t(k.opis)}`).includes(x));
  const sz = s.szczegol;
  const p = s.podsumowanie;
  const opcjePalet = [
    ...(s.maMarke ? [{ wartosc: 'marka', tekst: t('gotoweSekcjeOkno.koloryMarki') }] : []),
    { wartosc: '', tekst: t('gotoweSekcjeOkno.kolorySzablonu', { x: sz ? t(s.palety.find((x) => x.id === sz.paletaSzablonu)?.nazwa ?? '') || t('gotoweSekcjeOkno.domyslne') : t('gotoweSekcjeOkno.domyslne') }) },
    ...s.palety.map((x) => ({ wartosc: x.id, tekst: t(x.nazwa) })),
  ];
  return (
    <>
      <div className="naglowek-dialogu">
        <h2 id="gotowe-tytul">{t('gotoweTytul.gotoweSekcje')}</h2>
        <button type="button" className="przycisk-ikona x-okna" id="gotowe-zamknij" aria-label={t('gotoweZamknij.zamknij')} onClick={a.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className="gotowe-galeria" id="gotowe-galeria" hidden={Boolean(sz)}>
        <p className="ciche gotowe-wstep">{t(s.projekty ? 'gotoweSekcjeOkno.szablonyCalychProjektowOd' : 'gotoweSekcjeOkno.caleGotoweDokumentyKalendarze')}</p>
        <label className="szukaj-w-bibliotece"><Ikona nazwa="szukaj" rozmiar={16} />
          <input type="search" id="gotowe-szukaj" value={s.zapytanie} placeholder={t(s.projekty ? 'gotoweSekcjeOkno.szukajKsiazkaPlanerKalendarz' : 'gotoweSekcjeOkno.szukajKalendarzDyplomMenu')}
            aria-label={t('gotowe.szukajSzablonu')} onChange={(e) => a.ustaw({ zapytanie: e.target.value })} />
        </label>
        <div className="kategorie-biblioteki" id="gotowe-kategorie" role="toolbar" aria-label={t('gotoweKategorie.rodzaje')}>
          {[{ id: '', nazwa: 'Wszystkie' }, ...s.kategorie].map((k) => (
            <button key={k.id} type="button" className="chip-biblioteki" data-kategoria={k.id} aria-pressed={k.id === s.kategoria} onClick={() => a.ustaw({ kategoria: k.id })}><span>{t(k.nazwa)}</span></button>
          ))}
        </div>
        <div className="gotowe-lista" id="gotowe-lista" data-rodzaj={s.projekty ? 'projekty' : 'sekcje'}>
          {s.karty.map((k) => {
            const m = s.miniatury[k.id];
            return (
              <button key={`${s.projekty}-${k.id}`} ref={m ? undefined : a.obserwuj} type="button" className="karta-szablonu" data-id={k.id} data-kategoria={k.kategoria} hidden={!widoczna(k)} onClick={() => a.pokaz(k.id)}>
                {m
                  ? <span className="miniatura-szablonu gotowa"><img src={m.url} alt="" /></span>
                  : <span className="miniatura-szablonu" dangerouslySetInnerHTML={{ __html: k.svg }} />}
                <strong>{t(k.nazwa)}</strong><small>{t(k.opis)}</small>
                {k.dane && <span className="plakietka-danych">{t('gotowe.zDanymi')}</span>}
                {m && <span className="meta-szablonu">{s.projekty ? `${t('gotowe.sekcji', { n: m.sekcji })} · ${stron(m.stron)}` : stron(m.stron)}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="gotowe-szczegoly" id="gotowe-szczegoly" data-id={sz?.id} hidden={!sz}>
        {sz && (
          <>
            <button type="button" className="przycisk przezroczysty gotowe-wroc" id="gotowe-wroc" onClick={a.doGalerii}><Ikona nazwa="wstecz" rozmiar={16} />{t('gotoweWroc.wszystkieSzablony')}</button>
            <h3 id="gotowe-nazwa">{t(sz.nazwa)}</h3>
            <p className="ciche" id="gotowe-opis">{t(sz.opis)}</p>
            <div className="gotowe-podglad" id="gotowe-podglad" aria-label={t('gotowePodglad.podgladPierwszychStron')} aria-busy={s.trwaPodglad || undefined}>
              {s.bladPodgladu ? <p className="ciche">{t('gotowe.bladPodgladu', { blad: s.bladPodgladu })}</p> : s.podglad.map((u, i) => <img key={i} src={u} alt="" />)}
            </div>
            <p className="ciche gotowe-podsumowanie" id="gotowe-podsumowanie">
              {p && (p.sekcje
                ? t('gotoweSekcjeOkno.razemMm', { join: p.sekcje.join(' · '), stronSlowo: stron(p.stron), round: p.szer, round2: p.wys })
                : `${stron(p.stron)} · ${p.szer} × ${p.wys} mm${sz.dane ? ` · ${t('gotowe.stronyZTabeli')}` : ''}`)}
            </p>
            <div className="gotowe-ustawienia">
              <div className="rzad" id="gotowe-pytania">
                {sz.pytania.map((q) => (q.typ === 'wybor'
                  ? (
                    <div key={q.klucz} className="pole" id={`gotowe-pytanie-${q.klucz}`}><span>{t(q.etykieta)}</span>
                      <Lista etykieta={t(q.etykieta)} wartosc={String(s.odpowiedzi[q.klucz] ?? '')} onZmiana={(v) => a.odpowiedz(q.klucz, v)} opcje={(q.opcje ?? []).map(([v, n]) => ({ wartosc: v, tekst: typeof n === 'function' ? n() : t(n) }))} />
                    </div>
                  ) : (
                    <label key={q.klucz} className="pole waskie"><span>{t(q.etykieta)}</span>
                      <input name={q.klucz} type="number" min={q.min} max={q.max} step={1} inputMode="numeric" value={String(s.odpowiedzi[q.klucz] ?? '')} onChange={(e) => a.odpowiedz(q.klucz, Number(e.target.value))} />
                    </label>
                  )))}
              </div>
              <div className="pole" id="gotowe-pole-paleta"><span>{t('gotoweSzczegoly.kolory')}</span>
                <Lista etykieta={t('gotoweSzczegoly.kolory')} wartosc={s.paleta} onZmiana={(paleta) => a.ustaw({ paleta })} opcje={opcjePalet} />
              </div>
              {sz.format && !s.projekty && (
                <label className="przelacznik szeroki" id="gotowe-format-pole">
                  <input type="checkbox" id="gotowe-wlasny-format" checked={s.wlasnyFormat} onChange={(e) => a.ustaw({ wlasnyFormat: e.target.checked })} />
                  <span id="gotowe-format-opis">{t('gotoweSekcjeOkno.formatSzablonuMm', { x: sz.format[0], x2: sz.format[1], x3: s.formatCelu ? t('gotoweSekcjeOkno.bezZaznaczeniaFormatSekcji', s.formatCelu) : '' })}</span>
                </label>
              )}
            </div>
            <div className="przyciski-dialogu">
              <button ref={wstaw} type="button" className="przycisk glowny" id="gotowe-wstaw" disabled={s.trwa} onClick={a.wstaw}>{t(s.projekty ? 'gotoweSekcjeOkno.utworzProjektZTym' : 'gotoweSekcjeOkno.wstawJakoNowaSekcje')}</button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
