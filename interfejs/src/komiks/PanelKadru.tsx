// Zakładka „Kadr” w prawym panelu edytora (jeden widok komiksu – Andrzej 31.12): wszystko o zaznaczonym kadrze w jednym
// miejscu – ujęcie, kto jest w kadrze, rysunek sceny z ramką wycinka (do przesuwania), stan pikseli, Wyostrz, Narysuj
// osobno i kwestie kadru. Zaznaczenie wspólne ze scenariuszem i płótnem. Dane: js/app/komiks-widok.js (akcjeWidoku)
// i js/app/komiks-sceny.js (akcjeScen) – React tylko rysuje.
import { useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';
import { RysunekSceny, OCENY, type AkcjeScen, type StanScen } from './Sceny';
import { rodzaj, ZnaczekKarty, type AkcjeWidoku } from './PanelScenariusza';
import { SwiatWPanelu, type AkcjeObsady } from './Obsada';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export function PanelKadru({ akcje, sceny, obsada }: { akcje: AkcjeWidoku; sceny: AkcjeScen & { stan: () => StanScen }; obsada: AkcjeObsady }) {
  useJezyk();
  const w = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const s = useSyncExternalStore(sceny.sluchaj, sceny.stan);
  const ref = w.wybrany;
  const kadrScenariusza = ref ? w.strony.flatMap((st) => st.kadry.map((k) => ({ ...k, strona: st.nr, miejsce: st.miejsce }))).find((k) => k.ref === ref) : null;
  const scena = ref ? s.sceny.find((sc) => sc.kadry.some((k) => k.ref === ref)) || null : null;
  const k = scena?.kadry.find((x) => x.ref === ref) || null;
  const zajety = Boolean(s.rysuje);

  if (w.prawy) return <SwiatWPanelu key={w.nrPanelu} akcje={obsada} rodzaj={w.prawy} poczatek={w.kartaStart} onWroc={akcje.wrocDoKadru} />;
  if (!w.jest) return <p className="ciche pusty-kadr">{t('komiksWidok.brakScenariusza')}</p>;
  if (!kadrScenariusza) return <p className="ciche pusty-kadr">{t('komiksKadr.zaznacz')}</p>;

  const zrodlo = k?.wycinek ? t('komiksSceny.zrodloWycinek') : k?.rysowanyOsobno ? t('komiksSceny.zrodloOsobno') : t('komiksSceny.zrodloBrak');
  return (
    <div className="panel-kadru" aria-busy={zajety || undefined}>
      <header className="naglowek-kadru">
        <span className="ciche">{kadrScenariusza.miejsce ? t('komiksWidok.stronaMiejsce', { nr: kadrScenariusza.strona, miejsce: kadrScenariusza.miejsce }) : t('komiksWidok.strona', { nr: kadrScenariusza.strona })}</span>
        <h3>{t('komiksWidok.kadr', { nr: kadrScenariusza.nr })}{kadrScenariusza.ujecie ? <span className="ciche"> · {kadrScenariusza.ujecie}</span> : null}</h3>
        {kadrScenariusza.opis && <p>{kadrScenariusza.opis}</p>}
      </header>

      {kadrScenariusza.karty.length > 0 && (
        <section className="sekcja-kadru" aria-label={t('komiksKadr.karty')}>
          <h4>{t('komiksKadr.karty')}</h4>
          <div className="znaczki-swiata">{kadrScenariusza.karty.map((k, i) => <ZnaczekKarty key={i} k={k} akcje={akcje} />)}</div>
          <p className="ciche podpowiedz-kart">{t('komiksKadr.kartyOpis')}</p>
        </section>
      )}

      <section className="sekcja-kadru" aria-label={t('komiksKadr.obraz')}>
        <h4>{t('komiksKadr.obraz')}</h4>
        {!s.wlaczone ? (
          <>
            <p className="ciche">{t('komiksSceny.wylaczoneOpis')}</p>
            <Przycisk maly onClick={sceny.wlacz}>{t('komiksSceny.wlacz')}</Przycisk>
          </>
        ) : scena?.idSceny && scena.adres ? (
          <>
            <RysunekSceny scena={scena} wybrany={ref} onWybierz={(r) => akcje.wybierz(r)} onZmien={sceny.ustawWycinek} />
            <p className="ciche podpowiedz-sceny">{t('komiksSceny.podpowiedzRamki')}</p>
          </>
        ) : (
          <p className="ciche">{t('komiksSceny.jakDziala')}</p>
        )}
        {k && (
          <span className="znaczki-kadru">
            <span className={`znaczek-zrodla${k.wycinek ? ' wycinek' : ''}`}>{zrodlo}</span>
            {k.osobny && <span className="znaczek-zrodla">{t('komiksSceny.innyKat')}</span>}
            {k.jakosc && <span className={`znaczek-pikseli ${k.jakosc.ocena}`} title={t('komiksSceny.dpi', { dpi: k.jakosc.dpi })}>{t(OCENY[k.jakosc.ocena])}</span>}
            {k.wyostrzony && <span className="znaczek-zrodla wycinek">{t('komiksSceny.wyostrzony')}</span>}
          </span>
        )}
        {k && k.skala > 1 && <p className="uwaga-wyostrzenia">{t('komiksSceny.wyostrzOpis', { dpi: k.jakosc?.dpi ?? 0 })}</p>}
        {s.blad && <p className="blad-sceny" role="alert">{s.blad}</p>}
        {zajety && <p className="stan-sceny" role="status">{t('komiksSceny.trwa')}</p>}
        {s.wlaczone && scena && (
          <div className="rzad-przyciskow">
            {!scena.idSceny && <Przycisk maly rodzaj="glowny" ikona="iskry" disabled={zajety} data-akcja-kadru="scena" onClick={() => sceny.rysujScene(scena.klucz)}>{t('komiksSceny.rysujScene', { koszt: scena.koszt })}</Przycisk>}
            {k && k.skala > 1 && <Przycisk maly ikona="iskry" disabled={zajety} data-akcja-kadru="wyostrz" title={t('komiksSceny.wyostrzKoszt', { zl: k.kosztWyostrzenia || '' })} onClick={() => sceny.wyostrz(k.ref)}>{t('komiksSceny.wyostrz')}</Przycisk>}
            {k && !k.osobny && k.rysowanyOsobno && <Przycisk maly disabled={zajety} onClick={() => sceny.wrocDoWycinka(k.ref)}>{t('komiksSceny.wrocDoWycinka')}</Przycisk>}
            {k && <Przycisk maly ikona="iskry" disabled={zajety} data-akcja-kadru="osobno" onClick={() => sceny.narysujOsobno(k.ref)}>{t(k.idObrazu && !k.wycinek ? 'komiksSceny.narysujJeszczeRaz' : 'komiksSceny.narysujOsobno')}</Przycisk>}
          </div>
        )}
      </section>

      <section className="sekcja-kadru" aria-label={t('komiksKadr.dymki')}>
        <h4>{t('komiksKadr.dymki')}</h4>
        {kadrScenariusza.kwestie.length ? (
          <ul className="kwestie-kadru">
            {kadrScenariusza.kwestie.map((q, i) => (
              <li key={i}><strong>{q.postac || t('komiksWidok.narracja')}{q.rodzaj && q.rodzaj !== 'mowa' && q.postac ? ` (${rodzaj(q.rodzaj)})` : ''}:</strong> {q.tekst}</li>
            ))}
          </ul>
        ) : <p className="ciche">{t('komiksWidok.bezTekstu')}</p>}
        <div className="rzad-przyciskow">
          <Przycisk maly ikona="tabela" onClick={akcje.otworzTabele}>{t('komiksKadr.edytujWTabeli')}</Przycisk>
        </div>
      </section>
    </div>
  );
}
