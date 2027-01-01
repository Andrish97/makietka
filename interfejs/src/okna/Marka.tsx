// Okno „Zestaw marki” (#dlg-marka, #131D, #211) w układzie „Lista i szczegóły”: po lewej zestawy marki na koncie
// i „Nowy zestaw”, po prawej wybrany zestaw – kolory, czcionki, style tekstu i logo. „Zapisz” w stopce okna.
// Dane, zapis i przełączanie zestawów – js/marka-okno.js (zestaw-marki.js); tu tylko rysowanie i pola.
import { useState, useSyncExternalStore, type FormEvent, type CSSProperties } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista } from '../komponenty/Lista';
import { PoleKoloru } from '../komponenty/PoleKoloru';
import { useJezyk } from '../komponenty/jezyk';
import { Dzialy } from '../komponenty/Dzialy';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

export interface KolorMarki { id: string; nazwa: string; kolor: string; cmyk?: number[] }
export interface StylMarki {
  id: string; nazwa: string; rola?: string; czcionka: string; rozmiar: number; waga: string; kursywa: boolean;
  interlinia: number; odstep_liter: number; kolor: string; wielkosc_liter: string;
}
export interface LogoMarki { id: string; nazwa: string; podglad?: string }
export interface RoboczaMarka { kolory: KolorMarki[]; czcionki: { naglowek: string; tekst: string }; style: StylMarki[]; loga: LogoMarki[] }
export interface ZestawMarki { id: string; nazwa: string; aktywny: boolean; biezacy: boolean; pusty: boolean }
export interface StanMarki {
  wersja: number; zestawy: ZestawMarki[]; wProjekcie: boolean; robocza: RoboczaMarka | null; czcionki: string[];
  role: string[]; komunikat: string; blad: boolean; otwartyStyl: string | null; szczegoly: boolean; trwa: boolean;
}
export interface AkcjeMarki {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanMarki;
  zmien: (f: (m: RoboczaMarka) => void) => void;
  kolorZCmyk: (cmyk: number[]) => string;
  normalizujStyl: (s: StylMarki) => StylMarki;
  dodajKolor: () => void;
  gotoweStyle: () => void;
  wlasnyStyl: () => void;
  otworzStyl: (id: string | null) => void;
  dodajLoga: (pliki: File[]) => void;
  usunLogo: (id: string) => void;
  wybierzZestaw: (id: string) => void;
  nowyZestaw: (kopia: boolean) => void;
  zmienNazwe: () => void;
  usunZestaw: () => void;
  doListy: () => void;
  zapisz: () => void;
  zamknij: () => void;
}

const WAGI = [['normal', 'marka.wagaNormalna'], ['300', 'marka.wagaLekka'], ['600', 'marka.wagaPolgruba'], ['bold', 'marka.wagaPogrubiona']];
const WIELKOSCI = [['', 'marka.literyJakWpisane'], ['wielkie', 'marka.literyWielkie'], ['male', 'marka.literyMale'], ['kapitaliki', 'marka.literyKapitaliki']];

