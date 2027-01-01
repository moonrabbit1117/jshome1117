import { json, allowedSession, deviceInfo } from '../../lib/util.js';

export async function onRequestGet({ request, env }) {
  const s = await allowedSession(request, env);
  if (!s) return json({ error: 'auth' }, 401);
  const device = await deviceInfo(request, env, s.email);
  return json({ ok: true, email: s.email, isAdmin: s.isAdmin, deviceRegistered: device.registered, deviceReason: device.reason || null });
}
