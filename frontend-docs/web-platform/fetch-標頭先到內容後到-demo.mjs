// 實驗：用 Node 自己造一個測試伺服器，親眼看 fetch 的 Promise 什麼時候 fulfilled、什麼時候 reject
// 執行方式：node fetch-標頭先到內容後到-demo.mjs（Node 18 以上內建 fetch 與 Request，不用安裝套件）
// 對應筆記：fetch-Response-ok與HTTP狀態碼-Request-url-互動版.html

import http from 'node:http' // 引入 Node 內建的 HTTP 模組，用它的 createServer 造一個測試用伺服器，把連線細節都封裝了。看不到
import net from 'node:net' // 引入 Node 內建的 TCP 模組：HTTP 是跑在 TCP 上的文字，用它才看得到「線上實際送的文字」（給實驗 10 用）net能讓我們直接監聽Socket串流，捕捉到最原始的Byte級內容，

/**
 * 建立測試伺服器：每個路徑故意設計成一種情境，用來證明 fetch 的一種行為。
 *   /slow     先送標頭（200）、等 3 秒才送內容 → 證明「標頭先到、內容後到」
 *   /slow-noflush 跟 /slow 一樣，但故意不呼叫 res.flushHeaders() → 給實驗 11 用，對照「沒有 flushHeaders 會怎樣」
 *   /missing  回 404 → 證明「伺服器有回話，Promise 照樣 fulfilled，只是 ok 是 false」
 *   /redirect 回 302 並用 Location 指到 /slow → 證明 3xx 不在 ok 的範圍，以及 fetch 預設會自動跟著轉址
 *   /register 等 300 毫秒後回 200，內容是 {"status":"success"} → 模擬專案的 POST /api/users，給實驗 9 用
 *   /echo     把伺服器收到的 method、req.url、host、content-type、body 原樣回給用戶端 → 給實驗 10 用
 * @returns {http.Server} 還沒開始監聽的伺服器物件（要再呼叫 listen 才會開始收請求）
 */
function makeServer() {
  // createServer 的參數是「請求監聽函式」：每來一個請求，Node 就呼叫它一次
  // req 是進來的請求（IncomingMessage），res 是要寫回去的回應（ServerResponse）
  return http.createServer((req, res) => {
    console.log(req)
    // 注意：這裡的 req.url 只是「路徑加查詢字串」（例如 '/slow'），不是完整網址；跟 Fetch API 的 Request.url 是兩個不同的東西
    if (req.url === '/slow') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }) // 設定狀態碼 200 與標頭，這時還沒真的送出去
      res.flushHeaders() // 立刻把標頭送出去，不等內容；這一行就是「標頭先到」的來源
      setTimeout(() => res.end('內容終於到了'), 3000) // 3 秒後才送 body，並用 end 結束這個回應
    } else if (req.url === '/slow-noflush') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }) // 跟 /slow 完全一樣的狀態碼與標頭
      // 這裡「故意沒有」res.flushHeaders()：Node 平常會先暫存標頭，等 end() 或第一塊內容寫出才一起送（Node 文件）
      setTimeout(() => res.end('內容終於到了'), 3000) // 3 秒後 end；預期標頭會跟內容一起到，而不是先到
    } else if (req.url === '/redirect') {
      res.writeHead(302, { Location: '/slow' }) // 302＝暫時轉址，Location 標頭告訴 client「請改去 /slow」
      res.end() // 轉址回應不需要內容，直接結束
    } else if (req.url === '/json') {
      res.writeHead(200, { 'Content-Type': 'application/json' }) // 回 JSON 內容，給實驗 8 用
      res.end(JSON.stringify({ name: 'Abby', score: 100 })) // 內容是一段 JSON 字串
    } else if (req.url === '/echo') {
      // 把伺服器「實際看到的」請求原樣回給用戶端，給實驗 10 用
      let body = '' // 用來收請求內容（body）；內容是一小塊一小塊進來的，所以要自己接起來
      req.on('data', (chunk) => { body += chunk }) // 每收到一小塊內容就接在後面；chunk 是位元組，加進字串時會轉成文字（這裡的內容是英數 JSON，沒有多位元組字元的問題）
      req.on('end', () => { // 內容全部收完才會呼叫
        res.writeHead(200, { 'Content-Type': 'application/json' }) // 回應也是 JSON
        // req.url 只有路徑；網域與埠號在 Host 標頭（Node 把標頭名稱轉成小寫放在 req.headers）
        // kind 是這個 req 物件的類別名稱：用來證明它是 Node 自己的 IncomingMessage，不是 Fetch API 的 Request
        res.end(JSON.stringify({ kind: req.constructor.name, method: req.method, url: req.url, host: req.headers.host, contentType: req.headers['content-type'], body }))
      })
    } else if (req.url === '/register') {
      // 跟專案的 successResponse 一樣：HTTP 狀態碼是 200，「success」寫在內容裡，不在狀態碼
      setTimeout(() => { // 故意等 300 毫秒才回，讓實驗 9 看得出「await 在等」
        res.writeHead(200, { 'Content-Type': 'application/json' }) // 狀態碼 200 與標頭
        res.end(JSON.stringify({ status: 'success', data: null })) // 內容：{"status":"success","data":null}
      }, 300) // 300 毫秒
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' }) // 其他路徑一律 404：伺服器有回話，但說找不到
      res.end('not found') // 送出內容並結束
    }
  })
}

