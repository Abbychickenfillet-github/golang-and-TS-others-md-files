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

   載入：assets/notes.js 會自動載入；沒有引入 notes.js 的頁面在 </body> 前自己加 <script src>
   ========================================================================== */
(function () {
  'use strict';
  if (window.__glossaryInit) return; // 同一頁可能被載入兩次（notes.js 載一次、頁面自己又寫一次），只初始化一次
  window.__glossaryInit = true;

  /** 全站字典：key 是畫面上要比對的寫法（區分大小寫） */
  var DICT = {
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
    'MAC': { full: 'Message Authentication Code，訊息鑑別碼', def: 'MAC 是統稱：用對稱金鑰（算的一方和驗的一方拿同一把）對訊息算出一段固定長度的 tag，證明資料沒被改過、而且出自持有同一把金鑰的人。改用私鑰簽、公鑰驗的叫數位簽章，不叫 MAC。', ex: 'tag = MAC(K, m)：K 是原始 secret，接收方用同一把 K 重算 tag，再用常數時間比對', hint: 'MAC＝有鑰匙的 digest。不是 Mac 電腦，也不是網卡的 MAC 位址。', link: 'https://www.rfc-editor.org/rfc/rfc2104', linkText: 'RFC 2104' },
    'HMAC': { full: 'Hash-based Message Authentication Code', def: 'HMAC 是 MAC 的一種做法：用雜湊函式（例如 SHA-256）搭配 secret 算兩層，內層先算。', hint: 'H＝Hash。HS256＝HMAC＋SHA-256。', ex: 'SHA-256((K⊕opad) ‖ SHA-256((K⊕ipad) ‖ m))', link: 'https://www.rfc-editor.org/rfc/rfc2104', linkText: 'RFC 2104' },
    'ipad': { full: 'inner pad，HMAC 內層常數', def: 'ipad 是 0x36 重複 64 次的固定公開常數，HMAC 用 K\' ⊕ ipad 算出 64 bytes 的內層子鑰匙 k_in。', hint: 'i＝inner（內層）。0x36＝00110110。', link: 'https://www.rfc-editor.org/rfc/rfc2104#section-2', linkText: 'RFC 2104 §2' },
    'opad': { full: 'outer pad，HMAC 外層常數', def: 'opad 是 0x5C 重複 64 次的固定公開常數，HMAC 用 K\' ⊕ opad 算出 64 bytes 的外層子鑰匙 k_out。', hint: 'o＝outer（外層）。0x5C＝01011100，跟 0x36 有 4 個位元不同。', link: 'https://www.rfc-editor.org/rfc/rfc2104#section-2', linkText: 'RFC 2104 §2' },
    'k_out': { alias: ['k_in'], full: 'HMAC 的外層／內層子鑰匙', def: 'k_out ＝ K\' ⊕ opad，k_in ＝ K\' ⊕ ipad。K\' 是 secret 補 0x00 補到 64 bytes 的結果，所以兩把子鑰匙都是 64 bytes，剛好占滿 SHA-256 的一個區塊。', hint: '先補零成 K\'，再逐格 XOR：長度跟著 K\' 走，不是 XOR 變出來的。', ex: 'secret「demo-secret」11 bytes → 補 53 個 0x00 → K\' 64 bytes → ⊕ opad → k_out 64 bytes', link: 'https://www.rfc-editor.org/rfc/rfc2104#section-2', linkText: 'RFC 2104 §2' },
    '16 進位': { alias: ['十六進位', 'hex', 'hexadecimal'], full: 'Hexadecimal，16 進位表示法', def: '16 進位用 0～9 和 A～F 共 16 個符號，1 個符號代表 4 bits，所以 1 byte（8 bits）剛好寫成 2 個 16 進位數字，範圍 00～FF。', hint: '0x 是前綴，告訴你後面是 16 進位：0x5C ＝ 0101 1100 ＝ 十進位 92。', ex: '字母 d 的 UTF-8 是 1 byte，寫成 0x64' },
    'Merkle–Damgård': { alias: ['Merkle-Damgård', 'Merkle–Damgård 結構', 'MD 結構'], full: 'Merkle–Damgård construction（1989，Merkle 與 Damgård 各自提出）', def: 'Merkle–Damgård 是一種雜湊結構：先把輸入 padding 成區塊的整數倍，再把區塊一塊一塊交給壓縮函式，每塊都接著上一塊的內部狀態算，最後的狀態就是輸出。MD5、SHA-1、SHA-256 都用它。', hint: '像接力賽：每一棒（區塊）接過上一棒的狀態繼續跑。缺點也在這裡：拿到輸出等於拿到最後一棒的狀態，攻擊者可以接著往下跑，這就是長度延伸攻擊，HMAC 用兩層雜湊擋掉。SHA-3 改用海綿結構，沒有這個問題。', ex: '狀態₀ → 壓縮(狀態₀, 區塊1) → 壓縮(狀態₁, 區塊2) → … → 輸出', link: 'https://csrc.nist.gov/pubs/fips/180-4/upd1/final', linkText: 'FIPS 180-4' },
    'block size': { alias: ['區塊大小'], full: 'Block size，雜湊函式一次處理的區塊長度', def: 'block size 是壓縮函式一次吃進去的長度：SHA-256 是 64 bytes（512 bits），SHA-384／SHA-512 是 128 bytes。HMAC 把金鑰補到剛好一個 block size。', hint: '跟輸出長度不同：SHA-256 一次吃 64 bytes，吐出 32 bytes。', link: 'https://csrc.nist.gov/pubs/fips/180-4/upd1/final', linkText: 'FIPS 180-4' },
    'tag': { alias: ['authentication tag'], full: 'Authentication tag，鑑別標籤', def: 'tag 是 MAC 算出來、附在訊息後面一起送的固定長度值，接收方用它核對訊息。JWS 把這個值放在第 3 段，名稱統一叫 signature。', hint: '像行李上綁的吊牌：附在東西外面，不改變東西本身。', link: 'https://www.rfc-editor.org/rfc/rfc7515#section-2', linkText: 'RFC 7515 §2' },
    'digest': { full: '摘要', def: 'digest 是雜湊函式的輸出，沒有金鑰，誰都算得出來，只能檢查資料有沒有損壞。', hint: 'digest＝消化：把一大段資料消化成固定長度的一小段。', ex: 'SHA-256("abc")' },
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
    'nonce': { full: 'Number used ONCE', def: 'nonce 是只能用一次的隨機值，用來防止舊請求被重送（重放攻擊）。', hint: 'n-once＝only once，只用一次。' },
    'IIFE': { full: 'Immediately Invoked Function Expression，立即執行函式', def: 'IIFE 是一個定義完馬上執行的函式，用來把變數關在函式裡，不讓它們變成全域變數。', hint: '寫法是 (function(){ … })()：前面的括號把函式包起來，後面的 () 立刻呼叫它。', ex: '(function () { var x = 1; })();', link: 'https://developer.mozilla.org/zh-TW/docs/Glossary/IIFE', linkText: 'MDN — IIFE' },
    '打包': { alias: ['bundling'], full: 'Bundling，build time 的步驟', def: '打包是 bundler（例如 webpack、Turbopack）在 build time 把很多模組檔合併、壓縮成少數幾個檔案的過程。', hint: '打包發生在「上線前、在開發者電腦或 CI 上」，瀏覽器執行程式是之後的 runtime。' },
    'CA': { alias: ['憑證機構'], full: 'Certificate Authority，憑證機構', def: 'CA 用自己的私鑰替網站的公鑰簽章，發出憑證，證明「這把公鑰真的屬於這個網域」。', hint: '像戶政事務所替身分證蓋章：瀏覽器內建信任的 CA 名單，就像大家都認得戶政事務所的章。', ex: "Let's Encrypt、DigiCert" },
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
    'X.509': { full: 'ITU-T X.509 數位憑證標準（網際網路版本 RFC 5280）', def: 'X.509 規定憑證長什麼樣：要被簽的內容（issuer、subject、有效期間、SPKI）加上 CA 的簽章。HTTPS 憑證就是 X.509 憑證。', hint: 'X.509 是 ITU-T 的標準編號，1988 年制定。SPKI 只是憑證裡放公鑰的一格，只用 SPKI 不等於有憑證。', link: 'https://www.rfc-editor.org/rfc/rfc5280#section-4.1', linkText: 'RFC 5280 §4.1' },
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
    'stack frame': { alias: ['Stack Frame', 'Stack frame', '堆疊框'], full: 'Stack frame，堆疊框', def: 'stack frame 是呼叫一個函式時推上堆疊的那一格，放著這次呼叫的區域變數，也記著「回到呼叫者哪裡繼續」。', hint: '一格 frame＝一次呼叫的工作桌；離開函式就收桌，回到上一張桌子。' },
    'uncaught': { alias: ['Uncaught', '未捕捉'], full: 'Uncaught exception，未捕捉的例外', def: 'uncaught 例外是一路往上都沒有 catch 接住的例外：瀏覽器在主控台印紅字並中止該腳本，Node 預設整個行程結束。', hint: 'un＋caught＝沒被接住；就像球一路傳到最後一個人手上還是沒人接。' }
  };

  // 把 alias 展開成「畫面寫法 → 字典 key」的對照表
  var LOOKUP = {};
  Object.keys(DICT).forEach(function (k) {
    LOOKUP[k] = k;
    (DICT[k].alias || []).forEach(function (a) { LOOKUP[a] = k; });
  });
  // 長的寫法排前面，「Compact Serialization」才不會先被「Serialization」之類的短字吃掉
  var WORDS = Object.keys(LOOKUP).sort(function (a, b) { return b.length - a.length; });

  /** 跳脫正規表達式特殊字元，例如 SHA-256 裡的 - 、b64:false 裡的 : */
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  // 英文單字前後不能緊貼英數字，避免把「JWTs」的一部分或「expire」裡的 exp 包起來；中文詞不需要邊界
  var RE = new RegExp(WORDS.map(function (w) {
    return /^[\x00-\x7F]+$/.test(w) ? '(?<![A-Za-z0-9_])' + esc(w) + '(?![A-Za-z0-9_])' : esc(w);
  }).join('|'));

  // 這些元素裡面的文字不包：程式碼、連結、按鈕、SVG、大標題、目錄、單字卡標題、既有的 hover 元件、連連看來源
  var SKIP = 'code,pre,a,button,svg,.jwt-seg,.jwt-blocks,script,style,textarea,h1,h2,nav,.toc,.tc-term,.term,.gl-term,.srcnote,.ll-src,.gl-skip,.term-cards';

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
    } else if (d.ex || d.link) {
      out += '<div class="gl-more">點一下放大看例子與出處</div>';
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
