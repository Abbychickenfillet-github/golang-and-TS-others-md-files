// 實驗：用 Node 自己造一個測試伺服器，親眼看 fetch 的 Promise 什麼時候 fulfilled、什麼時候 reject
// 執行方式：node fetch-標頭先到內容後到-demo.mjs（Node 18 以上內建 fetch 與 Request，不用安裝套件）
// 對應筆記：fetch-Response-ok與HTTP狀態碼-Request-url-互動版.html

import http from 'node:http' // 引入 Node 內建的 HTTP 模組，用它的 createServer 造一個測試用伺服器

/**
 * 建立測試伺服器：每個路徑故意設計成一種情境，用來證明 fetch 的一種行為。
 *   /slow     先送標頭（200）、等 3 秒才送內容 → 證明「標頭先到、內容後到」
 *   /missing  回 404 → 證明「伺服器有回話，Promise 照樣 fulfilled，只是 ok 是 false」
 *   /redirect 回 302 並用 Location 指到 /slow → 證明 3xx 不在 ok 的範圍，以及 fetch 預設會自動跟著轉址
 * @returns {http.Server} 還沒開始監聽的伺服器物件（要再呼叫 listen 才會開始收請求）
 */
function makeServer() {
  // createServer 的參數是「請求監聽函式」：每來一個請求，Node 就呼叫它一次
  // req 是進來的請求（IncomingMessage），res 是要寫回去的回應（ServerResponse）
  return http.createServer((req, res) => {
    // 注意：這裡的 req.url 只是「路徑加查詢字串」（例如 '/slow'），不是完整網址；跟 Fetch API 的 Request.url 是兩個不同的東西
    if (req.url === '/slow') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }) // 設定狀態碼 200 與標頭，這時還沒真的送出去
      res.flushHeaders() // 立刻把標頭送出去，不等內容；這一行就是「標頭先到」的來源
      setTimeout(() => res.end('內容終於到了'), 3000) // 3 秒後才送 body，並用 end 結束這個回應
    } else if (req.url === '/redirect') {
      res.writeHead(302, { Location: '/slow' }) // 302＝暫時轉址，Location 標頭告訴 client「請改去 /slow」
      res.end() // 轉址回應不需要內容，直接結束
    } else if (req.url === '/json') {
      res.writeHead(200, { 'Content-Type': 'application/json' }) // 回 JSON 內容，給實驗 8 用
      res.end(JSON.stringify({ name: 'Abby', score: 100 })) // 內容是一段 JSON 字串
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' }) // 其他路徑一律 404：伺服器有回話，但說找不到
      res.end('not found') // 送出內容並結束
    }
  })
}

