---
title: X.509 憑證實例 — 從 github.com 的憑證檢視讀懂 CA、憑證鏈與 DV／OV／EV
type: topic-note
source: github.com 憑證檢視截圖、本機 TLS 連線實測、官方文件
tags: [tls, x509, ca, 憑證鏈, dv-ov-ev, cloudflare, github, backend]
sources:
  - https://www.sectigo.com/knowledge-base/detail/Access-New-Sectigo-Certificate-Chain
  - https://www.sectigo.com/blog/dv-ov-ev-ssl-certificates
  - https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/
  - https://letsencrypt.org/docs/faq/
  - https://www.rfc-editor.org/rfc/rfc5280
updated: 2026-11-30
charset: utf-8
---

# X.509 憑證實例 — 從 github.com 的憑證檢視讀懂 CA、憑證鏈與 DV／OV／EV

> 內容以同資料夾的互動版 HTML 為主：`X509憑證實例-GitHub憑證鏈與DV-OV-EV-互動版.html`（含標註截圖、憑證鏈圖、本機實測程式、自我測驗）。這份 md 只放索引與短答。

![[學習資安_憑證檢視者_github.com標註_2026-11-30.png]]

## 七個問題的短答

| 問題 | 短答 |
| --- | --- |
| CA 是什麼的縮寫 | Certificate Authority（憑證授權單位），不是 Authentication。根憑證名字常寫 Certification Authority，意思相同 |
| DV 是什麼 | Domain Validation。CA 只確認申請人控制那個網域，不查組織，所以核發對象沒有組織（O）欄位。OV 多驗組織身分，EV 再更嚴格 |
| E36 是什麼 | Sectigo 這張中繼 CA 名字的一部分。E＝ECC 橢圓曲線金鑰（本機實測公鑰是 EC prime256v1）；36 是 Sectigo 的編號，與根憑證 E46 成對，命名由來未查證 |
| Sectigo 的任務 | 簽發網站身分憑證是對的；但憑證本身不加密，加密是 TLS 做的。是否也賣程式碼簽章或 S/MIME 憑證未查證 |
| 經過 Cloudflare 就有 X.509 嗎 | 不一定。Off 模式全程明文；Flexible 模式 Cloudflare 到源站是 HTTP；Full 與 Full (strict) 才用 HTTPS |
| CA 賺錢嗎 | Sectigo 是商業 CA，官網賣憑證（價格以官網為準）。Let's Encrypt 是非營利組織 ISRG 營運，憑證免費 |
| 有 https 就有 X.509 嗎 | 瀏覽器的 HTTPS 伺服器一定要出示。但有憑證不等於被信任：自簽、過期、網域不符都會被擋 |

## 本機實測（2026-11-30）

github.com 的憑證鏈共四層：葉憑證 `github.com` → 中繼 `Sectigo Public Server Authentication CA DV E36` → 根 `Sectigo Public Server Authentication Root E46` → `USERTrust ECC Certification Authority`。葉憑證 SHA-256 指紋 `7DC4D85C…2776`，與截圖相同，有效期間 90 天。

## 關聯筆記

- [[DNS查詢-TCP與TLS握手RTT-邊緣節點與網頁效能]] 的「七之一」：X.509 與 CA 在 TLS 握手裡的位置。
- [[3-Session與JWT-有狀態與無狀態驗證-過期機制與Base64url]]：憑證裡的欄位結構（`tbsCertificate`、issuer、subject、SPKI）。
- [[SonarLint憑證警告-CaptivePortal攔截與MITM誤判]]：自簽憑證與企業內部 CA。
- [[cloudflared日誌-ICMP-Proxy與IPv6-Link-Local位址與根憑證]]：程式讀不到系統根憑證的警告。
- [[2-Cookie隔離邊界與跨站請求安全-Origin-SameSite-CSRF-Token與Bearer]]：`Secure` cookie 只在 https 送出。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
| --- | --- | --- |
| Sectigo 新憑證鏈說明 | https://www.sectigo.com/knowledge-base/detail/Access-New-Sectigo-Certificate-Chain | 頁面未標日期，查證於 2026-11-30 |
| Sectigo：DV、OV、EV | https://www.sectigo.com/blog/dv-ov-ev-ssl-certificates | 廠商文件，查證於 2026-11-30 |
| Cloudflare：加密模式 | https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/ | 頁面未標日期，查證於 2026-11-30 |
| Let's Encrypt FAQ | https://letsencrypt.org/docs/faq/ | 查證於 2026-11-30 |
| RFC 5280 | https://www.rfc-editor.org/rfc/rfc5280 | 2008 年 5 月，Proposed Standard，之後有多份更新，查證於 2026-11-30 |

完整來源表（含 DigiCert、SSL.com、Cloudflare 其他頁面、Sectigo 價格頁、本機實測方式）見互動版 HTML 文末。
