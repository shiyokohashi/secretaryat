const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("stable", {
  minimize: () => ipcRenderer.send("stable-window-minimize"),
  close: () => ipcRenderer.send("stable-window-close"),
  loadStable: () => ipcRenderer.invoke("stable-load"),
  saveStable: (horses) => ipcRenderer.invoke("stable-save", horses),
  onStableChanged: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("stable-changed", listener);
    return () => ipcRenderer.removeListener("stable-changed", listener);
  },
});
