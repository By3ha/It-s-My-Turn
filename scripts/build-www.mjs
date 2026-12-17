// Copies the web game into www/, the folder Capacitor packs into the iOS app.
// The repository root stays the website (GitHub Pages serves it as-is); www/ is generated and git-ignored.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "www");
const FILES = ["index.html", "privacy.html", "style.css", "script.js", "chat.js", "questions.js", "auth.js", "firebase-config.js", "manifest.webmanifest", "sw.js"];

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of FILES) cpSync(join(root, f), join(out, f));
for (const d of ["icons", "vendor"]) cpSync(join(root, d), join(out, d), { recursive: true });
console.log("Copied the web app into www/");
