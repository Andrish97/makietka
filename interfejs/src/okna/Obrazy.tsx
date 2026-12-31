// Okno „Obrazy projektu” (#dlg-obrazy): siatka obrazów z miniaturami, zaznaczanie (Ctrl, Shift, tryb zaznaczania
// i przytrzymanie na telefonie), kopiowanie nazw, menu ⋯ karty, paski powtórzeń i utraconych plików, tryb wyboru
// („Wstaw”/„Podmień”). Okno <dialog> zostaje w index.html. Pliki, miniatury i czynności są w js/app/obrazy-okno.js
// (akcjeObrazow), tu tylko wygląd. Klasy i identyfikatory jak w dawnym HTML – korzystają z nich style i testy.
import { useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { t as tJs } from '../../../js/jezyk.js';
import { zamknijMenu } from '../../../js/ui.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Obraz {
  id: string; nazwa: string; uzyty: boolean; uzycie: string; stan: 'utracony' | 'niepobrany' | null; rozmiar: string; pokaz: boolean;
  zaznaczony: boolean; miniatura: { url?: string; wymiary?: string; brak?: boolean } | null;
}
interface StanObrazow {
  wybor: { etykieta: string } | null; obrazy: Obraz[]; ileZaznaczonych: number; opisZaznaczenia: string; trybZaznaczania: boolean;
  nieuzywane: number; porzadek: string; braki: { opis: string; utracone: number; niepobrane: number } | null;
}
type Zdarzenie = { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean };
export interface AkcjeObrazow {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanObrazow;
  klik: (id: string, e: Zdarzenie) => void;
  przelacz: (id: string) => void;
  przytrzymaj: (id: string) => void;
  menuKontekstowe: (e: Event) => void;
  zatwierdz: (id?: string) => void;
  kopiuj: (id: string) => void;
  pokaz: (id: string) => void;
  zmienNazwe: (id: string) => void;
  podmien: (id: string) => void;
  usun: (id: string) => void;
  ponow: () => void;
  podmienEtykieta: (id: string) => string;
  trybZaznaczania: () => void;
  odznacz: () => void;
  kopiujZaznaczone: () => void;
  usunZaznaczone: () => void;
  usunNieuzywane: () => void;
  uporzadkuj: () => void;
  wgraj: () => void;
  wgrajBrakujace: () => void;
  zamknij: () => void;
}

function KartaObrazu({ o, wybor, akcje, otworzMenu }: { o: Obraz; wybor: boolean; akcje: AkcjeObrazow; otworzMenu: (b: HTMLButtonElement, id: string) => void }) {
  const przytrzymanie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(przytrzymanie.current);
  const klasy = [!o.uzyty && 'nieuzywany', o.stan, o.zaznaczony && 'zaznaczony', o.miniatura?.brak && 'brak'].filter(Boolean).join(' ');
  const wymiary = o.miniatura?.wymiary || (o.miniatura?.brak && !o.stan ? t('obrazyOkno.brakPlikuNaTym') : o.rozmiar);
  return (
    <li data-id={o.id} role="option" tabIndex={0} aria-selected={o.zaznaczony} className={klasy || undefined}
      onClick={(e: MouseEvent) => { if (!(e.target as Element).closest('button, label')) akcje.klik(o.id, e); }}
      onDoubleClick={(e: MouseEvent) => { if (wybor && !(e.target as Element).closest('.obraz-zaznacz')) akcje.zatwierdz(o.id); }}
      onKeyDown={(e: KeyboardEvent<HTMLLIElement>) => {
        if (e.target !== e.currentTarget || (e.key !== ' ' && e.key !== 'Enter')) return;
        e.preventDefault();
        if (e.key === 'Enter' && wybor) { akcje.zatwierdz(o.id); return; }
        akcje.klik(o.id, { ctrlKey: e.key === ' ' && !wybor, shiftKey: e.shiftKey });
      }}
      onPointerDown={(e: PointerEvent) => {
        if (wybor || e.pointerType === 'mouse' || (e.target as Element).closest('button, label')) return;
        stop();
        przytrzymanie.current = setTimeout(() => akcje.przytrzymaj(o.id), 500);
      }}
      onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}>
      <label className="obraz-zaznacz" onClick={(e) => { e.preventDefault(); akcje.przelacz(o.id); }}>
        <input type="checkbox" checked={o.zaznaczony} readOnly aria-label={t('obrazyOkno.zaznaczObraz')} />
      </label>
      <div className="obraz-miniatura">{o.miniatura?.url && <img alt={o.nazwa} decoding="async" src={o.miniatura.url} />}</div>
      <div className="obraz-opis">
        <button type="button" className="obraz-nazwa" data-rola="nazwa" title={t('obrazyOkno.zmienNazwe')} onClick={() => { if (!wybor) akcje.zmienNazwe(o.id); else akcje.klik(o.id, {}); }}>{o.nazwa}</button>
        <span className="obraz-wymiary">{wymiary}</span>
        <span className="obraz-uzycie">{o.uzycie}</span>
        {o.stan && (
          <span className="obraz-stan"><Ikona nazwa={o.stan === 'utracony' ? 'uwaga' : 'chmuraOff'} rozmiar={14} />{o.stan === 'utracony' ? t('obrazyOkno.plikUtracony') : t('obrazyOkno.plikNiepobrany')}</span>
        )}
      </div>
      {o.stan === 'utracony' && !wybor && <button type="button" className="przycisk maly obraz-przywroc" data-rola="przywroc" onClick={() => akcje.podmien(o.id)}><Ikona nazwa="wyslij" />{t('obrazyOkno.wgrajPonownie')}</button>}
      {o.stan === 'niepobrany' && !wybor && <button type="button" className="przycisk maly obraz-przywroc" data-rola="ponow" onClick={akcje.ponow}><Ikona nazwa="odswiez" />{t('obrazyOkno.sprobujPobrac')}</button>}
      <div className="obraz-akcje">
        <button type="button" className="przycisk-ikona" data-rola="kopiuj" title={t('obrazyOkno.kopiujNazwe')} aria-label={t('obrazyOkno.kopiujNazwe')} onClick={() => akcje.kopiuj(o.id)}><Ikona nazwa="kopiuj" /></button>
        {o.pokaz && <button type="button" className="przycisk-ikona" data-rola="pokaz" title={t('obrazyOkno.pokazNaStronie')} aria-label={t('obrazyOkno.pokazNaStronie')} onClick={() => akcje.pokaz(o.id)}><Ikona nazwa="oko" /></button>}
        <button type="button" className="przycisk-ikona obraz-wiecej" data-rola="wiecej" title={t('obrazyOkno.wiecej')} aria-label={t('obrazyOkno.wiecejDzialan')} aria-haspopup="menu" aria-expanded="false"
          onClick={(e) => otworzMenu(e.currentTarget, o.id)}><Ikona nazwa="wiecej" /></button>
      </div>
    </li>
  );
}

