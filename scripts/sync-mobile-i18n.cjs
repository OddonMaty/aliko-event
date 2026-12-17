// Copie le dictionnaire kiswahili du site vers l'application mobile (une seule source de vérité).
// À relancer après chaque modification de src/lib/i18n-data/sw.ts :  node scripts/sync-mobile-i18n.cjs
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "src", "lib", "i18n-data", "sw.ts");
const dst = path.join(__dirname, "..", "mobile", "lib", "i18n-data", "sw-web.ts");
const body = fs.readFileSync(src, "utf8");
if (/^\s*import\s/m.test(body)) throw new Error("sw.ts ne doit pas avoir d'import pour être copié tel quel");
fs.writeFileSync(dst, "// GÉNÉRÉ par scripts/sync-mobile-i18n.cjs depuis src/lib/i18n-data/sw.ts — ne pas modifier ici.\n" + body);
console.log("copié :", path.relative(process.cwd(), dst), body.length, "octets");
