/**
 * gen-ed25519-env-key.mjs：產生一組 Ed25519 金鑰，輸出成可以直接貼進 .env 的兩行
 * 執行：node gen-ed25519-env-key.mjs
 * 只用 Node.js 內建的 node:crypto，不需要安裝套件
 * 產生的私鑰只貼進 .env（或 Secret Manager），不要 commit 進 Git
 */
import { generateKeyPairSync } from 'node:crypto'

/**
 * 把多行 PEM 壓成一行，換行改寫成 \n 兩個字元；Next.js 的 .env 用雙引號其實可以多行，壓成一行是為了相容 Vercel 後台、Docker --env-file 這類只收單行的地方
 * @param {string} pem 多行 PEM 字串（-----BEGIN ...----- 開頭）
 * @returns {string} 單行字串
 */
function toEnvLine(pem) {
  return pem.trim().replace(/\n/g, '\\n') // 真正的換行 → 字面上的 \n
}

/**
 * 產生 Ed25519 金鑰對並印出 .env 內容
 * @returns {void}
 */
function main() {
  // generateKeyPairSync('ed25519')：內部向作業系統要 32 bytes 安全亂數當私鑰，再算出公鑰
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')

  // 私鑰匯出成 PKCS#8 的 PEM（-----BEGIN PRIVATE KEY-----），jose 的 importPKCS8 吃這種格式
  const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' })
  // 公鑰匯出成 SPKI 的 PEM（-----BEGIN PUBLIC KEY-----），給驗章的服務用，可以公開
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' })

  console.log('# 貼進 .env（私鑰只放簽發 token 的後端）')
  console.log(`JWT_PRIVATE_KEY="${toEnvLine(privatePem)}"`)
  console.log(`JWT_PUBLIC_KEY="${toEnvLine(publicPem)}"`)
}

main()
