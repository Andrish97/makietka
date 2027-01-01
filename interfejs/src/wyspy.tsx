// Wejście nowego interfejsu (React). Plan przejścia: React przejmuje stronę kawałkami („wyspy”) –
// zamontuj(nazwa, element) renderuje wskazany komponent w elemencie istniejącej strony, reszta działa po staremu.
// Nowa wyspa = komponent dopisany do WYSPY.
import { createRoot, type Root } from 'react-dom/client';
import { StrictMode, type ComponentType } from 'react';
import { Przycisk } from './komponenty/Przycisk';
import { PrzykladPrzyciskow } from './katalog/PrzykladPrzyciskow';
import { PrzykladKomponentow } from './katalog/PrzykladKomponentow';
import { EkranLogowania } from './ekrany/Logowanie';
import { ProjektyGora, ProjektyLista } from './ekrany/Projekty';
import { OknoKontaktu } from './ekrany/Kontakt';
import { OknoInstrukcji } from './ekrany/Instrukcja';
import { OknoKontroli } from './okna/Kontrola';
import { OknoFormatu } from './okna/Format';
import { OknoSeparacji } from './okna/Separacje';
import { OknoKolorowDruku } from './okna/KoloryDruku';
import { OknoCzcionek } from './okna/Czcionki';
import { UstawieniaDruku } from './okna/Druk';
import { UstawieniaPdf } from './okna/Pdf';
import { OknoZnajdz } from './okna/Znajdz';
import { OknoWzorcow } from './okna/Wzorce';
import { OknoMarkiZastosuj } from './okna/MarkaZastosuj';
import { OknoKonfliktu } from './okna/Konflikt';
import { OknoDuplikatu, OknoListyKolumny, OknoNazwy, OknoPotwierdzenia } from './okna/Pytania';
import { OknoSekcji } from './okna/Sekcja';
import { OknoMakiety } from './okna/Makieta';
import { PanelAi, NowyKluczAi } from './okna/DostepAi';
import { OknoWspolpracy } from './okna/Wspolpraca';
import { OknoCzatuAi } from './okna/CzatAi';
import { OknoBiblioteki } from './okna/Biblioteka';
import { OknoEksportu } from './okna/Eksport';
import { OknoRaportu } from './okna/Raport';
import { OknoSejfu } from './okna/SejfAi';
import { OknoPolaczenia } from './okna/PolaczAi';
import { OknoTekstuAi, OknoKolumnyAi } from './okna/TekstAi';
import { OknoObrazuAi } from './okna/ObrazAi';
import { OknoBryly, OknoModelu, OknoSzablonu, OknoInstrukcji as OknoInstrukcjiMontazu } from './okna/Skladanka';
import { Paleta } from './okna/Paleta';
import { OknoMarki } from './okna/Marka';
import { Gotowe } from './okna/Gotowe';
import { PasekPodgladu } from './ekrany/PasekPodgladu';
import { PasekEdytora } from './ekrany/PasekEdytora';
import { OknoTabeli, OknoSeriiProgramow } from './okna/Tabela';
import { OknoZrodlaObrazu } from './okna/ZrodloObrazu';
import { OknoUsuwaniaTla } from './okna/UsunTlo';
import { ListaUstawien, SekcjaWygladu } from './ekrany/Ustawienia';
import { SekcjaProfilu, SekcjaLogowania, SekcjaUsuwania } from './ekrany/UstawieniaKonta';
import { SekcjaPowiadomien } from './ekrany/UstawieniaPowiadomien';
import { SekcjaMiejsca } from './ekrany/UstawieniaMiejsca';
import { SekcjaMarki } from './ekrany/UstawieniaMarki';
import { OknoNazwyUzytkownika, OknoInstalacjiIos } from './ekrany/OknaKonta';
import { OknoZaproszen, OknoZaproszenia } from './ekrany/Zaproszenia';
import { OknoNowegoProjektu } from './ekrany/NowyProjekt';
import { OknoUdostepniania } from './ekrany/Udostepnianie';
import { ScenyKomiksu } from './komiks/Sceny';
import { ObsadaKomiksu } from './komiks/Obsada';
import { PanelKadru } from './komiks/PanelKadru';
import { OknoUkladu } from './komiks/OknoUkladu';
import { PanelScenariusza } from './komiks/PanelScenariusza';
import { OknoKomentarzy } from './okna/Komentarze';
import { OknoObrazow } from './okna/Obrazy';
import { OknoSerii } from './okna/Seria';
import { OknoDanych } from './okna/Dane';
import { PasekLogowania, BokLogowania, StopkaLogowania, PasekProjektow, ZachetaInstalacji, PasekUstawien } from './ekrany/Paski';

