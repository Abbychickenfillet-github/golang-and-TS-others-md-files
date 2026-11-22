/**
 * HMAC 資料流動畫：一步一步看每個緩衝區的「輸入長度」與「輸出長度」。
 * 要回答的問題：HMAC 的輸入、輸出各是幾 bytes？64 與 32 各出現在哪裡？
 *   - 64 bytes ＝ SHA-256 的區塊大小，K'、ipad、opad、k_in、k_out 都是這個長度（金鑰那一側）
 *   - 32 bytes ＝ SHA-256 的摘要長度，inner 與最後的 HMAC 都是這個長度（輸出那一側）
 *   - 輸入長度不固定：secret 與 message 都可以任意長
 * 數字不是寫死的：用 WebCrypto 的 SHA-256 真的算一遍，最後再跟瀏覽器內建的 HMAC 比對。
 * 頁面需求（id 要一致）：
 *   #hmacFlow 外層容器；#hdfSecret、#hdfMsg 兩個輸入框；
 *   #hdfCtl 放控制鈕；#hdfRows 放長條圖；#hdfNote 放說明；#hdfSum 放摘要表；#hdfVerify 放比對結果。
 * 範本：Pinterest「comparison table design」那類「大數字當錨點、說明用小灰字」的版面，
 *       長條圖只用單一藍色相的深淺，輸出用綠色、最後的 HMAC 用強調色。
 */
