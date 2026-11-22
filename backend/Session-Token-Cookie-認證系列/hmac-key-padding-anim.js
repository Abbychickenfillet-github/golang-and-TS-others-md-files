/**
 * HMAC 金鑰補齊動畫：secret → K'（補零到 64 bytes）→ ⊕ opad／ipad → k_out／k_in → 接上 inner 進 SHA-256
 * 用途：解釋「為什麼 k_out 是 64 bytes」——因為 secret 先被補成一個 SHA-256 區塊（block）那麼長
 * 規格：RFC 2104 §2（金鑰比 B＝64 bytes 長就先雜湊，短就在右邊補 0x00 到 B bytes）
 * 頁面需求：一個 id="kpad" 的容器，裡面要有
 *   #kpadIn（輸入 secret 的 input）、#kpadCtl（放按鈕）、#kpadMsg（說明框）、
 *   #kpadK、#kpadPad、#kpadOut（三組 64 格的格子）、#kpadPadName、#kpadOutName（列名稱）、#kpadBlocks（步驟 5 的區塊條）
 */
(function () { // 立即執行函式，變數關在裡面，不汙染全域
  'use strict'; // 嚴格模式：變數名稱打錯會直接報錯
  const root = document.getElementById('kpad'); // 動畫的外框
  if (!root) return; // 別的頁面引入這支檔案也不會出錯

  const B = 64; // SHA-256 的區塊大小（block size）：壓縮函式一次吃 64 bytes
  const $ = (id) => document.getElementById(id); // 少打幾個字的小工具
  const input = $('kpadIn'), ctl = $('kpadCtl'), msg = $('kpadMsg'); // 輸入框、按鈕區、說明框
  const gK = $('kpadK'), gP = $('kpadPad'), gO = $('kpadOut'), bars = $('kpadBlocks'); // 三組格子與區塊條
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; // 使用者若關掉動態效果，就直接顯示結果

  let mode = 'opad'; // 目前示範外層（opad，0x5C）還是內層（ipad，0x36）
  let kBytes = []; // K'：補到 64 bytes 之後的金鑰
  let rawLen = 0; // 使用者輸入的 secret 原本有幾 bytes
  let hashed = false; // 是否因為超過 64 bytes 而先雜湊過
  let step = 0; // 目前停在第幾步（0＝還沒開始）
  let timers = []; // 進行中的計時器，切換步驟時要全部清掉，避免舊動畫繼續跑

  /**
   * 把一個 byte 轉成兩位數的 16 進位字串
   * @param {number} b 0～255 的整數
   * @returns {string} 例如 0x5c → "5C"
   */
  const hex = (b) => b.toString(16).toUpperCase().padStart(2, '0'); // padStart 補前導 0，讓 0x05 顯示成 05

  /**
   * 在容器裡建出 64 個空格子
   * @param {HTMLElement} g 格子容器
   */
  function build(g) {
    g.innerHTML = ''; // 先清空
    for (let i = 0; i < B; i++) { // 固定 64 格＝一個區塊
      const c = document.createElement('span'); // 一格代表 1 byte
      c.className = 'kp-cell';
      c.dataset.i = i; // 記住自己是第幾個 byte，滑鼠移上去時用來查對應的三格
      g.appendChild(c);
    }
  }
  [gK, gP, gO].forEach(build); // 三列各建 64 格

  /**
   * 依輸入的 secret 算出 K'（RFC 2104 §2 的規則）
   * @returns {Promise<void>} 算完後更新 kBytes、rawLen、hashed
   */
  async function computeK() {
    let bytes = Array.from(new TextEncoder().encode(input.value)); // 跟 jose 一樣用 UTF-8 把字串轉成 bytes
    rawLen = bytes.length; // 記下原始長度，說明框要用
    hashed = false;
    if (bytes.length > B) { // 規格：比區塊長的金鑰要先雜湊成 32 bytes
      if (!(crypto && crypto.subtle)) { msg.innerHTML = '這個瀏覽器環境不能用 crypto.subtle，請把 secret 改短到 64 bytes 以內。'; return; }
      const d = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)); // 先 SHA-256 一次
      bytes = Array.from(new Uint8Array(d)); // 變成 32 bytes
      hashed = true;
    }
    kBytes = bytes.concat(new Array(B - bytes.length).fill(0)); // 右邊補 0x00 補到剛好 64 bytes
  }

  const padByte = () => (mode === 'opad' ? 0x5c : 0x36); // 目前用的常數：opad 是 0x5C，ipad 是 0x36
  const outName = () => (mode === 'opad' ? 'k_out' : 'k_in'); // 結果的名字跟著模式變

  /** 清掉所有計時器，並把三列格子還原成空白 */
  function reset() {
    timers.forEach(clearTimeout); timers = []; // 停掉上一次還沒跑完的動畫
    [gK, gP, gO].forEach((g) => g.querySelectorAll('.kp-cell').forEach((c) => { c.className = 'kp-cell'; c.textContent = ''; }));
    bars.innerHTML = ''; bars.hidden = true; // 步驟 5 的區塊條先藏起來
    $('kpadHover').textContent = ''; // 換步驟或改 secret 時，舊的算式提示清掉
    root.querySelectorAll('.kp-row').forEach((r) => r.classList.remove('dim')); // 列的淡化效果重置
    $('kpadPadName').textContent = mode + '（0x' + hex(padByte()) + ' 重複 64 次）';
    $('kpadOutName').textContent = outName() + ' ＝ K\' ⊕ ' + mode;
  }

  /**
   * 排一個延遲執行的工作；使用者關掉動態效果時延遲改成 0
   * @param {Function} fn 要做的事
   * @param {number} ms 延遲毫秒數
   */
  const later = (fn, ms) => timers.push(setTimeout(fn, reduce ? 0 : ms));

  /** 把格子填上 K' 的第 i 個 byte，並依「原本的 secret」或「補的 0」上不同深淺 */
  function fillK(i) {
    const c = gK.children[i];
    c.textContent = hex(kBytes[i]);
    c.classList.add(i < (hashed ? 32 : rawLen) ? 'kp-key' : 'kp-zero'); // 原始金鑰用深色，補的 0x00 用淺色
  }

  const lenText = () => hashed
    ? '你的 secret 有 <b>' + rawLen + ' bytes</b>，超過 64 bytes，所以先 SHA-256 成 <b>32 bytes</b>（深色格）。'
    : '你的 secret 是 <b>' + rawLen + ' bytes</b>（深色格），還沒滿一個區塊。';

  /** 五個步驟：每一步先畫出前面步驟的結果，再播放這一步的動畫 */
  const STEPS = [
    { tab: '1 secret', run() {
      const n = hashed ? 32 : rawLen; // 要先顯示的格數
      for (let i = 0; i < n; i++) later(() => fillK(i), i * 25);
      dimRows([gP, gO]); // 還沒輪到的兩列淡化
      say('步驟 1　' + lenText() + '<br>但 XOR 是「一個 byte 對一個 byte」，兩邊長度要一樣，而 ' + mode + ' 是 64 bytes，所以 secret 不能直接拿去 XOR。');
    } },
    { tab: '2 補零成 K\'', run() {
      const n = hashed ? 32 : rawLen;
      for (let i = 0; i < n; i++) fillK(i); // 上一步的結果直接畫出來
      for (let i = n; i < B; i++) later(() => fillK(i), (i - n) * 20); // 再一格一格補 0x00
      dimRows([gP, gO]);
      say('步驟 2　在右邊補 <b>' + (B - n) + ' 個 0x00</b>（淺色格），補到剛好 <b>64 bytes</b>，這個補好的金鑰叫 <b>K\'</b>。<br>64 是 SHA-256 的區塊大小（block size），所以 K\' 剛好占滿一個區塊。');
    } },
    { tab: '3 ' + 'pad 常數', run() {
      for (let i = 0; i < B; i++) fillK(i);
      for (let i = 0; i < B; i++) later(() => { const c = gP.children[i]; c.textContent = hex(padByte()); c.classList.add('kp-pad'); }, i * 12);
      dimRows([gO]);
      say('步驟 3　' + mode + ' 是公開的固定常數：<b>0x' + hex(padByte()) + ' 重複 64 次</b>，長度本來就是 64 bytes，跟 K\' 一格對一格。');
    } },
    { tab: '4 逐格 XOR', run() {
      for (let i = 0; i < B; i++) { fillK(i); gP.children[i].textContent = hex(padByte()); gP.children[i].classList.add('kp-pad'); }
      for (let i = 0; i < B; i++) later(() => { // 逐格掃過去：同一欄的三格一起亮
        [gK, gP, gO].forEach((g) => g.querySelectorAll('.kp-scan').forEach((c) => c.classList.remove('kp-scan')));
        [gK, gP, gO].forEach((g) => g.children[i].classList.add('kp-scan'));
        const o = gO.children[i]; o.textContent = hex(kBytes[i] ^ padByte()); o.classList.add('kp-out'); // ^ 是 JS 的 XOR 運算子
        if (i === B - 1) later(() => gO.querySelectorAll('.kp-scan').forEach((c) => c.classList.remove('kp-scan')), 300);
      }, i * 45);
      const k0 = kBytes[0], p = padByte();
      say('步驟 4　第 1 格：0x' + hex(k0) + ' ⊕ 0x' + hex(p) + ' ＝ 0x' + hex(k0 ^ p) + '，一路做到第 64 格，所以 <b>' + outName() + ' 也是 64 bytes</b>。<br>補 0 的格子：0x00 ⊕ 0x' + hex(p) + ' ＝ 0x' + hex(p) + '，所以 ' + outName() + ' 後半段整排都是 ' + hex(p) + '。滑鼠移到任一格可看該欄的算式。');
    } },
    { tab: '5 進 SHA-256', run() {
      for (let i = 0; i < B; i++) { fillK(i); gP.children[i].textContent = hex(padByte()); gP.children[i].classList.add('kp-pad'); const o = gO.children[i]; o.textContent = hex(kBytes[i] ^ padByte()); o.classList.add('kp-out'); }
      const second = mode === 'opad' ? 'inner（內層摘要）' : 'message'; // 外層接 inner，內層接 message
      const secondLen = mode === 'opad' ? 32 : null; // inner 一定 32 bytes；message 長度不固定
      bars.hidden = false;
      bars.innerHTML = mode === 'opad'
        ? '<div class="kp-block"><span class="kp-bl">區塊 1（64 bytes）</span><span class="kp-seg kp-out" style="flex:64">k_out　64 bytes</span></div>' +
          '<div class="kp-block"><span class="kp-bl">區塊 2（64 bytes）</span><span class="kp-seg kp-msg" style="flex:32">inner　32 bytes</span><span class="kp-seg kp-80" style="flex:1">80</span><span class="kp-seg kp-zero" style="flex:23">0x00 × 23</span><span class="kp-seg kp-len" style="flex:8">長度 768 bits</span></div>'
        : '<div class="kp-block"><span class="kp-bl">區塊 1（64 bytes）</span><span class="kp-seg kp-out" style="flex:64">k_in　64 bytes</span></div>' +
          '<div class="kp-block"><span class="kp-bl">區塊 2 起</span><span class="kp-seg kp-msg" style="flex:40">message（header.payload，長度不固定）</span><span class="kp-seg kp-80" style="flex:2">80</span><span class="kp-seg kp-zero" style="flex:14">0x00…</span><span class="kp-seg kp-len" style="flex:8">長度</span></div>';
      say('步驟 5　' + outName() + ' 接上 ' + second + ' 一起交給 SHA-256。因為 ' + outName() + ' 剛好 64 bytes，<b>第 1 個區塊整塊都是金鑰材料</b>，' + second + ' 從第 2 個區塊開頭開始。' +
        (secondLen ? '<br>64 ＋ 32 ＝ 96 bytes，SHA-256 自己再做一次訊息 padding（0x80、補 0、最後寫長度）補成 128 bytes，跟 <a href="#sha-padding">padding：把輸入補成 64 bytes 的整數倍</a> 是同一套規則。' : '<br>message 後面的 0x80、補 0、長度，是 SHA-256 自己的訊息 padding，規則見 <a href="#sha-padding">padding 小節</a>。'));
    } }
  ];

  /**
   * 把還沒輪到的列淡化
   * @param {HTMLElement[]} gs 要淡化的格子容器
   */
  function dimRows(gs) { gs.forEach((g) => g.closest('.kp-row').classList.add('dim')); }

  /**
   * 更新說明框
   * @param {string} html 說明文字（可含粗體）
   */
  function say(html) { msg.innerHTML = html; }

  /**
   * 跳到第 n 步：重算 K'、還原畫面、播放該步動畫、更新按鈕狀態
   * @param {number} n 1～5
   */
  async function go(n) {
    step = n;
    await computeK(); // 每次都重算，使用者改了 secret 也會跟著變
    reset();
    STEPS[n - 1].run();
    ctl.querySelectorAll('button[data-step]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.step === n))); // 目前步驟的按鈕亮起
  }

  STEPS.forEach((s, i) => { // 產生五顆步驟按鈕
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = s.tab; b.dataset.step = i + 1;
    b.addEventListener('click', () => go(i + 1));
    ctl.appendChild(b);
  });

  const play = document.createElement('button'); // 自動播放：每 4.5 秒換下一步
  play.type = 'button'; play.textContent = '▶ 自動播放';
  play.addEventListener('click', () => {
    let n = 1; go(n);
    const tick = () => { if (step !== n) return; if (n < STEPS.length) { n++; go(n); timers.push(setTimeout(tick, 4500)); } }; // 使用者中途手動點別的步驟就停止
    timers.push(setTimeout(tick, 4500));
  });
  ctl.appendChild(play);

  const sw = document.createElement('button'); // 切換 opad／ipad
  sw.type = 'button'; sw.textContent = '切換 ipad／opad';
  sw.addEventListener('click', () => { mode = mode === 'opad' ? 'ipad' : 'opad'; go(step || 1); });
  ctl.appendChild(sw);

  input.addEventListener('input', () => go(step || 1)); // 改 secret 立刻重算目前這一步

  root.addEventListener('mouseover', (e) => { // 滑鼠移到任一格，顯示那一欄的 XOR 算式
    const c = e.target.closest('.kp-cell');
    if (!c || step < 4 || !kBytes.length) return;
    const i = +c.dataset.i;
    $('kpadHover').textContent = '第 ' + (i + 1) + ' 個 byte：0x' + hex(kBytes[i]) + ' ⊕ 0x' + hex(padByte()) + ' ＝ 0x' + hex(kBytes[i] ^ padByte());
  });

  go(1); // 一進頁面先停在步驟 1
})();
