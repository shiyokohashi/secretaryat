const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("escapeBridge", {
  ready: () => ipcRenderer.send("escape-ready"),
  done: () => ipcRenderer.send("escape-done"),
  onRun: (handler) => ipcRenderer.on("escape-run", (_event, payload) => handler(payload)),
});
