import { ImageResponse } from "next/og";

import { getCategory } from "@/lib/catalog";
import { sampleContent } from "@/lib/content";
import { unsplashUrl } from "@/lib/samples";
import { getSettings } from "@/lib/settings";
import { getTemplate } from "@/lib/templates";

export const runtime = "nodejs";

/** Photo d'exemple en data-URI (JPEG/PNG uniquement) ; null si indisponible. */
async function loadPhoto(url: string | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const u = url.includes("unsplash.com") ? `${url}&fm=jpg` : url;
    const res = await fetch(u, { headers: { Accept: "image/jpeg,image/png" }, signal: AbortSignal.timeout(6000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/image\/(jpeg|png)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

// Aperçu d'une invitation (600 × 800) : le design choisi avec le contenu d'exemple du type d'événement.
export async function GET(req: Request, ctx: { params: Promise<{ template: string }> }) {
  const { template: tid } = await ctx.params;
  const tpl = getTemplate(tid);
  if (!tpl) return new Response("Not found", { status: 404 });
  const category = getCategory(new URL(req.url).searchParams.get("c") ?? "") ?? getCategory(tpl.categories[0]);
  if (!category) return new Response("Not found", { status: 404 });

  const settings = await getSettings();
  const photo = await loadPhoto(settings.samples[category.id] ?? unsplashUrl(category.id, 700));
  const c = sampleContent(category.id);
  const p = tpl.palette;
  const full = tpl.layout === "story" || tpl.layout === "split" || tpl.layout === "minimal";

  const body = full ? (
    <div style={{ width: 600, height: 800, display: "flex", position: "relative", background: p.bg }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} width={600} height={800} alt="" style={{ position: "absolute", top: 0, left: 0, objectFit: "cover" }} />}
      <div style={{ position: "absolute", top: 0, left: 0, width: 600, height: 800, display: "flex", backgroundImage: "linear-gradient(180deg, rgba(0,0,0,0.10), rgba(0,0,0,0.78))" }} />
      <div style={{ position: "absolute", left: 40, right: 40, bottom: 64, display: "flex", flexDirection: "column", alignItems: "center", color: "#fff", textAlign: "center" }}>
        <div style={{ display: "flex", fontSize: 21, color: p.accent, textAlign: "center" }}>{c.eyebrow}</div>
        <div style={{ display: "flex", fontSize: 68, fontWeight: 700, marginTop: 16, textAlign: "center" }}>{c.title}</div>
        <div style={{ display: "flex", fontSize: 26, marginTop: 12, opacity: 0.9 }}>{c.subtitle}</div>
        <div style={{ display: "flex", width: 90, height: 4, background: p.accent, marginTop: 26 }} />
        <div style={{ display: "flex", fontSize: 24, marginTop: 22 }}>{c.venueName}</div>
      </div>
    </div>
  ) : (
    <div style={{ width: 600, height: 800, display: "flex", background: p.bg, padding: 28 }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, border: `3px solid ${p.accent}`, padding: "34px 30px", color: p.fg }}>
        <div style={{ display: "flex", width: 300, height: 300, borderRadius: 150, overflow: "hidden", background: p.surface, border: `3px solid ${p.accent}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo && <img src={photo} width={300} height={300} alt="" style={{ objectFit: "cover" }} />}
        </div>
        <div style={{ display: "flex", fontSize: 21, color: p.muted, marginTop: 30, textAlign: "center" }}>{c.eyebrow}</div>
        <div style={{ display: "flex", fontSize: 64, fontWeight: 700, color: p.accent, marginTop: 14, textAlign: "center" }}>{c.title}</div>
        <div style={{ display: "flex", fontSize: 26, marginTop: 12 }}>{c.subtitle}</div>
        <div style={{ display: "flex", width: 90, height: 3, background: p.accent, marginTop: 26 }} />
        <div style={{ display: "flex", fontSize: 24, marginTop: 20, color: p.muted }}>{c.venueName}</div>
      </div>
    </div>
  );

  return new ImageResponse(body, { width: 600, height: 800, headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } });
}
