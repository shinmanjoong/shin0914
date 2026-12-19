// Desktop shell (Windows, macOS, Linux) for the shared web app in ../app/src/main/assets/www.
const { app, BrowserWindow, protocol, shell, Menu } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const SCHEME = "app";
const START_URL = `${SCHEME}://localhost/index.html`;
// In development the web app is read straight from the Android assets; packaged builds copy it to resources/www.
const WWW = app.isPackaged ? path.join(process.resourcesPath, "www") : path.resolve(__dirname, "../app/src/main/assets/www");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png",
};

// app://localhost behaves like an https origin: localStorage, fetch and the page's CSP work as on the web.
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

if (!app.requestSingleInstanceLock()) app.quit();

function serveFile(request) {
  try {
    const url = new URL(request.url);
    if (url.host !== "localhost") return new Response("Not found", { status: 404 });
    let rel = decodeURIComponent(url.pathname); // throws on malformed %-escapes: answered with 404 below
    if (rel === "/" || rel === "") rel = "/index.html";
    const file = path.normalize(path.join(WWW, rel));
    if (!file.startsWith(WWW + path.sep)) return new Response("Not found", { status: 404 });
    const body = fs.readFileSync(file);
    return new Response(body, { headers: { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

let mainWindow = null;
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 480,
    height: 860,
    minWidth: 360,
    minHeight: 560,
    backgroundColor: "#120D2E",
    autoHideMenuBar: true,
    title: "Fortune Tarot Lotto",
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  mainWindow.loadURL(START_URL);

  // Links that leave the app (https:, tel:, mailto:) open in the default browser or app.
  const openOutside = (url) => {
    if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url);
  };
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(`${SCHEME}://localhost/`)) {
      event.preventDefault();
      openOutside(url);
    }
  });
  // The web app needs no camera, microphone, location or notifications.
  mainWindow.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  mainWindow.on("closed", () => (mainWindow = null));
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  protocol.handle(SCHEME, serveFile);
  if (process.platform !== "darwin") Menu.setApplicationMenu(null);
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
