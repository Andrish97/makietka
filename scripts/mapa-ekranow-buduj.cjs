// Część docs/MAPA-EKRANOW.md między znacznikami mapa-ekranow:start/koniec powstaje z tabeli js/app/mapa-ekranow.js.
// node scripts/mapa-ekranow-buduj.cjs          – zapisuje dokument
// node scripts/mapa-ekranow-buduj.cjs --sprawdz – tylko sprawdza, czy dokument jest aktualny (kod wyjścia 1, gdy nie)

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const KORZEN = path.join(__dirname, '..');
const DOKUMENT = path.join(KORZEN, 'docs/MAPA-EKRANOW.md');
const START = '<!-- mapa-ekranow:start -->';
const KONIEC = '<!-- mapa-ekranow:koniec -->';

const DOSTEP = { publiczny: 'Tak', konto: '→ Logowanie, po zalogowaniu wraca', administrator: '→ Logowanie; konto bez uprawnień → Projekty' };

function adresCzytelny(wpis) {
  const a = `#/${wpis.wzor.map((w) => (w.startsWith(':') ? `<${w.slice(1)}>` : w)).join('/')}`;
  return [a, ...(wpis.aliasy || []).map((x) => `#/${[x, ...wpis.wzor.slice(1)].map((w) => (w.startsWith(':') ? `<${w.slice(1)}>` : w)).join('/')}`)].map((x) => `\`${x}\``).join(' albo ');
}

async function zbuduj() {
  const m = await import(pathToFileURL(path.join(KORZEN, 'js/app/mapa-ekranow.js')).href);
  const nazwa = (id) => (id === '*' ? 'Każdy ekran' : m.EKRANY[id]?.nazwa || id);
  const w = [];
  w.push(START, '', '<!-- WYGENEROWANE z js/app/mapa-ekranow.js przez scripts/mapa-ekranow-buduj.cjs – nie edytuj ręcznie. -->', '');
  w.push('## Ekrany', '', 'Ekran to element `#ekran-…` w `index.html`; naraz widać jeden (`body[data-ekran]`).', '');
  w.push('| Ekran | Element | `data-ekran` | Co pokazuje |', '|---|---|---|---|');
  for (const [id, e] of Object.entries(m.EKRANY)) w.push(`| ${e.nazwa} | \`#${e.element}\` | \`${id}\` | ${e.opis} |`);
  w.push('', '## Adresy', '', 'Kolumna „Wpis” to nazwa w tabeli `ADRESY` – kod przechodzi na adres przez `trasa.idz(\'<wpis>\', { … })`.', '');
  w.push('| Adres | Wpis | Ekran | Okno nad ekranem | Bez logowania | Opis |', '|---|---|---|---|---|---|');
  for (const [id, a] of Object.entries(m.ADRESY)) {
    const ekran = a.pokazuje ? nazwa(a.pokazuje) : 'bieżący';
    const okno = a.okno ? `${a.okno}${a.wraca ? `; adres wraca do ${adresCzytelny(m.ADRESY[a.wraca])}` : ''}` : '';
    w.push(`| ${adresCzytelny(a)} | \`${id}\` | ${ekran} | ${okno} | ${DOSTEP[a.dostep]} | ${a.opis} |`);
  }
  const k = m.KROTKI_LINK;
  w.push(`| \`/<6 znaków>\` (bez \`#\`) | – | ${nazwa(k.pokazuje)} |  | ${DOSTEP[k.dostep]} | ${k.opis}; serwer oddaje \`index.html\` |`);
  w.push('', 'Adres, który nie pasuje do żadnego wpisu (także pusty `#/`), otwiera listę projektów.', '');
  w.push('## Przejścia', '', '```mermaid', 'flowchart LR');
  for (const [id, e] of Object.entries(m.EKRANY)) w.push(`  ${id}["${e.nazwa}"]`);
  w.push('  wszedzie(("Każdy ekran"))');
  for (const p of m.PRZEJSCIA) {
    const podpis = p.przez + (p.adres ? ` · ${adresCzytelny(m.ADRESY[p.adres]).split(' albo ')[0].replace(/`/g, '').replace(/[<>]/g, '')}` : '');
    w.push(`  ${p.z === '*' ? 'wszedzie' : p.z} -->|"${podpis.replace(/"/g, "'")}"| ${p.do}`);
  }
  w.push('```', '', KONIEC);
  return w.join('\n');
}

async function main() {
  const tekst = fs.readFileSync(DOKUMENT, 'utf8');
  const a = tekst.indexOf(START);
  const b = tekst.indexOf(KONIEC);
  if (a < 0 || b < 0) throw new Error(`Brak znaczników ${START} / ${KONIEC} w docs/MAPA-EKRANOW.md`);
  const nowy = tekst.slice(0, a) + await zbuduj() + tekst.slice(b + KONIEC.length);
  if (process.argv.includes('--sprawdz')) {
    if (nowy !== tekst) { console.error('docs/MAPA-EKRANOW.md nieaktualny: node scripts/mapa-ekranow-buduj.cjs'); process.exit(1); }
    return;
  }
  fs.writeFileSync(DOKUMENT, nowy);
}

module.exports = { zbuduj, START, KONIEC };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
