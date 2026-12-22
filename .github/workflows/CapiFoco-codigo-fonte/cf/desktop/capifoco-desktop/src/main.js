// CapiFoco para Windows
// - janela principal: o próprio site (login, tarefas e atualizações continuam as mesmas)
// - mini timer sempre por cima de outros programas
// - ícone na bandeja com os minutos restantes e play/pausa no clique direito
// - iniciar junto com o Windows
// - atalhos globais: Ctrl+Alt+Espaço (play/pausa) e Ctrl+Alt+M (mini timer), funcionam em qualquer programa
const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, screen, shell, globalShortcut, Notification, net, session, powerMonitor } = require('electron');
const os = require('os');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { trayImage } = require('./trayicon');

const SITE = process.env.CAPI_SITE || 'https://capifoco.pages.dev/';
const ICON = path.join(__dirname, 'icon.png');
const startHidden = process.argv.includes('--hidden');
const HOST = new URL(SITE).host;
const BUNDLED = path.join(__dirname, 'site');                       // cópia do app que vem no instalador
const siteDir = () => path.join(app.getPath('userData'), 'site');  // versão mais nova baixada do Cloudflare
// Windows 11 (build 22000+) tem o vidro Mica do próprio sistema
const WIN11 = process.platform === 'win32' && Number((os.release().split('.')[2]) || 0) >= 22000;

// ---------- desempenho ----------
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

let win = null, mini = null, tray = null, quitting = false;
let state = null;            // último estado do timer vindo do site
let lastIconKey = '';

// ---------- preferências do programa ----------
const cfgFile = () => path.join(app.getPath('userData'), 'desktop.json');
let cfg = { mini: true, miniPos: null, miniDock: null, firstRun: true };
function loadCfg() { try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(cfgFile(), 'utf8')) }; } catch (e) {} }
function saveCfg() { try { fs.writeFileSync(cfgFile(), JSON.stringify(cfg)); } catch (e) {} }

// uma janela só: abrir de novo traz a que já está aberta
if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', (_e, argv) => { const c = cmdFromArgs(argv); if (c) runCmd(c); else showMain(); });
// capifoco://cmd/xxx (botões das notificações) e --cmd=xxx (lista de atalhos da barra de tarefas)
if (process.defaultApp) app.setAsDefaultProtocolClient('capifoco', process.execPath, [path.resolve(process.argv[1] || '.')]);
else app.setAsDefaultProtocolClient('capifoco');
function cmdFromArgs(argv) {
  for (const a of argv || []) {
    let m = /^capifoco:\/\/cmd\/([a-z0-9]+)/i.exec(a); if (m) return m[1];
    m = /^--cmd=([a-z0-9]+)$/i.exec(a); if (m) return m[1];
  }
  return null;
}
function runCmd(c) {
  if (c === 'open') return showMain();
  if (c === 'mini') return showMiniNow();
  if (['flow', 'breath', 'pomodoro'].includes(c)) showMain();
  sendCmd(c);
}
app.setAppUserModelId('app.capifoco.desktop');

// ---------- janela principal ----------
function createMain() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 560,
    title: 'CapiFoco', icon: ICON, backgroundColor: WIN11 ? '#00000000' : '#EBF3F0',
    ...(WIN11 ? { backgroundMaterial: 'mica' } : {}),
    autoHideMenuBar: true, show: false,
    // sem a barra de título azul do Windows: a janela vira um cartão com os botões no tom do app
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: WIN11 ? '#00000000' : '#EBF3F0', symbolColor: '#011D13', height: 34 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: 'persist:capifoco',
      backgroundThrottling: false,  // o timer continua certo com a janela escondida
      spellcheck: false,
      v8CacheOptions: 'bypassHeatCheck'
    }
  });
  win.setMenuBarVisibility(false);
  // abre na hora com a cópia guardada do site (funciona até sem internet);
  // o próprio navegador confere a versão nova por trás e ela vale na próxima abertura ou no Ctrl+R
  win.loadURL(SITE);
  // Ctrl+R ou F5 recarregam o site (sem cache)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F5' || (input.control && !input.alt && (input.key === 'r' || input.key === 'R'))) { e.preventDefault(); reloadSite(); }
  });
  win.once('ready-to-show', () => { if (!startHidden) win.show(); });
  // links de fora abrem no navegador
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(SITE)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  // fechar a janela só esconde: o timer segue na bandeja e no mini timer
  win.on('close', (e) => {
    if (!quitting) { e.preventDefault(); win.hide(); }
  });
  // sem internet: tenta de novo a cada 10 s
  win.webContents.on('did-fail-load', () => setTimeout(() => { if (win && !win.isDestroyed()) win.loadURL(SITE); }, 10000));
}

