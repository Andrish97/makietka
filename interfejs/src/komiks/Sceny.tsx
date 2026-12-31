// Sceny i kadry w studiu komiksu (docs/PLAN-KOMIKS-AI-2.md): lista scen po lewej, po prawej rysunek sceny z ramkami
// kadrów-wycinków. Ramkę przesuwa się palcem albo myszą, róg ramki ją powiększa (proporcja kadru zostaje); po puszczeniu
// kadr wycina się jeszcze raz, bez AI i bez kosztu. Kadr z innym kątem, pozą albo miną rysuje AI osobno.
// Dane i czynności: js/app/komiks-sceny.js (akcjeScen) – React tylko rysuje.
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ZdarzenieWskaznika } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { ListaSzczegoly } from '../komponenty/ListaSzczegoly';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface Wycinek { x: number; y: number; w: number; h: number }
export interface KadrSceny {
  ref: string; strona: number; kadr: number; ujecie: string; ksztalt: string; opis: string; postacie: string[];
  osobny: boolean; idObrazu: string | null; adresObrazu: string | null; wycinek: Wycinek | null; rysowanyOsobno: boolean;
  jakosc: { dpi: number; ocena: 'dobrze' | 'slabo' | 'za-malo' } | null;
  wyostrzony: boolean;
  skala: number;
  kosztWyostrzenia: string | null;
  sposob: 'wycinek' | 'rysunek';
  powod: string;
  kosztRysunku: string;
}
export interface Scena {
  klucz: string; strona: number; miejsce: string; idSceny: string | null; adres: string | null;
  obraz: { szer: number; wys: number } | null; kadry: KadrSceny[]; koszt: string;
}
export interface StanScen { sceny: Scena[]; rysuje: string | null; blad: string; wlaczone: boolean }
export interface AkcjeScen {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanScen;
  wlacz: () => void;
  rysujScene: (klucz: string, opcje?: { odNowa?: boolean }) => void;
  ustawWycinek: (ref: string, w: Wycinek) => void;
  narysujOsobno: (ref: string) => void;
  wrocDoWycinka: (ref: string) => void;
  wyostrz: (ref: string) => void;
  ustawSposob: (ref: string, wybor: 'wycinek' | 'rysunek' | null) => void;
}

export const proporcja = (k: string) => { const [a, b] = k.split(':').map(Number); return a > 0 && b > 0 ? a / b : 4 / 3; };
const ogr = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Ramki wycinków na rysunku sceny. Przesuwanie i powiększanie liczone w częściach obrazu; proporcja ramki w pikselach
// = proporcja kadru.
export function RysunekSceny({ scena, wybrany, onWybierz, onZmien }: {
  scena: Scena; wybrany: string | null; onWybierz: (ref: string) => void; onZmien: (ref: string, w: Wycinek) => void;
}) {
  const pole = useRef<HTMLDivElement>(null);
  const [roboczy, ustawRoboczy] = useState<{ ref: string; w: Wycinek } | null>(null);
  const ruch = useRef<{ ref: string; tryb: 'przesun' | 'rog'; x: number; y: number; start: Wycinek; a: number } | null>(null);
  const ia = scena.obraz ? scena.obraz.szer / scena.obraz.wys : 16 / 9;

  const zacznij = (e: ZdarzenieWskaznika, k: KadrSceny, tryb: 'przesun' | 'rog') => {
    if (!k.wycinek) return;
    e.preventDefault(); e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    onWybierz(k.ref);
    ruch.current = { ref: k.ref, tryb, x: e.clientX, y: e.clientY, start: k.wycinek, a: proporcja(k.ksztalt) };
    ustawRoboczy({ ref: k.ref, w: k.wycinek });
  };
  const przesun = (e: ZdarzenieWskaznika) => {
    const r = ruch.current; const el = pole.current;
    if (!r || !el) return;
    const b = el.getBoundingClientRect();
    const dx = (e.clientX - r.x) / b.width; const dy = (e.clientY - r.y) / b.height;
    const s = r.start;
    let w: Wycinek;
    if (r.tryb === 'przesun') w = { ...s, x: ogr(s.x + dx, 0, 1 - s.w), y: ogr(s.y + dy, 0, 1 - s.h) };
    else {
      // róg: szerokość z ruchu, wysokość z proporcji kadru; nie mniej niż 8% obrazu i nie poza obraz
      let nw = ogr(s.w + dx, 0.08, 1 - s.x);
      let nh = nw * ia / r.a;
      if (s.y + nh > 1) { nh = 1 - s.y; nw = nh * r.a / ia; }
      w = { ...s, w: nw, h: nh };
    }
    ustawRoboczy({ ref: r.ref, w });
  };
  const skoncz = () => {
    const r = ruch.current; ruch.current = null;
    if (r && roboczy && roboczy.ref === r.ref) {
      const s = r.start; const w = roboczy.w;
      if (Math.abs(w.x - s.x) + Math.abs(w.y - s.y) + Math.abs(w.w - s.w) > 0.002) onZmien(r.ref, w);
    }
    ustawRoboczy(null);
  };
  const proc = (v: number) => `${(v * 100).toFixed(3)}%`;
  return (
    <div className="rysunek-sceny" ref={pole} style={{ aspectRatio: String(ia) }} onPointerMove={przesun} onPointerUp={skoncz} onPointerCancel={skoncz}>
      <img src={scena.adres || ''} alt={t('komiksSceny.rysunekSceny')} draggable={false} />
      {scena.kadry.map((k, i) => {
        const w = roboczy?.ref === k.ref ? roboczy.w : k.wycinek;
        if (!w) return null;
        return (
          <div key={k.ref} className={`ramka-wycinka${k.ref === wybrany ? ' wybrana' : ''}`} data-ref={k.ref}
            style={{ left: proc(w.x), top: proc(w.y), width: proc(w.w), height: proc(w.h) }}
            onPointerDown={(e) => zacznij(e, k, 'przesun')} role="button" tabIndex={0}
            aria-label={t('komiksSceny.ramkaKadru', { nr: i + 1 })} onFocus={() => onWybierz(k.ref)}>
            <span className="nr-wycinka" aria-hidden="true">{i + 1}</span>
            <span className="rog-wycinka" onPointerDown={(e) => zacznij(e, k, 'rog')} aria-hidden="true" />
          </div>
        );
      })}
    </div>
  );
}

