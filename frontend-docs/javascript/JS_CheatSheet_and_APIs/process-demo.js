// 執行方式：node process-demo.js Abby
// process 是 Node.js 放進來的全域物件，不用 import 就能用

console.log(process.version) // 目前執行的 Node.js 版本
console.log(process.platform) // 作業系統；Windows 一律是 'win32'，64 位元也一樣
console.log(process.pid) // 作業系統給這個程序的編號，每次執行都不同
console.log(process.cwd()) // 在哪個資料夾執行這個指令

// argv：啟動時打的整行指令，切成陣列
const [nodePath, scriptPath, name] = process.argv // 第 0 個是 node 的路徑，第 1 個是這支檔案的路徑，第 2 個起才是自己打的字
console.log(nodePath) // node 執行檔的路徑
console.log(scriptPath) // 這支檔案的路徑
console.log(name) // 'Abby'；沒打就是 undefined

// env：環境變數。資料庫網址、金鑰、port 都從這裡讀，不寫死在程式裡
const port = process.env.PORT || 3000 // 有設定 PORT 就用它，沒有就用 3000
console.log(port)

// memoryUsage()：目前用掉多少記憶體，單位是 bytes
const { rss } = process.memoryUsage() // rss：這個程序實際佔用的記憶體
console.log(typeof rss) // 'number'

process.exitCode = 0 // 結束時交給作業系統的代碼：0 是成功，其他數字是失敗
