const { app, BrowserWindow, ipcMain, screen, nativeImage } = require("electron");
const fs = require("fs");
const path = require("path");

const tasksPath = () => path.join(app.getPath("userData"), "tasks.json");
const stablePath = () => path.join(app.getPath("userData"), "stable.json");
const windowStatePath = () => path.join(app.getPath("userData"), "window.json");
const stableWindowStatePath = () =>
  path.join(app.getPath("userData"), "stable-window.json");

function getIconPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "icon.png");
  }
  return path.join(__dirname, "build", "icon.png");
}

function setDockIcon() {
  if (process.platform !== "darwin" || !app.dock) return;
  const icon = nativeImage.createFromPath(getIconPath());
  if (!icon.isEmpty()) {
    app.dock.setIcon(icon);
  }
}

let mainWindow = null;
let stableWindow = null;
let escapeWindow = null;
let quitting = false;

function broadcastStableChanged() {
  mainWindow?.webContents.send("stable-changed");
  stableWindow?.webContents.send("stable-changed");
}

function restoreMainWindow({ pin = false } = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.show();
  mainWindow.focus();
  if (process.platform === "darwin") {
    app.focus({ steal: true });
    // Transparent windows fall behind the desktop when overlays close; pin briefly.
    mainWindow.setAlwaysOnTop(true, "floating");
    mainWindow.moveTop();
    if (!pin) {
      // Drop always-on-top after a beat so the window stays in front first.
      setTimeout(() => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        mainWindow.setAlwaysOnTop(false);
      }, 400);
    }
  }
}

function loadWindowBounds() {
  try {
    return JSON.parse(fs.readFileSync(windowStatePath(), "utf8"));
  } catch {
    return null;
  }
}

function saveWindowBounds() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  fs.writeFileSync(windowStatePath(), JSON.stringify(mainWindow.getBounds()));
}