/** 主流程：啟動伺服器 → 依序做十一個實驗 → 關閉伺服器 */
async function main() {
  const server = makeServer() // 造出伺服器物件
  await new Promise((done) => server.listen(0, '127.0.0.1',
    done)) // 開始監聽；埠號 0＝讓系統挑一個沒人用的；監聽成功才呼叫 done
  const base = `http://127.0.0.1:${server.address().port}` // 組出測試伺服器的網址前綴
  const t0 = Date.now() // 記下起跑時間，之後用來算經過幾毫秒
  const ms = () => Date.now() - t0 // 小工具：回傳從起跑到現在經過幾毫秒

  // 實驗 1：標頭與內容是兩個時間點
  const res = await fetch(`${base}/slow`) // await 等到「標頭到達」就往下走，這時 Promise 已是 fulfilled
  console.log(`res 是 Response：${res}`) // 預期 true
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

  // 實驗 9：用「跟專案同樣的四層 async」重現 page.js 第 251 行，看 await 怎麼取得上一個 Promise 的結果
  // 四層的對應：第 4 層＝use-fetcher.js 的 fetchWithRefresh、第 3 層＝SWR 的 trigger、第 2 層＝use-user.js 的 register、第 1 層＝page.js 的 handleRegisterSubmit
  const t9 = Date.now() // 實驗 9 自己的起跑時間
  const ms9 = () => Date.now() - t9 // 實驗 9 自己的計時小工具
  const fetchWithRefreshLike = async (url) => { // 第 4 層：最底層，真的呼叫 fetch
    console.log(`[${ms9()}ms] 第 4 層：呼叫 fetch，Promise A 還在 pending；下一行的 await 讓第 4 層暫停`) // 暫停之前先印一行
    const response = await fetch(url, { method: 'POST' }) // await 等 Promise A（標頭到達）；醒來後 response 就是 Response 物件
    console.log(`[${ms9()}ms] 第 4 層：醒來，response.status＝${response.status}`) // 證明第 4 層是在標頭到達「之後」才繼續
    return response // 回傳的值，會成為「第 4 層這個 async 函式所回傳的 Promise」的完成值
  }
  const triggerLike = async (url) => { // 第 3 層：對應 SWR 的 trigger
    console.log(`[${ms9()}ms] 第 3 層：呼叫第 4 層，拿到它的 Promise（pending）；下一行的 await 讓第 3 層暫停`) // 暫停之前先印一行
    const data = await fetchWithRefreshLike(url) // 等第 4 層回傳的 Promise
    console.log(`[${ms9()}ms] 第 3 層：醒來，data 是 Response：${data instanceof Response}`) // 第 4 層 return 的值，變成這裡 await 的結果
    return data // 繼續往上交
  }
  const registerLike = async (url) => { // 第 2 層：對應 use-user.js 的 register
    console.log(`[${ms9()}ms] 第 2 層：呼叫第 3 層，拿到它的 Promise（pending）；下一行的 await 讓第 2 層暫停`) // 暫停之前先印一行
    const out = await triggerLike(url) // 專案裡寫成 return await trigger(...)；這裡拆成兩步，才能在醒來時印一行
    console.log(`[${ms9()}ms] 第 2 層：醒來`) // 第 3 層 return 之後才會印到
    return out // 繼續往上交
  }
  const handleSubmitLike = async () => { // 第 1 層：對應 page.js 的 handleRegisterSubmit
    console.log(`[${ms9()}ms] 第 1 層（page.js 第 251 行）：呼叫 register，拿到它的 Promise（pending）；下一行的 await 讓第 1 層暫停`) // 暫停之前先印一行
    const res9 = await registerLike(`${base}/register`) // 對應 const res = await register(registerUser)
    console.log(`[${ms9()}ms] 第 1 層：醒來，res 是 Response：${res9 instanceof Response}；res.status＝${res9.status}（型別 ${typeof res9.status}）；res.status === 'success'：${res9.status === 'success'}`) // 專案舊寫法的判斷會是 false
    const resData9 = await res9.json() // 對應 const resData = await res.json()：再等一個新的 Promise B
    console.log(`[${ms9()}ms] 第 1 層：resData＝${JSON.stringify(resData9)}；resData.status === 'success'：${resData9.status === 'success'}`) // 改寫後的判斷會是 true
  }
  const done9 = handleSubmitLike() // 呼叫第 1 層但「不 await」：模擬 React 呼叫事件處理函式，呼叫完它不會等
  console.log(`[${ms9()}ms] 呼叫者：第 1 層已經回傳（它的 Promise 是 pending），呼叫者繼續往下跑；這時 res 還沒有值`) // 證明暫停的是第 1 層，不是整個程式
  await done9 // 最後才等第 1 層做完，輸出才不會跟後面的程式混在一起

  // 實驗 10：同一個 POST 請求，「用戶端的 Request 物件」、「線上實際送的文字」、「伺服器收到的 req」各長什麼樣
  const payload10 = JSON.stringify({ name: 'Abby' }) // 要送的資料：物件要先變成 JSON 字串，因為 HTTP 傳的是位元組，不能直接放物件
  const rq10 = new Request(`${base}/echo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload10 }) // 用戶端建立的 Request 物件（Fetch API）
  console.log(`用戶端的 ${rq10.constructor.name}：method=${rq10.method} url=${rq10.url} content-type=${rq10.headers.get('content-type')}`) // 預期類別是 Request，url 是完整網址（含 http://127.0.0.1:埠號）
  const echoed = await (await fetch(rq10)).json() // 用 fetch 送出這個 Request，再把伺服器回的 JSON 讀成物件
  console.log(`伺服器的 req（${echoed.kind}）：method=${echoed.method} url=${echoed.url} host=${echoed.host} content-type=${echoed.contentType} body=${echoed.body}`) // 預期類別是 IncomingMessage，url 只有 /echo，網域與埠號在 host
  let raw10 = '' // 接收「線上實際送的文字」
  const rawServer = net.createServer((socket) => { // 最底層的 TCP 伺服器：每有一條連線就呼叫一次，socket 是這條連線
    socket.on('data', (chunk) => { // 這條連線每收到一段資料就呼叫一次
      raw10 += chunk.toString('utf8') // 位元組轉成文字，接在後面
      if (raw10.endsWith(payload10)) socket.end('HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n') // 收到請求最後的 JSON 內容後，回一個最小的 HTTP 回應並關線；\r\n 是 HTTP 規定的換行
    })
  })
  await new Promise((done) => rawServer.listen(0, '127.0.0.1', done)) // 同樣請作業系統挑一個沒人用的埠
  await fetch(`http://127.0.0.1:${rawServer.address().port}/echo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload10 }) // 用同樣的 fetch 對它送一次
  console.log(`線上實際送的文字（HTTP 的 \\r\\n 換行，這裡轉成一般換行方便看）：\n${raw10.replaceAll('\r\n', '\n')}`) // 預期第一行是 POST /echo HTTP/1.1，網域與埠號在 host 那一行，最後一行是 JSON
  rawServer.close() // 關掉這個原始伺服器

  // 實驗 11：拿掉 res.flushHeaders() 會怎樣？拿 /slow（有 flush）和 /slow-noflush（沒有 flush）對照
  /**
   * 用最底層的 TCP 連線對測試伺服器送一個 GET，記下每一段資料「什麼時候到、多大、開頭是什麼」
   * @param {string} path 要請求的路徑，例如 '/slow'
   * @returns {Promise<void>} 對方關閉連線（資料收完）後完成
   */
  const rawArrivals = (path) => new Promise((done) => {
    const t = Date.now() // 這條連線的起跑時間
    const sock = net.connect(server.address().port, '127.0.0.1', () => { // 建立 TCP 連線；連上後呼叫這個函式
      sock.write(`GET ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n`) // 送出最小的 HTTP 請求文字；Connection: close 表示回完就關線
    })
    sock.on('data', (chunk) => { // 每收到一段位元組就呼叫一次；chunk 是這一段的位元組
      const text = chunk.toString('utf8') // 位元組轉成文字，才能檢查內容
      const head = text.startsWith('HTTP/1.1') ? `有標頭（${text.split('\r\n')[0]}）` : '沒有標頭' // 這一段有沒有以 HTTP 狀態行開頭
      console.log(`  線上 ${path} [${Date.now() - t}ms] 收到 ${chunk.length} 位元組：${head}；含內容：${text.includes('內容終於到了')}`) // 印出這一段的到達時間與特徵
    })
    sock.on('close', done) // 連線關閉＝全部收完，Promise 完成
  })
  /**
   * 用 fetch 對測試伺服器發請求，記下「await fetch 醒來」與「讀完內容」各花多久
   * @param {string} path 要請求的路徑，例如 '/slow'
   * @returns {Promise<void>} 內容讀完後完成
   */
  const fetchTimes = async (path) => {
    const t = Date.now() // 這個請求的起跑時間
    const r = await fetch(`${base}${path}`) // 等標頭到達；Promise 在這個時間點 fulfilled
    console.log(`  fetch ${path}：await fetch 在 ${Date.now() - t}ms 醒來（標頭到達）`) // 有 flush 預期很快；沒有 flush 預期約 3000ms
    await r.text() // 再等內容
    console.log(`  fetch ${path}：內容讀完共 ${Date.now() - t}ms`) // 兩個路徑預期都約 3000ms
  }
  console.log('實驗 11：有 flushHeaders（/slow）與沒有（/slow-noflush）的對照') // 先印標題，方便在輸出裡找到
  await Promise.all([fetchTimes('/slow'), fetchTimes('/slow-noflush'), rawArrivals('/slow'), rawArrivals('/slow-noflush')]) // 四件事同時進行，約 3 秒

  server.close() // 不再接受新連線
  server.closeAllConnections?.() // 把還連著的連線也關掉，程式才能結束；問號表示「這個方法存在才呼叫」
}

main() // 啟動主流程
