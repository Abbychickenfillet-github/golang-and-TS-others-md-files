/**
 * HMAC 公式動畫：把四個問答直接貼在公式的對應位置上（key、同一把、⊕、‖）。
 * 範本：Pinterest「From Percent Composition to Molecular Formula」那類步驟圖，
 *       借用「同一個編號圓點同時標在公式零件與說明框上」的做法，編號配色只用單一主色。
 * 頁面需求：
 *   1. 一個 id="hmacAnim" 的 <svg>：.hf-halo 是螢光底，.hf-body 放原始公式，
 *      元素的 data-s="1 2" 表示它在第 1、2 步亮起，沒標的元素在步驟中會變淡。
 *   2. 一個 id="hmacCtl" 的容器：JS 會在裡面產生五顆步驟按鈕與一顆自動播放鍵。
 *   第 5 步會在說明框裡畫 64 格補零條；頁面若有 #kpadIn（金鑰補齊動畫的輸入框），就沿用同一個 secret。
 */
(function () { // 立即執行函式，變數都關在裡面，不會汙染全域
  'use strict'; // 嚴格模式：變數名稱寫錯時直接報錯，不會默默建立全域變數
  const NS = 'http://www.w3.org/2000/svg'; // SVG 的命名空間，createElementNS 一定要傳這個字串
  const svg = document.getElementById('hmacAnim'); // 抓公式的 <svg> 元素
  const ctl = document.getElementById('hmacCtl'); // 抓放控制鈕的容器
  if (!svg || !ctl) return; // 其中一個找不到就離開，別的頁面引入這支檔案也不會出錯

  /**
   * 四個步驟的資料。每一步包含：
   *   tab     按鈕上的短標籤
   *   q       問題（說明框第一行，粗體）
   *   a       回答（會自動換行）
   *   y       說明框左上角的 y 座標（x 固定為 BX）
   *   leaders 引線清單，每條是 [起點x, 起點y, 終點x, 終點y]，起點在說明框邊緣，終點在螢光底邊緣；
   *           起點 y 寫 'b' 表示「說明框的底邊」（框的高度要等文字排完才知道，所以由程式代入）
   */
  const STEPS = [
    { // 第 1 步：key 是不是 .env 那把
      tab: 'key', // 按鈕標籤
      q: 'key 是 .env 那把嗎？', // 問題
      a: '是。HS256 的 HMAC key 就是你 .env 的 secret（jose 用 new TextEncoder().encode(secret) 轉成 bytes）。', // 回答
      y: 72, // 說明框的 y
      leaders: [[84, 96, 62, 45], [100, 'b', 58, 200]] // 一條連到上方的 key，一條從說明框底邊連到下方的 key
    },
    { // 第 2 步：內外層是不是同一把
      tab: '同一把', // 按鈕標籤
      q: '內外層同一把嗎？', // 問題
      a: '同一把，只是分別跟兩個固定公開常數做 XOR：內層配 ipad（0x36 重複）、外層配 opad（0x5C 重複），變出兩把暫時子鑰匙。', // 回答
      y: 72, // 說明框的 y
      leaders: [[150, 72, 150, 64], [150, 'b', 150, 184]] // 連到內層與外層的 secret ⊕ pad 方框
    },
    { // 第 3 步：⊕ 是什麼
      tab: '⊕', // 按鈕標籤
      q: '⊕ 是什麼？', // 問題
      a: '是 XOR（互斥或），位元運算，不是加號。', // 回答
      y: 72, // 說明框的 y
      leaders: [[157, 72, 157, 45], [157, 'b', 157, 193]] // 連到內層與外層的 ⊕
    },
    { // 第 4 步：‖ 是 or 嗎、是不是選配
      tab: '‖', // 按鈕標籤
      q: '‖ 是 or 嗎？選配嗎？', // 問題
      a: '都不是。‖ ＝ 串接（concatenation），把左右兩串接成一串；是公式的必要步驟，不能省。（跟程式的 || 邏輯或完全無關。）', // 回答
      y: 72, // 說明框的 y
      leaders: [[250, 72, 250, 49], [250, 'b', 250, 197]] // 連到內層與外層的 ‖
    },
    { // 第 5 步：secret 先補零成 K'（64 bytes），XOR 才對得上 ipad／opad
      tab: "K' 補零", // 按鈕標籤
      q: 'secret 怎麼變成 64 bytes？', // 問題
      a: "XOR 前先在 secret 右邊補 0x00，補到 64 bytes，叫 K'（方框裡的 secret 都是 K'）。每格 1 byte ＝ 2 個 16 進位數字。", // 回答：寫短一點，說明框才不會蓋到下方的外層方框
      y: 64, // 說明框的 y：比其他步驟高一點，留空間給補零條
      extra: 50, // 說明框底下多留的高度，給補零條（2 行格子＋計數文字）用
      draw: drawPadStrip, // 說明框排完字之後，呼叫它畫補零條
      leaders: [[84, 80, 58, 45], [84, 'b', 58, 200]] // 從說明框左邊連到上下兩把 key
    }
  ];

  const BX = 84; // 說明框左邊的 x 座標
  const BW = 470; // 說明框寬度
  const LH = 16; // 回答每一行的行高
  const PAD = 10; // 說明框內側留白
  const AUTO_MS = 5000; // 自動播放時每一步停留的毫秒數
  let cur = 0; // 目前在第幾步，0 代表沒有步驟、公式維持原樣
  let timer = null; // 自動播放用的計時器代號，null 代表沒有在播放
  let stripTimers = []; // 補零條逐格出現用的計時器，換步驟時要全部清掉

  /**
   * 在說明框裡畫「secret → 補 0x00 → 64 bytes」的補零條：32 格 × 2 行，原本的 secret 先出現，0x00 再一格一格補到第 64 格
   * @param {SVGGElement} box 說明框那一組，補零條畫在它裡面
   * @param {number} x 補零條左邊的 x
   * @param {number} y 補零條上緣的 y
   */
  function drawPadStrip(box, x, y) {
    const COLS = 32, CW = 13.4, CH = 15, GAP = 1; // 一行 32 格；格寬、格高、格距（SVG 座標單位）
    const src = document.getElementById('kpadIn'); // 若頁面下方的金鑰補齊動畫有輸入框，就沿用同一個 secret
    let bytes = Array.from(new TextEncoder().encode(src ? src.value : 'demo-secret')); // 跟 jose 一樣用 UTF-8 轉成 bytes
    const raw = bytes.length; // 原始長度，說明文字要用
    const render = function (key, hashed) { // key 是補零前的金鑰 bytes；hashed 表示是否先雜湊過
      const cells = []; // 64 格的 <rect> 與 <text>
      for (let i = 0; i < 64; i++) { // 固定畫 64 格＝一個區塊
        const cx = x + (i % COLS) * (CW + GAP), cy = y + Math.floor(i / COLS) * (CH + GAP); // 第幾行第幾欄
        const r = make('rect', { x: cx, y: cy, width: CW, height: CH, rx: 2, class: 'hf-cell' }); // 一格＝1 byte
        const tx = make('text', { x: cx + CW / 2, y: cy + 11, class: 'hf-cell-t' }); // 格子裡的 16 進位文字
        box.appendChild(r); box.appendChild(tx);
        cells.push([r, tx]);
      }
      const hex = function (b) { return b.toString(16).toUpperCase().padStart(2, '0'); }; // 1 byte → 2 個 16 進位數字
      const cap = make('text', { x: x, y: y + 2 * (CH + GAP) + 13, class: 'hf-cell-cap' }); // 補零條下方的計數文字
      box.appendChild(cap);
      const n = key.length; // 補零前有幾 bytes
      key.forEach(function (b, i) { cells[i][0].classList.add('k'); cells[i][1].textContent = hex(b); }); // 原本的 secret 直接顯示
      cap.textContent = (hashed ? 'secret ' + raw + ' bytes，超過 64，先 SHA-256 成 32 bytes' : 'secret ' + n + ' bytes') + '，補 0x00 中…';
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; // 使用者關掉動態效果就直接補完
      for (let i = n; i < 64; i++) { // 從第 n＋1 格補到第 64 格
        stripTimers.push(setTimeout(function () {
          cells[i][0].classList.add('z'); cells[i][1].textContent = '00'; // 補上的 0x00
          if (i === 63) cap.textContent = (hashed ? '32' : n) + ' bytes ＋ ' + (64 - n) + ' 個 0x00 ＝ 64 bytes ＝ K\'（剛好一個 SHA-256 區塊）'; // 補到最後一格才寫總和
        }, reduce ? 0 : 400 + (i - n) * 35));
      }
      if (n === 64) cap.textContent = '剛好 64 bytes，不用補 ＝ K\''; // 剛好 64 的情況
    };
    if (bytes.length > 64 && window.crypto && crypto.subtle) { // 規格：比區塊長的金鑰先雜湊
      crypto.subtle.digest('SHA-256', new Uint8Array(bytes)).then(function (h) { render(Array.from(new Uint8Array(h)), true); });
    } else {
      render(bytes.slice(0, 64), false);
    }
  }

  const body = svg.querySelector('.hf-body'); // 原始公式的容器
  const halos = svg.querySelectorAll('.hf-halo'); // 所有螢光底
  const overlay = document.createElementNS(NS, 'g'); // 放說明框、引線、編號圓點的圖層
  overlay.setAttribute('class', 'hf-ov'); // 加上 class 讓 CSS 控制淡入
  svg.appendChild(overlay); // 把圖層放在 <svg> 最上面，才會蓋在公式上面

  /**
   * 判斷元素的 data-s 有沒有包含某一步
   * @param {Element} el 要檢查的元素
   * @param {number} n 步驟編號
   * @returns {boolean} 有包含就是 true
   */
  function hasStep(el, n) {
    const s = ' ' + (el.getAttribute('data-s') || '') + ' '; // 前後補空格，避免 1 誤中 11
    return s.indexOf(' ' + n + ' ') >= 0; // 找得到這一步的編號就回傳 true
  }

  /**
   * 建立一個 SVG 元素並一次設好屬性
   * @param {string} tag 標籤名稱，例如 'rect'
   * @param {Object} attrs 屬性物件，例如 { x: 1, y: 2 }
   * @returns {SVGElement} 建好的元素
   */
  function make(tag, attrs) {
    const el = document.createElementNS(NS, tag); // 用 SVG 命名空間建立元素
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); }); // 逐一設定屬性
    return el; // 回傳建好的元素
  }

  /**
   * 把文字切成「不可拆開的單位」：連續的英數與常見程式符號是一個單位，其餘每個字元各是一個單位
   * @param {string} str 原始文字
   * @returns {string[]} 單位陣列
   */
  function tokenize(str) {
    return str.match(/[A-Za-z0-9_.()\-\/|'#+*:,]+|[\s\S]/g) || []; // 英文單字不會被從中間切開
  }

  /**
   * 把一段文字寫進 <text>，超過最大寬度就換行（量字寬要靠 getComputedTextLength）
   * @param {SVGTextElement} textEl 已經放進畫面的 <text>
   * @param {string} str 要寫的文字
   * @param {number} x 每一行的 x 座標
   * @param {number} maxW 一行最大寬度
   * @returns {number} 實際用了幾行
   */
  function wrap(textEl, str, x, maxW) {
    let lines = 1; // 至少一行
    let line = make('tspan', { x: x }); // 第一行的 tspan
    textEl.appendChild(line); // 先放進 <text>，才量得到寬度
    tokenize(str).forEach(function (tok) { // 一個單位一個單位往後接
      const before = line.textContent; // 記住接之前的內容
      line.textContent = before + tok; // 試著接上這個單位
      if (line.getComputedTextLength() > maxW && before !== '') { // 超過寬度而且這行不是空的
        line.textContent = before; // 退回接之前的內容
        line = make('tspan', { x: x, dy: LH }); // 開新的一行，往下移一個行高
        line.textContent = tok; // 新的一行從這個單位開始
        textEl.appendChild(line); // 放進 <text>
        lines += 1; // 行數加一
      }
    });
    return lines; // 回傳總行數
  }

  /**
   * 在圖層上畫一顆編號圓點
   * @param {number} cx 圓心 x
   * @param {number} cy 圓心 y
   * @param {number} n 要顯示的編號
   */
  function badge(cx, cy, n) {
    const g = make('g', { class: 'hf-badge' }); // 圓點與數字放同一組
    g.appendChild(make('circle', { cx: cx, cy: cy, r: 9 })); // 圓點
    const t = make('text', { x: cx, y: cy + 4 }); // 數字，y 加 4 讓它垂直置中
    t.textContent = String(n); // 寫入編號
    g.appendChild(t); // 放進這一組
    overlay.appendChild(g); // 放上圖層
  }

  /**
   * 畫出某一步的說明框、引線與編號圓點
   * @param {Object} step STEPS 裡的一筆
   * @param {number} n 這一步的編號（從 1 開始）
   */
  function drawNote(step, n) {
    const box = make('g', { class: 'hf-bubble' }); // 說明框那一組
    const rect = make('rect', { x: BX, y: step.y, width: BW, height: 10, rx: 8 }); // 外框，高度等文字排完再改
    box.appendChild(rect); // 先放外框，文字才會蓋在上面
    const q = make('text', { x: BX + 32, y: step.y + PAD + 10, class: 'hf-q' }); // 問題那一行
    q.textContent = step.q; // 寫入問題
    box.appendChild(q); // 放進說明框
    const a = make('text', { x: BX + 32, y: step.y + PAD + 10 + LH }); // 回答
    overlay.appendChild(box); // 先把說明框掛上畫面，之後才量得到文字寬度
    box.appendChild(a); // 回答的 <text> 放進說明框
    const lines = wrap(a, step.a, BX + 32, BW - 32 - PAD); // 排版並取得行數
    const h = PAD + 10 + LH * lines + PAD + (step.extra || 0); // 依行數算出外框高度，有補零條就再加高
    if (step.draw) step.draw(box, BX + 32, step.y + PAD + 10 + LH * lines + 4); // 有附加圖（補零條）就畫在文字下面
    rect.setAttribute('height', h); // 把算好的高度寫回外框
    step.leaders.forEach(function (p) { // 逐條畫引線
      const y1 = p[1] === 'b' ? step.y + h : p[1]; // 起點 y 寫 'b' 就換成說明框的底邊
      overlay.insertBefore(make('line', { x1: p[0], y1: y1, x2: p[2], y2: p[3], class: 'hf-lead' }), box); // 引線放在說明框底下
    });
    badge(BX + 16, step.y + 16, n); // 說明框左上角的編號
    halos.forEach(function (h) { // 每個亮起的螢光底右上角也標同一個編號
      if (h.classList.contains('on')) badge(+h.getAttribute('x') + +h.getAttribute('width'), +h.getAttribute('y'), n); // 加號把字串轉成數字
    });
  }

  /**
   * 切到某一步
   * @param {number} n 步驟編號，0 表示回到沒有步驟的原樣
   */
  function show(n) {
    cur = n; // 記住目前步驟
    svg.classList.toggle('hf-on', n > 0); // 有步驟時，沒亮起的元素變淡
    body.querySelectorAll('[data-s]').forEach(function (el) { // 公式裡每個標了步驟的元素
      el.classList.toggle('lit', hasStep(el, n)); // 屬於這一步就亮起
    });
    halos.forEach(function (h) { // 每個螢光底
      h.classList.toggle('on', hasStep(h, n)); // 屬於這一步就顯示
    });
    stripTimers.forEach(clearTimeout); stripTimers = []; // 上一步的補零動畫若還沒跑完，先停掉
    while (overlay.firstChild) overlay.removeChild(overlay.firstChild); // 清掉上一步的說明框與引線
    if (n > 0) drawNote(STEPS[n - 1], n); // 有步驟才畫說明框
    ctl.querySelectorAll('.hf-chip').forEach(function (b, i) { // 更新按鈕的按下狀態
      b.setAttribute('aria-pressed', String(i + 1 === n)); // 目前這一步的按鈕顯示為按下
    });
  }

  /** 停止自動播放並把播放鍵文字改回去 */
  function stop() {
    if (timer) { clearInterval(timer); timer = null; } // 有計時器就清掉
    playBtn.textContent = '自動播放'; // 播放鍵文字還原
  }

  /** 開始自動播放：從第 1 步開始，每隔 AUTO_MS 毫秒進下一步，播完第 4 步回到原樣並停止 */
  function play() {
    show(1); // 先顯示第 1 步
    playBtn.textContent = '暫停'; // 播放鍵改成暫停
    timer = setInterval(function () { // 每隔一段時間執行一次
      if (cur >= STEPS.length) { show(0); stop(); return; } // 播完最後一步，回到原樣並停止
      show(cur + 1); // 否則進下一步
    }, AUTO_MS);
  }

  STEPS.forEach(function (s, i) { // 為每個步驟產生一顆按鈕
    const b = document.createElement('button'); // 建立按鈕
    b.type = 'button'; // 明確標成一般按鈕，不會送出表單
    b.className = 'hf-chip'; // 給 CSS 與 show() 找得到
    b.textContent = (i + 1) + ' ' + s.tab; // 按鈕文字：編號加短標籤
    b.setAttribute('aria-pressed', 'false'); // 無障礙：預設沒被按下
    b.addEventListener('click', function () { // 點擊時
      stop(); // 手動操作就停掉自動播放
      show(cur === i + 1 ? 0 : i + 1); // 再點一次同一顆按鈕，回到沒有步驟的原樣
    });
    ctl.appendChild(b); // 放進控制列
  });
  const playBtn = document.createElement('button'); // 自動播放鍵
  playBtn.type = 'button'; // 一般按鈕
  playBtn.textContent = '自動播放'; // 預設文字
  playBtn.addEventListener('click', function () { // 點擊時
    if (timer) { stop(); } else { play(); } // 播放中就暫停，否則開始播放
  });
  ctl.appendChild(playBtn); // 放進控制列
  show(0); // 一開始不選任何步驟，公式維持原樣
})();