export const OCENY: Record<string, string> = { dobrze: 'komiksSceny.pikseleDobrze', slabo: 'komiksSceny.pikseleSlabo', 'za-malo': 'komiksSceny.pikseleZaMalo' };

function WierszKadru({ k, nr, wybrany, zajety, akcje, onWybierz }: {
  k: KadrSceny; nr: number; wybrany: boolean; zajety: boolean; akcje: AkcjeScen; onWybierz: () => void;
}) {
  const zrodlo = k.wycinek ? t('komiksSceny.zrodloWycinek') : k.rysowanyOsobno ? t('komiksSceny.zrodloOsobno') : t('komiksSceny.zrodloBrak');
  return (
    <li className={`kadr-sceny${wybrany ? ' wybrany' : ''}`} data-ref={k.ref}>
      <button type="button" className="miniatura-wycinka" onClick={onWybierz} aria-label={t('komiksSceny.ramkaKadru', { nr })} style={{ aspectRatio: String(proporcja(k.ksztalt)) }}>
        {k.adresObrazu ? <img src={k.adresObrazu} alt="" /> : <span className="bez-obrazu" aria-hidden="true">{nr}</span>}
      </button>
      <div className="opis-kadru-sceny">
        <strong>{t('komiksSceny.kadr', { nr, strona: k.strona, kadr: k.kadr })}{k.ujecie ? ` · ${k.ujecie}` : ''}</strong>
        {k.opis && <span className="ciche">{k.opis}</span>}
        <span className="znaczki-kadru">
          <span className={`znaczek-zrodla${k.wycinek ? ' wycinek' : ''}`}>{zrodlo}</span>
          {k.osobny && <span className="znaczek-zrodla">{t('komiksSceny.innyKat')}</span>}
          {k.jakosc && <span className={`znaczek-pikseli ${k.jakosc.ocena}`} title={t('komiksSceny.dpi', { dpi: k.jakosc.dpi })}>{t(OCENY[k.jakosc.ocena])}</span>}
          {k.wyostrzony && <span className="znaczek-zrodla wycinek">{t('komiksSceny.wyostrzony')}</span>}
        </span>
        {k.skala > 1 && <span className="uwaga-wyostrzenia">{t('komiksSceny.wyostrzOpis', { dpi: k.jakosc?.dpi ?? 0 })}</span>}
      </div>
      <div className="przyciski-kadru-sceny">
        {k.skala > 1 && (
          <Przycisk maly ikona="iskry" disabled={zajety} data-akcja-sceny="wyostrz" title={t('komiksSceny.wyostrzKoszt', { zl: k.kosztWyostrzenia || '' })} onClick={() => akcje.wyostrz(k.ref)}>
            {zajety && akcje.stan().rysuje === k.ref ? t('aiObraz.trwa') : t('komiksSceny.wyostrz')}
          </Przycisk>
        )}
        {!k.osobny && k.rysowanyOsobno && <Przycisk maly disabled={zajety} onClick={() => akcje.wrocDoWycinka(k.ref)}>{t('komiksSceny.wrocDoWycinka')}</Przycisk>}
        <Przycisk maly ikona="iskry" disabled={zajety} onClick={() => akcje.narysujOsobno(k.ref)}>{t(k.idObrazu && !k.wycinek ? 'komiksSceny.narysujJeszczeRaz' : 'komiksSceny.narysujOsobno')}</Przycisk>
      </div>
    </li>
  );
}

