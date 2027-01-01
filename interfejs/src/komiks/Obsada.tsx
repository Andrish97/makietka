// „Postacie i świat” w studiu komiksu (docs/PLAN-KOMIKS-AI-2.md): z lewej styl rysunków i karty (postacie, miejsca,
// rekwizyty), z prawej formularz wybranej karty. Przy każdym obrazie karty znaczek, skąd jest – „Twój”, „Z AI” albo
// „Z AI według Twojego obrazu” – i że to on idzie do rysunków; po rysunku AI można wrócić do poprzedniego obrazu.
// Dane i czynności: js/app/komiks-obsada.js (akcjeObsady) – React tylko rysuje.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Przycisk } from '../komponenty/Przycisk';
import { PoleKoloru } from '../komponenty/PoleKoloru';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

type Rodzaj = 'postacie' | 'miejsca' | 'rekwizyty' | 'stroje';
type Zrodlo = 'twoje' | 'ai' | 'ai-ref' | null;
interface ObrazKarty { nazwa: string; adres: string | null; zrodlo: Zrodlo; arkusz: boolean; poprzedni: string | null }
interface Karta { wiersz: number | null; nazwaKarty?: string; obrazy?: Record<string, ObrazKarty>; stroje?: Karta[]; [pole: string]: unknown }
interface StanObsady {
  styl: string; stylOpis: string; style: { id: string; obrazek: string | null }[];
  wzorStylu: ObrazKarty; wzorZKadru: string | null;
  karty: Record<'postacie' | 'miejsca' | 'rekwizyty', Karta[]>; koszt: string; maKlucz: boolean; rysuje: string | null;
  jakosc?: string; modele?: { id: string; koszt: string; wTle: string | null }[];
}
interface Referencja { typ: string; dane: string; url: string; co?: string }
export interface AkcjeObsady {
  sluchaj: (f: () => void) => () => void;
  stan: () => StanObsady | null;
  ustawStyl: (id: string) => void;
  ustawOpisStylu: (opis: string) => void;
  ustawWzorStylu: (nazwa: string) => void;
  ustawJakosc?: (j: string) => void;
  wgraj: (plik: File) => Promise<string | null>;
  wzorzecZPliku: (plik: File) => Promise<Referencja | null> | null;
  narysuj: (a: { rodzaj: Rodzaj; karta: Record<string, unknown>; pole: string; akcja: string; referencja?: Referencja | null }) => Promise<string | null>;
  zapomnijPoprzedni: (rodzaj: Rodzaj, wiersz: number, pole: string) => void;
  zapisz: (rodzaj: Rodzaj, karta: Record<string, unknown>, opcje?: { stareImie?: string | null }) => number;
  usun: (rodzaj: Rodzaj, karta: Karta, nazwa: string) => Promise<boolean>;
  adresObrazu: (nazwa: string) => string | null;
  zrodlo: (nazwa: string) => Zrodlo;
  arkusz: (nazwa: string) => boolean;
  polecenie: (rodzaj: Rodzaj, karta: Record<string, unknown>, akcja: string) => { domyslne: string; wlasne: string };
  ustawPolecenie: (rodzaj: Rodzaj, karta: Record<string, unknown>, akcja: string, tekst: string) => void;
}

