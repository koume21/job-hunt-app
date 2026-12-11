import { env } from "cloudflare:workers";
import { importEncryptionKey } from "@job-hunt/shared";

// 鍵の読み込みは毎回やると無駄なので、Worker の中で 1 回だけ行う（CryptoKey はリクエストをまたいで使える）
let keyPromise: Promise<CryptoKey> | undefined;

/** ENCRYPTION_KEY（Cloudflare Secrets・.dev.vars）から AES-GCM の鍵を作る */
export function getEncryptionKey(): Promise<CryptoKey> {
  keyPromise ??= importEncryptionKey(env.ENCRYPTION_KEY).catch((err) => {
    keyPromise = undefined;
    throw err;
  });
  return keyPromise;
}
