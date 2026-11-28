// 實驗：證明「fetch 的 Promise 在標頭到達時就 fulfilled，內容要再等 res.json()／res.text()」
// 執行方式：node fetch-header-demo.mjs（Node 18 以上內建 fetch，不用安裝任何套件）
import http from 'node:http' // Node 內建的 HTTP 伺服器模組，這裡用來造一個測試用伺服器

/**
 * 建立測試伺服器：
 *   /slow  先送標頭（200），等 3 秒才送內容
 *   /missing 回 404（伺服器有回話，只是說「找不到」）
 * @returns {http.Server} 還沒開始監聽的伺服器物件
 */
function makeServer() {
  return http.createServer((req, res) => {
    if (req.url === '/slow') {
      res.writeHead(200, { 'Content-Type': 'text/plain' }) // 設定狀態碼與標頭
      res.flushHeaders() // 立刻把標頭送出去，不等內容
      setTimeout(() => res.end('內容終於到了'), 3000) // 3 秒後才送 body 並結束
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' }) // 404：有回話，但說找不到
      res.end('not found')
    }
  })
}

/** 主流程：啟動伺服器 → 做三個實驗 → 關閉伺服器 */
async function main() {
  const server = makeServer()
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)) // 埠號 0＝讓系統挑一個沒人用的
  const base = `http://127.0.0.1:${server.address().port}` // 組出測試伺服器的網址
  const t0 = Date.now() // 記下起跑時間，之後算經過幾毫秒
  const ms = () => Date.now() - t0 // 小工具：回傳從起跑到現在的毫秒數

  // 實驗 1：標頭與內容是兩個時間點
  const res = await fetch(`${base}/slow`) // await 等到「標頭到達」就繼續
  console.log(`[${ms()}ms] 標頭到了，fetch 的 Promise 已 fulfilled，status=${res.status} ok=${res.ok}`)
  const body = await res.text() // 再等 body；伺服器 3 秒後才送完
  console.log(`[${ms()}ms] 內容到了：${body}`)

  // 實驗 2：404 也算「成功抵達」，不會 reject
  const r404 = await fetch(`${base}/missing`)
  console.log(`404 實驗：Promise 照樣 fulfilled，status=${r404.status} ok=${r404.ok}`)

  // 實驗 3：連不上伺服器才會 reject
  try {
    await fetch('http://127.0.0.1:1/') // 埠 1 沒有任何程式在聽，連線會被拒絕
  } catch (err) {
    console.log(`連不上實驗：Promise rejected，${err.name}: ${err.message}`)
  }

  server.close()
  server.closeAllConnections?.() // 把還連著的連線也關掉，程式才能結束
}

main()
