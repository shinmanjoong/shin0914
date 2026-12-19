// Gives the web page the same window.AndroidBridge API it uses on Android.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("AndroidBridge", {
  shareFile: (name, mime, content) => ipcRenderer.invoke("share-file", { name, mime, content }),
  keepScreenOn: (on) => ipcRenderer.send("keep-screen-on", !!on),
});
