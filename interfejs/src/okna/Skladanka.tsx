// Okna narzędzi składanki: bryła z kształtu (#dlg-bryla-skladanki), model 3D na siatkę (#dlg-model-3d), szablon
// składanki (#dlg-szablon-skladanki) i instrukcja montażu (#dlg-instrukcja-montazu). Liczenie siatek i wstawianie
// części – js/app/skladanka-narzedzia.js; tu tylko formularze. Napisy z modułów danych (nazwy szablonów, opisy
// parametrów) są po polsku i idą przez t() – słownik zna je jako polskie napisy.
import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { Lista } from '../komponenty/Lista';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
interface Magazyn<S> { sluchaj: (f: () => void) => () => void; stan: () => S }
const liczba = (v: string, d: number) => { const n = Number(v.replace(',', '.')); return Number.isFinite(n) && v.trim() !== '' ? n : d; };

function Okno({ id, tytul, zamknij, onSubmit, przyciski, children }: { id: string; tytul: string; zamknij: () => void; onSubmit?: (e: FormEvent) => void; przyciski: ReactNode; children: ReactNode }) {
  return (
    <form className="formularz" onSubmit={(e) => { e.preventDefault(); onSubmit?.(e); }}>
      <div className="naglowek-dialogu">
        <h2 id={id}>{tytul}</h2>
        <button type="button" className="przycisk-ikona x-okna" aria-label={t('skladankaNarzedzia.zamknij')} onClick={zamknij}><Ikona nazwa="zamknij" /></button>
      </div>
      {children}
      <div className="przyciski-dialogu"><span className="odstep" />{przyciski}</div>
    </form>
  );
}

// ---------- Bryła z kształtu ----------
export interface StanBryly { nr: number }
export interface AkcjeBryly extends Magazyn<StanBryly> { zrob: (p: { rodzaj: string; wysokosc: number; wysokosc_dachu: number }) => void; zamknij: () => void }
export function OknoBryly({ akcje }: { akcje: AkcjeBryly }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return <FormularzBryly key={s.nr} akcje={akcje} />;
}
function FormularzBryly({ akcje }: { akcje: AkcjeBryly }) {
  const [rodzaj, ustawRodzaj] = useState('graniastoslup');
  const [wysokosc, ustawWysokosc] = useState('40');
  const [dach, ustawDach] = useState('25');
  return (
    <Okno id="bryla-skladanki-tytul" tytul={t('skladankaNarzedzia.brylaZKsztaltu')} zamknij={akcje.zamknij}
      onSubmit={() => akcje.zrob({ rodzaj, wysokosc: Math.max(1, liczba(wysokosc, 40)), wysokosc_dachu: Math.max(1, liczba(dach, 25)) })}
      przyciski={<>
        <button type="button" className="przycisk" value="nie" onClick={akcje.zamknij}>{t('skladankaNarzedzia.anuluj')}</button>
        <button type="submit" className="przycisk glowny" value="tak">{t('skladankaNarzedzia.zrobBryle')}</button>
      </>}>
      <p className="ciche">{t('skladanka.brylaOpis')}</p>
      <div className="pole" id="bryla-pole-rodzaj"><span>{t('skladanka.bryla')}</span>
        <Lista etykieta={t('skladanka.bryla')} wartosc={rodzaj} onZmiana={ustawRodzaj} opcje={[
          { wartosc: 'graniastoslup', tekst: t('skladanka.graniastoslup') }, { wartosc: 'ostroslup', tekst: t('skladanka.ostroslup') }, { wartosc: 'z_dachem', tekst: t('skladanka.zDachem') },
        ]} />
      </div>
      <div className="rzad">
        <label className="pole"><span>{t('skladankaNarzedzia.wysokoscMm')}</span><input type="number" name="wysokosc" min={1} step="any" inputMode="decimal" value={wysokosc} onChange={(e) => ustawWysokosc(e.target.value)} /></label>
        {rodzaj === 'z_dachem' && <label className="pole"><span>{t('Wysokość dachu (mm)')}</span><input type="number" name="wysokosc_dachu" min={1} step="any" inputMode="decimal" value={dach} onChange={(e) => ustawDach(e.target.value)} /></label>}
      </div>
    </Okno>
  );
}

