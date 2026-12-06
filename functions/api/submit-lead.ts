// Cloudflare Pages Function: POST /api/submit-lead
// Relays the inquiry form to the Pistachio portal. The secret (PORTAL_LEAD_SECRET,
// set in Pages → Settings → Environment variables) never reaches the browser.

interface Env {
  PORTAL_LEAD_SECRET?: string
}

const PORTAL_URL = 'https://portal.pistachioweddings.com/api/public/leads'
const TIMEOUT_MS = 5000
const MAX_FIELD = 1000

const clean = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, MAX_FIELD) : '')

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  // Only accept same-origin browser posts.
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return new Response(null, { status: 403 })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return new Response(null, { status: 400 })
  }

  const lead = {
    guests: clean(body.guests),
    when: clean(body.when),
    destination: clean(body.destination),
    notes: clean(body.notes),
    lang: clean(body.lang),
    message: clean(body.message),
    source: 'website-whatsapp-form',
    page: clean(body.page),
    submittedAt: new Date().toISOString(),
  }

  if (!env.PORTAL_LEAD_SECRET) {
    console.error('submit-lead: PORTAL_LEAD_SECRET is not configured')
    return new Response(null, { status: 202 }) // never surface config problems to the couple
  }

  try {
    const res = await fetch(PORTAL_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-pistachio-webhook-secret': env.PORTAL_LEAD_SECRET,
      },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) console.error('submit-lead: portal responded', res.status)
  } catch (err) {
    console.error('submit-lead: portal unreachable', err)
  }
  return new Response(null, { status: 202 })
}
