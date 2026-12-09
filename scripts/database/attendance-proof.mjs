// Pure trusted-runtime primitives. No provider, environment, file or DB access.
// A later Edge adapter must retain the versioned pepper outside database dumps.
import {randomBytes,randomInt,createHash,createHmac,timingSafeEqual} from 'node:crypto';
export function capability(){const token=randomBytes(32).toString('hex');return {token,hash:hashCapability(token)}}
export function hashCapability(token){if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw new Error('INVALID_CAPABILITY');return createHash('sha256').update(token).digest('hex')}
export function generateOtp(){return randomInt(0,1000000).toString().padStart(6,'0')}
export function otpDigest({pepper,challengeId,sessionId,registrationId,generation,code}){
 if(!(pepper instanceof Uint8Array)||pepper.length<32||![challengeId,sessionId,registrationId].every(v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v))||!Number.isSafeInteger(generation)||generation<1||!/^\d{6}$/.test(code))throw new Error('INVALID_PROOF_CONTEXT');
 return createHmac('sha256',pepper).update(['attendance_checkin',challengeId,sessionId,registrationId,generation,code].join('|')).digest('hex');
}
export function verifyOtp(context,expected){if(typeof expected!=='string'||!/^[a-f0-9]{64}$/.test(expected))return false;return timingSafeEqual(Buffer.from(otpDigest(context),'hex'),Buffer.from(expected,'hex'))}
export function identityScope(pepper,kind,value){if(!(pepper instanceof Uint8Array)||pepper.length<32||!['email','ip'].includes(kind)||typeof value!=='string'||!value)throw new Error('INVALID_SCOPE');return createHmac('sha256',pepper).update(kind+'|'+value.trim().toLowerCase()).digest('hex')}
