// Okno „Biblioteka” (#dlg-biblioteka, decyzje #131A, #134; plan przejścia na React – etap okien edytora):
// wyszukiwarka u góry, kategorie jako przyciski, kafelki elementów (z nagłówkami grup przy przeglądaniu kategorii).
// Katalog i wstawianie są w js/app/biblioteka-okno.js (magazyn akcjeBiblioteki), kategorie dopisują się
// w js/biblioteka*.js. Podgląd kafelka to gotowy SVG z katalogu.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface KategoriaBiblioteki { id: string; nazwa: string; ikona: string }
export type PozycjaBiblioteki =
  | { typ: 'grupa'; klucz: string; nazwa: string }
  | { typ: 'element'; klucz: string; kategoria: string; id: string; nazwa: string; opis: string; podglad: string; duzy: boolean; wlasny: boolean; akcje: { nazwa: string; ikona: string }[] };
export interface StanBiblioteki {
  kategorie: KategoriaBiblioteki[];
  kategoria: string;
  zapytanie: string;
  pozycje: PozycjaBiblioteki[];
  pusto: string;
  przeciagalne: boolean;
}
export interface AkcjeBiblioteki {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanBiblioteki;
  kategoria: (id: string) => void;
  szukaj: (tekst: string) => void;
  wstaw: (kategoria: string, id: string) => void;
  akcjaKafla: (kategoria: string, id: string, i: number) => void;
  przeciagnij: (e: React.DragEvent, kategoria: string, id: string) => void;
  zamknij: () => void;
}

export function OknoBiblioteki({ akcje }: { akcje: AkcjeBiblioteki }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <div className="biblioteka">
      <div className="naglowek-dialogu">
        <h2 id="biblioteka-tytul">{t('bibliotekaTytul.biblioteka')}</h2>
        <button type="button" className="przycisk-ikona x-okna" id="biblioteka-zamknij" aria-label={t('bibliotekaZamknij.zamknijBiblioteke')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <label className="szukaj-w-bibliotece">
        <Ikona nazwa="szukaj" rozmiar={16} />
        <input
          type="search" id="szukaj-w-bibliotece" value={s.zapytanie} onChange={(e) => akcje.szukaj(e.target.value)}
          placeholder={t('szukajWBibliotece.szukajStrzalkaDymekSerce')} aria-label={t('szukajWBibliotece.szukajWBibliotece')} autoComplete="off" spellCheck={false}
        />
      </label>
      <div className={`kategorie-biblioteki${s.zapytanie.trim() ? ' przy-szukaniu' : ''}`} id="kategorie-biblioteki" role="toolbar" aria-label={t('kategorieBiblioteki.kategorie')}>
        {s.kategorie.map((k) => (
          <button key={k.id} type="button" className="chip-biblioteki" data-kategoria={k.id} aria-pressed={k.id === s.kategoria} onClick={() => akcje.kategoria(k.id)}>
            <Ikona nazwa={k.ikona} rozmiar={16} /><span>{t(k.nazwa)}</span>
          </button>
        ))}
      </div>
      <div className="elementy-biblioteki" id="elementy-biblioteki">
        {s.pozycje.length ? s.pozycje.map((p) => (p.typ === 'grupa'
          ? <h3 key={p.klucz} className="grupa-biblioteki">{t(p.nazwa)}</h3>
          : <Kafel key={p.klucz} e={p} przeciagalne={s.przeciagalne} akcje={akcje} />))
          : <p className="ciche pusto-biblioteki">{s.pusto ? t(s.pusto) : t('tresc.bibliotekaOkno.nicNiePasujeSprobujInnego')}</p>}
      </div>
      <p className="ciche podpowiedz-biblioteki">{t('dlgBiblioteka.kliknijElementZebyWstawic')}</p>
    </div>
  );
}

function Kafel({ e, przeciagalne, akcje }: { e: Extract<PozycjaBiblioteki, { typ: 'element' }>; przeciagalne: boolean; akcje: AkcjeBiblioteki }) {
  // Nazwy z katalogu po polsku tłumaczy t(); własne elementy (Moje elementy) zostają, jak je nazwano.
  const nazwa = e.wlasny ? e.nazwa : t(e.nazwa);
  const kafel = (
    <button
      type="button" className={`kafel-biblioteki${e.duzy ? ' duzy' : ''}`} data-kategoria={e.kategoria} data-element={e.id}
      draggable={przeciagalne || undefined} title={przeciagalne ? nazwa + t('tresc.bibliotekaOkno.kliknijAlboPrzeciagnijNaStrone') : nazwa} aria-label={nazwa}
      onClick={() => akcje.wstaw(e.kategoria, e.id)} onDragStart={przeciagalne ? (ev) => akcje.przeciagnij(ev, e.kategoria, e.id) : undefined}
    >
      <span className="podglad-biblioteki" dangerouslySetInnerHTML={{ __html: e.podglad }} />
      {e.duzy && <><strong>{nazwa}</strong>{e.opis && <small>{e.wlasny ? e.opis : t(e.opis)}</small>}</>}
    </button>
  );
  if (!e.akcje.length) return kafel;
  // Elementy z akcjami (Moje elementy: zmień nazwę, usuń) – małe przyciski w rogu kafelka.
  return (
    <div className="kafel-z-akcjami">
      {kafel}
      <span className="akcje-kafla">
        {e.akcje.map((a, i) => (
          <button key={a.nazwa} type="button" className="przycisk-ikona maly" data-akcja-kafla={i} data-kategoria={e.kategoria} data-element={e.id} title={t(a.nazwa)} aria-label={`${t(a.nazwa)}: ${nazwa}`} onClick={() => akcje.akcjaKafla(e.kategoria, e.id, i)}>
            <Ikona nazwa={a.ikona} rozmiar={14} />
          </button>
        ))}
      </span>
    </div>
  );
}
