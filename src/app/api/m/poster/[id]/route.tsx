import { ImageResponse } from "next/og";

import { SAMPLE_EVENTS } from "@/lib/m-events";
import { formatDateFr } from "@/lib/utils";

export const runtime = "nodejs";

// Affiche d'exemple (600 × 800) d'un événement, générée à la demande.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const e = SAMPLE_EVENTS.find((x) => x.id === id);
  if (!e) return new Response("Not found", { status: 404 });
  const price = `${e.priceCents / 100} $`;
  return new ImageResponse(
    (
      <div style={{ width: 600, height: 800, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 48, color: "#fff", backgroundImage: `linear-gradient(160deg, ${e.colors[0]}, ${e.colors[1]})` }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: e.accent }}>
          <div style={{ display: "flex" }}>ALIKO EVENT</div>
          <div style={{ display: "flex" }}>Exemple</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", width: 90, height: 6, background: e.accent, marginBottom: 28 }} />
          <div style={{ display: "flex", fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>{e.title}</div>
          <div style={{ display: "flex", fontSize: 32, marginTop: 20, color: e.accent }}>{e.subtitle}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 28 }}>
            <div style={{ display: "flex" }}>{formatDateFr(e.date, "long")}</div>
            <div style={{ display: "flex", marginTop: 6, opacity: 0.85 }}>{e.place}</div>
          </div>
          <div style={{ display: "flex", background: e.accent, color: "#111", fontSize: 30, fontWeight: 700, padding: "12px 22px", borderRadius: 14 }}>{`dès ${price}`}</div>
        </div>
      </div>
    ),
    { width: 600, height: 800, headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } },
  );
}