// Pola formularza: [pole karty, etykieta, podpowiedź, wieloliniowe]
const POLA: Record<Rodzaj, [string, string, string, boolean?][]> = {
  postacie: [['imie', 'komiks.imie', 'komiks.imiePrzyklad'], ['wyglad', 'komiks.wyglad', 'komiks.wygladPrzyklad', true],
    ['znak', 'komiks.znak', 'komiks.znakPrzyklad'], ['charakter', 'komiks.charakter', 'komiks.charakterPrzyklad']],
  miejsca: [['nazwa', 'komiks.miejsce', 'komiks.miejscePrzyklad'], ['opis', 'komiks.opisMiejsca', 'komiks.opisMiejscaPrzyklad', true],
    ['pora', 'komiks.pora', 'komiks.poraPrzyklad'], ['swiatlo', 'komiks.swiatlo', 'komiks.swiatloPrzyklad']],
  rekwizyty: [['nazwa', 'komiks.rekwizyt', 'komiks.rekwizytPrzyklad'], ['opis', 'komiks.opisRekwizytu', 'komiks.opisRekwizytuPrzyklad', true],
    ['czyj', 'komiks.czyj', 'komiks.czyjPrzyklad']],
  stroje: [['nazwa', 'komiks.stroj', 'komiks.strojPrzyklad'], ['wiek', 'komiks.wiekStroju', 'komiks.wiekStrojuPrzyklad'], ['opis', 'komiks.opisStroju', 'komiks.opisStrojuPrzyklad', true]],
};
const NAPISY: Record<Rodzaj, { dodaj: string; naglowek: string; nowa: string; obraz: string }> = {
  postacie: { dodaj: 'komiks.dodajPostac', naglowek: 'komiks.postacie', nowa: 'komiks.nowaPostac', obraz: 'komiks.obrazPostaciOpis' },
  miejsca: { dodaj: 'komiks.dodajMiejsce', naglowek: 'komiks.miejsca', nowa: 'komiks.noweMiejsce', obraz: 'komiks.obrazMiejscaOpis' },
  rekwizyty: { dodaj: 'komiks.dodajRekwizyt', naglowek: 'komiks.rekwizyty', nowa: 'komiks.nowyRekwizyt', obraz: 'komiks.obrazRekwizytuOpis' },
  stroje: { dodaj: 'komiks.dodajStroj', naglowek: 'komiks.stroje', nowa: 'komiks.nowyStroj', obraz: 'komiks.obrazStrojuOpis' },
};
const ZRODLA: Record<string, string> = { twoje: 'komiksObsada.zrodloTwoje', ai: 'komiksObsada.zrodloAi', 'ai-ref': 'komiksObsada.zrodloAiRef' };

// Stroje postaci wg wieku: [[wiek, stroje]] – najpierw bez wieku (podstawowy wygląd), potem wg kolejności w tabeli.
function grupyWieku(stroje: Karta[]): [string, Karta[]][] {
  const m = new Map<string, Karta[]>([['', []]]);
  for (const st of stroje) { const w = String(st.wiek ?? '').trim(); m.set(w, [...(m.get(w) || []), st]); }
  return [...m.entries()];
}

function Miniatura({ adres }: { adres: string | null }) {
  return adres ? <img src={adres} alt="" /> : <span className="bez-obrazu" aria-hidden="true" />;
}
// Duży podgląd obrazu karty (Andrzej 31.12: „kliknąć i zobaczyć podgląd karty postaci, miejsca, rekwizytu”).
function PodgladObrazu({ adres, podpis, onZamknij }: { adres: string; podpis: string; onZamknij: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onZamknij(); } };
    document.addEventListener('keydown', k, true);
    return () => document.removeEventListener('keydown', k, true);
  }, [onZamknij]);
  return (
    <div className="podglad-obrazu-karty" role="dialog" aria-modal="true" aria-label={podpis} onClick={onZamknij}>
      <img src={adres} alt={podpis} />
      <button type="button" className="x-podgladu" aria-label={t('komiksObsada.zamknijPodglad')} onClick={onZamknij}>×</button>
    </div>
  );
}
// Polecenia dla AI przy obrazie karty – widoczne i do poprawienia; domyślne składa się z pól karty.
function PoleceniaKarty({ akcje, rodzaj, karta, ai }: { akcje: AkcjeObsady; rodzaj: Rodzaj; karta: Record<string, unknown>; ai: [string, string][] }) {
  const [otwarte, ustawOtwarte] = useState(false);
  return (
    <details className="polecenia-karty" open={otwarte} onToggle={(e) => ustawOtwarte((e.target as HTMLDetailsElement).open)}>
      <summary>{t('komiksObsada.polecenie')}</summary>
      <p className="ciche">{t('komiksObsada.polecenieOpis')}</p>
      {otwarte && ai.map(([napis, akcja]) => <Polecenie key={akcja} akcje={akcje} rodzaj={rodzaj} karta={karta} akcja={akcja} etykieta={t(napis)} />)}
    </details>
  );
}
function Polecenie({ akcje, rodzaj, karta, akcja, etykieta }: { akcje: AkcjeObsady; rodzaj: Rodzaj; karta: Record<string, unknown>; akcja: string; etykieta: string }) {
  const p = akcje.polecenie(rodzaj, karta, akcja);
  const [tekst, ustawTekst] = useState(p.wlasne || p.domyslne);
  useEffect(() => { if (!p.wlasne) ustawTekst(p.domyslne); }, [p.domyslne, p.wlasne]);
  return (
    <label className="pole">
      <span>{etykieta}{p.wlasne && <> · <button type="button" className="link" onClick={() => { akcje.ustawPolecenie(rodzaj, karta, akcja, ''); ustawTekst(p.domyslne); }}>{t('komiksObsada.polecenieZOpisu')}</button></>}</span>
      <textarea name={`polecenie-${akcja}`} rows={4} value={tekst} onChange={(e) => ustawTekst(e.target.value)} onBlur={() => akcje.ustawPolecenie(rodzaj, karta, akcja, tekst)} />
    </label>
  );
}
function ZnaczekZrodla({ zrodlo }: { zrodlo: Zrodlo }) {
  if (!zrodlo) return null;
  return <span className={`znaczek-obsady ${zrodlo}`}>{t(ZRODLA[zrodlo])}</span>;
}

