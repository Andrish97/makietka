// Dwa krótkie pytania edytora (plan przejścia na React – etap okien edytora), <dialog> zostaje w index.html:
// – „Obraz o tej nazwie już jest” (#dlg-obraz-duplikat) – pyta js/app/obrazy-okno.js przy wgrywaniu,
// – „Dozwolone wartości” kolumny (#dlg-lista-kolumny) – pyta okno danych (js/dane.js).
// Odpowiedź to returnValue przycisku (form method="dialog") i stan z magazynu modułu.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Magazyn<S> { sluchaj: (f: () => void) => () => void; stan: () => S }

export interface StanDuplikatu { opis: string; stary: string; nowy: string; nowaNazwa: string; wszystkie: boolean; pokazWszystkie: boolean }
export function OknoDuplikatu({ akcje }: { akcje: Magazyn<StanDuplikatu> & { ustawWszystkie: (w: boolean) => void } }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <form method="dialog" className="formularz">
      <h2 id="duplikat-tytul">{t('dlgObrazDuplikat.obrazOTejNazwie')}</h2>
      <div className="duplikat-porownanie">
        <figure><img id="duplikat-stary" alt={t('dlgObrazDuplikat.wProjekcie')} src={s.stary || undefined} /><figcaption>{t('dlgObrazDuplikat.wProjekcie')}</figcaption></figure>
        <figure><img id="duplikat-nowy" alt={t('dlgObrazDuplikat.nowyPlik')} src={s.nowy || undefined} /><figcaption>{t('dlgObrazDuplikat.nowyPlik')}</figcaption></figure>
      </div>
      <div id="duplikat-opis" className="ciche duplikat-opis">
        <p>{s.opis}</p>
        {s.nowaNazwa && <p id="duplikat-nowa-nazwa">{s.nowaNazwa}</p>}
      </div>
      {s.pokazWszystkie && (
        <label className="przelacznik"><input type="checkbox" id="duplikat-wszystkie" checked={s.wszystkie} onChange={(e) => akcje.ustawWszystkie(e.target.checked)} /><span>{t('dlgObrazDuplikat.takSamoDlaPozostalych')}</span></label>
      )}
      <div className="przyciski-dialogu duplikat-przyciski">
        <Przycisk type="submit" value="pomin">{t('dlgObrazDuplikat.pomin')}</Przycisk>
        <span className="odstep" />
        <Przycisk type="submit" value="oba" id="duplikat-oba">{t('duplikatOba.zachowajOba')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" value="zastap" id="duplikat-zastap">{t('duplikatZastap.zastap')}</Przycisk>
      </div>
    </form>
  );
}

export interface StanListyKolumny { tytul: string; wartosci: string; moznaUsunac: boolean; fokus: number }
export function OknoListyKolumny({ akcje }: { akcje: Magazyn<StanListyKolumny> & { ustawWartosci: (w: string) => void } }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <form method="dialog" className="formularz">
      <h2 id="lista-kolumny-tytul">{s.tytul || t('listaKolumnyTytul.dozwoloneWartosci')}</h2>
      <label className="pole"><span>{t('dlgListaKolumny.wartosciKazdaWOsobnym')}</span>
        {/* key: nowe pytanie (fokus) – pole od nowa, z kursorem w środku. */}
        <textarea key={s.fokus} id="lista-kolumny-wartosci" rows={6} autoFocus value={s.wartosci} onChange={(e) => akcje.ustawWartosci(e.target.value)} />
      </label>
      <p className="podpowiedz">{t('dlgListaKolumny.komorkiZInnaWartoscia')}</p>
      <div className="przyciski-dialogu">
        {s.moznaUsunac && <Przycisk type="submit" rodzaj="niebezpieczny" value="usun" id="lista-kolumny-usun" formNoValidate>{t('listaKolumnyUsun.usunListe')}</Przycisk>}
        <span className="odstep" />
        <Przycisk type="submit" value="nie" formNoValidate>{t('dlgListaKolumny.anuluj')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" value="tak">{t('dlgListaKolumny.zapisz')}</Przycisk>
      </div>
    </form>
  );
}

// Potwierdzenie (#dlg-potwierdz) – wspólne pytanie całej aplikacji (js/ui.js: potwierdz, zapytajOWybor).
// Teksty przychodzą już przetłumaczone; puste = domyślne „Anuluj” / „OK”.
export interface StanPotwierdzenia { tytul: string; tresc: string; tak: string; nie: string; niebezpieczne: boolean }
export function OknoPotwierdzenia({ akcje }: { akcje: Magazyn<StanPotwierdzenia> }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <form method="dialog" className="formularz">
      <h2 id="potwierdz-tytul">{s.tytul}</h2>
      <p id="potwierdz-tresc" className="ciche">{s.tresc}</p>
      <div className="przyciski-dialogu">
        <Przycisk type="submit" value="nie" id="potwierdz-nie">{s.nie || t('potwierdzNie.anuluj')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" value="tak" id="potwierdz-tak" className={s.niebezpieczne ? 'usuwajacy' : undefined} autoFocus>{s.tak || t('potwierdzTak.ok')}</Przycisk>
      </div>
    </form>
  );
}

// Pytanie o nazwę (#dlg-nazwa, js/ui.js: zapytajONazwe). Pole niesterowane: wartość czyta moduł przy zamknięciu,
// nr – nowe pytanie, pole od nowa z zaznaczonym tekstem.
export interface StanNazwy { tytul: string; etykieta: string; wartosc: string; nr: number }
export function OknoNazwy({ akcje }: { akcje: Magazyn<StanNazwy> }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const pole = useRef<HTMLInputElement>(null);
  useEffect(() => { pole.current?.select(); }, [s.nr]);
  return (
    <form method="dialog" className="formularz">
      <h2 id="nazwa-tytul">{s.tytul || t('nazwaTytul.zmienNazwe')}</h2>
      <label className="pole"><span id="nazwa-etykieta">{s.etykieta || t('nazwaEtykieta.nazwa')}</span>
        {/* Enter zatwierdza (bez tego formularz wybrałby pierwszy przycisk – „Anuluj”). */}
        <input key={s.nr} ref={pole} name="wartosc" required maxLength={80} defaultValue={s.wartosc} autoFocus
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); const f = e.currentTarget.form; f?.requestSubmit(f.querySelector<HTMLButtonElement>('button[value="tak"]')); } }} />
      </label>
      <div className="przyciski-dialogu">
        <Przycisk type="submit" value="nie" formNoValidate>{t('dlgNazwa.anuluj')}</Przycisk>
        <Przycisk type="submit" rodzaj="glowny" value="tak">{t('dlgNazwa.zapisz')}</Przycisk>
      </div>
    </form>
  );
}
