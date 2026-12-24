/* ==========================================================================
   compare-table.js — 表格螢光筆元件（Abby-notes 共用）

   作用：讓筆記裡的表格可以用滑鼠「畫螢光筆」，方便橫向、縱向對照。

   套用對象：
     - 頁面上所有「至少兩欄」的 <table> 都會自動套用，不需要另外加 class
     - 不想套用的表格加上 data-no-compare 屬性
     - 由 assets/notes.js 自動載入；沒有引入 notes.js 的頁面，在 </body> 前
       自己加 <script src="（相對路徑）/assets/compare-table.js"></script>

   互動（全部是螢光黃同一個色相，只差深淺，不用其他顏色）：
     - 點一般格子：該格標成「深黃」，它所在的整列與整欄標成「淺黃」（十字定位）；可同時點多格
     - 點列標題（每列第一格是 <th>）：整列標成「中黃」，再點一次取消
     - 點欄標題（<thead> 裡或第一列全是 <th>）：整欄標成「中黃」，再點一次取消
     - 表格上方自動加一顆「清除螢光」按鈕，一次清掉全部標示
     - 鍵盤：Tab 移到格子，按 Enter 或空白鍵等同點擊

   欄寬（2026-12-20 Abby 指示：字多的那一欄要最寬）：
     - 載入時依每一欄的平均字數分配 <colgroup> 百分比，字多的欄最寬，每欄至少 15%（再正規化成 100%）
     - 超過 4 個全形字寬的 <th> 允許換行（note-theme.css 預設 th 不換行，表頭寬度會變成那一欄的最小寬度，擠掉字多的欄）
     - 不想自動分配的表格加 data-no-balance；已有 <colgroup>、含表單元件或巢狀表格的不動

   顏色來源：note-theme.css 的 --hl-core（螢光黃），深色主題會自動換成暗黃；
   沒有這個變數的舊頁面，退回一個固定的螢光黃 oklch 值
   ========================================================================== */
