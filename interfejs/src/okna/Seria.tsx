// Okno „Seria” (#dlg-seria): ustawienia powielania stron z tabeli. Formularz trzyma ten komponent; podsumowanie,
// braki i potrzebne kolumny liczy js/dane.js (akcjeSerii.oblicz) z formy jeszcze przed zapisaniem. Tam też jest
// zapis, usuwanie, dopisywanie kolumn i szablon Excela. Listy rozwijane to PoleWyboru (własny wygląd na <select>,
// po który sięgają testy). Identyfikatory i nazwy pól jak w dawnym HTML.
import { useRef, useState, useSyncExternalStore } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Dzialy } from '../komponenty/Dzialy';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';
import { PoleWyboru, type OpcjaWyboru } from '../komponenty/PoleWyboru';
import { Segmenty } from '../komponenty/Segmenty';
import { zZnacznikami } from '../komponenty/Znaczniki';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

interface WierszDodatkowej { tabela: string; kiedy: string[]; co: string; pierwszy: string; klucz?: number }
interface Forma {
  nazwa: string; tabela: string; tryb: 'tabela' | 'stala'; ile: string; uklad: 'szeroki' | 'dlugi';
  dopelnij: boolean; pilnuj_stron: boolean; dodatkowe: WierszDodatkowej[];
}
interface Obliczone {
  podsumowanie: string; braki: string; polaOpis: string; brakKolumn: number; maTabele: boolean; maBloki: boolean;
  rozkladowki: boolean; moznaDodacTabele: boolean; kolumnyGlownej: string[];
}
interface StanSerii { nr: number; forma: Forma | null; tabele: { id: string; tekst: string }[]; znacznik: string }
export interface AkcjeSerii {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanSerii;
  oblicz: (f: Forma) => Obliczone | null;
  dodajTabele: (f: Forma) => WierszDodatkowej | null;
  dodajKolumny: (f: Forma) => string;
  szablon: (f: Forma) => void;
  usun: () => void;
  zapisz: (f: Forma) => void;
  anuluj: () => void;
}

