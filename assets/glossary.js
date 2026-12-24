/* ==========================================================================
   glossary.js — 全站單字元件（Abby-notes 共用）

   為什麼有這個元件：
     筆記是給「正在學、要背、要複習」的人看的。單字常常忘，又不想每次都去查，
     所以每個單字都要能「就地」看到：全名、一句白話、記憶提示、例子、出處。

   做法：
     1. 下面的 DICT 是全站共用的字典，新單字只要加在這裡，所有筆記都會生效
     2. 腳本自動掃描內文，把字典裡的單字包成 <span class="gl-term">
        - 每個區塊（article／section）只包「第一次出現」的那個，避免整頁都是虛線
        - 不會包在 code、pre、a、button、svg、標題 h1、目錄、term-cards 標題、已經是 .term 的元素裡
     3. 也可以手動指定：任何元素加 data-gl="JWT"（包含 SVG 的 <text>），就會有同樣的互動

   互動：
     - 滑鼠移上去（或 Tab 移到它）：旁邊浮出小卡，顯示全名、一句白話、記憶提示
     - 點一下（或按 Enter）：卡片放大到畫面中央，多顯示例子與出處連結
     - 再點背景、點卡片或按 Esc：關閉
     - 手機沒有 hover，點一下直接放大

   字典欄位：
     full  全名或中文名
     def   一句白話解釋（主詞、動詞、受詞寫完整）
     hint  記憶提示：字根拆解、比喻、口訣，幫助「背起來」
     ex    例子（選填）
     link / linkText  權威出處（選填）
     alias 其他寫法，例如中文譯名（選填）
     ctx   同形異義時的語境認領（選填），例如 ctx: { network: ['MAC', 'MAC 表'] }：
           頁面在 <html data-gl-ctx="network"> 宣告語境，這些寫法就歸這個詞條；沒宣告語境的頁面不受影響

   載入：assets/notes.js 會自動載入；沒有引入 notes.js 的頁面在 </body> 前自己加 <script src>
   ========================================================================== */
