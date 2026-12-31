// Okna tekstu z AI (#373): „Tekst AI” (#dlg-ai-tekst – skróć, wydłuż, przetłumacz… zaznaczoną ramkę albo fragment,
// wynik w podglądzie do poprawienia, „Zastąp” wstawia go jednym krokiem cofania) i „Wypełnij kolumnę z AI”
// (#dlg-ai-kolumna – przycisk ✦ przy kolumnie w oknie Dane). Zapytania, koszty i zmiany w projekcie – js/app/tekst-ai.js.
import { useSyncExternalStore, type FormEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface Magazyn<S> { sluchaj: (f: () => void) => () => void; stan: () => S }

export interface StanTekstuAi { czynnosci: string[]; fragment: boolean; wybrana: string; wynik: string; gotowy: boolean; trwa: boolean; blad: string; zl: number; po: boolean }
export interface AkcjeTekstuAi extends Magazyn<StanTekstuAi> {
  czynnosc: (c: string) => void;
  ustawWynik: (w: string) => void;
  zastap: () => void;
  zamknij: () => void;
  opisKosztu: (zl: number) => string;
}

function Naglowek({ id, tytul, zamknij }: { id: string; tytul: string; zamknij: () => void }) {
  return (
    <div className="naglowek-dialogu">
      <h2 id={id}>{tytul}</h2>
      <button type="button" className="przycisk-ikona x-okna" aria-label={t('komiks.anuluj')} onClick={zamknij}><Ikona nazwa="zamknij" /></button>
    </div>
  );
}

export function OknoTekstuAi({ akcje }: { akcje: AkcjeTekstuAi }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const wyslij = (e: FormEvent) => { e.preventDefault(); akcje.zastap(); };
  return (
    <form className="formularz" onSubmit={wyslij}>
      <Naglowek id="ai-tekst-tytul" tytul={t('aiTekst.tytul')} zamknij={akcje.zamknij} />
      <p className="ciche">{t(s.fragment ? 'aiTekst.opisFragment' : 'aiTekst.opisRamka')}</p>
      <div className="czynnosci-ai">
        {s.czynnosci.map((c) => (
          <button key={c} type="button" className="przycisk" data-czynnosc={c} aria-pressed={s.wybrana === c} disabled={s.trwa} onClick={() => akcje.czynnosc(c)}>{t(`aiTekst.${c}`)}</button>
        ))}
      </div>
      <label className="pole"><span>{t('aiTekst.wynik')}</span>
        <textarea name="wynik" rows={6} readOnly={!s.gotowy} value={s.wynik} placeholder={t(s.trwa ? 'aiTekst.trwa' : 'aiTekst.wybierz')} onChange={(e) => akcje.ustawWynik(e.target.value)} />
      </label>
      <p className="koszt-ai" aria-live="polite">{t(s.po ? 'aiTekst.kosztPo' : 'aiTekst.koszt', { zl: akcje.opisKosztu(s.zl) })}</p>
      <p className="blad-ai blad-pola" role="alert" hidden={!s.blad}>{s.blad}</p>
      <div className="przyciski-dialogu">
        <span className="odstep" />
        <button className="przycisk" type="button" value="nie" onClick={akcje.zamknij}>{t('komiks.anuluj')}</button>
        <button className="przycisk glowny" type="submit" value="tak" disabled={!s.gotowy || !s.wynik.trim()}>{t('aiTekst.zastap')}</button>
      </div>
    </form>
  );
}

export interface StanKolumnyAi { kolumna: string; polecenie: string; puste: boolean; n: number; zl: number; trwa: boolean; blad: string; nr: number }
export interface AkcjeKolumnyAi extends Magazyn<StanKolumnyAi> {
  ustaw: (z: Partial<StanKolumnyAi>) => void;
  wypelnij: () => void;
  zamknij: () => void;
  opisKosztu: (zl: number) => string;
}

export function OknoKolumnyAi({ akcje }: { akcje: AkcjeKolumnyAi }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const wyslij = (e: FormEvent) => { e.preventDefault(); akcje.wypelnij(); };
  return (
    <form key={s.nr} className="formularz" onSubmit={wyslij}>
      <Naglowek id="ai-kolumna-tytul" tytul={t('aiKolumna.tytul', { kolumna: s.kolumna })} zamknij={akcje.zamknij} />
      <p className="ciche">{t('aiKolumna.opis')}</p>
      <label className="pole"><span>{t('aiKolumna.coWpisac')}</span>
        <textarea name="polecenie" rows={3} required value={s.polecenie} placeholder={t('aiKolumna.przyklad')} onChange={(e) => akcje.ustaw({ polecenie: e.target.value })} />
      </label>
      <label className="przelacznik szeroki"><input type="checkbox" name="puste" checked={s.puste} onChange={(e) => akcje.ustaw({ puste: e.target.checked })} /><span>{t('aiKolumna.tylkoPuste')}</span></label>
      <p className="koszt-ai" aria-live="polite">{t('aiKolumna.koszt', { n: s.n, zl: akcje.opisKosztu(s.zl) })}</p>
      <p className="blad-ai blad-pola" role="alert" hidden={!s.blad}>{s.blad}</p>
      <div className="przyciski-dialogu">
        <span className="odstep" />
        <button className="przycisk" type="button" value="nie" onClick={akcje.zamknij}>{t('komiks.anuluj')}</button>
        <button className="przycisk glowny" type="submit" value="tak" disabled={s.trwa}>{t(s.trwa ? 'aiTekst.trwa' : 'aiKolumna.wypelnij')}</button>
      </div>
    </form>
  );
}
