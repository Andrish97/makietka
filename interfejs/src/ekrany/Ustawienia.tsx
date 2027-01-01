// Ustawienia (#ekran-konta): lista sekcji (jak w ustawieniach telefonu) i sekcja „Wygląd i język”. Kolejne sekcje
// przechodzą do React po kolei; do tego czasu zostają w index.html. Stan (wybrana sekcja, podsumowania w wierszach)
// i przechodzenie między sekcjami są w js/konto.js (stanUstawien/sluchajUstawien, pokazSekcje).
import { useSyncExternalStore } from 'react';
import { t as tJs, JEZYKI, ustawJezyk } from '../../../js/jezyk.js';
import { wybranyMotyw, ustawMotyw } from '../../../js/motyw.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';
import { WierszKawy } from '../komponenty/PostawKawe';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
const JEZYKI_ = JEZYKI as Record<string, { nazwa: string; flaga: string }>;

interface StanUstawien { wybrana: string | null; podsumowania: Record<string, string> }
export interface AkcjeUstawien {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanUstawien;
  pokazSekcje: (sekcja: string, cel?: string) => void;
  doListy: () => void;
}

const WIERSZE: { sekcja: string; ikona: string; tytul: string; podsumowanie?: string; cel?: string; niebezpieczny?: boolean }[] = [
  // Wiersz = dział o tej samej nazwie co jego nagłówek (dawniej „Nazwa użytkownika” otwierała „Profil”, a „E-mail”
  // i „Hasło” – jeden dział „Logowanie”).
  { sekcja: 'profil', ikona: 'uzytkownik', tytul: 'ustProfil.profil', podsumowanie: 'nazwa' },
  { sekcja: 'logowanie', ikona: 'klodka', tytul: 'ustLogowanie.logowanie', podsumowanie: 'email' },
  { sekcja: 'wyglad', ikona: 'motyw', tytul: 'ekranKonta.wygladIJezyk', podsumowanie: 'motyw' },
  { sekcja: 'powiadomienia', ikona: 'dzwonek', tytul: 'ekranKonta.powiadomienia', podsumowanie: 'powiadomienia' },
  { sekcja: 'ai', ikona: 'klucz', tytul: 'ekranKonta.sztucznaInteligencja', podsumowanie: 'ai' },
  { sekcja: 'marka', ikona: 'marka', tytul: 'ekranKonta.zestawMarki', podsumowanie: 'marka' },
  { sekcja: 'miejsce', ikona: 'chmura', tytul: 'ekranKonta.miejsce', podsumowanie: 'miejsce' },
  { sekcja: 'usun', ikona: 'kosz', tytul: 'ekranKonta.usuwanieKonta', niebezpieczny: true },
];

function useUstawienia(akcje: AkcjeUstawien): StanUstawien {
  useJezyk();
  return useSyncExternalStore(akcje.sluchaj, akcje.stan);
}

export function ListaUstawien({ akcje }: { akcje: AkcjeUstawien }) {
  const stan = useUstawienia(akcje);
  return (
    <nav className="konto-nawigacja konto-lista" aria-label={t('ekranKonta.ustawieniaKonta')}>
      {WIERSZE.flatMap((w) => {
        const wartosc = w.podsumowanie ? stan.podsumowania[w.podsumowanie] || '' : '';
        const aktywna = !w.cel && stan.wybrana === w.sekcja;
        // „Postaw kawę” (link zewnętrzny, nie sekcja) stoi tuż nad „Usuwaniem konta”, które zostaje ostatnie.
        const przed = w.sekcja === 'usun' ? [<WierszKawy key="kawa" />] : [];
        return [...przed, (
          <a key={`${w.sekcja}-${w.tytul}`} href={`#/konto/${w.sekcja}`} data-do={`ust-${w.sekcja}`} data-sekcja={w.sekcja} data-cel={w.cel}
            className={[w.niebezpieczny && 'niebezpieczny', aktywna && 'aktywna'].filter(Boolean).join(' ') || undefined}
            aria-current={aktywna ? 'true' : undefined}
            onClick={(e) => { e.preventDefault(); akcje.pokazSekcje(w.sekcja, w.cel); }}>
            <Ikona nazwa={w.ikona} klasa="ikona-wiersza" />
            <span className="tytul">{t(w.tytul)}</span>
            {w.podsumowanie && <span className="wartosc" data-podsumowanie={w.podsumowanie} hidden={!wartosc}>{wartosc}</span>}
            <Ikona nazwa="dalej" rozmiar={16} klasa="strzalka" />
          </a>
        )];
      })}
      {/* Numer wdrożenia wpisuje js/aplikacja.js (pokazWersje) – React nie wstawia tu nic. */}
      <p className="ciche maly wersja-aplikacji" id="wersja-aplikacji" title={t('Numer wdrożenia – nowa wersja włącza się sama, gdy jest internet')} />
    </nav>
  );
}

const sluchajMotywu = (f: () => void) => { document.addEventListener('motyw', f); return () => document.removeEventListener('motyw', f); };

export function SekcjaWygladu({ akcje }: { akcje: AkcjeUstawien }) {
  const stan = useUstawienia(akcje);
  const jezyk = useJezyk();
  const motyw = useSyncExternalStore(sluchajMotywu, wybranyMotyw as () => string);
  const MOTYWY = [['system', 'wyborMotywu.jakWSystemie'], ['jasny', 'wyborMotywu.jasny'], ['ciemny', 'wyborMotywu.ciemny']];
  return (
    <section className={`grupa-ustawien${stan.wybrana === 'wyglad' ? ' wybrana' : ''}`} id="ust-wyglad">
      <button type="button" className="przycisk przezroczysty maly do-listy-ustawien" data-ikona="wstecz" onClick={() => akcje.doListy()}>
        <Ikona nazwa="wstecz" /><span>{t('ustWyglad.ustawienia')}</span>
      </button>
      <h2>{t('ustWyglad.wygladIJezyk')}</h2>
      <p className="ciche">{t('ustWyglad.dotyczyTegoUrzadzeniaStrony')}</p>
      <div className="wiersze-ustawien">
        <div className="wiersz-ustawien">
          <div className="wiersz-glowny">
            <div className="wiersz-opis"><strong>{t('ustWyglad.motyw')}</strong><span>{t('ustWyglad.jakWSystemiePrzelacza')}</span></div>
            <div className="wiersz-akcje">
              <div className="przelacznik-segmentowy wybor-motywu" id="wybor-motywu" role="radiogroup" aria-label={t('wyborMotywu.motyw')}>
                {MOTYWY.map(([w, k]) => (
                  <label key={w}><input type="radio" name="motyw" value={w} checked={motyw === w} onChange={() => ustawMotyw(w)} /><span>{t(k)}</span></label>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="wiersz-ustawien">
          <div className="wiersz-glowny">
            <div className="wiersz-opis"><strong>Język / Language / Мова</strong><span>{t('ustWyglad.jezykOpis')}</span></div>
            <div className="wiersz-akcje">
              <div className="przelacznik-segmentowy wybor-jezyka" id="wybor-jezyka" role="radiogroup" aria-label="Język / Language / Мова">
                {Object.entries(JEZYKI_).map(([kod, j]) => (
                  <label key={kod}>
                    <input type="radio" name="jezyk" value={kod} checked={jezyk === kod} onChange={() => ustawJezyk(kod)} />
                    <span lang={kod}><img src={j.flaga} alt="" width={16} height={16} className="flaga-jezyka" />{j.nazwa}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
