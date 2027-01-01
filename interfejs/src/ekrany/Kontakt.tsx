// Formularz kontaktowy (okno #dlg-kontakt): treść okna w React, okno <dialog> zostaje w index.html (otwiera je
// js/app/kontakt.js, zamyka data-akcja="kontakt-zamknij"). Wysyłka, załączniki i Turnstile są w js/app/kontakt.js
// (stanKontaktu/sluchajKontaktu, akcje); pola są niekontrolowane, z nazwami jak w dawnym HTML (testy, autouzupełnianie).
import { useSyncExternalStore, type FormEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';
import { DopisekKawy } from '../komponenty/PostawKawe';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface StanKontaktu { komunikat: string; blad: boolean; zajety: boolean; pliki: { name: string; size: number }[]; turnstile: boolean }
export interface AkcjeKontaktu {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanKontaktu;
  wyslij: (form: HTMLFormElement) => void;
  dodajPliki: (pliki: FileList) => void;
  usunPlik: (i: number) => void;
}

const rozmiar = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} kB` : `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);

export function OknoKontaktu({ akcje }: { akcje: AkcjeKontaktu }) {
  useJezyk();
  const stan = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const wyslij = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); akcje.wyslij(e.currentTarget); };
  return (
    <form className="formularz" id="form-kontakt" noValidate onSubmit={wyslij}>
      <div className="naglowek-dialogu">
        <h2 id="kontakt-tytul">{t('kontaktTytul.kontakt')}</h2>
        <button type="button" className="przycisk-ikona x-okna" data-akcja="kontakt-zamknij" data-ikona="zamknij" aria-label={t('formKontakt.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="ciche">
        {t('Pytanie, pomysł, błąd? Napisz – odpowiemy na podany adres. Możesz też pisać wprost na')}{' '}
        <a href="mailto:kontakt@makietka.app">{t('formKontakt.kontaktMakietkaApp')}</a>.
      </p>
      <label className="pole"><span>{t('formKontakt.twojEMail')}</span><input id="kontakt-email" name="email" type="email" autoComplete="email" required maxLength={320} /></label>
      <label className="pole"><span>{t('formKontakt.temat')}</span><input id="kontakt-temat" name="temat" type="text" maxLength={200} placeholder={t('kontaktTemat.npPytanieODruk')} /></label>
      <label className="pole"><span>{t('formKontakt.wiadomosc')}</span><textarea id="kontakt-tresc" name="tresc" rows={6} required minLength={10} maxLength={5000} /></label>
      <div className="kontakt-zalaczniki">
        <label className="przycisk" data-ikona="spinacz" title={t('formKontakt.zrzutEkranuPlikProjektu')}>
          <Ikona nazwa="spinacz" />{t('Załącz pliki')}
          <input type="file" id="kontakt-pliki" multiple hidden onChange={(e) => { if (e.target.files) akcje.dodajPliki(e.target.files); e.target.value = ''; }} />
        </label>
        <ul className="pisz-zalaczniki" id="kontakt-lista-plikow" aria-label={t('kontaktListaPlikow.zalaczniki')} hidden={!stan.pliki.length}>
          {stan.pliki.map((f, i) => (
            <li key={`${i}-${f.name}`} className="zalacznik">
              <Ikona nazwa="spinacz" rozmiar={16} /><span className="nazwa">{f.name}</span><span className="ciche">{rozmiar(f.size)}</span>
              <button type="button" className="przycisk-ikona maly" title={t('kontakt.usunZalacznik')} aria-label={t('kontakt.usunZalacznik2', { name: f.name })}
                onClick={() => akcje.usunPlik(i)}><Ikona nazwa="zamknij" rozmiar={14} /></button>
            </li>
          ))}
        </ul>
      </div>
      {/* Pułapka na boty: pole niewidoczne dla ludzi. */}
      <label className="pulapka" aria-hidden="true">Strona www<input name="www" type="text" tabIndex={-1} autoComplete="off" /></label>
      {/* Turnstile rysuje się w tym elemencie sam (js/app/kontakt.js) – React nie wstawia tu nic. */}
      <div className="kontakt-turnstile" id="kontakt-turnstile" hidden={!stan.turnstile} />
      <p className={`komunikat${stan.blad ? ' blad' : ''}`} role="status" id="kontakt-komunikat">{stan.komunikat}</p>
      <DopisekKawy />
      <div className="przyciski-dialogu">
        <button type="button" className="przycisk" data-akcja="kontakt-zamknij">{t('formKontakt.anuluj')}</button>
        <button type="submit" className="przycisk glowny" id="kontakt-wyslij" disabled={stan.zajety}>{t('kontaktWyslij.wyslij')}</button>
      </div>
    </form>
  );
}
