const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pasture", {
  minimize: () => ipcRenderer.send("window-minimize"),
  close: () => ipcRenderer.send("window-close"),
  escapeHorse: (payload) => ipcRenderer.invoke("escape-horse", payload),
  loadTasks: () => ipcRenderer.invoke("tasks-load"),
  saveTasks: (tasks) => ipcRenderer.invoke("tasks-save", tasks),
  loadStable: () => ipcRenderer.invoke("stable-load"),
  saveStable: (horses) => ipcRenderer.invoke("stable-save", horses),
  openStable: () => ipcRenderer.invoke("stable-open"),
  onStableChanged: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("stable-changed", listener);
    return () => ipcRenderer.removeListener("stable-changed", listener);
  },
});