function createWindow() {
  const icon = nativeImage.createFromPath(getIconPath());
  mainWindow = new BrowserWindow({
    width: 980,
    height: 720,
    minWidth: 720,
    minHeight: 520,
    icon: icon.isEmpty() ? undefined : icon,
    transparent: true,
    frame: false,
    resizable: true,
    hasShadow: true,
    show: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const savedBounds = loadWindowBounds();
  if (savedBounds) {
    mainWindow.setBounds(savedBounds);
  }

  let boundsTimer = null;
  const scheduleBoundsSave = () => {
    if (boundsTimer) clearTimeout(boundsTimer);
    boundsTimer = setTimeout(saveWindowBounds, 250);
  };
  mainWindow.on("moved", scheduleBoundsSave);
  mainWindow.on("resized", scheduleBoundsSave);

  mainWindow.once("ready-to-show", () => {
    if (!savedBounds) mainWindow.center();
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on("close", (event) => {
    saveWindowBounds();
    if (!quitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.loadFile("index.html");
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
}

function loadStableWindowBounds() {
  try {
    return JSON.parse(fs.readFileSync(stableWindowStatePath(), "utf8"));
  } catch {
    return null;
  }
}

function saveStableWindowBounds() {
  if (!stableWindow || stableWindow.isDestroyed()) return;
  fs.writeFileSync(
    stableWindowStatePath(),
    JSON.stringify(stableWindow.getBounds())
  );
}

function showStableWindow() {
  if (stableWindow && !stableWindow.isDestroyed()) {
    if (stableWindow.isMinimized()) stableWindow.restore();
    stableWindow.show();
    stableWindow.focus();
    stableWindow.webContents.send("stable-changed");
    return;
  }

  const icon = nativeImage.createFromPath(getIconPath());
  stableWindow = new BrowserWindow({
    width: 320,
    height: 480,
    minWidth: 260,
    minHeight: 320,
    icon: icon.isEmpty() ? undefined : icon,
    transparent: true,
    frame: false,
    resizable: true,
    hasShadow: true,
    show: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "stable-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const savedBounds = loadStableWindowBounds();
  if (savedBounds) {
    stableWindow.setBounds(savedBounds);
  } else if (mainWindow && !mainWindow.isDestroyed()) {
    const mainBounds = mainWindow.getBounds();
    stableWindow.setBounds({
      x: mainBounds.x + mainBounds.width + 12,
      y: mainBounds.y + 56,
      width: 320,
      height: 480,
    });
  }

  let boundsTimer = null;
  const scheduleBoundsSave = () => {
    if (boundsTimer) clearTimeout(boundsTimer);
    boundsTimer = setTimeout(saveStableWindowBounds, 250);
  };
  stableWindow.on("moved", scheduleBoundsSave);
  stableWindow.on("resized", scheduleBoundsSave);

  stableWindow.once("ready-to-show", () => {
    if (!savedBounds && (!mainWindow || mainWindow.isDestroyed())) {
      stableWindow.center();
    }
    stableWindow.show();
    stableWindow.focus();
  });

  stableWindow.on("close", (event) => {
    saveStableWindowBounds();
    if (!quitting) {
      event.preventDefault();
      stableWindow.hide();
    }
  });

  stableWindow.loadFile("stable.html");
}

app.whenReady().then(() => {
  setDockIcon();
  createWindow();

  // Dock click / Cmd+Tab: bring pasture back if it was closed or buried
  app.on("activate", () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
    } else {
      restoreMainWindow();
    }
  });
});

app.on("before-quit", () => {
  quitting = true;
  saveWindowBounds();
  saveStableWindowBounds();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.on("window-minimize", () => {
  mainWindow?.minimize();
});

ipcMain.on("window-close", () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  saveWindowBounds();
  mainWindow.hide();
});

ipcMain.handle("tasks-load", () => {
  try {
    return JSON.parse(fs.readFileSync(tasksPath(), "utf8"));
  } catch {
    return [];
  }
});

ipcMain.handle("tasks-save", (_event, tasks) => {
  fs.writeFileSync(tasksPath(), JSON.stringify(tasks, null, 2));
});

ipcMain.handle("stable-load", () => {
  try {
    return JSON.parse(fs.readFileSync(stablePath(), "utf8"));
  } catch {
    return [];
  }
});

ipcMain.handle("stable-save", (_event, horses) => {
  fs.writeFileSync(stablePath(), JSON.stringify(horses, null, 2));
  broadcastStableChanged();
});

ipcMain.handle("stable-open", () => {
  showStableWindow();
});

ipcMain.on("stable-window-minimize", () => {
  stableWindow?.minimize();
});

ipcMain.on("stable-window-close", () => {
  if (!stableWindow || stableWindow.isDestroyed()) return;
  saveStableWindowBounds();
  stableWindow.hide();
});

ipcMain.handle("escape-horse", async (_event, payload) => {
  if (escapeWindow && !escapeWindow.isDestroyed()) {
    escapeWindow.close();
    escapeWindow = null;
  }

  // Pin the pasture above the desktop for the whole escape so macOS
  // transparent-window stacking doesn't bury or hide it.
  restoreMainWindow({ pin: true });

  const keepMainVisible = () => {
    restoreMainWindow({ pin: true });
  };

  mainWindow?.on("hide", keepMainVisible);
  mainWindow?.on("minimize", keepMainVisible);
  mainWindow?.on("blur", keepMainVisible);

  const point = {
    x: Math.round(payload.screenX),
    y: Math.round(payload.screenY),
  };
  const display = screen.getDisplayNearestPoint(point);
  const { x, y, width, height } = display.bounds;

  try {
    escapeWindow = new BrowserWindow({
      x,
      y,
      width,
      height,
      transparent: true,
      frame: false,
      hasShadow: false,
      resizable: false,
      movable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      fullscreenable: false,
      show: false,
      backgroundColor: "#00000000",
      // Avoid macOS "panel" type — it can hide sibling app windows.
      webPreferences: {
        preload: path.join(__dirname, "escape-preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    // Pin exactly to the display bounds (full desktop edge-to-edge)
    escapeWindow.setBounds({ x, y, width, height });
    escapeWindow.setAlwaysOnTop(true, "screen-saver");
    escapeWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    escapeWindow.setIgnoreMouseEvents(true, { forward: true });
    escapeWindow.showInactive();

    // Overlay is up — keep pasture pinned underneath it.
    restoreMainWindow({ pin: true });

    const ready = new Promise((resolve) => {
      ipcMain.once("escape-ready", resolve);
    });

    await escapeWindow.loadFile("escape.html");
    await Promise.race([ready, new Promise((r) => setTimeout(r, 800))]);

    if (!mainWindow?.isDestroyed()) {
      restoreMainWindow({ pin: true });
    }

    escapeWindow.webContents.send("escape-run", {
      ...payload,
      localX: payload.screenX - x,
      localY: payload.screenY - y,
      width,
      height,
    });

    await new Promise((resolve) => {
      const finish = () => {
        ipcMain.removeListener("escape-done", finish);
        if (escapeWindow && !escapeWindow.isDestroyed()) {
          escapeWindow.close();
        }
        escapeWindow = null;
        resolve();
      };
      ipcMain.once("escape-done", finish);
      setTimeout(finish, 12000);
    });
  } finally {
    mainWindow?.removeListener("hide", keepMainVisible);
    mainWindow?.removeListener("minimize", keepMainVisible);
    mainWindow?.removeListener("blur", keepMainVisible);
    restoreMainWindow();
    setTimeout(() => restoreMainWindow(), 80);
    setTimeout(() => restoreMainWindow(), 250);
    setTimeout(() => restoreMainWindow(), 600);
  }
});
