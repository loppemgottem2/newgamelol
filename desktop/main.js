// Desktop window for Grandma's Antique. The game itself is the same page the browser version uses.
const { app, BrowserWindow, Menu, session } = require('electron'), path = require('path');
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops: use the fast graphics chip
app.commandLine.appendSwitch('enable-unsafe-swiftshader'); // only used when there is no working graphics driver
app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    session.defaultSession.setSpellCheckerEnabled(false); // it would download a dictionary
    // the game is fully offline: refuse every network request and every permission it does not need
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => cb({ cancel: true }));
    session.defaultSession.setPermissionRequestHandler((w, p, cb) => cb(p === 'pointerLock' || p === 'fullscreen'));
    win = new BrowserWindow({ width: 1280, height: 720, minWidth: 640, minHeight: 360, fullscreen: true, backgroundColor: '#050505', title: 'Grandma\'s Antique', icon: path.join(__dirname, 'icon.ico'), webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false, spellcheck: false } });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
    win.loadFile('index.html');
  });
  app.on('window-all-closed', () => app.quit());
}