/** 主流程：啟動伺服器 → 依序做五個實驗 → 關閉伺服器 */
async function main() {
  const server = makeServer() // 造出伺服器物件
  await new Promise((done) => server.listen(0, '127.0.0.1', done)) // 開始監聽；埠號 0＝讓系統挑一個沒人用的；監聽成功才呼叫 done
  const base = `http://127.0.0.1:${server.address().port}` // 組出測試伺服器的網址前綴
  const t0 = Date.now() // 記下起跑時間，之後用來算經過幾毫秒
  const ms = () => Date.now() - t0 // 小工具：回傳從起跑到現在經過幾毫秒

  // 實驗 1：標頭與內容是兩個時間點
  const res = await fetch(`${base}/slow`) // await 等到「標頭到達」就往下走，這時 Promise 已是 fulfilled
  console.log(`[${ms()}ms] 標頭到了：status=${res.status} ok=${res.ok}`) // 預期約 0～50ms，內容還沒到
  const body = await res.text() // 再等內容；text() 是另一個 Promise，要等伺服器 3 秒後 end
  console.log(`[${ms()}ms] 內容到了：${body}`) // 預期約 3000ms

  // 實驗 2：404 也算「成功抵達」，不會 reject
  const r404 = await fetch(`${base}/missing`) // 伺服器回 404；Promise 仍然 fulfilled，不會跳到 catch
  console.log(`404：Promise 照樣 fulfilled，status=${r404.status} ok=${r404.ok}`) // 預期 status=404 ok=false

  // 實驗 3：3xx 不在 ok 的範圍；fetch 預設（redirect: 'follow'）會自動跟著轉址
  const followed = await fetch(`${base}/redirect`) // 預設跟轉址：先拿到 302，再自動去 /slow，最後拿到的是 200
  console.log(`跟隨轉址：status=${followed.status} ok=${followed.ok} redirected=${followed.redirected}`) // 預期 200 true true
  await followed.arrayBuffer() // 把這個回應的內容讀完，連線才會釋放（/slow 要 3 秒）
  const manual = await fetch(`${base}/redirect`, { redirect: 'manual' }) // 改成「不要自動跟」：直接把 302 回應交給我
  console.log(`不跟轉址：status=${manual.status} ok=${manual.ok}`) // Node 裡預期 302 false；瀏覽器裡會是 opaqueredirect、status 0

  // 實驗 4：連不上伺服器才會 reject
  try {
    await fetch('http://127.0.0.1:1/') // 埠 1 沒有任何程式在聽，連線會被拒絕
  } catch (err) {
    console.log(`連不上：Promise rejected，${err.name}: ${err.message}`) // 預期 TypeError: fetch failed
  }

  // 實驗 5：Request 的 url 是唯讀、而且相對網址要有「基準網址」才解析得了
  const abs = new Request(`${base}/slow`) // 給完整網址：url 屬性原樣保留
  console.log(`完整網址：${abs.url}`) // 預期印出完整網址
  try {
    new Request('flowers.jpg') // Node 沒有「目前頁面」可以當基準，無法把相對網址補成完整網址
  } catch (err) {
    console.log(`相對網址：${err.name}: ${err.message}`) // 預期 TypeError: Failed to parse URL（瀏覽器裡則會補成完整網址）
  }

  // 實驗 6：Promise 與 Response 是兩個不同的物件（回答「Promise 會變成 Response 嗎」）
  const p = fetch(`${base}/missing`) // 還沒 await：p 是 Promise 本身
  const r = await p // await 之後拿到的是 Promise「帶著的值」，也就是 Response 物件
  console.log(`p 是 Promise：${p instanceof Promise}；r 是 Response：${r instanceof Response}；p 與 r 是同一個東西：${p === r}`) // 預期 true true false

  // 實驗 8：await 與 json() 各自對應「不同的」Promise（回答「await、parse 跟原本的 Promise 有什麼關係」）
  const pA = fetch(`${base}/json`) // Promise A：標頭到達時完成，值是 Response 物件
  const resA = await pA // await 取出 A 的值，也就是 Response；A 本身不會被改變
  const pB = resA.json() // Promise B：讀完內容並 parse 成 JS 物件後才完成；這是一個新的 Promise，不是 A
  const dataB = await pB // await 取出 B 的值，也就是 JS 物件
  console.log(`pA 與 pB 是同一個 Promise：${pA === pB}；pB 是 Promise：${pB instanceof Promise}；dataB＝${JSON.stringify(dataB)}`) // 預期 false true {"name":"Abby","score":100}
  console.log(`await 之後 pA 仍是 Promise：${pA instanceof Promise}；resA.bodyUsed（內容已被讀走）＝${resA.bodyUsed}`) // 預期 true true
  try {
    await resA.json() // 同一個 Response 的內容只能讀一次，第二次讀會失敗
  } catch (err) {
    console.log(`第二次讀同一個 Response 的內容：${err.name}: ${err.message}`) // 預期 TypeError: Body is unusable
  }

  // 實驗 7：Date.now() 是「從 1970-01-01 00:00:00 UTC 到現在」經過的毫秒數
  console.log(`Date.now()＝${Date.now()}；轉成日期＝${new Date(Date.now()).toISOString()}`) // 一個很大的整數，與對應的 UTC 時間

  server.close() // 不再接受新連線
  server.closeAllConnections?.() // 把還連著的連線也關掉，程式才能結束；問號表示「這個方法存在才呼叫」
}

main() // 啟動主流程
