---
title: OAuth 2.0 — 四角色、權杖、授權流程
type: note
tags: [auth, oauth, token, refresh-token, scope, grant-types]
updated: 2026-11-21
---

# OAuth 2.0 — 四角色、權杖、授權流程

> 對照：[[5-Refresh-Token與Token-Endpoint-雙Token機制與JWT關係]]、[[13-OAuth與RESTful-Firebase登入-彈窗vs重定向]]
> 套用到 Google 登入：[[8-Google登入-Firebase與OAuth差異-CLI-next-one決策]]

## 1. 定義

1. OAuth 2.0 是開放授權標準協定。
2. 第三方應用程式取得使用者同意後，用權杖（Token）存取受保護的資源，不必拿到使用者的帳號與密碼。
3. 它處理的是**授權（Authorization）**，不是**身分驗證（Authentication）**。

## 2. 四個核心角色

| 角色 | 說明 | 在 next-one 的對應 |
|---|---|---|
| Resource Owner（資源擁有者） | 通常是使用者，擁有受保護的資料並決定是否授權 | 使用網站的人 |
| Client（用戶端） | 要求存取資源的應用程式（網站、App、後端服務） | next-one 的後端：LINE 登入時，向 LINE 權杖端點 POST 的是後端，不是瀏覽器（見 [[9-授權伺服器-Authorization-Server-互動版]]） |
| Authorization Server（授權伺服器） | 驗證身分、取得使用者同意、核發權杖 | Google 登入與同意畫面 |
| Resource Server（資源伺服器） | 儲存並保護資源，驗證 access token 後提供資料 | Google Calendar API |

上表「在 next-one 的對應」指 Google 登入與 Calendar 授權。LINE 登入同理（LINE 是授權伺服器）；next-one 自己的 `/api/auth/*` 是自家的 token 發行者，不是標準授權伺服器。授權伺服器的完整介紹見 [[9-授權伺服器-Authorization-Server-互動版]]。

## 3. 關鍵權杖與概念

| 名稱 | 說明 |
|---|---|
| Access Token（存取權杖） | 呼叫 API 時攜帶的憑證，有效期短，有權限範圍 |
| Refresh Token（更新權杖） | 效期較長，access token 過期時用它換新的 |
| Scope（授權範圍） | 限制應用程式可存取的資料或操作權限 |

## 4. 授權流程（Grant Types）

| 流程 | 適用 | 現況 |
|---|---|---|
| Authorization Code（授權碼，建議搭配 PKCE） | 網頁後端、SPA、原生 App，透過授權碼在後端或安全流程中交換權杖 | 最主流且安全，next-one 用這個 |
| Client Credentials（用戶端憑證） | 機器對機器（M2M）、後端服務互動，不涉及個別使用者 | 現行 |
| Device Authorization（裝置授權） | 電視、機上盒等輸入受限的裝置 | 現行 |
| Implicit | 舊的前端流程 | 安全性較弱，現代實作不建議 |
| Resource Owner Password Credentials | 直接把帳密交給 Client | 安全性較弱，現代實作不建議 |

> 🔁 複習：授權碼流程有兩次瀏覽器跳轉——Client 把瀏覽器導到授權伺服器、授權伺服器把瀏覽器導回 `redirect_uri`。兩次都是跨站請求，也都是頂層導航的 GET，所以雙方網站上 SameSite=Lax 的 cookie 都會被帶上，Strict 的 cookie 在這兩下都不帶。見 [[2-Cookie隔離邊界與跨站請求安全-Origin-SameSite-CSRF-Token與Bearer]] 第三節。

## 5. 授權與驗證的關係

1. OAuth 2.0 本身只回答「這個應用程式能存取什麼」。
2. 「使用者是誰」由建立在 OAuth 2.0 之上的 OpenID Connect（OIDC）提供，方式是多回傳一個 `id_token`。
3. 請求時 scope 含 `openid`，Google 就會同時回傳 `id_token`，登入與行事曆授權可以走同一條流程。

## 資料來源（查證時間 2026-11-21）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| OAuth 2.0 定義、角色、流程 | [維基百科：開放授權](https://zh.wikipedia.org/zh-tw/%E5%BC%80%E6%94%BE%E6%8E%88%E6%9D%83) | 中文維基 |
| OAuth 2.0 介紹 | [Auth0：What is OAuth 2.0](https://auth0.com/intro-to-iam/what-is-oauth-2) | 官方介紹 |
| 角色與各類流程差異 | [麥克的半路出家筆記](https://medium.com/%E9%BA%A5%E5%85%8B%E7%9A%84%E5%8D%8A%E8%B7%AF%E5%87%BA%E5%AE%B6%E7%AD%86%E8%A8%98/%E7%AD%86%E8%A8%98-%E8%AA%8D%E8%AD%98-oauth-2-0-%E4%B8%80%E6%AC%A1%E4%BA%86%E8%A7%A3%E5%90%84%E8%A7%92%E8%89%B2-%E5%90%84%E9%A1%9E%E5%9E%8B%E6%B5%81%E7%A8%8B%E7%9A%84%E5%B7%AE%E7%95%B0-c42da83a6015) | 第三方部落格 |
| 角色與流程 | [Technice：OAuth 2.0](https://www.technice.com.tw/experience/12520/) | 第三方文章 |
| 授權碼與 PKCE | [iThome 鐵人賽](https://ithelp.ithome.com.tw/m/articles/10291817) | 第三方文章 |
| Google 的 OAuth 2.0 | [Google for Developers：OAuth 2.0](https://developers.google.com/identity/protocols/oauth2?hl=zh-tw) | 官方文件 |
| 規範總覽 | [oauth.net/2](https://oauth.net/2/) | 官方網站 |

未查證：第 1 到 4 節整理自貼入的 AI 搜尋摘要與上列連結，沒有逐一對照原文；第 5 節 OIDC 的 `openid` scope 與 `id_token` 是額外補充。
