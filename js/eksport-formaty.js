// Silnik eksportów, krok 1 (uwaga Andrzeja: „eksporty są mało klarowne – bardziej zaawansowany silnik eksportów
// i wszystko pod niego podpiąć”): jeden spis formatów, z którego korzysta okno „Eksport” (js/app/eksport-okno.js).
// Każdy format mówi, do czego służy, co obejmuje i czy ma własne ustawienia (wtedy „Dalej…” otwiera jego okno).
// Wykonanie idzie przez rejestr akcji (data-akcja) – te same czynności co dotąd, więc nic się nie dubluje.
// Krok 2: wspólny zakres (cały projekt, wybrane sekcje, strony jak w Wordzie) i format zapamiętane w projekcie
// (projekt.eksport, js/zakres-eksportu.js) – to samo w oknie „Eksport” i w oknie PDF. Dalej: kolejka eksportów dla
// łącznika AI (export_pdf/export_png) z tego samego spisu.
//
// Format: { id (= data-akcja), grupa, ikona, nazwa, opis, zakres: 'projekt' | 'strona' | 'wybor', dalej?: true,
// wyborZakresu?: true (zakres – cały projekt, sekcje, strony – wybiera się w oknie „Eksport”),
// ustawienia?: 'obrazy' (rodzaj pliku, rozdzielczość, spad – też w oknie „Eksport”), wbudowane?: true (pełne ustawienia
// formatu w szczegółach okna „Eksport”, np. PDF – js/okno-pdf.js), rozszerzenie }
// nazwa i opis to klucze tłumaczeń (js/jezyki/klucze).

export const GRUPY_EKSPORTU = [
  { id: 'druk', nazwa: 'eksport.grupaDruk' },
  { id: 'obrazy', nazwa: 'eksport.grupaObrazy' },
  { id: 'programy', nazwa: 'eksport.grupaProgramy' },
  { id: 'tekst', nazwa: 'eksport.grupaTekst' },
];

export const FORMATY_EKSPORTU = [
  { id: 'pdf', grupa: 'druk', ikona: 'pdf', nazwa: 'eksport.pdf', opis: 'eksport.pdfOpis', zakres: 'wybor', wbudowane: true, rozszerzenie: 'PDF' },
  { id: 'drukuj', grupa: 'druk', ikona: 'drukarka', nazwa: 'eksport.drukuj', opis: 'eksport.drukujOpis', zakres: 'wybor', wbudowane: true, rozszerzenie: '' },
  { id: 'specyfikacja', grupa: 'druk', ikona: 'format', nazwa: 'eksport.specyfikacja', opis: 'eksport.specyfikacjaOpis', zakres: 'projekt', rozszerzenie: 'TXT + JSON' },
  { id: 'ploter-svg', grupa: 'druk', ikona: 'nozyczki', nazwa: 'eksport.ploter', opis: 'eksport.ploterOpis', zakres: 'strona', rozszerzenie: 'SVG' },
  { id: 'png', grupa: 'obrazy', ikona: 'obraz', nazwa: 'eksport.png', opis: 'eksport.pngOpis', zakres: 'strona', rozszerzenie: 'PNG' },
  { id: 'obrazy-stron', grupa: 'obrazy', ikona: 'obraz', nazwa: 'eksport.obrazyStron', opis: 'eksport.obrazyStronOpis', zakres: 'projekt', wyborZakresu: true, ustawienia: 'obrazy', rozszerzenie: 'ZIP' },
  { id: 'svg-strony', grupa: 'obrazy', ikona: 'pioro', nazwa: 'eksport.svgStrony', opis: 'eksport.svgStronyOpis', zakres: 'projekt', wyborZakresu: true, rozszerzenie: 'ZIP' },
  { id: 'idml', grupa: 'programy', ikona: 'pobierz', nazwa: 'eksport.idml', opis: 'eksport.idmlOpis', zakres: 'projekt', wyborZakresu: true, rozszerzenie: 'IDML' },
  { id: 'scribus', grupa: 'programy', ikona: 'pobierz', nazwa: 'eksport.scribus', opis: 'eksport.scribusOpis', zakres: 'projekt', wyborZakresu: true, rozszerzenie: 'SLA' },
  { id: 'docx-uklad', grupa: 'programy', ikona: 'pobierz', nazwa: 'eksport.docxUklad', opis: 'eksport.docxUkladOpis', zakres: 'projekt', wyborZakresu: true, rozszerzenie: 'DOCX' },
  { id: 'seria-programy', grupa: 'programy', ikona: 'dane', nazwa: 'eksport.seria', opis: 'eksport.seriaOpis', zakres: 'projekt', ustawienia: 'program', rozszerzenie: 'ZIP' },
  { id: 'tekst-docx', grupa: 'tekst', ikona: 'tekst', nazwa: 'eksport.tekstDocx', opis: 'eksport.tekstDocxOpis', zakres: 'projekt', wyborZakresu: true, rozszerzenie: 'DOCX' },
  { id: 'tekst-epub', grupa: 'tekst', ikona: 'ksiazka', nazwa: 'eksport.epub', opis: 'eksport.epubOpis', zakres: 'projekt', wyborZakresu: true, rozszerzenie: 'EPUB' },
];

export const formatEksportu = (id) => FORMATY_EKSPORTU.find((f) => f.id === id) || null;
