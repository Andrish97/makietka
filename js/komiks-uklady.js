// Układy stron komiksu (Andrzej 1.01.2027: „ujęcia rozkładamy sami, nie ma automatu”). Nadrzędny jest format sekcji
// (wybrany przy projekcie albo sekcji); dla niego okno „Układ” pokazuje propozycje podziału strony na ułamki – osobno
// dla strony pionowej, poziomej i kwadratowej, każdą także jako rozkładówkę, a dla slajdów kilka prostych. Układ dodaje
// stronę (albo dwie – rozkładówkę) z pustymi miejscami na ujęcia; miejsca to zwykłe kadry do przesuwania.
//
// Układ to lista prostokątów w ułamkach obszaru kadrów: { x, y, w, h } od 0 do 1. W rozkładówce obszar to obie strony
// (x 0–0,5 – lewa, 0,5–1 – prawa); miejsce przez x = 0,5 przechodzi przez grzbiet.
// Wszystkie wymiary w mm.

// Prostokąty z rzędów: wiersze = [[1, 2], [1]] – w każdym rzędzie proporcje szerokości; wysokosci – proporcje rzędów.
function rzedy(wiersze, wysokosci = wiersze.map(() => 1)) {
  const sH = wysokosci.reduce((a, b) => a + b, 0);
  const out = [];
  let y = 0;
  wiersze.forEach((wiersz, i) => {
    const h = wysokosci[i] / sH;
    const sW = wiersz.reduce((a, b) => a + b, 0);
    let x = 0;
    for (const p of wiersz) { out.push({ x, y, w: p / sW, h }); x += p / sW; }
    y += h;
  });
  return out;
}
// To samo w kolumnach: kolumny = [[1], [1, 1]] – w każdej kolumnie proporcje wysokości; szerokosci – proporcje kolumn.
const kolumny = (k, szerokosci) => rzedy(k, szerokosci).map((r) => ({ x: r.y, y: r.x, w: r.h, h: r.w }));

const U = (id, nazwa, miejsca) => ({ id, nazwa, miejsca });

// Nazwy to krótkie opisy ułamków – tłumaczone kluczem komiksUklady.<id> (zob. nazwaUkladu).
export const UKLADY_STRONY = {
  pion: [
    U('cala', '1', rzedy([[1]])),
    U('2-rzedy', '1/2 + 1/2', rzedy([[1], [1]])),
    U('2-kolumny', '2 kolumny', rzedy([[1, 1]])),
    U('23-13', '2/3 + 1/3', rzedy([[1], [1]], [2, 1])),
    U('13-23', '1/3 + 2/3', rzedy([[1], [1]], [1, 2])),
    U('3-rzedy', '3 × 1/3', rzedy([[1], [1], [1]])),
    U('1-2', '1/2 + 2 × 1/4', rzedy([[1], [1, 1]])),
    U('2-1', '2 × 1/4 + 1/2', rzedy([[1, 1], [1]])),
    U('1-3', '2/3 + 3', rzedy([[1], [1, 1, 1]], [2, 1])),
    U('kol-2', 'kolumna + 2', kolumny([[1], [1, 1]], [3, 2])),
    U('2-kol', '2 + kolumna', kolumny([[1, 1], [1]], [2, 3])),
    U('4', '4', rzedy([[1, 1], [1, 1]])),
    U('1-2-1', '1 + 2 + 1', rzedy([[1], [1, 1], [1]])),
    U('5', '2 + 1 + 2', rzedy([[1, 1], [1], [1, 1]])),
    U('6', '6', rzedy([[1, 1], [1, 1], [1, 1]])),
    U('6-mix', '2 + 2 + 2 na przemian', rzedy([[2, 1], [1, 2], [2, 1]])),
    U('7', '1 + 3 + 3', rzedy([[1], [1, 1, 1], [1, 1, 1]], [1.4, 1, 1])),
    U('8', '8', rzedy([[1, 1], [1, 1], [1, 1], [1, 1]])),
    U('9', '9', rzedy([[1, 1, 1], [1, 1, 1], [1, 1, 1]])),
  ],
  poziom: [
    U('cala', '1', rzedy([[1]])),
    U('2-kolumny', '1/2 + 1/2', rzedy([[1, 1]])),
    U('23-13', '2/3 + 1/3', rzedy([[2, 1]])),
    U('13-23', '1/3 + 2/3', rzedy([[1, 2]])),
    U('3-kolumny', '3 × 1/3', rzedy([[1, 1, 1]])),
    U('2-rzedy', '2 rzędy', rzedy([[1], [1]])),
    U('kol-2', 'duży + 2', kolumny([[1], [1, 1]], [2, 1])),
    U('2-kol', '2 + duży', kolumny([[1, 1], [1]], [1, 2])),
    U('pas-3', 'pas + 3', rzedy([[1], [1, 1, 1]], [1.2, 1])),
    U('3-pas', '3 + pas', rzedy([[1, 1, 1], [1]], [1, 1.2])),
    U('4', '4', rzedy([[1, 1], [1, 1]])),
    U('1-2-1', '1 + 2 + 1 w kolumnach', kolumny([[1], [1, 1], [1]])),
    U('6', '6', rzedy([[1, 1, 1], [1, 1, 1]])),
    U('8', '8', rzedy([[1, 1, 1, 1], [1, 1, 1, 1]])),
  ],
  kwadrat: [
    U('cala', '1', rzedy([[1]])),
    U('2-rzedy', '1/2 + 1/2', rzedy([[1], [1]])),
    U('2-kolumny', '2 kolumny', rzedy([[1, 1]])),
    U('23-13', '2/3 + 1/3', rzedy([[1], [1]], [2, 1])),
    U('13-23', '1/3 + 2/3 w kolumnach', rzedy([[1, 2]])),
    U('3-rzedy', '3 × 1/3', rzedy([[1], [1], [1]])),
    U('1-2', '1 + 2', rzedy([[1], [1, 1]])),
    U('2-1', '2 + 1', rzedy([[1, 1], [1]])),
    U('kol-2', 'kolumna + 2', kolumny([[1], [1, 1]])),
    U('4', '4', rzedy([[1, 1], [1, 1]])),
    U('1-3', '1 + 3', rzedy([[1], [1, 1, 1]], [1.5, 1])),
    U('6', '6', rzedy([[1, 1, 1], [1, 1, 1]])),
    U('9', '9', rzedy([[1, 1, 1], [1, 1, 1], [1, 1, 1]])),
  ],
  // Slajdy (Andrzej 1.01: „jeden kadr na slajd, 2 kadry, 2/3 + 1/3, 1/3 + 2/3”) – bez rozkładówek.
  slajd: [
    U('cala', '1', rzedy([[1]])),
    U('2-kolumny', '1/2 + 1/2', rzedy([[1, 1]])),
    U('23-13', '2/3 + 1/3', rzedy([[2, 1]])),
    U('13-23', '1/3 + 2/3', rzedy([[1, 2]])),
    U('2-rzedy', 'jedno nad drugim', rzedy([[1], [1]])),
  ],
};

