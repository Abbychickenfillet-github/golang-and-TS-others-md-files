---
title: "ref.current-e.target"
---

# ref.current 與 e.target 筆記

## 一、三兄弟對照表（最容易搞混）

| 名稱 | 白話 | 誰決定 |
|---|---|---|
| `ref.current` | 我手動綁的元素（例如選單本人） | 我（React） |
| `e.target` | 滑鼠真的戳到的最內層元素 | 瀏覽器 |
| `e.currentTarget` | 事件綁在誰身上（不管點到哪個子元素都不變） | 瀏覽器 |
所以事件流中這個e.target就是那個事件流的目標 。
內容那麼短我覺得很適合放在glossary.js


※ 範例：
```jsx
<div onClick={e => {
  e.target         // 點到哪個就是哪個（可能是子元素 <span>）
  e.currentTarget  // 永遠是 <div>（事件掛在這）
}}>
  <span>點我</span>
</div>
```

---

## 二、useRef 怎麼用

```jsx
const ref = useRef(null);     // ── 建立一個箱子 { current: null }

<div ref={ref} onClick={handleClick}>內容</div>
//     ↑ React 把這個 <div> 塞進箱子 → ref.current = <div>
```

### 為什麼用 const？
- `useRef` 回傳的是「箱子物件」 `{ current: ... }`
- 會變的是 **箱子裡面的 `.current`**，不是箱子本身
- 外層變數用 `const` 鎖死 → 避免手滑重新指派，React 抓不到

### ref 變數名可以自己取
```jsx
const menuRef  = useRef(null);   // 有多個 ref 時取有意義的名字
const inputRef = useRef(null);

<div   ref={menuRef} />
<input ref={inputRef} />
```
`ref={...}` 裡面放「你的變數名」，不一定要叫 `ref`。

---

## 三、經典用途：點擊外部關閉

```jsx
const menuRef = useRef(null);

useEffect(() => {
  const handleClick = (e) => {
    // ※ 重點：外部是「反推」出來的
    // ref.current = 選單裡面
    // !contains(e.target) = 點擊不在選單裡 → 就是外部
    if (menuRef.current && !menuRef.current.contains(e.target)) {
      setOpen(false);
    }
  };
  document.addEventListener('click', handleClick);   // ── 監聽整個頁面
  return () => document.removeEventListener('click', handleClick);
}, []);

return <div ref={menuRef}>選單內容</div>;
```

### 邏輯拆解
1. `ref.current` 綁在「選單本人」（裡面）
2. `ref.current.contains(e.target)` = 問「點擊位置在選單裡嗎？」
3. 加 `!` 反過來 = 「不在選單裡嗎？」
4. 不在裡面 = 就是外面 → 關掉

### 為什麼不直接標記「外部」？
- 全世界這麼多元素，一個一個綁不可能
- 所以用「白名單反推法」：只標記「內部」，剩下通通算「外部」
- **外部 = 全世界 − 內部**

---

## 四、React 味 vs Vanilla 味（混血寫法）

```js
if (ref.current && !ref.current.contains(e.target as Node)) {
//      ↑React包裝          ↑React包裝    ↑原生DOM方法 ↑原生DOM事件
//    (useRef)            (useRef)      (vanilla)    (vanilla)
}
```

- `ref` / `.current` → React 的包裝（useRef 專屬）
- `.contains()` → 原生 DOM 方法（所有元素都有）
- `e.target` → 原生 DOM 事件物件

※ React 的 ref 設計本意就是「讓你安全地拿到原生 DOM 元素，再用 vanilla API 操作它」。

---

## 五、類比記憶（攝影機比喻）

- **`ref.current`** = 自己裝好、對著沙發的攝影機 📹  
  → 固定不會亂跑，自己決定監視誰
- **`e.target`** = 觸發警報的那個東西 🚨  
  → 每次事件發生時瀏覽器告訴你「這次是誰」

兩個必須一起用才有意義：
- 只有 `ref.current` → 知道誰要被監視，但不知道使用者點哪
- 只有 `e.target` → 知道使用者點哪，但不知道比較對象

---

## 六、重點結論