// ---------- o app abre do disco, na hora, até sem internet ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const NET_ONLY = new Set(['/ping.txt', '/files.json', '/_headers']);
const buildOf = (d) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'files.json'), 'utf8')).b || 0; } catch (e) { return 0; } };
// se o instalador trouxe uma versão mais nova que a baixada, a baixada é apagada (nunca volta para trás)
let freshChecked = false;
function freshCheck() {
  if (freshChecked) return; freshChecked = true;
  try { if (fs.existsSync(siteDir()) && buildOf(BUNDLED) > buildOf(siteDir())) fs.rmSync(siteDir(), { recursive: true, force: true }); } catch (e) {}
}
function localFile(pathname) {
  freshCheck();
  let f = decodeURIComponent(pathname || '/'); if (f.endsWith('/')) f += 'index.html';
  f = path.normalize(f).replace(/^[\\/]+/, '');
  if (!f || f.startsWith('..')) return null;
  for (const base of [siteDir(), BUNDLED]) {
    const full = path.join(base, f);
    try { if (full.startsWith(base) && fs.statSync(full).isFile()) return full; } catch (e) {}
  }
  return null;
}
function setupLocal(ses) {
  ses.protocol.handle('https', async (req) => {
    try {
      const u = new URL(req.url);
      if (u.host === HOST && req.method === 'GET' && !NET_ONLY.has(u.pathname)) {
        const f = localFile(u.pathname);
        if (f) return new Response(fs.readFileSync(f), { headers: { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' } });
      }
    } catch (e) {}
    // sem internet: responde erro de rede normal (o app segue funcionando com o que já tem)
    return net.fetch(req, { bypassCustomProtocolHandlers: true }).catch(() => Response.error());
  });
}
const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
function curManifest() { freshCheck(); return readJSON(path.join(siteDir(), 'files.json')) || readJSON(path.join(BUNDLED, 'files.json')) || { v: '', files: {} }; }
let updating = false;
/** baixa a versão nova publicada no Cloudflare (só os arquivos que mudaram) e troca de uma vez */
async function updateSite() {
  if (updating) return false; updating = true;
  try {
    const r = await net.fetch(SITE + 'files.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return false;
    const man = await r.json(); const cur = curManifest();
    if (!man || !man.files || !((man.b || 0) > (cur.b || 0))) return false;  // só atualiza para uma versão MAIS NOVA
    const tmp = siteDir() + '.new';
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    for (const [p, h] of Object.entries(man.files)) {
      const dst = path.join(tmp, p); fs.mkdirSync(path.dirname(dst), { recursive: true });
      const old = cur.files && cur.files[p] === h ? localFile('/' + p) : null;
      let buf;
      if (old) buf = fs.readFileSync(old);
      else { const fr = await net.fetch(SITE + p + '?v=' + h, { cache: 'no-store' }); if (!fr.ok) throw new Error('falhou ' + p); buf = Buffer.from(await fr.arrayBuffer()); }
      if (crypto.createHash('sha1').update(buf).digest('hex') !== h) throw new Error('arquivo diferente ' + p);
      fs.writeFileSync(dst, buf);
    }
    fs.writeFileSync(path.join(tmp, 'files.json'), JSON.stringify(man));
    fs.rmSync(siteDir(), { recursive: true, force: true }); fs.renameSync(tmp, siteDir());
    return true;
  } catch (e) { return false; } finally { updating = false; }
}

function showMain() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}

let lastLoad = Date.now();
/** tem internet? (pergunta rápida ao site, no máximo 4 s) */
async function online() {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
    const r = await net.fetch(SITE + 'ping.txt?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t); return r.ok;
  } catch (e) { return false; }
}
async function reloadSite() {
  if (!win || win.isDestroyed()) return;
  await updateSite();
  lastLoad = Date.now();
  win.webContents.reloadIgnoringCache();
}
// versão nova publicada no Cloudflare: o programa baixa sozinho (a cada 5 min) e troca quando o timer não está correndo
async function checkSiteUpdate() {
  if (await updateSite()) {
    if (!state || !state.running) { if (win && !win.isDestroyed()) win.webContents.reloadIgnoringCache(); }
    else pendingReload = true;
  }
}
let pendingReload = false;
setTimeout(checkSiteUpdate, 15e3);
setInterval(checkSiteUpdate, 5 * 60e3);
setInterval(() => { if (pendingReload && (!state || !state.running) && win && !win.isDestroyed()) { pendingReload = false; win.webContents.reloadIgnoringCache(); } }, 30e3);

// ---------- mini timer ----------
function createMini() {
  const wa = screen.getPrimaryDisplay().workArea;
  const W = 248, H = 76;
  let pos = cfg.miniPos;
  // posição salva fora das telas atuais (monitor desligado): volta para o canto
  if (pos && !screen.getAllDisplays().some(d => pos.x >= d.workArea.x - 10 && pos.y >= d.workArea.y - 10 &&
      pos.x < d.workArea.x + d.workArea.width - 40 && pos.y < d.workArea.y + d.workArea.height - 30)) pos = null;
  if (!pos) pos = { x: wa.x + wa.width - W - 18, y: wa.y + wa.height - H - 18 };
  mini = new BrowserWindow({
    width: W, height: H, x: pos.x, y: pos.y,
    frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false,
    title: 'CapiFoco mini',
    webPreferences: { preload: path.join(__dirname, 'mini-preload.js') }
  });
  // nível alto: fica por cima até de Photoshop e Illustrator em tela cheia
  mini.setAlwaysOnTop(true, 'screen-saver');
  mini.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mini.loadFile(path.join(__dirname, 'mini.html'));
  mini.once('ready-to-show', () => { if (cfg.mini) mini.showInactive(); pushMini(); });
  mini.on('moved', onMiniMoved);
  // clique direito no mini (área de arrastar): abre o menu do CapiFoco em vez do menu do Windows
  mini.on('system-context-menu', (e) => { e.preventDefault(); ipcMain.emit('mini-menu'); });
  mini.webContents.on('did-finish-load', () => { if (cfg.miniDock) dock(cfg.miniDock, true); });
  mini.on('close', (e) => { if (!quitting) { e.preventDefault(); setMini(false); } });
}

// ---------- mini timer encostado na borda (como o TickTick) ----------
// arraste o mini até a borda esquerda, direita ou de cima: ele se esconde e vira uma linha fina com o avanço do foco.
// passe o mouse na linha: ele aparece; tire o mouse: ele volta a se esconder. arraste para longe da borda: solta.
const MW = 248, MH = 76, LINE = 6, SNAP = 28;
let docked = null, peeking = false, anim = null, moving = false, hideT = null;
function waOf(b) { return screen.getDisplayMatching(b).workArea; }
function tween(to, ms = 170) {
  if (!mini || mini.isDestroyed()) return;
  clearInterval(anim);
  const from = mini.getBounds(), t0 = Date.now();
  moving = true;
  anim = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    const r = (a, b) => Math.round(a + (b - a) * e);
    mini.setBounds({ x: r(from.x, to.x), y: r(from.y, to.y), width: r(from.width, to.width), height: r(from.height, to.height) });
    if (k >= 1) { clearInterval(anim); anim = null; setTimeout(() => { moving = false; }, 80); }
  }, 12);
}
function stripBounds(side, b) {
  const wa = waOf(b);
  if (side === 'left') return { x: wa.x, y: b.y, width: LINE, height: MH };
  if (side === 'right') return { x: wa.x + wa.width - LINE, y: b.y, width: LINE, height: MH };
  return { x: b.x, y: wa.y, width: MW, height: LINE };
}
function fullBounds(side, b) {
  const wa = waOf(b);
  const y = Math.min(Math.max(b.y, wa.y), wa.y + wa.height - MH), x = Math.min(Math.max(b.x, wa.x), wa.x + wa.width - MW);
  if (side === 'left') return { x: wa.x, y, width: MW, height: MH };
  if (side === 'right') return { x: wa.x + wa.width - MW, y, width: MW, height: MH };
  return { x, y: wa.y, width: MW, height: MH };
}
function sendDock() { if (mini && !mini.isDestroyed()) mini.webContents.send('dock', { side: docked, peek: peeking }); }
function dock(side, instant) {
  docked = side; peeking = false; cfg.miniDock = side; saveCfg(); sendDock();
  const to = stripBounds(side, mini.getBounds());
  if (instant) { moving = true; mini.setBounds(to); setTimeout(() => { moving = false; }, 120); } else tween(to);
}
function undock() {
  const side = docked;
  docked = null; peeking = false; cfg.miniDock = null; saveCfg(); sendDock();
  const b = mini.getBounds();
  mini.setBounds(side ? fullBounds(side, b) : { x: b.x, y: b.y, width: MW, height: MH });
}
function peek(on) {
  if (!docked) return;
  if (on) { clearTimeout(hideT); hideT = null; }
  if (on && !peeking) { peeking = true; sendDock(); tween(fullBounds(docked, mini.getBounds()), 150); }
  else if (!on && peeking && !hideT) hideT = setTimeout(() => { peeking = false; sendDock(); tween(stripBounds(docked, mini.getBounds()), 190); hideT = null; }, 650);
}
function onMiniMoved() {
  if (moving || !mini) return;
  const b = mini.getBounds(), wa = waOf(b);
  cfg.miniPos = { x: b.x, y: b.y }; saveCfg();
  const nearL = b.x <= wa.x + SNAP, nearR = b.x + b.width >= wa.x + wa.width - SNAP, nearT = b.y <= wa.y + SNAP;
  const side = nearL ? 'left' : nearR ? 'right' : nearT ? 'top' : null;
  if (side) { docked = side; peeking = true; peek(false); cfg.miniDock = side; saveCfg(); sendDock(); }
  else if (docked) undock();
}
// o Windows não entrega o mouse para a área de arrastar do mini, então quem confere é o programa:
// a cada 90 ms vê se o cursor está em cima do mini (com uma folga) e mostra/esconde
setInterval(() => {
  if (!docked || !mini || mini.isDestroyed() || !mini.isVisible() || moving) return;
  const p = screen.getCursorScreenPoint(), b = mini.getBounds(), pad = peeking ? 14 : 2;
  const over = p.x >= b.x - pad && p.x <= b.x + b.width + pad && p.y >= b.y - pad && p.y <= b.y + b.height + pad;
  peek(over);
}, 90);
ipcMain.on('titlebar', (_e, c, sym) => {
  const ok = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  if (!win || win.isDestroyed() || !ok(c) || !ok(sym)) return;
  try { win.setTitleBarOverlay({ color: c, symbolColor: sym, height: 34 }); win.setBackgroundColor(c); } catch (e) {}
});
/**
 * mostra o mini de verdade quando você pede (botão no site, bandeja ou Ctrl+Alt+M):
 * solta da borda se estiver escondido lá, traz de volta se ficou fora da tela
 * (monitor desligado ou girado na vertical) e dá um pulso para você achar.
 */
function showMiniNow() {
  if (!mini || mini.isDestroyed()) createMini();
  clearTimeout(hideT); hideT = null;
  let b = mini.getBounds();
  if (docked) {
    b = fullBounds(docked, b);
    docked = null; peeking = false; cfg.miniDock = null; sendDock();
  }
  b = { x: b.x, y: b.y, width: MW, height: MH };
  const visible = screen.getAllDisplays().some((d) => {
    const w = d.workArea;
    return b.x >= w.x - 4 && b.y >= w.y - 4 && b.x + b.width <= w.x + w.width + 4 && b.y + b.height <= w.y + w.height + 4;
  });
  if (!visible) {
    const wa = screen.getDisplayMatching(win && !win.isDestroyed() ? win.getBounds() : b).workArea;
    b = { x: wa.x + wa.width - MW - 18, y: wa.y + wa.height - MH - 18, width: MW, height: MH };
  }
  moving = true; mini.setBounds(b); setTimeout(() => { moving = false; }, 150);
  cfg.miniPos = { x: b.x, y: b.y };
  setMini(true);
  if (!mini.isDestroyed()) mini.webContents.send('flash');
}
ipcMain.on('show-mini', () => showMiniNow());
ipcMain.on('show-main', () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); } });
ipcMain.on('mini-menu', () => {
  if (!mini || mini.isDestroyed()) return;
  const t = [];
  if (state) {
    t.push({ label: state.running ? 'Pausar' : 'Iniciar', click: () => sendCmd('toggle') });
    if (state.mode !== 'focus') t.push({ label: 'Pular pausa', click: () => sendCmd('skip') });
    if (state.mode === 'focus' && state.task) t.push({ label: 'Concluir tarefa', click: () => sendCmd('done') });
    t.push({ type: 'separator' });
  }
  if (docked) t.push({ label: 'Soltar da borda', click: () => { undock(); const wa = waOf(mini.getBounds()); mini.setPosition(wa.x + wa.width - MW - 18, wa.y + wa.height - MH - 18); } });
  t.push({ label: 'Abrir CapiFoco', click: showMain });
  t.push({ label: 'Esconder mini timer', click: () => setMini(false) });
  Menu.buildFromTemplate(t).popup({ window: mini });
});

