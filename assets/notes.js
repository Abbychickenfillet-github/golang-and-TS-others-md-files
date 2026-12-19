/* ==========================================================================
   notes.js — Abby-notes 共用腳本（單一來源）
   1. 自動產生巢狀大綱（h2 + h3），每個標題自動補 id
   2. 統一把大綱放到左側 sidepanel（不管原本是 article / .wrap / 什麼都沒有）
   3. .term 名詞：滑過預覽（CSS）、點擊釘成可拖曳說明卡；有 data-link 的詞滑過會浮出可點連結的卡片
   4. 「各對話來源」「追加回合」（Gemini 對話備查）預設收合
   5. 同一個字同一個顏色：該篇筆記放 <script type="application/json" id="word-colors">{"字":"色名"}</script> 才啟用（色名見 notes.css 的 --word-color-*）
   6. 句號換行：每個全形句號「。」之後自動換行，一句話佔一行（不處理程式碼、標題、pill、流程圖；某區塊加 data-no-sentence-break、整頁在 <html> 加 data-no-sentence-breaks 可關閉）
   ========================================================================== */
(function () {
  'use strict';
  // 防止同一頁重複初始化（例如頁面自己引入一次、網站 layout 又引入一次）：
  //   第一次執行時旗標還是 undefined，條件不成立，往下走並把旗標設成 true；
  //   第二次執行時旗標已經是 true，直接 return 結束，所以不是無條件執行，而是「只有第一次會執行」
  if (window.__notesInit) return;
  window.__notesInit = true;

  /* ---------- 0. 自動載入共用元件：表格螢光筆 compare-table.js、單字卡片 term-cards.js、連連看 link-lines.js ----------
     做法：找到 notes.js 自己的 <script> 標籤 → 讀它的網址 → 把網址最後的檔名換成元件的檔名 →
           建立新的 <script> 放進 <head>，瀏覽器就會下載並執行那個元件。
     元件自己會在執行時用 document.querySelectorAll 找頁面上的表格、卡片；這裡只負責「把檔案載進來」。 */
  (function loadSharedComponents() {   // 立即執行函式（IIFE）：包起來讓 me、s 這些變數不會變成全域變數
    // document.currentScript：瀏覽器「正在執行的這支 <script> 元素」，也就是 notes.js 自己的標籤；
    // 只有腳本最外層、正在執行的當下拿得到，等到 DOMContentLoaded 之後再讀會是 null，所以放在檔案最前面
    var me = document.currentScript;
    if (!me || !me.src) return;         // 拿不到（例如 notes.js 被直接貼成內嵌腳本，沒有 src）就不載，避免組出錯的網址
    // 每一組是 [元件檔名, 該元件初始化後在 window 上設定的旗標名稱]
    //   pair[0]：元件檔名，用來組出元件網址
    //   pair[1]：旗標名稱，window[pair[1]] 為 true 代表頁面已經自己載入過這個元件，就不重複載
    [['compare-table.js', '__compareTableInit'], ['term-cards.js', '__termCardsInit'], ['link-lines.js', '__linkLinesInit'], ['glossary.js', '__glossaryInit']].forEach(function (pair) {
      if (window[pair[1]]) return;      // 這裡的 return 只是跳過這一組，繼續處理下一組
      var s = document.createElement('script');
      // String.prototype.replace(要找的東西, 換成什麼)：
      //   第 1 個參數：正規表達式 /notes\.js(\?.*)?$/
      //       notes\.js   比對字面上的「notes.js」（\. 代表真的句點，不是「任意字元」）
      //       (\?.*)?     後面可以接一段查詢字串，例如 ?v=3，也可以沒有（最後的 ? 表示可有可無）
      //       $           必須在網址的最尾端，避免誤換到資料夾名稱裡的 notes.js
      //   第 2 個參數：pair[0]，例如 'compare-table.js'，用來取代比對到的那一段
      //   結果：https://…/assets/notes.js 變成 https://…/assets/compare-table.js，資料夾路徑不變
      s.src = me.src.replace(/notes\.js(\?.*)?$/, pair[0]);
      document.head.appendChild(s);      // 放進 <head>，瀏覽器開始下載並執行
    });
  })();

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  /* ---------- 工具：把標題文字變成 id ---------- */
  function slug(t) {
    return t.trim().toLowerCase()
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[^一-鿿a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'sec';
  }

  /* ---------- 1. 從內容區產生大綱 ---------- */
  function buildTOC(main) {
    var hs = Array.prototype.filter.call(main.querySelectorAll('h2, h3'), function (h) {
      return !h.closest('nav.toc, .auto-toc, .tipcard, .toc-skip') && h.textContent.trim(); // .toc-skip：延伸、細節區塊裡的標題不列進左側大綱
    });
    if (hs.length < 2) return null;        // 太短就不做大綱

    var used = Object.create(null);
    hs.forEach(function (h) {
      if (!h.id) {
        var b = slug(h.textContent), id = b, n = 1;
        while (used[id]) id = b + '-' + (++n);
        h.id = id;
      }
      used[h.id] = true;
    });

    function label(h) {                     // 標題後面接整條網址時截短顯示
      var t = h.textContent.replace(/\s*[—–-]\s*https?:\/\/\S+\s*$/, '').trim();
      return t.length > 40 ? t.slice(0, 38) + '…' : t;
    }

    var nav = document.createElement('nav');
    nav.className = 'toc';
    var head = document.createElement('div');
    head.className = 'toc-h';
    head.appendChild(document.createTextNode('本篇大綱'));
    var hint = document.createElement('span');
    hint.textContent = '　點標題直接跳';
    head.appendChild(hint);
    nav.appendChild(head);

    var root = document.createElement('ol'), sub = null;
    hs.forEach(function (h) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = label(h);
      a.title = h.textContent.trim();
      li.appendChild(a);
      if (h.tagName === 'H2') { root.appendChild(li); sub = null; }
      else {
        if (!sub) {
          var host = root.lastElementChild;
          if (!host) { host = document.createElement('li'); root.appendChild(host); }
          sub = document.createElement('ol');
          host.appendChild(sub);
        }
        sub.appendChild(li);
      }
    });
    nav.appendChild(root);
    return nav;
  }

  /* ---------- 2. 統一版面：左側大綱 + 右側內文 ---------- */
  // 頁面是否已經自己排好「左大綱＋右內文」：手寫的 nav.toc 在 .layout 裡面，
  // 或它的父層裡同時還有內容容器（.content 或 main，且不在 nav 裡面）。這種頁面不能再被 layout() 重排，
  // 否則只有第一個 article 會被包進格線，其餘內容掉到格線下面（R35）
  function ownsLayout(nav) {
    if (nav.closest('.layout')) return true;       // closest 往上找最近的 .layout 祖先；找到代表大綱就在自己的版面容器內
    var parent = nav.parentElement;                // 大綱的父元素
    if (!parent) return false;                     // 沒有父元素（理論上不會）就當作沒有自己的版面
    return Array.prototype.some.call(parent.querySelectorAll('.content, main'), function (c) {   // 把 NodeList 借用陣列的 some：父層底下有沒有內容容器
      return !nav.contains(c);                     // 內容容器不能在大綱自己裡面
    });
  }

  // 頂層的 article：不在別的 article 裡面的那些
  function topArticles() {
    return Array.prototype.filter.call(document.querySelectorAll('article'), function (a) {   // 借用陣列的 filter 篩 NodeList
      return !(a.parentElement && a.parentElement.closest('article'));   // 父層往上找不到 article 才是頂層
    });
  }

  // 一組元素的共同祖先（最近的、同時包含它們全部的元素）
  function commonAncestor(els) {
    var p = els[0].parentElement;                  // 從第一個元素的父層開始往上找
    while (p && !els.every(function (e) { return p.contains(e); })) p = p.parentElement;   // 還沒包含全部就繼續往上一層
    return p || document.body;                     // 一路到頂都沒有就退回 body
  }

  function layout() {
    if (document.querySelector('.notes-grid')) return;   // 已經有格線就不重複建立

    // 頁面自己有版面就不重排（R35）；其他功能（名詞說明卡等）不受影響
    var own = document.querySelector('nav.toc');   // 頁面手寫的大綱（可能沒有）
    if (own && ownsLayout(own)) return;            // 有手寫大綱而且它已在自己的版面裡：整個 layout() 不做事

    // 這些是頁面外框，要留在格線外面維持滿版
    var CHROME = 'header, footer, script, style, link, nav.toc, .auto-toc, .tipbar, .bar, .notes-grid';

    var arts = topArticles();                      // 所有頂層 article
    var art = arts.length === 1 ? arts[0] : null;   // 只有單一 article 才直接拿它當內容區
    var main, host;                                // main 是內容區元素，host 是格線要放進去的父層

    if (art) {
      main = art;                                  // 本來就有 article，直接當內容區
      host = art.parentNode;                       // 格線放在 article 原本的位置
    } else {
      // 多個 article：用它們的共同祖先當內容區，全部 article 才會一起進格線（R35）
      host = arts.length > 1 ? commonAncestor(arts) :   // 多個 article：取共同祖先
             document.querySelector('.post-content') ||   // 沒有 article：先找 .post-content
             document.querySelector('.wrap') ||     // 再找 .wrap
             document.body;                         // 最後退回 body
      // body 底下若只有單一包裝元素，往下鑽一層，才不會把 header 一起捲進格線
      if (host === document.body && !arts.length) {   // 只有「沒有 article」的情況才往下鑽
        var only = Array.prototype.filter.call(host.children, function (c) {
          return !/^(SCRIPT|STYLE|LINK|NOSCRIPT)$/.test(c.tagName);
        });
        if (only.length === 1 && /^(DIV|MAIN|SECTION)$/.test(only[0].tagName)) host = only[0];
      }
      var kids = Array.prototype.slice.call(host.childNodes).filter(function (n) {
        return !(n.nodeType === 1 && n.matches(CHROME));
      });
      if (!kids.length) return;
      main = document.createElement('div');
      main.className = 'notes-main';
      // 插入點要跳過換行空白與註解：kids[0] 常是 <header> 前面的換行，用它會把格線插到頁首前面，頁首就掉到頁面最底下
      var anchor = kids.filter(function (n) {        // 找第一個真正有內容的節點
        return n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim()); // 元素，或不是空白的文字
      })[0] || kids[0];                              // 全是空白時退回第一個節點
      host.insertBefore(main, anchor);               // 內容區放在它的位置，頁首留在上面
      kids.forEach(function (n) { main.appendChild(n); });
    }

    // 已經手寫好的大綱優先沿用，沒有才自動產生
    var nav = document.querySelector('nav.toc') || buildTOC(main);
    if (!nav) return;

    var grid = document.createElement('div');
    grid.className = 'notes-grid';
    host.insertBefore(grid, main);
    grid.appendChild(nav);
    grid.appendChild(main);
  }

  /* ---------- 2b. 粗體開頭的重點段落自動加 ➡️ ----------
     規則：段落（p）的第一個內容是 <b> 粗體，就加上 class "lead-arrow"；
           箭頭本身由 notes.css 的 p.lead-arrow::before 畫出來，不用在文字裡手打。
     只在 <body data-lead-arrow> 的頁面啟用，避免一次改到全站其他筆記的版面。
     想讓全站都套用：把下面「沒有 data-lead-arrow 就離開」那一行刪掉。 */

  /**
   * 把「粗體開頭」的段落標上 lead-arrow class
   * @returns {void} 沒有回傳值，直接修改頁面上符合條件的 <p>
   */
  function initLeadArrow() {
    // 頁面的 <body> 沒有 data-lead-arrow 屬性就不處理；
    if (!document.body.hasAttribute('data-lead-arrow')) return;
    // 掃描文章區塊（article）裡所有的段落；forEach 對每個 <p> 執行一次下面的函式，p 就是當下那個段落；
    document.querySelectorAll('article p').forEach(function (p) {
      // 表格儲存格、清單項目、引用區塊、測驗詳解（.fb）裡的段落不加，避免排版被擠歪；
      if (p.closest('li, td, th, blockquote, .fb')) return;
      // 找出第一個「有內容」的子節點：略過只有空白或換行的文字節點（nodeType 3 是文字節點）；
      var first = Array.prototype.find.call(p.childNodes, function (n) {
        return !(n.nodeType === 3 && !n.textContent.trim());
      });
      // 第一個節點是 <b>（nodeType 1 是元素節點，tagName 是標籤名）才算「粗體開頭」；
      if (first && first.nodeType === 1 && first.tagName === 'B') p.classList.add('lead-arrow');
    });
  }

  /* ---------- 3. 名詞說明卡 ---------- */
  function initTerms() {
    var terms = document.querySelectorAll('.term');
    if (!terms.length) return;
    var z = 1000, open = new Map(), bar = null;

    function ensureBar() {
      if (bar) return bar;
      bar = document.createElement('div');
      bar.className = 'tipbar';
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = '關閉所有說明卡 (Esc)';
      b.addEventListener('click', closeAll);
      bar.appendChild(b);
      document.body.appendChild(bar);
      return bar;
    }
    function syncBar() { ensureBar().style.display = open.size ? 'block' : 'none'; }

    function clamp(card) {
      var r = card.getBoundingClientRect();
      card.style.left = Math.min(Math.max(8, r.left), innerWidth - r.width - 8) + 'px';
      card.style.top = Math.min(Math.max(8, r.top), innerHeight - r.height - 8) + 'px';
    }
    function closeTip(el) {
      var c = open.get(el);
      if (!c) return;
      c.remove(); el.classList.remove('pinned'); open.delete(el); syncBar();
    }
    function closeAll() { Array.from(open.keys()).forEach(closeTip); }
    window.closeAllTips = closeAll;

    function pin(el) {
      if (open.has(el)) {
        var c0 = open.get(el);
        c0.style.zIndex = ++z;
        c0.classList.add('flash');
        setTimeout(function () { c0.classList.remove('flash'); }, 450);
        return;
      }
      var r = el.getBoundingClientRect();
      var card = document.createElement('div');
      card.className = 'tipcard';
      card.style.zIndex = ++z;

      var head = document.createElement('div');
      head.className = 'tipcard-h';
      var title = document.createElement('span');
      title.className = 'tipcard-t';
      title.textContent = el.textContent;
      var x = document.createElement('button');
      x.className = 'tipcard-x'; x.type = 'button'; x.textContent = '✕'; x.title = '關閉';
      x.addEventListener('click', function () { closeTip(el); });
      head.appendChild(title); head.appendChild(x);

      var body = document.createElement('div');
      body.className = 'tipcard-b';
      body.textContent = el.dataset.def || '（這個詞還沒寫解釋）';
      if (el.dataset.link) {   // 有 data-link 的詞：釘住的卡片裡也放連結
        var la = document.createElement('a');
        la.className = 'tiphover-link';
        la.href = el.dataset.link;
        la.textContent = el.dataset.linkText || '前往相關說明';
        body.appendChild(document.createElement('br'));
        body.appendChild(la);
      }
      var pimg = null;   // 有 data-img 的詞：釘住的卡片裡也放同一張圖
      if (el.dataset.img) {
        pimg = document.createElement('img');
        pimg.className = 'tiphover-img';
        pimg.src = el.dataset.img;
        pimg.alt = el.dataset.imgAlt || el.textContent;
        body.appendChild(pimg);
      }

      card.appendChild(head); card.appendChild(body);
      document.body.appendChild(card);
      card.style.left = (r.left + r.width / 2 - card.offsetWidth / 2) + 'px';
      card.style.top = (r.bottom + 10) + 'px';
      clamp(card);
      if (pimg && !pimg.complete) pimg.addEventListener('load', function () { clamp(card); });   // 圖載入後卡片變高，要再夾回視窗內
      card.addEventListener('pointerdown', function () { card.style.zIndex = ++z; });

      var ox = 0, oy = 0;
      head.addEventListener('pointerdown', function (e) {
        if (e.target.closest('.tipcard-x')) return;
        var rr = card.getBoundingClientRect();
        ox = e.clientX - rr.left; oy = e.clientY - rr.top;
        card.style.zIndex = ++z;
        head.setPointerCapture(e.pointerId);
        function move(ev) {
          card.style.left = (ev.clientX - ox) + 'px';
          card.style.top = (ev.clientY - oy) + 'px';
        }
        function up(ev) {
          try { head.releasePointerCapture(ev.pointerId); } catch (_) {}
          head.removeEventListener('pointermove', move);
          head.removeEventListener('pointerup', up);
          clamp(card);
        }
        head.addEventListener('pointermove', move);
        head.addEventListener('pointerup', up);
        e.preventDefault();
      });

      el.classList.add('pinned');
      open.set(el, card);
      syncBar();
    }

    terms.forEach(function (el) {
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      if (!el.matches('[data-link], [data-float]')) el.title = '點一下可釘住並拖曳';   // 浮動卡片的詞不再疊一個原生提示
      el.addEventListener('click', function (e) {
        e.stopPropagation();          // 不要順便觸發外層 li.pt 的隱藏重點
        e.preventDefault();
        pin(el);
      });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pin(el); }
      });
    });

    addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
    addEventListener('resize', function () { open.forEach(clamp); });
  }


  /* ---------- 3b. .term[data-link]：滑過浮出「可以點連結」的說明卡 ----------
     語法：<span class="term" data-def="說明" data-link="網址" data-link-text="連結文字">詞</span>
           <span class="term" data-def="說明" data-float>詞</span>   ← 只要浮動卡片、不帶連結
           <span class="term" data-def="說明" data-img="圖片網址" data-img-alt="圖片說明">詞</span>   ← 卡片裡多一張圖（例如 CSS box model 圖）
     .term 原本的 CSS 提示框是 ::after，不能放連結，也會被 overflow:hidden 的容器切掉，所以有 data-link、
     data-float 或 data-img 的詞改由這張真正的元素卡片負責（外觀沿用 .tipcard，掛在 body 上不會被切）。
     data-img 的路徑相對於「目前這份 HTML」，跟 <img src> 的規則相同；圖片載入完成後會重新計算卡片位置。
     用事件委派，之後才動態產生的 .term 也有效。兩個屬性都沒有的詞完全不受影響。
     滑鼠從詞移到卡片上不會消失；離開 180ms 後才收起；Esc、點擊詞、捲動都會收起。 */
  function initTermLinks() {
    var card = null, cur = null, timer = null;

    function termOf(n) { return n && n.closest ? n.closest('.term[data-link], .term[data-float], .term[data-img]') : null; }
    function inCard(n) { return !!(card && n && card.contains(n)); }
    function hide() {
      clearTimeout(timer);
      if (card) { card.remove(); card = null; cur = null; }
    }
    function later() { clearTimeout(timer); timer = setTimeout(hide, 180); }

    function show(el) {
      clearTimeout(timer);
      if (cur === el && card) return;
      hide();
      var c = document.createElement('div');
      c.className = 'tipcard tiphover';
      c.setAttribute('role', 'tooltip');
      var b = document.createElement('div');
      b.className = 'tipcard-b';
      var t = document.createElement('b');
      t.className = 'tiphover-t';
      t.textContent = el.textContent;
      b.appendChild(t);
      b.appendChild(document.createElement('br'));
      b.appendChild(document.createTextNode(el.dataset.def || ''));
      if (el.dataset.link) {
        var a = document.createElement('a');
        a.className = 'tiphover-link';
        a.href = el.dataset.link;
        a.textContent = el.dataset.linkText || '前往相關說明';
        b.appendChild(document.createElement('br'));
        b.appendChild(a);
      }
      var img = null;                                   // data-img：卡片裡的圖片（沒有就維持 null）
      if (el.dataset.img) {
        img = document.createElement('img');
        img.className = 'tiphover-img';
        img.src = el.dataset.img;                       // 路徑相對於目前這份 HTML
        img.alt = el.dataset.imgAlt || el.textContent;  // 沒寫說明就用詞本身當替代文字
        b.appendChild(img);
      }
      c.appendChild(b);
      document.body.appendChild(c);

      /** 依詞的位置放置卡片：水平置中且不超出視窗；下方放不下就翻到上方 */
      function place() {
        var r = el.getBoundingClientRect();
        var cw = c.offsetWidth, ch = c.offsetHeight;
        var left = Math.min(Math.max(8, r.left + r.width / 2 - cw / 2), innerWidth - cw - 8);
        var top = r.bottom + 6;
        if (top + ch > innerHeight - 8) top = Math.max(8, r.top - ch - 6);
        c.style.left = left + 'px';
        c.style.top = top + 'px';
      }
      place();
      if (img && !img.complete) img.addEventListener('load', place);   // 圖片載入後卡片變高，要重新計算位置
      card = c; cur = el;
    }

    document.addEventListener('mouseover', function (e) {
      var t = termOf(e.target);
      if (t) show(t);
      else if (inCard(e.target)) clearTimeout(timer);
    });
    // assets/notes.js:364 def show function in the initTermLinks function
    document.addEventListener('mouseout', function (e) {
      if (!termOf(e.target) && !inCard(e.target)) return;
      var to = e.relatedTarget;
      if (inCard(to) || (cur && to && cur.contains(to))) return;
      later();
    });
    document.addEventListener('focusin', function (e) {
      var t = termOf(e.target);
      if (t) show(t);
    });
    document.addEventListener('focusout', function (e) {
      if (termOf(e.target) && !inCard(e.relatedTarget)) later();
    });
    document.addEventListener('click', function (e) { if (termOf(e.target)) hide(); }, true);   // 捕獲階段：釘住邏輯會 stopPropagation
    addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    addEventListener('scroll', hide, true);
  }

  /* ---------- 4. 詞彙提示 .tip-glossary：整頁所有出現的詞都變成 hover 說明 ----------
     語法（.md 與獨立 .html 通用）：
       <div class="tip-glossary" data-term="DNS" data-text="Domain Name System…"></div>
     Jekyll 那邊 my-head-extra.html 已有同名機制，這裡是給獨立 .html 用的，兩邊不會重複執行 */
  function initGlossary() {
    if (document.querySelector('script[data-glossary-handled]')) return;
    var gl = Array.prototype.slice.call(document.querySelectorAll('.tip-glossary[data-term]'));
    if (!gl.length) return;
    var host = document.querySelector('main, article, .notes-main, .wrap') || document.body;

    gl.forEach(function (g) {
      var term = g.getAttribute('data-term');
      var text = g.getAttribute('data-text') || g.getAttribute('data-tip');
      if (!term || !text) return;
      // 先把整頁的文字節點收集起來，再一次換，避免邊走邊改造成無窮迴圈
      var walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, null);
      var nodes = [], n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue.indexOf(term) === -1) continue;
        var pe = n.parentElement;
        if (!pe) continue;
        // 程式碼區塊、已經是提示的、大綱、說明卡裡面都不要動
        if (pe.closest('script, style, pre, code, .tip-glossary, .term, .tipcard, nav.toc, .auto-toc')) continue;
        nodes.push(n);
      }
      nodes.forEach(function (node) {
        var parts = node.nodeValue.split(term);
        var frag = document.createDocumentFragment();
        parts.forEach(function (part, i) {
          if (i > 0) {
            var sp = document.createElement('span');
            sp.className = 'term';
            sp.setAttribute('data-def', text);
            sp.setAttribute('tabindex', '0');
            sp.textContent = term;
            frag.appendChild(sp);
          }
          if (part) frag.appendChild(document.createTextNode(part));
        });
        node.parentNode.replaceChild(frag, node);
      });
    });
  }

  /* ---------- 5. 捲動時高亮目前所在章節 ---------- */
  function initScrollSpy() {
    var nav = document.querySelector('nav.toc');
    if (!nav || !('IntersectionObserver' in window)) return;
    var map = new Map();
    nav.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var t = document.getElementById(a.getAttribute('href').slice(1));
      if (t) map.set(t, a);
    });
    if (!map.size) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var a = map.get(e.target);
        if (a) a.classList.toggle('here', e.isIntersecting);
      });
    }, { rootMargin: '-70px 0px -72% 0px' });
    map.forEach(function (_, t) { io.observe(t); });
  }

  /* ---------- 6. Gemini 對話區塊預設收合 ----------
     「各對話來源」「追加回合」只是對話原文備查，正確內容都已整理進正文，所以預設收合。
     做法：標題移進 <summary>（id 不變，大綱連結照常運作），標題之後、到下一個同級或更高級標題
     之前的同層內容放進 <details class="fold">。外層已收合時，裡面的小標題不再多包一層。 */
  function initFold() {
    var main = document.querySelector('.notes-main') || document.querySelector('article') ||
               document.querySelector('.post-content');
    if (!main) return;
    var RE = /^(各對話來源|對話來源|追加回合)/;
    var level = function (el) { return +el.tagName.charAt(1); };

    Array.prototype.slice.call(main.querySelectorAll('h2, h3, h4')).forEach(function (h) {
      if (!RE.test(h.textContent.trim()) || h.closest('details.fold')) return;
      var rest = [], n = h.nextSibling;
      while (n && !(n.nodeType === 1 && /^H[1-6]$/.test(n.tagName) && level(n) <= level(h))) {
        rest.push(n); n = n.nextSibling;
      }
      var d = document.createElement('details'), s = document.createElement('summary');
      d.className = 'fold';
      h.parentNode.insertBefore(d, h);
      s.appendChild(h);
      d.appendChild(s);
      rest.forEach(function (x) { d.appendChild(x); });
    });

    // 目標標題在收合區塊裡時（點頁內任何 # 連結、或網址帶 #hash），先展開再跳過去
    function reveal(id) {
      var t = id && document.getElementById(id);
      if (t && t.tagName === 'DETAILS') t.open = true;   // 連結的目標本身就是收合區塊（例如 #extension）時，也要把它展開
      for (var p = t && t.parentElement; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
      return t;
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); // 頁內任何 # 連結（不只大綱），目標在收合區塊裡也要先展開
      if (a) reveal(decodeURIComponent(a.getAttribute('href').slice(1)));
    });
    var t0 = location.hash && reveal(decodeURIComponent(location.hash.slice(1)));
    if (t0) t0.scrollIntoView();
  }

  /* ---------- 5. 同一個字同一個顏色（該篇筆記放了設定才會執行）---------- */
  /**
   * 把內文裡指定的字包成 <span class="word-color word-color-色名">，讓同一個字在整篇都是同一個顏色，掃過去就能靠顏色辨認
   * 設定方式：筆記放 <script type="application/json" id="word-colors">{"Node":"red","標頭":"blue"}</script>
   *   key＝要上色的字（區分大小寫）；value＝色名，對應 notes.css 的 --word-color-色名 與 .word-color-色名
   * 沒有這個 <script> 的頁面什麼都不做，所以不影響其他筆記
   * 不處理的地方：程式碼區塊 pre、連結 a、標題 h1～h4、大綱 nav、pill 與 .term 名詞、svg、按鈕與輸入框
   * @returns {void} 沒有回傳值，直接改頁面
   */
  function initWordColors() {
    var cfg = document.getElementById('word-colors'); // 找設定用的 <script>
    if (!cfg) return; // 找不到＝這頁沒開啟這個功能，直接結束
    var map; // 字 → 色名 的對照表
    try { map = JSON.parse(cfg.textContent); } catch (e) { return; } // JSON 寫錯時放棄，不讓整頁壞掉
    var words = Object.keys(map); // 取出所有要上色的字
    if (!words.length) return; // 設定是空的就結束
    words.sort(function (a, b) { return b.length - a.length; }); // 長的字排前面，比對時才會先比長的（例如先比 res.ok 再比 res）
    var re = new RegExp(words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'g'); // 把每個字跳脫成安全的正規表達式，用 | 接起來；g＝找出全部
    var SKIP_WORD_COLOR = 'pre,script,style,svg,textarea,input,button,select,a,h1,h2,h3,h4,nav,.toc,.pill,.term,.tc-term,.gl-term,.word-color'; // 這些地方底下的文字不處理；.gl-term 在最後另外處理，.word-color 是已經上過色的
    var root = document.querySelector('main') || document.body; // 處理範圍：和詞典一樣，有 <main> 就用 <main>，否則整頁
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { // 走訪文字節點；acceptNode 決定這個節點要不要收
      var p = n.parentElement; // 這段文字的上一層元素
      return p && n.nodeValue.trim() && !p.closest(SKIP_WORD_COLOR) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; // 有上層、不是空白、不在跳過區域才收
    } });
    var nodes = []; // 先把要處理的文字節點全部收集起來（邊走邊改會讓 walker 迷路）
    while (walker.nextNode()) nodes.push(walker.currentNode); // 一個一個放進陣列
    nodes.forEach(function (node) { // 逐一處理每個文字節點
      var text = node.nodeValue; // 這個節點的文字
      var frag = null; // 要換上去的新內容（有找到字才會建立）
      var last = 0; // 上一次切到哪個位置
      var m; // 每次比對到的結果
      re.lastIndex = 0; // 全域正規表達式會記住比對到哪，每個節點開始前歸零
      while ((m = re.exec(text))) { // 一直找下一個符合的字，找不到就結束
        var w = m[0]; // 比對到的字
        var i = m.index; // 這個字在 text 裡的起點
        var j = i + w.length; // 這個字的終點（不含）
        if (/^[A-Za-z]/.test(w) && i > 0 && /[A-Za-z]/.test(text.charAt(i - 1))) continue; // 英文字前面還連著英文字母（例如 refetch 裡的 fetch）就不算
        if (/[A-Za-z]$/.test(w) && /[A-Za-z]/.test(text.charAt(j))) continue; // 英文字後面還連著英文字母（例如 fetcher 裡的 fetch）就不算
        frag = frag || document.createDocumentFragment(); // 第一次找到時才建立容器
        frag.appendChild(document.createTextNode(text.slice(last, i))); // 放進這個字前面沒上色的部分
        var span = document.createElement('span'); // 建一個 <span> 來包這個字
        span.className = 'word-color word-color-' + map[w]; // class：word-color（共用標記）與 word-color-色名（決定顏色）
        span.textContent = w; // 字本身
        frag.appendChild(span); // 放進容器
        last = j; // 記下已經處理到哪
      }
      if (frag) { // 這個節點有字被上色
        frag.appendChild(document.createTextNode(text.slice(last))); // 放進最後剩下的文字
        node.parentNode.replaceChild(frag, node); // 用新內容換掉原本的文字節點
      }
    });
    root.querySelectorAll('.gl-term').forEach(function (el) { // 詞典已包好的單字（點開有說明卡）：整個字剛好是設定的字，就也上同一個顏色
      var c = map[el.textContent.trim()]; // 查這個字有沒有設定色名
      if (c) el.classList.add('word-color', 'word-color-' + c); // 有就加上同樣的 class
    });
  }

  /* ---------- 句號換行（2026-12-18 Abby 指示：每個句號就換行，一句話佔一行） ---------- */
  /**
   * 判斷一個元素是不是「區塊級」：區塊自己會換行（例如 p、div、table、display:block 的 span.in），後面就不必再插 <br>。
   * @param {Element} el 要判斷的元素
   * @returns {boolean} 是區塊級回傳 true，是行內元素（span、b、code、a…）回傳 false
   */
  function isBlockEl(el) {
    var d = getComputedStyle(el).display; // 讀瀏覽器實際算出的 display 值：行內元素是 inline，區塊是 block
    return d.indexOf('inline') !== 0 && d !== 'contents' && d !== 'none'; // inline、inline-block、inline-flex 都算行內；其餘（block、flex、table…）算區塊
  }

  /**
   * 找出「某個節點之後、同一個區塊裡」的下一個有內容的節點。
   * 先看右邊的兄弟；沒有就往上一層（上一層是行內元素時）繼續找；碰到區塊邊界就停。
   * @param {Node} node 起點節點（這裡是剛處理完句號的那段文字）
   * @returns {Node|null} 下一個有內容的節點；這個區塊已經到尾端時回傳 null
   */
  function nextContentInBlock(node) {
    var cur = node; // cur：目前所在的節點
    while (cur) { // 一層一層往上找
      var sib = cur.nextSibling; // sib：右邊的兄弟節點
      while (sib) { // 逐個檢查右邊的兄弟
        if (sib.nodeType === 3 && !sib.nodeValue.trim()) { sib = sib.nextSibling; continue; } // 純空白的文字節點：跳過，看再下一個
        if (sib.nodeType === 1 || sib.nodeType === 3) return sib; // 元素（1）或有字的文字（3）：就是下一個有內容的節點
        sib = sib.nextSibling; // 其他種類（例如 HTML 註解）：跳過
      }
      var parent = cur.parentNode; // 右邊沒有了，往上一層
      if (!parent || parent.nodeType !== 1 || isBlockEl(parent)) return null; // 上一層已經是區塊（或不存在）：到區塊尾端了，沒有下一個
      cur = parent; // 上一層是行內元素（span、b…）：改從它的右邊繼續找
    }
    return null; // 找不到
  }

  /**
   * 句號換行：在每個全形句號「。」（含後面緊跟的收尾括號與引號）之後插入 <br>，讓一句話佔一行。
   * 不處理：程式碼區塊、標題、大綱、pill、流程圖、按鈕與輸入框，以及有 data-no-sentence-break 的區域。
   * 不重複換行：句號已經在區塊結尾，或後面本來就會換行（<br>、區塊元素）時不插。
   * 關閉方式：整頁在 <html> 加 data-no-sentence-breaks；單一區塊加 data-no-sentence-break。
   * @returns {void} 沒有回傳值，直接改頁面
   */
  function initSentenceBreaks() {
    if (document.documentElement.hasAttribute('data-no-sentence-breaks')) return; // 這頁選擇關閉：直接結束
    var SKIP_BREAK = 'pre,code,kbd,samp,script,style,svg,textarea,input,button,select,h1,h2,h3,h4,h5,h6,summary,nav,.toc,.pill,.tc-term,.out,.fc,[data-no-sentence-break]'; // 這些地方底下的文字不處理
    var root = document.querySelector('main') || document.body; // 處理範圍：和詞典、同字同色一樣，有 <main> 就用 <main>，否則整頁
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { // 走訪文字節點；acceptNode 決定這個節點要不要收
      var p = n.parentElement; // 這段文字的上一層元素
      return p && n.nodeValue.indexOf('。') !== -1 && !p.closest(SKIP_BREAK) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; // 有上層、含「。」、不在跳過區域才收
    } });
    var nodes = []; // 先把要處理的文字節點全部收集起來（邊走邊改會讓 walker 迷路）
    while (walker.nextNode()) nodes.push(walker.currentNode); // 一個一個放進陣列
    nodes.forEach(function (node) { // 逐一處理每個文字節點
      var ends = []; // 每個句號（連同收尾符號）結束的位置
      var re = /。[」』）)”’]*/g; // 一個「。」加上緊跟的收尾括號、引號；g＝找出全部
      var m; // 每次比對到的結果
      while ((m = re.exec(node.nodeValue))) ends.push(m.index + m[0].length); // 記下結束位置（不含）
      for (var i = ends.length - 1; i >= 0; i--) { // 由後往前處理：切開後面的部分，前面的位置不會位移
        var e = ends[i]; // 這個句號結束的位置
        var restHasText = node.nodeValue.slice(e).trim() !== ''; // 句號後面、同一段文字裡還有字嗎（用目前的文字，因為後面可能已經切掉了）
        var needBreak; // 這裡要不要換行
        if (restHasText) { // 後面還有字：一定要換行
          needBreak = true; // 要
        } else { // 句號後面只剩空白：看這段文字「之後」的內容
          var next = nextContentInBlock(node); // 同一個區塊裡的下一個內容
          needBreak = !!next && !(next.nodeType === 1 && (next.tagName === 'BR' || isBlockEl(next))); // 沒有下一個＝句尾不用換；下一個本來就是 <br> 或區塊＝已經會換行；其餘（文字、行內元素）才要換
        }
        if (!needBreak) continue; // 不用換行：看前一個句號
        if (restHasText) node.splitText(e); // 把句號之後的字切成獨立的文字節點，<br> 才有地方插
        node.parentNode.insertBefore(document.createElement('br'), node.nextSibling); // 在這段文字（到句號為止）後面插一個 <br>
      }
    });
  }

  ready(function () { initSentenceBreaks(); layout(); initLeadArrow(); initFold(); initGlossary(); initTerms(); initTermLinks(); initScrollSpy(); });
  // 同字同色要等詞典（glossary.js 動態載入）把單字包完才做，才知道哪些字已經是 .gl-term；window 的 load 事件會等動態插入的 <script> 執行完才發出
  if (document.readyState === 'complete') initWordColors(); else window.addEventListener('load', initWordColors);
})();
