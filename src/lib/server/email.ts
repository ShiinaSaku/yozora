/**
 * Transactional email for Yozora, delivered through Resend.
 *
 * Everything here is plain `fetch` against the REST API — no SDK — because the
 * Worker bundle stays small and Resend's API is two headers and a JSON body.
 * Auth handlers only ever call `sendAuthEmail`, which picks the template and
 * never leaks recipient addresses into logs.
 */

const RESEND_ENDPOINT = "https://api.resend.com/emails"

function readEnv(key: string): string | undefined {
  const fromProcess = process.env[key]
  if (fromProcess) return fromProcess
  const meta = (import.meta as { env?: Record<string, string | undefined> }).env
  return meta?.[key]
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

type EmailMessage = {
  to: string
  subject: string
  html: string
  text: string
  /** Resend tag value used to group delivery stats per auth flow. */
  tag?: string
}

export type EmailDelivery = {
  delivered: boolean
  id: string | null
  reason?: string
}

export function getEmailFrom(): string | undefined {
  const from = readEnv("EMAIL_FROM")?.trim()
  if (!from || /[\r\n]/.test(from)) return undefined
  const mailbox = from.includes("<")
    ? from.match(/^[^<>]+<([^<>]+)>$/)?.[1]
    : from
  return mailbox && /^[^\s<>@,]+@[^\s<>@,]+\.[^\s<>@,]+$/.test(mailbox)
    ? from
    : undefined
}

export function isEmailConfigured(): boolean {
  return Boolean(readEnv("RESEND_API_KEY")?.trim() && getEmailFrom())
}

/** Never print credentials, recipient data, or provider response bodies. */
async function sendEmail(message: EmailMessage): Promise<EmailDelivery> {
  const apiKey = readEnv("RESEND_API_KEY")?.trim()
  const from = getEmailFrom()
  if (!apiKey || !from)
    return { delivered: false, id: null, reason: "not_configured" }

  const replyTo = readEnv("EMAIL_REPLY_TO")?.trim()

  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(replyTo ? { reply_to: replyTo } : {}),
      ...(message.tag ? { tags: [{ name: "flow", value: message.tag }] } : {}),
    }),
  })

  if (!response.ok) {
    await response.body?.cancel().catch(() => {})
    console.warn(
      "[email] Resend rejected transactional delivery",
      response.status
    )
    return { delivered: false, id: null, reason: "provider_rejected" }
  }

  const payload = (await response.json().catch(() => null)) as {
    id?: string
  } | null

  return { delivered: true, id: payload?.id ?? null }
}

/* -------------------------------------------------------------------------- */
/* Templates                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Apple-like transactional email: one column, one heading, one action, no card
 * chrome. Transactional mail is read once, often on a phone, so the design goal
 * is legibility and trust rather than decoration — system type, generous
 * whitespace, a single high-contrast button, and a quiet footer.
 *
 * Email clients are hostile: table layout, inline styles, no webfonts, no
 * flexbox. Everything below degrades to plain, still-correct HTML.
 */

/**
 * Self-hosted Inter (OFL) with a system fallback. Apple Mail, iOS Mail and
 * Outlook.com load the webfont; Gmail strips `@font-face` and gets SF Pro /
 * Roboto, which are close enough that the layout never shifts.
 */
const EMAIL_ASSET_ORIGIN = "https://yozora.moe"
const EMAIL_FONT_URL = `${EMAIL_ASSET_ORIGIN}/fonts/inter-latin-var.woff2`
const EMAIL_LOGO_URL = `${EMAIL_ASSET_ORIGIN}/brand-mark.png`

const FONT_STACK =
  "'Yozora Sans',Inter,-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',Roboto,Helvetica,Arial,sans-serif"

const COLOR = {
  page: "#ffffff",
  text: "#1d1d1f",
  muted: "#6e6e73",
  // Small footer copy stays at the same accessible grey; hierarchy comes from
  // size, not from contrast.
  faint: "#6e6e73",
  rule: "#e8e8ed",
  button: "#1d1d1f",
  buttonText: "#ffffff",
  panel: "#f5f5f7",
}