function setMini(on) {
  cfg.mini = on; saveCfg();
  if (!mini) return;
  if (on) { mini.showInactive(); mini.setAlwaysOnTop(true, 'screen-saver'); mini.moveTop(); pushMini(); } else mini.hide();
  buildMenu();
}

function pushMini() { if (mini && !mini.isDestroyed()) mini.webContents.send('state', state); }

// ---------- bandeja ----------
function leftNow() {
  if (!state) return 0;
  if (state.up) return state.left + (state.running ? Date.now() - state.at : 0);   // Flow: tempo corrido
  return Math.max(0, state.running ? state.left - (Date.now() - state.at) : state.left);
}
function fmt(ms) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(ss)}` : `${p(m)}:${p(ss)}`;
}
function updateTray(force) {
  if (!tray) return;
  const ms = leftNow();
  const mins = Math.ceil(ms / 60000);
  const key = state ? [state.mode, state.running, mins].join('|') : 'none';
  if (key !== lastIconKey || force) {
    lastIconKey = key;
    tray.setImage(state ? trayImage(mins, state.color, state.running) : nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    buildMenu();
  }
  tray.setToolTip(state ? `CapiFoco · ${state.label} ${fmt(ms)}${state.running ? '' : ' (pausado)'}${state.task ? '\n' + state.task : ''}` : 'CapiFoco');
}

function sendCmd(c) { if (win && !win.isDestroyed()) win.webContents.send('cmd', c); }

function autoStart() { return app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin; }
function setAutoStart(on) { app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] }); buildMenu(); }

function buildMenu() {
  if (!tray) return;
  const t = [];
  if (state) {
    t.push({ label: `${state.label} · ${fmt(leftNow())}${state.task ? ' · ' + state.task.slice(0, 40) : ''}`, enabled: false });
    t.push({ label: state.running ? 'Pausar' : 'Iniciar', click: () => sendCmd('toggle') });
    if (state.mode !== 'focus') t.push({ label: 'Pular pausa', click: () => sendCmd('skip') });
    if (state.mode === 'focus' && state.task) t.push({ label: 'Concluir tarefa', click: () => sendCmd('done') });
    t.push({ type: 'separator' });
  }
  t.push({ label: state && state.up ? 'Voltar ao Pomodoro' : 'Entrar no Flow', click: () => runCmd(state && state.up ? 'pomodoro' : 'flow') });
  t.push({ label: 'Respirar', click: () => runCmd('breath') });
  t.push({ type: 'separator' });
  t.push({ label: 'Mini timer por cima', type: 'checkbox', checked: !!cfg.mini, click: (i) => (i.checked ? showMiniNow() : setMini(false)) });
  t.push({ label: 'Iniciar com o Windows', type: 'checkbox', checked: autoStart(), click: (i) => setAutoStart(i.checked) });
  t.push({ type: 'separator' });
  t.push({ label: 'Abrir CapiFoco', click: showMain });
  t.push({ label: 'Atualizar CapiFoco', click: () => { reloadSite(); showMain(); } });
  t.push({ label: 'Abrir pasta de backups', click: () => { fs.mkdirSync(backupDir(), { recursive: true }); shell.openPath(backupDir()); } });
  t.push({ type: 'separator' });
  t.push({ label: 'Atalhos: Ctrl+Alt+Espaço play/pausa · Ctrl+Alt+D concluir · Ctrl+Alt+M mini', enabled: false });
  t.push({ label: 'Sair', click: () => { quitting = true; app.quit(); } });
  tray.setContextMenu(Menu.buildFromTemplate(t));
}

// ---------- avisos do Windows (fim de etapa e falta 1 minuto de pausa) ----------
const hm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function toastWin(title, body, silent) {
  try {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title, body, icon: ICON, silent: !!silent });
    n.on('click', showMain);
    n.show();
  } catch (e) {}
}
const esc = (t) => String(t || '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
/** aviso do Windows com botões: cada botão manda um comando para o CapiFoco, mesmo com ele escondido na bandeja */
function toastAct(title, body, actions) {
  try {
    if (!Notification.isSupported()) return;
    if (process.platform !== 'win32' || !actions || !actions.length) return toastWin(title, body);
    const xml = `<toast activationType="protocol" launch="capifoco://cmd/open"><visual><binding template="ToastGeneric"><text>${esc(title)}</text><text>${esc(body)}</text></binding></visual>` +
      `<actions>${actions.map((a) => `<action content="${esc(a[0])}" activationType="protocol" arguments="capifoco://cmd/${a[1]}"/>`).join('')}</actions></toast>`;
    const n = new Notification({ toastXml: xml }); n.on('click', showMain); n.show();
  } catch (e) { toastWin(title, body); }
}
let warned = '';   // etapa que já recebeu o aviso de 1 minuto
function checkWarn() {
  if (!state || state.up || !state.running || state.mode === 'focus' || state.duration <= 120000) return;
  const left = leftNow(), key = state.mode + '|' + state.duration + '|' + Math.round((state.at + state.left) / 10000);
  if (left > 60000 || left < 1500 || warned === key) return;
  warned = key;
  toastWin('Falta 1 minuto de pausa', state.task ? 'Próximo foco: ' + state.task : 'Prepare o próximo foco.', true);
}

// ---------- barra de tarefas do Windows ----------
const TB = (n) => nativeImage.createFromPath(path.join(__dirname, 'icons', n + '.png'));
let tbKey = '';
function updateTaskbar() {
  if (!win || win.isDestroyed()) return;
  if (!state) { win.setProgressBar(-1); return; }
  let frac;
  if (state.up) frac = (leftNow() % 3000000) / 3000000;                 // Flow: enche a cada 50 min
  else frac = Math.min(1, Math.max(0, 1 - leftNow() / (state.duration || 1)));
  win.setProgressBar(state.running || frac > 0.001 ? Math.max(0.01, frac) : -1, { mode: state.running ? 'normal' : 'paused' });
  const key = [state.running, state.up, state.mode, !!state.task].join('|');
  if (key === tbKey) return; tbKey = key;
  const b = [{ tooltip: state.running ? 'Pausar' : 'Iniciar', icon: TB(state.running ? 'pause' : 'play'), click: () => sendCmd('toggle') }];
  if (state.up) b.push({ tooltip: 'Próxima tarefa (o relógio continua)', icon: TB('next'), click: () => sendCmd('skip') }, { tooltip: 'Encerrar e salvar o Flow', icon: TB('stop'), click: () => sendCmd('stop') });
  else if (state.mode !== 'focus') b.push({ tooltip: 'Pular pausa', icon: TB('next'), click: () => sendCmd('skip') });
  else b.push({ tooltip: 'Próxima tarefa', icon: TB('next'), click: () => sendCmd('skip') });
  if (state.task && !(state.mode !== 'focus' && !state.up)) b.push({ tooltip: 'Concluir tarefa', icon: TB('check'), click: () => sendCmd('done') });
  try { win.setThumbarButtons(b); } catch (e) {}
}
function jumpList() {
  if (process.platform !== 'win32') return;
  const t = (title, cmd, description) => ({ program: process.execPath, arguments: (process.defaultApp ? '"' + path.resolve(process.argv[1] || '.') + '" ' : '') + '--cmd=' + cmd, title, description, iconPath: process.execPath, iconIndex: 0 });
  try { app.setUserTasks([t('Iniciar ou pausar', 'toggle', 'Play/pausa do timer'), t('Entrar no Flow', 'flow', 'Cronômetro contínuo'), t('Respirar', 'breath', 'Wim Hof e ritmos'), t('Mini timer', 'mini', 'Timer por cima das janelas')]); } catch (e) {}
}

// ---------- longe do computador durante o Flow: pausa sozinho e não conta esse tempo ----------
let idleSent = false;
function checkIdle() {
  if (!state || !state.up || !state.running) { idleSent = false; return; }
  const idle = powerMonitor.getSystemIdleTime();
  if (idle >= 300 && !idleSent) { idleSent = true; sendCmd('idle' + idle); }
  if (idle < 5) idleSent = false;
}

// ---------- comunicação ----------
ipcMain.on('state', (_e, s) => {
  if (!s || typeof s !== 'object') return;
  const prev = state;
  state = {
    mode: String(s.mode || 'focus'), label: String(s.label || 'Foco'), running: !!s.running,
    left: Number(s.left) || 0, at: Date.now(), duration: Number(s.duration) || 1,
    task: String(s.task || ''), color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : '#007D5A',
    up: !!s.up
  };
  // fim de etapa (foco → pausa ou pausa → foco): pisca o ícone na barra e mostra o mini por 4 s
  if (prev && prev.mode !== state.mode) {
    if (win && !win.isDestroyed() && !win.isFocused()) win.flashFrame(true);
    if (docked) { peek(true); setTimeout(() => peek(false), 4000); }
    if (mini && !mini.isDestroyed()) mini.webContents.send('flash');
    // aviso do Windows: aparece mesmo com o CapiFoco escondido na bandeja
    if (state.up || prev.up) { /* trocou entre Flow e Pomodoro: sem aviso */ }
    else if (state.mode === 'focus') toastAct('Pausa encerrada', state.task ? 'Agora: ' + state.task : 'Hora de voltar ao foco.', [['Começar foco', 'start'], ['+5 min de pausa', 'plus5']]);
    else toastAct('Pomodoro concluído', (state.mode === 'long' ? 'Pausa longa' : 'Pausa') + (state.running ? ', volta às ' + hm(Date.now() + state.left) + '.' : '.'), [['Pular pausa', 'skip'], ['Abrir', 'open']]);
  }
  updateTray(true); pushMini();
});
// ---------- cópia de segurança (o site manda o arquivo pronto; ficam as últimas 26 semanas) ----------
const backupDir = () => path.join(app.getPath('documents'), 'CapiFoco', 'Backups');
ipcMain.handle('save-backup', (_e, name, text) => {
  try {
    if (!/^capifoco-backup-[\d-]+\.json$/.test(name) || text.length > 200e6) return '';
    const d = backupDir(); fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, name), text);
    const all = fs.readdirSync(d).filter((f) => /^capifoco-backup-.*\.json$/.test(f)).sort();
    all.slice(0, Math.max(0, all.length - 26)).forEach((f) => { try { fs.unlinkSync(path.join(d, f)); } catch (e) {} });
    return d;
  } catch (e) { return ''; }
});
ipcMain.on('mini-cmd', (_e, c) => {
  if (c === 'open') showMain();
  else if (c === 'hide') setMini(false);
  else if (['toggle', 'skip', 'done'].includes(c)) sendCmd(c);
});

// ---------- início ----------
app.whenReady().then(() => {
  loadCfg();
  if (cfg.firstRun) { cfg.firstRun = false; saveCfg(); setAutoStart(true); }   // já começa ligado; dá para desligar na bandeja
  const ses = session.fromPartition('persist:capifoco');
  setupLocal(ses);
  // o service worker do site não é necessário no programa (os arquivos já estão no disco)
  ses.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] }).catch(() => {});
  createMain();
  createMini();
  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
  tray.on('click', () => { if (win.isVisible() && win.isFocused()) win.hide(); else showMain(); });
  updateTray(true);
  setInterval(() => { updateTray(false); checkWarn(); updateTaskbar(); }, 1000);
  setInterval(checkIdle, 15000);
  powerMonitor.on('lock-screen', () => { if (state && state.up && state.running) sendCmd('idle0'); });
  jumpList();
  const c0 = cmdFromArgs(process.argv); if (c0) setTimeout(() => runCmd(c0), 3500);
  // atalhos globais (se outro programa já usar a combinação, o Windows simplesmente não registra)
  try { globalShortcut.register('Control+Alt+Space', () => sendCmd('toggle')); } catch (e) {}
  try { globalShortcut.register('Control+Alt+D', () => sendCmd('done')); } catch (e) {}   // concluir a tarefa atual
  try { globalShortcut.register('Control+Alt+M', () => (cfg.mini && mini && mini.isVisible() && !docked ? setMini(false) : showMiniNow())); } catch (e) {}
  win.on('focus', () => win.flashFrame(false));
});
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) {} });

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {});   // continua na bandeja