// Pole liczby, które nie przeskakuje w trakcie pisania: wpis zostaje, dopóki pole ma fokus, a wartość idzie dalej
// od razu, gdy da się ją odczytać.
function PoleLiczby({ wartosc, onZmiana, ...reszta }: { wartosc: number; onZmiana: (v: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [wpis, ustawWpis] = useState<string | null>(null);
  return (
    <input {...reszta} type="number" inputMode="decimal" value={wpis ?? String(wartosc)}
      onChange={(e) => { ustawWpis(e.target.value); const v = Number(e.target.value.replace(',', '.')); if (e.target.value !== '' && Number.isFinite(v)) onZmiana(v); }}
      onBlur={() => ustawWpis(null)} />
  );
}

function Kolor({ k, a, i }: { k: KolorMarki; a: AkcjeMarki; i: number }) {
  const [kod, ustawKod] = useState<string | null>(null);
  const ustaw = (z: Partial<KolorMarki>) => a.zmien((m) => { Object.assign(m.kolory[i], z); });
  const zKodu = (v: string) => { const h = v.trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(h)) ustaw({ kolor: h }); };
  const cmyk = (j: number, v: number) => a.zmien((m) => {
    const c = [...(m.kolory[i].cmyk ?? [0, 0, 0, 0])];
    c[j] = Math.max(0, Math.min(100, v || 0));
    m.kolory[i].cmyk = c; m.kolory[i].kolor = a.kolorZCmyk(c);
  });
  return (
    <li className="kolor-marki">
      <PoleKoloru wartosc={k.kolor} etykieta={t('markaOkno.kolor')} onZmiana={(kolor) => ustaw({ kolor })} />
      <input type="text" className="nazwa" placeholder={t('markaOkno.nazwaNpGranatMarki')} maxLength={60} value={k.nazwa} aria-label={t('markaOkno.nazwaKoloru')} onChange={(e) => ustaw({ nazwa: e.target.value })} />
      <input type="text" className="kod" maxLength={7} spellCheck={false} value={kod ?? k.kolor} aria-label={t('marka.kodKoloru')}
        onChange={(e) => { ustawKod(e.target.value); zKodu(e.target.value); }} onBlur={() => ustawKod(null)} />
      <label className="przelacznik-maly" title={t('markaOkno.kolorDodatkowyDoDruku')}>
        <input type="checkbox" className="spot" checked={Boolean(k.cmyk)} onChange={(e) => a.zmien((m) => {
          if (e.target.checked) { m.kolory[i].cmyk = [0, 0, 0, 0]; m.kolory[i].kolor = a.kolorZCmyk(m.kolory[i].cmyk!); } else delete m.kolory[i].cmyk;
        })} /><span>{t('marka.pantoneCmyk')}</span>
      </label>
      <button type="button" className="przycisk-ikona maly" title={t('markaOkno.usunKolor')} aria-label={t('markaOkno.usunKolor')} onClick={() => a.zmien((m) => { m.kolory.splice(i, 1); })}><Ikona nazwa="kosz" /></button>
          {k.cmyk && (
        <span className="cmyk">
          {['C', 'M', 'Y', 'K'].map((n, j) => (
            <label key={n}><span>{n}</span><PoleLiczby min={0} max={100} step="any" aria-label={n} wartosc={k.cmyk![j] ?? 0} onZmiana={(v) => cmyk(j, v)} /></label>
          ))}
        </span>
      )}
</li>
  );
}

function Styl({ st, a, i, m, s }: { st: StylMarki; a: AkcjeMarki; i: number; m: RoboczaMarka; s: StanMarki }) {
  const ustaw = (z: Partial<StylMarki>) => a.zmien((r) => { r.style[i] = a.normalizujStyl({ ...r.style[i], ...z }); });
  const kolory = [...m.kolory.map((k) => ({ wartosc: k.kolor, tekst: k.nazwa || k.kolor })),
    { wartosc: '#1a1a1a', tekst: t('marka.czarnyTekst') }, { wartosc: '#6b6861', tekst: t('marka.szary') }, { wartosc: '#ffffff', tekst: t('marka.bialy') }]
    .filter((o, j, l) => l.findIndex((x) => x.wartosc === o.wartosc) === j);
  if (!kolory.some((o) => o.wartosc === st.kolor)) kolory.push({ wartosc: st.kolor, tekst: st.kolor });
  const czcionki = s.czcionki.includes(st.czcionka) ? s.czcionki : [st.czcionka, ...s.czcionki];
  const proba: CSSProperties = {
    fontFamily: `'${st.czcionka}'`, fontWeight: st.waga, fontStyle: st.kursywa ? 'italic' : 'normal', color: st.kolor,
    fontSize: `${Math.max(11, Math.min(26, st.rozmiar * 1.1))}px`, letterSpacing: `${st.odstep_liter / 1000}em`,
    textTransform: ({ wielkie: 'uppercase', male: 'lowercase' } as Record<string, CSSProperties['textTransform']>)[st.wielkosc_liter] || 'none',
    fontVariant: st.wielkosc_liter === 'kapitaliki' ? 'small-caps' : 'normal',
  };
  return (
    <li className="styl-marki">
      <details open={s.otwartyStyl === st.id} onToggle={(e) => { const o = (e.currentTarget as HTMLDetailsElement).open; if (o !== (s.otwartyStyl === st.id)) a.otworzStyl(o ? st.id : null); }}>
        <summary><span className="proba-stylu" style={proba}>{st.nazwa}</span>
          <small className="ciche">{`${st.czcionka} · ${String(st.rozmiar).replace('.', ',')} pt`}{st.rola ? '' : ` · ${t('marka.wlasny')}`}</small></summary>
        <div className="pola-stylu-marki">
          <label className="pole szeroko"><span>{t('markaOkno.nazwa')}</span><input type="text" data-pole="nazwa" maxLength={60} value={st.nazwa} onChange={(e) => ustaw({ nazwa: e.target.value })} /></label>
          <div className="pole szeroko"><span>{t('markaOkno.czcionka')}</span>
            <Lista etykieta={t('markaOkno.czcionka')} wartosc={st.czcionka} onZmiana={(czcionka) => ustaw({ czcionka })} opcje={czcionki.map((c) => ({ wartosc: c, tekst: c }))} /></div>
          <label className="pole"><span>{t('marka.rozmiarPt')}</span><PoleLiczby data-pole="rozmiar" min={4} max={400} step="any" wartosc={st.rozmiar} onZmiana={(rozmiar) => ustaw({ rozmiar })} /></label>
          <div className="pole"><span>{t('markaOkno.waga')}</span>
            <Lista etykieta={t('markaOkno.waga')} wartosc={st.waga} onZmiana={(waga) => ustaw({ waga })} opcje={WAGI.map(([w, k]) => ({ wartosc: w, tekst: t(k) }))} /></div>
          <label className="pole"><span>{t('markaOkno.interlinia')}</span><PoleLiczby data-pole="interlinia" min={0.6} max={4} step={0.05} wartosc={st.interlinia} onZmiana={(interlinia) => ustaw({ interlinia })} /></label>
          <label className="pole"><span>{t('marka.odstepLiter')}</span><PoleLiczby data-pole="odstep_liter" min={-200} max={2000} step={10} wartosc={st.odstep_liter} onZmiana={(odstep_liter) => ustaw({ odstep_liter })} /></label>
          <div className="pole"><span>{t('markaOkno.kolor')}</span>
            <Lista etykieta={t('markaOkno.kolor')} wartosc={st.kolor} onZmiana={(kolor) => ustaw({ kolor })} opcje={kolory} /></div>
          <div className="pole"><span>{t('markaOkno.wielkoscLiter')}</span>
            <Lista etykieta={t('markaOkno.wielkoscLiter')} wartosc={st.wielkosc_liter} onZmiana={(wielkosc_liter) => ustaw({ wielkosc_liter })} opcje={WIELKOSCI.map(([w, k]) => ({ wartosc: w, tekst: t(k) }))} /></div>
          <label className="przelacznik szeroko"><input type="checkbox" data-pole="kursywa" checked={st.kursywa} onChange={(e) => ustaw({ kursywa: e.target.checked })} /><span>{t('markaOkno.kursywa')}</span></label>
          <button type="button" className="przycisk maly niebezpieczny szeroko" data-usun onClick={() => a.zmien((r) => { r.style.splice(i, 1); })}>{t('markaOkno.usunStyl')}</button>
        </div>
      </details>
    </li>
  );
}

export function OknoMarki({ akcje: a }: { akcje: AkcjeMarki }) {
  useJezyk();
  const s = useSyncExternalStore(a.sluchaj, a.stan);
  const m = s.robocza;
  const biezacy = s.zestawy.find((z) => z.biezacy) ?? s.zestawy[0];
  const czcionkiMarki = (wartosc: string) => [{ wartosc: '', tekst: t('marka.bezCzcionki') },
    ...(wartosc && !s.czcionki.includes(wartosc) ? [{ wartosc, tekst: wartosc }] : []), ...s.czcionki.map((c) => ({ wartosc: c, tekst: c }))];
  const wszystkieGotowe = m ? s.role.every((r) => m.style.some((st) => st.rola === r)) : true;
  const wyslij = (e: FormEvent) => { e.preventDefault(); a.zapisz(); };
  return (
    <form className="formularz" id="form-marka" onSubmit={wyslij}>
      <div className="naglowek-dialogu">
        <h2 id="marka-tytul">{t('markaTytul.zestawMarki')}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('formMarka.zamknij')} onClick={a.zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      <div className={`lista-szczegoly z-lista${s.szczegoly ? ' ls-widok-szczegoly' : ''}`}>
        <div className="ls-kolumna-listy">
          <h3 className="ls-tytul-listy">{t('marka.zestawyNaKoncie')}</h3>
          <ul className="ls-lista lista-linkow" id="marka-zestawy">
            {s.zestawy.map((z) => (
              <li key={z.id}>
                <button type="button" className="link-wybor" data-zestaw={z.id} aria-current={z.biezacy || undefined} disabled={s.trwa} onClick={() => a.wybierzZestaw(z.id)}>
                  <strong>{z.nazwa}</strong>
                  {(z.aktywny || z.pusty) && <span className="ciche">{[z.aktywny && t('marka.wUzyciu'), z.pusty && t('markaOkno.pusty')].filter(Boolean).join(' · ')}</span>}
                </button>
              </li>
            ))}
            <li className="nowy">
              <button type="button" className="link-wybor ls-dodaj" id="marka-zestaw-nowy" disabled={s.trwa} onClick={() => a.nowyZestaw(false)}><Ikona nazwa="plus" /><span>{t('marka.nowyZestaw')}</span></button>
            </li>
          </ul>
        </div>
        <section className="ls-szczegoly" aria-labelledby="marka-szczegoly-tytul">
          <header className="ls-naglowek">
            <button type="button" className="przycisk maly ls-wstecz" onClick={a.doListy}><Ikona nazwa="wstecz" />{t('marka.wszystkieZestawy')}</button>
            <span className="ls-rodzaj">{t('formMarka.zestaw')}</span>
            <h3 className="ls-tytul" id="marka-szczegoly-tytul">{biezacy?.nazwa ?? ''}</h3>
          </header>
          <div className="rzad-przyciskow">
            <button type="button" className="przycisk maly" id="marka-zestaw-nazwa" onClick={a.zmienNazwe}><Ikona nazwa="olowek" />{t('markaZestawNazwa.zmienNazwe')}</button>
            <button type="button" className="przycisk maly" id="marka-zestaw-kopia" onClick={() => a.nowyZestaw(true)}><Ikona nazwa="kopiuj" />{t('markaZestawKopia.kopia')}</button>
            <button type="button" className="przycisk maly niebezpieczny" id="marka-zestaw-usun" disabled={s.zestawy.length <= 1} onClick={a.usunZestaw}><Ikona nazwa="kosz" />{t('markaZestawUsun.usun')}</button>
          </div>
          <p className="podpowiedz" id="marka-zestaw-opis">{t(s.wProjekcie ? 'markaOkno.tenZestawJestMarka' : 'markaOkno.zestawWUzyciuMarka')}</p>
          {m && (
            <Dzialy poziomo etykieta={t('formMarka.dzialy')} dzialy={[
              { id: 'kolory', nazwa: t('formMarka.dzialKolory'), licznik: m.kolory.length },
              { id: 'czcionki', nazwa: t('formMarka.dzialCzcionki') },
              { id: 'style', nazwa: t('formMarka.dzialStyle'), licznik: m.style.length },
              { id: 'logo', nazwa: t('formMarka.logo'), licznik: m.loga.length },
            ]}>
              <fieldset data-dzial="kolory" className="grupa-pol">
                <legend>{t('formMarka.koloryMarki')}</legend>
                <ul className="lista-kolorow-marki" id="marka-kolory">{m.kolory.map((k, i) => <Kolor key={k.id} k={k} a={a} i={i} />)}</ul>
                <button type="button" className="przycisk" id="marka-dodaj-kolor" onClick={a.dodajKolor}><Ikona nazwa="plus" />{t('markaDodajKolor.dodajKolor')}</button>
              </fieldset>
              <fieldset data-dzial="czcionki" className="grupa-pol">
                <legend>{t('formMarka.czcionkiMarki')}</legend>
                <div className="rzad">
                  <div className="pole" id="marka-pole-naglowek"><span>{t('formMarka.naglowki')}</span>
                    <Lista etykieta={t('formMarka.naglowki')} wartosc={m.czcionki.naglowek} onZmiana={(v) => a.zmien((r) => { r.czcionki.naglowek = v; })} opcje={czcionkiMarki(m.czcionki.naglowek)} /></div>
                  <div className="pole" id="marka-pole-tekst"><span>{t('formMarka.tekst')}</span>
                    <Lista etykieta={t('formMarka.tekst')} wartosc={m.czcionki.tekst} onZmiana={(v) => a.zmien((r) => { r.czcionki.tekst = v; })} opcje={czcionkiMarki(m.czcionki.tekst)} /></div>
                </div>
              </fieldset>
              <fieldset data-dzial="style" className="grupa-pol">
                <legend>{t('formMarka.styleTekstu')}</legend>
                <p className="podpowiedz">{t('formMarka.wygladTytulowNaglowkowAkapitow')}</p>
                <ul className="lista-stylow-marki" id="marka-style">{m.style.map((st, i) => <Styl key={st.id} st={st} a={a} i={i} m={m} s={s} />)}</ul>
                <div className="rzad-przyciskow">
                  {!wszystkieGotowe && <button type="button" className="przycisk" id="marka-gotowe-style" onClick={a.gotoweStyle}><Ikona nazwa="plus" />{t('markaGotoweStyle.dodajGotoweStyle')}</button>}
                  <button type="button" className="przycisk" id="marka-dodaj-styl" onClick={a.wlasnyStyl}><Ikona nazwa="plus" />{t('markaDodajStyl.wlasnyStyl')}</button>
                </div>
              </fieldset>
              <fieldset data-dzial="logo" className="grupa-pol">
                <legend>{t('formMarka.logo')}</legend>
                {m.loga.length > 0 && (
                  <ul className="lista-logo-marki" id="marka-loga">
                    {m.loga.map((l) => (
                      <li key={l.id} className="logo-marki">
                        <span className="podglad">{l.podglad && <img src={l.podglad} alt="" />}</span><span className="nazwa">{l.nazwa}</span>
                        <button type="button" className="przycisk-ikona maly" title={t('markaOkno.usunLogo')} aria-label={t('markaOkno.usunLogo')} onClick={() => a.usunLogo(l.id)}><Ikona nazwa="kosz" /></button>
                      </li>
                    ))}
                  </ul>
                )}
                <label className="przycisk"><Ikona nazwa="obraz" />{t('marka.dodajLogo')}
                  <input type="file" id="marka-plik-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" multiple hidden onChange={(e) => { const p = [...(e.target.files ?? [])]; e.target.value = ''; a.dodajLoga(p); }} />
                </label>
              </fieldset>
            </Dzialy>
          )}
          <p className={`komunikat${s.blad ? ' blad' : ''}`} id="marka-komunikat" role="status">{s.komunikat}</p>
        </section>
      </div>
      <div className="przyciski-dialogu">
        <span className="odstep" />
        <button type="button" className="przycisk" value="nie" onClick={a.zamknij}>{t('formMarka.anuluj')}</button>
        <button type="submit" className="przycisk glowny" value="ok" id="marka-zapisz" disabled={s.trwa}>{t('markaZapisz.zapisz')}</button>
      </div>
    </form>
  );
}
