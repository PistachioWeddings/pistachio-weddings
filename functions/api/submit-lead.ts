// Cloudflare Pages Function: POST /api/submit-lead
// Relays the inquiry form to the Pistachio portal. The secret (PORTAL_LEAD_SECRET,
// set in Pages → Settings → Environment variables) never reaches the browser.

interface Env {
  PORTAL_LEAD_SECRET?: string
}

const PORTAL_URL = 'https://portal.pistachioweddings.com/api/public/leads'
const TIMEOUT_MS = 5000

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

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

  // Portal schema: coupleNames (required), phone 5-30, email, estimatedGuests int 0-5000,
  // preferredDate, budget, notes, source. At least one of phone/email is required.
  const coupleNames = clean(body.coupleNames, 200)
  const phone = clean(body.phone, 30)
  const email = clean(body.email, 254)
  const guests = Number(body.estimatedGuests)
  const phoneOk = phone.length >= 5
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  if (!coupleNames || (!phoneOk && !emailOk)) {
    return new Response(null, { status: 400 })
  }

  const lead: Record<string, unknown> = { coupleNames, source: 'website-whatsapp-form' }
  if (phoneOk) lead.phone = phone
  if (emailOk) lead.email = email
  if (body.estimatedGuests != null && Number.isInteger(guests) && guests >= 0 && guests <= 5000) {
    lead.estimatedGuests = guests
  }
  const preferredDate = clean(body.preferredDate, 100)
  if (preferredDate) lead.preferredDate = preferredDate
  const notes = clean(body.notes, 3000)
  if (notes) lead.notes = notes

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