export function ScenyKomiksu({ akcje }: { akcje: AkcjeScen }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const [wybrana, ustawWybrana] = useState<string | null>(null);
  const [kadr, ustawKadr] = useState<string | null>(null);
  const scena = s.sceny.find((x) => x.klucz === wybrana) || s.sceny[0] || null;
  useEffect(() => { if (!wybrana && s.sceny[0]) ustawWybrana(s.sceny[0].klucz); }, [wybrana, s.sceny]);
  const zajety = Boolean(s.rysuje);

  if (!s.wlaczone) {
    return (
      <div className="sceny-komiksu wylaczone">
        <p>{t('komiksSceny.wylaczoneOpis')}</p>
        <Przycisk rodzaj="glowny" onClick={akcje.wlacz}>{t('komiksSceny.wlacz')}</Przycisk>
      </div>
    );
  }
  if (!s.sceny.length) return <p className="ciche sceny-komiksu">{t('komiksSceny.brakScen')}</p>;

  const pozycje = s.sceny.map((x) => ({
    id: x.klucz,
    tytul: x.miejsce ? t('komiksSceny.scenaMiejsce', { strona: x.strona, miejsce: x.miejsce }) : t('komiksSceny.scena', { strona: x.strona }),
    opis: [t('komiksSceny.ileKadrow', { n: x.kadry.length }), x.idSceny ? t('komiksSceny.narysowana') : t('komiksSceny.nienarysowana')],
  }));
  return (
    <div className="sceny-komiksu">
      <ListaSzczegoly tytulListy={t('komiksSceny.sceny')} pozycje={pozycje} wybrana={scena?.klucz ?? null} onWybierz={ustawWybrana}
        rodzaj={t('komiksSceny.scenaRodzaj')} tytul={scena ? pozycje.find((x) => x.id === scena.klucz)?.tytul : ''} wstecz={t('komiksSceny.wszystkieSceny')}
        przyciski={scena && (
          <>
            {s.blad && <p className="blad-sceny" role="alert">{s.blad}</p>}
            {scena.idSceny
              ? <Przycisk ikona="iskry" disabled={zajety} onClick={() => akcje.rysujScene(scena.klucz, { odNowa: true })}>{t('komiksSceny.rysujJeszczeRaz')}</Przycisk>
              : <Przycisk rodzaj="glowny" ikona="iskry" disabled={zajety} onClick={() => akcje.rysujScene(scena.klucz)}>{t('komiksSceny.rysujScene', { koszt: scena.koszt })}</Przycisk>}
          </>
        )}>
        {scena && (
          <div className="szczegoly-sceny" aria-busy={zajety || undefined}>
            {scena.idSceny && scena.adres
              ? <RysunekSceny scena={scena} wybrany={kadr} onWybierz={ustawKadr} onZmien={akcje.ustawWycinek} />
              : <p className="ciche opis-sceny">{t('komiksSceny.jakDziala')}</p>}
            {scena.idSceny && <p className="ciche podpowiedz-sceny">{t('komiksSceny.podpowiedzRamki')}</p>}
            {zajety && <p className="stan-sceny" role="status">{t('komiksSceny.trwa')}</p>}
            <ol className="kadry-sceny">
              {scena.kadry.map((k, i) => <WierszKadru key={k.ref} k={k} nr={i + 1} wybrany={k.ref === kadr} zajety={zajety} akcje={akcje} onWybierz={() => ustawKadr(k.ref)} />)}
            </ol>
          </div>
        )}
      </ListaSzczegoly>
    </div>
  );
}