// Pole obrazu karty: podgląd ze znaczkiem źródła, plik z urządzenia, rysunek AI (z opcjonalnym obrazem
// referencyjnym – jednorazowo, #478), powrót do poprzedniego obrazu po rysunku AI.
function PoleObrazu({ s, akcje, rodzaj, karta, pole, etykieta, opis, ai, wartosc, ustaw, sprawdz, uwaga }: {
  s: StanObsady; akcje: AkcjeObsady; rodzaj: Rodzaj; karta: Record<string, unknown>; pole: string; etykieta: string; opis: string;
  ai: [string, string][]; wartosc: string; ustaw: (nazwa: string) => void; sprawdz: () => boolean; uwaga?: ReactNode;
}) {
  const plik = useRef<HTMLInputElement>(null);
  const refPlik = useRef<HTMLInputElement>(null);
  const [ref, ustawRef] = useState<Referencja | null>(null);
  const [co, ustawCo] = useState('');
  const [otwarte, ustawOtwarte] = useState(false);
  const [poprzedni, ustawPoprzedni] = useState<string | null>(null);
  const zrodlo = wartosc ? akcje.zrodlo(wartosc) : null;
  const zajety = Boolean(s.rysuje);
  const adres = wartosc ? akcje.adresObrazu(wartosc) : null;
  const [podglad, ustawPodglad] = useState(false);
  const rysuj = async (akcja: string) => {
    if (!sprawdz()) return;
    const przed = wartosc;
    const nazwa = await akcje.narysuj({ rodzaj, karta, pole, akcja, referencja: ref ? { ...ref, co } : null });
    if (!nazwa) return;
    if (przed && przed !== nazwa) ustawPoprzedni(przed);
    ustaw(nazwa);
    if (ref) { ustawRef(null); ustawCo(''); ustawOtwarte(false); }
  };
  return (
    <div className="pole pole-obrazu-karty" data-pole-obrazu={pole}>
      <span>{etykieta}</span>
      <div className="rzad">
        <div className="obraz-karty">{adres
          ? <button type="button" className="powieksz-obraz" title={t('komiksObsada.powieksz')} aria-label={t('komiksObsada.powieksz')} data-akcja-karty={`${pole}-podglad`} onClick={() => ustawPodglad(true)}><Miniatura adres={adres} /></button>
          : <Miniatura adres={null} />}</div>
        <div className="przyciski-obrazu-karty">
          <Przycisk data-akcja-karty={pole === 'obraz' ? 'obraz' : `${pole}-plik`} onClick={() => plik.current?.click()}>{t(wartosc ? 'komiks.zmienObraz' : 'komiks.wybierzObraz')}</Przycisk>
          {ai.map(([napis, akcja]) => (
            <Przycisk key={akcja} ikona="iskry" data-akcja-karty={akcja} disabled={!s.maKlucz || zajety} title={s.maKlucz ? t('komiks.narysujZOpisuKoszt', { zl: s.koszt }) : t('aiMenu.brakKluczaOpis')} onClick={() => rysuj(akcja)}>
              {s.rysuje === `${pole}|${akcja}` ? t('aiObraz.trwa') : t(napis)}
            </Przycisk>
          ))}
          {poprzedni && (
            <Przycisk maly data-akcja-karty={`${pole}-poprzedni`} onClick={() => { ustaw(poprzedni); ustawPoprzedni(null); }}>{t('komiksObsada.wrocDoPoprzedniego')}</Przycisk>
          )}
        </div>
        <input ref={plik} type="file" accept="image/*" hidden name={pole === 'obraz' ? 'plik' : `plik-${pole}`} onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (!f) return;
          const nazwa = await akcje.wgraj(f);
          if (nazwa) { if (wartosc && wartosc !== nazwa) ustawPoprzedni(wartosc); ustaw(nazwa); }
        }} />
      </div>
      {wartosc && (
        <span className="stan-obrazu-karty"><ZnaczekZrodla zrodlo={zrodlo} /><span className="ciche">{t('komiksObsada.idzieDoRysunkow')}</span></span>
      )}
      <span className="ciche">{t(opis)}</span>
      {uwaga}
      {podglad && adres && <PodgladObrazu adres={adres} podpis={`${etykieta}: ${wartosc}`} onZamknij={() => ustawPodglad(false)} />}
      {ai.length > 0 && <PoleceniaKarty akcje={akcje} rodzaj={rodzaj} karta={karta} ai={ai} />}
      {ai.length > 0 && (
        <details className="referencja-karty" data-referencja={pole} open={otwarte} onToggle={(e) => ustawOtwarte((e.target as HTMLDetailsElement).open)}>
          <summary>{t('komiks.referencja')}</summary>
          <p className="ciche">{t('komiks.referencjaOpis')}</p>
          <div className="rzad">
            <span className="referencja-podglad">{ref && <img src={ref.url} alt={t('komiks.referencja')} />}</span>
            <Przycisk maly data-akcja-karty={`${pole}-referencja`} onClick={() => refPlik.current?.click()}>{t('komiks.referencjaWybierz')}</Przycisk>
            {ref && <Przycisk maly data-akcja-karty={`${pole}-referencja-usun`} onClick={() => { ustawRef(null); ustawCo(''); }}>{t('komiks.referencjaUsun')}</Przycisk>}
            <input ref={refPlik} type="file" accept="image/*" hidden name={`referencja-${pole}`} onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = '';
              const w = f ? await akcje.wzorzecZPliku(f) : null;
              if (w) ustawRef(w);
            }} />
          </div>
          <label className="pole"><span>{t('komiks.referencjaCo')}</span>
            <textarea name={`referencja-co-${pole}`} rows={2} placeholder={t('komiks.referencjaCoPrzyklad')} value={co} onChange={(e) => ustawCo(e.target.value)} />
          </label>
        </details>
      )}
    </div>
  );
}

