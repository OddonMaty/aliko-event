import { createHmac, timingSafeEqual } from "node:crypto";

import { q } from "./db";
import { audit } from "./security";
import type { Currency } from "./money";

// Intégration SaaSpay (agrégateur Mobile Money RDC, USD + CDF).
// La clé secrète (sk_test_… en sandbox, sk_live_… en production) ne quitte JAMAIS le serveur.
// Règle d'or : on ne croit jamais le navigateur ni le webhook seul ; le statut est toujours relu auprès de l'API SaaSpay.

export class SaspayError extends Error {}

/** Message affiché à l'utilisateur : le détail technique n'est montré qu'en sandbox (clé sk_test). */
export function saspayUserMessage(e: unknown, fallback: string): string {
  if (saspaySandbox() && e instanceof Error) return `${fallback} [sandbox] ${e.message}`;
  return fallback;
}

function apiKey(): string {
  return (process.env.SASPAY_SECRET_KEY || process.env.SASPAY_API_KEY || "").trim().replace(/^["']|["']$/g, "");
}

export function isSaspay(): boolean {
  return process.env.PAYMENT_PROVIDER === "saspay" && !!apiKey();
}

export function saspaySandbox(): boolean {
  return apiKey().startsWith("sk_test");
}

function base(): string {
  return (process.env.SASPAY_BASE_URL || "https://api.saspay.me/api/v1").replace(/\/+$/, "");
}

const SANDBOX_BASE = "https://sandbox-api.saspay.me/api/v1";
let useSandboxHost = false;

async function rawCall(baseUrl: string, key: string, method: "GET" | "POST", path: string, body?: unknown): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
}

async function call<T = Record<string, unknown>>(method: "GET" | "POST", path: string, body?: unknown): Promise<{ status: number; data: T | null }> {
  const key = apiKey();
  if (!key) throw new SaspayError("SASPAY_SECRET_KEY manquant");
  const explicit = !!process.env.SASPAY_BASE_URL;
  let res = await rawCall(useSandboxHost && !explicit ? SANDBOX_BASE : base(), key, method, path, body);
  // Une clé sk_test refusée (401) sur l'hôte principal : on tente l'hôte sandbox (seulement si aucune URL n'est imposée).
  if (res.status === 401 && !explicit && saspaySandbox() && !useSandboxHost) {
    const retry = await rawCall(SANDBOX_BASE, key, method, path, body);
    if (retry.status !== 401) { useSandboxHost = true; res = retry; }
  }
  const json = (await res.json().catch(() => null)) as { data?: T } | null;
  return { status: res.status, data: (json && "data" in json ? (json.data as T) : (json as T | null)) ?? null };
}

/** Montant sous forme de chaîne décimale : USD cents → « 12.50 » ; CDF → « 35000.00 ». */
export function saspayAmount(minor: number, currency: Currency): string {
  return currency === "USD" ? (minor / 100).toFixed(2) : `${minor}.00`;
}

export async function createCheckout(p: {
  amountMinor: number;
  currency: Currency;
  description: string;
  email: string;
  name: string;
  returnUrl: string;
}): Promise<{ id: string; url: string }> {
  const r = await call<{ id?: string | number; checkout_url?: string }>("POST", "/checkout-sessions/", {
    amount: saspayAmount(p.amountMinor, p.currency),
    currency: p.currency,
    description: p.description.slice(0, 200),
    customer_email: p.email,
    customer_name: p.name,
    return_url: p.returnUrl,
    fee_charge_mode: "ADD_ON", // les frais de paiement sont payés par le client, en plus du prix
  });
  if (r.status !== 201 && r.status !== 200) {
    const detail = JSON.stringify(r.data ?? null).slice(0, 400);
    console.error("[saspay] création refusée", r.status, detail);
    const hint = r.status === 401 ? ` (clé lue par le serveur : ${apiKey().length} caractères, début ${apiKey().slice(0, 14)}…)` : "";
    throw new SaspayError(`SaaSpay HTTP ${r.status} : ${detail}${hint}`);
  }
  if (!r.data?.id || !r.data.checkout_url) throw new SaspayError("Réponse SaaSpay inattendue");
  return { id: String(r.data.id), url: r.data.checkout_url };
}

export type SaspayState = "paid" | "failed" | "pending";

const PAID = new Set(["SUCCESS", "SUCCEEDED", "PAID", "COMPLETED"]);
const FAILED = new Set(["FAILED", "EXPIRED", "CANCELLED", "CANCELED"]);

interface SessionInfo { status?: string; amount?: string | number; currency?: string; payment_id?: string | number; payment?: { id?: string | number; status?: string } }

/** Relit l'état réel d'une session auprès de SaaSpay (et recoupe avec /payments/{id}/verify/ quand un paiement existe). */
export async function sessionState(sessionId: string, expected: { amountMinor: number; currency: Currency }): Promise<{ state: SaspayState; paymentId?: string; detail?: string }> {
  const r = await call<SessionInfo>("GET", `/checkout-sessions/${encodeURIComponent(sessionId)}/status/`);
  if (r.status === 410) return { state: "failed", detail: "session expirée" };
  if (r.status !== 200 || !r.data) return { state: "pending", detail: `statut HTTP ${r.status}` };
  const d = r.data;
  const raw = String(d.status ?? d.payment?.status ?? "").toUpperCase();
  const paymentId = d.payment_id ?? d.payment?.id;
  if (FAILED.has(raw)) return { state: "failed", detail: raw };
  if (!PAID.has(raw)) return { state: "pending", detail: raw || "inconnu" };

  // Paiement annoncé réussi : double contrôle (statut + montant + devise) sur l'état réel du paiement.
  if (paymentId !== undefined) {
    const v = await call<{ status?: string; amount?: string | number; net_amount?: string | number; currency?: string }>("GET", `/payments/${encodeURIComponent(String(paymentId))}/verify/`);
    if (v.status === 200 && v.data) {
      if (!PAID.has(String(v.data.status ?? "").toUpperCase())) return { state: "pending", detail: "vérification: " + v.data.status };
      if (v.data.currency && v.data.currency !== expected.currency) return { state: "pending", detail: "devise différente" };
      const got = Number(v.data.amount ?? v.data.net_amount);
      const want = Number(saspayAmount(expected.amountMinor, expected.currency));
      // `amount` = montant demandé (les frais éventuels sont à part) : on refuse tout montant inférieur à celui attendu.
      if (v.data.amount !== undefined && Number.isFinite(got) && got + 0.005 < want) return { state: "pending", detail: `montant ${got} < ${want}` };
    }
  } else {
    if (d.currency && d.currency !== expected.currency) return { state: "pending", detail: "devise différente" };
    const got = Number(d.amount);
    const want = Number(saspayAmount(expected.amountMinor, expected.currency));
    if (d.amount !== undefined && Number.isFinite(got) && got + 0.005 < want) return { state: "pending", detail: `montant ${got} < ${want}` };
  }
  return { state: "paid", paymentId: paymentId !== undefined ? String(paymentId) : undefined };
}

/** Vérifie la signature d'un webhook : HMAC-SHA256 hex de « {timestamp}.{corps brut} », tolérance 300 s. */
export function verifyWebhook(rawBody: string, signature: string | null, timestamp: string | null): boolean {
  const secret = process.env.SASPAY_WEBHOOK_SECRET;
  if (!secret || !signature || !timestamp) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Réconcilie une commande d'invitation (table orders). */
export async function settleSaspayOrder(o: { id: string; saspay_session_id: string; amount: number; currency: Currency; status: string }, allowFail = true): Promise<string> {
  if (o.status === "paid") return "paid";
  const { markOrderPaid, markOrderFailed } = await import("./orders");
  const r = await sessionState(o.saspay_session_id, { amountMinor: o.amount, currency: o.currency });
  if (r.state === "paid") { await markOrderPaid(o.id, r.paymentId ?? o.saspay_session_id); return "paid"; }
  if (r.state === "failed" && allowFail) { await markOrderFailed(o.id); return "failed"; }
  if (r.detail) await audit("system", "saspay.pending", "order", o.id, { detail: r.detail }).catch(() => {});
  return o.status;
}

/** Réconcilie une commande de billets (table ticket_orders). */
export async function settleSaspayTicketOrder(o: { id: string; saspay_session_id: string; amount: number; currency: Currency; status: string }): Promise<string> {
  if (o.status === "paid") return "paid";
  const { markTicketOrderPaid } = await import("./ticketing");
  const r = await sessionState(o.saspay_session_id, { amountMinor: o.amount, currency: o.currency });
  if (r.state === "paid") { await markTicketOrderPaid(o.id, r.paymentId ?? o.saspay_session_id); return "paid"; }
  if (r.state === "failed") { await q`UPDATE ticket_orders SET status = 'failed' WHERE id = ${o.id} AND status = 'pending'`; return "failed"; }
  return o.status;
}

/** Réconcilie une commande de voyage (table transport_orders). */
export async function settleSaspayTransportOrder(o: { id: string; saspay_session_id: string; amount: number; currency: Currency; status: string }): Promise<string> {
  if (o.status === "paid") return "paid";
  const { markTransportOrderPaid } = await import("./transport");
  const r = await sessionState(o.saspay_session_id, { amountMinor: o.amount, currency: o.currency });
  if (r.state === "paid") { await markTransportOrderPaid(o.id, r.paymentId ?? o.saspay_session_id); return "paid"; }
  if (r.state === "failed") { await q`UPDATE transport_orders SET status = 'failed' WHERE id = ${o.id} AND status = 'pending'`; return "failed"; }
  return o.status;
}

/** Appelée par le webhook : le payload ne référence pas notre commande, on relit donc toutes les sessions récentes en attente. */
export async function reconcilePending(): Promise<number> {
  const orders = await q<{ id: string; saspay_session_id: string; amount: number; currency: Currency; status: string }>`
    SELECT id::text AS id, saspay_session_id, amount, currency, status FROM orders
    WHERE saspay_session_id IS NOT NULL AND status = 'pending' AND created_at > now() - interval '3 hours' ORDER BY created_at DESC LIMIT 25`;
  const tickets = await q<{ id: string; saspay_session_id: string; amount: number; currency: Currency; status: string }>`
    SELECT id::text AS id, saspay_session_id, amount, currency, status FROM ticket_orders
    WHERE saspay_session_id IS NOT NULL AND status = 'pending' AND created_at > now() - interval '3 hours' ORDER BY created_at DESC LIMIT 25`;
  const trips = await q<{ id: string; saspay_session_id: string; amount: number; currency: Currency; status: string }>`
    SELECT id::text AS id, saspay_session_id, amount, currency, status FROM transport_orders
    WHERE saspay_session_id IS NOT NULL AND status = 'pending' AND created_at > now() - interval '3 hours' ORDER BY created_at DESC LIMIT 25`;
  let paid = 0;
  for (const o of orders) { try { if ((await settleSaspayOrder(o, false)) === "paid") paid++; } catch (e) { console.error("[saspay] order", o.id, e); } }
  for (const o of tickets) { try { if ((await settleSaspayTicketOrder(o)) === "paid") paid++; } catch (e) { console.error("[saspay] ticket", o.id, e); } }
  for (const o of trips) { try { if ((await settleSaspayTransportOrder(o)) === "paid") paid++; } catch (e) { console.error("[saspay] transport", o.id, e); } }
  return paid;
}
