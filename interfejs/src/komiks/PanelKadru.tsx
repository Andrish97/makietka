// Zakładka „Kadr” w prawym panelu edytora (jeden widok komiksu – Andrzej 31.12): wszystko o zaznaczonym kadrze w jednym
// miejscu – ujęcie, kto jest w kadrze, rysunek sceny z ramką wycinka (do przesuwania), stan pikseli, Wyostrz, Narysuj
// osobno i kwestie kadru. Zaznaczenie wspólne ze scenariuszem i płótnem. Dane: js/app/komiks-widok.js (akcjeWidoku)
// i js/app/komiks-sceny.js (akcjeScen) – React tylko rysuje.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { useJezyk } from '../komponenty/jezyk';
import { RysunekSceny, OCENY, type AkcjeScen, type StanScen } from './Sceny';
import { rodzaj, ZnaczekKarty, type AkcjeWidoku, type KadrScenariusza, type StanWidoku } from './PanelScenariusza';
import { Lista } from '../komponenty/Lista';
import { SwiatWPanelu, type AkcjeObsady } from './Obsada';
import { PanelKomiksu, type CzescKomiksu } from './PanelKomiksu';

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

  if (w.prawy === 'komiks') return <PanelKomiksu key={w.nrPanelu} tryb={w.tryb || ''} akcje={akcje.panel} otwarta={typeof w.kartaStart === 'string' ? w.kartaStart as CzescKomiksu : null} onWroc={akcje.wrocDoKadru} />;
  if (w.prawy) return <SwiatWPanelu key={w.nrPanelu} akcje={obsada} rodzaj={w.prawy} poczatek={typeof w.kartaStart === 'string' ? null : w.kartaStart} onWroc={akcje.wrocDoKadru} />;
  if (!w.jest || !w.strony.length) {
    return (
      <div className="pusty-kadr pusta-historia">
        <p className="ciche">{t('komiksWidok.brakScenariusza')}</p>
        <Przycisk ikona="olowek" title={t('komiksWidok.podpEdytuj')} onClick={() => akcje.edytuj(true)}>{t('komiksWidok.edytuj')}</Przycisk>
        <Przycisk ikona="iskry" title={t('komiksWidok.podpNapiszZAi')} onClick={akcje.napiszZAi}>{t('komiksWidok.napiszZAi')}</Przycisk>
      </div>
    );
  }
  if (w.pusteMiejsce) return <PusteMiejsce w={w} akcje={akcje} />;
  if (!kadrScenariusza) return <p className="ciche pusty-kadr">{t('komiksKadr.zaznacz')}</p>;

  const zrodlo = k?.wycinek ? t('komiksSceny.zrodloWycinek') : k?.rysowanyOsobno ? t('komiksSceny.zrodloOsobno') : t('komiksSceny.zrodloBrak');
  const rysuje = zajety || w.rysuje;
  return (
    <div className="panel-kadru" aria-busy={rysuje || undefined}>
      <header className="naglowek-kadru">
        <h3>{t('komiksWidok.kadr', { nr: kadrScenariusza.nr })} <span className="ciche">· {kadrScenariusza.miejsce ? t('komiksWidok.stronaMiejsce', { nr: kadrScenariusza.strona, miejsce: kadrScenariusza.miejsce }) : t('komiksWidok.strona', { nr: kadrScenariusza.strona })}</span></h3>
      </header>

      {/* 1. obraz ujęcia i jeden główny przycisk */}
      <section className="obraz-kadru" aria-label={t('komiksKadr.obraz')}>
        <div className={`podglad-ujecia${kadrScenariusza.adres ? '' : ' pusty'}`}>
          {kadrScenariusza.adres ? <img src={kadrScenariusza.adres} alt={t('komiksKadr.obraz')} /> : <span className="ciche">{t('komiksKadr.brakObrazu')}</span>}
          {k?.jakosc && <span className={`znaczek-pikseli ${k.jakosc.ocena}`} title={t('komiksSceny.dpi', { dpi: k.jakosc.dpi })}>{t(OCENY[k.jakosc.ocena])}</span>}
        </div>
        {kadrScenariusza.starszy && <p className="uwaga-wyostrzenia" data-starszy="">{t('komiksWidok.starszyWygladOpis')}</p>}
        {w.dopasowanie && (
          <div className="dopasuj-do-miejsca">
            <div className="rzad-przyciskow">
              <Przycisk maly ikona="dopasuj" data-akcja-kadru="dopasuj" title={t('komiksKadr.podpDopasuj')} onClick={() => akcje.dopasuj(false)}>{t('komiksKadr.dopasuj')}</Przycisk>
              {w.dopasowanie.wszystkie > 1 && <button type="button" className="link" data-akcja-kadru="dopasuj-wszystkie" title={t('komiksKadr.podpDopasujWszystkie')} onClick={() => akcje.dopasuj(true)}>{t('komiksKadr.dopasujWszystkie', { n: w.dopasowanie.wszystkie })}</button>}
            </div>
            {w.dopasowanie.przyciete >= 30 && <p className="uwaga-wyostrzenia" data-przyciete="">{t('komiksKadr.mocnoPrzyciete', { proc: w.dopasowanie.przyciete })}</p>}
          </div>
        )}
        <Przycisk rodzaj="glowny" ikona="iskry" className="narysuj-ujecie" disabled={rysuje} data-akcja-kadru="narysuj" title={t('komiksKadr.podpNarysuj')} onClick={() => akcje.narysujUjecie(kadrScenariusza.ref)}>
          {t(kadrScenariusza.obraz ? 'komiksKadr.narysujOdNowa' : 'komiksKadr.narysuj', { koszt: w.kosztKadru || '' })}
        </Przycisk>
        {rysuje && <p className="stan-sceny" role="status">{t('komiksSceny.trwa')}</p>}
        {s.blad && <p className="blad-sceny" role="alert">{s.blad}</p>}
      </section>

      {/* 2. trzy rzeczy: kto i gdzie, przybliżenie i kąt, co się dzieje */}
      <OpisUjecia key={kadrScenariusza.ref} k={kadrScenariusza} slownik={w.slownik} akcje={akcje} />

      {/* 3. dymki kadru – krótko */}
      <section className="sekcja-kadru dymki-kadru" aria-label={t('komiksKadr.dymki')}>
        <h4>{t('komiksKadr.dymki')}</h4>
        {kadrScenariusza.kwestie.length ? (
          <ul className="kwestie-kadru">
            {kadrScenariusza.kwestie.map((q, i) => {
              const tresc = <><strong>{q.postac || t('komiksWidok.narracja')}{q.rodzaj && q.rodzaj !== 'mowa' && q.postac ? ` (${rodzaj(q.rodzaj)})` : ''}:</strong> {q.tekst}</>;
              return (
                <li key={i} data-dymek={q.dymek ? 'jest' : 'brak'}>
                  {q.dymek && q.klucz ? (
                    <button type="button" className="kwestia-kadru" title={t('komiksKadr.pokazDymek')} onClick={() => akcje.pokazDymek(q.klucz as string)}>
                      <span className="tekst-kwestii">{tresc}</span>
                      <span className="znaczek-miejsca jest">{t('komiksMiejsce.naStronie', { nr: q.dymek })}</span>
                    </button>
                  ) : (
                    <span className="kwestia-kadru">
                      <span className="tekst-kwestii">{tresc}</span>
                      {q.klucz && <span className="znaczek-miejsca">{t('komiksKadr.bezDymka')}</span>}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <p className="ciche">{t('komiksWidok.bezTekstu')}</p>}
        {kadrScenariusza.naStronie && kadrScenariusza.kwestie.some((q) => q.klucz && !q.dymek) && (
          <Przycisk maly ikona="dymek" data-akcja-kadru="wstaw-dymki" onClick={akcje.wstawDymki}>{t('komiksKadr.wstawDymki')}</Przycisk>
        )}
        {!kadrScenariusza.naStronie && kadrScenariusza.kwestie.some((q) => q.klucz) && <p className="ciche">{t('komiksKadr.dymkiPoUjeciu')}</p>}
        <button type="button" className="link" onClick={akcje.otworzTabele}>{t('komiksKadr.edytujWTabeli')}</button>
      </section>

      {/* 4. reszta zwinięta */}
      <details className="wiecej-kadru">
        <summary>{t('komiksKadr.wiecej')}</summary>
        {!s.wlaczone ? (
          <div className="sekcja-kadru">
            <p className="ciche">{t('komiksSceny.wylaczoneOpis')}</p>
            <Przycisk maly onClick={sceny.wlacz}>{t('komiksSceny.wlacz')}</Przycisk>
          </div>
        ) : (
          <div className="sekcja-kadru">
            <h4>{t('komiksKadr.scena')}</h4>
            {scena?.idSceny && scena.adres ? (
              <>
                <RysunekSceny scena={scena} wybrany={ref} onWybierz={(r) => akcje.wybierz(r)} onZmien={sceny.ustawWycinek} />
                <p className="ciche podpowiedz-sceny">{t('komiksSceny.podpowiedzRamki')}</p>
              </>
            ) : <p className="ciche">{t('komiksSceny.jakDziala')}</p>}
            {k && (
              <div className="sposob-kadru" data-sposob={k.sposob}>
                <div className="rzad-przyciskow" role="group" aria-label={t('komiksKadr.sposob')}>
                  <Przycisk maly rodzaj={k.sposob === 'wycinek' ? 'glowny' : undefined} aria-pressed={k.sposob === 'wycinek'} data-sposob-kadru="wycinek" title={t('komiksKadr.podpWycinek')} disabled={rysuje} onClick={() => sceny.ustawSposob(k.ref, 'wycinek')}>{t('komiksKadr.sposobWycinek')}</Przycisk>
                  <Przycisk maly rodzaj={k.sposob === 'rysunek' ? 'glowny' : undefined} aria-pressed={k.sposob === 'rysunek'} data-sposob-kadru="rysunek" title={t('komiksKadr.podpRysunek')} disabled={rysuje} onClick={() => sceny.ustawSposob(k.ref, 'rysunek')}>{t('komiksKadr.sposobRysunek', { koszt: k.kosztRysunku })}</Przycisk>
                </div>
                <p className="ciche">{t(`komiksKadr.powod_${k.powod || 'plan'}`)}{k.powod === 'wybor' && <> <button type="button" className="link" onClick={() => sceny.ustawSposob(k.ref, null)}>{t('komiksKadr.sposobAuto')}</button></>}</p>
                <span className="znaczki-kadru">
                  <span className={`znaczek-zrodla${k.wycinek ? ' wycinek' : ''}`}>{zrodlo}</span>
                  {k.osobny && <span className="znaczek-zrodla">{t('komiksSceny.innyKat')}</span>}
                  {k.wyostrzony && <span className="znaczek-zrodla wycinek">{t('komiksSceny.wyostrzony')}</span>}
                </span>
              </div>
            )}
            {k && k.skala > 1 && <p className="uwaga-wyostrzenia">{t('komiksSceny.wyostrzOpis', { dpi: k.jakosc?.dpi ?? 0 })}</p>}
            {scena && (
              <div className="rzad-przyciskow">
                {!scena.idSceny && <Przycisk maly ikona="iskry" disabled={rysuje} data-akcja-kadru="scena" title={t('komiksSceny.podpScena')} onClick={() => sceny.rysujScene(scena.klucz)}>{t('komiksSceny.rysujScene', { koszt: scena.koszt })}</Przycisk>}
                {k && k.skala > 1 && <Przycisk maly ikona="iskry" disabled={rysuje} data-akcja-kadru="wyostrz" title={t('komiksSceny.wyostrzKoszt', { zl: k.kosztWyostrzenia || '' })} onClick={() => sceny.wyostrz(k.ref)}>{t('komiksSceny.wyostrz')}</Przycisk>}
                {k && !k.osobny && k.rysowanyOsobno && <Przycisk maly disabled={rysuje} title={t('komiksSceny.podpWrocDoWycinka')} onClick={() => sceny.wrocDoWycinka(k.ref)}>{t('komiksSceny.wrocDoWycinka')}</Przycisk>}
                {k && <Przycisk maly ikona="iskry" disabled={rysuje} data-akcja-kadru="osobno" title={t('komiksSceny.podpOsobno')} onClick={() => sceny.narysujOsobno(k.ref)}>{t(k.idObrazu && !k.wycinek ? 'komiksSceny.narysujJeszczeRaz' : 'komiksSceny.narysujOsobno')}</Przycisk>}
              </div>
            )}
          </div>
        )}
        {kadrScenariusza.naStronie && (
          <div className="sekcja-kadru uklad-kadru" aria-label={t('komiksUklad.naglowek')}>
            <h4>{t('komiksUklad.naglowek')}</h4>
            <p className="ciche">{t('komiksUklad.rynnaPodpowiedz')}</p>
            <div className="rzad-przyciskow">
              <Przycisk maly data-uklad-kadru="polacz" title={t('komiksUklad.podpPolacz')} onClick={() => akcje.ukladKadru(kadrScenariusza.ref, 'polacz')}>{t('komiksUklad.polacz')}</Przycisk>
              <Przycisk maly data-uklad-kadru="podziel" title={t('komiksUklad.podpPodziel')} onClick={() => akcje.ukladKadru(kadrScenariusza.ref, 'podziel')}>{t('komiksUklad.podziel')}</Przycisk>
              <Przycisk maly data-uklad-kadru="spad" title={t('komiksUklad.podpSpad')} onClick={() => akcje.ukladKadru(kadrScenariusza.ref, 'spad')}>{t('komiksUklad.spad')}</Przycisk>
            </div>
          </div>
        )}
      </details>
    </div>
  );
}

// Kafelki przybliżenia i kąta: mały rysunek ramki z postacią zamiast listy nazw.
function RysunekUjecia({ id }: { id: string }) {
  const postac = (x: number, y: number, s: number, tyl = false) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx="0" cy="-14" r="5" fill={tyl ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.6 / s} />
      <path d="M-7 10 L-6 -4 Q0 -9 6 -4 L7 10 Z" fill="currentColor" opacity="0.55" />
      <path d="M-5 10 L-5 24 M5 10 L5 24" stroke="currentColor" strokeWidth={2 / s} />
    </g>
  );
  let tresc: React.ReactNode;
  switch (id) {
    case 'ogolny': tresc = <><path d="M2 30 H46" stroke="currentColor" strokeWidth="1" opacity="0.5" /><path d="M6 30 L12 18 L18 30 M30 30 L36 14 L44 30" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />{postac(24, 24, 0.28)}</>; break;
    case 'pelny': tresc = postac(24, 18, 0.55); break;
    case 'sredni': tresc = postac(24, 28, 1); break;
    case 'zblizenie': tresc = <><circle cx="24" cy="20" r="11" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="20" cy="18" r="1.3" fill="currentColor" /><circle cx="28" cy="18" r="1.3" fill="currentColor" /><path d="M20 24 Q24 27 28 24" fill="none" stroke="currentColor" strokeWidth="1.3" /></>; break;
    case 'detal': tresc = <><circle cx="24" cy="18" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M24 12 V18 L28 20" stroke="currentColor" strokeWidth="1.4" fill="none" /></>; break;
    case 'zGory': tresc = <><path d="M8 30 L14 8 H34 L40 30 Z" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" /><circle cx="24" cy="18" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" /><ellipse cx="24" cy="23" rx="6" ry="3" fill="currentColor" opacity="0.55" /></>; break;
    case 'zDolu': tresc = <><path d="M12 32 L16 4 M36 32 L32 4" stroke="currentColor" strokeWidth="1" opacity="0.4" /><g transform="translate(24 24) scale(0.95 1.15)"><circle cx="0" cy="-15" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M-9 10 L-5 -9 Q0 -12 5 -9 L9 10 Z" fill="currentColor" opacity="0.55" /></g></>; break;
    case 'zaPlecami': tresc = <>{postac(34, 20, 0.35)}<g transform="translate(14 30)"><circle cx="0" cy="-12" r="8" fill="currentColor" /><path d="M-14 8 Q-12 -4 0 -4 Q12 -4 14 8 Z" fill="currentColor" opacity="0.8" /></g></>; break;
    default: tresc = <text x="24" y="22" textAnchor="middle" fontSize="11" fill="currentColor">A</text>;
  }
  return <svg viewBox="0 0 48 34" width="48" height="34" aria-hidden="true"><rect x="0.5" y="0.5" width="47" height="33" rx="3" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.6" />{tresc}</svg>;
}

// Opis ujęcia (Andrzej 31.12: ma być prosto): kto i gdzie (miniatury kart; klik w postać – emocja, strój, co robi),
// przybliżenie i kąt (kafelki z rysunkiem), co się dzieje (jedno pole). Zmiana idzie prosto do scenariusza; z tych pól
// Makietka składa polecenie dla AI i sama wybiera sposób (wycinek sceny albo nowy rysunek).
function OpisUjecia({ k, slownik, akcje }: { k: KadrScenariusza; slownik: StanWidoku['slownik']; akcje: AkcjeWidoku }) {
  const [opis, ustawOpis] = useState(k.opis);
  const [gra, ustawGre] = useState(k.gra);
  const [kto, ustawKto] = useState<string | null>(null);
  useEffect(() => { ustawOpis(k.opis); ustawGre(k.gra); }, [k.opis, k.gra]);
  const emocje = [{ wartosc: '', tekst: t('komiksKadr.emocjaBrak') }, ...(slownik?.emocje || []).map((e) => ({ wartosc: e, tekst: e }))];
  const zEmocja = (e: string) => (e && !emocje.some((x) => x.wartosc === e) ? [...emocje, { wartosc: e, tekst: e }] : emocje);
  const zapiszGre = (nowa: typeof gra) => { ustawGre(nowa); akcje.zmienKadr(k.ref, { gra: nowa }); };
  const nr = kto ? gra.findIndex((g) => g.imie.toLowerCase() === kto.toLowerCase()) : -1;
  const g = nr >= 0 ? gra[nr] : null;
  const zmien = (zm: Partial<(typeof gra)[number]>) => gra.map((x, j) => (j === nr ? { ...x, ...zm } : x));
  const stroje = g ? [{ wartosc: '', tekst: t('komiksKadr.strojZKarty') }, ...(g.stroje || []).map((x) => ({ wartosc: x.nazwa, tekst: x.wiek ? `${x.nazwa} · ${x.wiek}` : x.nazwa })),
    ...(g.stroj && !(g.stroje || []).some((x) => x.nazwa === g.stroj) ? [{ wartosc: g.stroj, tekst: g.stroj }] : [])] : [];
  const karta = (x: KadrScenariusza['karty'][number]) => {
    const wGrze = x.rodzaj === 'postacie' && gra.some((y) => y.imie.toLowerCase() === x.nazwa.toLowerCase());
    if (!wGrze) return akcje.karta(x);
    ustawKto(kto && kto.toLowerCase() === x.nazwa.toLowerCase() ? null : x.nazwa);
  };
  const wybranaKarta = kto ? k.karty.find((x) => x.rodzaj === 'postacie' && x.nazwa.toLowerCase() === kto.toLowerCase()) : null;
  return (
    <>
      <section className="sekcja-kadru kto-gdzie" aria-label={t('komiksKadr.ktoGdzie')}>
        <h4>{t('komiksKadr.ktoGdzie')}</h4>
        {k.karty.length ? (
          <div className="znaczki-swiata">
            {k.karty.map((x, i) => (
              <span key={i} className={`miejsce-znaczka${kto && x.nazwa.toLowerCase() === kto.toLowerCase() ? ' wybrany' : ''}`}>
                <ZnaczekKarty k={x} akcje={{ ...akcje, karta } as AkcjeWidoku} />
              </span>
            ))}
          </div>
        ) : <p className="ciche">{t('komiksKadr.nikogo')}</p>}
        {g && (
          <div className="gra-postaci" data-postac={g.imie}>
            <label className="pole"><span>{t('komiksKadr.emocjaKrotko')}</span>
              <Lista opcje={zEmocja(g.emocja)} wartosc={g.emocja} etykieta={t('komiksKadr.emocja', { imie: g.imie })} onZmiana={(v) => zapiszGre(zmien({ emocja: v }))} />
            </label>
            <label className="pole"><span>{t('komiksKadr.stroj')}</span>
              <Lista opcje={stroje} wartosc={g.stroj || ''} etykieta={t('komiksKadr.strojPostaci', { imie: g.imie })} onZmiana={(v) => zapiszGre(zmien({ stroj: v }))} />
            </label>
            <label className="pole"><span>{t('komiksKadr.coRobiKrotko')}</span>
              <input type="text" value={g.robi} placeholder={t('komiksKadr.coRobi')} aria-label={t('komiksKadr.coRobiPostac', { imie: g.imie })}
                onChange={(e) => ustawGre(zmien({ robi: e.target.value }))}
                onBlur={() => { if (g.robi !== (k.gra[nr]?.robi || '')) zapiszGre(gra); }} />
            </label>
            {wybranaKarta && <button type="button" className="link" data-akcja-kadru="karta" onClick={() => akcje.karta(wybranaKarta)}>{t('komiksKadr.otworzKarte')}</button>}
          </div>
        )}
      </section>
      <section className="sekcja-kadru przyblizenie" aria-label={t('komiksKadr.przyblizenie')}>
        <h4>{t('komiksKadr.przyblizenie')}</h4>
        <div className="kafelki-ujec" role="radiogroup" aria-label={t('komiksKadr.przyblizenie')}>
          {[{ id: '', nazwa: t('komiksKadr.ujecieAuto') }, ...(slownik?.ujecia || [])].map((u) => (
            <button key={u.id || 'auto'} type="button" role="radio" aria-checked={k.idUjecia === u.id} className="kafelek-ujecia" data-ujecie={u.id || 'auto'} title={u.nazwa}
              onClick={() => akcje.zmienKadr(k.ref, { ujecie: u.id })}>
              <RysunekUjecia id={u.id} />
              <span>{u.nazwa}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="sekcja-kadru co-sie-dzieje" aria-label={t('komiksKadr.coSieDzieje')}>
        <h4>{t('komiksKadr.coSieDzieje')}</h4>
        <textarea rows={3} value={opis} aria-label={t('komiksKadr.coSieDzieje')} placeholder={t('komiksKadr.coSieDziejePodpowiedz')} onChange={(e) => ustawOpis(e.target.value)} onBlur={() => { if (opis.trim() !== k.opis) akcje.zmienKadr(k.ref, { opis }); }} />
      </section>
    </>
  );
}

// Puste miejsce układu zaznaczone na stronie (komiks układany ręcznie, 1.01.2027): wybór ujęcia ze scenariusza – trafia
// do tego kadru (z obrazem, gdy go ma; rysunek potem w kształcie miejsca) – albo własny obraz z urządzenia.
function PusteMiejsce({ w, akcje }: { w: StanWidoku; akcje: AkcjeWidoku }) {
  const plik = useRef<HTMLInputElement>(null);
  const m = w.pusteMiejsce!;
  const wolne = (k: KadrScenariusza) => !k.nrStrony;
  return (
    <div className="panel-kadru puste-miejsce" data-puste-miejsce={m.id}>
      <header className="naglowek-kadru">
        <h3>{t('komiksMiejsce.tytul', { nr: m.nr })}{m.ksztalt && <span className="ciche"> · {m.ksztalt}</span>}</h3>
      </header>
      <p className="ciche">{t('komiksMiejsce.opis')}</p>
      {w.strony.map((st) => (
        <section key={st.nr} className="sekcja-kadru">
          <h4>{t('komiksWidok.strona', { nr: st.nr })}{st.miejsce ? ` · ${st.miejsce}` : ''}</h4>
          <ul className="ujecia-do-miejsca">
            {st.kadry.map((k) => (
              <li key={k.ref}>
                <button type="button" className={`ujecie-do-miejsca${wolne(k) ? '' : ' zajete'}`} data-ref={k.ref} onClick={() => akcje.przypiszUjecie(k.ref)}>
                  {k.adres ? <img src={k.adres} alt="" /> : <span className="bez-obrazu" aria-hidden="true" />}
                  <span className="opis-ujecia-do-miejsca">
                    <strong>{t('komiksWidok.kadr', { nr: k.nr })}</strong>{k.ujecie && <span className="ciche"> · {k.ujecie}</span>}
                    {k.opis && <span className="ciche">{k.opis}</span>}
                  </span>
                  <span className={`znaczek-miejsca${k.nrStrony ? ' jest' : ''}`}>{k.nrStrony ? t('komiksMiejsce.naStronie', { nr: k.nrStrony }) : t('komiksMiejsce.bezMiejsca')}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="rzad-przyciskow">
        <Przycisk ikona="obraz" onClick={() => plik.current?.click()}>{t('komiksMiejsce.wgraj')}</Przycisk>
        <input ref={plik} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) akcje.wgrajDoMiejsca(f); e.target.value = ''; }} />
      </div>
    </div>
  );
}