interface Widok { rodzaj: Rodzaj; wiersz: number | null; rodzic?: string; nowy?: Record<string, unknown> }

function Formularz({ s, akcje, widok, ustawWidok }: { s: StanObsady; akcje: AkcjeObsady; widok: Widok; ustawWidok: (w: Widok | null) => void }) {
  const { rodzaj } = widok;
  const zrodlo: Karta | undefined = rodzaj === 'stroje'
    ? s.karty.postacie.find((p) => p.imie === widok.rodzic)?.stroje?.find((x) => x.wiersz === widok.wiersz)
    : s.karty[rodzaj].find((x) => x.wiersz === widok.wiersz);
  const poczatek = (): Record<string, unknown> => {
    const k: Record<string, unknown> = { ...(widok.nowy || {}), ...(zrodlo || {}) };
    delete k.obrazy; delete k.stroje; delete k.nazwaKarty;
    return k;
  };
  const [k, ustawK] = useState<Record<string, unknown>>(poczatek);
  const [wiersz, ustawWiersz] = useState<number | null>(widok.wiersz);
  const forma = useRef<HTMLFormElement>(null);
  useEffect(() => { ustawK(poczatek()); ustawWiersz(widok.wiersz); forma.current?.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true }); }, [widok]); // eslint-disable-line react-hooks/exhaustive-deps
  const pierwsze = POLA[rodzaj][0][0];
  const zmien = (pole: string, w: unknown) => ustawK((x) => ({ ...x, [pole]: w }));
  const sprawdz = () => {
    if (String(k[pierwsze] || '').trim()) return true;
    forma.current?.querySelector<HTMLInputElement>(`[name="${pierwsze}"]`)?.reportValidity();
    return false;
  };
  const zapisz = () => {
    if (!sprawdz()) return null;
    const w = akcje.zapisz(rodzaj, { ...k, wiersz }, { stareImie: rodzaj === 'postacie' ? (zrodlo?.imie as string) || null : null });
    ustawWiersz(w);
    return w;
  };
  const wroc = () => ustawWidok(rodzaj === 'stroje' && widok.rodzic ? { rodzaj: 'postacie', wiersz: s.karty.postacie.find((p) => p.imie === widok.rodzic)?.wiersz ?? null } : null);
  const tytul = widok.wiersz != null ? String((rodzaj === 'postacie' ? zrodlo?.imie : zrodlo?.nazwa) || '') : t(NAPISY[rodzaj].nowa);
  const pod = (pole: string, napisy: [string, string][], etykieta: string, opis: string, uwaga?: ReactNode) => (
    <PoleObrazu s={s} akcje={akcje} rodzaj={rodzaj} karta={k} pole={pole} etykieta={t(etykieta)} opis={opis} ai={napisy}
      wartosc={String(k[pole] || '')} ustaw={(n) => zmien(pole, n)} sprawdz={sprawdz} uwaga={uwaga} />
  );
  const arkusz = rodzaj === 'postacie' && Boolean(k.obraz) && akcje.arkusz(String(k.obraz));
  const kolor = /^#[0-9a-f]{6}$/i.test(String(k.kolor || '')) ? String(k.kolor) : '#ffffff';
  const stroje = rodzaj === 'postacie' && zrodlo ? zrodlo.stroje || [] : [];
  const glowne = rodzaj === 'stroje' ? POLA[rodzaj] : POLA[rodzaj].slice(0, 2);
  const reszta = rodzaj === 'stroje' ? [] : POLA[rodzaj].slice(2);
  const pole1 = ([pole, etykieta, przyklad, dlugie]: [string, string, string, boolean?]) => (
    <label key={pole} className="pole"><span>{t(etykieta)}</span>
      {dlugie
        ? <textarea name={pole} rows={3} placeholder={t(przyklad)} value={String(k[pole] || '')} onChange={(e) => zmien(pole, e.target.value)} />
        : <input name={pole} type="text" placeholder={t(przyklad)} required={pole === pierwsze} value={String(k[pole] || '')} onChange={(e) => zmien(pole, e.target.value)} />}
    </label>
  );
  return (
    <form ref={forma} method="dialog" className="formularz" data-rodzaj={rodzaj} onSubmit={(e: FormEvent) => { e.preventDefault(); if (zapisz() != null) wroc(); }}>
      <h2>{tytul}</h2>
      {rodzaj === 'stroje' && <p className="ciche">{t('komiks.strojPostaci', { imie: widok.rodzic })}</p>}
      {/* Andrzej 31.12: obraz i najważniejsze na górze, reszta w „Więcej” */}
      {glowne.slice(0, 1).map(pole1)}
      {rodzaj === 'postacie' && pod('obraz', [['komiks.narysujArkusz', 'arkusz'], ['komiks.narysujZOpisu', 'obraz-ai']], 'komiks.calaPostac', 'komiksObsada.wygladOpis')}
      {rodzaj === 'stroje' && pod('obraz', [['komiks.narysujArkusz', 'arkusz'], ['komiks.narysujZOpisu', 'obraz-ai']], 'komiks.obrazWzorcowy', NAPISY.stroje.obraz)}
      {(rodzaj === 'miejsca' || rodzaj === 'rekwizyty') && pod('obraz', [['komiks.narysujZOpisu', 'obraz-ai']], 'komiks.obrazWzorcowy', NAPISY[rodzaj].obraz)}
      {glowne.slice(1).map(pole1)}
      {rodzaj === 'postacie' && (
        <div className="pole"><span>{t('komiks.stroje')}</span>
          {zrodlo && (
            // wersje wiekowe (Andrzej 31.12): stroje pogrupowane wg wieku – każdy wiek ma własny wygląd i stroje
            grupyWieku(stroje).map(([wiek, lista]) => (
              <div key={wiek} className="grupa-wieku" data-wiek={wiek}>
                {(wiek || grupyWieku(stroje).length > 1) && <h4 className="naglowek-wieku">{wiek ? t('komiks.wiekGrupa', { wiek }) : t('komiks.wiekPodstawowy')}</h4>}
                <div className="karty-komiksu stroje-postaci" data-rodzaj="stroje">
                  {lista.map((st) => (
                    <button key={st.wiersz} type="button" className="karta-komiksu" data-wiersz={String(st.wiersz)} onClick={() => { const w = zapisz(); if (w != null) ustawWidok({ rodzaj: 'stroje', wiersz: st.wiersz, rodzic: String(k.imie) }); }}>
                      <Miniatura adres={st.obrazy?.obraz.adres ?? null} /><b>{String(st.nazwa)}</b>{st.opis ? <span className="ciche">{String(st.opis)}</span> : null}
                      <ZnaczekZrodla zrodlo={st.obrazy?.obraz.zrodlo ?? null} />
                    </button>
                  ))}
                  <button type="button" className="karta-komiksu dodaj" data-akcja-karty="dodaj-stroje" data-wiek={wiek} onClick={() => { const w = zapisz(); if (w != null) ustawWidok({ rodzaj: 'stroje', wiersz: null, rodzic: String(k.imie), nowy: { postac: k.imie, ...(wiek ? { wiek } : {}) } }); }}>
                    <span className="plus" aria-hidden="true">+</span><b>{wiek ? t('komiks.dodajStrojWWieku', { wiek }) : t('komiks.dodajStroj')}</b>
                  </button>
                </div>
              </div>
            ))
          )}
          {zrodlo && (
            <button type="button" className="link" data-akcja-karty="dodaj-wiek" onClick={() => { const w = zapisz(); if (w != null) ustawWidok({ rodzaj: 'stroje', wiersz: null, rodzic: String(k.imie), nowy: { postac: k.imie, wiek: '' } }); }}>
              {t('komiks.dodajWiek')}
            </button>
          )}
          <span className="ciche">{t(zrodlo ? 'komiks.strojeOpis' : 'komiks.strojePoZapisie')}</span>
        </div>
      )}
      {(reszta.length > 0 || rodzaj === 'postacie') && (
        <details className="wiecej-karty">
          <summary>{t('komiksKadr.wiecej')}</summary>
          {reszta.map(pole1)}
          {rodzaj === 'postacie' && (
            <>
              {pod('twarz', [['komiks.narysujZOpisu', 'twarz-ai']], 'komiks.twarz', 'komiks.twarzOpis', arkusz ? <p className="uwaga-obsady">{t('komiksObsada.arkuszMaTwarz')}</p> : null)}
              <div className="pole"><span>{t('komiks.kolorDymka')}</span>
                <PoleKoloru nazwa="kolor" wartosc={kolor} etykieta={t('komiks.kolorDymka')} onZmiana={(c) => zmien('kolor', c.toLowerCase() === '#ffffff' ? '' : c.toLowerCase())} />
                <span className="ciche">{t('komiks.kolorDymkaOpis')}</span>
              </div>
            </>
          )}
        </details>
      )}
      <div className="przyciski-dialogu">
        {zrodlo && <Przycisk rodzaj="niebezpieczny" data-akcja-karty="usun" onClick={async () => { if (await akcje.usun(rodzaj, zrodlo, tytul)) wroc(); }}>{t('komiks.usunKarte')}</Przycisk>}
        <Przycisk onClick={wroc}>{t('komiks.wstecz')}</Przycisk>
        <button className="przycisk glowny" type="submit" value="zapisz">{t('komiks.zapiszKarte')}</button>
      </div>
    </form>
  );
}

