# pistachio-web

Vite + React marketing site, deployed on Cloudflare Pages.

## Environment variables (Cloudflare Pages → Settings → Environment variables)

| Name | Where | Purpose |
| --- | --- | --- |
| `PORTAL_LEAD_SECRET` | Runtime secret (Pages Function) | Sent as `x-pistachio-webhook-secret` by `functions/api/submit-lead.ts` to the portal leads endpoint. Never exposed to the browser. If unset, leads are not forwarded but WhatsApp still opens. |
| `VITE_WHATSAPP_NUMBER` | Build-time | Digits only (e.g. `972547744622`). Overrides the default in `src/data/site.ts`. Changing it requires a redeploy. |

## Lead flow

On submit, `Inquiry.tsx` fires a non-blocking `POST /api/submit-lead` (`keepalive`) and immediately opens WhatsApp. The function relays to `https://portal.pistachioweddings.com/api/public/leads` with a 5s timeout. `/api/*` only runs on Cloudflare, not under `vite dev`.
