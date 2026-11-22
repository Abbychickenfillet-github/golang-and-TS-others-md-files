/**
 * sha256-steps.js：把 SHA-256 拆成「padding → 切塊 → 訊息排程 → 64 輪 → 加回狀態」每一步都看得到的版本
 * 給筆記第 4 篇的互動元件與 Node.js 驗證共用；瀏覽器載入後掛在 window.SHA256Steps
 */
(function (root) {
  'use strict';

  /**
   * 列出前 n 個質數（給常數 K 與初始狀態 H 用）
   * @param {number} n 要幾個
   * @returns {number[]} 質數陣列
   */
  function primes(n) {
    var out = [], x = 2;
    while (out.length < n) {
      var ok = true;
      for (var i = 0; i < out.length && out[i] * out[i] <= x; i++) if (x % out[i] === 0) { ok = false; break; }
      if (ok) out.push(x);
      x++;
    }
    return out;
  }

  /**
   * 取一個實數「小數部分」的前 32 bits（FIPS 180-4 定義 K 與 H 的方法）
   * @param {number} v 實數，例如 √2
   * @returns {number} 32-bit 無號整數
   */
  function frac32(v) { return Math.floor((v - Math.floor(v)) * 4294967296) >>> 0; }

  var P = primes(64);
  // K：前 64 個質數立方根的小數部分（每輪一個常數）
  var K = P.map(function (p) { return frac32(Math.cbrt(p)); });
  // H0：前 8 個質數平方根的小數部分（8 個狀態值的起點）
  var H0 = P.slice(0, 8).map(function (p) { return frac32(Math.sqrt(p)); });

  /** 32-bit 右旋：往右移 n 位，掉出去的位元接回左邊 */
  function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  /** 三個輸入、逐位元二選一：e 的位元是 1 就取 f，是 0 就取 g */
  function ch(e, f, g) { return ((e & f) ^ (~e & g)) >>> 0; }
  /** 三個輸入、逐位元多數決：三個裡有兩個以上是 1，結果就是 1 */
  function maj(a, b, c) { return ((a & b) ^ (a & c) ^ (b & c)) >>> 0; }
  /** 大寫 Σ0：給 a 用的三重旋轉混合 */
  function S0(a) { return (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0; }
  /** 大寫 Σ1：給 e 用的三重旋轉混合 */
  function S1(e) { return (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0; }
  /** 小寫 σ0、σ1：給訊息排程（把 16 個字擴成 64 個字）用 */
  function s0(x) { return (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0; }
  function s1(x) { return (rotr(x, 17) ^ rotr(x, 19) ^ (x >>> 10)) >>> 0; }

  /**
   * padding：補 0x80、補 0、最後 8 bytes 寫原文 bit 長度
   * @param {Uint8Array} msg 原文位元組
   * @returns {{bytes:Uint8Array, L:number, zeroBits:number}} 補完的位元組、原文 bit 長度、補了幾個 0 bit
   */
  function pad(msg) {
    var L = msg.length * 8;                                   // 原文長度（bits）
    var zeroBits = ((448 - (L + 1)) % 512 + 512) % 512;        // 補幾個 0：讓 L＋1＋k 除以 512 餘 448
    var total = (L + 1 + zeroBits + 64) / 8;                   // 總 bytes，一定是 64 的倍數
    var out = new Uint8Array(total);
    out.set(msg);
    out[msg.length] = 0x80;                                    // 1 個 bit 的 1，後面 7 個 0 剛好湊成 0x80
    var hi = Math.floor(L / 4294967296), lo = L >>> 0;         // 64-bit 長度拆成高低兩個 32-bit
    var dv = new DataView(out.buffer);
    dv.setUint32(total - 8, hi); dv.setUint32(total - 4, lo); // big-endian 寫在最後 8 bytes
    return { bytes: out, L: L, zeroBits: zeroBits };
  }

  /**
   * 處理一個 64-byte 區塊，記錄每一輪 a～h 的值
   * @param {Uint8Array} block 64 bytes
   * @param {number[]} H 進來時的 8 個狀態值
   * @returns {{W:number[], rounds:Object[], Hout:number[]}} 訊息排程、每輪紀錄、加回後的新狀態
   */
  function compress(block, H) {
    var dv = new DataView(block.buffer, block.byteOffset, 64), W = [];
    for (var t = 0; t < 16; t++) W[t] = dv.getUint32(t * 4);   // 前 16 個字直接取自區塊
    for (t = 16; t < 64; t++) W[t] = (s1(W[t - 2]) + W[t - 7] + s0(W[t - 15]) + W[t - 16]) >>> 0; // 後 48 個字由前面混出來
    var v = H.slice(), rounds = [{ t: -1, v: v.slice() }];     // v ＝ [a,b,c,d,e,f,g,h]
    for (t = 0; t < 64; t++) {
      var a = v[0], b = v[1], c = v[2], d = v[3], e = v[4], f = v[5], g = v[6], h = v[7];
      var p = { S1: S1(e), ch: ch(e, f, g), S0: S0(a), maj: maj(a, b, c), K: K[t], W: W[t] };
      var T1 = (h + p.S1 + p.ch + p.K + p.W) >>> 0;            // >>> 0 就是 mod 2^32：只留低 32 bits
      var T2 = (p.S0 + p.maj) >>> 0;
      v = [(T1 + T2) >>> 0, a, b, c, (d + T1) >>> 0, e, f, g]; // 只有 a、e 是新算的，其餘往後挪一格
      p.T1 = T1; p.T2 = T2; p.t = t; p.v = v.slice();
      rounds.push(p);
    }
    var Hout = H.map(function (x, i) { return (x + v[i]) >>> 0; }); // 跑完 64 輪，加回進來時的狀態
    return { W: W, rounds: rounds, Hout: Hout };
  }

  /**
   * 完整 SHA-256（用來和標準實作比對）
   * @param {Uint8Array} msg 原文位元組
   * @returns {{hex:string, padded:Object, blocks:Object[]}} 摘要與每一塊的過程
   */
  function sha256(msg) {
    var padded = pad(msg), H = H0.slice(), blocks = [];
    for (var off = 0; off < padded.bytes.length; off += 64) {
      var r = compress(padded.bytes.subarray(off, off + 64), H);
      blocks.push(r); H = r.Hout;
    }
    var hex = H.map(function (x) { return ('00000000' + x.toString(16)).slice(-8); }).join('');
    return { hex: hex, padded: padded, blocks: blocks };
  }

  var api = { K: K, H0: H0, pad: pad, compress: compress, sha256: sha256, rotr: rotr, ch: ch, maj: maj };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SHA256Steps = api;
})(typeof window !== 'undefined' ? window : globalThis);