function Styl({ s, akcje }: { s: StanObsady; akcje: AkcjeObsady }) {
  const plik = useRef<HTMLInputElement>(null);
  const wlasny = useRef<HTMLTextAreaElement>(null);
  const [opis, ustawOpis] = useState(s.stylOpis);
  return (
    <fieldset className="pole wybor-stylu">
      <legend>{t('komiks.stylRysunkow')}</legend>
      <div className="style-rysunkow" role="radiogroup" aria-label={t('komiks.stylRysunkow')}>
        {s.style.map(({ id, obrazek }) => (
          <label key={id} className="styl-rysunkow" data-styl={id}>
            <input type="radio" name="styl" value={id} checked={id === s.styl} onChange={() => { akcje.ustawStyl(id); if (id === 'wlasny') setTimeout(() => wlasny.current?.focus(), 0); }} />
            {obrazek ? <img src={obrazek} alt="" width={80} height={80} loading="lazy" /> : <span className="bez-obrazu" aria-hidden="true">{id === 'wlasny' ? '✎' : ''}</span>}
            <span>{t(`komiks.styl_${id}`)}</span>
          </label>
        ))}
      </div>
      <label className="pole styl-wlasny" hidden={s.styl !== 'wlasny'}>
        <span>{t('komiks.stylWlasnyOpis')}</span>
        <textarea ref={wlasny} name="styl_opis" rows={2} placeholder={t('komiks.stylWlasnyPrzyklad')} aria-label={t('komiks.styl_wlasny')} value={opis}
          onChange={(e) => { ustawOpis(e.target.value); akcje.ustawOpisStylu(e.target.value); }} />
      </label>
      <span className="ciche">{t('komiks.stylRysunkowOpis')}</span>
      {s.modele && akcje.ustawJakosc && (
        <div className="pole model-rysunkow" role="radiogroup" aria-label={t('komiksObsada.model')}>
          <span>{t('komiksObsada.model')}</span>
          {s.modele.map((m) => (
            <label key={m.id} className="przelacznik">
              <input type="radio" name="model-rysunkow" value={m.id} checked={s.jakosc === m.id} onChange={() => akcje.ustawJakosc?.(m.id)} />
              <span>{t(`komiksObsada.model_${m.id}`, { koszt: m.koszt, wTle: m.wTle || '' })}</span>
            </label>
          ))}
        </div>
      )}
      <div className="pole wzor-stylu">
        <span>{t('komiks.wzorStylu')}</span>
        <div className="rzad">
          <div className="obraz-karty"><Miniatura adres={s.wzorStylu.adres} /></div>
          <Przycisk data-akcja-karty="wzor-stylu" onClick={() => plik.current?.click()}>{t('komiks.wybierzObraz')}</Przycisk>
          {s.wzorZKadru && <Przycisk data-akcja-karty="wzor-stylu-kadr" onClick={() => akcje.ustawWzorStylu(s.wzorZKadru!)}>{t('komiks.wzorStyluZKadru')}</Przycisk>}
          {s.wzorStylu.nazwa && <Przycisk data-akcja-karty="wzor-stylu-usun" onClick={() => akcje.ustawWzorStylu('')}>{t('komiks.wzorStyluUsun')}</Przycisk>}
          <input ref={plik} type="file" accept="image/*" hidden name="plik-stylu" onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = '';
            const n = f ? await akcje.wgraj(f) : null;
            if (n) akcje.ustawWzorStylu(n);
          }} />
        </div>
        {s.wzorStylu.nazwa && <span className="stan-obrazu-karty"><ZnaczekZrodla zrodlo={s.wzorStylu.zrodlo} /></span>}
        <span className="ciche">{t('komiks.wzorStyluOpis')}</span>
      </div>
    </fieldset>
  );
}

