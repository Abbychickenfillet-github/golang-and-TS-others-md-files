/**
 * curve25519-demo.mjs
 * 示範 25519 家族在真實後端會用到的三件事：
 *   1. 算出質數 p = 2^255 − 19，確認它剛好 255 bits、可以放進 32 bytes
 *   2. Ed25519：用私鑰簽章、用公鑰驗章（JWT、SSH 金鑰用的就是它）
 *   3. X25519：兩方各自用「自己的私鑰 + 對方的公鑰」算出同一把共同秘密（TLS 1.3、WireGuard 用的就是它）
 * 執行方式：node curve25519-demo.mjs（Node.js 18 以上，只用內建的 node:crypto，不需要安裝套件）
 */

// node:crypto 是 Node.js 內建的密碼學模組；以下各函式的用途寫在用到的地方
import { generateKeyPairSync, sign, verify, diffieHellman } from 'node:crypto'

/**
 * 印出 p = 2^255 − 19 的各種長相
 * @returns {bigint} p 本身，給後面的步驟沿用
 */
function showPrime() {
  // BigInt 才能精確表示 77 位數的整數；一般 Number 只有 53 bits 精度，會算錯
  const p = 2n ** 255n - 19n
  console.log('1) p = 2^255 − 19')
  console.log('   十進位：', p.toString()) // 77 位數
  console.log('   十六進位：', p.toString(16)) // 7fff…ffed：最高位是 7（0111），最後兩位 ed＝0x100−0x13，也就是 −19
  console.log('   位元數：', p.toString(2).length, 'bits') // 255：比 256 少 1 bit，所以 32 bytes 裝得下而且最高 bit 永遠是 0
  return p
}

/**
 * Ed25519：簽章與驗章
 * @returns {void}
 */
function demoEd25519() {
  // 產生一組 Ed25519 金鑰對；私鑰 32 bytes、公鑰 32 bytes
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const message = Buffer.from('{"sub":"42"}') // 要被簽的內容，JWT 的話就是 header.payload 那串字

  // Ed25519 內部固定用 SHA-512，所以第一個參數（雜湊演算法）傳 null，不能自己指定
  const signature = sign(null, message, privateKey)
  console.log('\n2) Ed25519 簽章長度：', signature.length, 'bytes') // 64 bytes：R（32）＋ S（32）

  // 用公鑰驗章：內容一字不差才會回傳 true
  console.log('   驗章（原文）：', verify(null, message, publicKey, signature))
  console.log('   驗章（改一個字）：', verify(null, Buffer.from('{"sub":"43"}'), publicKey, signature))

  // 匯出成 JWK，看 crv 欄位：kty 是 OKP（Octet Key Pair），x 是 32 bytes 公鑰的 Base64url
  console.log('   公鑰 JWK：', publicKey.export({ format: 'jwk' }))
}

/**
 * X25519：兩方算出同一把共同秘密（Diffie–Hellman 金鑰協商）
 * @returns {void}
 */
function demoX25519() {
  const alice = generateKeyPairSync('x25519') // Alice 的金鑰對
  const bob = generateKeyPairSync('x25519') // Bob 的金鑰對

  // Alice 用「自己的私鑰 + Bob 的公鑰」算；Bob 用「自己的私鑰 + Alice 的公鑰」算
  const s1 = diffieHellman({ privateKey: alice.privateKey, publicKey: bob.publicKey })
  const s2 = diffieHellman({ privateKey: bob.privateKey, publicKey: alice.publicKey })

  console.log('\n3) X25519 共同秘密長度：', s1.length, 'bytes') // 32 bytes
  console.log('   兩邊算出來一樣嗎：', s1.equals(s2)) // true：公鑰在網路上傳，秘密本身從頭到尾沒有傳
  console.log('   公鑰 JWK：', alice.publicKey.export({ format: 'jwk' })) // crv 是 X25519，不是 Ed25519
}

showPrime()
demoEd25519()
demoX25519()
