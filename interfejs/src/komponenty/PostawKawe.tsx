// „Postaw kawę” – dobrowolne wsparcie Makietki na buycoffee.to. Zwykły link w nowej karcie: bez skryptów i widżetów
// serwisu, bez okienek; nic nie odblokowuje (Makietka jest bezpłatna). Miejsca: lista Ustawień i okno Kontakt.
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from './Ikona';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export const ADRES_KAWY = 'https://buycoffee.to/makietka';

/** Wiersz na liście Ustawień (wygląd jak pozostałe wiersze, zamiast strzałki ikona linku zewnętrznego). */
export function WierszKawy() {
  return (
    <a href={ADRES_KAWY} target="_blank" rel="noopener" className="wiersz-kawy" data-kawa="" title={t('kawa.podpowiedz')}>
      <Ikona nazwa="kawa" klasa="ikona-wiersza" />
      <span className="tytul">{t('kawa.postawKawe')}</span>
      <span className="wartosc">buycoffee.to</span>
      <Ikona nazwa="zewnetrzny" rozmiar={16} klasa="strzalka" />
    </a>
  );
}

/** Spokojny dopisek z przyciskiem (okno Kontakt). */
export function DopisekKawy() {
  return (
    <p className="ciche dopisek-kawy">
      <span>{t('kawa.dopisek')}</span>
      <a href={ADRES_KAWY} target="_blank" rel="noopener" className="przycisk maly" data-kawa="" title={t('kawa.podpowiedz')}>
        <Ikona nazwa="kawa" rozmiar={16} />{t('kawa.postawKawe')}
      </a>
    </p>
  );
}
