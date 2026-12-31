// Okno „Asystent AI” (#dlg-czat-ai, decyzje #217, #255, #259, #260; plan przejścia na React – etap okien edytora).
// React rysuje nagłówek („dostawca · model · uprawnienia”), rozmowę i pole pisania. Rozmowa, narzędzia, zgody
// i zdjęcia są w js/app/czat-ai.js (magazyn akcjeCzatu); odpowiedź AI dopisywana na bieżąco (streaming) zmienia
// tylko tekst ostatniej wiadomości w magazynie. Pole pisania jest niesterowane – moduł czyta je i czyści.
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface WiadomoscCzatu {
  id: number;
  rodzaj: 'ai' | 'ja' | 'narzedzie' | 'blad' | 'zgoda';
  tekst: string;
  klucz?: string; // napis z kluczem (powitanie) – tłumaczony przy rysowaniu, więc zmienia się z językiem
  zgoda?: 'pyta' | 'tak' | 'zawsze' | 'nie';
  ustawienia?: boolean; // przycisk „Ustawienia AI” (brak klucza dostawcy)
  doSkopiowania?: string; // polecenie albo wyniki dla czatu w przeglądarce („kopiuj i wklej”)
  skopiowano?: boolean;
}
export interface ZalacznikCzatu { url: string; nazwa: string }
export interface StanCzatu {
  kto: string;
  wiadomosci: WiadomoscCzatu[];
  zalaczniki: ZalacznikCzatu[];
  trwa: boolean;
  moznaPrzerwac: boolean;
}
export interface AkcjeCzatu {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanCzatu;
  wyslij: (tekst: string) => void;
  przerwij: () => void;
  zamknij: () => void;
  ustawienia: () => void;
  zgoda: (id: number, wolno: boolean, zawsze?: boolean) => void;
  kopiuj: (id: number) => void;
  kopiujPolecenie: (id: number) => void;
  dolacz: (pliki: FileList) => void;
  usunZalacznik: (i: number) => void;
}

const WYNIK_ZGODY = { tak: 'czatAi.pozwolono', zawsze: 'czatAi.pozwolonoDoKoncaRozmowy', nie: 'czatAi.niePozwolono' } as const;

export function OknoCzatuAi({ akcje }: { akcje: AkcjeCzatu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const lista = useRef<HTMLOListElement>(null);
  const pole = useRef<HTMLTextAreaElement>(null);
  const plik = useRef<HTMLInputElement>(null);
  // Nowa wiadomość albo dopisany fragment odpowiedzi – rozmowa przewija się na dół.
  useLayoutEffect(() => { const l = lista.current; if (l) l.scrollTop = l.scrollHeight; }, [s.wiadomosci]);
  // Pole rośnie z tekstem (do max-height z CSS) i wraca do jednej linijki po wysłaniu.
  const dopasuj = () => { const p = pole.current; if (p) { p.style.height = 'auto'; p.style.height = `${p.scrollHeight}px`; } };
  const wyslij = () => akcje.wyslij(pole.current?.value || '');
  return (
    <div className="czat-ai">
      <div className="naglowek-dialogu">
        <div className="czat-ai-tytul"><h2 id="czat-ai-tytul">{t('czatAiTytul.asystentAi')}</h2><span className="ciche" id="czat-ai-kto">{s.kto}</span></div>
        <button type="button" className="przycisk-ikona" id="czat-ai-ustawienia" title={t('czatAi.ustawieniaAi')} aria-label={t('czatAi.ustawieniaAi')} onClick={akcje.ustawienia}><Ikona nazwa="suwaki" /></button>
        <button type="button" className="przycisk-ikona x-okna" id="czat-ai-zamknij" aria-label={t('czatAiZamknij.zamknij')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <ol className="czat-ai-wiadomosci" id="czat-ai-wiadomosci" aria-live="polite" ref={lista}>
        {s.wiadomosci.map((w) => <Wiadomosc key={w.id} w={w} akcje={akcje} />)}
      </ol>
      <form className="czat-ai-pisz" id="czat-ai-pisz" onSubmit={(e) => { e.preventDefault(); wyslij(); }}>
        <ul className="czat-ai-zalaczniki" id="czat-ai-zalaczniki" hidden={!s.zalaczniki.length}>
          {s.zalaczniki.map((z, i) => (
            <li key={z.url}>
              <img src={z.url} alt="" /><span>{z.nazwa}</span>
              <button type="button" className="przycisk-ikona maly" title={t('czatAi.usun')} aria-label={t('czatAi.usun2', { name: z.nazwa })} onClick={() => akcje.usunZalacznik(i)}><Ikona nazwa="zamknij" rozmiar={14} /></button>
            </li>
          ))}
        </ul>
        <button type="button" className="przycisk-ikona" id="czat-ai-zalacz" title={t('czatAi.dolaczZdjeciaOpis')} aria-label={t('czatAiZalacz.dolaczZdjecia')} onClick={() => plik.current?.click()}><Ikona nazwa="spinacz" /></button>
        <input ref={plik} type="file" id="czat-ai-plik" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={(e) => { if (e.target.files) akcje.dolacz(e.target.files); e.target.value = ''; }} />
        <textarea
          ref={pole} id="czat-ai-tekst" rows={1} placeholder={t('czatAiTekst.napiszCoZrobicW')} aria-label={t('czatAiTekst.wiadomoscDoAsystenta')}
          onInput={dopasuj}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); wyslij(); } }}
        />
        <button type="submit" className="przycisk-ikona glowny" id="czat-ai-wyslij" title={t('czatAiWyslij.wyslij')} aria-label={t('czatAiWyslij.wyslij')} disabled={s.trwa}><Ikona nazwa="wyslij" /></button>
        <button type="button" className="przycisk" id="czat-ai-przerwij" hidden={!s.moznaPrzerwac} onClick={akcje.przerwij}>{t('czatAiPrzerwij.przerwij')}</button>
      </form>
    </div>
  );
}