(function () { // 立即執行函式，變數都關在裡面，不會汙染全域
  'use strict'; // 嚴格模式：變數名稱寫錯時直接報錯

  const root = document.getElementById('hmacFlow'); // 整個動畫的外層容器
  if (!root) return; // 頁面沒有這個容器就離開，別的頁面引入這支檔案也不會出錯

  const secretEl = document.getElementById('hdfSecret'); // secret 輸入框
  const msgEl = document.getElementById('hdfMsg'); // message 輸入框
  const ctlEl = document.getElementById('hdfCtl'); // 控制鈕容器
  const rowsEl = document.getElementById('hdfRows'); // 長條圖容器
  const noteEl = document.getElementById('hdfNote'); // 每一步的說明
  const sumEl = document.getElementById('hdfSum'); // 輸入輸出長度摘要表
  const verifyEl = document.getElementById('hdfVerify'); // 與內建 HMAC 的比對結果

  const B = 64; // SHA-256 的區塊大小（bytes）：512 bits
  const L = 32; // SHA-256 的摘要長度（bytes）：256 bits
  const enc = new TextEncoder(); // 字串 → UTF-8 位元組
  const hasCrypto = !!(window.crypto && window.crypto.subtle); // 不安全的環境（例如 file://）沒有 WebCrypto

  let step = 0; // 目前在第幾步（0 是只顯示輸入）
  let shown = 0; // 上一次畫面已經顯示的列數，用來判斷哪些列是新的、要做長條長出來的動畫
  let data = null; // 目前輸入算出來的全部數字
  let timer = null; // 自動播放的計時器
  let token = 0; // 每次重算加 1，舊的非同步結果回來時用它判斷是否過期

  /** 注入這個元件專用的樣式（hdf- 開頭，避免跟頁面其他樣式撞名），只注入一次 */
  function injectStyle() {
    if (document.getElementById('hdf-style')) return;
    const css = [
      '#hmacFlow .hdf-in{display:grid;gap:8px;margin-bottom:10px}',
      '#hmacFlow .hdf-in label{display:grid;grid-template-columns:5.5em minmax(0,1fr);gap:8px;align-items:center;font-size:.9rem}',
      '#hmacFlow .hdf-in input{width:100%;padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:13px ui-monospace,Consolas,monospace}',
      '#hmacFlow .hdf-ctl{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}',
      '#hmacFlow .hdf-ctl button{background:var(--card);border:1px solid var(--line);border-radius:9px;padding:5px 12px;font-size:.85rem;cursor:pointer;color:var(--ink);font-family:inherit}',
      '#hmacFlow .hdf-ctl button.on{background:var(--accent);color:#fff;border-color:var(--accent)}',
      '#hmacFlow .hdf-row{margin:10px 0}',
      '#hmacFlow .hdf-lab{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;font-size:.88rem;margin-bottom:3px}',
      '#hmacFlow .hdf-lab b{font-family:ui-monospace,Consolas,monospace}',
      // 大數字當錨點：這一列的總長度
      '#hmacFlow .hdf-tag{font-size:.78rem;padding:1px 8px;border-radius:99px;border:1px solid var(--line);color:var(--muted)}',
      '#hmacFlow .hdf-tag.in{background:oklch(0.95 0.04 240);color:oklch(0.35 0.08 240)}',
      '#hmacFlow .hdf-tag.out{background:oklch(0.94 0.08 150);color:oklch(0.32 0.09 150)}',
      '#hmacFlow .hdf-bar{display:flex;height:30px;border:1px solid var(--line);border-radius:6px;overflow:hidden;background:var(--card)}',
      '#hmacFlow .hdf-seg{flex:none;display:flex;align-items:center;justify-content:center;font:600 12px ui-monospace,Consolas,monospace;white-space:nowrap;overflow:hidden;transition:width .6s ease;color:oklch(0.25 0.03 240)}',
      '#hmacFlow .hdf-seg.key{background:oklch(0.62 0.10 240);color:#fff}',
      '#hmacFlow .hdf-seg.zero{background:oklch(0.93 0.02 240)}',
      '#hmacFlow .hdf-seg.xor{background:oklch(0.80 0.08 240)}',
      '#hmacFlow .hdf-seg.msg{background:oklch(0.90 0.12 95)}',
      '#hmacFlow .hdf-seg.out{background:oklch(0.80 0.12 150)}',
      '#hmacFlow .hdf-seg.mac{background:var(--accent);color:#fff}',
      '#hmacFlow .hdf-hex{margin-top:3px;font:11px ui-monospace,Consolas,monospace;color:var(--muted);word-break:break-all}',
      // SHA-256 箭頭列：上一列的輸入 → 下一列的輸出
      '#hmacFlow .hdf-sha{margin:6px 0;padding:6px 12px;border-left:3px solid var(--accent);background:var(--accent-soft);font-size:.88rem;border-radius:0 7px 7px 0}',
      '#hmacFlow .hdf-note{margin:12px 0;padding:10px 14px;background:var(--accent-soft);border-left:3px solid var(--accent);border-radius:0 8px 8px 0;font-size:.92rem;min-height:3em}',
      '#hmacFlow .hdf-sum{width:100%;border-collapse:collapse;font-size:.88rem;margin:10px 0}',
      '#hmacFlow .hdf-sum th,#hmacFlow .hdf-sum td{border:1px solid var(--line);padding:6px 10px;text-align:left}',
      '#hmacFlow .hdf-sum td.big{font:700 1.05rem ui-monospace,Consolas,monospace}',
      '#hmacFlow .hdf-verify{font-size:.88rem;color:var(--muted)}',
      '@media (prefers-reduced-motion:reduce){#hmacFlow .hdf-seg{transition:none}}'
    ].join('\n');
    const el = document.createElement('style');
    el.id = 'hdf-style';
    el.textContent = css;
    document.head.appendChild(el);
  }

  /**
   * 對一段位元組做 SHA-256
   * @param {Uint8Array} bytes 要雜湊的資料
   * @returns {Promise<Uint8Array>} 32 bytes 的摘要
   */
  async function sha256(bytes) {
    return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  }

  /**
   * 把 64 bytes 的 K' 與一個重複 64 次的 pad 常數逐 byte XOR
   * @param {Uint8Array} k 64 bytes 的 K'
   * @param {number} pad 常數：ipad 是 0x36、opad 是 0x5c
   * @returns {Uint8Array} 64 bytes 的 XOR 結果
   */
  function xorPad(k, pad) {
    const out = new Uint8Array(B);
    for (let i = 0; i < B; i++) out[i] = k[i] ^ pad; // ^ 是逐位元 XOR
    return out;
  }

  /**
   * 把兩段位元組接起來（串接 ‖）
   * @param {Uint8Array} a 前半段
   * @param {Uint8Array} b 後半段
   * @returns {Uint8Array} a 接 b
   */
  function concat(a, b) {
    const out = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
  }

  /**
   * 位元組轉 16 進位字串
   * @param {Uint8Array} u8 位元組
   * @returns {string} 例如 'a1b2…'
   */
  function hex(u8) {
    return Array.from(u8, (x) => x.toString(16).padStart(2, '0')).join('');
  }

  /**
   * SHA-256 內部 padding 後的總長度：先補 1 byte 的 0x80 與 8 bytes 的長度欄位，再進位到 64 的倍數
   * @param {number} n 輸入長度（bytes）
   * @returns {number} 補完後的長度
   */
  function paddedLen(n) {
    return Math.ceil((n + 9) / B) * B;
  }

  /**
   * 用瀏覽器內建的 HMAC 算一次，拿來跟手算的結果比對
   * @param {Uint8Array} secret 金鑰
   * @param {Uint8Array} msg 訊息
   * @returns {Promise<Uint8Array|null>} 32 bytes；金鑰是空的無法匯入時回傳 null
   */
  async function nativeHmac(secret, msg) {
    try {
      const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      return new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
    } catch (e) {
      return null; // 長度 0 的金鑰不能匯入，不是手算的問題
    }
  }

  /**
   * 依目前輸入框的內容，把 HMAC 的每個中間值都算出來
   * @returns {Promise<Object>} 包含各緩衝區長度與內容的物件
   */
  async function compute() {
    const secret = enc.encode(secretEl.value);
    const msg = enc.encode(msgEl.value);
    let keyPart = secret; // 放進 K' 前面的那一段
    let hashedKey = false; // secret 超過 64 bytes 時，先 SHA-256 縮成 32 bytes
    if (secret.length > B) {
      keyPart = hasCrypto ? await sha256(secret) : new Uint8Array(L);
      hashedKey = true;
    }
    const kPad = new Uint8Array(B); // K'：右邊自動是 0x00，等於補 0
    kPad.set(keyPart);
    const kIn = xorPad(kPad, 0x36);
    const kOut = xorPad(kPad, 0x5c);
    let inner = new Uint8Array(L);
    let mac = new Uint8Array(L);
    let native = null;
    if (hasCrypto) {
      inner = await sha256(concat(kIn, msg)); // 第 1 次 SHA-256
      mac = await sha256(concat(kOut, inner)); // 第 2 次 SHA-256
      native = await nativeHmac(secret, msg);
    }
    return { secretLen: secret.length, msgLen: msg.length, keyLen: keyPart.length, hashedKey, inner, mac, native };
  }

  /**
   * 依步驟組出要畫的列
   * @param {Object} d compute() 的結果
   * @param {number} s 目前步驟（0～5）
   * @returns {Array<Object>} 每列：{ kind, label, tag, segs, hex, text }
   */
  function buildRows(d, s) {
    const rows = [];
    const innerIn = B + d.msgLen; // 內層 SHA-256 的輸入長度
    const outerIn = B + L; // 外層 SHA-256 的輸入長度
    if (s >= 1) {
      rows.push({ kind: 'bar', label: "K'：secret 補 0x00 到 64 bytes", tag: ['in', "K' 64 bytes"], total: B, segs: [
        { len: d.keyLen, cls: 'key', text: d.hashedKey ? 'SHA-256(secret) ' + d.keyLen : 'secret ' + d.keyLen },
        { len: B - d.keyLen, cls: 'zero', text: '補 0x00 × ' + (B - d.keyLen) }
      ] });
    }
    if (s >= 2) {
      rows.push({ kind: 'bar', label: "k_in ＝ K' ⊕ ipad（0x36 × 64）", tag: ['in', 'k_in 64 bytes'], total: B, segs: [{ len: B, cls: 'xor', text: 'k_in 64' }] });
    }
    if (s >= 3) {
      rows.push({ kind: 'bar', label: '內層 SHA-256 的輸入 ＝ k_in ‖ message', tag: ['in', 'INPUT ' + innerIn + ' bytes'], total: innerIn, segs: [
        { len: B, cls: 'xor', text: 'k_in 64' }, { len: d.msgLen, cls: 'msg', text: 'message ' + d.msgLen }
      ] });
      rows.push({ kind: 'sha', text: '第 1 次 SHA-256：輸入 ' + innerIn + ' bytes（內部 padding 補到 ' + paddedLen(innerIn) + ' bytes ＝ ' + paddedLen(innerIn) / B + ' 個區塊）→ 輸出固定 ' + L + ' bytes' });
      rows.push({ kind: 'bar', label: 'inner（內層結果）', tag: ['out', 'OUTPUT 32 bytes'], total: L, segs: [{ len: L, cls: 'out', text: 'inner 32' }], hex: hasCrypto ? hex(d.inner) : '' });
    }
    if (s >= 4) {
      rows.push({ kind: 'bar', label: "k_out ＝ K' ⊕ opad（0x5C × 64）", tag: ['in', 'k_out 64 bytes'], total: B, segs: [{ len: B, cls: 'xor', text: 'k_out 64' }] });
    }
    if (s >= 5) {
      rows.push({ kind: 'bar', label: '外層 SHA-256 的輸入 ＝ k_out ‖ inner', tag: ['in', 'INPUT ' + outerIn + ' bytes'], total: outerIn, segs: [
        { len: B, cls: 'xor', text: 'k_out 64' }, { len: L, cls: 'out', text: 'inner 32' }
      ] });
      rows.push({ kind: 'sha', text: '第 2 次 SHA-256：輸入 ' + outerIn + ' bytes（內部 padding 補到 ' + paddedLen(outerIn) + ' bytes ＝ ' + paddedLen(outerIn) / B + ' 個區塊）→ 輸出固定 ' + L + ' bytes' });
      rows.push({ kind: 'bar', label: 'HMAC（最後的輸出，HS256 的 signature）', tag: ['out', 'OUTPUT 32 bytes'], total: L, segs: [{ len: L, cls: 'mac', text: 'HMAC 32' }], hex: hasCrypto ? hex(d.mac) : '' });
    }
    return rows;
  }

  /**
   * 每一步的說明文字
   * @param {Object} d compute() 的結果
   * @param {number} s 目前步驟
   * @returns {string} 說明
   */
  function noteFor(d, s) {
    const notes = [
      'HMAC 的輸入：secret（' + d.secretLen + ' bytes）與 message（' + d.msgLen + ' bytes），兩者長度都不限；輸出：固定 32 bytes。按「下一步」看中間發生什麼。',
      "步驟 1：secret 補 0x00 到 64 bytes 成為 K'。64 是 SHA-256 的區塊大小，" + (d.hashedKey ? 'secret 超過 64 bytes，所以先 SHA-256 縮成 32 bytes 再補 0。' : '這裡 secret 只有 ' + d.secretLen + ' bytes，補 ' + (B - d.keyLen) + ' 個 0x00。'),
      "步驟 2：k_in ＝ K' ⊕ ipad，兩個 64 bytes 逐 byte XOR，結果還是 64 bytes。XOR 不改變長度。",
      '步驟 3：串接 k_in 與 message 後丟進 SHA-256。輸入是 64 + ' + d.msgLen + ' ＝ ' + (B + d.msgLen) + ' bytes（長度跟著 message 變），輸出一定是 32 bytes。',
      "步驟 4：k_out ＝ K' ⊕ opad，同樣是 64 bytes。",
      '步驟 5：串接 k_out 與 inner（64 + 32 ＝ 96 bytes）丟進第 2 次 SHA-256，輸出 32 bytes，這就是 HMAC-SHA256 的結果。64 只出現在金鑰那一側，輸出一直是 32。'
    ];
    return notes[s];
  }

  /** 依資料與步驟畫出整個畫面：控制鈕、長條圖、說明、摘要表、比對結果 */
  function render() {
    if (!data) return;
    const rows = buildRows(data, step);
    // 長條圖的比例尺：以最長的那一列為 100%，這樣每一列的長度可以直接互相比較
    const maxTotal = Math.max(B + data.msgLen, B + L, B);
    rowsEl.textContent = '';
    rows.forEach((r, i) => {
      if (r.kind === 'sha') {
        const sha = document.createElement('div');
        sha.className = 'hdf-sha';
        sha.textContent = r.text;
        rowsEl.appendChild(sha);
        return;
      }
      const row = document.createElement('div');
      row.className = 'hdf-row';
      const lab = document.createElement('div');
      lab.className = 'hdf-lab';
      const b = document.createElement('b');
      b.textContent = r.label;
      const tag = document.createElement('span');
      tag.className = 'hdf-tag ' + r.tag[0];
      tag.textContent = r.tag[1];
      lab.appendChild(b);
      lab.appendChild(tag);
      const bar = document.createElement('div');
      bar.className = 'hdf-bar';
      bar.style.width = (r.total / maxTotal * 100) + '%'; // 整條長度依比例縮放
      const isNew = i >= shown; // 這一列是剛長出來的，才做長出來的動畫
      r.segs.forEach((sg) => {
        if (sg.len <= 0) return; // 長度 0 的片段（例如 message 是空的）不畫
        const el = document.createElement('div');
        el.className = 'hdf-seg ' + sg.cls;
        const pct = sg.len / r.total * 100; // 這一段占這一條的百分比
        el.textContent = pct >= 18 ? sg.text : String(sg.len); // 太窄的片段只寫數字
        el.style.width = isNew ? '0%' : pct + '%';
        bar.appendChild(el);
        if (isNew) requestAnimationFrame(() => requestAnimationFrame(() => { el.style.width = pct + '%'; }));
      });
      row.appendChild(lab);
      row.appendChild(bar);
      if (r.hex) {
        const h = document.createElement('div');
        h.className = 'hdf-hex';
        h.textContent = r.hex;
        row.appendChild(h);
      }
      rowsEl.appendChild(row);
    });
    shown = rows.length;
    noteEl.textContent = noteFor(data, step);

    // 摘要表：輸入長度與輸出長度並排，直接回答「輸入 32、輸出 64？」
    sumEl.innerHTML = '<table class="hdf-sum" data-no-compare><thead><tr><th>哪一段</th><th>輸入長度</th><th>輸出長度</th></tr></thead><tbody>' +
      '<tr><th scope="row">HMAC-SHA256 整體</th><td>secret 任意 ＋ message 任意</td><td class="big">32 bytes</td></tr>' +
      '<tr><th scope="row">第 1 次 SHA-256（內層）</th><td class="big">64 + ' + data.msgLen + ' ＝ ' + (B + data.msgLen) + ' bytes</td><td class="big">32 bytes</td></tr>' +
      '<tr><th scope="row">第 2 次 SHA-256（外層）</th><td class="big">64 + 32 ＝ 96 bytes</td><td class="big">32 bytes</td></tr>' +
      '</tbody></table>';

    // 控制鈕：選步驟與自動播放
    ctlEl.textContent = '';
    const labels = ['0 輸入', "1 K'", '2 k_in', '3 inner', '4 k_out', '5 HMAC'];
    labels.forEach((t, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = t;
      if (i === step) btn.className = 'on';
      btn.addEventListener('click', () => { stop(); step = i; render(); });
      ctlEl.appendChild(btn);
    });
    const play = document.createElement('button');
    play.type = 'button';
    play.textContent = timer ? '停止' : '自動播放';
    play.addEventListener('click', () => { timer ? stop() : start(); });
    ctlEl.appendChild(play);

    // 最後一步才比對：手算結果與瀏覽器內建 HMAC 是否相同
    if (!hasCrypto) {
      verifyEl.textContent = '這個環境沒有 WebCrypto（不是 https 或 localhost），只顯示長度，不顯示實際數值。';
    } else if (step === 5) {
      verifyEl.textContent = data.native
        ? (hex(data.native) === hex(data.mac) ? '手算結果與瀏覽器內建的 HMAC-SHA256 完全相同 ✓' : '⚠️ 與瀏覽器內建結果不同')
        : 'secret 是空的，瀏覽器內建 HMAC 不接受空金鑰，無法比對。';
    } else {
      verifyEl.textContent = '';
    }
  }

  /** 自動播放：每 1.8 秒往下一步，到第 5 步停止 */
  function start() {
    stop();
    if (step >= 5) { step = 0; shown = 0; }
    timer = setInterval(() => {
      if (step >= 5) { stop(); render(); return; }
      step += 1;
      render();
    }, 1800);
    render();
  }

  /** 停止自動播放 */
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  /** 輸入框改變：重算全部數字，並把畫面重畫（舊的非同步結果會被丟掉） */
  async function update() {
    const my = ++token;
    const d = await compute();
    if (my !== token) return; // 這次計算過期了（使用者又改了輸入）
    data = d;
    shown = 0; // 輸入變了，所有列重新長出來
    render();
  }

  injectStyle();
  secretEl.addEventListener('input', () => { stop(); update(); });
  msgEl.addEventListener('input', () => { stop(); update(); });
  update();
})();
