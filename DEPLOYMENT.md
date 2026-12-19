# Deployment

Vercel serves the static files in public using vercel.json. Public parties use
Supabase Realtime Broadcast on the dedicated project configured in
public/src/hosted-socket.js. Its publishable key is intended for browser use.
Never put a service-role key in the frontend.

The party creator runs the authoritative simulation in their browser. Keep the
host tab open and in the foreground during a race. Guests can join from other
networks using the invite link or six-digit code. A host closing the tab ends
the hosted party. Public Broadcast channels provide casual play and do not
provide a trusted anti-cheat server. Realtime service quotas apply.

For local and LAN play, run npm start (or the included start command). The
local Node server uses WebSockets and the same simulation. Run npm test for
the local physics and party tests.