const WYSPY: Record<string, ComponentType<any>> = {
  znajdz: OknoZnajdz,
  pdf: UstawieniaPdf,
  druk: UstawieniaDruku,
  czcionki: OknoCzcionek,
  'kolory-druku': OknoKolorowDruku,
  separacje: OknoSeparacji,
  format: OknoFormatu,
  kontrola: OknoKontroli,
  wzorce: OknoWzorcow,
  markaZastosuj: OknoMarkiZastosuj,
  konflikt: OknoKonfliktu,
  'obraz-duplikat': OknoDuplikatu,
  'lista-kolumny': OknoListyKolumny,
  potwierdzenie: OknoPotwierdzenia,
  nazwa: OknoNazwy,
  sekcja: OknoSekcji,
  makieta: OknoMakiety,
  'panel-ai': PanelAi,
  'nowy-klucz-ai': NowyKluczAi,
  wspolpraca: OknoWspolpracy,
  'czat-ai': OknoCzatuAi,
  biblioteka: OknoBiblioteki,
  eksport: OknoEksportu,
  raport: OknoRaportu,
  sejfAi: OknoSejfu,
  polaczAi: OknoPolaczenia,
  tekstAi: OknoTekstuAi,
  kolumnaAi: OknoKolumnyAi,
  obrazAi: OknoObrazuAi,
  brylaSkladanki: OknoBryly,
  model3d: OknoModelu,
  szablonSkladanki: OknoSzablonu,
  instrukcjaMontazu: OknoInstrukcjiMontazu,
  paleta: Paleta,
  marka: OknoMarki,
  gotowe: Gotowe,
  tabela: OknoTabeli,
  seriaProgramy: OknoSeriiProgramow,
  zrodloObrazu: OknoZrodlaObrazu,
  usunTlo: OknoUsuwaniaTla,
  'katalog-przyciski': PrzykladPrzyciskow,
  'katalog-komponenty': PrzykladKomponentow,
  logowanie: EkranLogowania,
  'projekty-gora': ProjektyGora,
  komentarze: OknoKomentarzy,
  obrazy: OknoObrazow,
  seria: OknoSerii,
  dane: OknoDanych,
  'pasek-logowania': PasekLogowania,
  'bok-logowania': BokLogowania,
  'stopka-logowania': StopkaLogowania,
  'pasek-projektow': PasekProjektow,
  'zacheta-instalacji': ZachetaInstalacji,
  'pasek-ustawien': PasekUstawien,
  'pasek-podgladu': PasekPodgladu,
  'pasek-edytora': PasekEdytora,
  'projekty-lista': ProjektyLista,
  kontakt: OknoKontaktu,
  instrukcja: OknoInstrukcji,
  'ustawienia-lista': ListaUstawien,
  'ustawienia-wyglad': SekcjaWygladu,
  'ustawienia-profil': SekcjaProfilu,
  'ustawienia-logowanie': SekcjaLogowania,
  'ustawienia-usun': SekcjaUsuwania,
  'ustawienia-powiadomienia': SekcjaPowiadomien,
  'ustawienia-miejsce': SekcjaMiejsca,
  'ustawienia-marka': SekcjaMarki,
  'nazwa-uzytkownika': OknoNazwyUzytkownika,
  'instalacja-ios': OknoInstalacjiIos,
  zaproszenia: OknoZaproszen,
  zaproszenie: OknoZaproszenia,
  nowy: OknoNowegoProjektu,
  udostepnianie: OknoUdostepniania,
  'komiks-sceny': ScenyKomiksu,
  'komiks-obsada': ObsadaKomiksu,
  'komiks-scenariusz': PanelScenariusza,
  'komiks-kadr': PanelKadru,
  komiksUklad: OknoUkladu,
};

const korzenie = new WeakMap<Element, Root>();

export function zamontuj(nazwa: string, element: Element, wlasciwosci: Record<string, unknown> = {}): Root {
  const Komponent = WYSPY[nazwa];
  if (!Komponent) throw new Error(`Nieznana wyspa interfejsu: ${nazwa}`);
  const korzen = korzenie.get(element) ?? createRoot(element);
  korzenie.set(element, korzen);
  korzen.render(<StrictMode><Komponent {...wlasciwosci} /></StrictMode>);
  element.setAttribute('data-react', nazwa);
  return korzen;
}

export function odmontuj(element: Element): void {
  korzenie.get(element)?.unmount();
  korzenie.delete(element);
  element.removeAttribute('data-react');
}

export { Przycisk };
export { Okno } from './komponenty/Okno';
export { Lista } from './komponenty/Lista';
export { ListaSzczegoly } from './komponenty/ListaSzczegoly';
export { Pole, PoleTekstu, PoleWielowierszowe, Przelacznik, Rzad } from './komponenty/Pole';
export { Segmenty } from './komponenty/Segmenty';

// React dla innych stron Makietki z własnym kodem (panel administratora w repo serwera, admin.makietka.app):
// jedna kopia Reacta i te same komponenty – ich paczka importuje je stąd (/js/react/wyspy.js) zamiast dołączać swoją.
import * as ReactWspolny from 'react';
export const React = ReactWspolny;
export { jsx, jsxs, Fragment } from 'react/jsx-runtime';
export { createRoot } from 'react-dom/client';
// Rysowanie od razu, gdy stara część zaraz potem sięga do elementów wyspy (np. kursor w polu okna).
export { flushSync } from 'react-dom';
export { Ikona } from './komponenty/Ikona';
export { useJezyk } from './komponenty/jezyk';
