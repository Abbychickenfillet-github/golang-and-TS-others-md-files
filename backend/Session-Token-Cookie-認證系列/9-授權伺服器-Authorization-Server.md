---
title: 授權伺服器 Authorization Server
type: note
tags: [auth, oauth, authorization-server, next-one]
updated: 2026-12-01
---

# 授權伺服器 Authorization Server

互動版（主檔，含流程圖與自我測驗）：[[9-授權伺服器-Authorization-Server-互動版]]

| 重點 | 一句話 |
|---|---|
| 定義 | 在驗證使用者並取得授權之後，才向 Client 發出 access token 的伺服器（RFC 6749 §1.1） |
| next-one 的 LINE 登入 | LINE 是授權伺服器，next-one 後端是 Client |
| next-one 自己有嗎 | 功能上有自家的 token 發行者（/api/auth/*），標準上不是授權伺服器：沒有 Client 註冊、授權端點與同意畫面 |

相關：[[7-OAuth2-四角色-權杖-授權流程]]、[[5-Refresh-Token與Token-Endpoint-雙Token機制與JWT關係]]、[[15-憑證-簽章-權限三詞辨析]]
