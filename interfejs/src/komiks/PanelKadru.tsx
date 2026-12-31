// Zakładka „Kadr” w prawym panelu edytora (jeden widok komiksu – Andrzej 31.12): wszystko o zaznaczonym kadrze w jednym
// miejscu – ujęcie, kto jest w kadrze, rysunek sceny z ramką wycinka (do przesuwania), stan pikseli, Wyostrz, Narysuj
// osobno i kwestie kadru. Zaznaczenie wspólne ze scenariuszem i płótnem. Dane: js/app/komiks-widok.js (akcjeWidoku)
// i js/app/komiks-sceny.js (akcjeScen) – React tylko rysuje.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';
import { RysunekSceny, OCENY, type AkcjeScen, type StanScen } from './Sceny';
import { rodzaj, ZnaczekKarty, type AkcjeWidoku, type KadrScenariusza, type StanWidoku } from './PanelScenariusza';
import { Lista } from '../komponenty/Lista';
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
      </header>

      <OpisUjecia key={kadrScenariusza.ref} k={kadrScenariusza} slownik={w.slownik} akcje={akcje} />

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
        {k && s.wlaczone && (
          <div className="sposob-kadru" data-sposob={k.sposob}>
            <div className="rzad-przyciskow" role="group" aria-label={t('komiksKadr.sposob')}>
              <Przycisk maly rodzaj={k.sposob === 'wycinek' ? 'glowny' : undefined} aria-pressed={k.sposob === 'wycinek'} data-sposob-kadru="wycinek" disabled={zajety} onClick={() => sceny.ustawSposob(k.ref, 'wycinek')}>{t('komiksKadr.sposobWycinek')}</Przycisk>
              <Przycisk maly rodzaj={k.sposob === 'rysunek' ? 'glowny' : undefined} aria-pressed={k.sposob === 'rysunek'} data-sposob-kadru="rysunek" disabled={zajety} onClick={() => sceny.ustawSposob(k.ref, 'rysunek')}>{t('komiksKadr.sposobRysunek', { koszt: k.kosztRysunku })}</Przycisk>
            </div>
            <p className="ciche">{t(`komiksKadr.powod_${k.powod || 'plan'}`)}{k.powod === 'wybor' && <> <button type="button" className="link" onClick={() => sceny.ustawSposob(k.ref, null)}>{t('komiksKadr.sposobAuto')}</button></>}</p>
          </div>
        )}
        {k && (
          <span className="znaczki-kadru">
            <span className={`znaczek-zrodla${k.wycinek ? ' wycinek' : ''}`}>{zrodlo}</span>
            {k.osobny && <span className="znaczek-zrodla">{t('komiksSceny.innyKat')}</span>}
            {k.jakosc && <span className={`znaczek-pikseli ${k.jakosc.ocena}`} title={t('komiksSceny.dpi', { dpi: k.jakosc.dpi })}>{t(OCENY[k.jakosc.ocena])}</span>}
            {k.wyostrzony && <span className="znaczek-zrodla wycinek">{t('komiksSceny.wyostrzony')}</span>}
          </span>
        )}
        {kadrScenariusza.starszy && <p className="uwaga-wyostrzenia" data-starszy="">{t('komiksWidok.starszyWygladOpis')}</p>}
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

      {kadrScenariusza.naStronie && (
        <section className="sekcja-kadru uklad-kadru" aria-label={t('komiksUklad.naglowek')}>
          <h4>{t('komiksUklad.naglowek')}</h4>
          <p className="ciche">{t('komiksUklad.rynnaPodpowiedz')}</p>
          <div className="rzad-przyciskow">
            <Przycisk maly data-uklad-kadru="polacz" onClick={() => akcje.ukladKadru(kadrScenariusza.ref, 'polacz')}>{t('komiksUklad.polacz')}</Przycisk>
            <Przycisk maly data-uklad-kadru="podziel" onClick={() => akcje.ukladKadru(kadrScenariusza.ref, 'podziel')}>{t('komiksUklad.podziel')}</Przycisk>
            <Przycisk maly data-uklad-kadru="spad" onClick={() => akcje.ukladKadru(kadrScenariusza.ref, 'spad')}>{t('komiksUklad.spad')}</Przycisk>
          </div>
        </section>
      )}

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

// Opis ujęcia krok po kroku (Andrzej 31.12: „opis, który klarownie nas prowadzi, żeby dostać jak najlepsze ujęcia pod
// wybrane kryteria przybliżenia, emocji”): ujęcie, każda postać – emocja i co robi, potem co się dzieje. Zmiana idzie
// prosto do scenariusza; z tych pól Makietka składa polecenie dla AI i wybiera sposób (wycinek albo nowy rysunek).
function OpisUjecia({ k, slownik, akcje }: { k: KadrScenariusza; slownik: StanWidoku['slownik']; akcje: AkcjeWidoku }) {
  const [opis, ustawOpis] = useState(k.opis);
  const [gra, ustawGre] = useState(k.gra);
  useEffect(() => { ustawOpis(k.opis); ustawGre(k.gra); }, [k.opis, k.gra]);
  const ujecia = [{ wartosc: '', tekst: t('komiksKadr.ujecieAuto') }, ...(slownik?.ujecia || []).map((u) => ({ wartosc: u.id, tekst: u.nazwa }))];
  const emocje = [{ wartosc: '', tekst: t('komiksKadr.emocjaBrak') }, ...(slownik?.emocje || []).map((e) => ({ wartosc: e, tekst: e }))];
  // emocja spoza słownika (wpisana w tabeli) też musi być na liście
  const zEmocja = (e: string) => (e && !emocje.some((x) => x.wartosc === e) ? [...emocje, { wartosc: e, tekst: e }] : emocje);
  const zapiszGre = (nowa: typeof gra) => { ustawGre(nowa); akcje.zmienKadr(k.ref, { gra: nowa }); };
  return (
    <section className="sekcja-kadru opis-ujecia" aria-label={t('komiksKadr.opisUjecia')}>
      <h4>{t('komiksKadr.opisUjecia')}</h4>
      <label className="pole"><span>{t('komiksKadr.ujecie')}</span>
        <Lista opcje={ujecia} wartosc={k.idUjecia} etykieta={t('komiksKadr.ujecie')} onZmiana={(v) => akcje.zmienKadr(k.ref, { ujecie: v })} />
      </label>
      {gra.map((g, i) => (
        <fieldset key={g.imie} className="gra-postaci">
          <legend>{g.imie}</legend>
          <Lista opcje={zEmocja(g.emocja)} wartosc={g.emocja} etykieta={t('komiksKadr.emocja', { imie: g.imie })} onZmiana={(v) => zapiszGre(gra.map((x, j) => (j === i ? { ...x, emocja: v } : x)))} />
          <input type="text" value={g.robi} placeholder={t('komiksKadr.coRobi')} aria-label={t('komiksKadr.coRobiPostac', { imie: g.imie })}
            onChange={(e) => ustawGre(gra.map((x, j) => (j === i ? { ...x, robi: e.target.value } : x)))}
            onBlur={() => { if (g.robi !== (k.gra[i]?.robi || '')) zapiszGre(gra); }} />
        </fieldset>
      ))}
      <label className="pole"><span>{t('komiksKadr.coSieDzieje')}</span>
        <textarea rows={3} value={opis} placeholder={t('komiksKadr.coSieDziejePodpowiedz')} onChange={(e) => ustawOpis(e.target.value)} onBlur={() => { if (opis.trim() !== k.opis) akcje.zmienKadr(k.ref, { opis }); }} />
      </label>
    </section>
  );
}