type AuthEmailTemplate = {
  preheader: string
  heading: string
  paragraphs: string[]
  action?: { label: string; url: string }
  code?: { value: string; hint: string }
  footnote: string
}

function renderAuthEmail(template: AuthEmailTemplate): string {
  const paragraphs = template.paragraphs
    .map(
      (paragraph, index) => `
                <tr>
                  <td class="y-muted" style="padding:${index === 0 ? "14px" : "0"} 0 8px;font-family:${FONT_STACK};font-size:16px;line-height:1.6;color:${COLOR.muted};">
                    ${escapeHtml(paragraph)}
                  </td>
                </tr>`
    )
    .join("")

  const action = template.action
    ? `
                <tr>
                  <td style="padding:24px 0 0;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td class="y-button" align="center" bgcolor="${COLOR.button}" style="border-radius:10px;mso-padding-alt:14px 26px;">
                          <a class="y-button-text" href="${escapeHtml(template.action.url)}" style="display:inline-block;padding:14px 26px;font-family:${FONT_STACK};font-size:15px;font-weight:600;line-height:1;letter-spacing:-0.01em;color:${COLOR.buttonText};text-decoration:none;border-radius:10px;">
                            ${escapeHtml(template.action.label)}
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td class="y-faint" style="padding:18px 0 0;font-family:${FONT_STACK};font-size:13px;line-height:1.6;color:${COLOR.faint};">
                    Or paste this link into your browser:<br />
                    <a class="y-link" href="${escapeHtml(template.action.url)}" style="color:${COLOR.muted};text-decoration:underline;text-decoration-color:${COLOR.rule};text-underline-offset:2px;word-break:break-all;">${escapeHtml(template.action.url)}</a>
                  </td>
                </tr>`
    : ""

  const code = template.code
    ? `
                <tr>
                  <td style="padding:22px 0 0;">
                    <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td class="y-panel" align="center" bgcolor="${COLOR.panel}" style="border-radius:12px;padding:22px 16px;">
                          <span class="y-code" style="display:inline-block;padding-left:0.22em;font-family:${FONT_STACK};font-size:34px;font-weight:600;line-height:1.1;letter-spacing:0.22em;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;color:${COLOR.text};">${escapeHtml(template.code.value)}</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td class="y-faint" align="center" style="padding:12px 0 0;font-family:${FONT_STACK};font-size:13px;line-height:1.6;color:${COLOR.faint};">
                    ${escapeHtml(template.code.hint)}
                  </td>
                </tr>`
    : ""

  const footnote = template.footnote.replace(/\n/g, "<br />")

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta name="color-scheme" content="light dark" />
    <meta name="supported-color-schemes" content="light dark" />
    <title>${escapeHtml(template.heading)}</title>
    <style>
      @font-face {
        font-family: 'Yozora Sans';
        src: url('${EMAIL_FONT_URL}') format('woff2');
        font-weight: 100 900;
        font-style: normal;
        font-display: swap;
      }
      /* Email clients keep the light palette unless they honour this block. */
      @media (prefers-color-scheme: dark) {
        .y-page { background-color: #000000 !important; }
        .y-heading, .y-code { color: #f5f5f7 !important; }
        .y-muted { color: #a1a1a6 !important; }
        .y-faint, .y-link { color: #86868b !important; }
        .y-rule { border-color: #2c2c2e !important; }
        .y-button { background-color: #f5f5f7 !important; }
        .y-button-text { color: #1d1d1f !important; }
        .y-panel { background-color: #1c1c1e !important; }
      }
    </style>
  </head>
  <body class="y-page" bgcolor="${COLOR.page}" style="margin:0;padding:0;background-color:${COLOR.page};">
    <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${COLOR.page};opacity:0;">
      ${escapeHtml(template.preheader)}
    </div>
    <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" class="y-page" bgcolor="${COLOR.page}" style="background-color:${COLOR.page};">
      <tr>
        <td align="center" style="padding:56px 24px 48px;">
          <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="width:100%;max-width:520px;">
            <tr>
              <td style="padding:0 0 44px;">
                <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                  <tr>
                    <td width="36" style="width:36px;vertical-align:middle;">
                      <img src="${EMAIL_LOGO_URL}" width="36" height="36" alt="" style="display:block;width:36px;height:36px;border:0;border-radius:9px;" />
                    </td>
                    <td style="padding-left:12px;vertical-align:middle;">
                      <span class="y-heading" style="font-family:${FONT_STACK};font-size:15px;font-weight:600;letter-spacing:-0.01em;color:${COLOR.text};-webkit-font-smoothing:antialiased;">
                        Yozora
                      </span>
                      <span lang="ja" style="font-family:${FONT_STACK};font-size:12px;letter-spacing:0.08em;color:#86868b;">
                        &nbsp;よぞら
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td class="y-heading" style="padding:0;font-family:${FONT_STACK};font-size:27px;line-height:1.25;font-weight:600;letter-spacing:-0.022em;color:${COLOR.text};-webkit-font-smoothing:antialiased;">
                ${escapeHtml(template.heading)}
              </td>
            </tr>
            ${paragraphs}
            ${code}
            ${action}
            <tr>
              <td class="y-rule" style="padding:40px 0 0;">
                <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
                  <tr>
                    <td class="y-rule" style="border-top:1px solid ${COLOR.rule};padding:20px 0 0;">
                      <p class="y-faint" style="margin:0;font-family:${FONT_STACK};font-size:12px;line-height:1.7;color:${COLOR.faint};">
                        ${footnote}
                      </p>
                      <p class="y-faint" style="margin:14px 0 0;font-family:${FONT_STACK};font-size:12px;line-height:1.7;color:${COLOR.faint};">
                        <a class="y-link" href="https://yozora.moe" style="color:${COLOR.faint};text-decoration:none;font-weight:600;">Yozora</a>
                        <span style="color:${COLOR.rule};">&nbsp;·&nbsp;</span>
                        <a class="y-link" href="https://yozora.moe" style="color:${COLOR.faint};text-decoration:none;">yozora.moe</a>
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

const SHARED_NOTE =
  "If you didn't request this, you can ignore this email. Nobody can sign in without the code or link above."

export function buildMagicLinkEmail(url: string): {
  subject: string
  html: string
  text: string
} {
  const subject = "Your Yozora sign-in link"
  const html = renderAuthEmail({
    preheader:
      "A one-click sign-in link for your Yozora account. Expires in 10 minutes.",
    heading: "Sign in to Yozora",
    paragraphs: [
      "Use the button below to finish signing in. The link works once and expires in 10 minutes.",
    ],
    action: { label: "Sign in", url },
    footnote: SHARED_NOTE,
  })
  const text = [
    "Sign in to Yozora",
    "",
    "Use this link to finish signing in. It works once and expires in 10 minutes:",
    url,
    "",
    SHARED_NOTE,
    "",
    "Yozora · yozora.moe",
  ].join("\n")
  return { subject, html, text }
}

export function buildVerificationEmail(url: string): {
  subject: string
  html: string
  text: string
} {
  const subject = "Confirm your Yozora email"
  const html = renderAuthEmail({
    preheader: "One click confirms your email and unlocks password recovery.",
    heading: "Confirm your email",
    paragraphs: [
      "Confirming this address finishes setting up your account and lets you recover your password later.",
      "The link works once and expires in 1 hour.",
    ],
    action: { label: "Confirm email", url },
    footnote:
      "If you didn't create a Yozora account, ignore this email and the address won't be used.",
  })
  const text = [
    "Confirm your Yozora email",
    "",
    "Open this link to confirm your email. It works once and expires in 1 hour:",
    url,
    "",
    "If you didn't create a Yozora account, ignore this email and the address won't be used.",
    "",
    "Yozora · yozora.moe",
  ].join("\n")
  return { subject, html, text }
}

export function buildResetPasswordEmail(url: string): {
  subject: string
  html: string
  text: string
} {
  const subject = "Reset your Yozora password"
  const html = renderAuthEmail({
    preheader: "Choose a new password for your Yozora account.",
    heading: "Reset your password",
    paragraphs: [
      "We received a request to reset the password for this Yozora account.",
      "The link works once and expires in 1 hour.",
    ],
    action: { label: "Choose a new password", url },
    footnote:
      "If you didn't ask for this, ignore this email — your password won't change.",
  })
  const text = [
    "Reset your Yozora password",
    "",
    "Open this link to choose a new password. It works once and expires in 1 hour:",
    url,
    "",
    "If you didn't ask for this, ignore this email — your password won't change.",
    "",
    "Yozora · yozora.moe",
  ].join("\n")
  return { subject, html, text }
}

const OTP_COPY: Record<
  "sign-in" | "email-verification" | "forget-password" | "change-email",
  { subject: string; heading: string; lead: string; label: string }
> = {
  "sign-in": {
    subject: "Your Yozora sign-in code",
    heading: "Sign in to Yozora",
    lead: "Enter this code on the sign-in page.",
    label: "sign-in",
  },
  "email-verification": {
    subject: "Confirm your Yozora email",
    heading: "Confirm your email",
    lead: "Enter this code to confirm the email on your account.",
    label: "confirmation",
  },
  "forget-password": {
    subject: "Your Yozora password reset code",
    heading: "Reset your password",
    lead: "Enter this code to choose a new password.",
    label: "password reset",
  },
  "change-email": {
    subject: "Confirm your new Yozora email",
    heading: "Confirm your new email",
    lead: "Enter this code to move your Yozora account to this address.",
    label: "email change",
  },
}

export function buildOtpEmail(
  otp: string,
  type: "sign-in" | "email-verification" | "forget-password" | "change-email"
): { subject: string; html: string; text: string } {
  const copy = OTP_COPY[type]
  const html = renderAuthEmail({
    preheader: `Your Yozora ${copy.label} code expires in 5 minutes.`,
    heading: copy.heading,
    paragraphs: [copy.lead],
    code: {
      value: otp,
      hint: "This code expires in 5 minutes and works once.",
    },
    footnote: `${SHARED_NOTE} Yozora staff will never ask for a code.`,
  })
  const text = [
    copy.heading,
    "",
    copy.lead,
    "",
    otp,
    "",
    "This code expires in 5 minutes and works once.",
    "",
    `${SHARED_NOTE} Yozora staff will never ask for a code.`,
    "",
    "Yozora · yozora.moe",
  ].join("\n")
  return { subject: copy.subject, html, text }
}

export type AuthEmailKind =
  "magic-link" | "email-verification" | "reset-password"

/**
 * Send one auth email. Auth callbacks stay one line and the templates stay in
 * this module, so a copy change never touches `auth.ts`.
 */
export async function sendAuthEmail(input: {
  to: string
  kind: AuthEmailKind
  url: string
}): Promise<EmailDelivery> {
  const built =
    input.kind === "magic-link"
      ? buildMagicLinkEmail(input.url)
      : input.kind === "email-verification"
        ? buildVerificationEmail(input.url)
        : buildResetPasswordEmail(input.url)

  return sendEmail({
    to: input.to,
    subject: built.subject,
    html: built.html,
    text: built.text,
    tag: input.kind,
  })
}

export async function sendOtpEmail(input: {
  to: string
  otp: string
  type: "sign-in" | "email-verification" | "forget-password" | "change-email"
}): Promise<EmailDelivery> {
  const built = buildOtpEmail(input.otp, input.type)
  return sendEmail({
    to: input.to,
    subject: built.subject,
    html: built.html,
    text: built.text,
    tag: `otp-${input.type}`,
  })
}
