// Ikona z zestawu aplikacji (js/ikony.js) jako element React. Stara część wstawia ikony przez data-ikona przy starcie
// (wstawIkony), czego elementy React nie dostają – dlatego tu ta sama grafika, renderowana przez React.
import { ikona } from '../../../js/ikony.js';

export function Ikona({ nazwa, rozmiar = 20, klasa = '' }: { nazwa: string; rozmiar?: number; klasa?: string }) {
  const svg: string = ikona(nazwa, { rozmiar, klasa });
  const tresc = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
  return (
    <svg className={`ikona ${klasa}`.trim()} width={rozmiar} height={rozmiar} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-ikona-nazwa={nazwa} dangerouslySetInnerHTML={{ __html: tresc }} />
  );
}