// Rozkładówki: obszar to obie strony. Miejsca przez grzbiet – celowo tylko w układach „przez …”; w pozostałych
// podział wypada dokładnie na grzbiecie (x = 0,5), więc nic się w nim nie gubi.
export const UKLADY_ROZKLADOWKI = {
  pion: [
    U('przez-cala', 'jedno przez obie strony', rzedy([[1]])),
    U('przez-gora', 'pas przez grzbiet + 4', rzedy([[1], [1, 1, 1, 1]], [1, 1])),
    U('przez-srodek', 'pas przez środek + 4', rzedy([[1, 1], [1], [1, 1]], [1, 1.3, 1])),
    U('przez-dol', '4 + duży przez grzbiet', rzedy([[1, 1, 1, 1], [1]], [1, 2])),
    U('przez-gora-6', 'pas przez grzbiet + 6', rzedy([[1], [1, 1, 1, 1], [1, 1, 1, 1]], [1.3, 1, 1])),
    U('lewa-cala', 'lewa cała + 3', kolumny([[1], [1, 1, 1]])),
    U('prawa-cala', '3 + prawa cała', kolumny([[1, 1, 1], [1]])),
    U('2x3', '3 + 3', kolumny([[1, 1, 1], [1, 1, 1]])),
  ],
  poziom: [
    U('przez-cala', 'jedno przez obie strony', rzedy([[1]])),
    U('przez-gora', 'pas przez grzbiet + 4', rzedy([[1], [1, 1, 1, 1]], [1.2, 1])),
    U('przez-dol', '4 + pas przez grzbiet', rzedy([[1, 1, 1, 1], [1]], [1, 1.2])),
    U('lewa-cala', 'lewa cała + 2', kolumny([[1], [1, 1]])),
    U('prawa-cala', '2 + prawa cała', kolumny([[1, 1], [1]])),
    U('2x2', '2 + 2', rzedy([[1, 1, 1, 1]])),
  ],
  kwadrat: [
    U('przez-cala', 'jedno przez obie strony', rzedy([[1]])),
    U('przez-gora', 'pas przez grzbiet + 4', rzedy([[1], [1, 1, 1, 1]], [1, 1])),
    U('przez-dol', '4 + pas przez grzbiet', rzedy([[1, 1, 1, 1], [1]], [1, 1])),
    U('przez-srodek', 'pas przez środek + 4', rzedy([[1, 1], [1], [1, 1]], [1, 1.2, 1])),
    U('lewa-cala', 'lewa cała + 2', kolumny([[1], [1, 1]])),
    U('prawa-cala', '2 + prawa cała', kolumny([[1, 1], [1]])),
  ],
};

