// Zgoda na połączenie aplikacji AI z Makietką (#dlg-polacz-ai, #244): kto prosi, co może (czytać albo też
// zmieniać), na jak długo i które projekty. Stan i czynności – js/app/polacz-ai.js. Listę projektów do zaznaczenia
// rysuje wspólny kod kluczy dostępu (wyborProjektow z js/app/dostep-ai.js) w pustym pojemniku poza Reactem.
import { useSyncExternalStore, type FormEvent } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista } from '../komponenty/Lista';
import { Segmenty } from '../komponenty/Segmenty';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface StanPolaczenia { klient: string; host: string; rola: string; dni: string; zakres: string; blad: string; trwa: boolean }
export interface AkcjePolaczenia {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanPolaczenia;
  ustaw: (z: Partial<StanPolaczenia>) => void;
  zezwol: () => void;
  odmow: () => void;
}

export function OknoPolaczenia({ akcje }: { akcje: AkcjePolaczenia }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const wyslij = (e: FormEvent) => { e.preventDefault(); akcje.zezwol(); };
  return (
    <form className="formularz" onSubmit={wyslij}>
      <div className="naglowek-dialogu">
        <h2 id="polacz-tytul">{t('polaczAi.polaczZMakietka')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('polaczAi.odmow')} onClick={akcje.odmow}><Ikona nazwa="zamknij" /></button>
      </div>
      <p className="polacz-kto">{t('polaczAi.prosiODostepDo', { klient: s.klient, host: s.host })}</p>
      <div className="rzad">
        <div className="pole" id="polacz-pole-rola"><span>{t('polaczAi.moze')}</span>
          <Lista etykieta={t('polaczAi.moze')} wartosc={s.rola} onZmiana={(rola) => akcje.ustaw({ rola })} opcje={[
            { wartosc: 'edycja', tekst: t('polaczAi.czytacIZmieniac') }, { wartosc: 'odczyt', tekst: t('polaczAi.tylkoCzytac') },
          ]} />
        </div>
        <div className="pole" id="polacz-pole-dni"><span>{t('polaczAi.naJakDlugo')}</span>
          <Lista etykieta={t('polaczAi.naJakDlugo')} wartosc={s.dni} onZmiana={(dni) => akcje.ustaw({ dni })} opcje={[
            { wartosc: '7', tekst: t('polaczAi.7Dni') }, { wartosc: '30', tekst: t('polaczAi.30Dni') }, { wartosc: '90', tekst: t('polaczAi.90Dni') },
            { wartosc: '365', tekst: t('polaczAi.rok') }, { wartosc: 'bez', tekst: t('polaczAi.bezTerminu') },
          ]} />
        </div>
      </div>
      <Segmenty etykieta={t('polaczAi.zakres')} nazwa="zakres" wartosc={s.zakres} onZmiana={(zakres) => akcje.ustaw({ zakres })} opcje={[
        { wartosc: 'wybrane', tekst: t('polaczAi.wybraneProjekty') }, { wartosc: 'pelny', tekst: t('polaczAi.wszystkieProjekty') },
      ]} />
      <div className="lista-projektow-klucza polacz-projekty" hidden={s.zakres === 'pelny'} />
      <p className="podpowiedz">{t('polaczAi.podpowiedz')}</p>
      <p className="blad-polaczenia blad-pola" role="alert" hidden={!s.blad}>{s.blad}</p>
      <div className="przyciski-dialogu">
        <span className="odstep" />
        <button className="przycisk" type="button" value="nie" onClick={akcje.odmow}>{t('polaczAi.odmow')}</button>
        <button className="przycisk glowny" type="submit" value="tak" disabled={s.trwa}>{t('polaczAi.zezwol')}</button>
      </div>
    </form>
  );
}
