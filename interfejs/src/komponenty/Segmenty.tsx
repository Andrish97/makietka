// Przełącznik segmentowy (.przelacznik-segmentowy): kilka wzajemnie wykluczających się opcji obok siebie.
// Klawiatura jak w grupie radiowej: strzałki zmieniają wybór (robi to sama przeglądarka dla input[type=radio]).
import { useId, type ReactNode } from 'react';

export interface OpcjaSegmentu<W extends string> { wartosc: W; tekst: ReactNode; wylaczona?: boolean }

export function Segmenty<W extends string>({ opcje, wartosc, onZmiana, etykieta, nazwa }: {
  opcje: OpcjaSegmentu<W>[]; wartosc: W; onZmiana: (w: W) => void; etykieta: string; nazwa?: string;
}) {
  const auto = useId();
  const name = nazwa ?? `segmenty-${auto}`;
  return (
    <div className="przelacznik-segmentowy" role="radiogroup" aria-label={etykieta}>
      {opcje.map((o) => (
        <label key={o.wartosc}>
          <input type="radio" name={name} value={o.wartosc} checked={o.wartosc === wartosc} disabled={o.wylaczona} onChange={() => onZmiana(o.wartosc)} />
          <span>{o.tekst}</span>
        </label>
      ))}
    </div>
  );
}
