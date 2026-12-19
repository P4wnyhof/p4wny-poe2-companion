// Builds the Windows download, dist/PoE2-Trailguide-win64.zip: Electron with this app in resources/app.
// Run it with `npm run package`. It also writes dist/notes.md, this version's part of the changelog.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { patchName } = require('../updater');

const root = path.join(__dirname, '..');
const { version, productName } = require('../package.json');
const electron = path.join(root, 'node_modules', 'electron', 'dist');
const dist = path.join(root, 'dist');
const out = path.join(dist, productName);
const zip = path.join(dist, 'PoE2-Trailguide-win64.zip'); // the app's update check looks for "win64.zip"
const APP = ['main.js', 'preload.js', 'pricecheck.js', 'ratelimit.js', 'alerts.js', 'iteminfo.js', 'updater.js', 'package.json', 'renderer', 'data'];
const DOCS = ['README.md', 'LICENSE', 'HOW TO INSTALL.txt', 'CHANGELOG.md', 'THIRD_PARTY_NOTICES.txt'];

if (!fs.existsSync(path.join(electron, 'electron.exe'))) throw new Error('Electron for Windows is missing. Run: npm install, then npx install-electron');
const notes = require('./notes'); // fails early if the changelog has nothing for this version

fs.rmSync(out, { recursive: true, force: true });
fs.rmSync(zip, { force: true });
fs.cpSync(electron, out, { recursive: true });
fs.renameSync(path.join(out, 'electron.exe'), path.join(out, productName + '.exe'));
// the exe's own icon and name, which Windows shows in Explorer, shortcuts and the taskbar
execFileSync(path.join(root, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe'), [path.join(out, productName + '.exe'), '--set-icon', path.join(root, 'renderer', 'icon.ico'),
  '--set-version-string', 'ProductName', productName, '--set-version-string', 'FileDescription', productName], { stdio: 'inherit' });
fs.rmSync(path.join(out, 'resources', 'default_app.asar'), { force: true }); // Electron's welcome app
fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt'));
for (const f of [...APP, ...DOCS]) fs.cpSync(path.join(root, f), path.join(out, 'resources', 'app', f), { recursive: true });
for (const f of ['README.md', 'LICENSE', 'HOW TO INSTALL.txt']) fs.copyFileSync(path.join(root, f), path.join(out, f));

// the tar that comes with Windows writes zip files (the one in Git Bash does not)
const makeZip = (file, from, names) => execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', file, '-C', from, ...names], { stdio: 'inherit' });
makeZip(zip, dist, [productName]);
// the small download that an installed copy updates itself with: just resources/app
for (const f of fs.readdirSync(dist)) if (f.startsWith('update-for-electron-')) fs.rmSync(path.join(dist, f));
const patch = path.join(dist, patchName(fs.readFileSync(path.join(electron, 'version'), 'utf8').trim().replace(/^v/, '')));
makeZip(patch, path.join(out, 'resources', 'app'), [...APP, ...DOCS]);
fs.writeFileSync(path.join(dist, 'notes.md'), notes);
for (const f of [zip, patch]) console.log(`Version ${version}: ${f} (${(fs.statSync(f).size / 1e6).toFixed(1)} MB)`);
