import { randomInt } from "node:crypto";

import { q } from "./db";
import { esc, layout, sendEmail } from "./email";
import type { makeT } from "./i18n";
import { codeHash } from "./tokens";

/** Envoie un code à 6 chiffres (valable 10 min, un seul code actif par e-mail) pour vérifier le compte. */
export async function sendVerificationCode(email: string, name: string, t: ReturnType<typeof makeT>): Promise<boolean> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await q`INSERT INTO login_codes (email, code_hash, attempts, expires_at)
          VALUES (${email}, ${codeHash(email, code)}, 0, now() + interval '10 minutes')
          ON CONFLICT (email) DO UPDATE SET code_hash = EXCLUDED.code_hash, attempts = 0, expires_at = EXCLUDED.expires_at, created_at = now()`;
  return sendEmail(
    email,
    `${t("Votre code de vérification : ", "Your verification code: ")}${code}`,
    layout(
      t("Vérifiez votre compte", "Verify your account"),
      `<p>${t("Bonjour", "Hello")} ${esc(name)}${t(", voici votre code de vérification. Il est valable 10 minutes et ne sert qu'une fois.", ", here is your verification code. It is valid for 10 minutes and can only be used once.")}</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:20px 0">${code}</p><p style="color:#888;font-size:12px">${t("Ne partagez jamais ce code. Si vous n'avez rien demandé, ignorez ce message.", "Never share this code. If you did not request this, please ignore this message.")}</p>`,
      t.lang,
    ),
  );
}