export function OknoObrazow({ akcje }: { akcje: AkcjeObrazow }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const menu = useRef<HTMLDivElement>(null);
  const [menuId, ustawMenuId] = useState<string | null>(null);
  const wybor = Boolean(s.wybor);
  const n = s.ileZaznaczonych;
  // Menu ⋯ karty (#103, #182): rzadsze działania. Jedno menu w oknie (okno jest modalne – menu w body byłoby pod
  // nim), ustawiane przy przycisku. Otwiera i zamyka je ten sam mechanizm co resztę menu (zamknijMenu w js/ui.js).
  const otworzMenu = (przycisk: HTMLButtonElement, id: string) => {
    const m = menu.current;
    if (!m || wybor) return;
    const bylo = !m.hidden && menuId === id;
    zamknijMenu();
    if (bylo) return;
    flushSync(() => ustawMenuId(id));
    m.hidden = false;
    const r = przycisk.getBoundingClientRect();
    const mr = m.getBoundingClientRect();
    m.style.left = `${Math.min(window.innerWidth - mr.width - 8, Math.max(8, r.right - mr.width))}px`;
    m.style.top = `${r.bottom + 4 + mr.height > window.innerHeight - 8 ? Math.max(8, r.top - 4 - mr.height) : r.bottom + 4}px`;
    przycisk.setAttribute('aria-expanded', 'true');
  };
  const zMenu = (f: (id: string) => void) => () => { zamknijMenu(); if (menuId) f(menuId); };
  return (
    <div className="formularz">
      <div className="naglowek-dialogu">
        <h2 id="obrazy-tytul"><span id="obrazy-tytul-tekst">{wybor ? t('obrazyOkno.wybierzObraz') : t('obrazyOkno.obrazyProjektu')}</span> <span className="licznik" id="obrazy-licznik">{s.obrazy.length}</span></h2>
        <button type="button" className="przycisk-ikona x-okna" id="obrazy-zamknij" aria-label={t('obrazyZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche" id="obrazy-opis">{t('obrazyOpis.wszystkieObrazyProjektuWstawione')}</p>
      <div className="obrazy-porzadek tylko-zarzadzanie" id="obrazy-porzadek" role="status" hidden={wybor || !s.porzadek}>
        <span id="obrazy-porzadek-opis">{s.porzadek}</span>
        <button type="button" className="przycisk maly" id="obrazy-uporzadkuj" onClick={akcje.uporzadkuj}><Ikona nazwa="ok" />{t('obrazyUporzadkuj.uporzadkuj')}</button>
      </div>
      <div className={`obrazy-utracone tylko-zarzadzanie${s.braki && !s.braki.utracone ? ' tylko-niepobrane' : ''}`} id="obrazy-utracone" role="status" hidden={!s.braki}>
        <span id="obrazy-utracone-opis">{s.braki?.opis}</span>
        <button type="button" className="przycisk maly" id="obrazy-wgraj-brakujace" hidden={!s.braki?.utracone} onClick={akcje.wgrajBrakujace}><Ikona nazwa="wyslij" />{t('obrazyWgrajBrakujace.wgrajBrakujace')}</button>
        <button type="button" className="przycisk maly" id="obrazy-ponow-pobieranie" hidden={!s.braki?.niepobrane} onClick={akcje.ponow}><Ikona nazwa="odswiez" />{t('obrazyPonowPobieranie.sprobujPonownie')}</button>
      </div>
      <div className="obrazy-pasek" id="obrazy-pasek">
        <span className="obrazy-pasek-opis" id="obrazy-zaznaczone">{s.opisZaznaczenia}</span>
        <span className="odstep" />
        <button type="button" className="przycisk maly" id="obrazy-tryb-zaznaczania" aria-pressed={s.trybZaznaczania} hidden={wybor || n > 0} onClick={akcje.trybZaznaczania}><Ikona nazwa="ok" />{t('obrazyTrybZaznaczania.zaznacz')}</button>
        <button type="button" className="przycisk maly" id="obrazy-kopiuj-nazwy" hidden={wybor || !n} onClick={akcje.kopiujZaznaczone}><Ikona nazwa="kopiuj" />{t('obrazyKopiujNazwy.kopiujNazwy')}</button>
        <button type="button" className="przycisk maly" id="obrazy-usun-zaznaczone" hidden={wybor || !n} onClick={akcje.usunZaznaczone}><Ikona nazwa="kosz" />{t('obrazyUsunZaznaczone.usun')}</button>
        <button type="button" className="przycisk maly" id="obrazy-odznacz" hidden={wybor || !n} onClick={akcje.odznacz}>{t('obrazyOdznacz.odznacz')}</button>
      </div>
      <ul className="siatka-obrazow" id="obrazy-lista" role="listbox" aria-multiselectable="true" aria-labelledby="obrazy-tytul" data-wlasne-przytrzymanie=""
        onContextMenu={(e) => { if ((e.target as Element).closest('li[data-id]')) akcje.menuKontekstowe(e.nativeEvent); }}>
        {s.obrazy.map((o) => <KartaObrazu key={o.id} o={o} wybor={wybor} akcje={akcje} otworzMenu={otworzMenu} />)}
      </ul>
      <p className="podpowiedz" id="obrazy-pusto" hidden={s.obrazy.length > 0}>{t('obrazyPusto.wProjekcieNieMa')}</p>
      <div className="przyciski-dialogu">
        <button type="button" className="przycisk tylko-zarzadzanie" id="obrazy-usun-nieuzywane" hidden={wybor || !s.nieuzywane} onClick={akcje.usunNieuzywane}>
          <Ikona nazwa="kosz" />{t('obrazyOkno.usunNieuzywane', { nieuzywane: s.nieuzywane })}
        </button>
        <button type="button" className="przycisk tylko-wybor" id="obrazy-anuluj" hidden={!wybor} onClick={akcje.zamknij}>{t('obrazyAnuluj.anuluj')}</button>
        <span className="odstep" />
        <button type="button" className="przycisk" id="obrazy-wgraj" title={t('obrazyWgraj.zdjeciaRysunkiSvgAlbo')} onClick={akcje.wgraj}><Ikona nazwa="wyslij" />{t('obrazyWgraj.wgrajObrazy')}</button>
        <button type="button" className="przycisk glowny tylko-wybor" id="obrazy-wybierz" hidden={!wybor} disabled={n !== 1} onClick={() => akcje.zatwierdz()}>{s.wybor?.etykieta || t('obrazyOkno.wstaw')}</button>
      </div>
      {/* hidden ustawia tylko pierwsze rysowanie – dalej menu otwiera otworzMenu, a zamyka zamknijMenu (js/ui.js). */}
      <div className="menu menu-strony" id="menu-obrazu" role="menu" hidden ref={menu} data-id={menuId || undefined}>
        <button type="button" role="menuitem" data-op="nazwa" onClick={zMenu(akcje.zmienNazwe)}><Ikona nazwa="olowek" />{t('obrazyOkno.zmienNazwe')}</button>
        <button type="button" role="menuitem" data-op="podmien" onClick={zMenu(akcje.podmien)}><Ikona nazwa="wyslij" />{menuId ? akcje.podmienEtykieta(menuId) : ''}</button>
        <button type="button" role="menuitem" data-op="kopiuj" onClick={zMenu(akcje.kopiuj)}><Ikona nazwa="kopiuj" />{t('obrazyOkno.kopiujNazwe')}</button>
        <hr />
        <button type="button" role="menuitem" data-op="usun" onClick={zMenu(akcje.usun)}><Ikona nazwa="kosz" />{t('obrazyOkno.usunObrazMenu')}</button>
      </div>
    </div>
  );
}