// Format sekcji → rodzaj układów. Slajd: bez spadu, proporcje ekranu 16:9 albo rzutnika 4:3.
export function rodzajFormatu(wydruk) {
  const w = Number(wydruk?.szerokosc_mm) || 210; const h = Number(wydruk?.wysokosc_mm) || 297;
  const r = w / h;
  if (!Number(wydruk?.spad_mm) && (Math.abs(r - 16 / 9) < 0.02 || Math.abs(r - 4 / 3) < 0.02)) return 'slajd';
  if (r > 1.12) return 'poziom';
  if (r < 0.89) return 'pion';
  return 'kwadrat';
}

export const ukladyDlaFormatu = (wydruk) => {
  const rodzaj = rodzajFormatu(wydruk);
  return { rodzaj, strony: UKLADY_STRONY[rodzaj], rozkladowki: UKLADY_ROZKLADOWKI[rodzaj] || [] };
};

export const przezGrzbiet = (m) => m.x < 0.5 - 1e-6 && m.x + m.w > 0.5 + 1e-6;

const zaokr = (v) => Math.round(v * 100) / 100;
const blisko = (a, b) => Math.abs(a - b) < 1e-6;

// Prostokąty miejsc w mm. obszary: jeden obszar { x, y, w, h } (strona) albo dwa [lewa, prawa] (rozkładówka – w układzie
// płótna, prawa za lewą). Między sąsiednimi miejscami przerwa „rynna”; na krawędzi obszaru i na grzbiecie – bez.
export function prostokatyUkladu(uklad, obszary, rynna = 4) {
  const dwie = Array.isArray(obszary);
  const [L, P] = dwie ? obszary : [obszary, null];
  const y0 = dwie ? Math.max(L.y, P.y) : L.y;
  const h = dwie ? Math.min(L.y + L.h, P.y + P.h) - y0 : L.h;
  // x w ułamku → mm; na grzbiecie lewa krawędź należy do prawej strony, prawa – do lewej
  const mmX = (f, krawedz) => {
    if (!dwie) return L.x + f * L.w;
    if (blisko(f, 0.5)) return krawedz === 'prawa' ? L.x + L.w : P.x;
    return f < 0.5 ? L.x + (f / 0.5) * L.w : P.x + ((f - 0.5) / 0.5) * P.w;
  };
  const pol = rynna / 2;
  return uklad.miejsca.map((m) => {
    const x1f = m.x + m.w; const y1f = m.y + m.h;
    let x = mmX(m.x, 'lewa'); let x1 = mmX(x1f, 'prawa');
    let y = y0 + m.y * h; let y1 = y0 + y1f * h;
    if (!blisko(m.x, 0) && !(dwie && blisko(m.x, 0.5))) x += pol;
    if (!blisko(x1f, 1) && !(dwie && blisko(x1f, 0.5))) x1 -= pol;
    if (!blisko(m.y, 0)) y += pol;
    if (!blisko(y1f, 1)) y1 -= pol;
    return { x: zaokr(x), y: zaokr(y), w: zaokr(x1 - x), h: zaokr(y1 - y), grzbiet: dwie && przezGrzbiet(m) };
  });
}

// Punkty wielokąta kadru (jak siatkaKadrow w js/kadry.js).
export const punktyProstokata = (r) => [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];

// Podgląd układu jako SVG (miniatura w oknie „Układ”). proporcja – szerokość/wysokość jednej strony.
export function podgladUkladuSvg(uklad, proporcja, { rozkladowka = false, szer = 64, naCalosc = false } = {}) {
  const stron = rozkladowka ? 2 : 1;
  const W = szer * stron; const H = szer / proporcja;
  // naCalosc – slajd na cały ekran: miejsca od krawędzi, bez przerw (cienka linia podziału zostaje z obrysu)
  const m = naCalosc ? 1 : 4; const r = naCalosc ? 0 : 2.4;
  const L = { x: m, y: m, w: szer - 2 * m, h: H - 2 * m };
  const obszary = rozkladowka ? [L, { x: szer + m, y: m, w: szer - 2 * m, h: H - 2 * m }] : L;
  const prost = prostokatyUkladu(uklad, obszary, r);
  const rect = (q) => `<rect x="${q.x}" y="${q.y}" width="${Math.max(0, q.w)}" height="${Math.max(0, q.h)}" class="${q.grzbiet ? 'miejsce grzbiet' : 'miejsce'}"/>`;
  const strony = Array.from({ length: stron }, (_, i) => `<rect x="${i * szer + 1}" y="1" width="${szer - 2}" height="${zaokr(H - 2)}" class="kartka-ukladu"/>`).join('');
  const grzbiet = rozkladowka ? `<line x1="${szer}" y1="0" x2="${szer}" y2="${H}" class="linia-grzbietu"/>` : '';
  return `<svg viewBox="0 0 ${zaokr(W)} ${zaokr(H)}" width="${zaokr(W)}" height="${zaokr(H)}" aria-hidden="true">${strony}${prost.map(rect).join('')}${grzbiet}</svg>`;
}
