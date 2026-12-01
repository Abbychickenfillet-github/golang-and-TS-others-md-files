---
title: useState 初始值（initUserData）與 useState vs querySelector
type: topic-note
source: Gemini
tags: [gemini, react, useState, useEffect]
sources:
  - https://gemini.google.com/app/40ac5c9e8c4ff73a
updated: 2026-11-23
---

# useState 初始值（initUserData）與 useState vs querySelector

使用者貼出 auth 狀態與 useEffect，追問 userData 與 initUserData 的關係，以及 useState 是否取代 querySelector。

本篇重點 a–d，共 4 個。

## 重點整理

### (a) initUserData 只是初始化的範本，不是 userData 的屬性

`useState({ isAuth:false, userData: initUserData, isLoading:true })` 執行時，**userData 的值就是 initUserData 物件本身（同一個參考）**。
之後直接讀 `auth.userData.user_id`、`auth.userData.name`，不存在 `auth.userData.initUserData` 這個屬性（讀了會是 undefined）。
比喻：initUserData 是設計圖，auth.userData 是依圖做出來的實體。

### (b) useEffect 依賴 [auth.isAuth, auth.userData?.user_id] 的觸發邏輯

`?.`（optional chaining，可選串聯）讓 userData 為 null/undefined 時不報錯。
登入成功後 isAuth 變 true、user_id 變成大於 0 的值，依賴改變使 effect 重跑，條件成立才 `fetch` 收藏 API。
`finally { setLoading(false) }` 無論成功失敗都停止 loading。

### (c) useState 不是 document.querySelector 的替代品

`document.querySelector`（原生 DOM API）：找到節點並直接改它。
`useState`（React Hook）：保存會影響畫面的資料，**改狀態 → React 重新 render → 畫面自動更新（UI = f(state)）**。
接近 querySelector 的 React 概念是 `useRef`（綁 DOM 節點或存不觸發重繪的值）。

### (d) 三者對照表

| | useState | querySelector | useRef |
|---|---|---|---|
| 屬於 | React Hook | 瀏覽器 DOM API | React Hook |
| 用途 | 存影響畫面的狀態 | 查詢並操作 DOM | 存跨 render 的值或 DOM 參考 |
| 改值會重繪 | 會 | 否 | 否 |

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| React 官方文件 useState | https://react.dev/reference/react/useState | Gemini 回答未附出處，需自行核對 |
| MDN querySelector | https://developer.mozilla.org/zh-TW/docs/Web/API/Document/querySelector | 未查證，補充連結 |
| Gemini 對話原文 | https://gemini.google.com/app/40ac5c9e8c4ff73a | 整理於 2026-11-23 |