// poczatek – karta otwarta od razu (z widoku komiksu: karta kadru); bez wiersza = nowa karta z tą nazwą.
export function ObsadaKomiksu({ akcje, poczatek = null }: { akcje: AkcjeObsady; poczatek?: { rodzaj: Rodzaj; wiersz: number | null; nazwa?: string; postac?: string } | null }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const [widok, ustawWidok] = useState<Widok | null>(() => {
    if (!poczatek) return null;
    if (poczatek.rodzaj === 'stroje') return poczatek.wiersz != null && poczatek.postac ? { rodzaj: 'stroje', wiersz: poczatek.wiersz, rodzic: poczatek.postac } : null;
    if (poczatek.wiersz != null) return { rodzaj: poczatek.rodzaj, wiersz: poczatek.wiersz };
    const nazwa = poczatek.nazwa || '';
    return { rodzaj: poczatek.rodzaj, wiersz: null, nowy: poczatek.rodzaj === 'postacie' ? { imie: nazwa } : { nazwa } };
  });
  const prawa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // na wąskim ekranie formularz jest pod listą – przewinięcie do niego
    const el = prawa.current;
    if (widok && el && el.offsetTop > 200) el.scrollIntoView?.({ block: 'start' });
  }, [widok]);
  if (!s) return null;
  return (
    <>
      <div className="lista-kart">
        <div className="formularz">
          <h2>{t('komiks.postacieIMiejsca')}</h2>
          <p className="ciche">{t('komiksObsada.opis')}</p>
          <Styl s={s} akcje={akcje} />
          {(['postacie', 'miejsca', 'rekwizyty'] as const).map((rodzaj) => (
            <section key={rodzaj} className="grupa-kart">
              <h3>{t(NAPISY[rodzaj].naglowek)}</h3>
              <div className="karty-komiksu" data-rodzaj={rodzaj}>
                {s.karty[rodzaj].map((k) => {
                  const opis = rodzaj === 'postacie' ? (k.znak || k.wyglad) : rodzaj === 'rekwizyty' ? (k.czyj || k.opis) : (k.opis || k.pora);
                  return (
                    <button key={k.wiersz} type="button" className="karta-komiksu" data-wiersz={String(k.wiersz)} aria-current={widok?.rodzaj === rodzaj && widok.wiersz === k.wiersz || undefined}
                      style={rodzaj === 'postacie' && k.kolor ? { ['--kolor-karty' as string]: String(k.kolor) } : undefined} onClick={() => ustawWidok({ rodzaj, wiersz: k.wiersz })}>
                      <Miniatura adres={k.obrazy?.obraz.adres ?? null} /><b>{String(k.nazwaKarty)}</b>{opis ? <span className="ciche">{String(opis)}</span> : null}
                      <ZnaczekZrodla zrodlo={k.obrazy?.obraz.zrodlo ?? null} />
                    </button>
                  );
                })}
                <button type="button" className="karta-komiksu dodaj" data-akcja-karty={`dodaj-${rodzaj}`} onClick={() => ustawWidok({ rodzaj, wiersz: null })}>
                  <span className="plus" aria-hidden="true">+</span><b>{t(NAPISY[rodzaj].dodaj)}</b>
                </button>
              </div>
            </section>
          ))}
        </div>
      </div>
      <div className="formularz-karty" ref={prawa}>
        {widok ? <Formularz s={s} akcje={akcje} widok={widok} ustawWidok={ustawWidok} /> : <p className="ciche pusta-karta">{t('komiks.wybierzKarte')}</p>}
      </div>
    </>
  );
}

