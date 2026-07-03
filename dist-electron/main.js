import { app as n, BrowserWindow as s } from "electron";
import { fileURLToPath as l } from "node:url";
import o from "node:path";
const i = o.dirname(l(import.meta.url));
process.env.APP_ROOT = o.join(i, "..");
const t = process.env.VITE_DEV_SERVER_URL, R = o.join(process.env.APP_ROOT, "dist-electron"), r = o.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = t ? o.join(process.env.APP_ROOT, "public") : r;
let e;
function a() {
  e = new s({
    width: 550,
    height: 300,
    frame: !1,
    transparent: !0,
    alwaysOnTop: !0,
    resizable: !0,
    icon: o.join(process.env.VITE_PUBLIC, "electron-vite.svg"),
    webPreferences: {
      preload: o.join(i, "preload.mjs")
    }
  }), e.setAspectRatio(550 / 300), e.webContents.on("did-finish-load", () => {
    e == null || e.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), t ? e.loadURL(t) : e.loadFile(o.join(r, "index.html"));
}
n.on("window-all-closed", () => {
  n.quit(), e = null;
});
n.on("activate", () => {
  s.getAllWindows().length === 0 && a();
});
n.whenReady().then(a);
export {
  R as MAIN_DIST,
  r as RENDERER_DIST,
  t as VITE_DEV_SERVER_URL
};
