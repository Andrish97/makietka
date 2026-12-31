// Dopisek „wygodniej na większym ekranie” w cięższych oknach na telefonie (decyzja 31.12: na telefonie działa
// wszystko, nic się nie chowa, a przy oknach długich albo niewygodnych na małym ekranie jest krótka podpowiedź).
// Cały dopisek to ten plik i jedna reguła w css/style/urzadzenia.css (szukaj „dopisek-ekranu”) – żeby go zdjąć,
// wystarczy usunąć oba i import w js/aplikacja.js. Napis idzie przez zmienną CSS, więc nie wchodzi w drzewo Reacta.
import { t } from './jezyk.js';

// Okna, przy których dopisek się pokazuje (tytuł okna dostaje drugą, cichą linijkę).
export const OKNA_Z_DOPISKIEM = ['dlg-dane', 'dlg-wzorce', 'dlg-kolory-druku', 'dlg-separacje', 'dlg-pdf', 'dlg-czcionki'];

function ustaw() {
  document.documentElement.style.setProperty('--dopisek-ekranu', JSON.stringify(t('dopisekEkranu.wygodniej')));
}
ustaw();
document.addEventListener('jezyk', ustaw);
