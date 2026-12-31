// Builds the downloads into desktop/dist:
//   Grandmas-Antique-Windows.zip  a folder with Grandma's Antique.exe
//   Grandmas-Antique.html         the whole game in one file, for any computer with a browser
// Usage: npm install && node build.mjs <path to electron-vX-win32-x64.zip from github.com/electron/electron/releases>
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
import { createPackage } from '@electron/asar'; import * as ResEdit from 'resedit';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), dist = path.join(here, 'dist'), zip = process.argv[2];
const { version } = JSON.parse(fs.readFileSync(path.join(here, 'package.json'))), NAME = 'Grandma\'s Antique';
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist);
/* page with the fonts inside instead of on Google's servers */
const font = (pkg, f, fam, w) => `@font-face{font-family:"${fam}";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(here, 'node_modules/@fontsource', pkg, 'files', f)).toString('base64')})}`;
const fonts = [400, 600, 700].map(w => font('barlow-condensed', `barlow-condensed-latin-${w}-normal.woff2`, 'Barlow Condensed', w)).join('') + font('reenie-beanie', 'reenie-beanie-latin-400-normal.woff2', 'Reenie Beanie', 400);
const swap = (s, re, f) => { if (!re.test(s)) throw new Error('not found: ' + re); re.lastIndex = 0; return s.replace(re, f); };
let page = fs.readFileSync(path.join(root, 'index.html'), 'utf8'); const gf = /<link rel="stylesheet" href="https:\/\/fonts[^>]*>/;
const app = path.join(dist, 'app'); fs.mkdirSync(app);
fs.writeFileSync(path.join(app, 'index.html'), swap(page, gf, () => `<style>${fonts}</style>`));
for (const d of ['css', 'js', 'lib', 'assets']) fs.cpSync(path.join(root, d), path.join(app, d), { recursive: true });
for (const f of ['main.js', 'icon.ico']) fs.copyFileSync(path.join(here, f), path.join(app, f));
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'grandmas-antique', productName: NAME, version, main: 'main.js' }));
/* one-file version */
page = swap(page, gf, () => `<style>${fonts}</style>`); page = swap(page, /<link rel="stylesheet" href="css\/style.css">/, () => `<style>${fs.readFileSync(path.join(root, 'css/style.css'), 'utf8')}</style>`);
page = swap(page, /<script src="([^"]+)"><\/script>/g, (m, f) => `<script>${fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script/gi, '<\\/script')}</script>`);
fs.writeFileSync(path.join(dist, 'Grandmas-Antique.html'), page);
/* Windows folder */
if (zip) {
  const out = path.join(dist, NAME), res = path.join(out, 'resources'); fs.mkdirSync(out); execFileSync('unzip', ['-q', path.resolve(zip), '-d', out]);
  fs.rmSync(path.join(res, 'default_app.asar'), { force: true }); await createPackage(app, path.join(res, 'app.asar'));
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(path.join(out, 'electron.exe'))), r = ResEdit.NtExecutableResource.from(exe), ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(here, 'icon.ico')));
  for (const g of ResEdit.Resource.IconGroupEntry.fromEntries(r.entries)) ResEdit.Resource.IconGroupEntry.replaceIconsForResource(r.entries, g.id, g.lang, ico.icons.map(i => i.data));
  const v = ResEdit.Resource.VersionInfo.fromEntries(r.entries)[0]; v.setFileVersion(version + '.0'); v.setProductVersion(version + '.0');
  for (const l of v.getAllLanguagesForStringValues()) v.setStringValues(l, { ProductName: NAME, FileDescription: NAME, CompanyName: '', InternalName: NAME, OriginalFilename: NAME + '.exe' });
  v.outputToResourceEntries(r.entries); r.outputResource(exe); fs.writeFileSync(path.join(out, NAME + '.exe'), Buffer.from(exe.generate())); fs.rmSync(path.join(out, 'electron.exe'));
  fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt'));
  fs.copyFileSync(path.join(root, 'CREDITS.md'), path.join(out, 'CREDITS.txt'));
  for (const p of ['barlow-condensed', 'reenie-beanie']) fs.copyFileSync(path.join(here, 'node_modules/@fontsource', p, 'LICENSE'), path.join(out, `LICENSE.${p}.txt`));
  fs.writeFileSync(path.join(out, 'READ ME.txt'), ['GRANDMA\'S ANTIQUE', '', 'Extract the whole zip first, then double-click "Grandma\'s Antique.exe".', '', 'If Windows shows "Windows protected your PC", that is because the game', 'is not signed by a paid publisher account. Click "More info", then "Run anyway".', '', 'F11 switches between full screen and a window. Esc pauses.', 'Best with headphones. Contains loud noises and flashing lights.', ''].join('\r\n'));
  execFileSync('zip', ['-q', '-r', '-9', path.join(dist, 'Grandmas-Antique-Windows.zip'), NAME], { cwd: dist });
}
for (const f of fs.readdirSync(dist)) if (/\.(zip|html)$/.test(f)) console.log(f, (fs.statSync(path.join(dist, f)).size / 1e6).toFixed(1) + ' MB');
