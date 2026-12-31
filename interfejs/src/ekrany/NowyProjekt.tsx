// Okno „Nowy projekt”. Pola są niekontrolowane, z tymi samymi nazwami co dawniej: projekt z pól składa
// js/app/projekty.js (projektZFormularza, f.elements), a galerię szablonów wstawia do #nowy-szablony okno
// gotowych sekcji (React tego miejsca nie rusza). Tu tylko to, co zmienia sam wygląd okna: „Zacznij od”
// i własny format. Nowy formularz przy każdym otwarciu (wersja).
import { useState } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Ikona } from '../komponenty/Ikona';
import { useJezyk } from '../komponenty/jezyk';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;

type Format = [string, [number, number] | null];
interface Wlasciwosci { szablon: boolean; formaty: Format[]; wlasny: string; onStart: () => void }

export function OknoNowegoProjektu({ wersja, ...w }: Wlasciwosci & { wersja: number }) {
  return <Formularz key={wersja} {...w} />;
}

function Radio({ nazwa, wartosc, domyslny, tekst, onZmiana }: { nazwa: string; wartosc: string; domyslny: boolean; tekst: string; onZmiana?: () => void }) {
  return <label><input type="radio" name={nazwa} value={wartosc} defaultChecked={domyslny} onChange={onZmiana} /><span>{tekst}</span></label>;
}

function Formularz({ szablon, formaty, wlasny, onStart }: Wlasciwosci) {
  useJezyk();
  const [start, ustawStart] = useState(szablon ? 'szablon' : 'pusty');
  const [format, ustawFormat] = useState('A5');
  const zmienStart = (s: string) => { ustawStart(s); queueMicrotask(onStart); };
  const [poziom, ustawPoziom] = useState(false);
  // Miniatury w prawdziwych proporcjach i w wybranej orientacji: najdłuższy bok formatu A4 (297 mm) = 56 px.
  const skala = 56 / 297;
  return (
    <form method="dialog" className="formularz" id="form-nowy" data-start={start}>
      <div className="naglowek-dialogu">
        <h2>{t('formNowy.nowyProjekt')}</h2>
        <button className="przycisk-ikona" value="anuluj" formNoValidate data-ikona="zamknij" aria-label={t('formNowy.zamknij')}><Ikona nazwa="zamknij" /></button>
      </div>
      <label className="pole">
        <span>{t('formNowy.nazwa')}</span>
        <input name="nazwa" required maxLength={80} placeholder={t('formNowy.npKalendarz2027')} />
      </label>
      <div className="pole">
        <span>{t('formNowy.zacznijOd')}</span>
        <div className="przelacznik-segmentowy" role="radiogroup">
          <Radio nazwa="start" wartosc="pusty" domyslny={!szablon} tekst={t('formNowy.pustejStrony')} onZmiana={() => zmienStart('pusty')} />
          <Radio nazwa="start" wartosc="szablon" domyslny={szablon} tekst={t('formNowy.gotowegoSzablonu')} onZmiana={() => zmienStart('szablon')} />
        </div>
      </div>
      {/* Galerię szablonów wstawia tu js/app/gotowe-sekcje-okno.js (pokazWNowymProjekcie). */}
      <div className="nowy-szablony" id="nowy-szablony" hidden={start !== 'szablon'} />
      <fieldset className="pole tylko-pusty">
        <legend>{t('formNowy.formatStrony')}</legend>
        <div className="karty-formatu" id="karty-formatu">
          {formaty.map(([nazwa, wym]) => {
            const [a, b] = wym || [120, 120];
            const [w, h] = poziom ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
            return (
              <label className="karta-formatu" key={nazwa}>
                <input type="radio" name="format" value={nazwa} defaultChecked={nazwa === 'A5'} onChange={() => ustawFormat(nazwa)} />
                <span>
                  <em className="ramka-formatu"><i style={{ width: Math.round(w * skala), height: Math.round(h * skala), ...(wym ? {} : { borderStyle: 'dashed' }) }} /></em>
                  <b>{t(nazwa)}</b>{wym ? `${w}×${h}` : t('projekty.formatDowolny')}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="rzad tylko-pusty" id="wlasny-format" hidden={format !== wlasny}>
        <label className="pole"><span>{t('wlasnyFormat.szerokoscMm')}</span><input name="szerokosc_mm" type="number" min="20" max="1000" step="any" inputMode="decimal" defaultValue={148} /></label>
        <label className="pole"><span>{t('wlasnyFormat.wysokoscMm')}</span><input name="wysokosc_mm" type="number" min="20" max="1000" step="any" inputMode="decimal" defaultValue={210} /></label>
      </div>
      <div className="rzad tylko-pusty">
        <div className="pole pole-orientacja">
          <span>{t('formNowy.orientacja')}</span>
          <div className="przelacznik-segmentowy" role="radiogroup">
            <Radio nazwa="orientacja" wartosc="pion" domyslny tekst={t('formNowy.pionowo')} onZmiana={() => ustawPoziom(false)} />
            <Radio nazwa="orientacja" wartosc="poziom" domyslny={false} tekst={t('formNowy.poziomo')} onZmiana={() => ustawPoziom(true)} />
          </div>
        </div>
        <label className="pole waskie"><span>{t('formNowy.spadMm')}</span><input name="spad_mm" type="number" min="0" max="20" step="any" defaultValue={3} inputMode="decimal" /></label>
        <label className="pole waskie"><span>{t('formNowy.marginesyMm')}</span><input name="marginesy_mm" type="number" min="0" max="100" step="any" defaultValue={10} inputMode="decimal" /></label>
      </div>
      <div className="pole tylko-pusty">
        <span>{t('formNowy.ukladStron')}</span>
        <div className="przelacznik-segmentowy" role="radiogroup">
          <Radio nazwa="uklad" wartosc="pojedyncze" domyslny tekst={t('formNowy.pojedynczeStrony')} />
          <Radio nazwa="uklad" wartosc="rozkladowki" domyslny={false} tekst={t('formNowy.rozkladowkiLewaPrawa')} />
        </div>
      </div>
      <label className="pole tylko-pusty"><span>{t('formNowy.okladka')}</span>
        <select name="okladka" defaultValue="">
          <option value="">{t('formNowy.bezOsobnejOkladki')}</option>
          <option value="miekka">{t('formNowy.miekkaKlejonaZGrzbietem')}</option>
          <option value="zeszytowa">{t('formNowy.zeszytowaSzytaZszywkamiBez')}</option>
          <option value="twarda">{t('formNowy.twardaTekturaZZawinieciem')}</option>
        </select>
      </label>
      <label className="przelacznik szeroki tylko-pusty"><input type="checkbox" name="komiks" /><span>{t('formNowy.toKomiks')}</span></label>
      <p className="podpowiedz tylko-pusty">{t('formNowy.spadToPasZa')}</p>
      <div className="przyciski-dialogu tylko-pusty">
        <button className="przycisk" value="anuluj" formNoValidate>{t('formNowy.anuluj')}</button>
        <button className="przycisk glowny" value="ok">{t('formNowy.utworzProjekt')}</button>
      </div>
    </form>
  );
}