(function () {
  'use strict';
  if (window.__glossaryInit) return; // 同一頁可能被載入兩次（notes.js 載一次、頁面自己又寫一次），只初始化一次
  window.__glossaryInit = true;

  /**
   * 筆記庫根目錄的網址（結尾有 /），用來組出「連到別篇筆記」的連結
   * 做法：glossary.js 放在 assets/，網址最後的 ../ 就是筆記庫根目錄；
   *       這樣在 Live Server（127.0.0.1:5500）、GitHub Pages、file:// 都能用，不用寫死網址
   * document.currentScript：瀏覽器「正在執行的這支 <script>」；載入失敗或被貼成內嵌腳本時是 null，就回傳空字串
   */
  var VAULT_ROOT = (function () {
    var me = document.currentScript; // 正在執行的 <script> 元素
    return me && me.src ? new URL('../', me.src).href : ''; // new URL('../', 腳本網址)：往上一層；.href 取出完整字串
  })();

  /**
   * 取得頁面的主題色變數，並附上 oklch 備用值（沒引入 note-theme.css 的頁面也看得到圖）
   * @param {string} name 變數名（不含 --）
   * @param {string} fb   找不到變數時的 oklch 備用色
   * @returns {string} 例如 var(--soft,oklch(0.965 0.008 255))
   */
  function c(name, fb) { return 'var(--' + name + ',' + fb + ')'; }

  /** 區域網路示意圖（SVG 字串）：LAN＝範圍、Wi-Fi＝接入方式、路由器＝出口；內容寫死在本檔，不是使用者輸入 */
  var LAN_SVG = (function () {
    var soft = c('soft', 'oklch(0.965 0.008 255)'), acc = c('accent', 'oklch(0.42 0.08 255)'), card = c('card', 'oklch(0.985 0.004 255)');
    var ink = c('ink', 'oklch(0.27 0.03 260)'), sub = c('sub', 'oklch(0.44 0.04 258)'), line = c('line', 'oklch(0.84 0.02 255)');
    var term = c('hl-term', 'oklch(0.84 0.08 255)'), warn = c('hl-warn', 'oklch(0.72 0.19 5)'), warnInk = c('hl-warn-ink', 'oklch(0.22 0.07 10)'), ok = c('hl-ok', 'oklch(0.93 0.13 150)');
    var dash = ' fill="none" stroke="' + acc + '" stroke-width="1.5" stroke-dasharray="5 4"';
    return '<figure class="gl-fig"><svg viewBox="0 0 680 470" role="img" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;max-width:100%;font-family:inherit">' +
      '<title>區域網路、Wi-Fi 與路由器的關係</title>' +
      '<desc>大的虛線框是區域網路，裡面的橢圓是用 Wi-Fi 接進來的裝置，路由器站在區域網路的邊界，通往右邊的網際網路。桌機用網路線接進來，在橢圓之外但仍在區域網路裡。</desc>' +
      '<defs><marker id="gl-lan-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>' +
      '<rect x="20" y="20" width="470" height="400" rx="16" fill="' + soft + '" stroke="' + acc + '" stroke-width="1.5" stroke-dasharray="6 4"/>' +
      '<text x="36" y="46" font-size="14" font-weight="600" fill="' + ink + '">區域網路（LAN）：同一間咖啡廳</text>' +
      '<text x="36" y="66" font-size="12" fill="' + sub + '">ARP 只在這個範圍內有效</text>' +
      '<ellipse cx="215" cy="225" rx="170" ry="108" fill="' + card + '" stroke="' + acc + '" stroke-width="1.5"/>' +
      '<text x="215" y="146" font-size="13" font-weight="600" text-anchor="middle" fill="' + ink + '">Wi-Fi：無線接進區域網路</text>' +
      '<path d="M130 210 L130 225 L398 225"' + dash + '/>' +
      '<path d="M285 260 L310 260 L310 225"' + dash + '/>' +
      '<path d="M355 190 L398 190"' + dash + '/>' +
      '<path d="M196 380 L475 380 L475 231" fill="none" stroke="' + ink + '" stroke-width="1.5"/>' +
      '<rect x="75" y="170" width="110" height="40" rx="8" fill="' + term + '" stroke="' + line + '"/>' +
      '<text x="130" y="195" font-size="13" text-anchor="middle" fill="' + ink + '">你的手機</text>' +
      '<rect x="225" y="170" width="130" height="40" rx="8" fill="' + warn + '" stroke="' + line + '"/>' +
      '<text x="290" y="195" font-size="13" text-anchor="middle" fill="' + warnInk + '">攻擊者的筆電</text>' +
      '<rect x="145" y="240" width="140" height="40" rx="8" fill="' + soft + '" stroke="' + line + '"/>' +
      '<text x="215" y="265" font-size="13" text-anchor="middle" fill="' + ink + '">其他客人的裝置</text>' +
      '<rect x="36" y="360" width="160" height="40" rx="8" fill="' + soft + '" stroke="' + line + '"/>' +
      '<text x="116" y="385" font-size="13" text-anchor="middle" fill="' + ink + '">桌機（接網路線）</text>' +
      '<rect x="400" y="165" width="150" height="64" rx="8" fill="' + ok + '" stroke="' + ink + '" stroke-width="1.5"/>' +
      '<text x="475" y="188" font-size="13" font-weight="600" text-anchor="middle" fill="' + ink + '">路由器（閘道）</text>' +
      '<text x="475" y="208" font-size="12" text-anchor="middle" fill="' + ink + '">192.168.1.1，兼基地台</text>' +
      '<line x1="550" y1="197" x2="568" y2="197" stroke="' + ink + '" stroke-width="1.5" marker-end="url(#gl-lan-arrow)"/>' +
      '<rect x="570" y="165" width="90" height="64" rx="8" fill="none" stroke="' + sub + '" stroke-width="1.5" stroke-dasharray="6 4"/>' +
      '<text x="615" y="190" font-size="13" text-anchor="middle" fill="' + ink + '">網際網路</text>' +
      '<text x="615" y="210" font-size="12" text-anchor="middle" fill="' + sub + '">Internet</text>' +
      '<text x="20" y="448" font-size="12" fill="' + sub + '">虛線：Wi-Fi 無線連線　　實線：網路線　　紅色：攻擊者</text>' +
      '</svg></figure>' +
      '<div class="gl-note"><b>三個名詞回答不同的問題</b><br>區域網路＝範圍（這些裝置能直接互相送封包嗎）；Wi-Fi＝接入方式之一（另一種是網路線）；路由器＝出口，也叫閘道（這個範圍怎麼連到外面）。三者不是大小包含的關係。</div>' +
      '<div class="gl-note"><b>為什麼偷 cookie 的場景是「同一間咖啡廳」</b><br>ARP 只在同一個區域網路裡運作，攻擊者必須先接進同一個熱點，才能喊「路由器是我」。</div>';
  })();

  /**
   * site 與 hostname、origin 的比較（site、hostname 兩個詞條共用同一段）
   * 內容寫死在本檔，不是使用者輸入；資料依據是 MDN Glossary〈Site〉，2026-11-30 讀取
   */
  var SITE_HOST_HTML =
    '<div class="gl-note"><b>三個詞比的東西不同</b><br>hostname＝完整主機名稱，含子網域（developer.mozilla.org）。site＝可註冊網域（mozilla.org），底下的子網域都算同一個 site。origin＝scheme ＋ hostname ＋ port，三個都要相同。</div>' +
    '<div class="gl-note"><b>developer.mozilla.org 對 support.mozilla.org</b><br>hostname 不同，site 相同，origin 不同。SameSite 把它們當同站，cookie 照帶。</div>' +
    '<div class="gl-note"><b>example.com:8080 對 example.com</b><br>hostname 相同，site 相同（判斷 site 時忽略 port），origin 不同（port 不同）。</div>' +
    '<div class="gl-note"><b>http://example.com 對 https://example.com</b><br>hostname 相同，origin 不同。只看網域時是同 site；處理 SameSite cookie 時 scheme 也算進去，所以算跨 site（schemeful same-site）。</div>' +
    '<div class="gl-note"><b>developer.mozilla.org 對 example.com</b><br>三者都不同，是跨 site。</div>' +
    '<div class="gl-note"><b>誰用哪一個</b><br>SameSite 用 site 判斷同站或跨站。同源政策（SOP）用 origin，比 site 嚴格。</div>';

  /**
   * scheme 詞條的展開內容：常見 scheme 三類、http 在區域網路的風險、對照 next-one
   * 內容寫死在本檔，不是使用者輸入；資料依據是 MDN〈What is a URL?〉（2026-01-08 修改）、
   * MDN〈Transport Layer Security〉（2026-02-28 修改）、MDN〈Set-Cookie〉（2026-09-01 修改），2026-12-01 讀取
   */
  var SCHEME_HTML =
    '<div class="gl-note"><b>常見的 scheme 有三類</b><br>http：明文傳輸，預設 port 80。https：http 外面包一層 TLS，預設 port 443。mailto：不是向伺服器要網頁，而是叫瀏覽器開啟郵件程式（MDN 只說明它的用途；常見寫法是 mailto:someone@example.com，後面接信箱而不是 //）。</div>' +
    (VAULT_ROOT
      ? '<div class="gl-note"><b>http 與 https 的完整左右對照</b><br><a href="' + VAULT_ROOT + encodeURI('backend/Session-Token-Cookie-認證系列/2-Cookie隔離邊界與跨站請求安全-Origin-SameSite-CSRF-Token與Bearer-互動版.html') + '" target="_blank" rel="noopener">Cookie 隔離邊界筆記的 URL 章節</a>：照 RFC 9110 §4.2–4.3 寫語法、預設 port、比對規則、怎麼確認伺服器身分。</div>'
      : '') +
    '<div class="gl-note"><b>為什麼 http 與 https 的差別要緊</b><br>先看下面的區域網路（LAN）。http 的請求是明文，Cookie 標頭裡的 session id 或 JWT 也是明文。同一個區域網路（例如咖啡廳 Wi-Fi）的其他裝置，只要能收到你的封包（封包嗅探，packet sniffing），就能讀到 token 並拿去冒充你。MDN 說明沒有 TLS 時，攻擊者可以讀、也可以改傳輸中的內容。</div>' +
    LAN_SVG +
    (VAULT_ROOT
      ? '<div class="gl-note"><b>延伸閱讀</b><br><a href="' + VAULT_ROOT + encodeURI('backend/公用Wi-Fi為什麼能偷看Cookie-明文HTTP-ARP欺騙與WPA2-Personal-互動版.html') + '" target="_blank" rel="noopener">公用 Wi-Fi 為什麼能偷看 Cookie：明文 HTTP、ARP 欺騙與 WPA2-Personal</a><br>重點：http 的 Cookie 標頭是明文，同一個區域網路收得到封包就讀得到；ARP 不驗證回答的人，攻擊者可以假裝成路由器，讓流量先經過他；Secure cookie 加 HTTPS 讓偷到的只是密文，HttpOnly 防的是頁面裡的 JS，跟這件事無關。</div>'
      : '') +
    '<div class="gl-note"><b>https 怎麼擋</b><br>TLS 提供三件事（MDN）：加密，攻擊者讀不到內容；完整性，不能偷偷改而不被發現；身分驗證，伺服器要證明自己是誰。</div>' +
    '<div class="gl-note"><b>cookie 的 Secure 屬性</b><br>只在 https 請求才送出這顆 cookie；MDN 說明 localhost 是例外，而且一般的 http 網站不能設定 Secure cookie。</div>' +
    '<div class="gl-note"><b>對照 next-one</b><br>lib/refresh-token.js 的 REFRESH_TOKEN cookie 是 secure: process.env.NODE_ENV === \'production\'：正式站才開，本機 http 開發不開。所以用手機連 http://區網 IP:3000 測試時，cookie 沒有 Secure，token 會明文經過區域網路，只適合在自己信任的網路做。</div>';

  /** 全站字典：key 是畫面上要比對的寫法（區分大小寫） */
  var DICT = {
    // SGML / DTD / DOCTYPE：三者一層包一層，容易混淆，特別標清楚誰定義誰
    'SGML': { full: 'Standard Generalized Markup Language，標準通用標記語言', def: 'SGML 是一種「元語言」，本身不是某種標記語言，而是用來定義其他標記語言（例如舊版 HTML）的規則系統。', hint: '元語言＝「定義語言的語言」。把 SGML 想成爸爸，HTML、DTD 都照它的規則生出來。', ex: '舊版 HTML 4.01 是 SGML 的一種應用', link: 'https://www.w3.org/TR/html401/intro/sgmltut.html', linkText: 'W3C HTML4 SGML 教學', alias: ['元語言'] },
    'DTD': { full: 'Document Type Definition，文件類型定義', def: 'DTD 是一份用 SGML 語法寫出來的「規則檔」，規定一份文件可以用哪些標籤、標籤怎麼巢狀、哪些屬性合法。', hint: '把 DTD 想成標籤的文法書。舊瀏覽器要讀它才知道 HTML 寫得合不合法。', ex: 'http://www.w3.org/TR/html4/strict.dtd', link: 'https://www.w3.org/TR/html401/sgml/dtd.html', linkText: 'W3C HTML4 DTD' },
    'DOCTYPE': { full: 'Document Type Declaration，文件類型宣告', def: 'DOCTYPE 是寫在 HTML 最上面的一行宣告。HTML5 的 <!DOCTYPE html> 只是叫瀏覽器用「標準模式」排版的開關，不再指向任何 DTD。', hint: '別跟 DTD 混：DTD 是規則檔，DOCTYPE 是宣告「這份文件屬於哪型」的那一行；HTML5 這行純粹是排版開關。', ex: '<!DOCTYPE html>', link: 'https://html.spec.whatwg.org/multipage/syntax.html#the-doctype', linkText: 'WHATWG DOCTYPE' },
    // head 常見屬性：href、rel、viewport（2026-11 補，來自 <link rel> 寫錯的問題）
    'href': { full: 'Hypertext REFerence，超文字參照', def: 'href 是 HTML 屬性，寫的是「要連到哪裡」的網址或路徑。<a> 用它指定連結目的地，<link> 用它指定要載入的檔案位置。', hint: 'hypertext（超文字＝可點的連結文字）＋ ref（reference，參照）。口訣：href 回答「在哪裡」，rel 回答「是什麼關係」。', ex: '<link rel="stylesheet" href="./style.css">', link: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/link', linkText: 'MDN <link>' },
    'rel': { full: 'relationship，關係', def: 'rel 是 <link> 與 <a> 的屬性，說明「目標檔案跟這份文件是什麼關係」，值是關鍵字，例如 stylesheet、icon、preload，不是路徑。', hint: 'rel＝relation（關係）。路徑寫在 href，不要塞進 rel，否則瀏覽器會靜默忽略。', ex: 'rel="stylesheet"', link: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/link', linkText: 'MDN <link>' },
    'viewport': { full: 'viewport，視埠（可視區域）', def: 'viewport 是瀏覽器用來顯示網頁的那塊區域。手機沒寫 viewport meta 時，會假裝有約 980px 寬來排版再縮小，所以要寫 width=device-width 讓它用裝置真實寬度。', hint: 'view＋port＝「看出去的窗口」。手機像一個小窗口，要告訴它窗口多寬就排多寬。', ex: '<meta name="viewport" content="width=device-width, initial-scale=1.0">', link: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport', linkText: 'MDN viewport meta' },
    'cqw': { full: 'container query width，容器寬度單位', def: 'cqw 是「容器」內容區寬度的 1%，90cqw 等於容器寬度的 90%。', hint: 'cq＝container query，w＝width。跟 vw 一樣，只是基準從視窗換成容器。', ex: 'width: min(90cqw, 600px)' },
    'cqh': { full: 'container query height，容器高度單位', def: 'cqh 是「容器」內容區高度的 1%。容器要設 container-type: size，而且要有明確的 height，cqh 才有值。', hint: 'cq＝container query，h＝height。跟 vh 一樣，只是基準從視窗換成容器。', ex: 'height: calc(100cqh - 150px)' },
    'container-type': { full: 'CSS 屬性，宣告「這個元素是容器」', def: 'container-type 讓元素變成容器，後代才能用 cqw、cqh 量它的大小。size 量寬和高，inline-size 只量寬。', hint: '沒宣告就沒有容器，cq 單位會退回視窗單位。', ex: 'container-type: size' },
    'seg:header': { title: '第 1 段 header', full: 'JOSE Header，JWT 的標頭', def: 'header 段寫著這顆 token 用哪個演算法簽章，原本是 JSON，放進 token 前先做 Base64url 編碼。', hint: 'eyJ 開頭＝{" 編碼後的樣子，看到 eyJ 就知道底下是 JSON。', html:
      '<div class="gl-steps">' +
      '<div class="gl-step"><span class="gl-lab">原始內容（JSON）</span><code>{&quot;alg&quot;:&quot;HS256&quot;,&quot;typ&quot;:&quot;JWT&quot;}</code></div><div class="gl-arrow">↓</div><div class="gl-step"><span class="gl-lab">轉成 UTF-8 位元組</span><code>7b 22 61 6c 67 22 3a … 7d（共 27 bytes）</code></div><div class="gl-arrow">↓</div><div class="gl-step"><span class="gl-lab">BASE64URL 編碼後（放進 token）</span><code>eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9</code></div>' +
      '</div><div class="gl-note"><b>為什麼編碼後長這樣</b><br>1. 英文字母、數字、符號（ASCII 字元）在 UTF-8 裡 1 個字元＝1 個 byte，所以這段 JSON 27 個字元＝27 bytes。中文 1 個字＝3 bytes。<br>2. Base64url 每 3 bytes 換成 4 個字元：27 bytes ÷ 3 ＝ 9 組，9 × 4 ＝ 36 個字元，剛好整除，不用補位。<br>3. 第 1 組 {&quot;a 的位元組是 7B 22 61，切成 4 個 6 bits 是 30、50、9、33，查表得到 e、y、J、h，所以 JWT 都是 eyJ 開頭。</div><div class=\"gl-note\"><b>對應的語法（Node.js）</b><div class=\"gl-ex\">Buffer.from(&#39;{&quot;alg&quot;:&quot;HS256&quot;,&quot;typ&quot;:&quot;JWT&quot;}&#39;).toString(&#39;base64url&#39;)</div>把字串轉成 UTF-8 位元組（Buffer），再編碼成 Base64url。反過來解碼：<div class=\"gl-ex\">Buffer.from(&#39;eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9&#39;, &#39;base64url&#39;).toString(&#39;utf8&#39;)</div>Base64url 是編碼不是加密，任何人都能解回原本的 JSON。</div>', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-7.1', linkText: 'RFC 7515 §7.1' },
    'seg:payload': { title: '第 2 段 payload', full: 'JWT Claims Set，JWS 稱為 payload', def: 'payload 段裝著 claims（使用者是誰、何時過期），原本是 JSON，放進 token 前先做 Base64url 編碼。', hint: '跟 header 一樣是 JSON，所以也是 eyJ 開頭。內容沒有加密，不要放密碼。', html:
      '<div class="gl-steps">' +
      '<div class="gl-step"><span class="gl-lab">原始內容（JSON）</span><code>{&quot;sub&quot;:&quot;42&quot;,&quot;exp&quot;:1763884800}</code></div><div class="gl-arrow">↓</div><div class="gl-step"><span class="gl-lab">BASE64URL 編碼後（放進 token）</span><code>eyJzdWIiOiI0MiIsImV4cCI6MTc2Mzg4NDgwMH0</code></div>' +
      '</div><div class="gl-note">sub 是使用者編號，exp 是到期時間（Unix 秒數）。<br>長度推算：29 個 ASCII 字元＝29 bytes。前 27 bytes 是 9 組，編成 36 個字元。剩下 2 bytes 編成 3 個字元，原本要補 1 個 = 湊滿 4 個，Base64url 省略，所以總共 39 個字元。</div><div class=\"gl-note\"><b>對應的語法（Node.js）</b><div class=\"gl-ex\">Buffer.from(JSON.stringify({ sub: &#39;42&#39;, exp: 1763884800 })).toString(&#39;base64url&#39;)</div>JSON.stringify 先把物件變成 JSON 字串，再轉位元組、編碼。實務上 jose 的 SignJWT 會自動做這一步。</div>', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-7.1', linkText: 'RFC 7515 §7.1' },
    'seg:signature': { title: '第 3 段 signature', full: 'JWS Signature，簽章', def: 'signature 段是用 secret 對前兩段算出的 HMAC-SHA256 結果，原本是 32 bytes 的二進位資料，放進 token 前同樣要做 Base64url 編碼。', hint: 'signature 不是 JSON，所以不是 eyJ 開頭，看起來像亂碼。', html:
      '<div class="gl-steps">' +
      '<div class="gl-step"><span class="gl-lab">被簽的內容（前兩段用點接起來）</span><code>eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0MiIsImV4cCI6MTc2Mzg4NDgwMH0</code></div><div class="gl-arrow">↓</div><div class="gl-step"><span class="gl-lab">HMAC-SHA256(secret, 上一行) 的結果：32 bytes 二進位（以 16 進位顯示）</span><code>6979db8734fb8351bf3e99167a0e035ccc6d2c318eb857a3ecba44ecca348d43</code></div><div class="gl-arrow">↓</div><div class="gl-step"><span class="gl-lab">BASE64URL 編碼後（放進 token）</span><code>aXnbhzT7g1G_PpkWeg4DXMxtLDGOuFej7LpE7Mo0jUM</code></div>' +
      '</div><div class="gl-note">範例 secret 是 demo-secret，只供示範。二進位不能直接放進文字格式的 token，所以 signature 也一定要 Base64url 編碼。<br>長度推算：32 bytes 是 10 組又 2 bytes，10 × 4 ＋ 3 ＝ 43 個字元。</div><div class=\"gl-note\"><b>對應的語法（Node.js）</b><div class=\"gl-ex\">require(&#39;crypto&#39;).createHmac(&#39;sha256&#39;, secret).update(header + &#39;.&#39; + payload).digest(&#39;base64url&#39;)</div>createHmac 用 secret 建立 HMAC-SHA256 計算器，update 放進被簽的內容，digest(&#39;base64url&#39;) 算出 32 bytes 並直接輸出 Base64url 字串。</div>', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-7.1', linkText: 'RFC 7515 §7.1' },
    'header.payload.signature': { full: 'JWT 的 Compact Serialization（RFC 7515 §7.1、RFC 7519 §1）', def: 'JWT 是三段字串用點串起來，每一段在放進 token 之前都已經做過 Base64url 編碼。', hint: '三段都「先 Base64url，再用點串」。看到 eyJ 開頭就是 {" 編碼後的樣子。', html:
      '<div class="gl-fmt">' +
      '<div class="gl-seg"><b>header</b><code>BASE64URL(UTF8(header JSON))</code><code class="gl-raw">{"alg":"HS256","typ":"JWT"}</code><code class="gl-enc">eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9</code></div>' +
      '<div class="gl-dot">.</div>' +
      '<div class="gl-seg"><b>payload</b><code>BASE64URL(claims JSON)</code><code class="gl-raw">{"sub":"42","exp":1763884800}</code><code class="gl-enc">eyJzdWIiOiI0MiIsImV4cCI6MTc2Mzg4NDgwMH0</code></div>' +
      '<div class="gl-dot">.</div>' +
      '<div class="gl-seg"><b>signature</b><code>BASE64URL(HMAC-SHA256(secret, 前兩段))</code><code class="gl-raw">32 bytes 二進位（HS256 的簽章是 HMAC-SHA256 的輸出）</code><code class="gl-enc">aXnbhzT7g1G_PpkWeg4DXMxtLDGOuFej7LpE7Mo0jUM</code></div>' +
      '</div>' +
      '<div class="gl-legend">每一欄由上到下：公式 → 編碼前 → 編碼後。範例 secret 是 demo-secret，只供示範。</div>' +
      '<div class="gl-note">固定用 Base64url，不能選一般 Base64：一般 Base64 的 + / = 在網址裡有特殊意義。唯一例外是一般 JWS 可以設 b64:false 讓 payload 不編碼，JWT 不得使用。</div>',
      link: 'https://www.rfc-editor.org/rfc/rfc7515#section-7.1', linkText: 'RFC 7515 §7.1 Compact Serialization' },
    'JWT': { full: 'JSON Web Token，RFC 7519', def: 'JWT 把一組 claims 寫成 JSON 物件，再裝進 JWS（簽章）或 JWE（加密）的外殼，當作登入憑證。', hint: 'T＝Token＝門票。票面印的字是 claims，防偽鋼印是借 JWS 蓋上去的。', ex: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.xxxxx', link: 'https://www.rfc-editor.org/rfc/rfc7519', linkText: 'RFC 7519' },
    'JWS': { full: 'JSON Web Signature，RFC 7515', def: 'JWS 是通用的「簽章信封」格式：header、payload、signature 三段合起來叫一個 JWS，裡面可以裝任何資料。', hint: 'S＝Signature＝蓋章。蓋章只防竄改，不防偷看。', ex: 'header.payload.signature（Compact 寫法）', link: 'https://www.rfc-editor.org/rfc/rfc7515', linkText: 'RFC 7515' },
    'JWE': { full: 'JSON Web Encryption，RFC 7516', def: 'JWE 是通用的「加密信封」格式，共 5 段，沒有金鑰的人看不到內容。', hint: 'E＝Encryption＝上鎖。JWS 是透明袋加封條，JWE 是上鎖的保險箱。', ex: 'header.encryptedKey.iv.ciphertext.tag', link: 'https://www.rfc-editor.org/rfc/rfc7516', linkText: 'RFC 7516' },
    'claims': { alias: ['claim', 'Claims'], full: 'JWT 宣告（JWT 規格的用語）', def: 'claims 是 JWT 對某個主體（通常是使用者）的一條條陳述，每條都是「名稱：值」。', hint: 'claim＝「我宣稱」。這張票宣稱：持有人是 42 號、7 天後過期。', ex: '{"sub":"42","exp":1763884800}', link: 'https://www.rfc-editor.org/rfc/rfc7519#section-4', linkText: 'RFC 7519 §4' },
    'payload': { alias: ['Payload', '酬載'], full: '酬載（JWS 規格的用語）', def: 'payload 是信封裡被簽章保護的那段內容。JWS 不管裡面裝什麼，一律叫 payload。', hint: 'pay＋load＝運輸業「真正收錢的貨」：卡車上扣掉車殼、包裝後真正要送的東西。', ex: 'JWT 時 payload 就是 claims 那個 JSON', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-2', linkText: 'RFC 7515 §2' },
    'header': { alias: ['Header'], full: 'JOSE Header，標頭', def: 'header 是第 1 段，寫著用哪個演算法（alg）、是什麼類型（typ）。', hint: '信封外面的「拆封說明」：告訴收件人用哪種方法驗。', ex: '{"alg":"HS256","typ":"JWT"}', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-4', linkText: 'RFC 7515 §4' },
    'signature': { alias: ['Signature'], full: '簽章（第 3 段）', def: 'signature 是用金鑰對「header.payload」算出來的值，內容改一個字就對不上。', hint: '鋼印：蓋在內容上，不在內容裡。payload 本身仍是明文。', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-5.1', linkText: 'RFC 7515 §5.1' },
    'MAC': { alias: ['訊息鑑別碼', 'Message Authentication Code'], full: 'Message Authentication Code，訊息鑑別碼', def: 'MAC 是統稱：用對稱金鑰（算的一方和驗的一方拿同一把）對訊息算出一段固定長度的 tag，證明資料沒被改過、而且出自持有同一把金鑰的人。改用私鑰簽、公鑰驗的叫數位簽章，不叫 MAC。', ex: 'tag = MAC(K, m)：K 是原始 secret，接收方用同一把 K 重算 tag，再用常數時間比對', hint: 'MAC＝有鑰匙的 digest。不是 Mac 電腦，也不是網卡的 MAC 位址。', link: 'https://www.rfc-editor.org/rfc/rfc2104', linkText: 'RFC 2104' },
    'HMAC': { full: 'Hash-based Message Authentication Code', def: 'HMAC 是 MAC 的一種做法：用雜湊函式（例如 SHA-256）搭配 secret 算兩層，內層先算。', hint: 'H＝Hash。HS256＝HMAC＋SHA-256。', ex: 'SHA-256((K⊕opad) ‖ SHA-256((K⊕ipad) ‖ m))', link: 'https://www.rfc-editor.org/rfc/rfc2104', linkText: 'RFC 2104' },
    'ipad': { full: 'inner pad，HMAC 內層常數', def: 'ipad 是 0x36 重複 64 次的固定公開常數，HMAC 用 K\' ⊕ ipad 算出 64 bytes 的內層子鑰匙 k_in。', hint: 'i＝inner（內層）。0x36＝00110110。', link: 'https://www.rfc-editor.org/rfc/rfc2104#section-2', linkText: 'RFC 2104 §2' },
    'opad': { full: 'outer pad，HMAC 外層常數', def: 'opad 是 0x5C 重複 64 次的固定公開常數，HMAC 用 K\' ⊕ opad 算出 64 bytes 的外層子鑰匙 k_out。', hint: 'o＝outer（外層）。0x5C＝01011100，跟 0x36 有 4 個位元不同。', link: 'https://www.rfc-editor.org/rfc/rfc2104#section-2', linkText: 'RFC 2104 §2' },
    'k_out': { alias: ['k_in'], full: 'HMAC 的外層／內層子鑰匙', def: 'k_out ＝ K\' ⊕ opad，k_in ＝ K\' ⊕ ipad。K\' 是 secret 補 0x00 補到 64 bytes 的結果，所以兩把子鑰匙都是 64 bytes，剛好占滿 SHA-256 的一個區塊。', hint: '先補零成 K\'，再逐格 XOR：長度跟著 K\' 走，不是 XOR 變出來的。', ex: 'secret「demo-secret」11 bytes → 補 53 個 0x00 → K\' 64 bytes → ⊕ opad → k_out 64 bytes', link: 'https://www.rfc-editor.org/rfc/rfc2104#section-2', linkText: 'RFC 2104 §2' },
    '16 進位': { alias: ['十六進位', 'hex', 'hexadecimal'], full: 'Hexadecimal，16 進位表示法', def: '16 進位用 0～9 和 A～F 共 16 個符號，1 個符號代表 4 bits，所以 1 byte（8 bits）剛好寫成 2 個 16 進位數字，範圍 00～FF。', hint: '0x 是前綴，告訴你後面是 16 進位：0x5C ＝ 0101 1100 ＝ 十進位 92。', ex: '字母 d 的 UTF-8 是 1 byte，寫成 0x64' },
    'UTF-16': { alias: ['UTF-16 code unit'], full: 'Unicode Transformation Format 16-bit（ISO 10646 的寫法是 UCS Transformation Format，UCS＝Universal Coded Character Set）', def: 'UTF-16 是一種編碼方式：把 Unicode 的每個字（code point）轉成 1 個或 2 個 16 bits 的單位（code unit）。U+0000～U+FFFF 用 1 個單位（2 bytes），超過 U+FFFF（例如 emoji）用 2 個單位（4 bytes），這一對叫代理對。', hint: 'UTF＝Unicode Transformation Format，16＝每個單位 16 bits。JS 字串的 length 數的是 code unit，不是字，所以一個 emoji 的 length 是 2。', ex: '😀 是 U+1F600 → 兩個單位 0xD83D 0xDE00，"😀".length ＝ 2', link: 'https://tc39.es/ecma262/#sec-ecmascript-language-types-string-type', linkText: 'ECMAScript：String 型別（UTF-16 code unit）' },
    'border-box': { full: 'border box（background-origin 的值；box-sizing 也有同名值）', def: '在 background-origin 裡，border-box 是「連邊框一起算」的那一圈，圖的起點在邊框外緣。注意 box-sizing: border-box 是另一個屬性的同名值，意思是 width 把 padding 與邊框算進去。', hint: 'border＝邊框；box＝方塊。border-box＝把邊框也包進來的方塊，最外面的一圈。', link: 'https://www.w3.org/TR/css-backgrounds-3/#the-background-origin', linkText: 'CSS Backgrounds 3：background-origin' },
    'padding-box': { full: 'padding box，內距方塊（background-origin 的初始值）', def: 'padding-box 是邊框內側那一圈，包含 padding 與 content，不含邊框。圖的起點在邊框內緣，padding 區的左上角直接貼著邊框。', hint: 'padding-box ＝ 去掉邊框的 border-box。是預設值，所以平常背景圖像是貼著邊框內側開始排。', link: 'https://www.w3.org/TR/css-backgrounds-3/#the-background-origin', linkText: 'CSS Backgrounds 3：background-origin' },
    'content-box': { full: 'content box，內容方塊', def: 'content-box 只有 content，不含 padding 與邊框。圖的起點在 content 的左上角，所以圖和邊框之間會留一圈 padding 的寬度。', hint: 'content-box ＝ 去掉 padding 的 padding-box，最裡面的一圈。縮進去的是 padding，不是 margin。', link: 'https://www.w3.org/TR/css-backgrounds-3/#the-background-origin', linkText: 'CSS Backgrounds 3：background-origin' },
    'Merkle–Damgård': { alias: ['Merkle-Damgård', 'Merkle–Damgård 結構', 'MD 結構'], full: 'Merkle–Damgård construction（1989，Merkle 與 Damgård 各自提出）', def: 'Merkle–Damgård 是一種雜湊結構：先把輸入 padding 成區塊的整數倍，再把區塊一塊一塊交給壓縮函式，每塊都接著上一塊的內部狀態算，最後的狀態就是輸出。MD5、SHA-1、SHA-256 都用它。', hint: '像接力賽：每一棒（區塊）接過上一棒的狀態繼續跑。缺點也在這裡：拿到輸出等於拿到最後一棒的狀態，攻擊者可以接著往下跑，這就是長度延伸攻擊，HMAC 用兩層雜湊擋掉。SHA-3 改用海綿結構，沒有這個問題。', ex: '狀態₀ → 壓縮(狀態₀, 區塊1) → 壓縮(狀態₁, 區塊2) → … → 輸出', link: 'https://csrc.nist.gov/pubs/fips/180-4/upd1/final', linkText: 'FIPS 180-4' },
    'block size': { alias: ['區塊大小'], full: 'Block size，雜湊函式一次處理的區塊長度', def: 'block size 是壓縮函式一次吃進去的長度：SHA-256 是 64 bytes（512 bits），SHA-384／SHA-512 是 128 bytes。HMAC 把金鑰補到剛好一個 block size。', hint: '跟輸出長度不同：SHA-256 一次吃 64 bytes，吐出 32 bytes。', link: 'https://csrc.nist.gov/pubs/fips/180-4/upd1/final', linkText: 'FIPS 180-4' },
    'tag': { alias: ['authentication tag'], full: 'Authentication tag，鑑別標籤', def: 'tag 是 MAC 算出來、附在訊息後面一起送的固定長度值，接收方用它核對訊息。JWS 把這個值放在第 3 段，名稱統一叫 signature。', hint: '像行李上綁的吊牌：附在東西外面，不改變東西本身。', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-2', linkText: 'RFC 7515 §2' },
    'digest': { full: '摘要', def: 'digest 是雜湊函式的輸出，沒有金鑰，誰都算得出來，只能檢查資料有沒有損壞。', hint: 'digest＝消化：把一大段資料消化成固定長度的一小段。', ex: 'SHA-256("abc")' },
    'preimage': { alias: ['Preimage', 'pre-image', '原像', '預像'], full: 'preimage，原像（預像）', def: 'preimage 是「算出某個雜湊值之前的輸入」。函數 f(x) ＝ y 裡，y 叫像（image），所有對應到 y 的 x 就是 y 的 preimage。原像阻抗性是說：只拿到 y，找不出任何一個 x。', hint: 'pre＋image＝「成像之前」。雜湊值是像，原文是像之前的東西。口訣：給 y 找 x ＝ 第一原像；給 x₁ 找另一個 x₂ ＝ 第二原像。', ex: 'f(x) ＝ SHA-256(x)；已知 y，要找任一 x 使 SHA-256(x) ＝ y', link: 'https://csrc.nist.gov/glossary/term/hash_function', linkText: 'NIST CSRC：hash function' },
    'SHA-256': { full: 'Secure Hash Algorithm 256', def: 'SHA-256 不管輸入多長，一律輸出 256 bits（32 bytes）。', hint: '256＝輸出長度，不是金鑰長度。256 ÷ 8＝32 bytes。', link: 'https://csrc.nist.gov/pubs/fips/180-4/upd1/final', linkText: 'FIPS 180-4' },
    'Base64url': { alias: ['base64url'], full: '網址安全的 Base64', def: 'Base64url 把位元組換成 64 種網址安全的字元，把 + 換成 -、/ 換成 _，並去掉結尾的 =。', hint: '是「編碼」不是「加密」，誰都解得開。eyJ 開頭＝{"。', ex: "Buffer.from('{\"a\":1}').toString('base64url')", html: '<div class="gl-note"><b>實例：產生 HS256 的 secret</b><div class="gl-ex">node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64url\'))"</div>這行的主要目的是產生 secret：randomBytes(32) 向作業系統要 32 bytes（256 bits）的密碼學安全亂數。Base64url 只負責最後一步，把這段二進位資料編碼成文字，才能貼進 .env 或環境變數。</div><div class="gl-note"><b>編碼不是轉義</b><br>轉義（percent-encoding）只挑出特殊字元個別改寫，例如空格 → %20、+ → %2B，其他字元不動。<br>Base64url 把整段資料每 6 bits 查一次表，全部重寫。+ 換成 -、/ 換成 _ 是換掉「字母表裡第 62、63 號字元」，不是改寫原文裡的 + 和 /。= 則是補位符號，JWT 直接省略。<br>例：a+b c → 轉義後 a%2Bb%20c，Base64url 後 YStiIGM。<br>所以 Base64url 是 Base64 的「編碼變體」：演算法相同，只換字母表與補位規則。</div>', link: 'https://www.rfc-editor.org/rfc/rfc4648#section-5', linkText: 'RFC 4648 §5' },
    'secret': { full: '共用密鑰（對稱金鑰）', def: 'secret 是 HS256 發 token 和驗 token 共用的同一把金鑰。', hint: '同一把鑰匙開關兩邊：誰拿到它，誰就能偽造任何人的 token。' },
    'Compact Serialization': { full: '精簡序列化', def: 'Compact Serialization 把各段用點（.）串成一整行字串，可以放進網址或 HTTP header。', hint: 'compact＝壓成一行，像折好的票根。JWT 只能用這種。', ex: 'xxxxx.yyyyy.zzzzz', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-7.1', linkText: 'RFC 7515 §7.1' },
    'JSON Serialization': { full: 'JSON 序列化', def: 'JSON Serialization 用 JSON 物件表示 JWS，一份 payload 可以帶好幾個簽章，也可以有不受保護的 header。', hint: '像一份公文，上面可以蓋好幾個單位的章。JWT 不能用這種。', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-7.2', linkText: 'RFC 7515 §7.2' },
    'registered claims': { alias: ['Registered Claims'], full: '註冊宣告（RFC 7519 §4.1）', def: 'registered claims 是 RFC 7519 事先登記好名字的 7 個 claim：iss、sub、aud、exp、nbf、iat、jti。', hint: '「登記在案」的欄位，大家都看得懂。名字只有 3 個字母，是為了讓 token 短。', link: 'https://www.rfc-editor.org/rfc/rfc7519#section-4.1', linkText: 'RFC 7519 §4.1' },
    'exp': { full: 'Expiration Time，到期時間', def: 'exp 是 token 的到期時間，單位是 Unix 秒數。', hint: 'exp＝expire（到期）。', ex: '"exp": 1763884800', link: 'https://www.rfc-editor.org/rfc/rfc7519#section-4.1.4', linkText: 'RFC 7519 §4.1.4' },
    'iat': { full: 'Issued At，簽發時間', def: 'iat 記錄 token 是什麼時候發出的，單位是 Unix 秒數。', hint: 'i-at＝issued at，「在幾點發出」。', link: 'https://www.rfc-editor.org/rfc/rfc7519#section-4.1.6', linkText: 'RFC 7519 §4.1.6' },
    'detached payload': { alias: ['分離式簽章'], full: '分離式 payload（RFC 7515 附錄 F）', def: 'detached payload 是 token 裡不帶 payload，原文由雙方另外傳，只傳簽章。', hint: 'detached＝拆開：簽章和原文分頭寄。', link: 'https://www.rfc-editor.org/rfc/rfc7515#appendix-F', linkText: 'RFC 7515 Appendix F' },
    'b64:false': { full: 'Unencoded Payload Option（RFC 7797）', def: 'b64:false 寫在 header，讓一般 JWS 的 payload 不做 Base64url 編碼。JWT 不得使用。', hint: 'b64＝base64。false＝這次 payload 不 base64。', link: 'https://www.rfc-editor.org/rfc/rfc7797', linkText: 'RFC 7797' },
    'IV': { full: 'Initialization Vector，初始化向量', def: 'IV 是每次加密都換的一段隨機值，讓同一句話加密兩次也長得不一樣。', hint: '洗牌的起手位置：每次起點不同，結果就不同。IV 不用保密，但不能重複用。' },
    'salt': { full: '鹽', def: 'salt 是加在密碼或金鑰推導前面的隨機值，讓相同輸入算出不同結果。', hint: '撒鹽：同樣的菜撒不同的鹽，味道就不同，擋掉事先算好的彩虹表。' },
    'nonce': { alias: ['Nonce'], full: 'Number used ONCE，只用一次的數字', def: 'nonce 是你自己隨機產生、只准用一次的一串值：先記下來並送出去，之後回來的資料裡必須帶著同一串；對得上才算是「這一次」的回應，對不上就是舊的或別人的。', hint: 'n-once＝only once。像去櫃台領餐：先自己想一個暗號 banana-37 告訴店員，領到的收據上必須印著 banana-37。拿上週的舊收據來，暗號對不上，就不收。', ex: 'nonce=abc123（送出去）→ id_token 內也有 "nonce":"abc123"（回來）→ 相同才放行', html:
      '<div class="gl-note"><b>在整件事的哪個位置（LINE 登入，OpenID Connect）</b><br>1. 我們的後端產生一串隨機的 nonce，暫存在 session。<br>2. 把它放進導向 LINE 的網址送出去。<br>3. LINE 回來的 id_token（有簽章的身分證明）裡，會原樣帶著這串 nonce。<br>4. 後端拿 token 裡的 nonce 跟 session 暫存的比對，相同才登入。<br>5. 不管成功或失敗，都把暫存的刪掉，所以只能用一次。</div>' +
      '<div class="gl-note"><b>它防什麼：重放攻擊（replay）</b><br>攻擊者偷到一顆「舊的」id_token，想再拿來登入。但這一輪登入我們新產生的 nonce 跟舊 token 裡的不同，比對失敗，舊 token 就用不了。</div>' +
      '<div class="gl-note"><b>跟 state 的差別</b><br>兩個都是「送出去、原樣回來、比對」的一次性隨機值，差在回來的位置：state 在回傳網址上，用來確認「這個請求是我發起的」（防 CSRF）；nonce 在簽章過的 id_token 裡，用來確認「這顆 token 屬於這一次登入」（防重放）。</div>' +
      '<div class="gl-note"><b>本專案</b><br>lib/line-login.js 第 107 行產生 nonce，第 171–173 行把 token 內的 nonce 與 session 裡的比對；第 126 行的註解說明 state 與 nonce 不論成敗都刪除。</div>' +
      '<div class="gl-note"><b>同一個字在別的領域</b><br>加密的 nonce（例如 AES-GCM）要求「同一把金鑰下不能重複用」，作用類似 IV；CSP（Content Security Policy，內容安全政策）的 script nonce 是每次回應換一個。三者共通點都是「一次一個、不重複」，但用途不同。這些屬於一般知識，沒有逐一重讀規格。</div>' },
    'Date.now': { alias: ['Date.now()'], full: 'Date.now()，現在的時間戳（毫秒）', def: 'Date.now() 是 Date 的靜態方法（不用 new），回傳「從 1970-01-01 00:00:00 UTC（紀元，epoch）到現在」經過的毫秒數，是一個整數。拿兩次的結果相減，就是經過幾毫秒。精度 1 毫秒；要更精細的計時用 performance.now()。', hint: 'now＝現在。像碼錶的「按下去那一刻」：t0 = Date.now() 按起跑，Date.now() - t0 看跑了幾毫秒。', ex: 'const t0 = Date.now(); /* 做事 */ console.log(Date.now() - t0 + " ms")', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/now', linkText: 'MDN Date.now()' },
    '127.0.0.1': { alias: ['localhost', 'loopback', '回送位址'], full: '127.0.0.1，本機位址（IPv4 loopback，回送位址）', def: '127.0.0.1 是 IPv4 的回送位址：送往這個位址的封包不會離開這台電腦，只會繞回自己。localhost 是對應的名稱，通常會被解析成 127.0.0.1。伺服器只監聽 127.0.0.1 時，只有本機的程式連得進來，區網裡其他電腦連不到。', hint: 'loop＋back＝繞一圈回來。像對著鏡子講話，話不出門，自己聽到。127.0.0.1＝門牌號碼，localhost＝門牌上寫的暱稱。', ex: 'server.listen(0, "127.0.0.1") // 只開給本機；省略 host 會聽 :: 或 0.0.0.0，別台機器也連得進來', link: 'https://nodejs.org/api/net.html#serverlistenport-host-backlog-callback', linkText: 'Node.js net.Server.listen' },
    'resolves to': { alias: ['resolve to', 'resolved to', 'resolves with'], full: 'resolves to，（Promise）完成時，結果值是……', def: 'resolves to 是 Promise 的用語：「A Promise that resolves to X」是「一個完成時結果值為 X 的 Promise」。例如 fetch 回傳 A Promise that resolves to a Response object，意思是 Promise 完成後，await 它會拿到 Response 物件。它描述的是 Promise 完成時「帶著什麼值」，不是 Promise 本身會變成那個東西。', hint: 'resolve＝解決、了結。Promise＝取餐號碼牌，resolves to＝叫到號時領到的那份餐。號碼牌（Promise）還是號碼牌，餐（值）才是 X。', ex: "const res = await fetch(url) // fetch 回傳的 Promise resolves to Response；await 取出 res\nconst data = await res.json() // res.json() 回傳另一個 Promise，resolves to JS 物件", link: 'https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch', linkText: 'MDN Window.fetch() Return value' },
    'new Promise': { alias: ['new Promise()'], full: 'new Promise，自己建立一個 Promise', def: 'new Promise((resolve, reject) => {...}) 會把兩個函式交給你：呼叫 resolve 讓這個 Promise 變 fulfilled，呼叫 reject 讓它變 rejected。括號裡的參數名稱可以隨便取（例如 ok、done），跟 response.ok 無關。常用來把「做完會呼叫回呼」的舊式寫法，包成能 await 的 Promise。', hint: 'new Promise＝自己開一張取餐號碼牌：事情做完時呼叫 resolve，號碼牌就亮「可以領了」。', ex: 'await new Promise((done) => server.listen(0, "127.0.0.1", done)) // listen 開始監聽時呼叫 done，Promise 完成，await 才往下走', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/Promise', linkText: 'MDN Promise() 建構函式' },
    'Service Worker': { alias: ['service worker', 'Service Workers', 'ServiceWorker', 'service workers'], full: 'Service Worker，服務工作者（坐在網頁與網路之間的代理）', def: 'Service Worker 是一支在背景執行的 JavaScript 檔，註冊在某個網站（origin）底下。它坐在網頁、瀏覽器與網路之間，可以攔截這個網站發出的每一個請求，決定放行、回快取，或改寫回應，所以能做到離線瀏覽。它沒有 DOM，跟主程式跑在不同執行緒。', hint: 'service＝服務，worker＝工人：替網站在背景打工的工人。比喻成大樓門口的警衛，每個請求進出都要先經過他，他看 req.url 決定怎麼處理。', ex: "self.addEventListener('fetch', (e) => { console.log(e.request.url) })", link: 'https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API', linkText: 'MDN Service Worker API', html:
      '<div class="gl-note"><b>在整件事的位置</b><br>平常的 fetch 是「頁面主動發請求」。Service Worker 是「在請求出門前先攔下來」的中間人：頁面 → Service Worker → 網路。所以它跟 fetch、Request、Response 是同一條線上的東西。</div>' +
      '<div class="gl-note"><b>三個生命週期階段（依 MDN）</b><br>1. Download（下載）：第一次造訪時下載 sw.js。<br>2. Install（安裝）：常拿來預先快取離線要用的檔案。<br>3. Activate（啟用）：常拿來清掉舊版快取。</div>' +
      '<div class="gl-note"><b>限制（依 MDN）</b><br>a. 只能在安全環境：HTTPS，或本機的 http://localhost。<br>b. 沒有 DOM，不能用同步 XHR 與 Web Storage。<br>c. 跑在不同執行緒，跟主程式不共用變數。</div>' +
      '<div class="gl-note"><b>跟你的專案</b><br>next-one 目前沒有使用 Service Worker（專案內搜尋不到 serviceWorker 或 sw.js）。這個詞條是為了理解 req.url 常出現的情境。完整示範見筆記：frontend-docs/web-platform/fetch-Response-ok與HTTP狀態碼-Request-url-互動版.html。</div>' },
    'res.ok': { alias: ['response.ok', 'Response.ok'], full: 'res.ok，Response 物件的布林屬性', def: 'res.ok 是 fetch 回傳的 Response 物件上的唯讀屬性：狀態碼在 200～299 時為 true，其他（含 3xx、4xx、5xx）都是 false。它只看狀態碼，不代表內容能不能解析。ok 定義在 Response.prototype 上（唯讀 getter），不在物件自己身上，所以 Object.keys(res) 與 JSON.stringify(res) 看不到它。伺服器端的 req（IncomingMessage）和 res（ServerResponse）沒有 ok。', hint:'ok＝一切順利。只有 2 開頭的碼算 ok；3 開頭是「換地方了」，不算。', ex: "const res = await fetch('/api/x'); if (!res.ok) throw new Error(res.status)", link: 'https://developer.mozilla.org/en-US/docs/Web/API/Response/ok', linkText: 'MDN Response.ok' },
    // getter：res.ok 這類「讀的時候才算」的屬性（2026-12-17）
    'getter': { alias: ['唯讀 getter', 'get 語法'], full: 'getter，讀取屬性時才執行的函式', def: 'getter 是綁在物件屬性上的函式：讀那個屬性的時候才執行它。MDN 原句：The get syntax binds an object property to a function that will be called when that property is looked up。res.ok 就是這樣：讀它時才用 status 算出 true 或 false。', hint: 'get＝拿：伸手去拿的那一刻才做事。寫法上看起來像屬性（res.ok），背後其實是函式，所以不用加括號。', ex: 'const box = { n: 2, get double() { return this.n * 2 } }\nbox.double  // 4，讀取時才計算，不寫 ()', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/get', linkText: 'MDN get（頁面最後修改 2026-11-02）' },
    'Symbol': { alias: ['Symbol(…)'], full: 'Symbol，保證唯一的值', def: 'Symbol 是 JavaScript 的一種原始值，每次 Symbol() 建出來的都不一樣，常拿來當不會和別人撞名的屬性鍵。印出的 Symbol(kCapture)，括號裡是建立時給的描述字。', hint: '像兩把貼了同樣標籤的鑰匙：標籤一樣，鑰匙還是兩把。', ex: "Symbol('a') === Symbol('a') // false", link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol', linkText: 'MDN Symbol' },
    'trailer': { alias: ['trailer fields', 'trailer section', '尾端欄位'], full: 'trailer，放在內容後面的欄位', def: 'HTTP 訊息裡放在內容之後的欄位。有些資料（例如完整性檢查值）要內容處理完才有，就用 trailer 帶。HTTP/1.1 要搭配 chunked 傳輸。', hint: 'header 在頭（head），trailer 拖在後面（trail＝拖著走）。', ex: "res.addTrailers({ 'x-checksum': 'abc123' })", link: 'https://www.rfc-editor.org/rfc/rfc9110#section-6.5', linkText: 'RFC 9110 §6.5（Internet Standard，2022-06）' },
    'instanceof': { full: 'instanceof，檢查物件是不是某個類別的實例', def: 'a instanceof B 檢查 B.prototype 有沒有出現在 a 的原型鏈上，結果是 true 或 false。', hint: 'instance＝實例，of＝的：問「a 是 B 的實例嗎」。', ex: 'res instanceof Response // true', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/instanceof', linkText: 'MDN instanceof' },
    'kebab-case': { alias: ['kebab case', 'Kebab case', '串燒命名法'], full: 'kebab case，用連字號連接單字的命名法', def: '用連字號 - 取代空格來寫片語，單字通常全部小寫，例如 CSS 屬性 background-color、HTML 屬性 aria-label。', hint: 'kebab＝烤肉串：單字像肉塊，- 像那根竹籤把它們串起來。', ex: 'background-color\nfont-family\naria-label', link: 'https://developer.mozilla.org/en-US/docs/Glossary/Kebab_case', linkText: 'MDN Kebab case（頁面最後修改 2025-07-11）' },
    'req.url': { alias: ['Request.url', 'request.url', 'event.request.url'], full: 'req.url，請求的網址（兩種不同東西）', def: '在 Service Worker 與 Fetch API 裡，request.url 是 Request 物件的唯讀字串屬性，值是完整的絕對網址；傳進相對網址時，會以當前頁面網址為基準補成絕對網址。注意：Node 伺服器裡的 req.url 是另一個東西，只含路徑與查詢字串，例如 /status?name=ryan。', hint: 'url＝網址。Request.url＝這個請求要去的完整地址；Node 的 req.url＝門牌號碼（只有路徑），沒有街名（網域）。', ex: "new Request('flowers.jpg').url // 瀏覽器：https://目前網站/目前資料夾/flowers.jpg", link: 'https://developer.mozilla.org/en-US/docs/Web/API/Request/url', linkText: 'MDN Request.url' },
    'JIT': { alias: ['JIT compilation', '即時編譯', 'Just-In-Time'], full: 'JIT，Just-In-Time compilation，即時編譯', def: 'JIT 是 JS 引擎「邊執行邊編譯」的做法。V8 先用 Ignition 直譯器直接執行 bytecode，不用等編譯；只有被反覆呼叫的熱點函式，才由 TurboFan 在執行途中編成機器碼加速。所以 JIT 發生在執行階段，不是執行前的準備步驟，也不是事件循環開始的前提。', hint: 'Just-In-Time＝剛好及時。不是事先備好全部的菜，而是客人（程式）點得夠多的那道菜，才臨時開火做成快餐。', ex: '先用 Ignition 慢慢跑 → 發現某函式被呼叫上千次 → TurboFan 把它編成機器碼 → 之後直接跑機器碼', link: 'https://v8.dev/blog/launching-ignition-and-turbofan', linkText: 'V8 官方部落格：Launching Ignition and TurboFan', html:
      '<div class="gl-note"><b>跟事件循環的關係</b><br>a. 事件循環是瀏覽器（或 Node 的 libuv）提供的排程機制，不是 V8 的一部分。<br>b. 頁面一開始執行腳本，就是事件循環的第一個任務。這時 V8 先 parse、再用 Ignition 執行，一個 JIT 都還沒發生。<br>c. TurboFan 的 JIT 是之後在執行途中、發現熱點才插進來。一支從來沒有熱點的小腳本不會觸發 JIT，事件循環照樣運作。<br>d. 所以順序是「host 啟動事件循環 → 執行腳本（JIT 隨時可能插入）」，不是「JIT 完成 → 事件循環開始」。完整管線見 04-V8引擎完整管線 那篇。</div>' },
    'Route Handler': { full: 'Route Handler，Next.js 的 API 入口檔', def: 'Route Handler 是 App Router 裡名為 route.js 的檔案。它匯出 GET、POST 這類函式，請求進來時由 Next.js 執行對應的函式。', hint: 'route＝路線，handler＝處理的人：站在這條網址門口接客的櫃台。', ex: 'app/api/notes/route.js 處理 /api/notes', link: 'https://nextjs.org/docs/app/api-reference/file-conventions/route', linkText: 'Next.js route.js' },
    'fetch': { alias: ['fetch()', 'fetch API'], full: 'fetch，瀏覽器內建的「發 HTTP 請求」函式', def: 'fetch(url) 把 HTTP 請求交給瀏覽器的網路元件，立刻回傳一個 pending 的 Promise；回應標頭到達後，這個 Promise 才變 fulfilled。呼叫 API 是它最常見的用途，但它本身只是「發請求」，不限於 API。', hint: 'fetch＝去取回：派跑腿的去對方伺服器拿東西，先給你一張取貨單（Promise），貨到了再憑單領。', ex: "fetch('/api/auth/verify').then(res => res.json()).then(data => console.log(data))", link: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API', linkText: 'MDN Fetch API', html:
      '<div class="gl-note"><b>在事件循環裡的位置</b><br>fetch 屬於 Web API（瀏覽器環境，不是 JS 引擎本身）。請求發出去後，等網路的工作由瀏覽器處理，JS 不會卡住。網路回應到達是外部事件，先走巨任務佇列；Promise 完成後，.then 的回呼再走微任務佇列。所以一次 fetch 同時用到兩條佇列。</div>' +
      '<div class="gl-note"><b>跟 API 的關係</b><br>API 是伺服器開出來的網址（例如 /api/auth/verify）；fetch 是你用來「敲那個網址」的工具。fetch 也能抓 HTML、圖片，不一定是 API。</div>' +
      '<div class="gl-note"><b>跟 Axios 的關係</b><br>兩者都在做「發 HTTP 請求、回傳 Promise」。fetch 是瀏覽器內建，Axios 是要 npm 安裝的套件，見 Axios 詞條。</div>' +
      '<div class="gl-note"><b>fetch 的 Promise 什麼時候算「成功」</b><br>a. 標頭（header）：回應最前面那幾行，裡面有狀態碼（200、404、500）。伺服器一回覆，標頭先到，這時 fetch 的 Promise 就變 fulfilled（成功），不等內容到齊。<br>b. 內容（body）：標頭後面的資料，要再呼叫 res.json() 才讀，那是另一個 Promise。<br>c. 「成功」只代表「伺服器有回話」，不代表「對方說好」。404、500 也是有回話，所以 Promise 一樣 fulfilled，不會 reject（失敗）。<br>d. 只有連不上伺服器（斷線、DNS 查不到網址）才 reject。所以要自己檢查 res.ok：狀態碼 200～299 時它是 true。<br>e. 實測（Node v24.14.0，2026-11-28，伺服器先送標頭、3 秒後才送內容）：標頭到達 85 毫秒時 Promise 已 fulfilled，內容 3088 毫秒才讀到；404 照樣 fulfilled；連不上是 TypeError: fetch failed。示範檔與瀏覽器自己測的做法見事件循環筆記。<br>實測跑在 Node，不是瀏覽器；瀏覽器行為依 MDN 一般說明整理，沒有重新讀頁面核對，標為待查證。</div>' +
      '<div class="gl-note"><b>fetch 寫在哪裡：不限前端檔案</b><br>fetch 是 Web API 的標準函式，瀏覽器有，Node.js 也有（Node 18 起內建，待查證）。所以誰在執行，就由誰發請求：<br>a. 瀏覽器跑的程式（檔頭有 \'use client\' 的元件、頁面、hooks）：請求從使用者的瀏覽器發出，例如 app/featured-shares/page.js 的 fetch(\'/api/featured-shares\')。<br>b. 伺服器跑的程式（API route、lib/）：請求從你的伺服器發出，例如 lib/line-login.js 用 fetch 呼叫 LINE 的 API，app/(api)/api/ai/agent/route.js 也用 fetch。<br>c. 差別：瀏覽器端的請求，使用者開 F12 的 Network 看得到；伺服器端的請求看不到，只存在伺服器日誌。<br>d. 事件循環跟著「誰在跑」走：瀏覽器有瀏覽器的事件循環，Node 有 Node 的（libuv），fetch 在兩邊都是「交給外部處理，回傳 Promise」。</div>' +
      '<div class="gl-note"><b>跟 cookie 的關係</b><br>fetch 預設只在同源請求才帶 cookie；跨源要加 credentials: \'include\'。HttpOnly 的 cookie 不管哪種都會由瀏覽器自動帶，JS 看不到內容（同樣待查證）。</div>' },
    'Axios': { alias: ['axios'], full: 'Axios，第三方 HTTP 請求套件（npm 安裝）', def: 'Axios 是要用 npm 安裝的套件，功能跟 fetch 一樣是發 HTTP 請求、呼叫 API，也回傳 Promise。瀏覽器裡它原本包裝舊的 XMLHttpRequest；所以事件循環怎麼排隊，跟 fetch 的情況相同。', hint: 'fetch＝瀏覽器內建的工具；Axios＝另外買的升級工具箱，同一件事（發請求），多送幾個方便功能。', ex: "const { data } = await axios.get('/api/auth/verify')", link: 'https://axios-http.com/docs/intro', linkText: 'Axios 官方文件', html:
      '<div class="gl-note"><b>跟 fetch 的差別（一般知識，未重讀 Axios 文件）</b><br>a. 回應內容已經解析好，放在 res.data，不用再寫 res.json()。<br>b. HTTP 404、500 預設就算失敗（會丟例外），不像 fetch 要自己檢查 res.ok。<br>c. 有 interceptor（攔截器，每個請求或回應都先經過的共用處理）、timeout（逾時）等內建功能。<br>d. 要多安裝一個套件，會增加打包大小。</div>' +
      '<div class="gl-note"><b>跟事件循環的關係</b><br>沒有改變規則：請求還是交給瀏覽器的網路元件處理，回傳 Promise，.then 或 await 之後的回呼走微任務佇列。差別只在「誰包裝了請求」。</div>' +
      '<div class="gl-note"><b>資安災情（查證 2026-11-28）</b><br>a. <b>2026 年 3 月底供應鏈攻擊</b>：攻擊者盜用維護者的 npm 帳號，發布惡意的 axios@1.14.1 與 axios@0.30.4。它們多帶一個惡意相依套件 plain-crypto-js@4.2.1，安裝時（postinstall）會在電腦上植入遠端遙控木馬。已被 npm 下架；安全版本是 1.14.0 與 0.30.3。這是套件被偷換，不是 Axios 的程式邏輯有洞。來源：<a href="https://www.csa.gov.sg/alerts-and-advisories/advisories/ad-2026-002/" target="_blank" rel="noopener">新加坡網路安全局通告（2026-04-01）</a>。各家報導對起始日是 3/30 或 3/31 說法不一。<br>b. <b>CVE-2023-45857</b>：開了 withCredentials 時，Axios 會把 XSRF-TOKEN cookie 的值放進標頭，送給所有網站，包含別人的。1.6.0 起修正。這跟 CSRF 防禦機制有關，見 Cookie 隔離與 CSRF 那篇。<br>c. GitHub 官方安全公告頁目前列出 54 筆（2026-11-28 查），近期多是 proxy 繞過、ReDoS（正規表示式拖垮 CPU）、prototype pollution，嚴重度 High 或 Moderate。<br>d. 你的 next-one：package.json 寫 ^1.12.2，package-lock.json 鎖在 1.12.2，專案裡沒有 plain-crypto-js，本機也沒找到該攻擊的檔案痕跡，所以沒有中。但 ^ 符號代表沒有 lockfile 時，npm install 可能抓到比 1.12.2 新的版本。</div>' },
    'Promise': { alias: ['Promise 物件'], full: 'Promise，承諾物件', def: 'Promise 是一個物件，代表一個非同步操作「未來才會完成的結果」，可能成功，也可能失敗。它有三種狀態：pending（進行中）、fulfilled（成功）、rejected（失敗）。可以用 .then、.catch、await 接住結果。', hint: 'promise＝承諾。像餐廳給你的取餐號碼牌：餐還沒好時是 pending，之後不是餐好了（fulfilled），就是缺貨了（rejected）。', ex: 'fetch(url).then(res => res.json()).catch(err => console.log(err))', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise', linkText: 'MDN Promise' },
    'await': { full: 'await，等待一個 Promise 完成', def: 'await 寫在 async 函式裡，等一個 Promise 變成成功或失敗：成功就拿到結果值，失敗就丟出例外（用 try／catch 接）。等的時候只暫停這個函式，不會卡住 Call Stack；await 後面的程式碼是以微任務接續執行。', hint: 'await＝等待。async/await 只是 Promise 的另一種寫法：await 等的東西，就是一個 Promise 變成功或失敗。', ex: 'const res = await fetch(url); // 等 fetch 回傳的 Promise 完成', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await', linkText: 'MDN await' },
    'pending': { full: 'pending，Promise 的狀態：進行中', def: 'pending 是 Promise 剛建立時的狀態，非同步操作還沒有結果，之後會變成 fulfilled 或 rejected，變過之後不能再改。', hint: 'pending＝懸而未決。取餐號碼牌還握在手上，餐還沒好。', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise#description', linkText: 'MDN Promise 的狀態' },
    'fulfilled': { full: 'fulfilled，Promise 的狀態：成功', def: 'fulfilled 表示非同步操作成功完成，Promise 帶著結果值；這時 .then 的回呼會被排進微任務佇列，await 也會拿到這個值。', hint: 'fulfill＝兌現。承諾兌現了，餐拿到了。', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise#description', linkText: 'MDN Promise 的狀態' },
    'rejected': { full: 'rejected，Promise 的狀態：失敗', def: 'rejected 表示非同步操作失敗，Promise 帶著失敗原因；這時 .catch 的回呼會被排進微任務佇列，await 則會丟出例外。', hint: 'reject＝拒絕。承諾落空，缺貨了。', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise#description', linkText: 'MDN Promise 的狀態' },
    'microtask checkpoint': { alias: ['微任務檢查點', 'perform a microtask checkpoint'], full: 'microtask checkpoint，微任務檢查點', def: '微任務檢查點是 HTML 規格定義的演算法：只要微任務佇列不是空的，就一個一個取出微任務執行，直到佇列真的空了才結束。主流程在每個任務跑完後（2.8）會執行它。', hint: 'checkpoint＝檢查哨。每個任務跑完都要過一次哨站，哨站不放行，直到微任務一個不剩。', link: 'https://html.spec.whatwg.org/multipage/webappapis.html#perform-a-microtask-checkpoint', linkText: 'HTML 規格：perform a microtask checkpoint' },
    'rendering opportunity': { alias: ['渲染機會'], full: 'rendering opportunity，渲染機會', def: '渲染機會是 HTML 規格的用語：使用者代理目前能把 navigable 的內容呈現給使用者時，就有渲染機會；會考慮硬體更新率與效能節流。它不是 Lighthouse 報告裡的優化建議。', hint: 'opportunity＝機會。像公車班次：沒有車（沒有機會）時，畫面這一輪就不更新。', link: 'https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model', linkText: 'HTML 規格：8.1.7.3 Processing model' },
    'oldestTask': { full: 'oldestTask，這一輪取到的那個任務', def: 'oldestTask 是 HTML 規格事件循環主流程裡的變數：這一輪從任務佇列取出來、準備執行的那個任務。每一輪開頭先設成 null；沒有任務可取時就維持 null，第 4 步看到 null 就不回報。', hint: 'oldest＝最舊。佇列先進先出，取的是排最前面、等最久的那個，像叫號機叫最早抽號碼牌的人。', link: 'https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model', linkText: 'HTML 規格：8.1.7.3 Processing model' },
    'taskStartTime': { full: 'taskStartTime，任務開始時間', def: 'taskStartTime 是規格主流程裡的變數：這一輪的任務開始執行的時間點，任務結束後拿來和 taskEndTime 算耗時、回報長任務。它只是記帳，不影響任務的執行順序。', hint: 'task＋start＋time＝任務開始時間。像馬拉松起跑時按下碼錶。', link: 'https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model', linkText: 'HTML 規格：8.1.7.3 Processing model' },
    'long task': { alias: ['長任務', 'Long Task'], full: 'long task，長任務', def: '長任務是在主執行緒上執行太久的任務，會擋住渲染與使用者輸入，畫面看起來卡住。HTML 規格的事件循環主流程，在任務結束後會用任務的開始與結束時間回報長任務（第 4 步，Report long tasks）。', hint: 'long＝久。一個任務霸佔櫃檯太久，後面的人（渲染、點擊）都在排隊。', link: 'https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model', linkText: 'HTML 規格：8.1.7.3 Processing model' },
    '子網域': { alias: ['subdomain', '子域名'], full: 'subdomain，子網域', def: '子網域是你控制的網域底下，另外建立、各自放不同內容的網域。例如 developer.mozilla.org、support.mozilla.org、bugzilla.mozilla.org 都是 mozilla.org 的子網域；網域名稱用點分隔，從右往左讀（MDN）。', hint: 'sub＝在下面。example.com 像一棟大樓，blog.example.com、api.example.com 是大樓裡的不同樓層，各自可以放不同的網站或服務。', ex: 'developer.mozilla.org 是 mozilla.org 的子網域', link: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Web_mechanics/What_is_a_domain_name', linkText: 'MDN：What is a domain name' },
    'navigable': { alias: ['可導覽物件'], full: 'navigable，能顯示文件的容器', def: 'navigable 是 HTML 規格的用語：能顯示一份文件的容器，例如分頁最上層的視窗，或頁面裡的一個 iframe。每個 navigable 同一時間顯示一份作用中的 Document（文件）。渲染機會是針對 navigable 判斷的。', hint: 'navigate＋able＝可以導覽（換網址）的東西。像電視機：navigable 是電視，Document 是現在播的節目，換台就是換文件。', link: 'https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model', linkText: 'HTML 規格：8.1.7.3 Processing model' },
    '網路交換器': { alias: ['交換器', 'Network Switch', 'network switch'], full: 'Network Switch，網路交換器', def: '交換器連接同一個區域網路（LAN）裡的裝置。它偷看每個訊框的來源 MAC，記住「這個 MAC 在哪個埠口」（MAC 位址表）；要轉送時查表，只送到目標所在的埠口，查不到才廣播給其他所有埠口。它只看 MAC，不看 IP。', hint: 'switch＝切換。像大樓的總機：記得每個分機接在哪個插孔，才不用每通電話都響遍全樓。', ex: 'MAC 表：埠口 1＝AA:11、埠口 2＝BB:22' },
    '路由器': { alias: ['家用路由器'], full: 'Router，路由器（連接不同網路的設備）', def: '路由器連接不同的網路。它看封包的目的 IP，查路由表（目的網段 → 下一跳），把封包交給下一台路由器；每過一站會換掉 MAC，IP 不變（Gemini）。MDN 說家裡市售的那台，多半是交換器、路由器、數據機三合一。', hint: 'route＝路線，router＝指路的人。像郵局分揀：只看郵遞區號（IP 前綴），不看收件人是誰。', link: 'https://www.rfc-editor.org/rfc/rfc1812', linkText: 'RFC 1812 Requirements for IP Version 4 Routers（Proposed Standard，1995-06）' },
    '數據機': { alias: ['modem', 'Modem'], full: 'Modem（modulator＋demodulator），調變解調器', def: '數據機把網路的資訊轉成電話線這類既有線路能傳的形式，收到再轉回來（MDN）。它連接「你家的網路」與「ISP 的線路」。光纖到府用的設備叫 ONT（見 ONT）。', hint: 'mo＋dem＝modulate（調變）＋demodulate（解調）。像雙向翻譯機：對方只聽得懂電話線的語言，它負責翻過去、翻回來。' },
    'ONT': { alias: ['光纖終端', 'Optical Network Terminal', 'ONU'], full: 'Optical Network Terminal，光纖網路終端設備', def: 'ONT（ITU-T 的用語，IEEE 稱 ONU）把光訊號轉成電訊號（Wikipedia「Fiber to the x」）。光纖到府時，用的是它而不是 DSL 數據機。', hint: 'optical＝光的，terminal＝終點。光纖進到你家的終點站。', link: 'https://en.wikipedia.org/wiki/Fiber_to_the_x', linkText: 'Wikipedia：Fiber to the x' },
    'TTL': { alias: ['Time to live', 'time to live', 'hop limit'], full: 'Time to live，存活時間（IPv6 稱 hop limit）', def: 'TTL 是 IP 封包表頭裡 8 位元的欄位。寄件端設定起始值，封包每被路由器處理一次就減少；減到 0 還沒到目的地，封包就被丟棄，並回傳 ICMP「Time Exceeded」給寄件端。用途是避免送不到的封包永遠在網路上繞圈。DNS 記錄與 HTTP 快取也有「TTL」，那是另一個用法，意思是「資料可以被快取多久（秒）」（RFC 1812 §5.3.1、RFC 791；DNS 與 HTTP 的用法出自 Wikipedia「Time to live」）。', hint: 'time to live＝還能活多久。像信封上蓋了「最多轉寄 N 次」的章，每轉一站扣一次，扣到 0 就銷毀。', link: 'https://www.rfc-editor.org/rfc/rfc1812', linkText: 'RFC 1812 §5.3.1（Proposed Standard，1995-06）：轉送的路由器必須把 TTL 至少減 1；RFC 791 定義 Time to Live 欄位' },
    'OLT': { alias: ['Optical Line Terminal', 'Optical Line Termination', '光線路終端'], full: 'Optical Line Terminal，光線路終端設備', def: 'OLT 是被動光網路（PON）在服務商那一端的設備，可以放在服務商機房（central office）或路邊機櫃。一個 OLT 埠可接 32 或 64 個用戶端的 ONU（Wikipedia「Optical line termination」「Passive optical network」）。', hint: 'line terminal＝線路的終點站。OLT 站在 ISP 那一頭，ONT 站在你家這一頭，光纖兩端各一站。', link: 'https://en.wikipedia.org/wiki/Optical_line_termination', linkText: 'Wikipedia：Optical line termination' },
    'DSLAM': { alias: ['DSL Access Multiplexer', 'DSL 接入多工器'], full: 'Digital Subscriber Line Access Multiplexer', def: 'DSLAM 是常放在電話機房的網路交換器，把許多 DSL 用戶的下行線路匯成一個上行介面（Wikipedia「DSLAM」）。銅線用戶的那一端接 DSLAM，光纖用戶的那一端接 OLT。', hint: 'multiplexer＝多工器：把很多條細線匯成一條粗線。access＝接入：用戶從這裡接入 ISP。', link: 'https://en.wikipedia.org/wiki/DSLAM', linkText: 'Wikipedia：DSLAM' },
    'CPE': { alias: ['Customer-premises equipment', '用戶端設備'], full: 'Customer-Premises Equipment，用戶端設備', def: 'CPE 是放在用戶場所、在分界點接上電信業者線路的終端與相關設備。住宅常見的是把 DSL 或有線電視數據機、交換器、家用路由器、無線基地台合在同一台（Wikipedia「Customer-premises equipment」）。', hint: 'premises＝場所、房舍。「在客戶家裡的那一堆設備」，不是 ISP 機房裡的設備。', link: 'https://en.wikipedia.org/wiki/Customer-premises_equipment', linkText: 'Wikipedia：Customer-premises equipment' },
    'OUI': { alias: ['Organizationally Unique Identifier', '組織唯一識別碼'], full: 'Organizationally Unique Identifier，組織唯一識別碼', def: 'MAC 位址的前 3 個八位元組，用來辨識發行這個位址的組織；OUI 向 IEEE Registration Authority 購買（Wikipedia「MAC address」「Organizationally unique identifier」）。後面的部分由買下 OUI 的組織自己指派。', hint: 'organization＋unique＋identifier：「這張網卡是哪家公司出的」。像書的出版社代碼，後面才是那家公司自己編的流水號。', link: 'https://en.wikipedia.org/wiki/Organizationally_unique_identifier', linkText: 'Wikipedia：OUI' },
    'octet': { alias: ['八位元組', 'octets'], full: 'Octet，八位元組', def: '8 個位元（bits）組成的一組，也就是 1 byte。網路文件常用 octet 稱呼 IPv4 位址的四個部分、MAC 位址的六個部分（Wikipedia「IPv4」「MAC address」）。', hint: 'oct＝八（像 octopus 八隻腳、octagon 八角形）。', ex: '192.168.1.10 有 4 個 octet：192、168、1、10' },
    'FTTH': { alias: ['光纖到府', 'FTTx', 'FTTB', 'FTTC'], full: 'Fiber To The Home，光纖到府', def: 'FTTH、FTTB、FTTC 說的是光纖「拉到哪裡」（Wikipedia）：FTTH（fiber to the home）拉到住家生活空間的邊界，例如住家外牆上的盒子；FTTB（fiber to the building）拉到大樓邊界，例如多戶住宅的地下室，最後一段改用其他非光纖方式；FTTC（fiber to the curb／cabinet）拉到路邊機櫃或電線桿，通常離用戶 300 公尺以內。光纖本身叫 optical fiber，不叫 FTTH。', hint: 'To The Home＝一路到家。後面那個字母（H／B／C）就是光纖停在哪裡。', link: 'https://en.wikipedia.org/wiki/Fiber_to_the_x', linkText: 'Wikipedia：Fiber to the x' },
    'DSL': { alias: ['Digital Subscriber Line', '數位用戶迴路'], full: 'Digital Subscriber Line，數位用戶迴路', def: 'DSL 是利用既有的傳統電話銅線，來傳輸高速數位網路資料的寬頻通訊技術。做法是把同一條銅線的頻率切成不同區間：低頻留給電話語音，高頻傳網路資料，所以可以一邊上網一邊講電話。', hint: 'Subscriber＝訂戶（用戶）。把用戶家裡那條電話線，升級成能上網的線。' },
    'ADSL': { alias: ['Asymmetric DSL'], full: 'Asymmetric DSL，非對稱數位用戶迴路', def: 'ADSL 的「非對稱」指下載速度大於上傳速度。因為一般人上網多半是看網頁、看影片、抓檔案，下載多、上傳少，所以把頻寬多留給下載。', hint: 'a＋symmetric＝不對稱：下載車道寬、上傳車道窄。' },
    'VDSL': { alias: ['VDSL2', 'Very-high-bitrate DSL'], full: 'Very-high-bitrate DSL，超高速數位用戶迴路', def: 'VDSL 是比 ADSL 更快的 DSL，上傳速度也較高；但用的頻率更高，所以有效傳輸距離比 ADSL 更短。常見做法是光纖先拉到社區大樓或機房，最後一段再用 VDSL 走電話線進住家。', hint: 'Very-high＝非常高速。快，但跑不遠。' },
    'ISP': { alias: ['網際網路服務供應商', 'Internet Service Provider'], full: 'Internet Service Provider，網際網路服務供應商', def: 'ISP 是賣你「接上網際網路」的公司，例如台灣的中華電信。它管理一批互相連線的路由器，並與其他 ISP 的路由器相連，你的封包才能走到別人的網路。', hint: '像電信業的收費公路公司：路是它們的，你付費才能上路。' },
    'NAT': { alias: ['網路位址轉譯', 'Network Address Translation'], full: 'Network Address Translation，網路位址轉譯', def: 'NAT 讓家裡許多裝置共用一個對外的公網 IP。封包離開家時，路由器把來源的私有 IP（如 192.168.1.10）換成自己的公網 IP 加不同的連接埠（port），並記一張對照表；回應回來時，照表轉交給正確的內部裝置。', hint: 'translation＝翻譯。像公司總機：對外只有一個代表號，內部靠分機轉接。', ex: '192.168.1.10:51000 ⇄ 61.x.x.x:40001', link: 'https://www.rfc-editor.org/rfc/rfc3022', linkText: 'RFC 3022（Traditional NAT，Informational，2001-01）' },
    'CGNAT': { alias: ['Carrier-grade NAT'], full: 'Carrier-Grade NAT，電信等級 NAT', def: 'CGNAT 是 ISP 在自己網路裡做的 NAT：住宅網路用私有位址，由電信業者網路裡的設備翻成公網 IPv4，讓很多用戶共用少量的公網位址（Wikipedia）。RFC 6888 提到，為了處理濫用，CGN 管理者可能需要依外部位址、連接埠與時間戳辨認是哪位用戶。', hint: 'carrier＝電信業者。把 NAT 從你家搬到電信機房，一次服務一大群人。', link: 'https://www.rfc-editor.org/rfc/rfc6888', linkText: 'RFC 6888' },
    'DHCP': { alias: ['Dynamic Host Configuration Protocol'], full: 'Dynamic Host Configuration Protocol，動態主機設定協定', def: '裝置接上網路時，向 DHCP 伺服器（家用路由器通常兼任）要一個 IP 位址（有租期）、預設閘道和 DNS。換了網路就會拿到不同的 IP。', hint: 'dynamic＝動態。像租房子：有租期，換一個地方就換一間。' },
    '封包': { alias: ['packet', 'Packet', 'packets'], full: 'Packet，封包', def: '封包是把要傳的資料切成的小片段。每一片都帶著來源與目的 IP，各自在網路上走，到達後再重新組裝成原本的樣子。在乙太網路上傳送時，IP 封包會被裝進訊框的內容欄位（見「訊框」）。', hint: 'pack＋et（小的）＝小包裹。一整箱貨拆成很多小包裹分開寄。' },
    '預設閘道': { alias: ['Default Gateway', 'default gateway'], full: 'Default Gateway，預設閘道', def: '目的地不在自己的區域網路時，裝置把封包先交給的那台路由器（通常是家用路由器內側的位址，例如 192.168.1.1）。', hint: 'gateway＝門口。出了自家社區，一律先交給大門警衛。' },
    '下一跳': { alias: ['Next Hop', 'next hop'], full: 'Next Hop，下一跳', def: '下一跳是「這一步先交給哪一台相鄰的路由器」。封包像接力賽，一站一站傳；每台路由器只決定下一棒是誰，不負責規劃整條路。', hint: 'hop＝跳。每跳一次就是過一台路由器。' },
    '路由表': { alias: ['Routing Table', 'routing table'], full: 'Routing Table，路由表', def: '路由器裡的一張表，每一列是「目的網段（IP 前綴）→ 下一跳」。路由器不用記每一台電腦，只記每個前綴要往哪個方向送，所以能整批轉發。', hint: '像郵局的分揀表：「100 開頭的往北部」，不是「王小明往哪」。', ex: '203.0.113.0/24 → 下一跳 10.0.0.2' },
    'WAN': { alias: ['廣域網路', 'Wide Area Network'], full: 'Wide Area Network，廣域網路', def: 'WAN 是跨越很大地理範圍、把不同區域網路連起來的外部網路，例如 ISP 的網路或整個網際網路。對應的 LAN 是你家或公司裡範圍較小的區域網路。', hint: 'Wide＝寬。LAN 是一間房，WAN 是跨城市。', link: 'https://en.wikipedia.org/wiki/Wide_area_network', linkText: 'Wikipedia：Wide area network（只有 Wikipedia，待換成標準或論文）' },
    'access point': { alias: ['無線基地台', 'Wi-Fi 基地台'], full: 'Wireless Access Point，無線基地台', def: '無線基地台把 Wi-Fi 裝置接進有線的區域網路（Gemini：交換器可以連接 Wi-Fi 基地台）。MDN 的例子是裝置在同一個網路裡的兩個 Wi-Fi 基地台之間移動，所以一個網路可以有多個基地台。', hint: 'access＝進入、point＝點。讓無線裝置「進入」網路的那個點。' },
    '私有 IP': { alias: ['Private IP', 'private IP', 'RFC 1918'], full: 'Private IP，私有 IP 位址', def: '只在區域網路內有效的位址範圍：10.0.0.0/8、172.16.0.0/12、192.168.0.0/16（RFC 1918）。不同的區域網路可以重複使用同一個私有 IP，要上網時由 NAT 換成公網 IP。', hint: 'private＝私人的。像公司內部分機號碼：隔壁公司也有 101 分機，互不衝突。', link: 'https://www.rfc-editor.org/rfc/rfc1918', linkText: 'RFC 1918' },
    '公網 IP': { alias: ['Public IP', 'public IP'], full: 'Public IP，公網 IP 位址', def: '在整個網際網路上唯一的位址。同一個瞬間不能有兩台設備用同一個公網 IP；但同一個 IP 在不同時間點可以屬於不同的人。', hint: 'public＝公開的。像全國唯一的身分證字號（但可以輪流使用）。' },
    'IPv6': { alias: ['ipv6'], full: 'Internet Protocol version 6', def: 'IPv6 的位址是 128 位元，總數是 2 的 128 次方＝340,282,366,920,938,463,463,374,607,431,768,211,456 個（約 3.4×10 的 38 次方）；IPv4 是 32 位元，2 的 32 次方＝4,294,967,296 個（約 42.9 億）。RFC 8200 §1 把「位址從 32 位元增加到 128 位元」列為 IPv6 相對 IPv4 的改變之一。⚠️ 「IPv4 位址不夠用，所以才有 IPv6」這個因果，這次沒有找到有出處的頁面（ICANN 公告網址回 404），不寫成事實。', hint: '位元數 32 → 128，不是 2 的 123 次方。128 位元就是 2 的 128 次方。', link: 'https://www.rfc-editor.org/rfc/rfc8200', linkText: 'RFC 8200 Internet Protocol, Version 6 (IPv6) Specification（Internet Standard，STD 86，2017-07；資訊頁標示被 RFC 9673 更新；§1 原文 IPv6 increases the IP address size from 32 bits to 128 bits 已讀過；兩個次方數字由 node 的 BigInt 算出）' },
    'IP 位址': { alias: ['IP address', 'IP Address', 'Internet Protocol address'], full: 'Internet Protocol address，網際網路協定位址', def: 'IP 位址是網際網路協定（IP）用來標示「在哪裡」的位址。RFC 791 把三件事分開：名稱（name）說要找什麼，位址（address）說它在哪裡，路由（route）說怎麼到那裡；IP 主要處理位址，由更上層的協定負責把名稱對應到位址。', hint: 'IP＝Internet Protocol（網際網路協定）。address＝在哪裡：像目前住址，換個網路就變；MAC 位址像身分證字號，跟著網卡走。', link: 'https://www.rfc-editor.org/rfc/rfc791', linkText: 'RFC 791（Internet Standard，1981-09；被 RFC 1349、2474、6864 更新）' },
    'Intranet': { alias: ['intranet', 'Intranets', '內部網路'], full: 'Intranet，內網（組織私有網路）', def: 'Intranet 是只開放給某個組織成員使用的私有網路，用和網際網路相同的技術與協定，提供共用文件、團隊網頁、協作工具等。', hint: 'intra＝內部。對照 inter-net（之間的網路）。' },
    'Extranet': { alias: ['extranet', 'Extranets'], full: 'Extranet，外聯網（對外夥伴開放的私有網路）', def: 'Extranet 和 Intranet 很像，但把私有網路的一部分，開放給其他組織（例如客戶、供應商、股東）安全地共享資料與協作，要經過身分驗證才能進。', hint: 'extra＝外部。內網開一扇門給外面的合作夥伴。' },
    'Auto MDI-X': { alias: ['交叉線', 'crossover cable', 'Ethernet crossover cable'], full: 'Auto MDI-X，自動交叉偵測', def: '交叉線（crossover cable）以前用來直接連接兩台同類設備（電腦對電腦、交換器對交換器），因為傳送與接收的線對要對調。Auto MDI-X（1998 年起出現）讓設備自動調整收送線對，所以現在用一般網路線就行。', hint: 'MDI-X 是「交叉」的埠口型態；auto＝自動幫你判斷，不用再挑線。' },
    '訊框': { alias: ['Ethernet frame', '乙太網路訊框'], full: 'Ethernet frame，乙太網路訊框（資料連結層的資料單位）', def: '訊框是資料連結層（第 2 層）的資料單位。表頭有目的 MAC 與來源 MAC（各 6 個位元組）和 EtherType（標示裡面裝的是哪種協定），中間是內容，最後是 4 位元組的 FCS 檢查碼。IP 封包就裝在訊框的內容裡。每換一條線路，訊框就重做一個，所以 MAC 每一跳都不同；IP 封包本身不動（NAT 除外）。', hint: 'frame＝框架、相框。IP 封包是照片，訊框是外面的相框：換一條線路換一個相框，照片不動。', ex: '[目的 MAC｜來源 MAC｜EtherType｜IP 封包｜FCS]', link: 'https://en.wikipedia.org/wiki/Ethernet_frame', linkText: 'Wikipedia：Ethernet frame' },
    'IIFE': { full: 'Immediately Invoked Function Expression，立即執行函式', def: 'IIFE 是一個定義完馬上執行的函式，用來把變數關在函式裡，不讓它們變成全域變數。', hint: '寫法是 (function(){ … })()：前面的括號把函式包起來，後面的 () 立刻呼叫它。', ex: '(function () { var x = 1; })();', link: 'https://developer.mozilla.org/zh-TW/docs/Glossary/IIFE', linkText: 'MDN — IIFE' },
    '打包': { alias: ['bundling'], full: 'Bundling，build time 的步驟', def: '打包是 bundler（例如 webpack、Turbopack）在 build time 把很多模組檔合併、壓縮成少數幾個檔案的過程。', hint: '打包發生在「上線前、在開發者電腦或 CI 上」，瀏覽器執行程式是之後的 runtime。' },
    'CA': { alias: ['憑證機構', '憑證授權單位', 'Certificate Authority', 'Certification Authority'], full: 'Certificate Authority，憑證授權單位（也寫成 Certification Authority）', def: 'CA 用自己的私鑰替網站的公鑰簽章，發出憑證，證明「這把公鑰真的屬於這個網域」。字母 A 是 Authority（授權單位），不是 Authentication。', hint: '像戶政事務所替身分證蓋章：瀏覽器內建信任的 CA 名單，就像大家都認得戶政事務所的章。憑證鏈上的根憑證名字常寫 Certification Authority，意思相同。', ex: "Let's Encrypt、DigiCert、Sectigo", link: 'https://www.rfc-editor.org/rfc/rfc5280', linkText: 'RFC 5280（用 Certification Authority 這個拼法；2026-11-30 讀取）' },
    '轉義': { alias: ['percent-encoding', 'Percent-encoding', '百分比編碼'], full: 'Percent-encoding，RFC 3986 §2.1', def: '轉義只把網址裡有特殊意義的字元改寫成 % 加兩位 16 進位，其他字元原封不動。', hint: '挑出麻煩的字元個別改寫：空格 → %20、+ → %2B。和 Base64url「整段重寫」不同。', ex: "encodeURIComponent('a+b c') → 'a%2Bb%20c'", link: 'https://www.rfc-editor.org/rfc/rfc3986#section-2.1', linkText: 'RFC 3986 §2.1' },
    'iron': { alias: ['Iron'], full: '@hapi/iron 封印格式', def: 'iron 用 AES-256-CBC 加密內容，再用 HMAC-SHA256 防竄改，iron-session 用它封 cookie。', hint: '開頭 Fe26＝鐵（Fe）的原子序 26，所以叫 iron（鐵）。', ex: 'Fe26.2*1*salt*iv*ciphertext*exp*hmacSalt*hmac', link: 'https://github.com/hapijs/iron', linkText: 'hapijs/iron' },
    'Curve25519': { full: 'Curve25519，RFC 7748 定義的 Montgomery 曲線', def: 'Curve25519 是定義在質數 p＝2^255−19 上的橢圓曲線 v²＝u³＋486662u²＋u，基點 u＝9。', hint: '25519＝把 255 和 19 並排：2 的 255 次方減 19。', link: 'https://www.rfc-editor.org/rfc/rfc7748#section-4.1', linkText: 'RFC 7748 §4.1' },
    'X25519': { full: 'Curve25519 上的 Diffie–Hellman 函式', def: 'X25519 讓兩方各用自己的私鑰和對方的公鑰，算出同一把 32 bytes 的共同秘密。', hint: 'X＝交換（eXchange）：交換公鑰、換出秘密。TLS 1.3、SSH、WireGuard 都用它。', link: 'https://www.rfc-editor.org/rfc/rfc7748#section-5', linkText: 'RFC 7748 §5' },
    'Ed25519': { full: 'EdDSA 搭配 edwards25519 曲線與 SHA-512', def: 'Ed25519 是簽章演算法：私鑰 32 bytes、公鑰 32 bytes、簽章 64 bytes。', hint: 'Ed＝Edwards 曲線。簽章用 Ed，協商用 X。JWT 新寫法 alg: Ed25519（RFC 9864）。', link: 'https://www.rfc-editor.org/rfc/rfc8032', linkText: 'RFC 8032' },
    'EdDSA': { full: 'Edwards-curve Digital Signature Algorithm', def: 'EdDSA 是 Edwards 曲線簽章的演算法家族，Ed25519 與 Ed448 是它的兩個成員。', hint: '家族名不說是哪條曲線，所以 RFC 9864 把 JOSE 的 alg EdDSA 標為 Deprecated，改寫 Ed25519。', link: 'https://www.rfc-editor.org/rfc/rfc9864.html', linkText: 'RFC 9864' },
    'crv': { full: 'curve，曲線名稱欄位', def: 'crv 寫在 JWK 或 generateKeyPair 選項裡，指定金鑰用哪一條曲線，例如 Ed25519、X25519、P-256。', hint: 'crv＝curve 去掉母音。', link: 'https://www.rfc-editor.org/rfc/rfc8037#section-2', linkText: 'RFC 8037 §2' },
    'OKP': { full: 'Octet Key Pair，位元組金鑰對', def: 'OKP 是 JWK 的 kty，用在 Ed25519、X25519 這類公鑰本身就是一串位元組的曲線，只有 x 欄位。', hint: 'octet＝8 個 bit＝1 byte。EC 金鑰要 x、y 兩個座標，OKP 只要一串 bytes。', link: 'https://www.rfc-editor.org/rfc/rfc8037#section-2', linkText: 'RFC 8037 §2' },
    '橢圓曲線': { alias: ['elliptic curve', 'Elliptic Curve'], full: 'Elliptic curve', def: '橢圓曲線是滿足 y²＝x³＋ax＋b 的所有點，再加上無窮遠點 O；曲線上的點可以相加，結果仍在曲線上。', hint: '名字來自「橢圓積分」，跟橢圓的形狀無關。記法：一條「點可以相加」的曲線。', link: 'https://www.rfc-editor.org/rfc/rfc7748#section-4', linkText: 'RFC 7748 §4' },
    '無窮遠點': { alias: ['point at infinity'], full: 'Point at infinity，記作 O', def: '無窮遠點是橢圓曲線加法的零元素：任何點 P 加 O 還是 P，P 加上它的上下翻轉點會得到 O。', hint: '垂直線往上無限延伸才「碰到」的那一點，角色等於加法裡的 0。' },
    'Edwards 曲線': { alias: ['Edwards curve', 'twisted Edwards', 'Edwards 形式'], full: 'Edwards curve（Harold Edwards，2007）', def: 'Edwards 曲線是橢圓曲線的一種寫法 a·x²＋y²＝1＋d·x²·y²，加法只用一條公式，不必分相同點、相反點、零元素等情況。', hint: 'd＝0、a＝1 時就是單位圓 x²＋y²＝1：Edwards 曲線＝被 d 捏扁的圓，零元素是 (0, 1)。', link: 'https://www.iacr.org/archive/asiacrypt2007/48330030/48330030.pdf', linkText: 'Bernstein & Lange 2007' },
    'Weierstrass': { alias: ['Weierstrass 形式'], full: 'Weierstrass 形式', def: 'Weierstrass 形式是橢圓曲線最常見的寫法 y²＝x³＋ax＋b，P-256 用它；加法要分割線、切線、O 等情況。', hint: '教科書的「標準寫法」，好懂但程式裡會有 if／else。' },
    '側通道攻擊': { alias: ['side-channel attack', '旁路攻擊'], full: 'Side-channel attack', def: '側通道攻擊不破解數學，而是觀察程式執行時漏出的時間、耗電、電磁波等物理資訊來推出秘密。', hint: '側＝旁邊：不走正門（演算法），從旁邊的縫（實作）偷看。', link: 'https://paulkocher.com/doc/TimingAttacks.pdf', linkText: 'Kocher 1996' },
    '時序攻擊': { alias: ['timing attack'], full: 'Timing attack', def: '時序攻擊是側通道攻擊的一種：反覆量測運算花的時間，從時間差推出私鑰或秘密字串。', hint: '像聽保險箱轉盤的喀喀聲：每對一格，聲音（時間）就不一樣。', link: 'https://paulkocher.com/doc/TimingAttacks.pdf', linkText: 'Kocher 1996' },
    '常數時間': { alias: ['constant-time', 'constant time'], full: 'Constant-time 實作', def: '常數時間是指不管輸入或私鑰是什麼，程式執行的步驟與時間都一樣，讓時序攻擊量不到差異。', hint: '不提早下課：每次都比完全部才回答。Node.js 用 crypto.timingSafeEqual。', link: 'https://nodejs.org/api/crypto.html#cryptotimingsafeequala-b', linkText: 'Node.js timingSafeEqual' },
    'DSA': { full: 'Digital Signature Algorithm，數位簽章演算法', def: 'DSA 是美國 NIST 在 DSS（FIPS 186）訂的簽章演算法，安全性建在「從 g 的 x 次方 mod p 反推指數 x 很難」上；ECDSA 是它的橢圓曲線版本。', hint: 'D-S-A＝Digital Signature Algorithm 三個字首；DSS 是標準（Standard），DSA 是標準裡的演算法。FIPS 186-5（2023）已不再核准用 DSA 產生新簽章。', link: 'https://csrc.nist.gov/pubs/fips/186-5/final', linkText: 'FIPS 186-5' },
    'RSA': { full: 'Rivest–Shamir–Adleman（1977）', def: 'RSA 是最早普及的公鑰演算法，公鑰含 n＝p×q，安全性靠「從 n 找回兩個大質數 p、q 很難」。', hint: '三位發明人 Rivest、Shamir、Adleman 姓氏字首，1982 年也一起創了 RSA 公司，2002 年三人同獲圖靈獎。RS256＝RSA 簽章＋SHA-256。', link: 'https://www.rfc-editor.org/rfc/rfc8017', linkText: 'RFC 8017' },
    'Diffie–Hellman': { alias: ['Diffie-Hellman', 'DH'], full: 'Diffie–Hellman 金鑰協商（1976）', def: 'Diffie–Hellman 讓兩人只交換公開值，就各自算出同一把秘密；原版用 g 的 x 次方 mod p，指數 x 是私鑰。', hint: 'X25519 是它的橢圓曲線版本：次方換成「點自己加很多次」，指數換成純量。', link: 'https://www.rfc-editor.org/rfc/rfc7748#section-6', linkText: 'RFC 7748 §6' },
    '積分': { alias: ['integral'], full: 'Integral', def: '積分是把很多很小的片段加起來算出總量，例如曲線長度或圖形面積。', hint: '積＝累積，分＝切成小份：切成很多份再累積回來。' },
    '橢圓積分': { alias: ['elliptic integral'], full: 'Elliptic integral', def: '橢圓積分是計算橢圓周長時出現、化不成初等函數的積分；橢圓曲線的名字就是從它來的。', hint: '橢圓曲線不是橢圓，名字是跟著「橢圓周長的積分」沿用下來的。' },
    '判別式': { alias: ['discriminant'], full: 'Discriminant，4a³＋27b²', def: '判別式 4a³＋27b² 檢查 x³＋ax＋b 有沒有重複的根；等於 0 時曲線出現尖角或自交，不能當橢圓曲線。', hint: '跟國中一元二次的 b²−4ac 同概念：判斷根有沒有重疊。' },
    '奇異點': { alias: ['singular point'], full: 'Singular point', def: '奇異點是曲線上的尖角或自己交叉的點，切線不唯一，橢圓曲線的加法在那裡會失效。', hint: '奇異＝不正常的點；光滑曲線＝沒有奇異點。' },
    '特徵': { alias: ['characteristic'], full: 'Characteristic，域的特徵', def: '特徵是把 1 一直自己相加、第幾次會變回 0 的那個次數；mod p 的世界特徵是 p，實數的特徵記為 0。', hint: '特徵是 2 或 3 時不能除以 2 或 3，短式 y²＝x³＋ax＋b 就用不了。' },
    'double-and-add': { alias: ['倍加法'], full: 'Double-and-add，倍乘加法', def: 'double-and-add 逐位元讀純量 k：每一位先倍乘，遇到 1 再多加一次 P，所以執行時間會洩漏 k 裡有幾個 1。', hint: '1011 做 4 次倍乘＋3 次加法，1000 只做 1 次加法：1 越多越慢。常數時間的替代品是 Montgomery ladder。' },
    'PEM': { full: 'Privacy-Enhanced Mail', def: 'PEM 是把二進位的金鑰或憑證做 Base64 編碼，再加上 -----BEGIN …----- 與 -----END …----- 頭尾的文字格式。', hint: '名字來自 1993 年的加密郵件標準（RFC 1421），郵件標準沒人用了，只留下這個文字外框；現行規格 RFC 7468。', ex: '-----BEGIN PRIVATE KEY-----', link: 'https://www.rfc-editor.org/rfc/rfc7468', linkText: 'RFC 7468' },
    'JSDoc': { full: 'JavaScript 文件註解', def: 'JSDoc 是寫在 /** */ 裡的註解格式，@param {型別} 名稱 說明：大括號裡是型別，型別後面第一個字是參數名稱，其餘是說明。', hint: '靠「位置」辨認：@param → {型別} → 第一個字＝名稱。@returns 沒有名稱，只有 {型別} 說明。編輯器靠名稱對到函式參數，hover 時顯示說明。', link: 'https://jsdoc.app/tags-param', linkText: 'JSDoc @param' },
    'SPKI': { full: 'SubjectPublicKeyInfo，主體公鑰資訊（RFC 5280）', def: 'SPKI 是 X.509 規格定義的公鑰包裝格式，把演算法識別碼（OID）和公鑰本體包在一起，PEM 標頭是 BEGIN PUBLIC KEY。', hint: 'Subject＝這把鑰匙的主人。看到 BEGIN PUBLIC KEY 就是 SPKI；私鑰的對應格式是 PKCS#8（BEGIN PRIVATE KEY）。Ed25519 的 OID 是 1.3.101.112。', link: 'https://www.rfc-editor.org/rfc/rfc8410', linkText: 'RFC 8410' },
    'OID': { full: 'Object Identifier，物件識別碼', def: 'OID 是一串用點分隔的數字，在全球共用的樹狀登記表裡唯一代表一種東西，例如某個演算法；Ed25519 的 OID 是 1.3.101.112。', hint: '像電話號碼或 IP 位址一樣是點分隔的階層數字，但 IP 說「在哪裡」，OID 說「是什麼」：國碼 → 區碼 → 號碼一層層往下。1＝ISO，3＝經登記的組織，101＝Thawte 公司的分支，112＝Ed25519（110 是 X25519）。Ed25519 公鑰 PEM 開頭 MCowBQYDK2Vw 裡的 K2Vw，解碼就是 2b 65 70，也就是 1.3.101.112。', link: 'https://www.rfc-editor.org/rfc/rfc8410#section-3', linkText: 'RFC 8410 §3' },
    'AES-256-GCM': { alias: ['A256GCM', 'AES-GCM'], full: 'AES（Advanced Encryption Standard）＋ 256-bit 金鑰 ＋ GCM（Galois/Counter Mode）', def: 'AES-256-GCM 是對稱加密：用同一把 32 bytes 金鑰加密與解密，GCM 模式同時產生驗證標籤，密文被改過會解密失敗。', hint: '256＝金鑰長度（bits），不是 SHA-256。GCM＝加密＋防竄改一次做完。每次加密的 IV（12 bytes）不能重複。JWE 的 enc: A256GCM 就是它。', link: 'https://csrc.nist.gov/pubs/sp/800/38/d/final', linkText: 'NIST SP 800-38D' },
    '共同秘密': { alias: ['shared secret'], full: 'Shared secret（金鑰協商的產物）', def: '共同秘密是 X25519 這類金鑰協商的輸出：雙方各用自己的私鑰與對方的公鑰，算出同一串 32 bytes，秘密本身從來沒在網路上傳過。', hint: '不是 Ed25519 私鑰經 SHA-512 展開的那 64 bytes。共同秘密不直接當金鑰，要先經 HKDF 展開，再給 AES-256-GCM 加密。', link: 'https://www.rfc-editor.org/rfc/rfc7748#section-6.1', linkText: 'RFC 7748 §6.1' },
    'HKDF': { full: 'HMAC-based Key Derivation Function（RFC 5869）', def: 'HKDF 用 HMAC 把一段高亂度的秘密（例如 X25519 的共同秘密）展開成一把或多把指定長度的金鑰。', hint: 'KDF＝金鑰衍生函式：原料（秘密）進去，切好的金鑰出來。Extract 先萃取，Expand 再展開。', link: 'https://www.rfc-editor.org/rfc/rfc5869', linkText: 'RFC 5869' },
    '金鑰衍生': { alias: ['key derivation', 'KDF'], full: 'Key derivation', def: '金鑰衍生是用雜湊或 HMAC，把一把短秘密展開成好幾段用途不同的材料；Ed25519 用 SHA-512 展開私鑰，HTTPS 用 HKDF 展開共同秘密。', hint: '一塊麵團（秘密）擀開切成好幾份，每份用途不同。' },
    '熵': { alias: ['entropy'], full: 'Entropy，亂度', def: '熵是不可預測程度的量；作業系統從硬體雜訊、中斷時間等來源收集熵，產生安全亂數，私鑰就從這裡來。', hint: '熵越高越猜不到。Math.random() 不夠，要用 crypto 的安全亂數。' },
    'JOSE': { full: 'JSON Object Signing and Encryption', def: 'JOSE 是 IETF 一整套「JSON 物件的簽章與加密」規格，包含 JWS、JWE、JWK、JWA、JWT；jose 套件照這套規格命名。', hint: 'J 是 JSON，不是 JavaScript。S＝簽章，E＝加密。' },
    'PKCS': { alias: ['PKCS#8', 'PKCS #8'], full: 'Public-Key Cryptography Standards，公鑰密碼學標準', def: 'PKCS 是 RSA Laboratories 在 1990 年代發布的一系列編號標準；PKCS #8 規定私鑰怎麼裝箱（版本、演算法 OID、私鑰本體），PEM 標頭是 BEGIN PRIVATE KEY。', hint: '#8 私鑰、#1 RSA、#12 私鑰＋憑證打包。PKCS #8 現行版本是 RFC 5958。公鑰的對應格式是 SPKI。', link: 'https://www.rfc-editor.org/rfc/rfc5958', linkText: 'RFC 5958' },
    'X.509': { alias: ['X509'], full: 'ITU-T X.509 數位憑證標準（網際網路版本 RFC 5280）', def: 'X.509 規定憑證長什麼樣：要被簽的內容（subject 網域、issuer、有效期間、SPKI 公鑰），加上 CA（Certificate Authority，憑證授權單位）的簽章。瀏覽器驗過簽章，就能確認這把公鑰屬於那個網域。HTTPS 的「SSL 憑證」就是 X.509 憑證。', hint: 'X.509 像一張蓋了公家章的身分證明：寫著「這個網域是誰」，章是 CA 蓋的。X.509 是 ITU-T 的標準編號，1988 年制定。SPKI 只是憑證裡放公鑰的一格，只用 SPKI 不等於有憑證。', ex: 'TLS 握手時，伺服器把 X.509 憑證送給瀏覽器；瀏覽器檢查 CA 的簽章、有效期間，以及憑證上的網域是否等於正在連的網域', link: 'https://www.rfc-editor.org/rfc/rfc5280#section-4.1', linkText: 'RFC 5280 §4.1（2008 年 5 月，Proposed Standard，之後有多份更新；2026-11-30 讀取）' },
    'DV': { alias: ['Domain Validation', 'DV 憑證', 'OV 憑證', 'EV 憑證', 'Organization Validation', 'Extended Validation'], full: 'Domain Validation，網域驗證憑證', def: 'DV 憑證的 CA 只確認申請人控制那個網域，不查組織身分，所以憑證的核發對象沒有組織（O）欄位。OV（Organization Validation）多確認組織身分，EV（Extended Validation）再做更嚴格的查核。', hint: 'D＝Domain（網域）、O＝Organization（組織）、E＝Extended（延伸，更嚴格）。驗證的對象從「網域」到「組織」再到「更嚴格的組織查核」。', html:
      '<div class="gl-note"><b>DV</b><br>只驗網域控制。核發對象沒有組織欄位。例：github.com 的憑證，發行者是 Sectigo Public Server Authentication CA DV E36（本機實測，2026-11-30）。</div>' +
      '<div class="gl-note"><b>OV</b><br>驗網域控制，再驗組織身分（公司、非營利或政府機關）與所在地。核發對象通常有組織欄位。</div>' +
      '<div class="gl-note"><b>EV</b><br>驗網域與組織，再做更嚴格的查核（例如註冊資料）。</div>' +
      '<div class="gl-note"><b>鎖頭看起來差不多</b><br>SSL.com 的文件提到，OV 在大多數瀏覽器看起來和 DV 一樣，要點進憑證才看得到差別。</div>' +
      '<div class="gl-note"><b>資料來源的限制</b><br>這些說明來自賣憑證的廠商（Sectigo、DigiCert、SSL.com），各家列出的檢查項目數不一致，這裡只採「DV 只驗網域控制」這個共通結論。</div>', link: 'https://www.sectigo.com/blog/dv-ov-ev-ssl-certificates', linkText: 'Sectigo — DV、OV、EV（廠商文件，2026-11-30 讀取）' },
    '憑證鏈': { alias: ['certificate chain', 'chain of trust', '信任鏈'], full: 'Certificate chain，憑證鏈', def: '憑證鏈是從網站自己的憑證（葉憑證）往上，經過中繼 CA，一路到系統或瀏覽器信任的根 CA 的那一串憑證。每一張憑證的簽章，都要能用上一層的公鑰驗過，鏈才成立。', hint: '像推薦信：葉憑證說「我是 github.com」，中繼 CA 替它簽名，根 CA 再替中繼簽名。你只要信任最上面那一位，就能一路信任下來。', ex: 'github.com → Sectigo Public Server Authentication CA DV E36 → Sectigo Public Server Authentication Root E46 → USERTrust ECC Certification Authority（本機實測，2026-11-30）' },
    '中繼憑證': { alias: ['intermediate certificate', 'intermediate CA', '中繼 CA'], full: 'Intermediate certificate，中繼憑證', def: '中繼憑證是夾在根 CA 與網站憑證之間的一層 CA。網站憑證由中繼 CA 簽發，中繼 CA 的憑證再由根 CA 簽發。', hint: '像分公司：總公司（根）授權分公司（中繼）去簽約（簽發網站憑證）。一般做法是根的私鑰留在最安全的地方，日常簽發交給中繼；這點是一般說法，沒有對照規範。', ex: 'Sectigo Public Server Authentication CA DV E36 是 Sectigo 的一張中繼 CA' },
    '根憑證': { alias: ['root certificate', 'Root CA', '根 CA'], full: 'Root certificate，根憑證', def: '根憑證是憑證鏈最上面、自己簽自己的那一張，內建在作業系統或瀏覽器的信任清單裡。瀏覽器信任它，就信任它一路簽下來的憑證。', hint: 'root＝樹根：整條鏈的信任都從這裡長出來。根憑證沒有更上一層，所以只能靠「內建信任清單」讓人相信它。', ex: 'github.com 的鏈最上面是自簽的 USERTrust ECC Certification Authority' },
    '憑證': { alias: ['certificate', '數位憑證'], full: 'Certificate，數位憑證', def: '憑證是 CA 簽過名的文件，內容是「這把公鑰屬於這個主體」；CA 是發證的機構，憑證是發出來的文件，CA 的簽章只是憑證裡的一塊。', hint: '憑證像店裡掛的營業登記證（證明網站是誰），JWT 像店家發的會員卡（證明使用者是誰），兩者無關。' },
    "Let's Encrypt": { full: "Let's Encrypt（ISRG 經營的非營利 CA）", def: "Let's Encrypt 是免費、自動化的憑證機構，用 ACME 協定自動簽發約 90 天有效的 HTTPS 憑證。", hint: '根 CA 叫 ISRG Root X1，實際簽網站憑證的是中繼 CA（例如 R10）。', link: 'https://letsencrypt.org/', linkText: "Let's Encrypt" },
    'Certbot': { full: 'Certbot（EFF 開發的 ACME client）', def: "Certbot 替你向 Let's Encrypt 證明網域是你的、領回憑證裝進伺服器，並在到期前自動續期；真正簽發憑證的是 Let's Encrypt。", hint: 'Certbot 跑腿，Let\'s Encrypt 蓋章。部署在 Vercel 時不需要它。', link: 'https://certbot.eff.org/', linkText: 'Certbot' },
    'kty': { full: 'Key Type，JWK 的金鑰種類欄位', def: 'kty 說明這把金鑰屬於哪一個密碼學演算法家族（RFC 7517 §4.1），值有 oct（對稱）、RSA、EC（P-256 等）、OKP（Ed25519、X25519）。kty 只分家族，沒有規定用途：同一個家族可以簽章、可以加密、可以協商金鑰，用途由 use（sig 簽章、enc 加密）或 key_ops 另外寫。', hint: 'k-ty＝key type＝這把鑰匙是「哪一種鎖」配的。先看 kty 分家族，再看 crv 分曲線，最後看 use 才知道拿來做什麼。', ex: 'oct → HS256 簽章；RSA → RS256 簽章、RSA-OAEP 加密；EC → ES256 簽章、ECDH-ES 協商；OKP → Ed25519 簽章、X25519 協商', link: 'https://www.rfc-editor.org/rfc/rfc7518#section-6.1', linkText: 'RFC 7518 §6.1' },
    'EC': { full: 'Elliptic Curve，橢圓曲線', def: 'kty 為 EC 表示金鑰建立在橢圓曲線上，曲線用 crv 指定（P-256、P-384、P-521，來自 NIST），公鑰要 x、y 兩個座標。Ed25519、X25519 不屬於 EC，它們的 kty 是 OKP。', hint: 'EC＝Elliptic Curve 的縮寫。EC 的公鑰是平面上的一個點（x、y 兩個數）；OKP 的公鑰是一串 bytes（只有 x）。', ex: '{ "kty": "EC", "crv": "P-256", "x": "…", "y": "…" }', link: 'https://www.rfc-editor.org/rfc/rfc7518#section-6.2', linkText: 'RFC 7518 §6.2' },
    'key_ops': { full: 'key operations，金鑰允許的操作', def: 'key_ops 是 JWK 的選填欄位，列出這把金鑰允許做哪些操作，例如 sign、verify、encrypt、decrypt。它比 use（只分 sig 與 enc）細。', hint: 'ops＝operations。kty 說「哪一種鎖」，key_ops 說「這把鑰匙准你開哪幾道門」。', link: 'https://www.rfc-editor.org/rfc/rfc7517#section-4.3', linkText: 'RFC 7517 §4.3' },
    'oct': { full: 'Octet sequence，位元組序列', def: 'kty 為 oct 表示對稱金鑰，例如 HS256 的 secret：它只是一串位元組，沒有公鑰、沒有曲線，JWK 裡用 k 欄位放 Base64url 後的內容。', hint: 'octet＝8 個 bit＝1 byte。對稱金鑰沒有結構，就是一串 bytes，所以叫 oct；OKP 是「位元組金鑰對」，有一對所以是非對稱。', link: 'https://www.rfc-editor.org/rfc/rfc7518#section-6.4', linkText: 'RFC 7518 §6.4' },
    'DER': { full: 'Distinguished Encoding Rules，唯一編碼規則（ITU-T X.690）', def: 'DER 是把 ASN.1 結構轉成位元組的規則，每個欄位寫成 Tag、Length、Value 三段，而且同一個值只有一種編法。', hint: 'Distinguished＝獨一無二：同一把鑰匙編出來永遠是同一串 bytes，算簽章才穩定。PEM 中間的 Base64 解開就是 DER。', link: 'https://www.itu.int/rec/T-REC-X.690', linkText: 'ITU-T X.690' },
    'ASN.1': { full: 'Abstract Syntax Notation One，抽象語法標記法', def: 'ASN.1 是描述資料結構的規格語言，只寫「有哪些欄位、各是什麼型別」；實際存成 bytes 要再用 DER 這類編碼規則。', hint: 'ASN.1 像設計圖，DER 像照圖施工的方法。PKCS #8、SPKI、X.509 憑證都是用 ASN.1 定義的。' },
    'URI': { full: 'Uniform Resource Identifier，統一資源識別符', def: 'URI 是用一串文字指出「某個資源是誰」的格式，例如 https://example.com/a?b=1 或 mailto:x@y.com；語法規則定義在 RFC 3986。', hint: 'Identifier＝身分證字號：只要能唯一指出資源就是 URI；URL 是其中「還告訴你去哪裡拿」的那一種。', ex: "decodeURIComponent('%3Z') 會丟 URIError，因為 %3Z 不是合法的百分比編碼", link: 'https://www.rfc-editor.org/rfc/rfc3986', linkText: 'RFC 3986 URI Generic Syntax' },
    'URL': { full: 'Uniform Resource Locator，統一資源定位符', def: 'URL 是 URI 的一種，除了指出資源是誰，還寫明用什麼協定、到哪裡去取，網址列裡的網址就是 URL。', hint: 'Locator＝定位器，像「地址」；URI 像「身分證字號」，URL 是有地址的那一種 URI。', ex: 'https://example.com/path?q=1' },
    'URIError': { full: 'URI 錯誤，JS 內建的 Error 子類', def: 'URIError 是 JS 內建的 Error 子類：encodeURI、decodeURI、encodeURIComponent、decodeURIComponent 收到不合法的輸入時丟出。', hint: 'URI + Error：「URI 的錯誤」，最常見成因是 % 後面不是兩位 16 進位數字。', ex: "decodeURIComponent('%3Z')", link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/URIError', linkText: 'MDN URIError' },
    'Exception': { alias: ['exception'], full: 'Exception，例外', def: 'Exception 是程式執行中的異常狀況，也指處理它的機制：throw 丟出、中斷目前函式、沿呼叫堆疊往上找 catch。', hint: 'ex＋cept（拿出去）：被排除在正常流程之外的事。Error 是被丟出去的物件類型，Exception 是這件事與流程。', ex: "throw new Error('boom')", link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/throw', linkText: 'MDN throw' },
    'Call Stack': { alias: ['call stack', 'Call stack', '呼叫堆疊'], full: 'Call stack，呼叫堆疊', def: 'Call Stack 是引擎記錄「現在執行到哪個函式、是誰呼叫它」的堆疊：呼叫函式時推上一格，return 時彈出一格。', hint: '像疊盤子：最後放上去的最先拿走（後進先出）。例外找 catch 就是沿著這疊盤子由上往下找。', link: 'https://developer.mozilla.org/en-US/docs/Glossary/Call_stack', linkText: 'MDN Call stack' },
    'Breakpoint': { alias: ['breakpoint', '中斷點'], full: 'Breakpoint，中斷點', def: '中斷點是你在某一行做的記號。偵錯器執行到這一行時會暫停程式，讓你查看變數和呼叫堆疊。', hint: 'break＋point＝「在這一點踩煞車」。一次只會停在最先被執行到的那一個，F5 再開到下一個。', ex: 'use-auth.js 第 84 行設中斷點，server 渲染 AuthProvider 時就會停在那裡', link: 'https://code.visualstudio.com/docs/debugtest/debugging', linkText: 'VS Code Debug code' },
    'Inspector': { alias: ['inspector', '--inspect'], full: 'Node.js Inspector，Node 偵錯通道', def: 'Node 加上 --inspect 後會開一個偵錯 port（預設 127.0.0.1:9229），偵錯工具透過 WebSocket 連進來，控制暫停、繼續和讀取變數。', hint: 'inspect＝檢查。把它想成 Node 背後的一個遙控器插孔，VS Code 用 ws:// 線插進來。直接用瀏覽器開會看到 WebSockets request was expected。', ex: 'ws://127.0.0.1:9230/0d187c1a-…', link: 'https://nodejs.org/en/learn/getting-started/debugging', linkText: 'Node.js Debugging' },
    'WebSocket': { alias: ['WebSockets', 'ws://'], full: 'WebSocket Protocol，WebSocket 協定', def: 'WebSocket 是雙向、持續開著的連線。開頭先送一個帶 Upgrade: websocket 的 HTTP 請求，之後雙方都能隨時傳訊息。', hint: 'HTTP 像寄信，一問一答；WebSocket 像講電話，接通後雙方都能隨時說話。', ex: 'VS Code 用 ws://127.0.0.1:9230/… 對 Node 下達「繼續」指令', link: 'https://www.rfc-editor.org/rfc/rfc6455', linkText: 'RFC 6455（Proposed Standard，2011-12，被 RFC 7936、8307、8441 更新）' },
    'RLS': { alias: ['Row Level Security', 'Row-Level Security', 'row security'], full: 'Row Level Security，PostgreSQL 的資料列安全機制（文件也寫作 Row-Level Security）', def: 'RLS 讓資料表用 policy（規則）限制每個使用者能讀、新增、修改、刪除哪些資料列。用 ALTER TABLE … ENABLE ROW LEVEL SECURITY 開啟。開啟後若沒有任何 policy，預設一列都看不到也改不了（default-deny）。表的擁有者、superuser、有 BYPASSRLS 屬性的角色通常會繞過它。', hint: '像大樓門禁：角色的權限（grant）是「能不能進大樓」，RLS 是「進了大樓之後，每個房間（每一列資料）要不要再刷一次卡」。', ex: 'ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;（PostgreSQL 文件範例）', link: 'https://www.postgresql.org/docs/current/ddl-rowsecurity.html', linkText: 'PostgreSQL 文件 5.10 Row Security Policies（文件版本 19，頁面沒標最後更新日期）' },
    'scrollWidth': { alias: ['Element.scrollWidth'], full: 'Element.scrollWidth，DOM 元素的唯讀屬性', def: 'scrollWidth 回傳元素內容的寬度，包含因溢出而看不到的部分。範圍含 padding，不含 border、margin 與垂直捲軸；內容放得下時等於 clientWidth。', hint: 'scroll＋width：把溢出的內容全部攤平後的總寬度，不是眼前窗口的寬度。', ex: 'scrollWidth 540、clientWidth 223 → 最多能往右捲 317', link: 'https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollWidth', linkText: 'MDN Element.scrollWidth（頁面標示最後更新 2025-04-19）' },
    'clientWidth': { alias: ['Element.clientWidth'], full: 'Element.clientWidth，DOM 元素的唯讀屬性', def: 'clientWidth 回傳元素的內寬：含 padding，不含 border、margin 與垂直捲軸。inline 元素和沒有 CSS 的元素回傳 0。', hint: 'client＝眼前這個窗口：只量現在看得到的那一塊，溢出的部分不算。', ex: '圖中盒子：20＋183＋20＝223', link: 'https://developer.mozilla.org/en-US/docs/Web/API/Element/clientWidth', linkText: 'MDN Element.clientWidth（頁面標示最後更新 2025-04-19）' },
    'offsetWidth': { alias: ['HTMLElement.offsetWidth'], full: 'HTMLElement.offsetWidth，DOM 元素的唯讀屬性', def: 'offsetWidth 回傳元素佔用的總寬度：可見內容、捲軸、padding、border 都算進去。實測 margin 不算（MDN 該頁正文沒有列出 margin）。', hint: 'offset＝從外框量到外框，連 border 和捲軸一起量。', ex: '圖中盒子：5＋20＋183＋20＋17＋5＝250', link: 'https://developer.mozilla.org/en-US/docs/Web/API/CSS_Object_Model/Determining_the_dimensions_of_elements', linkText: 'MDN Determining the dimensions of elements（頁面標示最後更新 2025-06-10）' },
    'scrolling area': { alias: [], full: 'scrolling area，CSSOM View 規格的名詞', def: 'scrolling area 是 CSSOM View 規格裡的名詞：scrollWidth 回傳的就是這個區域的寬度。向右溢出時，它的左端是元素的左 padding 邊。', hint: '把溢出的內容全部攤平後，放得下它們的那一張紙。', ex: '規格步驟：沒有 box 時回傳 0，否則回傳 scrolling area 的寬度', link: 'https://drafts.csswg.org/cssom-view/', linkText: 'CSSOM View Module（Editor\'s Draft，頁首標示 26 October 2026）' },
    'PID': { alias: ['Process ID', 'OwningProcess'], full: 'Process ID，程序編號', def: 'PID 是作業系統給每個執行中程式的編號。Get-NetTCPConnection 的 OwningProcess 欄位就是開這個 port 的程式 PID。', hint: '像號碼牌：每次程式啟動都會拿到新號碼，所以不能照抄上次的 PID。', ex: 'Stop-Process -Id 28484', link: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/get-process', linkText: 'Microsoft Learn Get-Process' },
    'process 物件': { alias: ['process object'], full: 'process 物件，Node.js 的全域物件', def: 'process 物件是 Node.js 提供給程式碼用的全域物件，用來查詢與控制「目前這個 Node.js 程序」。process.pid 是這個程序的 PID。', hint: '程序是作業系統管理的那個執行中的程式；process 物件是這個程式手上拿來看自己、管自己的遙控器。', ex: 'process.pid → 28484（連到 9230 那個程序時算出的值，和 Windows 程序清單的 PID 一致）', link: 'https://nodejs.org/api/process.html', linkText: 'Node.js 文件 Process（頁首標示 v26.15.1）' },
    'stack frame': { alias: ['Stack Frame', 'Stack frame', '堆疊框'], full: 'Stack frame，堆疊框', def: 'stack frame 是呼叫一個函式時推上堆疊的那一格，放著這次呼叫的區域變數，也記著「回到呼叫者哪裡繼續」。', hint: '一格 frame＝一次呼叫的工作桌；離開函式就收桌，回到上一張桌子。' },
    'uncaught': { alias: ['Uncaught', '未捕捉'], full: 'Uncaught exception，未捕捉的例外', def: 'uncaught 例外是一路往上都沒有 catch 接住的例外：瀏覽器在主控台印紅字並中止該腳本，Node 預設整個行程結束。', hint: 'un＋caught＝沒被接住；就像球一路傳到最後一個人手上還是沒人接。' },
    'User Agent': { alias: ['user agent', 'user-agent', 'User agent'], full: 'User agent，使用者代理', def: 'User agent 是發出 HTTP 請求的客戶端程式。瀏覽器是最常見的一種，命令列工具、爬蟲、手機 App 也是。RFC 6265 把「存不存 cookie、帶不帶 cookie」的規則，都寫給 user agent。', hint: 'agent＝代理人：替使用者出門辦事的程式。所以「cookie 要不要存、要不要帶」是代理人（瀏覽器）的決定，不是伺服器的決定。', link: 'https://www.rfc-editor.org/rfc/rfc9110#section-3.5', linkText: 'RFC 9110 §3.5 User Agents（Internet Standard，STD 97，2022-06）' },
    'domain-match': { alias: ['domain-matches', 'Domain-Match', 'Domain Match'], full: 'domain-match，網域比對', def: '主機名稱和 Domain 值相同，或是它的子網域，就算 domain-match。精確條件：Domain 值是主機名稱的後綴，主機名稱多出來的最後一個字元是「.」，而且主機名稱不是 IP 位址。', hint: 'domain＋match：這個主機「掛得上」這個網域。照條件推：www.example.com 掛得上 example.com（多出來的是 www.，結尾是「.」）；badexample.com 掛不上（多出來的是 bad，結尾不是「.」）。', link: 'https://www.rfc-editor.org/rfc/rfc6265#section-5.1.3', linkText: 'RFC 6265 §5.1.3 Domain Matching（Proposed Standard，2011-04）' },
    'public suffix': { alias: ['public suffixes', 'Public Suffix'], full: 'public suffix，公共後綴', def: 'public suffix 是由公共註冊機構管理的網域，例如 com、co.uk。瀏覽器若設定拒絕，Domain 屬性寫成 public suffix 的 cookie 會整顆被忽略；只有值剛好等於請求主機本身時，才改當成沒寫 Domain。', hint: 'suffix＝後綴：網域最右邊那一段。目的是不讓 attacker.com 對 com 設 cookie，去干擾 example.com。', link: 'https://www.rfc-editor.org/rfc/rfc6265#section-5.3', linkText: 'RFC 6265 §5.3 Storage Model 步驟 5' },
    'session cookie': { alias: ['Session cookie', 'Session Cookie'], full: 'session cookie，沒有到期時間的 cookie', def: 'Set-Cookie 沒寫 Expires、也沒寫 Max-Age 的 cookie。RFC 6265 說瀏覽器保留它到「目前 session 結束」，而「結束」怎麼算，交給瀏覽器自己定義。', hint: '這裡的 session 是瀏覽器定義的一段使用期間，和伺服器端存資料的 session 是不同層的東西，名字相同但不是同一件事。', link: 'https://www.rfc-editor.org/rfc/rfc6265#section-4.1.2.2', linkText: 'RFC 6265 §4.1.2.2 The Max-Age Attribute' },
    'cookie store': { alias: ['Cookie Store', 'cookie-store'], full: 'cookie store，cookie 倉庫', def: 'cookie store 是瀏覽器存放所有 cookie 紀錄的地方。每顆 cookie 一筆紀錄，存著 name、value，以及由屬性算出的 expiry-time、domain、path 與四個旗標。送請求時，瀏覽器從這裡挑出符合條件的 cookie。', hint: 'store＝倉庫：伺服器只負責「發」，存放與挑選都在瀏覽器的倉庫裡完成。', link: 'https://www.rfc-editor.org/rfc/rfc6265#section-5.4', linkText: 'RFC 6265 §5.4 The Cookie Header' },
    'Set-Cookie': { alias: ['Set-Cookie 標頭'], full: 'HTTP 回應標頭：伺服器叫瀏覽器存一顆 cookie', def: 'Set-Cookie 的格式是「名稱=值」，後面用分號接屬性；瀏覽器收到就存起來，之後對符合條件的請求自動帶上 Cookie 標頭。', hint: '像櫃台發號碼牌：名稱=值是牌子本身，後面的屬性決定「何時失效、哪些窗口能用、頁面上的 JS 能不能看」。', ex: 'Set-Cookie: ACCESS_TOKEN=eyJ…; Expires=…; Path=/; HttpOnly; Secure; SameSite=Lax', html:
      '<div class="gl-note"><b>Expires（到期時間）</b><br>寫的是一個絕對日期。Expires 與 Max-Age 都沒寫，就是 session cookie，瀏覽器關閉就清掉；有寫就是持久 cookie（本專案 ACCESS_TOKEN 簽發後 3 天到期）。</div>' +
      '<div class="gl-note"><b>Max-Age（存活秒數）</b><br>從收到的那一刻起算幾秒後到期；0 或負數＝立刻刪除。Expires 與 Max-Age 同時寫時，Max-Age 優先。</div>' +
      '<div class="gl-note"><b>Path（路徑）</b><br>請求網址的路徑要符合才會帶這顆 cookie。Path=/ 代表整站；Path=/docs 符合 /docs/Web/，不符合 /docsets。MDN 說明 Path 不是安全邊界。</div>' +
      '<div class="gl-note"><b>Domain（網域）</b><br>沒寫＝只給設定它的那個主機（host-only）；寫了＝給該網域與它的所有子網域，而且不能是 com、co.uk 這類公共尾碼。</div>' +
      '<div class="gl-note"><b>HttpOnly、Secure、SameSite</b><br>三個安全屬性，各有詞條，滑過去看每個值的意思。</div>', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie', linkText: 'MDN — Set-Cookie（2026-11-23 讀取）' },
    'HttpOnly': { alias: ['httpOnly', 'HTTP-only'], full: 'Set-Cookie 旗標：禁止 JS 讀取這顆 cookie', def: 'HttpOnly 開啟（true）後，JS 用 document.cookie 讀不到這顆 cookie，但瀏覽器發請求（包含 fetch、XHR）時仍會自動帶上。', hint: 'Http-Only＝只給 HTTP 請求用：只有「瀏覽器 ↔ 伺服器」的請求能碰它，頁面上的 JS 不能碰。名字容易誤會成「只能用 HTTP、不能用 HTTPS」，其實跟 HTTP 和 HTTPS 的差別無關；跟 HTTPS（以及 X.509 憑證）有關的是 Secure。', ex: 'cookies().set(name, value, { httpOnly: true })', html:
      '<div class="gl-note"><b>true（Set-Cookie 裡寫 HttpOnly）</b><br>document.cookie 讀不到，被 XSS 注入的惡意腳本也讀不到，token 不會被直接偷走。請求照常自動帶上，後端用 cookies().get 讀。</div>' +
      '<div class="gl-note"><b>false（Set-Cookie 裡不寫）</b><br>document.cookie 讀得到，XSS 腳本也讀得到。</div>' +
      '<div class="gl-note"><b>代價</b><br>你自己的前端 JS 也讀不到，所以不能用 document.cookie.includes(...) 判斷是否登入，要改成請後端驗證（GitHub #20）。</div>' +
      '<div class="gl-note"><b>跟 Secure 的關係</b><br>兩個獨立的旗標，互不影響。「HttpOnly 搭配 Secure」＝兩個都開（true），不是一開一關。</div>' +
      '<div class="gl-note"><b>它擋不了什麼</b><br>請求仍會自動帶 cookie，所以擋不了 CSRF（那是 SameSite 的工作）。XSS 腳本也還是能借使用者的瀏覽器代發請求，只是拿不走 token。</div>', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#httponly', linkText: 'MDN — HttpOnly（2026-11-23 讀取）' },
    'Secure': { alias: ['secure'], full: 'Set-Cookie 旗標：只在 https 請求才帶這顆 cookie', def: 'Secure 開啟（true）後，瀏覽器只在 https 連線時送出這顆 cookie，不會在明文的 http 上送出。', hint: 'Secure＝只走加密的路。它管的是「走哪條路」，不管「誰讀得到」，讀得到與否是 HttpOnly 的事。', ex: 'cookies().set(name, value, { secure: true })', html:
      '<div class="gl-note"><b>true</b><br>只在 https 請求帶。MDN 說明 localhost 是例外：本機 http 開發也可以使用 Secure cookie；但一般 http 網站不能設定 Secure cookie。</div>' +
      '<div class="gl-note"><b>false</b><br>http 與 https 都會送出，在 http 上可能被中間人看到。正式站不要用。</div>' +
      '<div class="gl-note"><b>本專案</b><br>lib/jwt-session.js 依 NEXT_PUBLIC_BASE_URL 是否以 https:// 開頭決定，本機 http 不開，正式站（https）才開。</div>' +
      '<div class="gl-note"><b>為什麼跟 HTTPS、X.509 有關</b><br>Secure 的意思是「只在 HTTPS 才送」。HTTPS 是 HTTP 外面包一層 TLS 加密；TLS 握手時，伺服器會出示一張 X.509 憑證（由 CA 簽章，證明這個網域的公鑰屬於它），瀏覽器驗過才開始加密傳輸。所以 Secure cookie 走的是「加密，而且確認過對方身分」的連線，不會在 http 明文上被旁人看到。</div>' +
      '<div class="gl-note"><b>注意</b><br>MDN 提醒 Secure 本身不等於保護敏感資料，它只限制傳輸；要防 JS 讀取仍需 HttpOnly。SameSite=None 一定要搭配 Secure。</div>', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#secure', linkText: 'MDN — Secure（2026-11-23 讀取）' },
    'SameSite': { alias: ['sameSite'], full: 'Set-Cookie 屬性：跨站發出的請求要不要帶這顆 cookie', def: 'SameSite 有三個值：Strict、Lax、None，決定「從別的網站發出、指向你網站的請求」會不會自動帶上 cookie。', hint: 'Same-Site＝同一個網站。問的是：這個請求是從自己家發出的，還是從別人家發出的？', ex: 'cookies().set(name, value, { sameSite: \'lax\' })', html:
      '<div class="gl-note"><b>「同站」怎麼判斷</b><br>看 site（可註冊網域），不是 hostname，也不是 origin：app.example.com 與 api.example.com 是同站。詳見 site 詞條。</div>' +
      '<div class="gl-note"><b>Strict（最嚴）</b><br>只有同站發出的請求才帶。從別的網站點連結進來的那一下也不帶，所以使用者從外站點進來會暫時像沒登入。</div>' +
      '<div class="gl-note"><b>Lax（折衷）</b><br>同站請求都帶，另外加上「跨站的頂層導航且方法是 GET 這類安全方法」：點連結、網址列跳轉。跨站的 fetch、img、script、iframe，以及 POST、PUT、DELETE 都不帶。</div>' +
      '<div class="gl-note"><b>None（最鬆）</b><br>跨站、同站都帶。MDN 規定必須同時設 Secure。</div>' +
      '<div class="gl-note"><b>沒寫的時候</b><br>MDN 只說「部分瀏覽器預設 Lax」，沒有指名哪些，不要依賴預設，明確寫出來。</div>' +
      '<div class="gl-note"><b>Lax 擋得住與擋不住</b><br>擋得住：別人網站用表單 POST 偽造你的請求（常見 CSRF）。擋不住：XSS，因為惡意腳本跑在你自己的網站上，本來就是同站。</div>' +
      '<div class="gl-note"><b>本專案的狀況</b><br>jwt-session.js 用 Lax（原註解寫成「最鬆散」不準確，最鬆的是 None，已在 2026-11-30 更正）。7-11 選店從外站 POST 回 /ship/api，屬於跨站 POST，但那支 route 沒有讀 ACCESS_TOKEN，所以不受影響（2026-11-23 讀程式碼）。登入後重新整理就掉狀態的原因是 HttpOnly 與 document.cookie（#20），不是 SameSite。</div>', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#samesitesamesite-value', linkText: 'MDN — SameSite（2026-11-23 讀取）' },
    '頂層導航': { alias: ['top-level navigation', '頂層瀏覽'], full: 'top-level navigation，頂層導航：整個分頁換到另一個網址', def: '頂層導航是瀏覽器最外層的視窗（分頁）整頁換到另一個網址，網址列跟著變，畫面會閃一下重新載入。點連結、在網址列輸入網址、表單送出後整頁跳轉都算。iframe 裡換頁、用 fetch 或 XMLHttpRequest 發請求、<img> 載入圖片都不算，因為網址列不會變。', hint: '「頂層」指最外層的視窗，不是網域。看網址列有沒有換：網址列換了＝頂層導航，網址列沒動＝不是。跟 TLD（Top-Level Domain，頂層網域，例如 .org、.com）只是剛好都有「頂層」兩個字，兩者無關。', ex: '在 b.com 點 <a href="https://a.com/cart"> → 分頁整頁換到 a.com，網址列變成 a.com/cart，這是頂層導航。b.com 用 fetch(\'https://a.com/api\') → 網址列還是 b.com，不是頂層導航。', html:
      '<div class="gl-note"><b>跟 SameSite=Lax 的關係</b><br>跨站請求時，Lax 只在「頂層導航」而且「方法是 GET 這類安全方法」兩件事同時成立時才帶 cookie。所以別的網站用 fetch 打你的 API，不管 GET 還是 POST 都不帶。同站請求不受 Lax 限制。</div>' +
      '<div class="gl-note"><b>「帶上」指的是 request</b><br>帶上＝瀏覽器把這顆 cookie 放進這個請求的 Cookie 標頭，跟 response 無關。</div>' +
      '<div class="gl-note"><b>開新分頁也算</b><br>點 target="_blank" 的連結開新分頁，新分頁的最外層視窗直接載入那個網址，也算頂層導航。</div>', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#samesitesamesite-value', linkText: 'MDN — SameSite（2026-12-01 讀取）' },
    'site': { alias: ['可註冊網域', 'registrable domain', 'same-site'], full: 'site，網站（SameSite 判斷同站或跨站的單位）', def: 'site 由「可註冊網域」決定：Public Suffix List 的一筆，加上它前面那一段（例如 mozilla.org）。同一個可註冊網域底下的子網域，都算同一個 site。', hint: 'site＝一整棟樓：mozilla.org 是整棟樓，developer. 和 support. 只是裡面的房間。hostname 是房間號碼，site 是整棟樓。', html: SITE_HOST_HTML, link: 'https://developer.mozilla.org/en-US/docs/Glossary/Site', linkText: 'MDN — Site（2026-11-30 讀取）' },
    'hostname': { alias: ['host name', '主機名稱'], full: 'hostname，主機名稱', def: 'hostname 是網址裡的完整主機名稱，含子網域（例如 developer.mozilla.org），不含 scheme、port 與路徑。兩個 hostname 不同，不代表跨 site。', hint: 'host＝主機，name＝名字：這台機器的完整名字。對照 site：只看最後的可註冊網域。', html: SITE_HOST_HTML, link: 'https://developer.mozilla.org/en-US/docs/Glossary/Site', linkText: 'MDN — Site（2026-11-30 讀取，hostname 與 site 的差別）' },
    'Origin': { alias: ['same-origin', 'cross-origin', '同源', '跨來源'], full: 'Origin，來源（scheme ＋ hostname ＋ port）', def: 'Origin 是網址的 scheme、hostname、port 三項合起來。三項都相同才算同一個 origin，同源政策（SOP）與 CORS 用它判斷。', hint: 'Origin 三個都要對上，site 只看最後的可註冊網域，所以 origin 比 site 嚴格：同 origin 一定同 site，反過來不一定。', html: SITE_HOST_HTML, link: 'https://developer.mozilla.org/en-US/docs/Glossary/Origin', linkText: 'MDN — Origin（2026-11-30 讀取）' },
    'Public Suffix List': { alias: ['public suffix', 'PSL', '公共後綴'], full: 'Public Suffix List，公共後綴清單', def: '這份清單列出所有「可以直接向註冊商註冊名字」的後綴，例如 org、co.uk。可註冊網域＝清單裡的一筆，加上它前面那一段名字。', hint: 'suffix＝尾巴。光看字面分不出 co.uk 能不能註冊（它不是頂級網域），所以要查清單，不能用規則算。', link: 'https://developer.mozilla.org/en-US/docs/Glossary/Registrable_domain', linkText: 'MDN — Registrable domain（2026-11-30 讀取）' },
    'scheme': { alias: ['URL scheme'], full: 'scheme，網址的協定部分', def: 'scheme 是網址最前面、:// 之前的整個字，告訴瀏覽器要用哪種 protocol 請求資源，例如 https、http、mailto。整個字才是 scheme，不是其中某個字母。', hint: 'https 的 s 是 Secure（走 TLS 加密的 http）。http 與 https 是兩個不同的 scheme，所以 http://a.com 與 https://a.com 是不同 origin。scheme 就是 protocol：JS 的 location.protocol 回傳 scheme 加冒號。', html: SCHEME_HTML, link: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Web_mechanics/What_is_a_URL', linkText: 'MDN — What is a URL?（2026-12-01 讀取）' },
    'URL authority': { full: 'authority，網址裡 :// 之後到 path 之前的那一段', def: 'authority 由 domain 與 port 組成，中間用冒號隔開；標準 port（http 80、https 443）可以省略（MDN〈What is a URL?〉）。', hint: 'authority＝有權回應的一方：這一段指出「去哪一台伺服器的哪個門」。對照 origin：origin 是 scheme ＋ authority 這兩塊合起來。', ex: 'developer.mozilla.org:8080', link: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Web_mechanics/What_is_a_URL', linkText: 'MDN — What is a URL?（2026-01-08 修改，2026-12-01 讀取）' },
    'Cookie Path': { full: 'Set-Cookie 的 Path 屬性：這顆 cookie 只在哪些網址路徑底下送出', def: '每一顆 cookie 都可以設自己的 Path：請求網址的路徑必須符合它，瀏覽器才會送出這顆 cookie；沒設時，預設是送出 cookie 的那個請求網址所在的目錄。', hint: 'path＝路徑，像大樓的樓層限制：這張通行證只有 /api 這一層以下能用。注意 Path 不是安全措施（MDN）：它只決定「送不送」，不防 JS 或同站的其他路徑。', ex: 'Path=/docs 會送給 /docs、/docs/、/docs/Web/、/docs/Web/HTTP；不會送給 /、/docsets、/fr/docs', html: '<div class="gl-note"><b>跟 origin、site 的關係</b><br>網址的 path 不影響 origin 與 site，但 cookie 自己的 Path 屬性會影響「這一次請求要不要帶這顆 cookie」。</div><div class="gl-note"><b>對照 next-one</b><br>REFRESH_TOKEN 的 Path 目前是 /api（lib/refresh-token.js），所以只有網址以 /api 開頭的請求才會帶它，頁面導覽不會帶。</div>', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie', linkText: 'MDN — Set-Cookie 的 Path（2026-09-01 修改，2026-12-01 讀取）' },
    'port': { full: 'port，連接埠', def: 'port 是一台主機上區分不同服務的編號，寫在 hostname 後面的冒號之後（:8080）。標準 port 通常省略：http 預設 80，https 預設 443。', hint: 'port＝港口、城門：一台主機像一座城市，port 是不同的城門。本機開發常見 localhost:3000。port 不同，origin 就不同；判斷 site 時則忽略 port。', link: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Web_mechanics/What_is_a_URL', linkText: 'MDN — What is a URL?（2026-11-30 讀取）' },
    'host-only cookie': { alias: ['host-only'], full: 'host-only cookie，只送回原本那台主機的 cookie', def: 'host-only cookie 是 Set-Cookie 沒有寫 Domain 屬性的 cookie。瀏覽器只會把它送回「設定它的那個 hostname」，連子網域都不送。', hint: 'host-only＝只限這台主機。對照：寫了 Domain=example.com，cookie 就連子網域（api.example.com、app.example.com）都收得到。', ex: 'api.example.com 設定 cookie 時沒寫 Domain：只有 api.example.com 收得到，www.example.com 與 example.com 都收不到', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie', linkText: 'MDN — Set-Cookie 的 Domain（2026-09-01 修改，2026-11-30 讀取）' },
    'XSS': { alias: ['Cross-Site Scripting'], full: 'Cross-Site Scripting，跨站腳本攻擊', def: 'XSS 是攻擊者讓惡意 JS 在你的網頁裡執行；腳本跑在你的網站上，就能讀 localStorage、沒設 HttpOnly 的 cookie，也能代替使用者發請求。', hint: '縮寫用 X 代表 Cross（交叉），因為 CSS 已經被樣式表佔走。HttpOnly 讓它讀不到 cookie，但它仍可借瀏覽器代發請求。', link: 'https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS', linkText: 'MDN — XSS' },
    'CSRF': { alias: ['Cross-Site Request Forgery'], full: 'Cross-Site Request Forgery，跨站請求偽造', def: 'CSRF 是攻擊者的網站讓使用者的瀏覽器對你的網站發請求，瀏覽器會自動帶上 cookie，所以請求看起來像使用者本人發的。', hint: 'Forgery＝偽造。cookie「自動帶上」是它能成功的原因，SameSite 就是針對這一點。HttpOnly 防不了它。', link: 'https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/CSRF', linkText: 'MDN — CSRF' },
    'Access Token': { alias: ['access token', 'Access token'], full: '存取令牌，短效', def: 'Access Token 每次請求 API 都會帶，用來證明「現在是誰」，效期短，被偷後能用的時間有限。', hint: '像當天的入場手環：隨時要出示，但今天過期。本專案（分支 feat/refresh-token）是 15 分鐘 JWT，存在 httpOnly cookie ACCESS_TOKEN。' },
    'Refresh Token': { alias: ['refresh token', 'Refresh token'], full: '更新令牌，長效', def: 'Refresh Token 只用來向換發端點換新的 Access Token，不用在一般 API 請求上，效期長（#5 設計是 30 天），所以要藏得更好。', hint: '像櫃台的換手環憑單：只在手環過期時拿去換新的。要 httpOnly＋Secure、路徑限定，伺服器只存雜湊，才能撤銷。本專案在分支 feat/refresh-token 已實作（30 天、cookie path 目前 /api，是否收緊到 /api/auth 待決定），尚未部署。', link: 'https://www.rfc-editor.org/rfc/rfc6749#section-6', linkText: 'RFC 6749 §6 Refreshing an Access Token（Proposed Standard，2012-10）' },
    'familyId': { alias: ['family_id'], full: 'family ID，家族編號（next-one 的欄位名稱）', def: 'familyId 是「同一次登入」發出的所有 Refresh Token 共用的編號。登入時產生新的，換發時沿用舊的。已作廢的 token 又被使用時，伺服器把同一個 familyId 的 token 全部作廢。', hint: 'family＝家族，Id＝編號。像姓氏：同一次登入換出來的每一代 token 都同姓；發現有人冒用，整個家族一起停用。', link: 'https://www.rfc-editor.org/rfc/rfc9700#section-4.14.2', linkText: 'RFC 9700 §4.14.2（BCP 240，2025-01；RFC 只講輪替與撤銷，familyId 這個名稱是專案自己取的）' },
    'Authorization Server': { alias: ['授權伺服器', 'authorization server'], full: 'Authorization Server，授權伺服器', def: '授權伺服器是在成功驗證使用者、並取得使用者授權之後，才向 Client 發出 access token 的伺服器（RFC 6749 §1.1）。它管「發 token」，不保管受保護的資料本身。', hint: 'authorize＝批准。像展覽的售票處：確認你有資格、也同意條件，才蓋章發票；展覽內容在另一棟（Resource Server）。它不是 CA：CA 發的是證明網域身分的 X.509 憑證。', ex: 'LINE 登入服務、Google 的 OAuth 伺服器', link: 'https://www.rfc-editor.org/rfc/rfc6749', linkText: 'RFC 6749 §1.1（2026-12-01 讀取）' },
    'Resource Server': { alias: ['資源伺服器', 'resource server'], full: 'Resource Server，資源伺服器', def: '資源伺服器保管受保護的資料，收到帶著 access token 的請求時，檢查 token 有效才回資料。它可以和授權伺服器是同一台，也可以是不同的（RFC 6749 §1.1）。', hint: 'resource＝資源（資料）。像展覽館的驗票口：只看票（token）是否有效，不管票是在哪個售票處買的。next-one 的 /api/timelog 等路由就是 Resource Server。', link: 'https://www.rfc-editor.org/rfc/rfc6749', linkText: 'RFC 6749 §1.1（2026-12-01 讀取）' },
    'Resource Owner': { alias: ['資源擁有者', 'resource owner'], full: 'Resource Owner，資源擁有者', def: '資源擁有者是受保護資料屬於的人，通常就是使用者；由他決定要不要授權某個 app 使用自己的資料。', hint: 'owner＝擁有者：資料屬於你，你決定借不借給 app。', link: 'https://www.rfc-editor.org/rfc/rfc6749', linkText: 'RFC 6749 §1.1（2026-12-01 讀取）' },
    'Authorization Endpoint': { alias: ['授權端點', 'authorization endpoint'], full: 'Authorization Endpoint，授權端點', def: '授權端點是授權伺服器上讓「使用者的瀏覽器」造訪的網址：使用者在這裡登入並按同意。Client 不直接呼叫它，而是把瀏覽器導向它；成功後授權碼 code 附在導回網址上。', hint: 'endpoint＝端點（網址的終點）。這個端點面對的是人（瀏覽器），Token Endpoint 面對的是後端程式。', ex: 'https://access.line.me/oauth2/v2.1/authorize', link: 'https://www.rfc-editor.org/rfc/rfc6749', linkText: 'RFC 6749 §3.1（2026-12-01 未逐字核對）' },
    'Token Endpoint': { alias: ['權杖端點', 'token endpoint'], full: 'Token Endpoint，權杖端點', def: '權杖端點是授權伺服器上讓 Client 後端直接 POST 的網址，用授權碼（或 refresh token）換 access token。它是「窗口」，不是 token 本身。', hint: 'Refresh Token 是會員卡（資料），Token Endpoint 是櫃檯窗口（網址）。後端對後端呼叫，所以能帶 client_secret。', ex: 'https://api.line.me/oauth2/v2.1/token；next-one 自己的是 /api/auth/refresh', link: 'https://www.rfc-editor.org/rfc/rfc6749', linkText: 'RFC 6749 §3.2（2026-12-01 未逐字核對）' },
    'OIDC': { alias: ['OpenID Connect'], full: 'OpenID Connect，建立在 OAuth 2.0 上的身分驗證層', def: 'OIDC 在 OAuth 2.0 的流程上多回傳一張 id_token，告訴 Client「使用者是誰」。OAuth 2.0 本身只回答「能存取什麼」。', hint: 'OAuth 是授權（能做什麼），OIDC 是驗證（你是誰）。scope 加 openid 就會多拿一張 id_token。' },
    'id_token': { alias: ['ID Token'], full: 'id_token，身分權杖', def: 'id_token 是 OIDC 回傳的 JWT，內容是使用者身分（例如 sub、name、picture）。給 Client 讀取使用者是誰；它不是拿去呼叫 API 的 access token。', hint: 'id＝identity（身分）。像身分證影本：證明你是誰；access token 則是入場票。', ex: 'LINE 登入時 next-one 取用 id_token 內的 sub、name、picture' },
    'client_id': { alias: ['Client ID', 'Channel ID'], full: 'client_id，Client 的公開身分編號', def: 'client_id 是 Client 向授權伺服器註冊後領到的身分編號，會寫在授權網址上，不是機密。授權伺服器靠它知道「是哪個 app 在要 token」。', hint: 'client＝客戶（要 token 的 app）。像會員編號：可以給別人看，但要配上 client_secret（會員密碼）才能證明是本人。LINE 稱它 Channel ID。', ex: '授權網址裡的 ?client_id=…；next-one 程式裡是 channel_id', link: 'https://www.rfc-editor.org/rfc/rfc6749', linkText: 'RFC 6749 §2（2026-12-01 讀取）' },
    'client_secret': { alias: ['Client Secret', 'Channel secret'], full: 'client_secret，Client 的機密金鑰', def: 'client_secret 是註冊時授權伺服器發的機密，只有 Client 後端知道，在權杖端點證明「我真的是這個 Client」。不能放進前端程式或網址。', hint: 'secret＝祕密。像會員密碼，配 client_id（會員編號）使用。LINE 稱它 Channel secret。', ex: 'next-one 的 channel_secret，只在後端 POST 權杖端點時使用' },
    'Client Registration': { alias: ['Client 註冊', 'client registration', '註冊 Client'], full: 'Client Registration，Client 註冊', def: 'Client 註冊是 app 在第一次跑 OAuth 流程前，先向授權伺服器登記名稱與 redirect_uri，領到 client_id（有時加 client_secret）。RFC 6749 §2 要求要先註冊，但註冊的方式（表單、後台、API）不在規格內。', hint: 'register＝登記。像向售票處辦會員：先登記基本資料與聯絡方式，才拿到會員編號，之後才能來買票。', ex: '在 LINE Developers 建立 Channel 並填 Callback URL', link: 'https://www.rfc-editor.org/rfc/rfc6749', linkText: 'RFC 6749 §2（2026-12-01 讀取）' },
    'Authorization Code': { alias: ['授權碼', 'authorization code'], full: 'Authorization Code，授權碼', def: '授權碼是使用者同意後，授權伺服器附在導回網址上的一次性短碼。它會出現在瀏覽器網址列，所以不能直接當 token，要由後端帶 client_secret 去 Token Endpoint 換 access token。', hint: '像取貨單號：單號本身不能用，要拿去櫃檯（Token Endpoint）換真正的貨（token）。' },
    'OpenID Provider': { alias: ['OpenID Provider（OP）', '身分提供者'], full: 'OpenID Provider（OP），OpenID 身分提供者', def: 'OpenID Provider 是「還能驗證使用者身分、並提供身分資料」的 OAuth 2.0 授權伺服器（OIDC Core §1.2）。在 OIDC 的叫法裡，它就是授權伺服器多了驗證身分的能力。', hint: 'provider＝提供者：提供「你是誰」的那一方。LINE、Google 一台服務同時是授權伺服器與 OP。', ex: 'LINE 登入服務', link: 'https://openid.net/specs/openid-connect-core-1_0.html', linkText: 'OIDC Core 1.0 §1.2（2026-12-01 讀取）' },
    'Relying Party': { alias: ['Relying Party（RP）', '依賴方'], full: 'Relying Party（RP），依賴方', def: 'Relying Party 是需要使用者身分驗證的 OAuth 2.0 Client（OIDC Core §1.2）。在 OIDC 的叫法裡，它就是 Client。LINE 登入裡是 next-one 的後端。', hint: 'rely＝依靠：它依靠 OP 告訴它「使用者是誰」，自己不驗密碼。', ex: 'next-one 後端（LINE 登入）', link: 'https://openid.net/specs/openid-connect-core-1_0.html', linkText: 'OIDC Core 1.0 §1.2（2026-12-01 讀取）' },
    'Confidential Client': { alias: ['機密型 Client', 'confidential client', '機密型用戶端'], full: 'Confidential Client，機密型 Client', def: '機密型 Client 是能守住自己憑證（client_secret）的 Client，例如跑在有存取限制的伺服器上的 web application（RFC 6749 §2.1）。對照：public client 跑在使用者看得到的環境（瀏覽器、手機 app），藏不住秘密。', hint: 'confidential＝機密的。後端程式像鎖在辦公室保險櫃裡的章；瀏覽器裡的程式像貼在牆上的章。', ex: 'next-one 後端向 LINE 權杖端點 POST，帶 channel_secret', link: 'https://www.rfc-editor.org/rfc/rfc6749', linkText: 'RFC 6749 §2.1（2026-12-01 讀取）' },
    'Session-based Authentication': { alias: ['session-based', 'session-based authentication', '有狀態驗證'], full: 'Session-based Authentication，以 session 為基礎的驗證', def: '伺服器在登入時替使用者建立一筆 session 資料並保存（記憶體或資料庫），瀏覽器只帶一個隨機識別碼；之後伺服器用識別碼查表，知道你是誰。特徵是伺服器端「有保存狀態」。', hint: 'session＝一段對話。像寄物櫃：你手上只有號碼牌（識別碼），東西存在櫃子（伺服器）裡，要查櫃子才知道內容。對照 JWT：把資料直接簽在票上，不用查櫃子。', ex: 'next-one 的 Refresh Token 存在 RefreshToken 資料表：換發時查表，屬於有狀態；Access Token 是 JWT，不查表' },
    'Token Rotation': { alias: ['輪替', 'token rotation', 'rotation'], full: 'Refresh Token 輪替', def: 'Token Rotation 是每用一次 Refresh Token 就換發一顆新的，舊的立刻作廢；若舊的被再次使用，代表可能被偷，就撤銷整串（family）。', hint: '憑單用過就撕掉換新的：有人拿撕掉的那張來換，就知道有兩個人持有同一張。' },
    'HTTP': { full: 'HyperText Transfer Protocol，超文字傳輸協定', def: 'HTTP 規定瀏覽器與伺服器怎麼來回對話：瀏覽器送「請求」，伺服器回「回應」，兩邊都由標頭加內容組成，而且內容是明文，路上的人看得到。', hint: '像寄明信片：郵差、轉運站的人都讀得到內容。cookie 就是靠請求的 Cookie 標頭與回應的 Set-Cookie 標頭來回傳送。', ex: 'GET /api/auth/verify HTTP/1.1\nCookie: ACCESS_TOKEN=…', link: 'https://www.rfc-editor.org/rfc/rfc9110', linkText: 'RFC 9110 HTTP Semantics（Internet Standard，STD 97，2022-06）' },
    'HTTPS': { alias: ['https', 'HTTP over TLS'], full: 'HTTP Secure，在 TLS 加密連線上跑的 HTTP', def: 'HTTPS 的請求與回應格式和 HTTP 完全一樣，差別是先用 TLS 建立加密連線再傳，所以路上的人看不到內容，也不能偷改。', hint: 'HTTPS＝HTTP＋TLS，像把明信片放進上鎖、而且確認過收件人身分的信封。網址列的鎖頭就是這個。', link: 'https://developer.mozilla.org/zh-TW/docs/Glossary/HTTPS', linkText: 'MDN — HTTPS' },
    'interim response': { alias: ['interim'], full: 'interim response，暫時回應（HTTP 1xx）', def: '伺服器在最終回應之前先送的中途通知，狀態碼是 1xx；之後一定還有一個 final response。', hint: 'interim 跟 final 成對記：interim 是「進行中，先跟你說一聲」，final 才是結果。', ex: 'HTTP/1.1 100 Continue\nHTTP/1.1 400 Bad Request', link: 'https://www.rfc-editor.org/rfc/rfc9110#section-15.2', linkText: 'RFC 9110 §15.2（Internet Standard，2022-06）' },
    'HEAD 方法': { alias: ['HTTP HEAD'], full: 'HTTP 的 HEAD 請求方法', def: '跟 GET 一樣的請求，但伺服器只回標頭，不可以送內容。', hint: 'head＝頭：只要「標頭」，不要身體（body）。跟 git 的 HEAD 是兩回事。', ex: 'curl -I https://example.com', link: 'https://www.rfc-editor.org/rfc/rfc9110#section-9.3.2', linkText: 'RFC 9110 §9.3.2（Internet Standard，2022-06）' },
    'TRACE 方法': { alias: ['HTTP TRACE'], full: 'HTTP 的 TRACE 請求方法', def: '要對方把收到的請求原樣放在回應內容裡送回來；瀏覽器的 fetch() 禁用這個方法。', hint: 'trace＝追蹤：像回聲測試，聽聽對方實際收到什麼。', link: 'https://www.rfc-editor.org/rfc/rfc9110#section-9.3.8', linkText: 'RFC 9110 §9.3.8（Internet Standard，2022-06）' },
    'noncommittal': { alias: ['non-committal'], full: 'noncommittal，不做承諾的、不表態的', def: 'HTTP 202 Accepted 的性質：伺服器只說「收到了」，不承諾會做完或會成功；HTTP 也沒有辦法事後再補送結果的狀態碼。', hint: '拆成 non（不）＋ commit（承諾）＋ al：不給承諾。像店家說「收到你的訂單了」，但還沒說做不做得出來。', ex: 'HTTP/1.1 202 Accepted', link: 'https://www.rfc-editor.org/rfc/rfc9110#section-15.3.3', linkText: 'RFC 9110 §15.3.3（Internet Standard，2022-06）' },
    'preload': { alias: ['preloading'], full: 'preload，預載（rel="preload"）', def: '網頁效能裡的預載：瀏覽器先把這一頁很快會用到的檔案下載好。只下載，不會提早執行 script。', hint: '拆成 pre（事先）＋ load（載入）。像上菜前先把食材拿出來放旁邊，還沒下鍋。', ex: 'Link: </style.css>; rel=preload; as=style', link: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload', linkText: 'MDN — rel="preload"' },
    'is preferred': { alias: ['preferred to'],full: 'A is preferred to B，比起 B 更建議用 A', def: '文件說某個做法 is preferred，意思是建議優先採用它；它是建議，不是強制。', hint: '口訣：A is preferred to B，A 排前面、B 排後面。比較對象用 to。', ex: 'the 200 OK response is preferred to this status\n＝比起 203，建議回 200 OK', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status', linkText: 'MDN — HTTP response status codes（203 段落）' },
    // Date.now() 的 MDN 說明句裡的三個單字：epoch、UTC、elapsed（2026-12-09）
    'epoch': { alias: ['紀元', 'UNIX epoch', 'Unix epoch'], full: 'epoch，紀元（時間的起算點）', def: '量時間時當作「零」的那個時間點。JavaScript 的 Date.now() 以 1970-01-01 00:00:00 UTC 為零，之後每過一毫秒加 1；這個起點跟 UNIX 的 epoch 是同一個，早於它的時間戳是負數。', hint: '字源：希臘文 epokhē，原意是「停住的點」，由 epi（在…之上）＋ ekhō（握住）組成。像尺的 0 刻度：先停在一個點，之後都從它量起。', ex: 'new Date(0).toISOString()\n→ "1970-01-01T00:00:00.000Z"', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date', linkText: 'MDN — Date（the epoch, timestamps）；字源：Wiktionary epoch（任何人可編輯，待換成辭典出處）' },
    'UTC': { alias: ['Coordinated Universal Time', '協調世界時'], full: 'Coordinated Universal Time，協調世界時（UTC）', def: '全世界共用的參考時間，由國際度量衡局（BIPM）用各國的原子鐘算出，再用閏秒跟地球自轉對齊。各地的當地時間是它加減時差，台灣是 UTC+8。', hint: 'Coordinated＝協調過的：原子鐘穩定地計時，必要時插入閏秒，跟地球自轉「協調」在一起；Universal＝全世界通用。', ex: 'new Date(0) 在台北是 1970/1/1 上午 8:00\n（＝UTC 的 00:00 加 8 小時）', link: 'https://www.itu.int/hub/2023/07/coordinated-universal-time-an-overview/', linkText: 'ITU — Coordinated Universal Time: An overview（2023-07-31）；NIST 閏秒頁（2026-10-28 更新）' },
    'elapsed': { alias: ['elapse'], full: 'elapsed，（時間）已經過去的', def: 'elapse 是「時間流逝」的不及物動詞，主詞通常是時間；elapsed 是它的過去式，elapsed time 就是「已經過去的時間」。', hint: '字源：拉丁文 ex-（出去）＋ lābor（滑）＝「滑出去」，像沙漏的沙一點一點滑走。', ex: 'Three seconds elapsed before the server replied.\n＝過了三秒，伺服器才回應。', link: 'https://en.wiktionary.org/wiki/elapse', linkText: 'Wiktionary — elapse（2026-08-22 編輯；任何人可編輯，待換成辭典出處）' },
    // 同一個請求在用戶端與伺服器的樣子：req.url 為什麼只有路徑（2026-12-15）
    // MySQL 怎麼把 SQL 文字切成單字（2026-12-21）
    'lexer': { full: 'lexer（lexical analyzer），詞法分析器', def: 'lexer 從左往右讀程式文字，把一長串字元切成一個個 token，再交給 parser 分組。', hint: 'lex 跟 lexicon（詞彙）同一家：lexer 管「單字」，parser 管「文法」。', ex: 'PRIMARY KEY AUTO_INCREMENT\n→ PRIMARY｜KEY｜AUTO_INCREMENT', link: 'https://github.com/mysql/mysql-server/blob/8.4/sql/sql_lex.cc', linkText: 'MySQL 8.4 原始碼 sql_lex.cc（2026-12-21 查證）' },
    'SQL token': { full: 'token，語法的最小單位', def: 'SQL token 是 lexer 切出來的一小塊，可以是關鍵字、名稱、數字或符號。它跟登入用的 JWT token 是兩回事。', hint: '像句子裡的一個單字：先切單字，才看文法。', ex: 'id INT PRIMARY KEY → 4 個 token', link: 'https://www.postgresql.org/docs/current/sql-syntax-lexical.html', linkText: 'PostgreSQL 文件 4.1 Lexical Structure（2026-12-21 查證）' },
    // 資料表的字串欄位長度（2026-12-21）
    'VARCHAR': { full: 'VARCHAR，可變長度字串', def: 'VARCHAR(M) 最多存 M 個字元，只佔實際內容的空間，再加 1 或 2 bytes 記錄長度。', hint: 'VAR＝variable（可變），CHAR＝character（字元）：長度會跟著內容變的字串。', ex: 'name VARCHAR(50) NOT NULL', link: 'https://dev.mysql.com/doc/refman/8.4/en/char.html', linkText: 'MySQL 8.4 §13.3.2（2026-12-21 查證）' },
    'utf8mb4': { full: 'utf8mb4，MySQL 的 UTF-8 字元集', def: 'utf8mb4 是 MySQL 8.4 預設的字元集，一個字最多用 4 bytes。', hint: 'mb4 記成「最多 4 bytes」。', ex: 'VARCHAR(255) 最多 255 × 4 ＝ 1020 bytes', link: 'https://dev.mysql.com/doc/refman/8.4/en/charset-unicode-utf8mb4.html', linkText: 'MySQL 8.4 §12.9.1（2026-12-21 查證）' },
    'ORM': { full: 'Object-Relational Mapping，物件關聯對映', def: 'ORM 讓程式用物件操作資料表，由它產生 SQL 送給資料庫。Prisma 是其中一種。', hint: 'Object（物件）和 Relational（資料表）之間的 Mapping（對應），像程式和資料庫之間的翻譯員。', ex: 'prisma.user.findUnique({ where: { email } })', link: 'https://www.prisma.io/docs/orm/overview/introduction/why-prisma', linkText: 'Prisma：Why Prisma（2026-12-21 查證）' },
    'foreign key': { alias: ['外鍵', 'FOREIGN KEY'], full: 'foreign key，外鍵', def: '外鍵是一個欄位，它的值必須在另一張表找得到，否則資料庫拒絕寫入。', hint: 'foreign＝外面的：拿「別張表」的鑰匙來對。', ex: 'FOREIGN KEY (user_id) REFERENCES user(id)', link: 'https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html', linkText: 'MySQL 8.4 §15.1.20.5（2026-12-21 查證）' },
    'middleware': { alias: ['中介軟體'], full: 'middleware，中介軟體', def: 'middleware 是請求到達路由之前先執行的函式。它可以讀取或修改請求，再呼叫 next() 交給下一個函式。', hint: 'middle（中間）＋ ware（軟體）：站在請求和路由中間，像進場前的驗票口。', ex: 'app.use(express.json())', link: 'https://expressjs.com/en/guide/using-middleware.html', linkText: 'Express：Using middleware（2026-12-21 查證）' },
    'forbidden request-header': { alias: ['禁止的請求標頭'], full: 'forbidden request-header，禁止的請求標頭（Fetch Standard 用語）', def: '瀏覽器裡的 JavaScript 不能設定的請求標頭，例如 Cookie、Host、Origin、Referer、Content-Length。這些值由瀏覽器依實際狀況填寫，寫進 fetch 的 headers 會被直接丟掉，不會報錯。', hint: 'forbidden＝被禁止的：像機票上的姓名欄，只能由航空公司照護照印，乘客不能自己改。', ex: "new Request(url, { method: 'POST', body: 'hi', headers: { Origin: 'http://evil.example' } }).headers\n// 沒有 origin（Chrome 156 實測）", link: 'https://fetch.spec.whatwg.org/#forbidden-request-header', linkText: 'Fetch Standard（Living Standard，2026-12-21 更新，2026-12-23 查證）' },
    'typegen': { alias: ['next typegen'], full: 'type generation，產生型別', def: 'next typegen 掃描 app 資料夾，把路由寫成 TypeScript 型別檔，不會打包網站。', hint: 'type（型別）＋ gen（generate，產生）。', ex: 'npx next typegen', link: 'https://nextjs.org/docs/app/api-reference/cli/next', linkText: 'Next.js CLI 文件（更新 2026-12-04，2026-12-21 查證）' },
    'E.164': { full: 'E.164，國際公眾電信號碼計畫（ITU-T）', def: 'E.164 是國際電話號碼的格式：開頭是 +，接國碼，再接國內號碼，最多 15 個數字。', hint: '台灣手機 0912345678：去掉開頭的 0，前面加 +886。', ex: '+886912345678', link: 'https://www.itu.int/rec/T-REC-E.164/en', linkText: 'ITU-T E.164（02/26，現行，2026-12-21 查證）' },
    'IncomingMessage': { alias: ['http.IncomingMessage'], full: 'http.IncomingMessage，Node 伺服器收到的請求物件', def: 'IncomingMessage 是 Node 的 http 伺服器每收到一個請求，就交給處理函式的第一個參數（寫成 req）的類別。它的 method、url、headers 記著這個請求的資料。它不是 Fetch API 的 Request。', hint: 'Incoming＝進來的，Message＝訊息：「進來的 HTTP 訊息」。出門的請求用 Request，進門的請求用 IncomingMessage。', ex: 'http.createServer((req, res) => {\n  req.url                // "/echo"\n  req.constructor.name   // "IncomingMessage"\n})', link: 'https://nodejs.org/api/http.html', linkText: 'Node.js http 文件（頁面顯示 v26.15.0，2026-12-15 查證）；類別名稱由 demo 實驗 10 實測' },
    'Content-Type': { alias: ['content-type'], full: 'Content-Type，內容類型標頭', def: 'Content-Type 是 HTTP 的一行標頭，寫出「內容（body）」的媒體類型（MIME type），例如 application/json 表示內容是 JSON。它只描述內容那一段，不是整則訊息的格式。', hint: 'Content＝內容物，Type＝種類。像貨運單上的「貨物品名」欄：只說貨物是什麼，不是整張單子的格式。', ex: 'POST /echo HTTP/1.1\nContent-Type: application/json\n\n{"name":"Abby"}', link: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Type', linkText: 'MDN — Content-Type（最後修改 2026-03-08）' },
    'origin-form': { full: 'origin-form，請求目標的一種寫法（RFC 9112 的用語）', def: 'origin-form 是 HTTP/1.1 請求行裡「請求目標」的一種寫法：只寫路徑與查詢字串，不寫網域；網域放在另一行 Host 標頭。用戶端直接連到 origin server（原始伺服器）時，用的就是這種寫法。', hint: 'origin＝源頭（直接連到的那台伺服器）。人已經站在店門口了，只要說「我要 /echo」，不用再報店名；店名寫在另一張紙（Host 標頭）上。', ex: 'GET /where?q=now HTTP/1.1\nHost: www.example.org', link: 'https://www.rfc-editor.org/rfc/rfc9112#section-3.2.1', linkText: 'RFC 9112 §3.2.1（Internet Standard，STD 99，2022-06；資訊頁標示被 RFC 9931 更新，本篇沒讀 9931）' },
    'Host 標頭': { alias: ['Host header', 'host header'], full: 'Host 標頭，主機標頭', def: 'Host 標頭寫出這個請求要找的主機（網域，可含埠號）。HTTP/1.1 規定用戶端每個請求都要送它；請求行裡沒有網域，伺服器要從這一行讀。', hint: 'Host＝主人、主機：像進店後被問「請問你要找哪一家？」。', ex: 'Host: 127.0.0.1:59941\n（Node 把它放在 req.headers.host，標頭名稱一律小寫）', link: 'https://www.rfc-editor.org/rfc/rfc9112#section-3.2', linkText: 'RFC 9112 §3.2（每個 HTTP/1.1 請求必須送 Host）、§3.3（伺服器用 Host 與請求目標重組完整網址）；Node http 文件：headers 的鍵一律小寫' },
    // demo 的 base 與 server.address()：IPv4／IPv6 位址家族（2026-12-15）
    'server.address': { alias: ['server.address()'], full: 'server.address()，伺服器綁定的位址', def: '伺服器開始監聽之後，server.address() 回傳一個物件 { address, family, port }，說明它綁在哪個位址、哪個埠。listen 之前與 close 之後回傳 null。用埠號 0 讓系統挑埠時，要靠它的 port 讀出挑到幾號。', hint: 'address＝住址：問伺服器「你現在住在哪個位址、哪個埠」。還沒搬進去（listen 前）或已經搬走（close 後）就答 null。', ex: "server.listen(0, '127.0.0.1', () => {\n  server.address() // { address: '127.0.0.1', family: 'IPv4', port: 60571 }\n})", link: 'https://nodejs.org/api/net.html', linkText: 'Node.js net 文件，net.Server 的 server.address()（頁面顯示 v26.15.0，Added in v0.1.90；2026-12-15 查證）；回傳值由本機 Node v24.14.0 實測' },
    'IPv4': { alias: ['ipv4', 'IP version 4'], full: 'Internet Protocol version 4，網際網路協定第 4 版', def: 'IPv4 是 Internet Protocol（網際網路協定）的第 4 版。RFC 791 定義 Internet Protocol，它的功能是把資料報（datagram）送過一串互相連接的網路。IPv4 位址的長度固定是 32 位元（RFC 791 §2.3 原文：Addresses are fixed length of four octets (32 bits)），所以位址欄位最多能表示 2 的 32 次方＝4,294,967,296 個不同的值。這是位元數算出來的組合總數，不等於實際可分配的數量（分配規則這次沒有查）。IPv6 是它的後繼版本，位址長度增加到 128 位元（RFC 8200 §1 原文：IPv6 increases the IP address size from 32 bits to 128 bits）。127.0.0.1 是 IPv4 寫法的位址；Node 的 server.address() 對它回報 family: \'IPv4\'（實測）。', hint: 'v4＝version 4（第 4 版），v6＝version 6。數字是版本號，不是位元數。位元數另外算：IPv4 是 32 位元，每多 1 位元，組合數就乘 2。為什麼位元數會決定數量：1 個位元只能是 0 或 1，有 2 種可能；32 個位元排成一排，每一格都有 2 種選擇，所以總共是 2 連乘 32 次，也就是 2 的 32 次方。像四位數密碼鎖，每格 0 到 9，最多 10 的 4 次方＝10,000 組：格數固定，組合數就有上限。', ex: "127.0.0.1  → family 'IPv4'\n::1        → family 'IPv6'\n32 位元    → 2 的 32 次方 = 4,294,967,296 個組合", link: 'https://www.rfc-editor.org/rfc/rfc791', linkText: 'RFC 791 Internet Protocol（Internet Standard，STD 5，1981-09；資訊頁標示被 RFC 1349、RFC 2474、RFC 6864 更新；§2.3 讀過原文）；「IPv6 是 IPv4 的後繼」與 32 位元變 128 位元出自 RFC 8200 §1；4,294,967,296 由 node 的 BigInt 算出' },
    // 標頭先到內容後到靠什麼：flushHeaders；JSDoc 的 API（2026-12-15）
    'flushHeaders': { alias: ['flushHeaders()', 'res.flushHeaders', 'res.flushHeaders()', 'response.flushHeaders'], full: 'flushHeaders()，立刻送出標頭', def: '平常 Node 會先把標頭暫存，等到 end() 被呼叫或第一塊內容寫出，才把標頭與內容一起送。呼叫 flushHeaders() 就跳過暫存，標頭立刻送出，所以標頭可以比內容早到。', hint: 'flush＝沖水：把水箱裡積著的水一次沖出去。flushHeaders＝把積在暫存區的標頭沖出去。', ex: "res.writeHead(200, {...})\nres.flushHeaders()                    // 標頭現在就上線\nsetTimeout(() => res.end('body'), 3000) // 3 秒後才送內容", link: 'https://nodejs.org/api/http.html', linkText: 'Node.js http 文件 outgoingMessage.flushHeaders()（Added in v1.6.0；頁面顯示 v26.15.0，2026-12-15 查證）；有無 flush 的差別由 demo 實驗 11 實測' },
    'ADK': { full: 'Agent Development Kit，agent 開發框架', def: 'ADK 是 Google 開源的 agent 程式框架。它負責執行迴圈、對話紀錄、工具與多 agent 分工，底下再呼叫模型的 API。它不是命令列工具。', hint: 'Kit＝工具組。模型 API 是引擎，ADK 是底盤，命令列介面是駕駛座。', ex: 'runner.Run(ctx, userID, sessionID, msg, runCfg)', link: 'https://adk.dev/get-started/about/', linkText: 'ADK Technical Overview' },
    'API': { alias: ['Application Programming Interface'], full: 'Application Programming Interface，應用程式介面', def: 'API 是軟體程式內部的一組功能與規則，讓別的軟體能透過它跟這個程式互動；對比的是給人用的使用者介面。', hint: 'Interface＝介面，像插座：規定插頭怎麼插，不管牆後的電線。把一個函式當成「插座」時，名稱、參數、回傳值就是它的形狀（這個比喻是我依定義做的推論，不是 MDN 的原話）。', link: 'https://developer.mozilla.org/en-US/docs/Glossary/API', linkText: 'MDN Glossary — API（最後修改 2025-07-11）；JSDoc 官網稱 JSDoc 3 是 API documentation generator' },
    // IP socket 與 pipe：net.Server 的兩種監聽方式（2026-12-16）
    'IP socket': { full: 'IP socket（Node 文件說明 server.address() 時用的詞）', def: 'IP socket 是 Node 文件的用語：伺服器用「IP 位址加埠號」監聽，就叫在 IP socket 上監聽。文件稱這種伺服器為 TCP server，它的 server.address() 回傳 { address, family, port } 物件。demo 的 listen(0, \'127.0.0.1\', …) 就是這一種。', hint: '先分兩種：listen(port, host)＝IP socket；listen(路徑)＝pipe。差在「用什麼當位置」：IP 加埠，還是路徑。', ex: "listen(0, '127.0.0.1')  → address() 是物件\nlisten(路徑)            → address() 是字串", link: 'https://nodejs.org/api/net.html', linkText: 'Node.js net 文件，server.listen() 與 server.address()（頁面標題 v26.15.0，2026-12-15 查證）；兩種回傳值由本機實測' },
    'Unix domain socket': { alias: ['named pipe', 'pipe 或 Unix domain socket', 'IPC 伺服器'], full: 'Unix domain socket／named pipe（Node 文件稱為 IPC 端點）', def: 'Node 的 net 模組支援 IPC：Windows 用 named pipe，其他作業系統用 Unix domain socket。用 listen(路徑) 監聽，文件稱這種伺服器為 IPC server，server.address() 回傳字串（名稱）。Unix domain socket 的路徑是檔案系統路徑，會出現在檔案系統裡，直到被移除。', hint: 'path＝路徑：這種伺服器用「路徑」當位址，不是「IP 加埠」。Windows 的路徑必須放在 \\\\.\\pipe\\ 底下。', ex: "listen('\\\\.\\pipe\\abby-demo')\naddress() → '\\\\.\\pipe\\abby-demo'（字串）", link: 'https://nodejs.org/api/net.html', linkText: 'Node.js net 文件，IPC support 與 net.Server（頁面標題 v26.15.0，2026-12-15 查證）' },
    'IPC': { alias: ['Interprocess Communication', 'Inter-Process Communication', 'Local IPC'], full: 'Interprocess Communication（process 與 process 之間傳資料）', def: 'IPC 是同一台電腦裡，不同的 process（正在執行的程式）互相傳資料。POSIX.1-2024 §3.192 的定義是：Local Interprocess Communication (Local IPC)，the transfer of data between processes in the same system。Linux 的 unix(7) 說明頁把 Unix domain socket 描述成 sockets for local interprocess communication。Node 的 net 模組文件用 IPC 稱呼 named pipe 與 Unix domain socket 這種用「路徑」當端點的連線。', hint: 'Inter＝之間，process＝正在跑的程式，communication＝通訊：程式與程式之間的通訊。名字講的是「用途」；IP socket 的名字講的是「定址方式」（用 IP 位址加埠找對方）。兩個名字依據不同，所以同一台電腦上的兩個程式也能用 127.0.0.1 的 IP socket 互傳（這句是依上面的定義與 demo 推得）。', ex: "IPC（Node）：listen('\\\\.\\pipe\\abby-demo')  → 端點是路徑\nIP socket：listen(0, '127.0.0.1')  → 端點是 IP 位址加埠", link: 'https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap03.html', linkText: 'POSIX.1-2024 Definitions §3.192 Local Interprocess Communication (Local IPC)；Linux man-pages unix(7) NAME；Node.js net 文件只用縮寫 IPC，沒有展開全名（前半頁逐字讀，後半頁依擷取摘要）' },
    // origin server：HTTP 的伺服器角色（2026-12-16）
    'origin server': { alias: ['origin servers', '原始伺服器'], full: 'origin server，原始伺服器（中文是本筆記的譯名，RFC 沒有中文）', def: 'origin server 是 HTTP 裡的一種角色：能為某個目標資源產生權威回應的程式。RFC 9110 §3.6 原句：The term "origin server" refers to a program that can originate authoritative responses for a given target resource。白話解讀（不是 RFC 原句）：對這個網址，以它的回答為準的那一台。同一份 RFC 的 §3.7 寫到，gateway（又稱 reverse proxy）對外連線時 acts as an origin server；單一中介也可能依請求，在 origin server、proxy、gateway、tunnel 之間切換角色。⚠️ 第 3 章沒有一句直接說 origin server 和 proxy 差在哪裡；兩者的區別是依 §3.7 把中介分成 proxy、gateway、tunnel 三種（清單裡沒有 origin server）推得。常被對應到「後端」，但 RFC 9110 逐字讀取的範圍（第 1～3 章）沒有 backend 這個詞，這個對應是理解，不是 RFC 的說法；前面有 gateway 時，對外連線扮演 origin server 的是 gateway（§3.7）。', hint: 'origin＝源頭，server＝伺服器：源頭那一台。比喻：原廠。經銷商（proxy）可以轉手賣、改包裝，但商品以原廠出的為準；203 就是在說「這份內容被中途改過，跟原廠的 200 不一樣」。', ex: '203：內容被 transforming proxy 改過，跟 origin server 的 200（OK）回應不一樣\ndemo：fetch-標頭先到內容後到-demo.mjs 的 Node 伺服器自己產生 /slow 的回應，所以它是 /slow 的 origin server（套用定義的例子）', link: 'https://www.rfc-editor.org/rfc/rfc9110#section-3.6', linkText: 'RFC 9110 §3.6 Origin Server（Internet Standard，STD 97，2022-06；頁首未見 Updated by，本篇只讀頁首與第 3 章）' },
    // OSI 七層的編號，以及「API、資料庫是 application process，不是七層之一」（2026-12-18，查證 ITU-T X.200 07/94 §4.2.4、§6.1.2、§7.1.2.1）
    'OSI': { alias: ['OSI Basic Reference Model', 'OSI 模型', 'OSI 七層', 'Open Systems Interconnection'], full: 'Open Systems Interconnection Basic Reference Model（ITU-T X.200 的標題）', def: 'OSI 把網路通訊分成七層，由下往上編號：1 Physical、2 Data Link、3 Network、4 Transport、5 Session、6 Presentation、7 Application。第 7 層是應用程式使用通訊功能的入口；API、資料庫伺服器這類程式本身，在 X.200 裡叫 application process，不是七層裡的其中一層。', hint: '編號 7 在最上面、離使用者最近；1 在最下面，是實體線路。常聽到的「第 6、7 層」是這個七層模型的編號，和本篇 await 鏈的「第 6、7 層」是兩套不同的編號。', ex: '第 6 層 Presentation Layer：資料怎麼表示；第 7 層 Application Layer：application process 取用通訊服務的唯一入口', link: 'https://www.itu.int/rec/T-REC-X.200/en/', linkText: 'ITU-T X.200 (07/94)，狀態 In force；§6.1.2 七層清單、§7.1.2.1 第 7 層、§4.2.4 application process 例子' },
    // 頁首層號 pill 用的四層說明（2026-12-20，查證 RFC 1122 §1.1.3、§2.3.2、RFC 9110 §1、ITU-T X.200 07/94 §7.4.2、§7.5.2）
    'OSI L7': { full: 'OSI 第 7 層，Application Layer（應用層）', def: '第 7 層是程式之間溝通用的協定。HTTP 和 DNS 都在這一層。網際網路的應用層合併了 OSI 最上面兩層的功能。', hint: '7 在最上面，離使用者最近。', ex: 'HTTP、DNS、WebSocket', link: 'https://www.rfc-editor.org/rfc/rfc1122#section-1.1.3', linkText: 'RFC 1122 §1.1.3（Internet Standard，STD 3，1989-10）' },
    'OSI L4': { full: 'OSI 第 4 層，Transport Layer（傳輸層）', def: '第 4 層負責兩端程式之間的傳輸。TCP 和 UDP 在這一層，port 用來找到機器上的哪個程式。', hint: '第 3 層找到大樓，第 4 層撥分機（port）。', ex: 'TCP、UDP、port', link: 'https://www.rfc-editor.org/rfc/rfc1122#section-1.1.3', linkText: 'RFC 1122 §1.1.3（Internet Standard，STD 3，1989-10）' },
    'OSI L3': { full: 'OSI 第 3 層，Network Layer（網路層）', def: '第 3 層負責把封包跨網路送到哪一台機器。IP 在這一層，它不保證封包一定送達。', hint: 'IP 位址像大樓地址，先找到機器。', ex: 'IP 位址、路由、ICMP', link: 'https://www.rfc-editor.org/rfc/rfc1122#section-1.1.3', linkText: 'RFC 1122 §1.1.3（Internet Standard，STD 3，1989-10）' },
    'OSI L2': { full: 'OSI 第 2 層，Data Link Layer（資料連結層）', def: '第 2 層負責把資料送給同一段網路上的下一台設備。它用 MAC 位址認設備。ARP 用 IP 位址查出 MAC 位址，RFC 1122 把 ARP 寫在 Link Layer 那一章。', hint: '第 2 層只管下一站，第 3 層管終點。', ex: 'Wi-Fi、Ethernet、MAC 位址', link: 'https://www.rfc-editor.org/rfc/rfc1122#section-2.3.2', linkText: 'RFC 1122 §2.3.2（Internet Standard，STD 3，1989-10）' },
    // 後量子加密、SSL Pulse、ClientHello（2026-12-20，查證 NIST、SSL Pulse 網頁、RFC 9846 §2）
    'Post-Quantum Cryptography': { alias: ['post-quantum encryption', 'Post-Quantum Encryption', '後量子加密'], full: 'Post-Quantum Cryptography（PQC），後量子加密', def: '後量子加密是在一般電腦上跑的加密法，用途是防止未來的量子電腦破解。它不需要量子電腦。', hint: 'post 是「之後」：量子電腦出現之後，仍然安全的加密。', ex: 'ML-KEM（FIPS 203）用在 TLS 握手的金鑰交換', link: 'https://csrc.nist.gov/projects/post-quantum-cryptography', linkText: 'NIST Post-Quantum Cryptography；FIPS 203（2024-08-13）' },
    'SSL Pulse': { full: 'SSL Pulse，SSL Labs 的網站加密統計', def: 'SSL Pulse 是一個統計網頁，定期掃描約 15 萬個熱門網站，看它們支援哪些 TLS 版本、設定安不安全。它統計的是「網站有沒有支援」，不是「實際連線用了哪一版」。', hint: 'pulse 是脈搏：定期幫全球網站的加密設定量脈搏。', ex: '2025-06 那一期：約 75% 的網站支援 TLS 1.3', link: 'https://www.ssllabs.com/ssl-pulse/', linkText: 'SSL Labs：SSL Pulse' },
    'ClientHello': { full: 'ClientHello，TLS 握手的第一個訊息', def: 'ClientHello 是瀏覽器送給伺服器的第一個 TLS 訊息，意思是「我要用 TLS 連線，這是我支援的條件」：協定版本、加密組合，以及金鑰材料（key_share）或預先共享金鑰的標籤（pre_shared_key）。伺服器依這些決定參數，用 ServerHello 回覆，兩個訊息合起來決定共用金鑰。', hint: 'Client 說 Hello：先自我介紹會哪些語言，再讓對方挑一種。', ex: 'ClientHello → ServerHello', link: 'https://www.rfc-editor.org/rfc/rfc9846#section-4.2.2', linkText: 'RFC 9846 §4.2.2、§2（Proposed Standard，2026-07，取代 RFC 8446）' },
    // 第 5 層與第 4 層的分界：port 在第 4 層（2026-12-20，查證 ITU-T X.200 07/94 §7.3.2.1、§7.3.3.7、RFC 9293 §2.2）
    'Session Layer': { alias: ['Session layer', 'session layer', '會談層'], full: 'Session Layer，OSI 第 5 層', def: 'Session Layer 安排兩邊程式的對話：建立連線、有秩序地交換資料、有秩序地結束連線。它也讓雙方設定同步點。port 不歸它管，port 在第 4 層 Transport Layer。', hint: '第 3 層找機器（IP 位址），第 4 層找程式（port），第 5 層排對話。像打電話：先找到大樓，再撥分機，接通後約好誰先講。', ex: '登入用的 session 只是同名：它的編號放在 HTTP 的 Cookie 標頭裡，HTTP 在第 7 層。', link: 'https://www.itu.int/rec/T-REC-X.200/en/', linkText: 'ITU-T X.200 (07/94)，狀態 In force；§7.3.2.1 用途、§7.3.3.7 同步點' },
    // three-tier 與 layer／tier 的差別（2026-12-18，查證 Microsoft Learn N-tier architecture style）
    'three-tier architecture': { alias: ['three-tier', 'N-tier', 'N-tier architecture'], full: 'three-tier architecture（Microsoft Learn 頁面用語）', def: 'three-tier architecture 把應用程式分成 presentation tier（畫面）、optional middle tier（可有可無的中間層）、database tier（資料庫）。layer 是邏輯上分責任，tier 是實際分開跑的機器；一個 tier 可以放好幾個 layer。', hint: 'layer＝樓層規劃圖（誰負責什麼），tier＝真的分開蓋的建築（跑在哪台機器）。Microsoft 該頁整頁沒有出現 back end 一詞，所以「後端」不是這份文件的用語。', ex: '本篇 await 鏈的對應（本篇推得，不是 Microsoft 原句）：第 1～5 層（瀏覽器）≈ presentation，第 6 層 route.js 與第 7 層 user.service.js ≈ middle，資料庫 ≈ database', link: 'https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier', linkText: 'Microsoft Learn — N-tier architecture style（頁面 front matter updated_at 2026-10-11）' },
    // await 醒來的方式：被排進微任務佇列（2026-12-09）
    'microtask': { alias: ['微任務', 'microtask queue', '微任務佇列'], full: 'microtask，微任務', def: 'Promise 完成後要接著做的小工作。await 醒來就是被排成一個微任務；JavaScript 引擎會在回到事件迴圈之前，先把微任務佇列清空。', hint: 'micro＝很小，task＝工作。像排隊時的「插隊小件」：不等下一輪，這一輪結束前就會做完。', ex: 'await p // p 完成後，「醒來」被排進微任務佇列，輪到時才從這一行繼續', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await', linkText: 'MDN — await（Control flow effects）；V8 blog — Faster async functions and promises（2018-11-12）' },
    'TLS': { alias: ['SSL', 'TLS 握手'], full: 'Transport Layer Security，傳輸層安全協定', def: 'TLS 是把訊息加密後再送出的通道。HTTP 訊息不直接交給 TCP，而是先交給 TLS 加密，TLS 再交給 TCP 送出；所以由上到下是 HTTP → TLS → TCP。HTTP 本身不用改，加密由 TLS 負責，HTTPS 就是「走在 TLS 上的 HTTP」。TLS 一開始先握手：伺服器出示 X.509 憑證證明身分，雙方協商出共同金鑰，之後所有資料都用它加密。TLS 1.3 現行規格是 RFC 9846（2026-07），取代了 RFC 8446（2018-08）；握手只要 1 個 RTT，TLS 1.2 要 2 個 RTT。', ex: 'https://example.com/ → HTTP 請求 → TLS 加密 → TCP 連線（預設 443 埠）→ 網路（RFC 9110 §4.2.2）', hint: '比喻（不是出處）：HTTP 是信的內容，TLS 是信封，TCP 是郵差。郵差不用知道信寫什麼，信的內容也不用知道怎麼封緘。RFC 9846 說 TLS 與應用層協定無關，上層協定可以透明地疊在它上面，HTTP 只是其中一種。SSL（Secure Sockets Layer）是 TLS 的舊名字，所有 SSL 版本都已廢棄，但「SSL 憑證」這個講法沿用至今，實際指的都是 TLS。', link: 'https://www.rfc-editor.org/rfc/rfc9846', linkText: 'RFC 9846（TLS 1.3，Proposed Standard，2026-07；取代 RFC 8446）；HTTP 如何走在 TLS 上見 RFC 9110 §4.2.2' },
    'ARP': { alias: ['ARP 欺騙', 'ARP spoofing'], full: 'Address Resolution Protocol，位址解析協定', def: 'ARP 讓同一個區域網路裡的裝置，把 IP 位址翻成網卡的 MAC 位址；它不驗證回答的人，所以攻擊者能假裝成路由器，把你的流量先導向自己（ARP 欺騙）。', hint: 'Address Resolution＝位址解析：問「這個 IP 的住址（MAC）是哪一個」。像在大樓裡喊「302 是誰」，誰先喊「是我」就信誰。', ex: '「192.168.1.1 是誰？」→「是我，MAC 是 aa:bb:…」', link: 'https://www.rfc-editor.org/rfc/rfc826', linkText: 'RFC 826' },
    'WPA2-Personal': { alias: ['WPA2-PSK', 'WPA2', 'PSK'], full: 'Wi-Fi Protected Access 2，個人版（預先共用金鑰）', def: 'WPA2-Personal 是 Wi-Fi 加密：全部人共用一把密碼；知道密碼的人，若抓到別台裝置連線時的握手封包，就能推算出那台的金鑰並解開它的流量。', hint: 'Personal＝大家共用一把鑰匙；對照 Enterprise＝每人自己的帳號。咖啡廳牆上貼的密碼，所有客人都是「也有鑰匙的鄰居」。PSK＝Pre-Shared Key。' },
    'SSID': { full: 'Service Set Identifier，服務集識別碼', def: 'SSID 是無線網路對外的名稱。手機的 Wi-Fi 清單列出的就是各個網路的 SSID。', hint: '想成 Wi-Fi 的招牌：看招牌挑要進哪一家。ID＝Identifier（識別碼）。', link: 'https://www.rfc-editor.org/rfc/rfc5416', linkText: 'RFC 5416（全名出處）' },
    'WPA3-Personal': { alias: ['WPA3-SAE', 'WPA3', 'SAE'], full: 'Wi-Fi Protected Access 3，個人版（SAE＝Simultaneous Authentication of Equals）', def: 'WPA3-Personal 是 Wi-Fi 的安全模式。使用者一樣輸入密碼，裝置與基地台改用 SAE 互相驗證。', hint: 'SAE＝Equals（對等）：兩邊地位相同，互相證明自己知道密碼。對照 WPA2-Personal 用 PSK。', link: 'https://learn.microsoft.com/en-us/windows/win32/nativewifi/wlan-profileschema-authencryption-security-element', linkText: 'Microsoft authEncryption 欄位' },
    'CCMP': { alias: ['AES-CCMP'], full: 'Counter Mode with CBC-MAC Protocol', def: 'CCMP 是 Wi-Fi 用來加密資料的方法，搭配 AES 演算法，寫成 AES-CCMP。', hint: '拆成兩半：CCM（Counter Mode 加密＋CBC-MAC 防竄改）加上 P（Protocol）。', link: 'https://www.rfc-editor.org/rfc/rfc5416', linkText: 'RFC 5416 §2.2.1' },
    'GCMP': { alias: ['GCMP-256'], full: 'GCMP（Wi-Fi 的另一種資料加密演算法）', def: 'GCMP 是 Wi-Fi 設定檔可以列出的資料加密演算法，和 CCMP 放在同一個欄位。GCMP-256 是欄位裡的另一個值。', hint: '和 CCMP 只差開頭：CC 開頭與 GC 開頭是兩種加密方法。', link: 'https://learn.microsoft.com/en-us/windows/win32/nativewifi/wlan-profileschema-authencryption-security-element', linkText: 'Microsoft authEncryption 欄位值' },
    'MAC 隨機化': { alias: ['隨機 MAC', '隨機硬體位址', 'MAC Randomization'], full: 'MAC address randomization，MAC 位址隨機化', def: 'MAC 隨機化讓裝置連 Wi-Fi 時改用隨機產生的 MAC 位址，別人比較難靠固定位址追蹤裝置。', hint: '像每到一家店換一張假名牌。代價：靠名牌認人的網路（認證、過濾）會認不得你。', link: 'https://www.rfc-editor.org/rfc/rfc9724', linkText: 'RFC 9724（Informational，2025-03）' },
    'MITM':{ alias: ['中間人攻擊', 'Man-In-The-Middle'], full: 'Man-In-The-Middle，中間人攻擊', def: 'MITM 是有人站在你和伺服器中間，攔截、偷看或竄改雙方的通訊，雙方都以為自己直接在跟對方說話。', hint: '像郵差中途拆信、讀完再封回去送出。HTTPS 靠憑證驗證對方身分，加上加密，就是為了讓這件事做不成。' },
    'DNS': { full: 'Domain Name System，網域名稱系統', def: 'DNS 把人看得懂的網域（example.com）翻成機器用的 IP 位址（例如 93.184.216.34），是分散式的查詢系統；它是整條連線的第一步，查不到就什麼都連不上。', hint: '像電話簿：用名字查號碼。1983 年由 Paul Mockapetris 提出。', link: 'https://www.rfc-editor.org/rfc/rfc1034', linkText: 'RFC 1034' },
    'TCP': { full: 'Transmission Control Protocol，傳輸控制協定', def: 'TCP 提供可靠、有序、有流量控制的位元組串流：靠三次握手建立連線、序號與 ACK 保證不漏不亂序、接收視窗（window）做流量控制。', hint: '像掛號信：每封編號、收到要回條、少了就補寄。規範是 RFC 9293，取代舊的 RFC 793。', link: 'https://www.rfc-editor.org/rfc/rfc9293', linkText: 'RFC 9293' },
    'RTT': { full: 'Round-Trip Time，來回時間', def: 'RTT 是一個封包送出去到收到對方回應所花的時間，是網路延遲的基本單位，受光速限制，跨太平洋約 100～150 毫秒省不掉；優化網頁效能的核心就是減少 RTT 的次數。', hint: 'Round-Trip＝來回票：去程加回程算一趟。RTT 是「一趟花多久」，不是「跑了幾趟」；跑幾趟要說「付了幾個 RTT」。', ex: '檔案切成 5000 個封包，不會付 5000 個 RTT：TCP 的擁塞視窗讓很多封包同時在路上，一輪大約一個 RTT，要付的是輪數。', link: 'https://www.rfc-editor.org/rfc/rfc2681#section-2.4', linkText: 'RFC 2681 §2.4 Round-trip Delay 定義（Proposed Standard，1999-09）' },
    'CDN': { full: 'Content Delivery Network，內容傳遞網路', def: 'CDN 把資源複製到全球各地的邊緣節點（edge node），讓使用者連到延遲最低的節點（通常也是比較近的），縮短 RTT。Vercel、Cloudflare、Akamai 都是。', hint: '像連鎖便利商店：不必每次都回總倉庫拿貨，就近的分店就有。', link: 'https://www.rfc-editor.org/rfc/rfc6707#section-1.1', linkText: 'RFC 6707 §1.1（Informational，2012-09）' },
    // CDN 的層級：整個網路（CDN）、一個據點（edge location）、實際服務的裝置或功能（Surrogate）
    'edge location': { alias: ['Edge Location', 'edge node', 'Edge Node', 'PoP', 'Point of Presence', '邊緣節點'], full: 'edge location，也叫 POP（point of presence）；中文常叫邊緣節點', def: '邊緣節點是 CDN 裡靠近使用者的一個據點（資料中心）。AWS 把它叫 edge location，也叫 POP。', hint: 'edge＝邊緣：網路上靠使用者的那一頭。CDN 是整個連鎖店，邊緣節點是其中一間分店。', ex: '請求 → 延遲最低的邊緣節點 → 有快取就直接回，沒有就回源站拿', link: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/HowCloudFrontWorks.html', linkText: 'AWS：How CloudFront delivers content' },
    'Surrogate': { full: 'surrogate（CDN 規格 RFC 6707 的用語）', def: 'Surrogate 是 CDN 裡直接服務使用者的裝置或功能，常被叫做快取（cache）。', hint: '記成「替身」：源站不用親自出場，替身幫它回答使用者。', link: 'https://www.rfc-editor.org/rfc/rfc6707#section-1.1', linkText: 'RFC 6707 §1.1（Informational，2012-09）' },
    'TTFB': { full: 'Time To First Byte，首位元組時間', def: 'TTFB 是從發出請求到收到回應的第一個位元組所花的時間，涵蓋 DNS 查詢、TCP 握手、TLS 握手、伺服器處理與網路傳輸，不包含瀏覽器渲染。', hint: '點餐後到第一道菜上桌的時間，不是吃完的時間。' },
    'QUIC': { full: 'Quick UDP Internet Connections', def: 'QUIC 由 Google 提出、IETF 標準化（RFC 9000），跑在 UDP 之上，把 TCP 握手與 TLS 握手合併成一輪，還解決了 TCP 的隊頭阻塞（head-of-line blocking）；HTTP/3 就跑在 QUIC 上。', hint: 'Quick UDP：借 UDP 的輕量底盤，自己補上可靠傳輸與加密。', link: 'https://www.rfc-editor.org/rfc/rfc9000', linkText: 'RFC 9000' },
    'MAC 位址': { alias: ['MAC address', 'MAC 地址'], ctx: { network: ['MAC', 'MAC 表', 'MAC 位址表'] }, full: 'Media Access Control address，媒體存取控制位址（網卡的硬體位址）', def: 'MAC 位址是 48 位元的位址（現稱 EUI-48），前 3 個位元組是發行單位的代碼（OUI）；它用在資料連結層（第 2 層）。網卡出廠時寫好，軟體也可以改成別的（例如隨機 MAC）。同一個區域網路裡，訊框靠它找到下一台裝置，而程式用的 IP 位址要先用 ARP 翻成它。', hint: 'MAC＝Media Access Control（媒體存取控制），像身分證字號，跟著這張網卡走；IP 位址像目前住址，換個網路就變。注意：它跟 JWT 的 MAC（Message Authentication Code，訊息鑑別碼）只是縮寫撞名，完全是兩件事。', link: 'https://www.rfc-editor.org/rfc/rfc9542', linkText: 'RFC 9542（BCP，2024-04；取代 RFC 7042）：48 位元 MAC 識別碼與 OUI 在 IETF 協定裡的用法' },
    'LAN': { alias: ['區域網路', 'Local Area Network'], full: 'Local Area Network，區域網路', def: 'LAN 是範圍有限（一個家、一間咖啡廳）、裝置之間能直接互相送封包的網路；路由器是它通往網際網路的出口。ARP 只在同一個區域網路裡有效。', hint: '對照 WAN（Wide Area Network，廣域網路）：LAN 像同一個社區，WAN 像跨城市的道路。Wi-Fi 與網路線只是「接進區域網路的方式」。', html: LAN_SVG },
    'AEAD': { full: 'Authenticated Encryption with Associated Data，帶驗證的加密', def: 'AEAD 把「加密」與「防竄改」一次做完：輸出密文，並附一個驗證標籤，密文被改過就驗證失敗。TLS 1.3 用的是 AES-GCM 與 ChaCha20-Poly1305。', hint: '像上鎖又貼封條的箱子：打不開（加密），拆過會被發現（驗證標籤）。' },
    '靜默換新': { alias: ['silent refresh', 'Silent refresh'], full: 'Silent refresh，使用者無感的 token 更新', def: '靜默換新是前端在載入頁面或收到 401（Access Token 過期）時，自動用 Refresh Token 向換發端點取得新的 Access Token，成功就重試原請求，失敗才導向登入。', hint: '手環過期，櫃台不叫你重新排隊，直接拿憑單換新的，你完全沒察覺。' }
  };

  // 把 alias 展開成「畫面寫法 → 字典 key」的對照表
  var LOOKUP = {};
  Object.keys(DICT).forEach(function (k) {
    LOOKUP[k] = k;
    (DICT[k].alias || []).forEach(function (a) { LOOKUP[a] = k; });
  });
  // 同形異義（寫法相同、意思不同）：例如網路的「MAC 位址」與密碼學的「MAC（訊息鑑別碼）」，內文都可能只寫 MAC。
  // 做法：頁面在 <html data-gl-ctx="network"> 宣告自己的語境，詞條用 ctx 欄位認領「在這個語境下，這些寫法歸我」。
  //   沒宣告語境的頁面完全不受影響，行為和以前一樣（單獨寫 MAC 仍然指向密碼學的 MAC）。
  var CTX = (document.documentElement.getAttribute('data-gl-ctx') || '').trim(); // CTX：這一頁宣告的語境名稱，沒宣告就是空字串
  if (CTX) { // 只有宣告了語境才需要覆寫
    Object.keys(DICT).forEach(function (k) { // 逐一看每個詞條，k 是詞條的 key
      var claimed = DICT[k].ctx && DICT[k].ctx[CTX]; // claimed：這個詞條在此語境下認領的寫法清單，沒有就是 undefined
      (claimed || []).forEach(function (w) { LOOKUP[w] = k; }); // 把這些寫法改指向本詞條，蓋掉原本的對照
    }); // 逐一處理結束
  } // 語境覆寫結束
  // 長的寫法排前面，「Compact Serialization」才不會先被「Serialization」之類的短字吃掉
  var WORDS = Object.keys(LOOKUP).sort(function (a, b) { return b.length - a.length; });

  /** 跳脫正規表達式特殊字元，例如 SHA-256 裡的 - 、b64:false 裡的 : */
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  // 英文單字前後不能緊貼英數字，避免把「JWTs」的一部分或「expire」裡的 exp 包起來；中文詞不需要邊界
  var RE = new RegExp(WORDS.map(function (w) {
    return /^[\x00-\x7F]+$/.test(w) ? '(?<![A-Za-z0-9_])' + esc(w) + '(?![A-Za-z0-9_])' : esc(w);
  }).join('|'));

  // 這些元素裡面的文字不包：程式碼、連結、按鈕、SVG、大標題、目錄、單字卡標題、既有的 hover 元件、連連看來源
  var SKIP = 'code,pre,a,button,svg,.jwt-seg,.jwt-blocks,script,style,textarea,h1,h2,nav,.toc,.tc-term,.term,.gl-term,.srcnote,.ll-src,.gl-skip,.term-cards,.wikilink';

  /** 注入元件樣式，只注入一次。顏色取頁面的 --accent，沒有就用 oklch 預設藍 */
  function injectStyle() {
    var css = [
      ':root{--gl-ac:var(--accent,oklch(0.5 0.08 240));--gl-bg:var(--card,var(--panel,oklch(0.99 0 0)));--gl-ink:var(--ink,var(--text,oklch(0.25 0.02 240)))}',
      // 內文的單字：虛線底線＋游標變問號，提示「這裡可以看解釋」
      '.gl-term{border-bottom:1.5px dotted var(--gl-ac);cursor:help;outline:none}',
      '.gl-term:hover,.gl-term:focus-visible{background:color-mix(in srgb,var(--gl-ac) 12%,transparent);border-radius:3px}',
      'svg [data-gl]{cursor:help}',
      // hover 小卡：固定定位、不吃滑鼠事件，不會擋住內文點擊
      '.gl-pop{position:fixed;z-index:9998;max-width:340px;background:var(--gl-bg);color:var(--gl-ink);border:1px solid color-mix(in srgb,var(--gl-ac) 35%,transparent);border-left:4px solid var(--gl-ac);border-radius:10px;padding:10px 14px;font-size:.86rem;line-height:1.6;box-shadow:0 10px 28px rgba(0,0,0,.14);pointer-events:none;opacity:0;transform:translateY(4px);transition:opacity .15s,transform .15s}',
      '.gl-pop.on{opacity:1;transform:none}',
      '.gl-pop .gl-w,.gl-card .gl-w{font-weight:800;color:var(--gl-ac);font-size:1.05em}',
      '.gl-pop .gl-f,.gl-card .gl-f{font-size:.82em;opacity:.75;margin-left:6px}',
      '.gl-hint{margin-top:6px;padding:6px 10px;border-radius:8px;background:color-mix(in srgb,var(--gl-ac) 10%,transparent)}',
      '.gl-hint b{color:var(--gl-ac);margin-right:6px;font-size:.85em;letter-spacing:.05em}',
      '.gl-more{margin-top:6px;font-size:.78em;opacity:.6}',
      // 點擊後的放大卡：背景變暗，卡片從小放大到正中央
      '.gl-stage{position:fixed;inset:0;z-index:9999;background:rgba(10,20,30,.38);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .25s}',
      '.gl-stage.on{opacity:1}',
      '.gl-card{width:min(560px,90vw);max-height:90vh;overflow:auto;background:var(--gl-bg);color:var(--gl-ink);border-radius:16px;padding:28px 32px;box-shadow:0 24px 60px rgba(0,0,0,.28);border-top:6px solid var(--gl-ac);font-size:1.08rem;line-height:1.75;transform:scale(.6);transition:transform .32s cubic-bezier(.2,.8,.2,1)}',
      '.gl-stage.on .gl-card{transform:scale(1)}',
      '.gl-card .gl-w{font-size:1.9rem;display:block;line-height:1.2}',
      '.gl-card .gl-f{display:block;margin:4px 0 12px}',
      '.gl-card .gl-ex{margin-top:10px;font-family:ui-monospace,Consolas,monospace;font-size:.85em;background:color-mix(in srgb,var(--gl-ac) 7%,transparent);padding:6px 10px;border-radius:6px;word-break:break-all}',
      '.gl-card .gl-src{margin-top:12px;font-size:.85em}',
      '.gl-card .gl-src a{color:var(--gl-ac)}',
      // 展開格式圖：三欄＋中間的點，窄螢幕改成上下排
      '.gl-card.wide{width:min(980px,94vw)}',
      '.gl-fmt{display:grid;grid-template-columns:1fr auto 1fr auto 1fr;gap:6px;margin-top:12px;align-items:stretch}',
      '.gl-seg{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:10px;background:color-mix(in srgb,var(--gl-ac) 9%,transparent);min-width:0}',
      '.gl-seg b{color:var(--gl-ac)}',
      '.gl-seg code{font-family:ui-monospace,Consolas,monospace;font-size:.72em;word-break:break-all;background:var(--gl-bg);padding:4px 6px;border-radius:6px}',
      '.gl-seg .gl-enc{font-weight:700;color:var(--gl-ac)}',
      '.gl-dot{align-self:center;font-size:2rem;font-weight:800;color:var(--gl-ac)}',
      '.gl-legend{font-size:.78em;opacity:.7;margin-top:6px}',
      '.gl-fig{margin:12px 0 0}',
      '.gl-note{margin-top:10px;font-size:.88em;padding:8px 12px;border-left:3px solid var(--gl-ac);background:color-mix(in srgb,var(--gl-ac) 6%,transparent);border-radius:0 8px 8px 0}',
      '@media (max-width:700px){.gl-fmt{grid-template-columns:1fr}.gl-dot{justify-self:center;line-height:1}}',
      '.gl-steps{display:flex;flex-direction:column;margin-top:12px}',
      '.gl-step{display:flex;flex-direction:column;gap:4px;padding:8px 12px;border-radius:10px;background:color-mix(in srgb,var(--gl-ac) 8%,transparent)}',
      '.gl-step .gl-lab{font-size:.78em;opacity:.75}',
      '.gl-step code{font-family:ui-monospace,Consolas,monospace;font-size:.82em;word-break:break-all}',
      '.gl-step:last-child code{font-weight:700;color:var(--gl-ac)}',
      '.gl-arrow{text-align:center;color:var(--gl-ac);font-weight:800;line-height:1.6}',
      '@media (prefers-reduced-motion:reduce){.gl-pop,.gl-stage,.gl-card{transition:none}}'
    ].join('\n');
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
  }

  /** 把字串裡的 < > & 換成實體，避免字典內容被當成 HTML */
  function h(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /**
   * 產生卡片內容
   * @param {string} key  字典 key
   * @param {boolean} full true＝放大卡（多顯示例子與出處），false＝hover 小卡
   */
  function cardHTML(key, full) {
    var d = DICT[key];
    var out = '<span class="gl-w">' + h(d.title || key) + '</span><span class="gl-f">' + h(d.full || '') + '</span>';
    out += '<div>' + h(d.def) + '</div>';
    if (d.hint) out += '<div class="gl-hint"><b>記憶提示</b>' + h(d.hint) + '</div>';
    if (full) {
      if (d.html) out += d.html; // 字典作者自己寫的展開內容（例如三段格式圖），內容寫死在本檔，不是使用者輸入，所以直接當 HTML 放
      if (d.ex) out += '<div class="gl-ex">' + h(d.ex) + '</div>';
      if (d.link) out += '<div class="gl-src">出處：<a href="' + h(d.link) + '" target="_blank" rel="noopener">' + h(d.linkText || d.link) + '</a></div>';
    } else if (d.ex || d.link || d.html) {
      out += '<div class="gl-more">點一下放大看' + (d.html ? '圖解、' : '') + '例子與出處</div>';
    }
    return out;
  }

  var pop = null; // hover 小卡只建立一個，重複使用

  /** 在 el 旁邊顯示 hover 小卡 */
  function showPop(el) {
    var key = el.getAttribute('data-gl');
    if (!DICT[key]) return;
    if (!pop) { pop = document.createElement('div'); pop.className = 'gl-pop'; document.body.appendChild(pop); }
    pop.innerHTML = cardHTML(key, false);
    var r = el.getBoundingClientRect();           // 單字在視窗中的位置
    var pw = Math.min(340, window.innerWidth - 16); // 小卡寬度上限，窄螢幕縮小
    var left = Math.max(8, Math.min(r.left, window.innerWidth - pw - 8)); // 不要超出左右邊界
    pop.style.left = left + 'px';
    pop.style.top = '0px';
    pop.classList.add('on');
    var ph = pop.offsetHeight;
    // 下方放得下就放下方，放不下就放上方
    pop.style.top = (r.bottom + 8 + ph < window.innerHeight ? r.bottom + 8 : Math.max(8, r.top - ph - 8)) + 'px';
  }
  function hidePop() { if (pop) pop.classList.remove('on'); }

  /** 點擊後把卡片放大到畫面中央 */
  function openStage(key) {
    if (!DICT[key]) return;
    hidePop();
    var stage = document.createElement('div');
    stage.className = 'gl-stage';
    stage.innerHTML = '<div class="gl-card' + (DICT[key].html ? ' wide' : '') + '" role="dialog" aria-modal="true">' + cardHTML(key, true) + '</div>';
    document.body.appendChild(stage);
    requestAnimationFrame(function () { stage.classList.add('on'); }); // 下一個畫格才加 on，transition 才會播
    function close(e) {
      if (e && e.target && e.target.closest && e.target.closest('a')) return; // 點出處連結時不要關閉
      stage.classList.remove('on');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { stage.remove(); }, 320);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    stage.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
  }

  /** 掃描文字節點，把字典裡的單字包成 .gl-term；每個區塊只包第一次出現 */
  function wrapTerms(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        return p && !p.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode); // 先收集再修改，邊走邊改會讓 walker 迷路
    var seen = new WeakMap(); // 區塊元素 → 已經包過的 key 集合
    nodes.forEach(function (node) {
      var block = node.parentElement.closest('article,section,main') || document.body;
      var done = seen.get(block) || {};
      seen.set(block, done);
      var text = node.nodeValue, frag = null, last = 0, m, re = new RegExp(RE.source, 'g');
      while ((m = re.exec(text))) {
        var key = LOOKUP[m[0]];
        if (done[key]) continue; // 這個區塊已經包過這個單字
        done[key] = true;
        frag = frag || document.createDocumentFragment();
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var span = document.createElement('span');
        span.className = 'gl-term';
        span.setAttribute('data-gl', key);
        span.textContent = m[0];
        frag.appendChild(span);
        last = m.index + m[0].length;
      }
      if (frag) {
        frag.appendChild(document.createTextNode(text.slice(last)));
        node.parentNode.replaceChild(frag, node);
      }
    });
  }

  /** 綁定事件：用事件委派，一次處理所有 [data-gl]，包含 SVG 裡的 <text> */
  function bind() {
    document.querySelectorAll('[data-gl]').forEach(function (el) {
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0'); // 讓鍵盤也能 Tab 到
    });
    document.addEventListener('mouseover', function (e) {
      var el = e.target.closest && e.target.closest('[data-gl]');
      if (el) showPop(el);
    });
    document.addEventListener('mouseout', function (e) {
      var el = e.target.closest && e.target.closest('[data-gl]');
      if (el && !el.contains(e.relatedTarget)) hidePop();
    });
    document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('[data-gl]')) showPop(e.target); });
    document.addEventListener('focusout', hidePop);
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-gl]');
      if (!el) return;
      e.preventDefault();
      e.stopPropagation(); // 不要同時觸發外層的比較表螢光、連連看
      openStage(el.getAttribute('data-gl'));
    }, true); // 捕獲階段先攔，外層元件才不會搶到點擊
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-gl]')) openStage(e.target.getAttribute('data-gl'));
    });
    window.addEventListener('scroll', hidePop, { passive: true });
  }

  /**
   * code 元素預設不自動包（避免程式碼裡到處虛線），但如果整段 code 剛好就是字典裡的詞
   * （例如 <code>header.payload.signature</code>），就把 code 本身標成可點，每一次出現都可以點開
   */
  function tagCodes() {
    document.querySelectorAll('code').forEach(function (el) {
      if (el.closest('pre')) return;               // 多行程式碼區塊不處理
      var key = LOOKUP[el.textContent.trim()];
      if (key) { el.setAttribute('data-gl', key); el.classList.add('gl-term'); }
    });
  }

  function init() {
    injectStyle();
    tagCodes();
    wrapTerms(document.querySelector('main') || document.body);
    bind();
  }
  window.AbbyGlossary = { dict: DICT, open: openStage }; // 讓其他腳本或 console 可以查字典
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
