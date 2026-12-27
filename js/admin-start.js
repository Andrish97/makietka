// Panel administratora jako osobna strona (admin.html, admin.makietka.app): bez ekranów aplikacji i bez logowania
// kontem Makietki. Wejście chroni Cloudflare Access (GitHub), a serwer dokłada do zapytań /api klucz serwisowy.
import { wstawIkony } from './ikony.js';
import { ustawJezyk, wybranyJezyk } from './jezyk.js';
import * as admin from './app/admin.js';

const zakladkaZAdresu = () => (location.hash.match(/^#\/(?:admin\/)?([a-z]+)/) || [])[1];

wstawIkony();
await ustawJezyk(wybranyJezyk(), { zapamietaj: false }).catch(() => {});
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-akcja="admin-odswiez"]')) admin.odswiez();
});
window.addEventListener('hashchange', () => admin.pokazPanel(zakladkaZAdresu()));
admin.trybSamodzielny();
await admin.pokazPanel(zakladkaZAdresu());
