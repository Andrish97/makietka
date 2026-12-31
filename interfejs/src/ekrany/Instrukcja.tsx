// Instrukcja – podręcznik na cały ekran (okno #dlg-instrukcja): pasek „Wróć”, spis (części → rozdziały →
// podrozdziały) z wyszukiwaniem, treść rozdziału i stopka Poprzedni / Następny. Okno <dialog> zostaje w index.html.
// Treść (HTML rozdziałów, tabele pól i skrótów, zrzuty wg motywu i języka) i otwieranie są w js/instrukcja.js
// (klasa Instrukcja: stan, sluchaj, html…); kliknięcia w treści (odnośniki, kopiowanie, powiększenie) też tam.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Sekcja { id: string; tytul: string }
interface Rozdzial { nr: string; tytul: string; czesc: string; sekcje: Sekcja[] }
interface Czesc { nr: string; tytul: string; ikona: string; rozdzialy: string[] }
export interface StanInstrukcji {
  indeks: number; sekcja: string | null; skok: number; przewin: boolean; spisOtwarty: boolean; zapytanie: string;
  lupa: { src: string; alt: string } | null; wersja: number;
}
export interface SterInstrukcji {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanInstrukcji;
  ustaw: (z: Partial<StanInstrukcji>) => void;
  dane: () => { czesci: Czesc[]; rozdzialy: Rozdzial[]; teksty: string[][] };
  /** HTML strony głównej (-1) albo rozdziału. */
  html: (i: number) => string;
  /** Po wstawieniu treści: ikony (data-ikona) w treści. */
  poRysowaniu: (el: HTMLElement) => void;
  przewinDo: (tresc: HTMLElement, el: HTMLElement) => void;
  pokaz: (i: number) => void;
}

const idSekcji = (id: string) => `s-${String(id).replace(/\./g, '-')}`;

// Przewija tylko spis (scrollIntoView przesunąłby też okno, gdy spis jest schowaną zasłonką).
function przewinSpis(spis: HTMLElement | null, el: Element | null, naSrodek = false) {
  if (!spis || !el) return;
  const s = spis.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (naSrodek) spis.scrollTop += r.top - s.top - s.height / 2 + r.height / 2;
  else if (r.top < s.top) spis.scrollTop += r.top - s.top - 8;
  else if (r.bottom > s.bottom) spis.scrollTop += Math.min(r.bottom - s.bottom + 8, r.top - s.top - 8);
}

