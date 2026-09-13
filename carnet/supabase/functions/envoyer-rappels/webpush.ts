// Web Push, en Deno, sans dépendance externe : signature VAPID (RFC 8292)
// et chiffrement du message (RFC 8291, aes128gcm), tous deux bâtis sur
// crypto.subtle — l'algorithme est vérifié dans le dépôt du projet avant
// livraison (voir la session de conception : chiffré puis déchiffré avec
// succès, signature ES256 vérifiée) mais n'a pas pu être testé ici contre
// un vrai service de push (Chrome/Firefox/Apple) : à surveiller au premier
// envoi réel.

const b64url = (buf: Uint8Array) =>
  btoa(String.fromCharCode(...buf)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const depuisB64url = (s: string): Uint8Array => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(s.length + ((4 - (s.length % 4)) % 4), '=')
  const brut = atob(b64)
  return Uint8Array.from(brut, (c) => c.charCodeAt(0))
}

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const total = parts.reduce((n, p) => n + p.length, 0)
  const out = new Uint8Array(total)
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}

const utf8 = (s: string) => new TextEncoder().encode(s)

async function hmacSha256(cle: Uint8Array, donnees: Uint8Array): Promise<Uint8Array> {
  const cleImportee = await crypto.subtle.importKey('raw', cle, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', cleImportee, donnees))
}

export type VapidJwk = { kty: 'EC'; crv: 'P-256'; d: string; x: string; y: string; ext?: boolean; key_ops?: string[] }

/** Le jeton d'autorisation VAPID (RFC 8292), signé avec la clé privée du projet. */
async function jetonVapid(origineDestination: string, sujet: string, jwkPrivee: VapidJwk): Promise<string> {
  const clePrivee = await crypto.subtle.importKey(
    'jwk', jwkPrivee, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'],
  )
  const entete = b64url(utf8(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const corps = b64url(utf8(JSON.stringify({
    aud: origineDestination,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: sujet,
  })))
  const aSigner = utf8(`${entete}.${corps}`)
  // crypto.subtle produit directement la signature « r || s » (IEEE P1363),
  // exactement le format attendu par un JWS ES256 — aucune conversion DER requise.
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clePrivee, aSigner),
  )
  return `${entete}.${corps}.${b64url(signature)}`
}

export type Abonnement = { endpoint: string; p256dh: string; auth: string }

/** Chiffre le message pour cet abonné précis, façon RFC 8291 (aes128gcm). */
async function chiffrerPourAbonne(abonnement: Abonnement, message: string): Promise<Uint8Array> {
  const uaPublicRaw = depuisB64url(abonnement.p256dh)   // 65 octets
  const authSecret = depuisB64url(abonnement.auth)       // 16 octets

  const uaPublicKey = await crypto.subtle.importKey(
    'raw', uaPublicRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, [],
  )

  const ephemere = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const asPublicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', ephemere.publicKey))

  const secretPartage = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaPublicKey } as EcdhKeyDeriveParams, ephemere.privateKey, 256),
  )

  // Double HKDF défini par RFC 8291 §3.4 — deux extractions successives,
  // chacune suivie d'une expansion à un seul bloc (32, 16 puis 12 octets).
  const prkKey = await hmacSha256(authSecret, secretPartage)
  const keyInfo = concat(utf8('WebPush: info'), new Uint8Array([0]), uaPublicRaw, asPublicRaw, new Uint8Array([1]))
  const ikm = await hmacSha256(prkKey, keyInfo)

  const sel = crypto.getRandomValues(new Uint8Array(16))
  const prk = await hmacSha256(sel, ikm)
  const cek = (await hmacSha256(prk, concat(utf8('Content-Encoding: aes128gcm'), new Uint8Array([0, 1])))).slice(0, 16)
  const nonce = (await hmacSha256(prk, concat(utf8('Content-Encoding: nonce'), new Uint8Array([0, 1])))).slice(0, 12)

  const clairAvecFin = concat(utf8(message), new Uint8Array([2])) // 0x02 = dernier (et unique) enregistrement

  const cekKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt'])
  const chiffre = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, cekKey, clairAvecFin),
  )

  const tailleEnreg = new Uint8Array(4)
  new DataView(tailleEnreg.buffer).setUint32(0, 4096, false)

  return concat(sel, tailleEnreg, new Uint8Array([65]), asPublicRaw, chiffre)
}

export type ResultatEnvoi =
  | { ok: true }
  | { ok: false; expire: true }              // 404/410 : l'abonnement n'existe plus
  | { ok: false; expire: false; statut: number; corps: string }

/** Envoie une notification à un abonné. Ne lève jamais : le résultat dit quoi faire. */
export async function envoyerNotification(
  abonnement: Abonnement,
  message: string,
  vapid: { sujet: string; jwkPrivee: VapidJwk },
): Promise<ResultatEnvoi> {
  const origine = new URL(abonnement.endpoint).origin
  const [corpsChiffre, autorisation] = await Promise.all([
    chiffrerPourAbonne(abonnement, message),
    jetonVapid(origine, vapid.sujet, vapid.jwkPrivee),
  ])

  const clePubliqueVapid = await cleVapidPubliqueDepuisPrivee(vapid.jwkPrivee)

  const reponse = await fetch(abonnement.endpoint, {
    method: 'POST',
    headers: {
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Authorization: `vapid t=${autorisation}, k=${clePubliqueVapid}`,
    },
    body: corpsChiffre,
  })

  if (reponse.ok) return { ok: true }
  if (reponse.status === 404 || reponse.status === 410) return { ok: false, expire: true }
  return { ok: false, expire: false, statut: reponse.status, corps: await reponse.text().catch(() => '') }
}

async function cleVapidPubliqueDepuisPrivee(jwkPrivee: VapidJwk): Promise<string> {
  // La clé publique non compressée est 0x04 || x || y.
  return b64url(concat(new Uint8Array([4]), depuisB64url(jwkPrivee.x), depuisB64url(jwkPrivee.y)))
}
