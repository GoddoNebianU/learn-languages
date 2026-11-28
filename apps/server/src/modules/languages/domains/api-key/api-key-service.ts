import { randomBytes, createHash } from "crypto";

const KEY_PREFIX = "ll_";

/** 生成新的 API 密钥。返回明文（仅向用户展示一次）+ hash + 用于存储的前缀。 */
export function generateApiKey(): {
  plaintext: string;
  keyHash: string;
  keyPrefix: string;
} {
  const random = randomBytes(16).toString("hex");
  const plaintext = `${KEY_PREFIX}${random}`;
  return {
    plaintext,
    keyHash: hashApiKey(plaintext),
    keyPrefix: plaintext.slice(0, 10),
  };
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}
