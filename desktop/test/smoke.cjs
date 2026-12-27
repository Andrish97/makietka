// Smoke aplikacji na komputer (Playwright + Electron): okno, izolacja, most, blokada nawigacji, logowanie na
// atrapie bazy z tests/pomoc.cjs, plik .makietka otwarty z systemu, osobny katalog danych.
// Uruchamia kod z desktop/ (po npm run przygotuj) albo spakowany program: MAKIETKA_SCIEZKA_PACZKI=<plik wykonywalny>.
// Na Linuksie bez ekranu: xvfb-run -a npm run smoke
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron: electron } = require('playwright');
const { podlaczAtrape, zaloguj } = require('../../tests/pomoc.cjs');

const DESKTOP = path.join(__dirname, '..');
const KORZEN = path.join(DESKTOP, '..');
const Z_ATRAPA = "export const SUPABASE_URL = 'https://atrapa.supabase.co';\nexport const SUPABASE_ANON_KEY = 'sb_publishable_test';\n";

async function uruchom(t, { argumenty = [], atrapa = true } = {}) {
  const dane = fs.mkdtempSync(path.join(os.tmpdir(), 'makietka-dane-'));
  const podmiany = fs.mkdtempSync(path.join(os.tmpdir(), 'makietka-podmiany-'));
  if (atrapa) {
    fs.mkdirSync(path.join(podmiany, 'js'));
    fs.writeFileSync(path.join(podmiany, 'js', 'konfiguracja.js'), Z_ATRAPA);
  }
  const paczka = process.env.MAKIETKA_SCIEZKA_PACZKI;
  const bezSandboxa = process.platform === 'linux' ? ['--no-sandbox'] : [];
  const aplikacja = await electron.launch({
    ...(paczka ? { executablePath: paczka, args: [...bezSandboxa, ...argumenty] } : { executablePath: require('electron'), args: [...bezSandboxa, DESKTOP, ...argumenty] }),
    env: { ...process.env, MAKIETKA_DANE: dane, MAKIETKA_TEST_PODMIANY: podmiany, MAKIETKA_KANAL: 'test' },
  });
  t.after(async () => {
    await aplikacja.close().catch(() => {});
    fs.rmSync(dane, { recursive: true, force: true });
    fs.rmSync(podmiany, { recursive: true, force: true });
  });
  const baza = atrapa ? await podlaczAtrape(aplikacja.context()) : null;
  const okno = await aplikacja.firstWindow();
  const bledy = [];
  okno.on('pageerror', (e) => { bledy.push(e.message); if (process.env.MAKIETKA_STOS) console.error(e.stack); });
  await okno.waitForSelector('#form-logowania input[name=email]', { state: 'visible', timeout: 30000 });
  return { aplikacja, okno, baza, dane, bledy };
}

test('okno: aplikacja z paczki, izolacja i most', async (t) => {
  const { aplikacja, okno, dane, bledy } = await uruchom(t);
  assert.match(okno.url(), /^app:\/\/makietka\/index\.html/);
  assert.equal(await okno.title(), 'Makietka');
  const w = await okno.evaluate(() => ({
    kanal: window.makietkaDesktop?.kanal,
    wersja: window.makietkaDesktop?.wersja,
    zamrozony: Object.isFrozen(window.makietkaDesktop),
    require: typeof window.require,
    process: typeof window.process,
    sw: Boolean(navigator.serviceWorker?.controller),
    desktop: document.documentElement.dataset.desktop,
    przeciaganie: getComputedStyle(document.querySelector('.pasek-aplikacji')).getPropertyValue('-webkit-app-region'),
    przycisk: getComputedStyle(document.querySelector('.pasek-aplikacji button')).getPropertyValue('-webkit-app-region'),
    zainstalowana: !document.querySelector('[data-akcja="zainstaluj"]:not([hidden])')?.offsetParent,
  }));
  assert.equal(w.kanal, 'test');
  assert.match(w.wersja, /^\d+\.\d+\.\d+/);
  assert.ok(w.zamrozony);
  assert.equal(w.require, 'undefined');
  assert.equal(w.process, 'undefined');
  assert.equal(w.desktop, process.platform, 'pasek aplikacji jako pasek tytułu okna');
  assert.equal(w.przeciaganie, 'drag');
  assert.equal(w.przycisk, 'no-drag');
  assert.equal(w.sw, false, 'bez service workera: kod aktualizuje się z programem');
  const ustawienia = await aplikacja.evaluate(({ BrowserWindow, app }) => {
    const p = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
    return { izolacja: p.contextIsolation, sandbox: p.sandbox, node: p.nodeIntegration, dane: app.getPath('userData') };
  });
  assert.deepEqual({ ...ustawienia, dane: undefined }, { izolacja: true, sandbox: true, node: false, dane: undefined });
  assert.equal(fs.realpathSync(ustawienia.dane), fs.realpathSync(dane), 'osobny katalog danych z MAKIETKA_DANE');
  assert.deepEqual(bledy, []);
});