1. `useRef` 用 `const` 宣告 —— 鎖住箱子本身，裡面的 `.current` 才是會變的
2. `ref={xxx}` 的 `xxx` 變數名自己取，`menuRef`、`inputRef` 更清楚
3. 「點擊外部關閉」的外部是靠 `!contains()` 反推，不需要也不可能直接標記外部
4. React 的 ref 拿到的仍是原生 DOM 元素，後續方法都用 vanilla 的

---

## 七、表單 onSubmit：`new FormData(e.target)` 與 `showLoader()`

來源：`app/user/login/page.js` 的 `handleSubmit`

```jsx
const handleSubmit = async (e) => {
  e.preventDefault()                    // ① 擋預設送出
  const formData = new FormData(e.target) // ② 打包表單
  showLoader()                          // ③ 顯示載入
  try { await login(...) } finally { hideLoader() }
}
<form onSubmit={handleSubmit}>
```

| 行 | 作用 | 不寫會怎樣 |
|---|---|---|
| `e.preventDefault()` | 擋掉瀏覽器預設送出 | 整頁重載（GET 帶參數），後面 JS 跑不到 |
| `e.target` | submit 事件發生在 `<form>`，所以就是這個表單 | — |
| `new FormData(form)` | 一次打包所有**有 `name` 屬性**的欄位 | 欄位沒 `name` 就讀不到；每欄各寫 state 很囉嗦 |
| `showLoader()` | `await login` 要等網路與資料庫，期間要有回饋 | 使用者以為沒點到，重複點擊送出兩次 |
| `finally { hideLoader() }` | 成功失敗都關掉 | 出錯時畫面永遠卡在載入 |

- `FormData()` 只吃 `<form>`。同一個函式若改掛在按鈕 `onClick`，`e.target` 可能是按鈕或裡面的 icon → `TypeError`
- 要「掛 handler 的那個元素」用 `e.currentTarget`；但它在**第一個 `await` 之後會變 `null`**，所以表單要在 `await` 之前讀完
- `showLoader()` 放在 `FormData` 之前或之後都行（FormData 不依賴 loader），這是慣例不是必須；真正必須的是：**`showLoader` 與 `hideLoader` 成對**

### FormData 是什麼（MDN，2026-11-23 讀）

| 重點 | 說明 |
|---|---|
| 本質 | 表單欄位 name / value 的 key/value 集合 |
| 能送給誰 | `fetch()`、`XMLHttpRequest.send()`、`navigator.sendBeacon()` |
| 送出格式 | 跟表單 `enctype="multipart/form-data"` 相同（欄位用 boundary 分隔，可夾檔案） |
| 收哪些欄位 | 只收有 `name` 的；`disabled` 的欄位與 fieldset 不收 |
| 讀值 | `formData.get('email')` 回傳該 key 的第一個值 |
| `Content-Type` | 用 FormData 當 body 時瀏覽器自動設（含 boundary）；自己手寫會讓 boundary 消失 |

- 本頁只用 `.get()` 讀值，再由 `login()` 用 axios 以 **JSON** 送出，沒有把 FormData 本身送出，所以不會出現 `multipart/form-data`
- 要上傳檔案、或欄位很多想整包送時，才直接 `fetch(url, { body: formData })`
- 未收進 MDN 這兩頁的細節：未勾選的 checkbox／radio 不會收進集合，這是 HTML 規格的行為，本次沒有重讀規格查證

### 為什麼 JS 送出要 `e.preventDefault()`（防止換頁）

| | 純 HTML 表單 | JS 接手送出 |
|---|---|---|
| 按下送出 | 瀏覽器離開目前頁、跳到 `action` 網址，**整頁重新載入** | `preventDefault()` 取消跳頁，頁面留在原地 |
| 資料怎麼出去 | GET 預設接在網址後（`?email=...&password=...`） | 背景用 axios／fetch 送（AJAX） |
| 密碼 | 留在網址與瀏覽紀錄 | 在請求內容裡，不在網址 |
| 頁面狀態 | React state、Swal、loader 全部歸零 | 保留，回應回來由 JS 決定要顯示什麼 |

- 「用 JS 接手送出」與「不重新整理」是同一件事：沒擋掉預設行為，後面的 `showLoader`、Swal 都來不及看到頁面就換了
- 影片 Sending a form using the FormData object（OpenJavaScript）我沒有看，上表是依 MDN 範例與 HTML 表單預設行為整理