// ---------- Model 3D na siatkę ----------
export interface StanModelu { nr: number; blad: string; trwa: boolean }
export interface AkcjeModelu extends Magazyn<StanModelu> { rozloz: (pliki: File[], rozmiar: number) => void; zamknij: () => void }
export function OknoModelu({ akcje }: { akcje: AkcjeModelu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return <FormularzModelu key={s.nr} akcje={akcje} s={s} />;
}
function FormularzModelu({ akcje, s }: { akcje: AkcjeModelu; s: StanModelu }) {
  const [pliki, ustawPliki] = useState<File[]>([]);
  const [rozmiar, ustawRozmiar] = useState('120');
  return (
    <Okno id="model-3d-tytul" tytul={t('skladankaNarzedzia.model3dNaSiatke')} zamknij={akcje.zamknij}
      onSubmit={() => akcje.rozloz(pliki, Math.max(10, liczba(rozmiar, 120)))}
      przyciski={<>
        <button type="button" className="przycisk" value="nie" onClick={akcje.zamknij}>{t('skladankaNarzedzia.anuluj')}</button>
        <button type="submit" className="przycisk glowny" value="tak" disabled={s.trwa}>{t('skladankaNarzedzia.rozlozModel')}</button>
      </>}>
      <p className="ciche">{t('skladanka.modelOpis')}</p>
      <label className="pole"><span>{t('skladanka.plikModelu')}</span>
        <input type="file" name="plik" multiple accept=".obj,.stl,.mtl,.png,.jpg,.jpeg,.webp,model/obj,model/stl,image/png,image/jpeg,image/webp" onChange={(e) => ustawPliki([...(e.target.files ?? [])])} />
      </label>
      <label className="pole waskie"><span>{t('skladankaNarzedzia.najwiekszyWymiarMm')}</span><input type="number" name="rozmiar" min={10} step="any" inputMode="decimal" value={rozmiar} onChange={(e) => ustawRozmiar(e.target.value)} /></label>
      <p className="blad-polaczenia blad-pola" role="alert" hidden={!s.blad}>{s.blad}</p>
    </Okno>
  );
}

// ---------- Szablon składanki ----------
export interface SzablonSkladanki { id: string; nazwa: string; opis: string; parametry: Record<string, number> }
export interface StanSzablonu { nr: number; szablony: SzablonSkladanki[]; opisyParametrow: Record<string, string>; grubosc: number }
export interface AkcjeSzablonu extends Magazyn<StanSzablonu> { wstaw: (id: string, parametry: Record<string, number>) => void; zamknij: () => void }
export function OknoSzablonu({ akcje }: { akcje: AkcjeSzablonu }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return <FormularzSzablonu key={s.nr} akcje={akcje} s={s} />;
}
function FormularzSzablonu({ akcje, s }: { akcje: AkcjeSzablonu; s: StanSzablonu }) {
  const [id, ustawId] = useState(s.szablony[0]?.id ?? '');
  const [wartosci, ustawWartosci] = useState<Record<string, string>>({});
  const sz = s.szablony.find((x) => x.id === id) ?? s.szablony[0];
  if (!sz) return null;
  const wartosc = (k: string) => wartosci[`${sz.id}.${k}`] ?? String(sz.parametry[k]);
  return (
    <Okno id="szablon-skladanki-tytul" tytul={t('skladankaNarzedzia.szablonSkladanki')} zamknij={akcje.zamknij}
      onSubmit={() => akcje.wstaw(sz.id, Object.fromEntries(Object.keys(sz.parametry).map((k) => [k, liczba(wartosc(k), sz.parametry[k])])))}
      przyciski={<>
        <button type="button" className="przycisk" value="nie" onClick={akcje.zamknij}>{t('skladankaNarzedzia.anuluj')}</button>
        <button type="submit" className="przycisk glowny" value="tak">{t('skladankaNarzedzia.wstaw')}</button>
      </>}>
      <div className="pole" id="szablon-pole-model"><span>{t('skladankaNarzedzia.model')}</span>
        <Lista etykieta={t('skladankaNarzedzia.model')} wartosc={sz.id} onZmiana={ustawId} opcje={s.szablony.map((x) => ({ wartosc: x.id, tekst: t(x.nazwa) }))} />
      </div>
      <p className="ciche opis-szablonu">{t(sz.opis)}</p>
      <div className="rzad parametry-szablonu">
        {Object.keys(sz.parametry).map((k) => (
          <label key={`${sz.id}.${k}`} className="pole waskie"><span>{t(s.opisyParametrow[k] || k)}</span>
            <input type="number" name={`p_${k}`} step="any" min={k === 'boki' ? 3 : 1} max={k === 'boki' ? 12 : undefined} inputMode="decimal"
              value={wartosc(k)} onChange={(e) => ustawWartosci((w) => ({ ...w, [`${sz.id}.${k}`]: e.target.value }))} />
          </label>
        ))}
      </div>
      <p className="ciche grubosc-szablonu">{t('skladankaNarzedzia.gruboscMaterialuSekcjiMm', { replace: String(s.grubosc).replace('.', ',') })}</p>
    </Okno>
  );
}

// ---------- Instrukcja montażu ----------
export interface StanInstrukcji { kroki: string[] }
export interface AkcjeInstrukcji extends Magazyn<StanInstrukcji> { pobierz: () => void; wstaw: () => void; zamknij: () => void }
export function OknoInstrukcji({ akcje }: { akcje: AkcjeInstrukcji }) {
  useJezyk();
  const s = useSyncExternalStore(akcje.sluchaj, akcje.stan);
  return (
    <Okno id="instrukcja-montazu-tytul" tytul={t('skladankaNarzedzia.instrukcjaMontazu')} zamknij={akcje.zamknij} onSubmit={akcje.wstaw}
      przyciski={<>
        <button type="button" className="przycisk" data-rola="pobierz" onClick={akcje.pobierz}><Ikona nazwa="pobierz" />{t('skladankaNarzedzia.pobierzTxt')}</button>
        <button type="button" className="przycisk" value="nie" onClick={akcje.zamknij}>{t('skladankaNarzedzia.zamknij')}</button>
        <button type="submit" className="przycisk glowny" value="strona">{t('skladankaNarzedzia.wstawJakoStrone')}</button>
      </>}>
      <ol className="kroki-montazu">{s.kroki.map((k, i) => <li key={i}>{k}</li>)}</ol>
    </Okno>
  );
}
