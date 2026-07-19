import { createRequire } from "node:module";
//#region \0rolldown/runtime.js
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod), cb = null), mod.exports);
var __require = /* #__PURE__ */ (() => createRequire(import.meta.url))();
//#endregion
//#region electron/preload.cjs
var require_preload = /* @__PURE__ */ __commonJSMin((() => {
	var { contextBridge, ipcRenderer } = __require("electron");
	contextBridge.exposeInMainWorld("electronAPI", {
		searchYoutube: (query) => ipcRenderer.invoke("search-youtube", query),
		getYtStream: (url) => ipcRenderer.invoke("get-yt-stream", url)
	});
}));
//#endregion
export default require_preload();
export {};