test('blokada nawigacji, nowych okien i plików spoza aplikacji', async (t) => {
  const { aplikacja, okno } = await uruchom(t);
  const otwarte = await okno.evaluate(() => window.open('https://example.com/') === null);
  assert.ok(otwarte, 'adres zewnętrzny nie otwiera okna w programie');
  await okno.evaluate(() => { location.href = 'https://example.com/'; });
  await okno.waitForTimeout(500);
  assert.match(okno.url(), /^app:\/\/makietka\//);
  assert.equal(aplikacja.windows().length, 1);
  const poza = await okno.evaluate(async () => (await fetch('app://makietka/..%5c..%5cpackage.json')).status);
  assert.equal(poza, 404);
});

test('logowanie na atrapie bazy', async (t) => {
  const { okno, baza, bledy } = await uruchom(t);
  await zaloguj(okno, baza);
  assert.deepEqual(bledy, []);
});

test('plik .makietka otwarty z systemu trafia na konto po zalogowaniu', async (t) => {
  const plik = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'makietka-plik-')), 'Przykład.makietka');
  fs.copyFileSync(path.join(KORZEN, 'ai', 'przyklady', 'minimalny.json'), plik);
  const { okno, baza, bledy } = await uruchom(t, { argumenty: [plik] });
  const k = baza.konta[0];
  await okno.fill('#form-logowania input[name=email]', k.email);
  await okno.fill('#form-logowania input[name=haslo]', k.haslo);
  await okno.click('#przycisk-logowania');
  // Plik czekał na zalogowanie i wczytuje się jak import (lista projektów albo od razu edytor).
  const naKoncie = () => baza.projekty.some((p) => JSON.stringify(p).includes('Przykład minimalny'));
  for (let i = 0; i < 120 && !naKoncie(); i++) await okno.waitForTimeout(250);
  const stan = await okno.evaluate(() => ({ ekran: document.body.dataset.ekran, tekst: document.body.innerText.slice(0, 300) }));
  assert.ok(naKoncie(), `projekt zapisany na koncie (ekran: ${stan.ekran}, tekst: ${stan.tekst})`);
  assert.deepEqual(bledy, []);
});

test('logowanie do dostawcy AI w osobnym oknie bez mostu, kod wraca do aplikacji', async (t) => {
  const { aplikacja, okno } = await uruchom(t, { atrapa: false });
  await aplikacja.context().route('https://openrouter.ai/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>OpenRouter</title><p>logowanie</p>' })).catch(() => {});
  await okno.evaluate(() => { location.href = 'https://openrouter.ai/auth?callback_url=https%3A%2F%2Ftest.makietka.app%2F&code_challenge=x&code_challenge_method=S256'; });
  const ok = await aplikacja.evaluate(async ({ BrowserWindow }) => {
    for (let i = 0; i < 100 && BrowserWindow.getAllWindows().length < 2; i++) await new Promise((r) => setTimeout(r, 100));
    const [glowne, ...inne] = BrowserWindow.getAllWindows().sort((a, b) => a.id - b.id);
    const l = inne[0];
    if (!l) return { blad: 'brak okna logowania' };
    const most = await l.webContents.executeJavaScript('typeof window.makietkaDesktop').catch((e) => `błąd: ${e.message}`);
    await l.webContents.executeJavaScript("location.href = 'https://test.makietka.app/?code=KOD123'").catch(() => {});
    for (let i = 0; i < 100 && !glowne.webContents.getURL().includes('code='); i++) await new Promise((r) => setTimeout(r, 100));
    return { most, adres: glowne.webContents.getURL(), okien: BrowserWindow.getAllWindows().length };
  });
  assert.equal(ok.blad, undefined);
  assert.equal(ok.most, 'undefined', 'okno logowania bez mostu');
  assert.equal(ok.adres, 'app://makietka/index.html?code=KOD123');
  assert.equal(ok.okien, 1, 'okno logowania zamknięte');
  assert.match(okno.url(), /^app:\/\/makietka\//);
});

