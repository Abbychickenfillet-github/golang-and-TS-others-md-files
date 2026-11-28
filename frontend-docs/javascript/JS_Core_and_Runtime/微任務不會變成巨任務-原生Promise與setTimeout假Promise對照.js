// 示範：原生 Promise 的 then 回呼永遠是「微任務」，不會變成「巨任務」；
// 只有用 setTimeout 自己模擬出來的「假 Promise」，回呼才會變成巨任務。
// 對應筆記：事件循環-Event-Loop-微任務與巨任務.md 的「微任務會不會變成巨任務？」
// 執行方式：在終端機輸入 node 微任務不會變成巨任務-原生Promise與setTimeout假Promise對照.js

// 先印一行同步訊息：同步程式碼屬於「目前這個任務」本身，不進任何佇列，所以最先印出
console.log('0 同步：目前任務本身，不進佇列');

// 登記一個 0 毫秒的計時器：時間到後，回呼被放進「任務佇列」（巨任務）
setTimeout(() => console.log('C 巨任務：setTimeout'), 0);

// 原生 Promise：Promise.resolve() 產生一個已完成的 Promise，.then 的回呼被排進「微任務佇列」
Promise.resolve().then(() => console.log('B 原生 Promise.then：微任務'));

// 定義一個用 setTimeout 模擬 then 的假函式；參數 callback 是「完成後要執行的函式」
function fakeThen(callback) {
  // 假 Promise 只是把 callback 丟給計時器，所以 callback 進的是任務佇列，不是微任務佇列
  setTimeout(callback, 0);
}

// 呼叫假的 then：傳入的箭頭函式會變成巨任務，排在前面那個 setTimeout（C）之後
fakeThen(() => console.log('D 假 Promise（用 setTimeout 模擬）：變成巨任務，排在 C 之後'));

// process.nextTick 是 Node.js 專有的佇列：它既不是巨任務，也不在 Promise 的微任務佇列裡
// 依 Node.js 官方文件，它在目前操作結束後、事件迴圈繼續之前處理，比 Promise 微任務更早
process.nextTick(() => console.log('A process.nextTick：Node 專有佇列，最早'));

// 另外登記一個 5 毫秒的計時器，用來示範「在巨任務裡面 resolve Promise」
setTimeout(() => {
  // 這行在巨任務（5 毫秒的計時器）裡執行
  console.log('E 巨任務裡建立並完成一個 Promise');
  // 在這個巨任務裡排一個 Promise.then：回呼仍然是微任務
  Promise.resolve().then(() => console.log('F 它的 then 回呼：仍是微任務，E 這個巨任務一結束就先跑'));
  // 在同一個巨任務裡再排一個 setTimeout：它是「下一個」巨任務
  setTimeout(() => console.log('G 下一個巨任務：排在 F 之後'), 0);
}, 5);