function Dodatkowa({ w, tabele, kolumny, zmien, usun }: {
  w: WierszDodatkowej; tabele: OpcjaWyboru[]; kolumny: string[]; zmien: (z: Partial<WierszDodatkowej>) => void; usun: () => void;
}) {
  const pierwsza = w.kiedy[0] && kolumny.includes(w.kiedy[0]) ? w.kiedy[0] : '';
  // Kolejne kolumny, których zmiana też zaczyna nowy wiersz: tyle list, ile wybranych, i jedna pusta na następną.
  const dalsze = pierwsza ? [...new Set(w.kiedy.slice(1))].filter((k) => k !== pierwsza && kolumny.includes(k)) : [];
  const wolne = kolumny.filter((k) => k !== pierwsza && !dalsze.includes(k));
  const listy = pierwsza ? [...dalsze, ...(wolne.length ? [''] : [])] : [];
  const n = w.klucz;
  return (
    <div className="wiersz-dodatkowej">
      <label className="pole"><span>{t('dane.tabela')}</span>
        <PoleWyboru name={`dodatkowa-${n}-tabela`} pole="tabela" opcje={tabele} wartosc={w.tabela} onZmiana={(tabela) => zmien({ tabela })} />
      </label>
      <label className="pole"><span>{t('seria.nowyWiersz')}</span>
        <PoleWyboru name={`dodatkowa-${n}-kiedy`} pole="kiedy" wartosc={pierwsza ? `k:${pierwsza}` : ''}
          opcje={[{ wartosc: '', tekst: t('dane.coStalaLiczbe') }, ...kolumny.map((k) => ({ wartosc: `k:${k}`, tekst: t('dane.gdyZmieniSieKolumna', { k }) }))]}
          onZmiana={(v) => zmien({ kiedy: v ? [v.slice(2), ...dalsze.filter((k) => k !== v.slice(2))] : [] })} />
      </label>
      {listy.map((wartosc, i) => (
        <label className="pole" key={i}><span>{t('dane.alboKolumna')}</span>
          <PoleWyboru name={`dodatkowa-${n}-wiecej-${i}`} pole="kiedy-wiecej" wartosc={wartosc}
            opcje={[{ wartosc: '', tekst: wartosc ? t('dane.usunTeKolumne') : t('dane.zadnaWiecej') }, ...[...(wartosc ? [wartosc] : []), ...wolne].map((k) => ({ wartosc: k, tekst: t('seria.nazwaKolumny', { k }) }))]}
            onZmiana={(v) => {
              const nowe = [...dalsze];
              if (i < nowe.length) { if (v) nowe[i] = v; else nowe.splice(i, 1); } else if (v) nowe.push(v);
              zmien({ kiedy: [pierwsza, ...nowe] });
            }} />
        </label>
      ))}
      <label className="pole waskie" hidden={Boolean(pierwsza)}><span>{t('seria.nowyWierszCo')}</span>
        <input data-pole="co" type="number" min={1} max={2000} step={1} inputMode="numeric" value={w.co} onChange={(e) => zmien({ co: e.target.value })} />
      </label>
      <label className="pole waskie" hidden={Boolean(pierwsza)} title={t('dane.gdyPierwszyOkresJest')}><span>{t('seria.pierwszyWierszPrzez')}</span>
        <input data-pole="pierwszy" type="number" min={1} max={2000} step={1} inputMode="numeric" placeholder={t('seria.tyleSamo')} value={w.pierwszy} onChange={(e) => zmien({ pierwszy: e.target.value })} />
      </label>
      <button type="button" className="przycisk-ikona" data-usun-dodatkowa="" title={t('dane.usunTeTabeleZ')} aria-label={t('dane.usunTabeleDodatkowa')} onClick={usun}><Ikona nazwa="zamknij" /></button>
    </div>
  );
}

