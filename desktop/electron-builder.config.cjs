// Instalatory Makietki. Kanał z MAKIETKA_KANAL: test (domyślnie) albo stabilny – ten sam, którym
// scripts/przygotuj.cjs przygotował paczkę aplikacji (kanal.json).
// Bez płatnych podpisów systemowych: Windows bez certyfikatu, macOS podpis ad hoc.
const { konfiguracjaKanalu } = require('./src/kanal.cjs');

const k = konfiguracjaKanalu(process.env.MAKIETKA_KANAL || 'test');
const stabilny = k.kanal === 'stabilny';

module.exports = {
  appId: k.appId,
  productName: k.nazwa,
  executableName: k.plikWykonywalny,
  artifactName: `Makietka${stabilny ? '' : '-Test'}-\${version}-\${os}-\${arch}.\${ext}`,
  copyright: 'Makietka',
  directories: { output: 'release', buildResources: 'build' },
  // Aplikacja nie ma zależności uruchomieniowych. Bez wykluczenia npm na Windows zbierał do paczki
  // pakiet z katalogu nadrzędnego razem z desktop/release (instalator 2,4 GB).
  files: ['src/**', 'web/**', 'kanal.json', 'package.json', '!node_modules/**'],
  npmRebuild: false,
  asar: true,
  electronLanguages: ['pl', 'en-US', 'uk'],
  publish: null,
  extraMetadata: { main: 'src/main.cjs', name: k.plikWykonywalny },
  fileAssociations: [{ ext: 'makietka', name: 'Projekt Makietki', description: 'Projekt Makietki', mimeType: 'application/vnd.seriodruk+zip', role: 'Editor' }],
  win: { target: [{ target: 'nsis', arch: ['x64', 'arm64'] }] },
  nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, deleteAppDataOnUninstall: false, shortcutName: k.nazwa },
  mac: { target: [{ target: 'dmg', arch: ['x64', 'arm64'] }, { target: 'zip', arch: ['x64', 'arm64'] }], identity: '-', category: 'public.app-category.graphics-design', hardenedRuntime: false },
  linux: { target: [{ target: 'AppImage', arch: ['x64'] }, { target: 'deb', arch: ['x64'] }], category: 'Graphics', maintainer: 'Makietka <no-reply@makietka.app>', synopsis: 'Edytor publikacji do druku' },
};
