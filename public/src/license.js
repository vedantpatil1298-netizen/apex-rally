// A session holds a non-extractable private key. Only public attestations travel to peers.
const issuer={"kty":"EC","x":"rgokKi0CWd6G4ivpXG27n3sn9X1yjpyJpCV2dI-8A0Q","y":"a8APWk5ZY3GhqaqWc0eygFxQRwB6iT9-_x0Ev6UplHE","crv":"P-256"}
const alg={name:'ECDSA',namedCurve:'P-256'}
const digest={name:'ECDSA',hash:'SHA-256'}
const to64=b=>btoa(String.fromCharCode(...new Uint8Array(b)))
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const bytes=s=>new TextEncoder().encode(s)
export async function authorize(password){
  const keys=await crypto.subtle.generateKey(alg,false,['sign','verify'])
  const pub=to64(await crypto.subtle.exportKey('raw',keys.publicKey))
  const result=await fetch('/api/unlock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password,pub})})
  if(!result.ok)throw new Error(result.status===429?'Wait one minute before retrying.':result.status===403?'Access denied.':'Service unavailable.')
  const proof=await result.json()
  if(!await valid(proof)||proof.pub!==pub)throw new Error('Invalid session.')
  return {proof,answer:async nonce=>to64(await crypto.subtle.sign(digest,keys.privateKey,bytes(nonce)))}
}
async function valid({pub,until,signature}){
  if(!Number.isSafeInteger(until)||until<Date.now())return false
  const key=await crypto.subtle.importKey('jwk',issuer,alg,false,['verify'])
  return crypto.subtle.verify(digest,key,decode(signature),bytes(until+'.'+pub))
}
export async function verify(proof,nonce,answer){
  try{
    if(!await valid(proof))return false
    const key=await crypto.subtle.importKey('raw',decode(proof.pub),alg,false,['verify'])
    return await crypto.subtle.verify(digest,key,decode(answer),bytes(nonce))
  }catch{return false}
}
