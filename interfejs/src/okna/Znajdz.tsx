// Okno „Znajdź i zamień” (#dlg-znajdz, plan przejścia na React – etap okien edytora): treść w React, okno <dialog>
// zostaje w index.html. Szukanie, przejście do trafienia i zamiana są w js/app/znajdz-okno.js (stan i akcje), samo
// wyszukiwanie w js/znajdz.js. Na komputerze panel obok strony, na telefonie zasłonka.
import { useSyncExternalStore, useEffect, useRef } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface Trafienie { nazwaCelu: string; przed: string; trafienie: string; po: string }
export interface OpcjeSzukania { wielkosc: boolean; slowa: boolean; dane: boolean; style: boolean }
export interface StanZnajdz { fraza: string; zamiennik: string; opcje: OpcjeSzukania; trafienia: Trafienie[]; wybrane: number; zamiana: boolean; fokus: number; fokusNa: 'fraza' | 'zamiennik' }
export interface AkcjeZnajdz {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanZnajdz;
  ustawFraze: (f: string) => void;
  ustawZamiennik: (z: string) => void;
  ustawOpcje: (o: Partial<OpcjeSzukania>) => void;
  idzDo: (i: number) => void;
  nastepne: (wstecz: boolean) => void;
  pokazZamiane: () => void;
  zamienJedno: () => void;
  zamienWszystkie: () => void;
  zamknij: () => void;
}

const OPCJE: [keyof OpcjeSzukania, string, string][] = [
  ['wielkosc', 'znajdz-wielkosc', 'dlgZnajdz.wielkoscLiter'], ['slowa', 'znajdz-slowa', 'dlgZnajdz.caleSlowa'],
  ['dane', 'znajdz-dane', 'dlgZnajdz.takzeWDanych'], ['style', 'znajdz-style', 'dlgZnajdz.wNazwachStylow'],
];

export function liczbaWynikow(n: number) {
  const odm = n === 1 ? 'wynik' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'wyniki' : 'wyników';
  return `${n} ${odm}`;
}

export function OknoZnajdz({ akcje }: { akcje: AkcjeZnajdz }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const fraza = useRef<HTMLInputElement>(null);
  const zamiennik = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLOListElement>(null);
  // Kursor: przy otwarciu (fokus rośnie) – w polu szukania albo zamiany, z zaznaczeniem tekstu.
  useEffect(() => {
    if (!s.fokus) return;
    const el = s.fokusNa === 'zamiennik' ? zamiennik.current : fraza.current;
    el?.focus();
    el?.select();
  }, [s.fokus]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { lista.current?.querySelector('.wybrane')?.scrollIntoView({ block: 'nearest' }); }, [s.wybrane]);
  const n = s.trafienia.length;
  return (
    <div className="znajdz">
      <div className="naglowek-dialogu">
        <h2 id="znajdz-tytul">{t('znajdzTytul.znajdzIZamien')}</h2>
        <button type="button" className="przycisk-ikona x-okna" id="znajdz-zamknij" data-ikona="zamknij" aria-label={t('znajdzZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <label className="szukaj-w-bibliotece">
        <span data-ikona="szukaj"><Ikona nazwa="szukaj" rozmiar={16} /></span>
        <input type="search" id="znajdz-fraza" ref={fraza} placeholder={t('znajdzFraza.szukajWTekstachProjektu')} aria-label={t('znajdzFraza.szukaj')} autoComplete="off" spellCheck={false}
          value={s.fraza} onChange={(e) => akcje.ustawFraze(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); akcje.nastepne(e.shiftKey); } }} />
      </label>
      <div className="znajdz-zamiana">
        <label className="szukaj-w-bibliotece">
          <span data-ikona="olowek"><Ikona nazwa="olowek" rozmiar={16} /></span>
          <input type="text" id="znajdz-zamien" ref={zamiennik} placeholder={t('znajdzZamien.zamienNa')} aria-label={t('znajdzZamien.zamienNa')} autoComplete="off" spellCheck={false}
            value={s.zamiennik} onChange={(e) => akcje.ustawZamiennik(e.target.value)} />
        </label>
      </div>
      <div className="znajdz-opcje">
        {OPCJE.map(([k, id, napis]) => (
          <label key={k} className="przelacznik maly"><input type="checkbox" id={id} checked={s.opcje[k]} onChange={(e) => akcje.ustawOpcje({ [k]: e.target.checked })} /><span>{t(napis)}</span></label>
        ))}
      </div>
      <p className="ciche znajdz-licznik" id="znajdz-licznik" role="status">{!s.fraza ? '' : n ? liczbaWynikow(n) : t('znajdzOkno.brakWynikow')}</p>
      <ol className="znajdz-lista" id="znajdz-lista" ref={lista} aria-label={t('znajdzLista.wyniki')}>
        {s.trafienia.slice(0, 300).map((tr, i) => (
          <li key={i}>
            <button type="button" className={`trafienie${i === s.wybrane ? ' wybrane' : ''}`} data-i={i} onClick={() => akcje.idzDo(i)}>
              <small>{tr.nazwaCelu}</small>
              <span>{tr.przed}<mark>{tr.trafienie}</mark>{tr.po}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="przyciski-dialogu znajdz-przyciski">
        <Przycisk id="znajdz-pokaz-zamiane" ikona="olowek" onClick={akcje.pokazZamiane}>{t('znajdzPokazZamiane.zamien')}</Przycisk>
        <Przycisk id="znajdz-zamien-jedno" disabled={!n} onClick={akcje.zamienJedno}>{t('znajdzZamienJedno.zamien')}</Przycisk>
        <Przycisk id="znajdz-zamien-wszystkie" rodzaj="glowny" disabled={!n} onClick={akcje.zamienWszystkie}>{t('znajdzZamienWszystkie.zamienWszystkie')}</Przycisk>
      </div>
    </div>
  );
}