// Jeden widok komiksu (Andrzej 31.12: „postacie, świat… na pasku… otwierać się po prawej”): karty jednego rodzaju albo
// styl rysunków w prawym panelu edytora – lista kart, a po kliknięciu ten sam formularz co w „Postacie i świat”.
export type RodzajPanelu = 'postacie' | 'miejsca' | 'rekwizyty' | 'styl';
export function SwiatWPanelu({ akcje, rodzaj, poczatek = null, onWroc }: {
  akcje: AkcjeObsady; rodzaj: RodzajPanelu; poczatek?: { rodzaj: Rodzaj; wiersz: number | null; nazwa?: string; postac?: string } | null; onWroc: () => void;
}) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  const [widok, ustawWidok] = useState<Widok | null>(() => {
    if (!poczatek) return null;
    if (poczatek.rodzaj === 'stroje') return poczatek.wiersz != null && poczatek.postac ? { rodzaj: 'stroje', wiersz: poczatek.wiersz, rodzic: poczatek.postac } : null;
    if (poczatek.wiersz != null) return { rodzaj: poczatek.rodzaj, wiersz: poczatek.wiersz };
    const nazwa = poczatek.nazwa || '';
    return { rodzaj: poczatek.rodzaj, wiersz: null, nowy: poczatek.rodzaj === 'postacie' ? { imie: nazwa } : { nazwa } };
  });
  if (!s) return null;
  const tytul = rodzaj === 'styl' ? t('komiks.stylRysunkow') : t(NAPISY[rodzaj].naglowek);
  return (
    <div className="swiat-w-panelu" data-rodzaj={rodzaj}>
      <header className="naglowek-swiata">
        <h3>{tytul}</h3>
        <button type="button" className="link-wroc" data-akcja-swiata="wroc" onClick={onWroc}>{t('komiksWidok.wrocDoKadru')}</button>
      </header>
      {rodzaj === 'styl' ? <div className="formularz"><Styl s={s} akcje={akcje} /></div>
        : widok ? <Formularz s={s} akcje={akcje} widok={widok} ustawWidok={ustawWidok} />
        : (
          <div className="karty-komiksu karty-w-panelu" data-rodzaj={rodzaj}>
            {!s.karty[rodzaj].length ? <p className="ciche opis-pustych-kart">{t(`komiksObsada.puste.${rodzaj}`)}</p> : null}
            {s.karty[rodzaj].map((k) => {
              const opis = rodzaj === 'postacie' ? (k.znak || k.wyglad) : rodzaj === 'rekwizyty' ? (k.czyj || k.opis) : (k.opis || k.pora);
              return (
                <button key={k.wiersz} type="button" className="karta-komiksu" data-wiersz={String(k.wiersz)}
                  style={rodzaj === 'postacie' && k.kolor ? { ['--kolor-karty' as string]: String(k.kolor) } : undefined} onClick={() => ustawWidok({ rodzaj, wiersz: k.wiersz })}>
                  <Miniatura adres={k.obrazy?.obraz.adres ?? null} /><b>{String(k.nazwaKarty)}</b>{opis ? <span className="ciche">{String(opis)}</span> : null}
                  <ZnaczekZrodla zrodlo={k.obrazy?.obraz.zrodlo ?? null} />
                </button>
              );
            })}
            <button type="button" className="karta-komiksu dodaj" data-akcja-karty={`dodaj-${rodzaj}`} onClick={() => ustawWidok({ rodzaj, wiersz: null })}>
              <span className="plus" aria-hidden="true">+</span><b>{t(NAPISY[rodzaj].dodaj)}</b>
            </button>
          </div>
        )}
    </div>
  );
}
