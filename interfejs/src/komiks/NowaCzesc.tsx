// „Nowa część historii” (Andrzej 31.12): dalszy ciąg z tymi samymi kartami i stylem – nowa sekcja komiksu w tym
// projekcie albo nowy projekt z wybranymi kartami. Czynności w js/app/komiks-nowa-czesc.js (przez komiks-widok.js).
import { useState } from 'react';
import { t as tJs } from '../../../js/jezyk.js';
import { Okno } from '../komponenty/Okno';
import { Przycisk } from '../komponenty/Przycisk';
import type { KartaSwiata } from './PanelScenariusza';

const t = tJs as (tekst: string, zmienne?: Record<string, unknown> | null) => string;
type Gdzie = 'sekcja' | 'projekt';
const RODZAJE = ['postacie', 'miejsca', 'rekwizyty'] as const;
type RodzajKart = typeof RODZAJE[number];
export interface OpcjeCzesci { gdzie: Gdzie; nazwa: string; zostaw: Record<RodzajKart, string[]> }

export function NowaCzesc({ otwarte, onZamknij, karty, nazwy, onUtworz }: {
  otwarte: boolean; onZamknij: () => void;
  karty: Record<RodzajKart, KartaSwiata[]>;
  nazwy: { sekcja: string; projekt: string };
  onUtworz: (o: OpcjeCzesci) => Promise<void>;
}) {
  const [gdzie, ustawGdzie] = useState<Gdzie>('sekcja');
  const [nazwa, ustawNazwe] = useState<Record<Gdzie, string>>({ sekcja: nazwy.sekcja, projekt: nazwy.projekt });
  const [odznaczone, ustawOdznaczone] = useState<Set<string>>(new Set());
  const [trwa, ustawTrwa] = useState(false);
  const klucz = (r: RodzajKart, n: string) => `${r}|${n}`;
  const przelacz = (k: string) => ustawOdznaczone((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const utworz = async () => {
    ustawTrwa(true);
    try {
      const zostaw = Object.fromEntries(RODZAJE.map((r) => [r, karty[r].map((k) => k.nazwa).filter((n) => !odznaczone.has(klucz(r, n)))])) as Record<RodzajKart, string[]>;
      await onUtworz({ gdzie, nazwa: nazwa[gdzie], zostaw });
    } finally { ustawTrwa(false); }
  };
  return (
    <Okno id="dlg-nowa-czesc" className="okno-nowej-czesci" tytul={t('komiksCzesc.tytul')} otwarte={otwarte} onZamknij={onZamknij}
      przyciski={<>
        <Przycisk onClick={onZamknij}>{t('komiksCzesc.anuluj')}</Przycisk>
        <Przycisk rodzaj="glowny" disabled={trwa || !nazwa[gdzie].trim()} data-akcja-czesci="utworz" onClick={utworz}>{trwa ? t('komiksCzesc.tworzenie') : t('komiksCzesc.utworz')}</Przycisk>
      </>}>
      <p className="ciche">{t('komiksCzesc.opis')}</p>
      <fieldset className="pole wybor-czesci">
        <legend>{t('komiksCzesc.gdzie')}</legend>
        {(['sekcja', 'projekt'] as Gdzie[]).map((g) => (
          <label key={g} className="przelacznik">
            <input type="radio" name="gdzie-czesci" value={g} checked={gdzie === g} onChange={() => ustawGdzie(g)} />
            <span><b>{t(g === 'sekcja' ? 'komiksCzesc.wSekcji' : 'komiksCzesc.wProjekcie')}</b><br /><span className="ciche">{t(g === 'sekcja' ? 'komiksCzesc.wSekcjiOpis' : 'komiksCzesc.wProjekcieOpis')}</span></span>
          </label>
        ))}
      </fieldset>
      <label className="pole"><span>{t('komiksCzesc.nazwa')}</span>
        <input name="nazwa-czesci" type="text" value={nazwa[gdzie]} onChange={(e) => { const v = e.target.value; ustawNazwe((x) => ({ ...x, [gdzie]: v })); }} />
      </label>
      {gdzie === 'projekt' && (
        <div className="pole karty-czesci"><span>{t('komiksCzesc.zostaw')}</span>
          {RODZAJE.filter((r) => karty[r].length).map((r) => (
            <fieldset key={r} className="grupa-kart-czesci" data-rodzaj={r}>
              <legend>{t(`komiks.${r}`)}</legend>
              {karty[r].map((k) => (
                <label key={k.nazwa} className="karta-czesci">
                  <input type="checkbox" name={`zostaw-${r}`} value={k.nazwa} checked={!odznaczone.has(klucz(r, k.nazwa))} onChange={() => przelacz(klucz(r, k.nazwa))} />
                  {k.adres ? <img src={k.adres} alt="" /> : <span className="bez-obrazu" aria-hidden="true" />}
                  <span>{k.nazwa}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      )}
    </Okno>
  );
}
