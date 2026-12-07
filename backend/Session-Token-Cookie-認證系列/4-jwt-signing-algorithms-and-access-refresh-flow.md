# JWT 簽章演算法（HS256 / RS256 / ES256）與 Access / Refresh Token 流程

日期：2026-10-30
專案：next-one（Next.js 15 App Router + jose + Prisma）
相關筆記：[[6-next-one-jwt-session-review]]、[[5-Refresh-Token與Token-Endpoint-雙Token機制與JWT關係]]、[[3-Session與JWT-有狀態與無狀態驗證-過期機制與Base64url]]

## 一、HS256 就是 HMAC

- HS256 = HMAC + SHA-256，不是 HMAC 以外的選項
- JWT 的 `alg` 欄位只是「簽章家族 + 雜湊」的名字

> 名詞全稱（縮寫先攤開，避免忘記）：
> - **MAC ＝ Message Authentication Code，訊息鑑別碼**：統稱，==凡是「用金鑰算出驗證碼、證明資料沒被改過」的做法都叫 MAC==。
> 	- HMAC 是其中一種，
> 	- 其他還有 CMAC（用 AES 算）、
> 	- Poly1305（搭配 ChaCha20）。
> 	- AES-GCM 的 Authentication Tag 也是內建的 MAC。
> 	- tag = MAC(k,m)
> 	
> - **digest（摘要）**：雜湊函式的輸出，沒有金鑰、誰都算得出來。
> 	- MAC 可以想成「加了金鑰的 digest」。
> 
> - 嚴格來說 HS256 算出的是 MAC（對稱），RS256／ES256／EdDSA 算出的才是數位簽章（非對稱）。JWT 規格把兩種都叫 signature。
> - **HMAC ＝ Hash-based Message Authentication Code，雜湊訊息鑑別碼**：拿一把共享金鑰（secret）搭配雜湊函式，算出一段「防偽章」。驗章的人要有**同一把金鑰**才驗得過，所以它是對稱的。
> - **SHA ＝ Secure Hash Algorithm，安全雜湊演算法**；`SHA-256` 代表輸出 256 位元的雜湊值。
#### - **RSA**：三位發明人 Rivest–Shamir–Adleman 的姓氏縮寫（非對稱）。
> RSA 金鑰怎麼來：隨機抽兩個大質數 p、q → n ＝ p × q 放進公鑰 (n, e) → 用 p、q 算出私鑰 d。安全性靠「只拿到 n 分解不回 p、q」。迷你例子見 [[4-jwt-signing-algorithms-and-access-refresh-flow-互動版#rsa-primes]]。
> 	  主要：<mark style="background: #FFB8EBA6;">加密資料</mark>、<mark style="background: #D2B3FFA6;">進行數位簽章</mark>
> 	  Issuer公鑰加密的資料只能用接收方的私鑰去解密。發行者的私鑰進行簽署sign, 但公開的公鑰則是讓其他人用來驗證這份簽署，
> 	  <mark style="background: #FF5582A6;">NOT：加密私鑰本身。</mark>
> 	  保護傳輸安全方式：用一對公鑰與私鑰。
> 	  用途：傳輸敏感資訊、驗證身分。
> 	  
> - **ECDSA ＝ Elliptic Curve Digital Signature Algorithm，橢圓曲線數位簽章演算法**。
> - **EdDSA ＝ Edwards-curve Digital Signature Algorithm，愛德華曲線數位簽章演算法**。
>
> 📖 來源：[RFC 2104 — HMAC](https://datatracker.ietf.org/doc/html/rfc2104)、[RFC 7518 — JSON Web Algorithms（JWA，定義 HS256／RS256／ES256 等 `alg` 值）](https://datatracker.ietf.org/doc/html/rfc7518)

| alg                   | 家族                           | 金鑰           | 備註                  |
| --------------------- | ---------------------------- | ------------ | ------------------- |
| HS256 / HS384 / HS512 | HMAC                         | 對稱，一把 secret | 簽與驗用同一把             |
| RS256 / RS384 / RS512 | RSA PKCS#1 v1.5              | 非對稱，私鑰簽、公鑰驗  | 金鑰 ≥ 2048 bit       |
| PS256                 | RSA-PSS                      | 非對稱          | 比 RS256 新，建議優先      |
| ES256 / ES384 / ES512 | ECDSA（P-256 / P-384 / P-521） | 非對稱          | 金鑰與簽章都很短            |
| EdDSA                 | Ed25519                      | 非對稱          | 簽章是確定性的，沒有 nonce 風險 |

### 為什麼三個都是「256」?——那是 SHA-256，它們共用的雜湊

- `256` **不是金鑰長度**，而是**雜湊函式 SHA-256**(Secure Hash Algorithm，安全雜湊演算法)——這是 **HS256、RS256、ES256 三個都使用的雜湊函式**。
- 三個都**先用 SHA-256** 把任意長度的訊息壓成一個**固定 256 位元(256 ÷ 8 ＝ 32 bytes)的摘要**，再用各自的方式(HMAC／RSA／ECDSA)簽那個摘要。
- 密碼學雜湊的安全要求：原像阻抗性（不可逆）、第二原像阻抗性、抗碰撞性。另外好的雜湊函式有雪崩效應：輸入改一個位元，輸出就劇烈改變。
- 為什麼要先雜湊：簽章/HMAC 是對**固定長度的摘要**動作，不是對原始(任意長度)的訊息。
- 這個固定長度 **≠ 金鑰長度**。金鑰各不相同：HMAC 是一把 secret、RSA 建議 ≥ 2048 位元、ECDSA 用 P-256 曲線。
- **P-256 曲線**:ES256 用的橢圓曲線(別名 `secp256r1`／`prime256v1`)，定義在一個 **256 位元的質數體**上，所以它的點與金鑰約 256 位元。ES256 剛好「SHA-256 ＋ P-256」兩個都是 256，是**巧合**。
- 換數字就是換 SHA:384／512 版本(HS384、ES512…)用的是 SHA-384／SHA-512(摘要 384／512 位元)。


### 雜湊：signature 的核心（文氏圖與互動在互動版）
- 雜湊函式把任意長度的輸入轉成固定長度的輸出，SHA-256 固定 256 bits。
- 三個特點：determinism（確定性，核心）一樣的輸入一定有一樣的輸出。one-way（有去無回）無法從雜湊值反推原文，叫抗原像性。迭代結構：無法寫成代數公式，SHA-256 用 Merkle–Damgård，SHA-3 用海綿結構。
- 內部用位移、AND、OR、XOR、模加法反覆攪碎，每個 512-bit 區塊跑 64 輪。每一步都是固定規則，所以才有確定性。
- SHA-256 內部：8 個 32-bit 狀態值（8 × 32 ＝ 256 bits，所以輸出固定 32 bytes）、padding 三樣材料、每輪只算 a 與 e 兩個新值、Ch／Maj／ROTR／mod 2³²，互動逐輪展示在 [[4-jwt-signing-algorithms-and-access-refresh-flow-互動版#sha-state]]
- 初始值 H0 ＝ `6a09e667` 的算法（H1～H7 同理，用 3、5、7、11、13、17、19 的平方根；本機逐一算過都對）：

```text
√2 ＝ 1.41421356…        取小數部分 0.41421356…
0.41421356… × 2³² ＝ 1779033703.95…   取整數 1779033703
1779033703 轉 16 進位 ＝ 0x6a09e667
```

  選平方根是常見的「nothing-up-my-sleeve」做法：常數任何人都能自己算出來，證明沒有藏後門。（此理由為常見說法；FIPS 180-4 §5.3.3 的取法依記憶，未重新對照原文）
- 互動版有即時 SHA-256 計算與位元實驗室：[[4-jwt-signing-algorithms-and-access-refresh-flow-互動版#hash-intro]]
- 來源：FIPS 180-4、FIPS 202，2026-11-17 查證。⚠️ 更正 Gemini：HS256 是對稱式簽章不是加密，HMAC 沒有不可否認性。

### HMAC-SHA256 內部：兩次 SHA-256
`HMAC(secret, message) = SHA-256( (K' ⊕ opad) ‖ SHA-256( (K' ⊕ ipad) ‖ message ) )`

`⊕` 是 XOR（逐位元），`‖` 是串接。HMAC 不是 SHA-256 的別名：它是「用金鑰把 SHA-256 包兩層」的做法，SHA-256 是裡面的引擎（也可以換成 SHA-512 等）。只做 `SHA-256(SHA-256(m))` 沒有金鑰，不是 HMAC。

```text
步驟 0  K'    = secret 補 0x00 到 64B（超過 64B 先 SHA-256 成 32B 再補）
步驟 1  k_in  = K' ⊕ ipad (0x36 × 64)                       64B
步驟 2  inner = SHA-256( k_in ‖ message )
              64B + 83B = 147B ──▶ SHA-256 ──▶ 32B
步驟 3  k_out = K' ⊕ opad (0x5C × 64)                       64B
步驟 4  HMAC  = SHA-256( k_out ‖ inner )      ← 就是 HS256 的 signature
              64B + 32B =  96B ──▶ SHA-256 ──▶ 32B

SHA-256 裡面（以步驟 2 的 147B 為例）：輸入再長，輸出都是「狀態值」的大小 32B
  147B ─補 padding→ 192B ＝ 3 塊 × 64B
  H0(32B) ─塊1(64B)→ H1(32B) ─塊2(64B)→ H2(32B) ─塊3(64B)→ H3(32B) ＝ inner
  每一塊 64B 被「混進」32B 的狀態，狀態大小不變，所以最後一定是 32B
```

| 名詞 | 規則 |
|---|---|
| `K'` | secret 補 `0x00` 到 64 bytes（SHA-256 的區塊大小）；超過 64 先 SHA-256 成 32 再補（RFC 2104 §2） |
| `ipad`、`opad` | inner pad、outer pad 的縮寫；`0x36`、`0x5C` 各重複 64 次，與 K' 逐 byte XOR，得到內外兩把不同的子鑰匙。它們不負責補長度 |
| SHA-256 padding | 輸入尾端補 `0x80`、補 0、再補 8 bytes 長度，湊成 64 的倍數；內外層各做一次。1 位元的 1 是「資料到此結束」的記號；原文是整數個 byte，所以它從下一個 byte 最左邊開始，加 7 個 0 湊成 `1000 0000` ＝ `0x80`（十進位 128）。例：`abc` 補成 `61 62 63 80 00…00 18`，`18`（16 進位）＝ 24 位元的長度 |

- 64B ＝ 區塊大小（`K'`、`k_in`、`k_out`）；32B ＝ 輸出長度（`inner`、HMAC）；輸入長度不限。JWT 要求 secret 至少 32 bytes（RFC 7518 §3.2）
- XOR 例：`0x64`（字母 d）⊕ `0x36` ＝ `0110 0100` ⊕ `0011 0110` ＝ `0101 0010` ＝ `0x52`（字母 R）。`0x` 是 16 進位前綴，64、36、52 都是「一個 byte 的值」，不是 bytes 數
- 數字（secret 35B、message 83B，本機實測）：83 ＝ 20 + 1 + 62（header、`.`、payload 的 Base64url）；147 ＝ 64 + 83，補 9B 進位成 192B；96 ＝ 64 + 32，進位成 128B。35 只是測試字串的長度，HS256 的 secret 是原始位元組，沒有 DER
- 先內層、後外層：外層的輸入要用到 inner。要兩層是為了擋長度延伸攻擊（只做 `SHA-256(secret ‖ message)`，知道雜湊值就能接資料）
- JWT 的 message 是簽章輸入：`base64url(header) + "." + base64url(payload)` 的 ASCII 文字（RFC 7515 §2 定義、§5.1 使用）
- 一步一步看長度的互動動畫（與瀏覽器內建 HMAC 比對）：[[4-jwt-signing-algorithms-and-access-refresh-flow-互動版#hmac-data-flow]]
- 來源：[RFC 2104](https://www.rfc-editor.org/rfc/rfc2104)（1997 年 2 月；ipad／opad、金鑰補齊；未提 SHA-256，區塊 64B 與輸出 32B 依 FIPS 180-4）、[RFC 7518 §3.2](https://www.rfc-editor.org/rfc/rfc7518)（2015 年 5 月）、[RFC 7515](https://www.rfc-editor.org/rfc/rfc7515)（2015 年 5 月；§5.1 原文未逐字讀到），2026-11-21 以程式實測對照；RFC 2104、7518 已分別被 RFC 6151、RFC 9864 更新，未讀更新內容

### JWT 三段的編碼規則
- JWT 三段 header、payload、signature 一律 Base64url 編碼，強制（MUST）。出處是 RFC 7515 §7.1 與 RFC 7519 §1，都在 2015 年 5 月發布。Base64url 編碼本身定義在 RFC 4648 §5（2006 年 10 月）。
- signature 是 32 bytes 二進位（HS256），也要 Base64url 編碼才能放進 token。RFC 7797（2016 年 2 月）的 b64:false 只豁免一般 JWS 的 payload，JWT 不得使用。
- 互動版可點三個色塊看編碼前後，也有發行者與接收者的對稱圖：[[4-jwt-signing-algorithms-and-access-refresh-flow-互動版#jwt-shape]]、[[4-jwt-signing-algorithms-and-access-refresh-flow-互動版#issuer-receiver]]

### JWT 與 JWS 的關係（文氏圖在互動版）

一句話：**JWS 是信封，JWT 是信封裡的內容規格。**

| | 只有 JWS 才有 | JWT 借用 JWS 的 | 只有 JWT 才有 |
|---|---|---|---|
| 寫法 | JSON Serialization，可蓋多個簽章 | Compact 三段 header.payload.signature | 只能用 Compact |
| 內容 | payload 可以是任何位元組 | payload 受簽章保護 | payload 必須是 claims JSON 物件 |
| 編碼 | 可用 b64:false、detached payload | 每段 Base64url | 不得用 b64:false |

- **JWT 沒有 JWS 的全部特性**，它只借 Compact 那一種寫法。
- 借來的部分完全一樣：HS256 的 JWT 給任何 JWS 函式庫驗章都會通過。
- **JWT 是「JSON-based」，但整顆 token 不是 JSON。**header 和 claims 是 JSON，各自 Base64url 編碼後用點串成一行，這叫 Compact。整顆用 JSON 物件表示的是 JSON Serialization，JWT 不用。
- 規格現況（2026-11）：RFC 7519 是現行標準，被 RFC 7797、RFC 8725 updated（補充），沒有被 obsoleted（取代）。RFC 8725 是安全最佳實務，正由草案 draft-ietf-oauth-rfc8725bis 修訂中。
- 文氏圖與點擊單字解釋：[[4-jwt-signing-algorithms-and-access-refresh-flow-互動版#jwt-jws-venn]]

### claims 和 payload（酬載）差在哪

RFC 7519 第 1 節：「The claims in a JWT are encoded as a JSON object that is used as the payload of a JWS structure or as the plaintext of a JWE structure.」

所以這邊的編碼其實並非位元組到字元，只是換一個格式他就叫他encode
為何他算是JWE 的plaintext
然後在JWS它就叫做payload

- **JWT 的 claims 先寫成一個 JSON 物件，這個物件再拿去當 JWS 的 payload。**
- payload 是 JWS 的用語，指「信封裡那一段」，不管裝什麼。
	- 記憶提示：pay＋load＝卡車上真正收錢的貨。
- claims 是 JWT 的用語，指「一條條對使用者的陳述」，例如 sub、exp。
	- 記憶提示：claim＝「我宣稱」，這張票宣稱持有人是 42 號。
- 用語不同是因為兩層規格。換成 JWE 外殼時，JWE 改叫 plaintext，JWT 仍叫 claims。
- 來源：[RFC 7519 §1](https://www.rfc-editor.org/rfc/rfc7519#section-1)、[RFC 7515 §7](https://www.rfc-editor.org/rfc/rfc7515#section-7)、[RFC 7797](https://www.rfc-editor.org/rfc/rfc7797.html)，2026-11-16 查證。

### b64:false 只影響 payload（RFC 7797）

| | 一般 JWS | `b64: false` |
|---|---|---|
| header | Base64url 編碼 | Base64url 編碼（不變） |
| payload | Base64url 編碼 | **不編碼，直接放原文** |
| signature | Base64url 編碼 | Base64url 編碼（不變） |

- `b64` 的意思是「payload 要不要做 base64」，所以只影響 payload。
- header 一定要編碼，因為 `b64: false` 這個設定本身就寫在 header 裡，而且受到簽章保護。
- signature 一律編碼，因為它是二進位資料（以 HS256 為例是 32 bytes），不編碼就放不進文字格式的 token。
    HS256 的簽章就是 HMAC-SHA256 的輸出，SHA-256 輸出 256 bits＝32 bytes（[RFC 7518 §3.2](https://www.rfc-editor.org/rfc/rfc7518#section-3.2)、[FIPS 180-4](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)）。RS256 用 2048-bit 金鑰時是 256 bytes，ES256 是 64 bytes。
- JWT 不能用這個選項，它只開放給一般 JWS（RFC 7797 更新了 RFC 7519）。

白話：用 secret 把 header 和 payload 一起算出一段驗證碼，接在 token 的最後面當第 3 段。
妳問：那為什麼又說「payload 加上了防竄改的簽名」？
那是口語上的簡化說法，意思是「token 在 payload 後面多接了一段簽章，這段簽章保護 payload」，而不是把簽章塞進 payload 裡。payload 本身還是原本的明文，只做了 Base64url 編碼。

JWS 允許不編碼，主要是為了支援：
- 分離式簽章（detached payload）
- 傳輸效率

## 二、嚴謹性排序（高到低）

依「金鑰外洩面與部署風險」排：

1. ECDSA（ES256）／EdDSA
2. RSA（RS256 / PS256）
3. HMAC（HS256）

| 比較點 | ECDSA | RSA | HMAC |
|---|---|---|---|
| 驗證端能否偽造 | 不能 | 不能 | 能（驗證 = 持有 secret） |
| 金鑰洩漏範圍 | 只有簽發端 | 只有簽發端 | 所有驗證端 |
| 同等強度金鑰長度 | 256 bit ≈ RSA 3072 | 2048 / 3072 bit | 256 bit 隨機值 |
| token 大小 | 小（約 64 bytes 簽章） | 大（256 bytes 簽章） | 小（32 bytes） |
| 簽發速度 | 快 | 慢 | 最快 |
| 常見陷阱 | nonce 重複會洩漏私鑰；簽章格式是 r‖s 不是 DER | 小金鑰（< 2048）；PKCS#1 v1.5 實作瑕疵歷史 | secret 太短或寫死在 repo |

- 排序不代表演算法本身可被破解：256 bit 隨機 secret 的 HS256 在現實中無法暴力破解
- ECDSA 與 RSA 在同等強度下安全性相當，ECDSA 較省資源，RSA 相容性最廣
- 排序反映的是「金鑰管理模型」，不是數學強度

## 三、為什麼 next-one 用 HS256

- 簽發與驗證都在同一個 Next.js 應用內，只有一方持有 secret
- 沒有第三方、其他微服務需要獨立驗證 token
- 簽與驗速度最快，token 最短，cookie 體積小
- `jose` 用 `TextEncoder` 就能產 key，不用管 PEM / JWKS

### 何時換成非對稱

- 多個服務要驗證同一種 token（微服務、API gateway）
- 第三方要驗證你簽的 token（對外提供 JWKS：`/.well-known/jwks.json`）
- 想讓「驗證端被攻破」不等於「能偽造 token」
- 需要 key rotation 並讓驗證端自動抓新公鑰（`kid` + JWKS）

## 四、驗證時為何要指定 `algorithms: ['HS256']`

- RFC 8725 §2.1 兩種攻擊：攻擊者把 alg 改成 "none"，或把 RS256 改成 HS256 並拿 RSA 公鑰當 HMAC secret（CVE-2015-9235，jsonwebtoken 4.2.2 以前）。用公鑰當 HMAC secret 驗章是漏洞，不是功能。
- RFC 8725 §2.2：HS256 用人記得住的密碼當 secret，拿到 token 就能離線暴力猜。secret 要用密碼學亂數產生 32 bytes。
- 256 bits 是 SHA-256 的輸出長度，2048 bits 是 RSA 金鑰長度，單位相同、量的東西不同。詳見 [[4-jwt-signing-algorithms-and-access-refresh-flow-互動版#bits-256-vs-2048]]

- 擋 `alg: none`：攻擊者把 header 改成 `none`、拿掉簽章
- 擋演算法混淆：把 `RS256` 改成 `HS256`，用公開的公鑰當 HMAC secret 簽章
- 驗證端以自己設定的演算法為準，不信 token header 自報的 `alg`

## 五、HS256 secret 要求

- RFC 7518 §3.2：金鑰長度 ≥ 雜湊輸出長度（HS256 = 256 bit / 32 bytes）
- 用 CSPRNG 產生：`openssl rand -base64 32`
- 放環境變數，不進 repo；沒設就啟動失敗
- 換 secret = 所有已簽發 token 立刻失效

---

## 六、Access Token 與 Refresh Token 流程

### 角色

| | Access Token | Refresh Token |
|---|---|---|
| 用途 | 每次 API 請求證明身分 | 只用來換新的 Access Token |
| 格式 | JWT（HS256） | 隨機不透明字串（32 bytes），不是 JWT |
| 效期 | 15 分鐘 | 7～30 天 |
| 儲存（瀏覽器） | httpOnly Cookie `ACCESS_TOKEN` | httpOnly Cookie `REFRESH_TOKEN` |
| Cookie path | `/` | `/api/auth/refresh`（只在換 token 時才送出） |
| 儲存（伺服器） | 不存（無狀態） | DB 只存 SHA-256 雜湊，不存明文 |
| 可否撤銷 | 否，等過期 | 是，改 DB 狀態 |

### 資料表

```prisma
model RefreshToken {
  id          String    @id @default(uuid()) @db.Uuid
  user_id     String    @db.Uuid
  token_hash  String    @unique
  family_id   String    @db.Uuid
  expires_at  DateTime
  revoked_at  DateTime?
  replaced_by String?   @db.Uuid
  user_agent  String?
  created_at  DateTime  @default(now())

  user User @relation(fields: [user_id], references: [user_id], onDelete: Cascade)

  @@index([user_id])
  @@index([family_id])
}
```

- `family_id`：同一次登入換出的所有 refresh token 同一家族
- `replaced_by`：旋轉後指向新 token，用來偵測舊 token 被重複使用

### 流程圖 如何建立一個基本的session跟cookie

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant A as API Route
  participant R as /api/auth/refresh
  participant D as DB

  B->>A: POST /api/auth/local/login
  A->>D: 建 refresh token（存雜湊、新 family）
  A-->>B: Set-Cookie ACCESS_TOKEN（15m）、REFRESH_TOKEN（30d）

  B->>A: GET /api/xxx（帶 ACCESS_TOKEN）
  A-->>B: 200

  Note over B,A: 15 分鐘後 Access Token 過期
  B->>A: GET /api/xxx
  A-->>B: 401
  B->>R: POST /api/auth/refresh（帶 REFRESH_TOKEN）
  R->>D: 以雜湊查詢
  alt 有效且未使用
    R->>D: 舊的標記 revoked、插入新的
    R-->>B: Set-Cookie 新 ACCESS_TOKEN、新 REFRESH_TOKEN
    B->>A: 重試 GET /api/xxx
    A-->>B: 200
  else 已被使用過（疑似被偷）
    R->>D: 整個 family 全部 revoke
    R-->>B: 401 + 清除 cookie
    B->>B: 導向登入頁
  else 不存在或已過期
    R-->>B: 401 + 清除 cookie
    B->>B: 導向登入頁
  end
```

### Refresh 端點邏輯

1. 讀 `REFRESH_TOKEN` cookie，沒有 → 401
2. `sha256(token)` 查 DB，找不到 → 401
3. `expires_at < now` → 401
4. `revoked_at` 有值 → 重複使用偵測：把同 `family_id` 全部 revoke，回 401
5. 通過：舊的寫 `revoked_at` 與 `replaced_by`，產生新的（同 `family_id`）
6. 簽新 Access Token，兩個 cookie 一起 `Set-Cookie`
7. 回 200

### 登出

- 把該 refresh token 所屬 family 全部 revoke
- 兩個 cookie 都刪除
- 效果：被偷的 Access Token 最多再活 15 分鐘（目前純 JWT 是 3 天），被偷的 Refresh Token 立刻失效

## jose 套件 API 詳解(next-one 實際用的)

> jose 是維護中的 JWT／JWS／JWE 函式庫，Edge runtime 也能跑。實際原始碼在 `node_modules/jose/dist/node/cjs/`。
> 找檔法：`node -e "console.log(require.resolve('jose'))"`，或看 `node_modules/jose/package.json` 的 `exports`。

### SignJWT —— 簽章、產生 JWT

原始碼：`node_modules/jose/dist/node/cjs/jwt/sign.js`(繼承 `ProduceJWT`)。

```js
const token = await new SignJWT(payload)      // payload：要放進 token 的物件,如 { userId }
  .setProtectedHeader({ alg: 'HS256' })       // 設 header,必填 alg
  .setIssuedAt()                              // 加 iat(簽發時間)
  .setExpirationTime('7d')                    // 加 exp(過期)
  .sign(key);                                 // 用金鑰簽章,回傳字串 token
```
白話：它是**建造者模式(builder)**，一路 `.setXxx()` 設定、最後 `.sign()` 產出。各方法收什麼：

a. `new SignJWT(payload)`：收一個**物件**當 payload(放進 token 的資料)。
b. `.setProtectedHeader({ alg })`：設定 header,**`alg` 必填**(如 `HS256`);回傳 this 所以可以鏈。
c. `.setIssuedAt(iat?)`：設 `iat`，不給參數就用現在時間。
d. `.setExpirationTime(exp)`：設 `exp`，收**數字(秒)或字串**(`'7d'`、`'2h'`、`'30m'`)。
e. `.setNotBefore()` / `.setSubject()` / `.setIssuer()` / `.setAudience()`：設 `nbf` / `sub` / `iss` / `aud`(選用)。
f. `.sign(key, options?)`：收**金鑰**，回傳 `Promise<string>`(compact JWS 字串)。HS256 的 key 是 `new TextEncoder().encode(secret)` 產的 `Uint8Array`。

> 原始碼裡有一段檢查：若 header 設了 `crit:['b64']` 且 `b64:false`，直接丟錯 `JWTs MUST NOT use unencoded payload`——呼應前面 RFC 7797,**JWT 規定不准用未編碼 payload**。

### jwtVerify —— 驗章、檢查 JWT

原始碼：`.../jwt/verify.js`。

```js
const { payload, protectedHeader } = await jwtVerify(token, key, {
  algorithms: ['HS256'],   // 白名單：只接受 HS256,擋掉 alg 混淆與 alg:none 攻擊
});
```
白話：它**不是建造者**，是一個直接呼叫的函式，收三個參數：

a. `token`：要驗的 JWT 字串。
b. `key`：驗章金鑰(HS256 跟簽章同一把 secret)。
c. `options`(選用但建議設):`algorithms`(**強烈建議的白名單**)、`issuer`、`audience`、`clockTolerance`(容許時鐘誤差秒數)等。

回傳：`{ payload, protectedHeader }`。**驗章失敗(簽章不符、過期、alg 不在白名單)會丟例外**，所以要 `try/catch`。
注意：jwtVerify 做的是**驗簽章 ＋ 檢查 exp／nbf**,**不是解密**(payload 本來就讀得到)。

> [!note] 簽章怎麼保護 payload
> 整個 token 的保護力，來自別人無法複製出正確的 signature。
> 	signature 是伺服器用 secret 對 header 與 payload 算出來的。secret 本身不在 signature 裡，也無法從 signature 反推回 secret。
> payload 其實是裸的：只做 Base64url 編碼，任何人都看得到內容，只是改了就會被發現。

### EncryptJWT／jwtDecrypt —— 真的加密(JWE)

若要連內容都看不到，用這組(對應下面 AES-256-GCM):

```js
const token = await new EncryptJWT(payload)
  .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })  // dir=直接用對稱金鑰；A256GCM=AES-256-GCM
  .encrypt(key);                                        // key 需 32 bytes
const { payload } = await jwtDecrypt(token, key);       // 要金鑰才解得回來
```
白話：`EncryptJWT().encrypt()` 產出的是**加密的 JWE**,payload 被藏起來;`jwtDecrypt` 才解得回。你專案的 iron-session 走的就是這種「加密」路線(不是 SignJWT 那種簽章)。

## AES-256-GCM 是什麼

a. **AES ＝ Advanced Encryption Standard(進階加密標準)**，目前最通用的**對稱**加密演算法。
b. **是對稱，不是非對稱**：加密、解密用**同一把金鑰**。(非對稱是 RSA、ECDSA 那種公私鑰一對。)
c. **256**：金鑰長度 256 位元。
d. **GCM ＝ Galois／Counter Mode**：一種 **AEAD(Authenticated Encryption with Associated Data，帶認證的加密)** 模式——一次做到**加密(藏資料)＋ 完整性驗證(防竄改)**兩件事，不用再外掛 HMAC。
e. 快：現代 CPU 有 **AES-NI(AES New Instructions)** 硬體指令直接加速。
f. 用在：JWE(上面 `enc: 'A256GCM'`)。iron-session 用的是另一組：**AES-256-CBC 加密＋HMAC-SHA256 簽章**，兩步合起來達到跟 GCM 一樣的效果。
    JWS／JWE／iron 三種格式的並排圖在互動版 HTML 第 5 節。
g. 📖 來源：[NIST AES(FIPS 197)](https://csrc.nist.gov/pubs/fips/197/final)、[RFC 7518 — JWA(定義 A256GCM 等 `enc`)](https://datatracker.ietf.org/doc/html/rfc7518)。

### 前端
（Next.js 實作要點）

- `cookies().set` 只能在 Route Handler 與 Server Action 內使用，Server Component 渲染時不行 → refresh 必須是 Route Handler
- 在 `services/rest-client/use-fetcher.js` 的 fetch 包一層：收到 401 → 呼叫一次 refresh → 重試原請求
- 同時多個請求都 401 時，共用同一個 in-flight Promise，只打一次 refresh（否則旋轉會讓第二次請求被判重複使用）
- refresh 失敗 → 清狀態、導向登入頁
- middleware 跑在 Edge，Prisma 預設不能直接用，refresh 不要放 middleware
#### document.cookie = newCookie;
設定cookie的方式，設定一個cookie內容是"test_user=abby; path=/;
newCookie是一個鍵值對型是的字符串。用這個方法一次只能對一個cookie進行設置或更新
再console.log(document.cookie)
#### allCookies = document.cookie
想要看到目前網頁所有的cookie，算是把目前的cookies都存到allCookies identifier中。然後印出
```
const allCookies = document.cookie;
console.log(allCookies)
```

### Cookie 設定

| Cookie | httpOnly | secure | sameSite | path | maxAge |
|---|---|---|---|---|---|
| ACCESS_TOKEN | true | production 時 true | lax | `/` | 15 分鐘 |
| REFRESH_TOKEN | true | production 時 true | strict | `/api/auth/refresh` | 30 天 |

### 實作清單（next-one）

- [ ] `lib/jwt-session.js`：Access 預設效期改 15m；`secure` 改看 `NODE_ENV`；移除 `updateSession`
- [ ] `prisma/schema.prisma`：新增 `RefreshToken`，跑 migration
- [ ] `lib/refresh-token.js`：產生、雜湊、旋轉、revoke family
- [ ] `app/(api)/api/auth/refresh/route.js`：新增
- [ ] `auth/local/login`、`auth/google/login`、`auth/line/callback`：登入後同時發兩個 token
- [ ] `auth/local/logout`、`auth/line/logout`、`api/logout`：revoke + 刪 cookie
- [ ] `services/rest-client/use-fetcher.js`：401 攔截 + 單一 in-flight refresh
- [ ] 定期清理 `expires_at` 過期的列（cron 或登入時順手清）

## 未查證

- Google / LINE 登入路由目前各自如何設 cookie
- `use-auth.js` 與 `use-user.js` 對 401 的現有處理
