import { describe, expect, it } from "vitest";
import {
  DecryptError,
  decryptFromBytes,
  decryptFromText,
  encryptToBytes,
  encryptToText,
  importEncryptionKey,
} from "./crypto";

// テスト用の鍵（32 バイトを base64 にしたもの。本番の鍵ではない）
const KEY_A = btoa(String.fromCharCode(...new Uint8Array(32).fill(1)));
const KEY_B = btoa(String.fromCharCode(...new Uint8Array(32).fill(2)));

describe("importEncryptionKey", () => {
  it("32 バイトの base64 鍵を読み込める", async () => {
    await expect(importEncryptionKey(KEY_A)).resolves.toBeDefined();
  });

  it("前後の空白・改行は無視する（.dev.vars や secret put で紛れ込みやすいため）", async () => {
    await expect(importEncryptionKey(`  ${KEY_A}\n`)).resolves.toBeDefined();
  });

  it("長さが 32 バイトでない鍵はエラーにする", async () => {
    const short = btoa("too-short");
    await expect(importEncryptionKey(short)).rejects.toThrow(/32 バイト/);
  });

  it("base64 でない鍵はエラーにする", async () => {
    await expect(importEncryptionKey("これは鍵ではない")).rejects.toThrow(/base64/);
  });
});

describe("encryptToText / decryptFromText（トークン用）", () => {
  it("暗号化して復号すると元に戻る（日本語・長い文字列も）", async () => {
    const key = await importEncryptionKey(KEY_A);
    for (const plaintext of ["ya29.a0Af-token", "", "締切は12月14日です。".repeat(200)]) {
      const encrypted = await encryptToText(key, plaintext);
      await expect(decryptFromText(key, encrypted)).resolves.toBe(plaintext);
    }
  });

  it("暗号文に元の文字列が含まれない", async () => {
    const key = await importEncryptionKey(KEY_A);
    const encrypted = await encryptToText(key, "secret-refresh-token");
    expect(encrypted).not.toContain("secret-refresh-token");
    expect(encrypted.startsWith("v1.")).toBe(true);
  });

  it("同じ文字列でも毎回違う暗号文になる（IV がランダム）", async () => {
    const key = await importEncryptionKey(KEY_A);
    const a = await encryptToText(key, "same");
    const b = await encryptToText(key, "same");
    expect(a).not.toBe(b);
  });

  it("違う鍵では復号できない", async () => {
    const encrypted = await encryptToText(await importEncryptionKey(KEY_A), "token");
    await expect(decryptFromText(await importEncryptionKey(KEY_B), encrypted)).rejects.toThrow(
      DecryptError,
    );
  });

  it("暗号文が 1 文字でも書き換えられていたら復号できない", async () => {
    const key = await importEncryptionKey(KEY_A);
    const encrypted = await encryptToText(key, "token");
    const [prefix, iv, data] = encrypted.split(".");
    const tampered = `${prefix}.${iv}.${data[0] === "A" ? "B" : "A"}${data.slice(1)}`;
    await expect(decryptFromText(key, tampered)).rejects.toThrow(DecryptError);
  });

  it("形式が違う文字列（暗号化していない値など）は DecryptError", async () => {
    const key = await importEncryptionKey(KEY_A);
    for (const text of ["ya29.plain-token", "v2.aaa.bbb", "v1.!!!.???", ""]) {
      await expect(decryptFromText(key, text)).rejects.toThrow(DecryptError);
    }
  });
});

describe("encryptToBytes / decryptFromBytes（メール本文用）", () => {
  it("暗号化して復号すると元に戻る", async () => {
    const key = await importEncryptionKey(KEY_A);
    const encrypted = await encryptToBytes(key, "株式会社青葉商事 採用担当です。");
    expect(encrypted.iv).toHaveLength(12);
    await expect(decryptFromBytes(key, encrypted)).resolves.toBe("株式会社青葉商事 採用担当です。");
  });

  it("IV が違うと復号できない", async () => {
    const key = await importEncryptionKey(KEY_A);
    const encrypted = await encryptToBytes(key, "body");
    const wrongIv = new Uint8Array(encrypted.iv);
    wrongIv[0] ^= 0xff;
    await expect(decryptFromBytes(key, { data: encrypted.data, iv: wrongIv })).rejects.toThrow(
      DecryptError,
    );
  });
});