function FormularzSerii({ akcje, poczatek, tabele, znacznik }: { akcje: AkcjeSerii; poczatek: Forma; tabele: StanSerii['tabele']; znacznik: string }) {
  const licznik = useRef(0);
  const [f, ustawF] = useState<Forma>(() => ({ ...poczatek, dodatkowe: poczatek.dodatkowe.map((d) => ({ ...d, klucz: (licznik.current += 1) })) }));
  const w = akcje.oblicz(f);
  if (!w) return null;
  const zmien = (z: Partial<Forma>) => ustawF((x) => ({ ...x, ...z }));
  const tryb = w.maTabele ? f.tryb : 'stala';
  const dlugi = w.maTabele && tryb === 'tabela' && f.uklad === 'dlugi';
  const opcjeTabel = tabele.map((x) => ({ wartosc: x.id, tekst: x.tekst }));
  const zmienDodatkowa = (klucz: number | undefined, z: Partial<WierszDodatkowej>) => ustawF((x) => ({ ...x, dodatkowe: x.dodatkowe.map((d) => (d.klucz === klucz ? { ...d, ...z } : d)) }));
  return (
    <form className="formularz" onSubmit={(e) => { e.preventDefault(); akcje.zapisz(f); }}>
      <div className="naglowek-dialogu">
        <h2 id="seria-tytul">{t('dlgSeria.seria')}</h2>
        <button type="button" className="przycisk-ikona x-okna" value="anuluj" aria-label={t('dlgSeria.zamknij')} onClick={akcje.anuluj}><Ikona nazwa="zamknij" /></button>
      </div>
      {/* Działy (komponenty/Dzialy.tsx): powielanie, rozkładówki (tylko przy rozkładówkach), dodatkowe tabele, pola stron.
          Podsumowanie i braki danych bez data-dzial – widać je w każdym dziale. */}
      <Dzialy etykieta={t('dlgSeria.dzialy')} dzialy={[
        { id: 'powielanie', nazwa: t('dlgSeria.dzialPowielanie'), ikona: 'strony' },
        { id: 'rozkladowki', nazwa: t('seriaPoleStrony.rozkladowki'), ikona: 'rozkladowka' },
        { id: 'dodatkowe', nazwa: t('seriaDodatkowe.dodatkoweTabele'), ikona: 'tabela', licznik: f.dodatkowe.length },
        { id: 'pola', nazwa: t('dlgSeria.dzialPola'), ikona: 'dane' },
      ]}>
      <p className="podpowiedz" data-dzial="powielanie">{t('dlgSeria.stronyZTaSama')}</p>
      <div className="rzad" data-dzial="powielanie">
        <label className="pole"><span>{t('dlgSeria.nazwaSerii')}</span>
          <input name="nazwa" required maxLength={60} placeholder={t('dlgSeria.npDniTygodnieMiesiace')} value={f.nazwa} onChange={(e) => zmien({ nazwa: e.target.value })} />
        </label>
        <label className="pole"><span>{t('dlgSeria.daneZTabeli')}</span>
          <PoleWyboru name="tabela" opcje={[{ wartosc: '', tekst: t('seria.bezTabeli') }, ...opcjeTabel]} wartosc={f.tabela} onZmiana={(tabela) => zmien({ tabela })} />
        </label>
      </div>
      <fieldset className="grupa-pol grupa-w-dziale" data-dzial="powielanie">
        <legend>{t('dlgSeria.ileRazyPowielic')}</legend>
        <Segmenty nazwa="tryb" etykieta={t('dlgSeria.ileRazyPowielic')} wartosc={tryb} onZmiana={(v) => zmien({ tryb: v })}
          opcje={[{ wartosc: 'tabela', tekst: t('dlgSeria.tyleIleWierszyTabeli'), wylaczona: !w.maTabele }, { wartosc: 'stala', tekst: t('dlgSeria.stalaLiczbeRazy') }]} />
        <label className="pole waskie" id="seria-pole-ile" hidden={tryb !== 'stala'}><span>{t('seriaPoleIle.liczbaPowielen')}</span>
          <input name="ile" type="number" min={1} max={2000} step={1} inputMode="numeric" value={f.ile} onChange={(e) => zmien({ ile: e.target.value })} />
        </label>
      </fieldset>
      <fieldset className="grupa-pol grupa-w-dziale" data-dzial="powielanie" id="seria-pole-uklad" hidden={!(w.maTabele && tryb === 'tabela')}>
        <legend>{t('seriaPoleUklad.jakCzytacTabele')}</legend>
        <Segmenty nazwa="uklad" etykieta={t('seriaPoleUklad.jakCzytacTabele')} wartosc={f.uklad} onZmiana={(v) => zmien({ uklad: v })}
          opcje={[{ wartosc: 'szeroki', tekst: t('seriaPoleUklad.wierszNaCalyBlok') }, { wartosc: 'dlugi', tekst: t('seriaPoleUklad.wierszNaKazdaStrone') }]} />
        <label className="przelacznik" id="seria-pole-dopelnij" hidden={!dlugi}>
          <input type="checkbox" name="dopelnij" checked={f.dopelnij} onChange={(e) => zmien({ dopelnij: e.target.checked })} /><span>{t('seriaPoleDopelnij.dokonczOstatniBlokStronami')}</span>
        </label>
        <p className="podpowiedz" id="seria-opis-konca" hidden={!dlugi || f.dopelnij}>{t('seriaOpisKonca.seriaKonczySieNa')}</p>
        <p className="podpowiedz" id="seria-opis-pomijania">{zZnacznikami(t('seria.opisPomijania', { znacznik }))}</p>
      </fieldset>
      <fieldset className="grupa-pol" data-dzial="rozkladowki" id="seria-pole-strony" hidden={!w.rozkladowki}>
        <legend>{t('seriaPoleStrony.rozkladowki')}</legend>
        <label className="przelacznik">
          <input type="checkbox" name="pilnuj_stron" checked={f.pilnuj_stron} onChange={(e) => zmien({ pilnuj_stron: e.target.checked })} /><span>{t('seriaPoleStrony.pilnujLewejIPrawej')}</span>
        </label>
        <p className="podpowiedz">{t('seriaPoleStrony.stronaZaprojektowanaJakoLewa')}</p>
      </fieldset>
      <fieldset className="grupa-pol" data-dzial="dodatkowe" id="seria-dodatkowe">
        <legend>{t('seriaDodatkowe.dodatkoweTabele')}</legend>
        <p className="podpowiedz">{zZnacznikami(t('seria.opisDodatkowych'))}</p>
        <div id="seria-dodatkowe-lista">
          {f.dodatkowe.map((d) => (
            <Dodatkowa key={d.klucz} w={d} tabele={opcjeTabel} kolumny={w.kolumnyGlownej} zmien={(z) => zmienDodatkowa(d.klucz, z)}
              usun={() => ustawF((x) => ({ ...x, dodatkowe: x.dodatkowe.filter((y) => y.klucz !== d.klucz) }))} />
          ))}
        </div>
        <div className="rzad-przyciskow">
          <button type="button" className="przycisk" id="seria-dodaj-tabele" disabled={!w.moznaDodacTabele}
            onClick={() => { const nowa = akcje.dodajTabele(f); if (nowa) zmien({ dodatkowe: [...f.dodatkowe, { ...nowa, klucz: (licznik.current += 1) }] }); }}>
            <Ikona nazwa="plus" />{t('seriaDodajTabele.dodajTabele')}
          </button>
        </div>
      </fieldset>
      <fieldset className="grupa-pol" data-dzial="pola" id="seria-pola">
        <legend>{t('seriaPola.daneKtorychPotrzebujaStrony')}</legend>
        <p className="podpowiedz" id="seria-pola-opis">{w.polaOpis}</p>
        <div className="rzad-przyciskow">
          <button type="button" className="przycisk" id="seria-dodaj-kolumny" hidden={!w.brakKolumn} onClick={() => zmien({ tabela: akcje.dodajKolumny(f) })}>
            <Ikona nazwa="plus" />{w.maTabele ? t('dane.dodajBrakujaceKolumnyDo') : t('dane.utworzTabeleZTych')}
          </button>
          <button type="button" className="przycisk" id="seria-szablon" hidden={!w.maBloki} title={t('seriaSzablon.plikExcelaZKolumnami')} onClick={() => akcje.szablon(f)}>
            <Ikona nazwa="pobierz" />{t('seriaSzablon.pobierzSzablonDanychExcel')}
          </button>
        </div>
      </fieldset>
      <p className="podpowiedz podsumowanie-dzialu" id="seria-podsumowanie">{w.podsumowanie}</p>
      <p className="podpowiedz uwaga-danych" id="seria-braki" role="status" hidden={!w.braki}>{w.braki}</p>
      </Dzialy>
      <div className="przyciski-dialogu">
        <button type="button" className="przycisk-ikona niebezpieczny-ikona" id="seria-usun" title={t('seriaUsun.usunSerieStronyZostaja')} aria-label={t('seriaUsun.usunSerie')} onClick={akcje.usun}><Ikona nazwa="kosz" /></button>
        <span className="odstep" />
        <button type="button" className="przycisk" value="anuluj" onClick={akcje.anuluj}>{t('dlgSeria.anuluj')}</button>
        <button type="submit" className="przycisk glowny" value="ok" id="zapisz-serie">{t('zapiszSerie.zapisz')}</button>
      </div>
    </form>
  );
}

export function OknoSerii({ akcje }: { akcje: AkcjeSerii }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  if (!s.forma) return null;
  // Każde otwarcie (nr) zaczyna formularz od zapisanej serii.
  return <FormularzSerii key={s.nr} akcje={akcje} poczatek={s.forma} tabele={s.tabele} znacznik={s.znacznik} />;
}