function Wiadomosc({ w, akcje }: { w: WiadomoscCzatu; akcje: AkcjeCzatu }) {
  const tekst = w.klucz ? t(w.klucz) : w.tekst;
  if (w.rodzaj === 'ai' || w.rodzaj === 'ja') {
    // „Kopiuj” przy każdej wiadomości (#428: na telefonie zaznaczenie przytrzymaniem bywa kłopotliwe).
    return (
      <li className={w.rodzaj}>
        <span className="czat-ai-tresc">{tekst}</span>
        <button type="button" className="przycisk-ikona czat-ai-kopiuj" title={t('czatAi.kopiujWiadomosc')} aria-label={t('czatAi.kopiujWiadomosc')} onClick={() => akcje.kopiuj(w.id)}><Ikona nazwa="kopiuj" rozmiar={16} /></button>
        {w.doSkopiowania !== undefined && (
          <>
            <button type="button" className="przycisk maly" onClick={() => akcje.kopiujPolecenie(w.id)}>{t(w.skopiowano ? 'czatAi.skopiowano' : 'czatAi.kopiuj')}</button>
            <pre className="czat-ai-do-skopiowania">{w.doSkopiowania}</pre>
          </>
        )}
      </li>
    );
  }
  if (w.rodzaj === 'zgoda') {
    // Zgoda na groźną zmianę (#255): pytanie w rozmowie z przyciskami, potem sam wynik.
    return (
      <li className="zgoda">
        {tekst}
        {w.zgoda === 'pyta' ? (
          <div className="rzad-przyciskow">
            <button type="button" className="przycisk maly glowny" autoFocus onClick={() => akcje.zgoda(w.id, true)}>{t('czatAi.pozwol')}</button>
            <button type="button" className="przycisk maly" onClick={() => akcje.zgoda(w.id, true, true)}>{t('czatAi.zawszePozwalajWTej')}</button>
            <button type="button" className="przycisk maly niebezpieczny" onClick={() => akcje.zgoda(w.id, false)}>{t('czatAi.niePozwalaj')}</button>
          </div>
        ) : w.zgoda && <span className="zgoda-wynik">{t(WYNIK_ZGODY[w.zgoda])}</span>}
      </li>
    );
  }
  return (
    <li className={w.rodzaj}>
      {tekst}
      {w.ustawienia && <> <button type="button" className="przycisk maly glowny" onClick={akcje.ustawienia}>{t('czatAi.ustawieniaAi')}</button></>}
    </li>
  );
}
