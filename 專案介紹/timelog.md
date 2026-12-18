---
title: "timelog"
---

# TimeLog 登入註冊：面試講解

目前只整理登入，註冊尚未整理。zod、bcrypt、JWT、cookie 見 [[登入功能-面試講解]]。

## a. 30 秒版：按下登入之後

前端從表單取出兩個字串，交給 hook。hook 組成物件，由 axios 以 JSON `POST` 出去。Next.js 建立 `request` 交給 Route Handler。route 用 `request.json()` 讀出物件，再交給 service 驗證。

## b. 傳遞流程

```text
page.js       formData.get('email')     只拿出「值」
              login(值1, 值2)            這是 use-auth.js 的 login
use-auth.js   { email, password }       送出的 key 在這裡命名
axios         轉成 JSON 字串
      ───────── HTTP POST ─────────
Next.js       建立 request，呼叫 POST(request)
route.js      body = await request.json()
              login(body)               這是 auth.service.js 的 login，另一個函式
```

axios 把物件轉成 JSON，Next.js 把收到的請求包成 request。解析回物件要靠你寫的 await request.json()。

## c. 面試追問

| 問題 | 回答 |
|---|---|
| `request` 一定來自前端的 `await login` 嗎 | **不一定。** 任何能對這個網址發 POST 的程式都會產生一個 `request`，所以後端要用 `loginSchema` 再驗一次 |
| `formData` 會自動變成 `request` 嗎 | 不會。`formData` 沒有送出去，只有兩個字串往下傳 |
| 送到後端的 `email` 這個名字在哪決定 | `use-auth.js`，不是 `page.js` |
| 兩個 `login` 是同一個嗎 | 不是。`page.js` 呼叫 hook 的 `login`，`route.js` 呼叫 service 的 `login` |
| `request` 的型別是什麼 | [`NextRequest`](https://nextjs.org/docs/app/api-reference/file-conventions/route)，延伸自 Web 的 `Request` |

## d. 三個名字各在哪裡決定

| 名字 | 位置 | 作用 |
|---|---|---|
| `formData` 裡的 `email` | `app/user/login/page.js` 的 `<input name="email">` | 讓 `.get('email')` 找得到值 |
| 送到後端的 `email` | `hooks/use-auth.js` 的 `{ email, password }` | [簡寫屬性](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Object_initializer)用變數名當 key |
| `request` | `route.js` 的 `POST(request)` | 函式自己取的參數名 |

`page.js` 到 hook 靠**位置**對應：`login(值1, 值2)` 順序寫反，密碼會掛到 `email` 上。

## e. 實測與已知缺口

不經過登入頁，直接用 curl 打 `POST /api/auth/local/login`（本機，假帳密）：

| body | HTTP | 回應或 log |
|---|---|---|
| JSON：`email`、`password`（帳號不存在） | 401 | 會員不存在 |
| JSON：`mail`、`pwd` | 400 | 參數資料類型不正確 |
| `application/x-www-form-urlencoded` | 500 | `SyntaxError: ... is not valid JSON` |

面試講法：body 不是 JSON 時，[`request.json()`](https://developer.mozilla.org/en-US/docs/Web/API/Request/json) 丟出 `SyntaxError`，route 沒有接住，所以回 500。應該接住後回 400。尚未修。

![[登入-MDN-Request-json-2026-12-07.png]]

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| Route Handler 的 `request` | [Next.js route.js](https://nextjs.org/docs/app/api-reference/file-conventions/route) | 頁面 lastUpdated 2026-12-01；查證 2026-12-07 |
| `Request.json()` | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Request/json) | 最後修改 2025-11-07；查證 2026-12-07 |
| 簡寫屬性 | [MDN Object initializer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Object_initializer) | 最後修改 2026-11-23；查證 2026-12-07 |
| 程式位置與實測 | `next-one-main`，`fix/login-http-status` 分支（有未 commit 的修改） | 2026-12-07 |