export function OknoInstrukcji({ ster }: { ster: SterInstrukcji }) {
  useJezyk();
  const stan = useSyncExternalStore(ster.sluchaj, ster.stan);
  const { czesci, rozdzialy, teksty } = ster.dane();
  const r = rozdzialy[stan.indeks];
  const tresc = useRef<HTMLElement>(null);
  const spis = useRef<HTMLElement>(null);
  const html = ster.html(stan.indeks);

  // Wyszukiwanie: rozdziały i podrozdziały, w których są wszystkie słowa.
  const slowa = stan.zapytanie.toLowerCase().split(/\s+/).filter(Boolean);
  const szukanie = slowa.length > 0;
  const rozdzialNr = (nr: string) => rozdzialy.findIndex((x) => x.nr === nr);
  const trafienia = (i: number) => {
    const sekcje = rozdzialy[i].sekcje.map((_, j) => slowa.every((s) => teksty[i]?.[j]?.includes(s)));
    const tytul = slowa.every((s) => rozdzialy[i].tytul.toLowerCase().includes(s));
    const ile = sekcje.filter(Boolean).length;
    return { sekcje: tytul && !ile ? sekcje.map(() => true) : sekcje, widac: ile > 0 || tytul, trafiony: ile > 0 };
  };

  // Otwarte części spisu: przy czytaniu – część bieżącego rozdziału; przy szukaniu – części z trafieniami.
  const czescBiezaca = r ? czesci.find((c) => c.rozdzialy.includes(r.nr))?.nr : undefined;
  const [otwarte, ustawOtwarte] = useState<Set<string>>(() => new Set(czescBiezaca ? [czescBiezaca] : []));
  const [dla, ustawDla] = useState(`${stan.indeks}|${stan.zapytanie}`);
  if (dla !== `${stan.indeks}|${stan.zapytanie}`) {
    ustawDla(`${stan.indeks}|${stan.zapytanie}`);
    if (szukanie) ustawOtwarte(new Set(czesci.filter((c) => c.rozdzialy.some((nr) => trafienia(rozdzialNr(nr)).widac)).map((c) => c.nr)));
    else ustawOtwarte(new Set(czescBiezaca ? [czescBiezaca] : []));
  }
  const przelaczCzesc = (nr: string) => ustawOtwarte((o) => { const n = new Set(o); if (n.has(nr)) n.delete(nr); else n.add(nr); return n; });

  // Nowa treść: ikony, potem przewinięcie (do podrozdziału, na górę albo zostaje, np. po zmianie motywu).
  const gora = useRef(0);
  useLayoutEffect(() => {
    const el = tresc.current;
    if (!el) return;
    ster.poRysowaniu(el);
    if (stan.sekcja) {
      const cel = el.querySelector<HTMLElement>(`#${idSekcji(stan.sekcja)}`);
      if (cel) { ster.przewinDo(el, cel); cel.classList.add('wskazany'); setTimeout(() => cel.classList.remove('wskazany'), 1600); }
    } else el.scrollTop = stan.przewin ? 0 : gora.current;
    przewinSpis(spis.current, spis.current?.querySelector(`li[data-i="${stan.indeks}"]`) ?? null);
  }, [html, stan.skok]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = tresc.current;
    if (!el) return undefined;
    const zapisz = () => { gora.current = el.scrollTop; };
    el.addEventListener('scroll', zapisz, { passive: true });
    return () => el.removeEventListener('scroll', zapisz);
  }, []);
  // Spis jako zasłonka na wąskim ekranie: po otwarciu bieżący rozdział na środku.
  useEffect(() => {
    if (stan.spisOtwarty) przewinSpis(spis.current, spis.current?.querySelector('[aria-current="true"]') ?? null, true);
  }, [stan.spisOtwarty]);

  const ostatni = stan.indeks === rozdzialy.length - 1;
  return (
    <div className={`instrukcja${stan.spisOtwarty ? ' spis-otwarty' : ''}${szukanie ? ' szukanie' : ''}`}>
      <header className="instrukcja-gora">
        <button type="button" className="przycisk przezroczysty instrukcja-wroc" data-akcja="zamknij-instrukcje" data-ikona="wstecz" title={t('dlgInstrukcja.wrocEsc')}>
          <Ikona nazwa="wstecz" /><span>{t('dlgInstrukcja.wroc')}</span>
        </button>
        <div className="separator" />
        <span className="instrukcja-gora-tytul">{t('dlgInstrukcja.instrukcja')}</span>
      </header>
      <div className="instrukcja-pasek">
        <button type="button" className="instrukcja-wybor" id="instrukcja-wybor" aria-expanded={stan.spisOtwarty} aria-controls="instrukcja-spis"
          onClick={() => ster.ustaw({ spisOtwarty: !stan.spisOtwarty })}>
          <Ikona nazwa="strony" rozmiar={18} />
          <span className="instrukcja-wybor-tekst">
            <small className="instrukcja-wybor-czesc">{r ? r.czesc : t('instrukcja.instrukcja')}</small>
            <span className="instrukcja-wybor-tytul">{r ? `${r.nr}. ${r.tytul}` : t('instrukcja.spisTresci')}</span>
          </span>
          <Ikona nazwa="dalej" rozmiar={16} klasa="strzalka" />
        </button>
      </div>
      <div className="instrukcja-tlo-spisu" aria-hidden="true" onClick={() => ster.ustaw({ spisOtwarty: false })} />
      <nav className="instrukcja-spis" id="instrukcja-spis" aria-label={t('instrukcjaSpis.spisTresci')} ref={spis}>
        <div className="instrukcja-spis-gora">
          <h2 id="instrukcja-tytul"><a href="#" data-instrukcja-start>{t('instrukcjaTytul.instrukcja')}</a></h2>
          <button type="button" className="przycisk-ikona instrukcja-spis-zamknij" data-akcja="instrukcja-spis-zamknij" data-ikona="zamknij"
            aria-label={t('instrukcjaSpis.zamknijSpis')} onClick={() => ster.ustaw({ spisOtwarty: false })}><Ikona nazwa="zamknij" /></button>
        </div>
        <label className="instrukcja-szukaj">
          <Ikona nazwa="szukaj" rozmiar={16} />
          <input type="search" id="instrukcja-szukaj" placeholder={t('instrukcjaSzukaj.szukajWInstrukcji')} aria-label={t('instrukcjaSzukaj.szukajWInstrukcji')}
            autoComplete="off" spellCheck={false} value={stan.zapytanie} onChange={(e) => ster.ustaw({ zapytanie: e.target.value })} />
        </label>
        <ol id="instrukcja-rozdzialy" className="spis-czesci">
          {czesci.map((c) => {
            const lista = c.rozdzialy.map((nr) => ({ nr, i: rozdzialNr(nr) })).filter((x) => x.i >= 0);
            const wyniki = lista.map((x) => (szukanie ? trafienia(x.i) : null));
            const otwarta = otwarte.has(c.nr);
            return (
              <li key={c.nr} className={`czesc-spisu${otwarta ? ' otwarta' : ''}`} data-czesc={c.nr} hidden={szukanie && !wyniki.some((w) => w?.widac)}>
                <button type="button" className="czesc-przycisk" aria-expanded={otwarta} onClick={() => przelaczCzesc(c.nr)}>
                  <Ikona nazwa={c.ikona} rozmiar={16} /><span className="tytul">{c.tytul}</span><Ikona nazwa="dalej" rozmiar={14} klasa="strzalka" />
                </button>
                <ol className="rozdzialy-spisu">
                  {lista.map(({ nr, i }, k) => {
                    const w = wyniki[k];
                    const biezacy = i === stan.indeks;
                    return (
                      <li key={nr} data-i={i} className={[biezacy && 'otwarty', w?.trafiony && 'trafiony'].filter(Boolean).join(' ') || undefined} hidden={Boolean(w && !w.widac)}>
                        <button type="button" className="rozdzial-przycisk" data-cel={nr} aria-current={biezacy}><small>{nr}</small><span>{rozdzialy[i].tytul}</span></button>
                        <ol className="podrozdzialy-spisu">
                          {rozdzialy[i].sekcje.map((s, j) => (
                            <li key={s.id} data-sekcja={s.id} hidden={Boolean(w && !w.sekcje[j])}>
                              <button type="button" data-cel={s.id}><small>{s.id}</small><span>{s.tytul}</span></button>
                            </li>
                          ))}
                        </ol>
                      </li>
                    );
                  })}
                </ol>
              </li>
            );
          })}
        </ol>
      </nav>
      {/* Treść: HTML z js/instrukcja.js (podręcznik budowany z docs/instrukcja/*.md). */}
      <article className="instrukcja-tresc" id="instrukcja-tresc" tabIndex={-1} ref={tresc} dangerouslySetInnerHTML={{ __html: html }} />
      <div className="instrukcja-stopka" hidden={!r}>
        <button type="button" className="przycisk" id="instrukcja-wstecz" data-ikona="wstecz" disabled={stan.indeks < 0} onClick={() => ster.pokaz(stan.indeks - 1)}>
          <Ikona nazwa="wstecz" />{t('instrukcjaWstecz.poprzedni')}
        </button>
        <span className="ciche" id="instrukcja-numer">{r ? t('instrukcja.numerZ', { nr: stan.indeks + 1, razem: rozdzialy.length }) : ''}</span>
        <button type="button" className="przycisk glowny" id="instrukcja-dalej" onClick={() => ster.pokaz(ostatni ? -1 : stan.indeks + 1)}>
          {r && ostatni ? t('instrukcja.spisTresci') : t('instrukcja.nastepny')}
        </button>
      </div>
      {stan.lupa && (
        <div className="instrukcja-lupa" role="button" aria-label={t('instrukcja.zamknijPowiekszenie')} onClick={() => ster.ustaw({ lupa: null })}>
          <img src={stan.lupa.src} alt={stan.lupa.alt} />
        </div>
      )}
    </div>
  );
}
