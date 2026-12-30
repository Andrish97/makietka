// Małe okna poza edytorem: „Wybierz nazwę użytkownika” (po pierwszym logowaniu, js/nazwa-uzytkownika.js)
// i „Zainstaluj Makietkę” na iPhonie (js/instalacja.js). <dialog> zostaje w HTML, React rysuje jego treść.
import { useRef, useState, type FormEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { poprawnaNazwa, ZASADY_NAZWY } from '../../../js/nazwa-uzytkownika.js';
import { useJezyk } from '../komponenty/jezyk';
import { PodpowiedzNazwy } from './Logowanie';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface WlasciwosciNazwy { propozycja: string; zapisz: (nazwa: string) => Promise<void> }
// wersja – nowy formularz przy każdym otwarciu okna.
export function OknoNazwyUzytkownika({ wersja, ...w }: WlasciwosciNazwy & { wersja: number }) {
  return <FormularzNazwy key={wersja} {...w} />;
}

function FormularzNazwy({ propozycja, zapisz }: WlasciwosciNazwy) {
  useJezyk();
  const [nazwa, ustawNazwe] = useState(propozycja);
  const [komunikat, ustawKomunikat] = useState('');
  const [zajety, ustawZajety] = useState(false);
  const pole = useRef<HTMLInputElement>(null);
  const wyslij = async (e: FormEvent) => {
    e.preventDefault();
    ustawKomunikat('');
    if (!poprawnaNazwa(nazwa.trim())) { ustawKomunikat(t('nazwaUzytkownika.nazwa', { ZASADY_NAZWY: t(ZASADY_NAZWY) })); return; }
    ustawZajety(true);
    try {
      await zapisz(nazwa);
    } catch (err) {
      ustawKomunikat((err as Error)?.message || t('nazwaUzytkownika.nieUdaloSieZapisac'));
    } finally {
      ustawZajety(false);
    }
  };
  return (
    <form className="formularz" id="form-nazwa-uzytkownika" noValidate onSubmit={wyslij}>
      <h2>{t('formNazwaUzytkownika.wybierzNazweUzytkownika')}</h2>
      <p className="ciche">{t('formNazwaUzytkownika.poTejNazwieInne')}</p>
      <label className="pole">
        <span>{t('formNazwaUzytkownika.nazwaUzytkownika')}</span>
        <input ref={pole} id="nazwa-uzytkownika-pole" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={30} required
          value={nazwa} onChange={(e) => ustawNazwe(e.target.value)} />
        <PodpowiedzNazwy id="nazwa-uzytkownika-podpowiedz" nazwa={nazwa} onWez={(n) => { ustawNazwe(n); pole.current?.focus(); }} />
      </label>
      <p className="komunikat" id="nazwa-uzytkownika-komunikat" role="alert">{komunikat}</p>
      <div className="przyciski-dialogu"><span className="odstep" /><button type="submit" className="przycisk glowny" disabled={zajety}>{t('formNazwaUzytkownika.zapisz')}</button></div>
    </form>
  );
}

const IKONY = {
  udostepnij: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="m8 7 4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></svg>,
  dodaj: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></svg>,
};

export function OknoInstalacjiIos() {
  useJezyk();
  return (
    <form method="dialog" className="formularz">
      <h2 id="instalacja-ios-tytul">{t('instalacjaIosTytul.zainstalujMakietke')}</h2>
      <p className="ciche">{t('dlgInstalacjaIos.naIphonieIIpadzie')}</p>
      <ol className="kroki-instalacji">
        <li><span className="krok-ikona" aria-hidden="true">{IKONY.udostepnij}</span>
          <span>{t('Stuknij')} <b>{t('dlgInstalacjaIos.udostepnij')}</b> {t('na pasku Safari (na dole na iPhonie, u góry na iPadzie).')}</span></li>
        <li><span className="krok-ikona" aria-hidden="true">{IKONY.dodaj}</span>
          <span>{t('Wybierz')} <b>{t('dlgInstalacjaIos.doEkranuPoczatkowego')}</b> {t('(przewiń listę w dół, jeśli go nie widać).')}</span></li>
        <li><span className="krok-ikona" aria-hidden="true"><span className="znak-logo">M</span></span>
          <span>{t('Stuknij')} <b>{t('dlgInstalacjaIos.dodaj')}</b> {t('– ikona Makietki pojawi się na ekranie początkowym.')}</span></li>
      </ol>
      <div className="przyciski-dialogu">
        <button className="przycisk glowny" value="ok">{t('dlgInstalacjaIos.rozumiem')}</button>
      </div>
    </form>
  );
}
