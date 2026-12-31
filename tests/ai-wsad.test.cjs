// Rysowanie w tle (Batch API): treść zlecenia, podział na wsady do 20 MB, odczyt stanu i wyników w obu układach
// odpowiedzi z dokumentacji. Bez sieci.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

test('wsad: zlecenie, podział i stan', async () => {
  const m = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'ai-obrazy.js')).href);
  const z = [{ klucz: '1/1', opis: 'Ala', proporcja: '4:3', rozdzielczosc: '2K', wzorce: [{ typ: 'image/jpeg', dane: 'QUJD' }] }, { klucz: '1/2', opis: 'Olek', proporcja: '1:1', rozdzielczosc: '2K' }];
  const w = m.zapytanieWsadowe(z, 'próba');
  assert.equal(w.batch.display_name, 'próba');
  const r = w.batch.input_config.requests.requests;
  assert.equal(r.length, 2);
  assert.equal(r[0].metadata.key, '1/1');
  assert.equal(r[0].request.generationConfig.imageConfig.aspectRatio, '4:3');
  assert.equal(r[0].request.contents[0].parts[0].inline_data.data, 'QUJD');
  assert.equal(m.podzielNaWsady(z, 10).length, 2, 'każde zadanie osobno przy małym limicie');
  assert.equal(m.podzielNaWsady(z).length, 1);
  const obraz = { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'eA==' } }] } }] };
  const a = m.stanWsadu({ name: 'batches/1', done: true, metadata: { state: 'BATCH_STATE_SUCCEEDED' }, response: { inlinedResponses: { inlinedResponses: [{ metadata: { key: '1/1' }, response: obraz }, { metadata: { key: '1/2' }, error: { message: 'odmowa' } }] } } });
  assert.deepEqual([a.gotowe, a.udane, a.wyniki.length, a.wyniki[0].klucz, a.wyniki[1].blad], [true, true, 2, '1/1', 'odmowa']);
  assert.equal(m.obrazZOdpowiedzi(a.wyniki[0].odp).dane, 'eA==');
  const b = m.stanWsadu({ state: 'JOB_STATE_SUCCEEDED', dest: { inlinedResponses: [{ metadata: { key: 'x' }, response: obraz }] } });
  assert.deepEqual([b.gotowe, b.udane, b.wyniki[0].klucz], [true, true, 'x']);
  const c = m.stanWsadu({ metadata: { state: 'JOB_STATE_RUNNING' } });
  assert.deepEqual([c.gotowe, c.wyniki.length], [false, 0]);
});
