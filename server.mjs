// Apex Rally's local web and race server. No external services or install step.
import http from 'node:http'
import os from 'node:os'
import { join, extname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { realpath, stat, readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { WebSocketServer } from './vendor/ws/wrapper.mjs'
import { hostParties, LIMIT } from './server/parties.mjs'

import unlock from './api/unlock.mjs'
if(!process.env.RALLY_AUTH)try{
  process.env.RALLY_AUTH=await readFile(join(os.homedir(),'.config','vedants-rally-game','private.json'),'utf8')
}catch{}
const compress = promisify(gzip)
const root = await realpath(fileURLToPath(new URL('./public', import.meta.url)))
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.webmanifest':'application/manifest+json', '.txt':'text/plain; charset=utf-8',
  '.svg':'image/svg+xml', '.woff2':'font/woff2', '.png':'image/png',
  '.jpg':'image/jpeg', '.webp':'image/webp', '.ico':'image/x-icon',
  '.wav':'audio/wav', '.ogg':'audio/ogg', '.mp3':'audio/mpeg', '.m4a':'audio/mp4'
}
const localIPv4 = /^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/

// Bind only to loopback and a private LAN interface. Ignore public IPs and tunnels.
function findLAN() {
  const choices = []
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (/^(utun|tun|tap|tailscale|zt|wg|vpn|docker|veth|virbr|vmnet|vbox)/i.test(name)) continue
    for (const iface of list || []) {
      if (iface.family !== 'IPv4' || iface.internal || !localIPv4.test(iface.address)) continue
      choices.push({ address:iface.address, rank:/^(en|eth|wl|wi)/i.test(name) ? 0 : 1 })
    }
  }
  return choices.sort((a,b)=>a.rank-b.rank)[0]?.address || ''
}

function serve(info, hosts) {
  const cache = new Map()
  return async (req,res) => {
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    const end = (status, text='') => {
      res.writeHead(status, { 'Content-Type':'text/plain; charset=utf-8' })
      res.end(text)
    }
    if (!hosts.has(req.headers.host)) return end(403,'Unknown host')
    if(req.url==='/api/unlock')return unlock(req,res)
    if (req.method !== 'GET' && req.method !== 'HEAD') return end(405)
    let path
    try { path = decodeURIComponent(req.url.split('?')[0]) } catch { return end(400) }
    if (path === '/api/info') {
      res.writeHead(200, { 'Content-Type':'application/json', 'Cache-Control':'no-store' })
      return res.end(JSON.stringify(info))
    }
    if (path === '/') path = '/index.html'
    if (!/^\/[a-zA-Z0-9._/-]+$/.test(path) || path.includes('/.') || path.includes('//')) return end(404)
    const mime = types[extname(path).toLowerCase()]
    if (!mime) return end(404)
    try {
      const filename = await realpath(join(root, path))
      if (!filename.startsWith(root + sep)) return end(404)
      const meta = await stat(filename)
      if (!meta.isFile()) return end(404)
      const etag = 'W/"' + meta.size + '-' + Math.round(meta.mtimeMs * 1000) + '"'
      const headers = { 'ETag':etag, 'Vary':'Accept-Encoding', 'Content-Type':mime, 'Cache-Control':'no-cache' }
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304,headers)
        return res.end()
      }
      let item = cache.get(filename)
      if (!item || item.etag !== etag) {
        const data = readFile(filename)
        item = { etag, data }
        cache.set(filename,item)
      }
      let body = await item.data
      if (body.length >= 768 && /^(text|application|image\/svg)/.test(mime) &&
          /\bgzip\b(?!\s*;\s*q=0(?:\.0*)?\s*(?:,|$))/i.test(req.headers['accept-encoding'] || '')) {
        item.gzip ??= compress(body)
        body = await item.gzip
        headers['Content-Encoding'] = 'gzip'
      }
      headers['Content-Length'] = body.length
      res.writeHead(200,headers)
      res.end(req.method === 'HEAD' ? undefined : body)
    } catch {
      if (!res.headersSent) end(404, 'Not found')
      else res.destroy()
    }
  }
}

export async function startServer({port=4173, loopback=false}={}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid server port')
  const hosts = new Set()
  const info = {url:'', lan:null, limit:LIMIT}
  const handle = serve(info, hosts)
  const wss = new WebSocketServer({ noServer:true, maxPayload:1024, perMessageDeflate:false })
  const servers = []
  const bind = (host) => new Promise((ok,fail) => {
    const server = http.createServer({ maxHeaderSize:8192, requestTimeout:15000, headersTimeout:10000 }, handle)
    server.on('upgrade', (req,socket,head) => {
      const {host,origin} = req.headers
      if (req.url !== '/party' || !hosts.has(host) || origin !== 'http://' + host || wss.clients.size >= 128) {
        socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
        return
      }
      wss.handleUpgrade(req,socket,head, ws => wss.emit('connection',ws,req))
    })
    server.once('error',fail)
    server.listen({port,host,ipv6Only:host==='::1'}, () => {
      port = server.address().port
      servers.push(server)
      const addr = host === '::1' ? '[::1]' : host
      hosts.add(addr + ':' + port)
      if (port === 80) hosts.add(addr)
      ok()
    })
  })
  await bind('127.0.0.1')
  hosts.add('localhost:' + port)
  if (port === 80) hosts.add('localhost')
  info.url = 'http://127.0.0.1:' + port
  await bind('::1').catch(()=>{}) // IPv6 may be disabled.
  const lan = !loopback && findLAN()
  if (lan) {
    try {
      await bind(lan)
      info.lan = 'http://' + lan + ':' + port
    } catch (e) {
      console.warn('LAN bind failed (' + e.code + '). Invitations are limited to this device.')
    }
  }
  const dispose = hostParties(wss,info)
  const close = async () => {
    dispose()
    for (const ws of wss.clients) ws.terminate()
    wss.close()
    await Promise.all(servers.map(server=>new Promise(done=>{
      server.close(done)
      server.closeAllConnections()
    })))
  }
  return { ...info, close }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const local = process.argv.includes('--loopback') || ['localhost','127.0.0.1','::1'].includes(process.env.HOST)
  try {
    const app = await startServer({port:Number(process.env.PORT || 4173), loopback:local})
    console.log('Apex Rally   ' + app.url)
    console.log(app.lan ? 'Same Wi-Fi   ' + app.lan : 'Loopback only. Use another tab for multiplayer.')
    console.log('Press Ctrl+C to stop.')
    for (const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>app.close().catch(console.error))
  } catch(e) {
    console.error(e.code === 'EADDRINUSE' ? 'That port is busy. Set PORT to another number and restart.' : e.message)
    process.exitCode = 1
  }
}
