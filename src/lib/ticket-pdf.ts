import QRCode from "qrcode";

// PDF d'un billet généré à la main (aucune dépendance) : texte Helvetica + QR code dessiné en vectoriel.
export interface TicketPdfData {
  title: string; when: string; where: string; type: string; holder: string | null; code: string; used: boolean;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const latin = (s: string) => Buffer.from(s.replace(/[^\u0000-ÿ]/g, "?"), "latin1");

export function buildTicketPdf(d: TicketPdfData): Buffer {
  const W = 420, H = 595;
  const qr = QRCode.create(d.code, { errorCorrectionLevel: "H" });
  const n = qr.modules.size;
  const quiet = 2;
  const size = 230;
  const cell = size / (n + quiet * 2);
  const x0 = (W - size) / 2, y0 = 190; // coin bas-gauche du QR (avec marge blanche)

  const ops: string[] = [];
  const text = (s: string, x: number, y: number, fs: number, bold = false, gray = 0) =>
    ops.push(`BT /${bold ? "F2" : "F1"} ${fs} Tf ${gray} g ${x.toFixed(1)} ${y.toFixed(1)} Td (${esc(s)}) Tj ET`);
  const center = (s: string, y: number, fs: number, bold = false, gray = 0) => {
    const w = s.length * fs * (bold ? 0.56 : 0.52); // largeur approchée
    text(s, Math.max(24, (W - w) / 2), y, fs, bold, gray);
  };
  const fit = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 3)}...` : s);

  // Bandeau
  ops.push("0.07 0.07 0.06 rg 0 535 420 60 re f");
  ops.push(`BT /F2 18 Tf 0.83 0.69 0.22 rg 24 559 Td (ALIKO EVENT) Tj ET`);
  ops.push(`BT /F1 10 Tf 0.9 0.9 0.85 rg 300 561 Td (Billet d'entree) Tj ET`);

  center(fit(d.title, 34), 490, 20, true);
  center(fit(d.when, 52), 466, 11, false, 0.3);
  if (d.where) center(fit(d.where, 56), 450, 11, false, 0.3);
  center(fit(`${d.type}${d.holder ? ` - ${d.holder}` : ""}`, 50), 424, 13, true);

  // Cadre + QR
  ops.push(`0.8 0.8 0.8 RG 1 w ${x0 - 6} ${y0 - 6} ${size + 12} ${size + 12} re S`);
  ops.push(`1 g ${x0} ${y0} ${size} ${size} re f`);
  ops.push("0 g");
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) {
        const x = x0 + (c + quiet) * cell;
        const y = y0 + size - (r + quiet + 1) * cell;
        ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${(cell + 0.15).toFixed(2)} ${(cell + 0.15).toFixed(2)} re`);
      }
    }
  }
  ops.push("f");

  center(d.code, 162, 11, true);
  center(d.used ? "Ce billet a deja ete utilise." : "Presentez ce QR code a l'entree : il n'est valable qu'une seule fois.", 138, 10, false, 0.35);
  center("Billet personnel : ne le partagez pas publiquement.", 122, 9, false, 0.5);
  center("Aliko Event - billetterie en ligne", 40, 9, false, 0.5);

  const stream = latin(ops.join("\n"));
  const objs: Buffer[] = [
    latin("<< /Type /Catalog /Pages 2 0 R >>"),
    latin("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    latin(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`),
    latin("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),
    latin("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"),
    Buffer.concat([latin(`<< /Length ${stream.length} >>\nstream\n`), stream, latin("\nendstream")]),
  ];
  const parts: Buffer[] = [latin("%PDF-1.4\n")];
  const offsets: number[] = [];
  let pos = parts[0].length;
  objs.forEach((o, i) => {
    offsets.push(pos);
    const b = Buffer.concat([latin(`${i + 1} 0 obj\n`), o, latin("\nendobj\n")]);
    parts.push(b);
    pos += b.length;
  });
  const xref = [`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)].join("");
  parts.push(latin(`${xref}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF`));
  return Buffer.concat(parts);
}