(function () {
  'use strict';
  if (window.__compareTableInit) return; // 同一頁可能被 notes.js 與頁面自己的 <script> 各載入一次，只初始化一次
  window.__compareTableInit = true;

  /** 注入元件樣式，只注入一次 */
  function injectStyle() {
    var css = [
      // 三個深淺都由同一個螢光黃混出來：深黃＝原色，中黃＝60%，淺黃＝28%；srgb 混色，色相不會跑掉
      'table.ct-on{--ct-hl:var(--hl-core,oklch(0.95 0.13 100));--ct-base:var(--card,oklch(0.99 0 0));' +
        '--ct-strong:var(--ct-hl);--ct-mid:color-mix(in srgb,var(--ct-hl) 60%,var(--ct-base));--ct-soft:color-mix(in srgb,var(--ct-hl) 28%,var(--ct-base))}',
      '.ct-bar{display:flex;gap:10px;align-items:center;margin:6px 0;font-size:.82rem;color:var(--sub,#667)}',
      '.ct-bar button{background:var(--card,#fff);border:1px solid var(--line,#ccd);border-radius:8px;padding:4px 12px;cursor:pointer;color:inherit;font-family:inherit;font-size:.82rem}',
      'table.ct-on th,table.ct-on td{cursor:pointer;transition:background .15s}',
      'table.ct-on tbody th{white-space:nowrap}', // 列標題不換行，避免被擠成直排
      'table.ct-on .ct-cross{background:var(--ct-soft)!important}',
      'table.ct-on .ct-line{background:var(--ct-mid)!important}',
      'table.ct-on .ct-cell{background:var(--ct-strong)!important;font-weight:600}',
      'table.ct-on :focus-visible{outline:2px solid var(--accent,#468);outline-offset:-2px}'
    ].join('\n');
    var s = document.createElement('style');
    s.textContent = css;
    document.head.appendChild(s);
  }

  /**
   * 取得某一格在該列中的位置（不處理 colspan：合併儲存格只影響十字定位的準確度，不會出錯）
   * @param {HTMLTableCellElement} cell 格子
   * @returns {number} 從 0 開始的欄位索引
   */
  function colIndex(cell) {
    return Array.prototype.indexOf.call(cell.parentElement.children, cell);
  }

  /**
   * 判斷一列是不是「欄標題列」：在 <thead> 裡，或是沒有 <thead> 時的第一列且整列都是 <th>
   * @param {HTMLTableRowElement} tr 表格的一列
   * @param {HTMLTableElement} table 所屬表格
   * @returns {boolean} 是欄標題列就回傳 true
   */
  function isHeadRow(tr, table) {
    if (tr.closest('thead')) return true;
    if (table.tHead) return false;                          // 有 thead 時，其他列都不是標題列
    var first = table.rows[0];
    return tr === first && Array.prototype.every.call(tr.cells, function (c) { return c.tagName === 'TH'; });
  }

  /**
   * 依目前被點亮的單格，重新計算十字定位（所在列與欄標成淺黃）
   * @param {HTMLTableElement} table 表格
   */
  function refreshCross(table) {
    table.querySelectorAll('.ct-cross').forEach(function (c) { c.classList.remove('ct-cross'); });
    table.querySelectorAll('.ct-cell').forEach(function (lit) {
      var idx = colIndex(lit);
      Array.prototype.forEach.call(lit.parentElement.cells, function (c) { c.classList.add('ct-cross'); }); // 同一列
      Array.prototype.forEach.call(table.rows, function (tr) {                                              // 同一欄
        var c = tr.cells[idx];
        if (c) c.classList.add('ct-cross');
      });
    });
  }

  /**
   * 把一張表格變成可以畫螢光筆的表格
   * @param {HTMLTableElement} table 要套用的表格
   */
  function enhance(table) {
    table.classList.add('ct-on'); // 樣式只作用在有 ct-on 的表格，不影響其他表格

    var bar = document.createElement('div');
    bar.className = 'ct-bar';
    bar.innerHTML = '<button type="button">清除螢光</button><span>點格子標單格與十字、點列標題標整列、點欄標題標整欄</span>';
    table.parentNode.insertBefore(bar, table);
    bar.querySelector('button').addEventListener('click', function () {
      table.querySelectorAll('.ct-cell,.ct-line,.ct-cross').forEach(function (c) {
        c.classList.remove('ct-cell', 'ct-line', 'ct-cross');
      });
    });

    Array.prototype.forEach.call(table.querySelectorAll('th, td'), function (cell) {
      if (!cell.hasAttribute('tabindex')) cell.tabIndex = 0; // 讓每一格都能用 Tab 移過去
    });

    /**
     * 處理一次點擊或按鍵
     * @param {HTMLTableCellElement} cell 被點的格子
     */
    function activate(cell) {
      var tr = cell.parentElement;
      if (isHeadRow(tr, table)) {                       // 欄標題：整欄切換
        var idx = colIndex(cell);
        if (idx === 0) return;                          // 左上角那格不做事
        var on = !cell.classList.contains('ct-line');
        Array.prototype.forEach.call(table.rows, function (r) {
          var c = r.cells[idx];
          if (c) c.classList.toggle('ct-line', on);
        });
      } else if (cell.tagName === 'TH') {               // 列標題：整列切換
        var onRow = !cell.classList.contains('ct-line');
        Array.prototype.forEach.call(tr.cells, function (c) { c.classList.toggle('ct-line', onRow); });
      } else {                                          // 一般格子：單格切換，再更新十字定位
        cell.classList.toggle('ct-cell');
      }
      refreshCross(table);
    }

    table.addEventListener('click', function (e) {
      if (e.target.closest('a, button, input, textarea, select, .term')) return; // 點連結、按鈕、名詞說明時不觸發
      var cell = e.target.closest('th, td');
      if (cell && cell.closest('table') === table) activate(cell);               // 排除巢狀表格裡的格子
    });
    table.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var cell = e.target.closest('th, td');
      if (!cell || cell.closest('table') !== table) return;
      e.preventDefault();                               // 空白鍵預設會捲動頁面，這裡攔下來
      activate(cell);
    });
  }

  /**
   * 判斷表格要不要套用：至少兩欄，而且沒有標 data-no-compare
   * @param {HTMLTableElement} table 表格
   * @returns {boolean} 要套用就回傳 true
   */
  function shouldEnhance(table) {
    if (table.hasAttribute('data-no-compare') || table.classList.contains('ct-on')) return false;
    var first = table.rows[0];
    return !!first && first.cells.length >= 2;
  }

  /**
   * 估算一段文字「排出來有多寬」：中日韓全形字算 1，其他字元（英數、符號）算 0.55
   * @param {string} text 儲存格的文字
   * @returns {number} 估計的寬度，單位是「一個全形字」
   */
  function textWidth(text) {
    var w = 0;                                              // 累計寬度
    for (var i = 0; i < text.length; i++) {                 // 逐字檢查
      w += text.charCodeAt(i) > 0x2e80 ? 1 : 0.55;          // 編碼大於 0x2E80 的是中日韓與全形標點，佔一整格
    }
    return w;                                               // 回傳總寬度
  }

  /**
   * 依每一欄的字數分配欄寬：字多的欄分到比較寬，字少的欄比較窄
   * 為什麼要做：notes.css 的 overflow-wrap:anywhere 讓每欄最小寬度只剩 1 個字，
   * 窄視窗時瀏覽器自動分欄會把字最多的欄壓成一個字一行的直排
   * @param {HTMLTableElement} table 要分配欄寬的表格
   */
  function balanceColumns(table) {
    if (table.hasAttribute('data-no-balance')) return;      // 標了 data-no-balance 的表格不處理
    if (table.querySelector('colgroup, table, input, select, textarea')) return; // 已有 colgroup、有巢狀表格或有表單元件的，不動
    var rows = Array.prototype.slice.call(table.rows);      // 取得所有列
    var n = rows[0] ? rows[0].cells.length : 0;             // 以第一列的格數當欄數
    if (n < 2) return;                                      // 少於兩欄不需要分配
    var sums = [];                                          // 每一欄的字數總和
    var counts = [];                                        // 每一欄實際算了幾格
    for (var c = 0; c < n; c++) { sums.push(0); counts.push(0); } // 先把兩個陣列填成 0
    for (var r = 0; r < rows.length; r++) {                 // 逐列
      var cells = rows[r].cells;                            // 這一列的所有格子
      if (cells.length !== n) continue;                     // 格數不一致（有合併儲存格）的列跳過，避免算錯欄
      for (var k = 0; k < n; k++) {                         // 逐欄
        if (cells[k].colSpan > 1 || cells[k].rowSpan > 1) continue; // 合併的格子不算
        var w = Math.min(textWidth(cells[k].textContent.trim()), 80); // 單格最多算 80，避免一個超長格獨吞整張表
        sums[k] += w;                                       // 累加這一欄的字數
        counts[k] += 1;                                     // 累加這一欄的格數
      }
    }
    var weights = [];                                       // 每一欄的平均字數（至少 4，避免空欄寬度為 0）
    var total = 0;                                          // 所有欄的平均字數總和
    for (var i = 0; i < n; i++) {                           // 逐欄換算平均
      var avg = counts[i] ? sums[i] / counts[i] : 0;        // 沒有格子的欄平均算 0
      weights.push(Math.max(avg, 4));                       // 至少 4
      total += weights[i];                                  // 加進總和
    }
    var shares = [];                                        // 每一欄的占比（百分比）
    var shareSum = 0;                                       // 占比總和，用來正規化成 100%
    for (var m = 0; m < n; m++) {                           // 逐欄算占比
      shares.push(Math.max(15, weights[m] / total * 100));  // 字數占比，但至少 15%，避免短欄的表頭被擠成直排
      shareSum += shares[m];                                // 累加總和
    }
    var colgroup = document.createElement('colgroup');      // 建立 <colgroup>，用來統一指定每一欄的寬度
    for (var j = 0; j < n; j++) {                           // 逐欄建立 <col>
      var col = document.createElement('col');              // 一個 <col> 對應一欄
      col.style.width = (shares[j] / shareSum * 100).toFixed(1) + '%'; // 正規化後寫成百分比，全部加起來剛好 100%
      colgroup.appendChild(col);                            // 放進 <colgroup>
    }
    table.insertBefore(colgroup, table.firstChild);         // <colgroup> 要放在 <table> 最前面（caption 之外）
    // note-theme.css 的 th{white-space:nowrap} 讓表頭與列標題都不能換行，它們的寬度就成了那一欄的「最小寬度」，
    // 兩三個稍長的表頭加起來，就把字最多的欄（例如「備註」）擠成直排，百分比欄寬也不生效；
    // 所以超過 4 個全形字寬的 th 都改成可以換行，只有「備註」「SYN」這種很短的維持不換行
    Array.prototype.forEach.call(table.querySelectorAll('th'), function (th) {
      if (textWidth(th.textContent.trim()) > 4) {           // 超過 4 個全形字寬才改
        th.style.whiteSpace = 'normal';                     // 允許換行；行內樣式的優先權高於樣式表
        th.style.overflowWrap = 'break-word';               // 只在整個單字放不下時才切開，最小寬度＝最長單字，不會把 cipher_suites 從中間切斷
      }
    });
  }

  function init() {
    injectStyle();
    Array.prototype.forEach.call(document.querySelectorAll('table'), function (t) {
      balanceColumns(t);                                    // 先依字數分配欄寬（所有至少兩欄的表格都做）
      if (shouldEnhance(t)) enhance(t);                     // 再套用螢光筆
    });
  }
  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();
