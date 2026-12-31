// Okno hasła do kluczy AI (#dlg-sejf-ai, #241): założenie sejfu kluczy albo otwarcie go na tym urządzeniu.
// Szyfrowanie i obietnica wyniku – js/app/sejf-ai.js; tu tylko formularz. Pola haseł zostają zwykłymi polami
// formularza (name="haslo", "powtorz"), bo menedżery haseł i testy szukają ich po nazwie.
import { useSyncExternalStore, type FormEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface StanSejfu { zakladanie: boolean; powod: string; blad: string; trwa: boolean; nr: number }
export interface AkcjeSejfu {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanSejfu;
  zatwierdz: (haslo: string, powtorz: string) => void;
  usun: () => void;
  zamknij: () => void;
}

export function OknoSejfu({ akcje }: { akcje: AkcjeSejfu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const wyslij = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget.elements as unknown as { haslo: HTMLInputElement; powtorz?: HTMLInputElement };
    akcje.zatwierdz(f.haslo.value, f.powtorz?.value ?? '');
  };
  return (
    // key: nowe otwarcie okna czyści pola haseł
    <form key={s.nr} className="formularz" onSubmit={wyslij}>
      <div className="naglowek-dialogu">
        <h2 id="sejf-tytul">{t(s.zakladanie ? 'sejfAi.hasloDoKluczyAi' : 'sejfAi.otworzKluczeAiNa')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('sejfAi.anuluj')} onClick={akcje.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      {s.powod && <p className="powod-sejfu">{t(s.powod)}</p>}
      <p className="ciche">{t('sejfAi.opis')}</p>
      <label className="pole"><span>{t('sejfAi.hasloDoKluczyAi')}</span><input name="haslo" type="password" autoComplete={s.zakladanie ? 'new-password' : 'current-password'} minLength={8} required /></label>
      {s.zakladanie && <label className="pole" data-rola="powtorz"><span>{t('sejfAi.powtorzHaslo')}</span><input name="powtorz" type="password" autoComplete="new-password" required /></label>}
      <p className="blad-sejfu blad-pola" role="alert" hidden={!s.blad}>{s.blad ? t(s.blad) : ''}</p>
      <div className="przyciski-dialogu">
        {!s.zakladanie && <button className="przycisk" type="button" data-rola="usun" onClick={akcje.usun}>{t('sejfAi.niePamietamUsunZapisane')}</button>}
        <span className="odstep" />
        <button className="przycisk" type="button" value="nie" onClick={akcje.zamknij}>{t('sejfAi.anuluj')}</button>
        <button className="przycisk glowny" type="submit" value="tak" disabled={s.trwa}>{t(s.trwa ? 'sejfAi.szyfruje' : s.zakladanie ? 'sejfAi.zapiszHaslo' : 'sejfAi.otworz')}</button>
      </div>
    </form>
  );
}
