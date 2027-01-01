// Ustawienia PDF wbudowane w okno „Eksport” (Andrzej 1.01.2027: „jedno menu eksportu” – bez osobnego okna PDF).
// Rysowane w pojemniku #eksport-pdf w szczegółach okna „Eksport”, w grupach: plik i zakres, układ arkuszy, jakość
// i kolory, standard drukarni, podział na pliki. Przyciski są w stopce okna „Eksport”.
// Opcje, opisy, uwagi przed drukiem i sam eksport są w js/okno-pdf.js (stan i akcje).
// Listy to PoleWyboru (zwykły <select> pod własnym wyborem) – stary kod i testy sięgają po pola formularza.
// Lista sekcji i plan arkuszy rysuje wspólny kod (zakres-eksportu.js, pokazPlanArkuszy) w pustych pojemnikach.
import { useSyncExternalStore, type FormEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { PoleWyboru, type OpcjaWyboru } from '../komponenty/PoleWyboru';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface OpcjePdf {
  tryb: string; wersjaKomiksu: string; zakres: string; strony: string; druk: string; uklad: string; formatArkusza: string; skladka: string;
  pelzanie: string; dpi: string; krzywe: boolean; cmyk: boolean; uszlachetnienia: string; pdfx: string; zdjeciaCmyk: boolean; podzial: string;
  ile: string; czcionki: boolean; nawigacja: boolean;
}
export interface StanPdf {
  opcje: OpcjePdf; jakosci: OpcjaWyboru[]; wersje: OpcjaWyboru[] | null;
  etykietaDpi: string; opisTrybu: string; opisKolorow: string; pokazUszl: boolean; etykietaZdjecia: string; nazwaProfilu: string; opisPdfx: string;
  opisArkuszy: string; podsumowanie: string; nawigacjaWylaczona: boolean;
  uwagiTytul: string; uwagi: { opis: string; powazna: boolean }[]; uwagiPowazne: boolean;
  komunikat: string; trwa: boolean; eksportujWylaczony: boolean;
}
export interface AkcjePdf {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanPdf;
  ustaw: (z: Partial<OpcjePdf>) => void;
  wybierzProfil: () => void;
  eksportuj: () => void;
  zamknij: () => void;
}

export const OPCJE_PDF: Record<string, [string, string][]> = {
  tryb: [['wektor', 'formPdf.wektorowyOstryTekstI'], ['obraz', 'formPdf.obrazyStronStronaJako']],
  zakres: [['wszystko', 'formPdf.calyProjekt'], ['sekcje', 'Wybrane sekcje'], ['strony', 'formPdf.wybraneStrony']],
  druk: [['drukarnia', 'formPdf.doDrukarniZeSpadem'], ['podglad', 'formPdf.doOgladaniaRownoDo']],
  uklad: [['zwykly', 'formPdf.zwykleStronyStronaPo'], ['broszura', 'formPdf.broszuraDoSkladaniaZeszyt'], ['skladki', 'formPdf.broszuraZeSkladek'], ['dwie', 'formPdf.2StronyNaArkuszu'], ['cztery', 'formPdf.4StronyNaArkuszu']],
  formatArkusza: [['auto', 'pdfPoleArkusze.dopasowanyDoStron'], ['A4', 'pdfPoleArkusze.a4StronyZmniejszoneJesli'], ['A3', 'pdfPoleArkusze.a3StronyZmniejszoneJesli']],
  skladka: [['4', '4'], ['8', '8'], ['16', '16'], ['32', '32']],
  uszlachetnienia: [['plyty', 'pdfPoleUszl.osobnePlytyWTym'], ['osobno', 'pdfPoleUszl.osobnyPlikPdfNa'], ['pomin', 'pdfPoleUszl.pominUszlachetnienia']],
  pdfx: [['', 'pdfZaawansowane.bezStandarduZwyklyPdf'], ['fogra39', 'pdfZaawansowane.pdfX4Papier'], ['fogra47', 'pdfZaawansowane.pdfX4Papier2'], ['wlasny', 'pdfZaawansowane.pdfX4Profil']],
  podzial: [['jeden', 'pdfZaawansowane.jedenPlik'], ['sekcje', 'pdfZaawansowane.osobnyPlikDlaKazdej'], ['role', 'pdfZaawansowane.plikiDlaDrukarniOkladka'], ['czesci', 'pdfZaawansowane.czesciPoTyleStron']],
};
export const opcjeListy = (k: string): OpcjaWyboru[] => OPCJE_PDF[k].map(([wartosc, napis]) => ({ wartosc, tekst: t(napis) }));

export function UstawieniaPdf({ akcje }: { akcje: AkcjePdf }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const o = s.opcje;
  const wybor = (k: 'tryb' | 'zakres' | 'druk' | 'uklad' | 'formatArkusza' | 'skladka' | 'uszlachetnienia' | 'pdfx' | 'podzial' | 'dpi' | 'wersjaKomiksu', opcje: OpcjaWyboru[]) => (
    <PoleWyboru name={k} opcje={opcje} wartosc={o[k]} onZmiana={(w) => akcje.ustaw({ [k]: w })} />
  );
  const pole = (napis: string, k: Parameters<typeof wybor>[0], opcje = opcjeListy(k), id?: string, klasa = 'pole') => (
    <label className={klasa} id={id}><span>{napis}</span>{wybor(k, opcje)}</label>
  );
  const przelacznik = (k: 'krzywe' | 'cmyk' | 'zdjeciaCmyk' | 'czcionki' | 'nawigacja', napis: string, id?: string, wylaczony?: boolean, idNapisu?: string) => (
    <label className="przelacznik" id={id}><input type="checkbox" name={k} checked={o[k]} disabled={wylaczony} onChange={(e) => akcje.ustaw({ [k]: e.target.checked })} /><span id={idNapisu}>{napis}</span></label>
  );
  const wektor = o.tryb === 'wektor';
  const arkusze = o.uklad !== 'zwykly';
  const wyslij = (e: FormEvent) => { e.preventDefault(); akcje.eksportuj(); };
  return (
    <form className="ustawienia-formatu" id="form-pdf" onSubmit={wyslij}>
      <fieldset className="grupa-pol">
        <legend>{t('formPdf.dzialPlik')}</legend>
        {pole(t('formPdf.rodzajPliku'), 'tryb')}
        <p className="podpowiedz" id="pdf-opis-trybu">{s.opisTrybu}</p>
        {s.wersje && pole(t('formPdf.wersjaKomiksu'), 'wersjaKomiksu', s.wersje, 'pdf-pole-wersja')}
        {pole(t('formPdf.zakres'), 'zakres')}
        <fieldset className="lista-sekcji-eksportu" id="pdf-pole-sekcje" hidden={o.zakres !== 'sekcje'}><legend>{t('oknaEksportu.sekcje')}</legend><div id="pdf-lista-sekcji" /></fieldset>
        {o.zakres === 'strony' && (
          <label className="pole" id="pdf-pole-strony"><span>{t('pdfPoleStrony.strony')}</span>
            <input name="strony" type="text" inputMode="text" autoComplete="off" placeholder={t('pdfPoleStrony.np158')} value={o.strony} onChange={(e) => akcje.ustaw({ strony: e.target.value })} />
            <small className="ciche">{t('oknaEksportu.numeryPodpowiedz')} {t('oknaEksportu.numeryWCalymWydruku')}</small>
          </label>
        )}
        {pole(t('formPdf.przeznaczenie'), 'druk')}
      </fieldset>
      <fieldset className="grupa-pol">
        <legend>{t('formPdf.ukladArkuszy')}</legend>
        {pole(t('formPdf.ukladArkuszy'), 'uklad')}
        <div id="pdf-pole-arkusze" className="grupa-w-polu" hidden={!arkusze}>
          <div className="rzad">
            {pole(t('pdfPoleArkusze.arkusz'), 'formatArkusza')}
            {o.uklad === 'skladki' && pole(t('pdfPoleSkladka.skladkaStron'), 'skladka', opcjeListy('skladka'), 'pdf-pole-skladka', 'pole waskie')}
            {(o.uklad === 'broszura' || o.uklad === 'skladki') && (
              <label className="pole waskie" id="pdf-pole-pelzanie"><span>{t('pdfPolePelzanie.pelzanieMm')}</span><input name="pelzanie" type="number" min="0" max="5" step="any" inputMode="decimal" value={o.pelzanie} onChange={(e) => akcje.ustaw({ pelzanie: e.target.value })} /></label>
            )}
          </div>
          <p className="podpowiedz" id="pdf-opis-arkuszy">{s.opisArkuszy}</p>
          <ol className="plan-arkuszy" id="pdf-plan-arkuszy" aria-label={t('pdfPlanArkuszy.ukladArkuszy')} />
        </div>
      </fieldset>
      <fieldset className="grupa-pol">
        <legend>{t('formPdf.dzialJakosc')}</legend>
        <label className="pole"><span id="pdf-etykieta-dpi">{s.etykietaDpi}</span>{wybor('dpi', s.jakosci)}</label>
        <div id="pdf-opcje-wektora" className="grupa-w-polu" hidden={!wektor}>
          {przelacznik('krzywe', t('pdfOpcjeWektora.zamienTekstNaKrzywe'))}
          {przelacznik('cmyk', t('pdfOpcjeWektora.koloryTekstuIKsztaltow'))}
          {s.pokazUszl && pole(t('pdfPoleUszl.uszlachetnienia'), 'uszlachetnienia', opcjeListy('uszlachetnienia'), 'pdf-pole-uszl')}
          {s.opisKolorow && <p className="podpowiedz" id="pdf-opis-kolorow">{s.opisKolorow}</p>}
        </div>
      </fieldset>
      <fieldset className="grupa-pol">
        <legend>{t('formPdf.dzialDrukarnia')}</legend>
        {pole(t('pdfZaawansowane.standardDlaDrukarni'), 'pdfx')}
        <div hidden={!o.pdfx} id="pdf-pole-zdjecia-opak">{przelacznik('zdjeciaCmyk', s.etykietaZdjecia, 'pdf-pole-zdjecia', false, 'pdf-etykieta-zdjecia')}</div>
        {o.pdfx === 'wlasny' && (
          <div id="pdf-pole-profil">
            <div className="rzad-przyciskow"><Przycisk id="pdf-wybierz-profil" ikona="wyslij" onClick={akcje.wybierzProfil}>{t('pdfWybierzProfil.wybierzPlikProfilu')}</Przycisk><span className="podpowiedz" id="pdf-nazwa-profilu">{s.nazwaProfilu}</span></div>
          </div>
        )}
        {s.opisPdfx && <p className="podpowiedz" id="pdf-opis-pdfx">{s.opisPdfx}</p>}
      </fieldset>
      <fieldset className="grupa-pol">
        <legend>{t('pdfZaawansowane.podzialNaPliki')}</legend>
        <div className="rzad">
          {pole(t('pdfZaawansowane.podzialNaPliki'), 'podzial')}
          {o.podzial === 'czesci' && (
            <label className="pole waskie" id="pdf-pole-ile"><span>{t('pdfPoleIle.stronWCzesci')}</span><input name="ile" type="number" min="1" step="1" inputMode="numeric" value={o.ile} onChange={(e) => akcje.ustaw({ ile: e.target.value })} /></label>
          )}
        </div>
        {przelacznik('czcionki', t('pdfZaawansowane.dolaczPlikiCzcionekUzytych'))}
        {przelacznik('nawigacja', t('pdfPoleNawigacja.pdfDoCzytaniaNa'), 'pdf-pole-nawigacja', s.nawigacjaWylaczona)}
      </fieldset>
      <p className="podpowiedz" id="pdf-podsumowanie">{s.podsumowanie}</p>
      <details className={`uwagi-druku${s.uwagiPowazne ? ' powazne' : ''}`} id="pdf-uwagi" hidden={!s.uwagi.length}>
        <summary>{s.uwagiTytul}</summary>
        <ul>{s.uwagi.map((u, i) => <li key={i} className={u.powazna ? 'powazna' : ''}>{u.opis}</li>)}</ul>
      </details>
      <p className="komunikat" id="pdf-komunikat" role="status">{s.komunikat}</p>
      {/* Enter w polu eksportuje (przycisk „Eksportuj” jest w stopce okna „Eksport”, poza tym formularzem). */}
      <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
    </form>
  );
}
