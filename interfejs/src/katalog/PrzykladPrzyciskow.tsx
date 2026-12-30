// Próbka w katalogu komponentów: te same przyciski co w sekcji „Przyciski”, ale z komponentu React.
// Służy do sprawdzenia, że wyspa React wygląda jak stara część (test: tests/react-wyspy.test.cjs).
import { useState } from 'react';
import { zarejestrujAkcje } from '../../../js/akcje.js';

// Czynność tylko na potrzeby katalogu: przycisk bez treści bierze napis z rejestru akcji.
zarejestrujAkcje('katalog-proba', { nazwa: 'Z rejestru akcji', wykonaj: () => {} });
import { Przycisk } from '../komponenty/Przycisk';

export function PrzykladPrzyciskow() {
  const [klikniecia, ustawKlikniecia] = useState(0);
  return (
    <div className="rzad-przyciskow">
      <Przycisk onClick={() => ustawKlikniecia((n) => n + 1)}>Zwykły</Przycisk>
      <Przycisk rodzaj="glowny" onClick={() => ustawKlikniecia((n) => n + 1)}>Główny</Przycisk>
      <Przycisk rodzaj="niebezpieczny" maly>Usuń</Przycisk>
      <Przycisk disabled>Wyłączony</Przycisk>
      <Przycisk akcja="katalog-proba" maly />
      <span className="ciche" data-klikniecia={klikniecia}>Kliknięcia: {klikniecia}</span>
    </div>
  );
}
