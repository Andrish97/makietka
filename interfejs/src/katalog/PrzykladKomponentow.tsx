// Próbki wspólnych komponentów React w katalogu komponentów (sekcja „Nowy interfejs (React)”).
// Test tests/react-wyspy.test.cjs porównuje je ze starymi odpowiednikami i sprawdza układ w kilku rozmiarach okna.
import { useState } from 'react';
import { Okno } from '../komponenty/Okno';
import { Lista } from '../komponenty/Lista';
import { ListaSzczegoly } from '../komponenty/ListaSzczegoly';
import { Dzialy } from '../komponenty/Dzialy';
import { PoleTekstu, PoleWielowierszowe, Przelacznik, Rzad, Pole } from '../komponenty/Pole';
import { Przycisk } from '../komponenty/Przycisk';
import { Segmenty } from '../komponenty/Segmenty';

const FORMATY = [
  { wartosc: 'a4', tekst: 'A4' },
  { wartosc: 'a5', tekst: 'A5' },
  { wartosc: 'b5', tekst: 'B5' },
  { wartosc: 'kwadrat', tekst: 'Kwadrat' },
  { wartosc: 'wlasny', tekst: 'Własny', wylaczona: true },
] as const;
type Format = (typeof FORMATY)[number]['wartosc'];

export function PrzykladKomponentow() {
  const [nazwa, ustawNazwe] = useState('Kalendarz 2027');
  const [format, ustawFormat] = useState<Format>('a5');
  const [uklad, ustawUklad] = useState<'pojedyncze' | 'rozkladowki'>('pojedyncze');
  const [spad, ustawSpad] = useState(true);
  const [okno, ustawOkno] = useState(false);
  const [link, ustawLink] = useState<string | null>('drukarnia');
  return (
    <div className="formularz katalog-formularz" id="react-komponenty">
      <PoleTekstu etykieta="Nazwa" value={nazwa} onChange={(e) => ustawNazwe(e.target.value)} />
      <Rzad>
        <Pole etykieta="Format strony"><Lista opcje={[...FORMATY]} wartosc={format} onZmiana={ustawFormat} etykieta="Format strony" /></Pole>
        <PoleTekstu etykieta="Spad (mm)" type="number" defaultValue={3} />
      </Rzad>
      <PoleWielowierszowe etykieta="Opis" rows={3} defaultValue="Opis projektu" />
      <Segmenty etykieta="Układ stron" wartosc={uklad} onZmiana={ustawUklad}
        opcje={[{ wartosc: 'pojedyncze', tekst: 'Pojedyncze strony' }, { wartosc: 'rozkladowki', tekst: 'Rozkładówki' }]} />
      <Przelacznik etykieta="Spad na wszystkich stronach" wlaczony={spad} onZmiana={ustawSpad} />
      <div className="rzad-przyciskow">
        <Przycisk id="react-otworz-okno" onClick={() => ustawOkno(true)}>Otwórz okno React</Przycisk>
        <span className="ciche" data-stan={`${nazwa}|${format}|${uklad}|${spad}`}>Wybrano: {FORMATY.find((f) => f.wartosc === format)?.tekst}</span>
      </div>
      <Okno id="react-okno" tytul="Nowy projekt" otwarte={okno} onZamknij={() => ustawOkno(false)}
        przyciski={<><Przycisk onClick={() => ustawOkno(false)}>Anuluj</Przycisk><Przycisk rodzaj="glowny" onClick={() => ustawOkno(false)}>Utwórz projekt</Przycisk></>}>
        <p className="ciche">Okno z nagłówkiem, treścią i stopką na samym dole, pod linią.</p>
        <PoleTekstu etykieta="Nazwa" value={nazwa} onChange={(e) => ustawNazwe(e.target.value)} />
        <Pole etykieta="Format strony"><Lista opcje={[...FORMATY]} wartosc={format} onZmiana={ustawFormat} /></Pole>
      </Okno>
      <ListaSzczegoly
        tytulListy="Linki projektu"
        pozycje={[
          { id: 'klient', tytul: 'Klient', opis: ['makietka.app/ma7a2t', 'bez hasła'] },
          { id: 'drukarnia', tytul: 'Drukarnia', opis: ['makietka.app/wbk893', 'z hasłem'] },
        ]}
        wybrana={link}
        onWybierz={ustawLink}
        dodaj={{ tekst: 'Nowy link', onDodaj: () => ustawLink(null) }}
        rodzaj={link ? 'Ustawienia linku' : 'Nowy link'}
        tytul={link === 'klient' ? 'Klient' : link === 'drukarnia' ? 'Drukarnia' : 'Nowy link'}
        przyciski={<><Przycisk rodzaj="niebezpieczny">Unieważnij link</Przycisk><span className="odstep" /><Przycisk rodzaj="glowny">Zapisz</Przycisk></>}
      >
        <PoleTekstu etykieta="Nazwa linku" defaultValue="Drukarnia" />
      </ListaSzczegoly>
      {/* Długie okno w działach: w oknie dialogowym lista działów z boku (na telefonie zakładki), tu w wersji poziomej. */}
      <Dzialy poziomo etykieta="Części zestawu" dzialy={[{ id: 'kolory', nazwa: 'Kolory', licznik: 2 }, { id: 'czcionki', nazwa: 'Czcionki' }, { id: 'logo', nazwa: 'Logo' }]}>
        <p data-dzial="kolory" className="ciche">Granat marki, Czerwień</p>
        <p data-dzial="czcionki" className="ciche">Lora, Inter</p>
        <p data-dzial="logo" className="ciche">Brak logo</p>
      </Dzialy>
    </div>
  );
}