test('okienka w osobnych oknach: Ustawienia konta, Instrukcja, Kontakt, Polityka prywatności', async (t) => {
  const { aplikacja, okno, baza, bledy } = await uruchom(t);
  await zaloguj(okno, baza);
  const noweOkno = async (dzialanie) => {
    const [o] = await Promise.all([aplikacja.waitForEvent('window', { timeout: 15000 }), dzialanie()]);
    await o.waitForLoadState('domcontentloaded');
    return o;
  };
  const zamkniete = (o) => new Promise((r) => { if (o.isClosed()) r(); else o.once('close', r); });

  // Ustawienia konta: adres #/konto w oknie głównym otwiera osobne okno, a okno główne zostaje na liście.
  const konto = await noweOkno(() => okno.evaluate(() => { location.hash = '#/konto'; }));
  assert.match(konto.url(), /\?okno=konto#\/konto$/);
  await konto.waitForFunction(() => document.body.dataset.ekran === 'konto', null, { timeout: 30000 });
  const k = await konto.evaluate(() => ({
    okno: document.documentElement.dataset.okno,
    wstecz: Boolean(document.querySelector('#ekran-konta [data-akcja="ustawienia-wroc"]')?.offsetParent),
    przeciaganie: getComputedStyle(document.querySelector('#ekran-konta .pasek-aplikacji')).getPropertyValue('-webkit-app-region'),
  }));
  assert.deepEqual(k, { okno: 'konto', wstecz: false, przeciaganie: 'drag' });
  assert.equal(await okno.evaluate(() => [document.body.dataset.ekran, location.hash].join(' ')), 'projekty #/projekty');
  // Drugie otwarcie nie mnoży okien.
  await okno.evaluate(() => window.makietkaDesktop.otworzOkno('konto'));
  await okno.waitForTimeout(300);
  assert.equal(aplikacja.windows().length, 2);
  // Adres spoza okienka zamyka jego okno.
  await konto.evaluate(() => { location.hash = '#/projekty'; });
  await zamkniete(konto);

  // Instrukcja z menu: dialog na całe okno, zamknięcie dialogu zamyka okno.
  const instr = await noweOkno(() => okno.evaluate(() => [...document.querySelectorAll('[data-akcja="instrukcja"]')].find((e) => e.offsetParent).click()));
  await instr.waitForFunction(() => document.getElementById('dlg-instrukcja')?.open, null, { timeout: 30000 });
  assert.equal(await instr.evaluate(() => Boolean(document.querySelector('.instrukcja-zamknij')?.offsetParent)), false, 'bez własnego „Zamknij”');
  assert.equal(await okno.evaluate(() => document.getElementById('dlg-instrukcja').open), false, 'okno główne bez instrukcji');
  await instr.evaluate(() => document.getElementById('dlg-instrukcja').close());
  await zamkniete(instr);

  // Kontakt: adres #/kontakt.
  const kontakt = await noweOkno(() => okno.evaluate(() => { location.hash = '#/kontakt'; }));
  await kontakt.waitForFunction(() => document.getElementById('dlg-kontakt')?.open, null, { timeout: 30000 });
  assert.equal(await kontakt.evaluate(() => document.getElementById('kontakt-email').value), baza.konta[0].email, 'adres z sesji okna głównego');
  await kontakt.close();

  // Polityka prywatności z odnośnika (target="_blank").
  const pryw = await noweOkno(() => okno.evaluate(() => window.open('/prywatnosc', '_blank')));
  assert.match(pryw.url(), /^app:\/\/makietka\/prywatnosc\.html$/);
  assert.deepEqual(bledy, []);
});

test('menu programu z rejestru akcji (na macOS menu systemu)', async (t) => {
  const { aplikacja, okno, baza, bledy } = await uruchom(t);
  await zaloguj(okno, baza);
  const s = await okno.evaluate(async () => (await import('./js/menu-programu.js')).stanMenu({ zalogowany: true }));
  assert.equal(s.akcje['nowy-projekt'].wylaczone, false, 'na liście projektów można zacząć projekt');
  assert.equal(s.akcje['do-projektow'].wylaczone, true);
  assert.equal(s.akcje.paleta.klawisze, 'Ctrl+K');
  assert.ok(s.akcje.instrukcja.tekst);
  if (process.platform !== 'darwin') return;
  // macOS: menu zbudowane ze stanu aplikacji, kliknięcie wykonuje czynność w oknie.
  const menu = async () => aplikacja.evaluate(({ Menu }) => Menu.getApplicationMenu().items.map((m) => ({ menu: m.label, pozycje: m.submenu.items.map((p) => ({ tekst: p.label, wl: p.enabled })) })));
  let m = [];
  for (let i = 0; i < 40 && !m.some((x) => x.pozycje.some((p) => p.tekst === s.akcje['nowy-projekt'].tekst && p.wl)); i++) { m = await menu(); await okno.waitForTimeout(100); }
  assert.ok(m.some((x) => x.menu === 'Plik' && x.pozycje.some((p) => p.tekst === s.akcje['nowy-projekt'].tekst && p.wl)), JSON.stringify(m));
  await aplikacja.evaluate(({ Menu }, tekst) => Menu.getApplicationMenu().items.find((x) => x.label === 'Plik').submenu.items.find((p) => p.label === tekst).click(), s.akcje['nowy-projekt'].tekst);
  await okno.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].length > 0, null, { timeout: 10000 });
  assert.deepEqual(bledy, []);
});

