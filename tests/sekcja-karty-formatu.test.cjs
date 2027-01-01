// Format sekcji jako karty z kształtem strony + orientacja (Andrzej 1.01.2027: „wybieranie zrób ładne w ustawieniach sekcji”).
const test=require('node:test');const assert=require('node:assert/strict');const {otworz,nowyProjekt}=require('./pomoc.cjs');
for (const tel of [false,true]) test('karty '+tel,async(t)=>{const {strona,bledy}=await otworz(t,{telefon:tel});await nowyProjekt(strona,'A');
await strona.locator('[data-akcja="wydruk"]').first().evaluate(b=>b.click());await strona.waitForSelector('#dlg-sekcja[open]');
await strona.locator('#dlg-sekcja [data-dzial-przycisk="format"], #dlg-sekcja button:has-text("Format")').first().click();await strona.waitForTimeout(400);

await strona.locator('#dlg-sekcja .karta-formatu[data-format="A4"]').click();
await strona.locator('#dlg-sekcja .orientacja-sekcji label').nth(1).click();
const w=await strona.evaluate(()=>{const f=document.querySelector('#dlg-sekcja form');return [f.elements.format.value,f.elements.szerokosc_mm.value,f.elements.wysokosc_mm.value];});
assert.deepEqual(w,['A4','297','210']);

assert.deepEqual(bledy,[]);});
