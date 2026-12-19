# Vercel deployment

Import this repository into Vercel with the project root set to the repository root. The included vercel.json serves the public directory without a build step.

Solo racing, the garage and local browser saves work on Vercel. Multiplayer currently requires the Node server in server.mjs, which maintains live WebSocket connections and room state. Vercel static hosting does not run that server. For multiplayer, deploy the Node server on a persistent WebSocket host and configure a compatible public backend before enabling online parties. The current server is intentionally restricted to loopback and private LAN addresses.
