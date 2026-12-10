import { createClerkClient, verifyToken } from '@clerk/backend';

export async function getUserIdFromRequest(req) {
  const auth = req.headers.authorization || req.headers.Authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;

  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    throw new Error('CLERK_SECRET_KEY not configured');
  }

  try {
    const payload = await verifyToken(token, { secretKey });
    return payload.sub || null;
  } catch (err) {
    console.error('clerk verify failed:', err?.message || err);
    return null;
  }
}

// ---- Email allowlist (backstop to Clerk's own sign-up restrictions) ----
// ALLOWED_EMAILS: comma/space/newline-separated list of emails allowed to use
// the API. Unset or empty means everyone signed in is allowed.

function allowedEmails() {
  return new Set(
    (process.env.ALLOWED_EMAILS || '')
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

const CACHE_MS = 5 * 60 * 1000;
const decisionCache = new Map(); // userId -> { allowed, at }
let clerk;

async function isUserAllowed(userId, allowed) {
  const hit = decisionCache.get(userId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.allowed;

  clerk ||= createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
  const user = await clerk.users.getUser(userId);
  const verified = (user.emailAddresses || [])
    .filter((e) => e.verification?.status === 'verified')
    .map((e) => e.emailAddress.toLowerCase());
  const ok = verified.some((e) => allowed.has(e));
  decisionCache.set(userId, { allowed: ok, at: Date.now() });
  return ok;
}

// Verifies the session and the allowlist. Sends the error response itself and
// returns null when the request must stop; otherwise returns the userId.
export async function requireAllowedUser(req, res) {
  let userId;
  try {
    userId = await getUserIdFromRequest(req);
  } catch (err) {
    res.status(500).json({ error: 'auth misconfigured', detail: String(err?.message || err) });
    return null;
  }
  if (!userId) {
    res.status(401).json({ error: 'unauthorized' });
    return null;
  }

  const allowed = allowedEmails();
  if (allowed.size === 0) return userId;

  try {
    if (await isUserAllowed(userId, allowed)) return userId;
  } catch (err) {
    console.error('allowlist lookup failed:', err?.message || err);
    res.status(503).json({ error: 'access check unavailable, try again shortly' });
    return null;
  }
  res.status(403).json({ error: 'not_invited' });
  return null;
}