test('projekty lokalne: praca bez konta, potem „Synchronizuj z kontem” i „Tylko na tym komputerze”', async (t) => {
  const plik = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'makietka-plik-')), 'Lokalny.makietka');
  fs.copyFileSync(path.join(KORZEN, 'ai', 'przyklady', 'minimalny.json'), plik);
  const { okno, baza, bledy } = await uruchom(t, { argumenty: [plik] });
  const naKoncie = () => baza.projekty.some((p) => JSON.stringify(p).includes('Przykład minimalny'));
  const karta = () => okno.locator('#siatka-projektow .karta-projektu', { hasText: 'Przykład minimalny' });
  const opcja = async (op) => {
    await karta().locator('.menu-karty').click();
    await karta().locator(`[data-op="${op}"]`).click();
  };

  // Bez konta: plik z systemu otwiera się od razu i zostaje na tym komputerze.
  await okno.click('#pracuj-bez-konta');
  await okno.waitForFunction(() => document.body.dataset.ekran === 'edytor', null, { timeout: 30000 });
  assert.equal(await okno.evaluate(() => document.body.hasAttribute('data-projekt-lokalny')), true);
  await okno.click('#ekran-edytora [data-akcja="do-projektow"]');
  await karta().waitFor({ timeout: 15000 });
  assert.equal(await karta().locator('.stan-wysylki.komputer').count(), 1, 'ikona „tylko na tym komputerze”');
  assert.equal(naKoncie(), false);

  // Po zalogowaniu projekt lokalny zostaje na liście obok projektów konta i nie idzie na konto sam.
  await okno.evaluate(() => document.querySelector('[data-akcja="wyloguj"]').click());
  await zaloguj(okno, baza);
  await karta().waitFor({ timeout: 15000 });
  assert.equal(await karta().locator('.stan-wysylki.komputer').count(), 1);
  assert.equal(naKoncie(), false);

  await opcja('synchronizuj');
  for (let i = 0; i < 80 && !naKoncie(); i++) await okno.waitForTimeout(250);
  assert.ok(naKoncie(), 'projekt przeniesiony na konto');
  await okno.waitForFunction(() => document.querySelector('#siatka-projektow .stan-wysylki.chmura_ok'), null, { timeout: 15000 });

  await opcja('lokalnie');
  await okno.click('#potwierdz-tak');
  for (let i = 0; i < 80 && naKoncie(); i++) await okno.waitForTimeout(250);
  assert.equal(naKoncie(), false, 'projekt zniknął z konta');
  await okno.waitForFunction(() => document.querySelector('#siatka-projektow .stan-wysylki.komputer'), null, { timeout: 15000 });
  assert.deepEqual(bledy, []);
});
