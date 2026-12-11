// AES-GCM による暗号化・復号（docs/05-architecture.md「セキュリティ」）
// Web Crypto API だけを使うので、Cloudflare Workers・Node.js のどちらでも動く。
// 鍵は 32 バイト（AES-256）を base64 にしたもの。DB とは別の場所（Cloudflare Secrets・.dev.vars）に置く。
//   作り方：openssl rand -base64 32

const IV_BYTES = 12; // AES-GCM の推奨 IV 長
const KEY_BYTES = 32;
/** 文字列にまとめた暗号文の形式。鍵や方式を変えたときに見分けられるよう版を付ける */
const TEXT_PREFIX = "v1";

export class DecryptError extends Error {
  constructor(message = "復号できませんでした（鍵が違うか、データが壊れています）") {
    super(message);
    this.name = "DecryptError";
  }
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** base64 の鍵文字列から AES-GCM の鍵を作る */
export async function importEncryptionKey(base64Key: string): Promise<CryptoKey> {
  let raw: Uint8Array<ArrayBuffer>;
  try {
    raw = base64ToBytes(base64Key.trim());
  } catch {
    throw new Error("ENCRYPTION_KEY が base64 ではありません");
  }
  if (raw.length !== KEY_BYTES) {
    throw new Error(
      `ENCRYPTION_KEY は ${KEY_BYTES} バイトにしてください（今は ${raw.length} バイト）`,
    );
  }
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** 暗号文と IV。メール本文のように、DB の bytea 列 2 つに分けて保存するときに使う */
export interface EncryptedBytes {
  data: Uint8Array;
  iv: Uint8Array;
}

/** 文字列を暗号化する（IV は毎回ランダムに作る） */
export async function encryptToBytes(key: CryptoKey, plaintext: string): Promise<EncryptedBytes> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  return { data: new Uint8Array(encrypted), iv };
}

/** encryptToBytes の逆。鍵が違う・改ざんされているときは DecryptError */
export async function decryptFromBytes(key: CryptoKey, encrypted: EncryptedBytes): Promise<string> {
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(encrypted.iv) },
      key,
      new Uint8Array(encrypted.data),
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    throw new DecryptError();
  }
}

/**
 * 文字列を暗号化して、1 つの文字列（"v1.<IV>.<暗号文>"、どちらも base64）にまとめる。
 * Google のトークンのように、DB の text 列 1 つに保存するときに使う。
 */
export async function encryptToText(key: CryptoKey, plaintext: string): Promise<string> {
  const { data, iv } = await encryptToBytes(key, plaintext);
  return `${TEXT_PREFIX}.${bytesToBase64(iv)}.${bytesToBase64(data)}`;
}

/** encryptToText の逆。形式が違う・鍵が違う・改ざんされているときは DecryptError */
export async function decryptFromText(key: CryptoKey, text: string): Promise<string> {
  const parts = text.split(".");
  if (parts.length !== 3 || parts[0] !== TEXT_PREFIX) {
    throw new DecryptError("暗号化された文字列の形式ではありません");
  }
  let iv: Uint8Array;
  let data: Uint8Array;
  try {
    iv = base64ToBytes(parts[1]);
    data = base64ToBytes(parts[2]);
  } catch {
    throw new DecryptError("暗号化された文字列の形式ではありません");
  }
  return decryptFromBytes(key, { data, iv });
}
