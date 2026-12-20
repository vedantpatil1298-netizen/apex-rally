import {scrypt,sign,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
const derive=promisify(scrypt)
const attempts=new Map()

export default async function unlock(req,res){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Type','application/json')
  function end(status,payload={}){res.statusCode=status;res.end(JSON.stringify(payload))}
  if(req.method!=='POST')return end(405)
  if(!process.env.RALLY_AUTH)return end(503)
  if(!req.headers['content-type']?.startsWith('application/json'))return end(415)
  const ip=process.env.VERCEL?req.headers['x-real-ip']:req.socket.remoteAddress
  const now=Date.now()
  for(const [id,v] of attempts)if(v.until<now)attempts.delete(id)
  const count=attempts.get(ip)||{until:now+60000,n:0}
  attempts.set(ip,count)
  if(++count.n>6)return end(429)
  try{
    let body=req.body
    if(!body){
      let raw=''
      for await(const piece of req){raw+=piece;if(raw.length>1024)return end(413)}
      body=JSON.parse(raw)
    }
    const {password,pub}=body
    if(typeof password!=='string'||password.length>128||typeof pub!=='string'||pub.length!==88)return end(400)
    const {salt,hash,key}=JSON.parse(process.env.RALLY_AUTH)
    if(!timingSafeEqual(await derive(password,salt,32),Buffer.from(hash,'hex')))return end(403)
    const until=now+8*3600000
    const signature=sign('sha256',Buffer.from(until+'.'+pub),{
      key:Buffer.from(key,'base64'),type:'pkcs8',format:'der',dsaEncoding:'ieee-p1363'
    }).toString('base64')
    end(200,{until,pub,signature})
  }catch{end(400)}
}
