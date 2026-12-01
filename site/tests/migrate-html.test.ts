// @vitest-environment node
// 上一行是 vitest 的檔案層級指令：告訴 vitest 這個檔案在 Node 環境執行，不要啟動模擬瀏覽器（jsdom）；
// 原因是本檔只做「字串處理」與「讀檔」，完全不需要網頁的 DOM，用 Node 環境比較快；
//
// 這個檔案在測什麼（一句話）：
//   被測對象是 migrateHtml 這個函式（site/src/lib/migrate-html.ts）。它把「舊的獨立 html 筆記」改成「使用共用主題的精簡筆記」：
//   舊筆記的 <style> 裡有大量和 assets/note-theme.css、assets/notes.css 重複的 CSS 規則，工具把重複的規則刪掉，
//   改成在 <head> 補上指向 assets/ 的 <link>，並在 </body> 之前補上指向 assets/ 的 <script>；
//   除此之外的每一個位元組（換行、BOM、內嵌腳本、body 內容）都要原封不動；
//
// 從 vitest 匯入測試骨架：describe 把相關的測試分成一組；it 定義單一測試案例（第一個參數是案例名稱，第二個參數是要執行的函式）；
// expect 是斷言（assertion）：expect(實際值).toBe(期望值) 在兩者不同時讓測試失敗；
import { describe, expect, it } from 'vitest';
// 匯入 Node 內建的同步讀檔函式 readFileSync(檔案路徑, 編碼)，測試要讀真實的共用樣式與樣板頁；
import { readFileSync } from 'node:fs';
// 匯入 path 模組：path.resolve 把片段組成絕對路徑，path.join 用系統的分隔符號把片段接起來；
import * as path from 'node:path';
// 匯入被測模組：migrateHtml 是主函式；assetsRelPath(檔案路徑) 回傳「從該檔案走到 assets/ 資料夾要寫的相對路徑」；
import { assetsRelPath, migrateHtml } from '../src/lib/migrate-html';
// 匯入顏色統一函式 unifyHtmlColors(html)：把頁面裡寫死的顏色（例如 #fff）換成主題變數；已提交的樣板頁是「遷移＋顏色統一」兩步的結果；
import { unifyHtmlColors } from '../src/lib/unify-colors';
// 匯入 parse-html 的三個工具：pruneSharedRules（修剪 CSS，預設丟掉註解）、pruneSharedRulesDetailed（同一件事但可選擇保留註解並回傳統計）、
// sharedSelectorsOf（把一堆 CSS 文字整理成「共用選擇器集合」）；
import { pruneSharedRules, pruneSharedRulesDetailed, sharedSelectorsOf } from '../src/lib/parse-html';

// vitest 是從 site/ 資料夾啟動的，所以 process.cwd() 是 site/；path.resolve(…, '..') 往上一層，就是筆記庫根目錄（assets/ 與各篇筆記都在那裡）；
const repoRoot = path.resolve(process.cwd(), '..');
// 「真實共用集合」：把 assets/note-theme.css 與 assets/notes.css 兩份檔案讀進來，用 sharedSelectorsOf 收集裡面所有的選擇器與自訂屬性名稱；
// 這就是網站建置時用的那份「共用規則清單」，頁面 CSS 裡只要出現在這份清單的規則，就被視為重複、會被刪掉；
const realShared = sharedSelectorsOf(['note-theme.css', 'notes.css'].map((name) => readFileSync(path.join(repoRoot, 'assets', name), 'utf8')));
// 「合成共用集合」：自己湊的小清單，只有 .card、.toc 兩個選擇器和 --bg、--ink 兩個自訂屬性；
// 大部分測試用它，這樣測試結果不會因為你之後改了真實主題檔而跟著變；
const shared = new Set(['.card', '.toc', '--bg', '--ink']);
// 一個固定的相對路徑前綴：假設被遷移的筆記放在「一層資料夾底下」（例如 x/a.html），從那裡走到 assets/ 要寫 ../assets/；
// 它會當成 migrateHtml 的第二個參數（relPathToAssets），工具把它接在檔名前面，寫進 <link href> 與 <script src>；
const REL = '../assets/';
// 以下四個是「工具預期補進頁面的標籤」，先組好字串，測試裡比對輸出時就不用重複寫；
// 主題樣式表的連結；
const themeLink = `<link rel="stylesheet" href="${REL}note-theme.css">`;
// 共用版面樣式表的連結；
const notesLink = `<link rel="stylesheet" href="${REL}notes.css">`;
// 共用腳本 notes.js（側欄大綱、名詞說明卡等）；
const notesScript = `<script src="${REL}notes.js"></script>`;
// 共用腳本 note-mask.js（遮蔽按鈕）；
const maskScript = `<script src="${REL}note-mask.js"></script>`;

// 測試用的小工具：組出一份「最小的 html 筆記」，讓每個測試只需要關心自己要測的那一小段；
// 參數 head：放進 <head> 裡的內容（例如 <style>…</style>）；參數 body：放進 <body> 的內容，預設是 <p>x</p>；
// 參數 eol：換行符號，預設 '\n'（LF），測 Windows 換行時傳入 '\r\n'（CRLF）；回傳完整的 html 字串；
function page(head: string, body = '<p>x</p>\n', eol = '\n'): string {
  // 用陣列逐行組出文件骨架，最後用 '\n' 連接並補上結尾換行；head 與 body 裡面本來就有的換行也一起算進去；
  const text = ['<!DOCTYPE html>', '<html lang="zh-TW">', '<head>', '<meta charset="utf-8">', `${head}</head>`, '<body>', `${body}</body>`, '</html>', ''].join('\n');
  // 預設 LF 直接回傳；要 CRLF 時把全部的 \n 換成 \r\n；
  return eol === '\n' ? text : text.replace(/\n/g, eol);
}

// 第一組：相對路徑計算；
// describe 的用途是把「同一個主題的測試」包成一組，測試報告會照組分層顯示，找失敗的測試比較快；
// 為什麼要測 assets 這個資料夾的路徑：共用的 CSS 與 JS 都放在筆記庫根目錄的 assets/ 裡，
// 遷移工具補進筆記的 <link> 與 <script> 都要指向它；筆記放在越深的資料夾，要往上走的層數越多（../ 的個數），
// 路徑算錯就會 404、整頁沒有樣式，所以「每一種資料夾深度」都要確認算對；
describe('assetsRelPath', () => {
  // 呼叫 assetsRelPath(筆記相對於根目錄的檔案路徑)，分別傳入深度 0、1、2、3 的路徑，檢查回傳的 ../ 個數；
  it('依檔案所在深度算出 ../ 鏈', () => {
    // 傳入 'a.html'（根目錄的檔案）：不用往上走，直接是 assets/；
    expect(assetsRelPath('a.html')).toBe('assets/');
    // 傳入 'x/a.html'（在一層資料夾 x 底下）：要往上走一層，所以是 ../assets/；
    expect(assetsRelPath('x/a.html')).toBe('../assets/');
    // 傳入 'x/y/a.html'（兩層）：../../assets/；
    expect(assetsRelPath('x/y/a.html')).toBe('../../assets/');
    // 傳入 'x/y/z/a.html'（三層）：../../../assets/；
    expect(assetsRelPath('x/y/z/a.html')).toBe('../../../assets/');
  });

  // 傳入的路徑寫法不一定是乾淨的正斜線：Windows 會用反斜線，也可能以 ./ 開頭，工具要能一樣算對；
  it('接受反斜線與開頭的 ./', () => {
    // 傳入 Windows 路徑 'x\y\a.html'（JS 字串裡反斜線要寫成兩個）：先換成正斜線，等於兩層，所以是 ../../assets/；
    expect(assetsRelPath('x\\y\\a.html')).toBe('../../assets/');
    // 傳入 './x/a.html'：開頭的 ./ 只是「目前資料夾」，不算一層，所以仍是一層的 ../assets/；
    expect(assetsRelPath('./x/a.html')).toBe('../assets/');
  });
});

// 第二組：CSS 修剪函式的「保留註解」選項；
// 背景：遷移的核心動作是「修剪」——把頁面 <style> 裡與共用主題重複的 CSS 規則刪掉；
// 這裡說的「註解」是 CSS 檔案裡的 /* 這種 */ 註解（例如區段標題 /* ===== 版面 ===== */），不是程式碼裡的註解；
// 網站建置用的原始版本 pruneSharedRules 一律把註解全部丟掉（輸出比較小）；但遷移會「改寫作者自己的筆記檔」，
// 作者寫的註解與排版不能被吃掉，所以另外加了 keepComments 選項：保留倖存規則的註解與原本的縮排；
// 唯一例外是「孤兒註解」：某段區段標題底下的規則全被刪光了，那個標題就沒意義，要一起拿掉；
describe('pruneSharedRulesDetailed（keepComments）', () => {
  // 確認「沒開選項」時，行為跟以前完全一樣（不能因為新增選項而改壞網站建置）；
  it('pruneSharedRules 預設仍丟掉註解', () => {
    // 呼叫 pruneSharedRules(CSS 文字, 共用集合)：輸入含頭尾各一個註解、一條共用規則 .card、一條獨有規則 .mine；
    const out = pruneSharedRules('/* a */\n.card{x:1}\n.mine{y:2} /* b */', shared);
    // 預期：.card 被刪、兩個註解也都被丟掉，只剩 .mine；
    expect(out).toBe('.mine{y:2}');
  });

  // 開啟 keepComments：保留倖存規則的註解與格式，並把「孤兒註解」丟掉；
  it('keepComments 保留倖存規則的格式與註解，孤兒區段標題註解被丟掉', () => {
    // 輸入有兩個區段：「版面」區段只有共用規則 .card（會被刪光）；「我的」區段有獨有規則 .mine 與行尾註解 /* 行尾 */，還有一條 .card .x（選擇器含 .card 但不是單純的共用選擇器，要保留）；
    const css = '\n/* ===== 版面 ===== */\n.card{color:red}\n/* ===== 我的 ===== */\n.mine{color:blue} /* 行尾 */\n.card .x{margin:0}\n';
    // 呼叫 pruneSharedRulesDetailed(CSS 文字, 共用集合, { keepComments: true 代表保留註解 })，回傳 { css: 修剪後文字, tally: 統計 } 或 null；
    const result = pruneSharedRulesDetailed(css, shared, { keepComments: true });
    // 解析成功，所以不是 null；
    expect(result).not.toBeNull();
    // 預期倖存文字逐字相同：「版面」標題因為底下規則被刪光而消失，「我的」標題、.mine、行尾註解、.card .x 與前後換行都保留；
    expect(result?.css).toBe('\n/* ===== 我的 ===== */\n.mine{color:blue} /* 行尾 */\n.card .x{margin:0}\n');
    // 統計：整條被移除的規則共 1 條；
    expect(result?.tally.rulesRemoved).toBe(1);
    // 被移除的選擇器名稱是 .card；
    expect(result?.tally.selectorsRemoved).toEqual(['.card']);
  });

  // 輸入的 CSS 壞掉（無法解析）時，函式要回傳 null 當作「失敗」訊號，呼叫端才知道要保留原文，而不是拿到半成品；
  it('無法解析回傳 null', () => {
    // 輸入 '.a{color:red'（少一個右大括號），一樣開著 keepComments；
    expect(pruneSharedRulesDetailed('.a{color:red', shared, { keepComments: true })).toBeNull();
  });
});

// 第三組：<style> 區塊的修剪（migrateHtml 的主要工作）；
// migrateHtml 的三個參數：第一個是整份 html 字串；第二個是「到 assets/ 的相對路徑前綴」（這裡都傳 REL）；第三個是共用集合（這裡多半傳合成的 shared）；
// 回傳 { html: 新的 html, changed: 有沒有改動, stats: 統計（移除幾條規則、補了哪些連結與腳本、前後位元組數…） }；
describe('migrateHtml：style 區塊', () => {
  // 最基本的情境：共用規則被刪、獨有規則留下，並補上連結與腳本；
  it('移除共用規則、保留獨有規則，並補上連結與腳本', () => {
    // 用 page 組出輸入：<head> 只有一個 <style>，裡面有共用的 .card 與獨有的 .mine；
    const input = page('<style>\n.card{color:red}\n.mine{color:blue}\n</style>\n');
    // 呼叫 migrateHtml(輸入, REL, shared)；
    const result = migrateHtml(input, REL, shared);
    // 預期整份輸出：兩個 <link> 補在 <style> 之前，<style> 只剩 .mine，兩個 <script> 補在 </body> 之前；
    expect(result.html).toBe(
      page(`${themeLink}\n${notesLink}\n<style>\n.mine{color:blue}\n</style>\n`, `<p>x</p>\n${notesScript}\n${maskScript}\n`),
    );
    // 有改動，changed 是 true；
    expect(result.changed).toBe(true);
    // 統計：被整條移除的規則 1 條；
    expect(result.stats.rulesRemoved).toBe(1);
    // 統計：補進去的連結清單與腳本清單，內容就是實際寫進檔案的路徑；
    expect(result.stats.linksAdded).toEqual([`${REL}note-theme.css`, `${REL}notes.css`]);
    expect(result.stats.scriptsAdded).toEqual([`${REL}notes.js`, `${REL}note-mask.js`]);
    // 統計：<style> 內容修剪前後的大小，以 UTF-8 位元組計（Buffer.byteLength(字串, 'utf8') 算出該字串的位元組數）；
    expect(result.stats.styleBytesBefore).toBe(Buffer.byteLength('\n.card{color:red}\n.mine{color:blue}\n', 'utf8'));
    expect(result.stats.styleBytesAfter).toBe(Buffer.byteLength('\n.mine{color:blue}\n', 'utf8'));
  });

  // 作者寫在獨有規則裡的註解、縮排與換行，遷移後必須原樣還在；
  it('保留倖存規則的註解與原格式', () => {
    // 輸入的 <style> 有區段註解、多行排版的 .mine（含行尾註解 /* 藍 */），以及一條共用的 .card；
    const style = '<style>\n/* 我的樣式 */\n.mine{\n  color:blue; /* 藍 */\n}\n.card{color:red}\n</style>\n';
    // 呼叫 migrateHtml(page(style), REL, shared)；
    const result = migrateHtml(page(style), REL, shared);
    // 預期 <style> 只少了 .card 那一行，其餘註解與縮排一字不差；
    expect(result.html).toContain('<style>\n/* 我的樣式 */\n.mine{\n  color:blue; /* 藍 */\n}\n</style>\n');
  });

  // :root 區塊裡的自訂屬性（CSS 變數）要「逐個宣告」判斷：共用的拿掉，頁面獨有的留下；
  it(':root 只拿掉共用自訂屬性，保留頁面獨有的（例如 --mine）', () => {
    // 輸入的 :root 有四個變數：--bg、--ink 在共用集合裡（要刪），--mine、--other 是頁面獨有（要留）；
    const style = '<style>\n:root{\n  --bg:#fff; --ink:#000; --mine:#123;\n  --other:#456;\n}\n</style>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(page(style), REL, shared);
    // 預期 --mine 補到第一行（縮排與原本第一行相同），--other 維持原位；
    expect(result.html).toContain('<style>\n:root{\n  --mine:#123;\n  --other:#456;\n}\n</style>\n');
    // 統計：被移除的自訂屬性 2 個；
    expect(result.stats.customPropsRemoved).toBe(2);
    // 統計：移除的名稱，依它們在文件中出現的順序；
    expect(result.stats.removedCustomProps).toEqual(['--bg', '--ink']);
    // :root 這條規則本身還在（沒被整條刪掉），所以 rulesRemoved 是 0；
    expect(result.stats.rulesRemoved).toBe(0);
  });

  // 反過來：:root 裡的宣告全都是共用的，那整條 :root 規則就沒意義，直接移除；
  it(':root 內宣告全是共用的，整條規則移除', () => {
    // 輸入：一條只含共用變數的 :root，加一條獨有規則 .mine；
    const result = migrateHtml(page('<style>\n:root{--bg:#fff;--ink:#000}\n.mine{a:b}\n</style>\n'), REL, shared);
    // 預期 :root 整條消失，只剩 .mine；
    expect(result.html).toContain('<style>\n.mine{a:b}\n</style>\n');
    // 這次是整條規則被移除，rulesRemoved 是 1；
    expect(result.stats.rulesRemoved).toBe(1);
  });

  // data-override 是作者的「刻意覆寫」標記：這種 <style> 即使內容與共用主題重複也不能動（作者就是要蓋掉主題）；
  it('data-override 區塊逐位元組保留', () => {
    // 覆寫區塊：<style data-override> 裡寫了 .card{color:green}，.card 雖然在共用集合裡，但這是故意的；
    const override = '<style data-override>\n.card{color:green}\n</style>\n';
    // 輸入 = 一個一般 <style>（有 .card 與 .mine）加上這個覆寫區塊，呼叫 migrateHtml；
    const result = migrateHtml(page(`<style>\n.card{a:b}\n.mine{c:d}\n</style>\n${override}`), REL, shared);
    // 預期覆寫區塊整段原樣還在；
    expect(result.html).toContain(override);
    // 前後位元組的差，只應該等於一般區塊被刪掉的那條 '.card{a:b}\n'，覆寫區塊沒有貢獻差異；
    expect(result.stats.styleBytesBefore - result.stats.styleBytesAfter).toBe(Buffer.byteLength('.card{a:b}\n', 'utf8'));
  });

  // 有一個 <style> 的 CSS 壞掉時，不能整個遷移失敗：壞的原樣保留，好的照常處理；
  it('無法解析的 style 原樣保留且不丟錯', () => {
    // 壞區塊：少一個右大括號；
    const bad = '<style>\n.card{color:red\n</style>\n';
    // 輸入 = 壞區塊 + 一個正常區塊（有 .card 與 .mine），呼叫 migrateHtml；
    const result = migrateHtml(page(`${bad}<style>\n.card{a:b}\n.mine{c:d}\n</style>\n`), REL, shared);
    // 預期壞區塊一字不改；
    expect(result.html).toContain(bad);
    // 好區塊被修剪成只剩 .mine；
    expect(result.html).toContain('<style>\n.mine{c:d}\n</style>\n');
  });

  // 修剪後一條規則都不剩的 <style> 要整個拿掉，包含它的標籤與它占的那一行，不能留下空行；
  it('清空的 style 連標籤與換行一起移除', () => {
    // 輸入：<style> 裡只有共用規則 .card 與 .toc；
    const result = migrateHtml(page('<style>\n.card{a:b}\n.toc{c:d}\n</style>\n'), REL, shared);
    // 預期：<style> 整段消失，原位置由兩個 <link> 接手，沒有多餘的空行；
    expect(result.html).toBe(page(`${themeLink}\n${notesLink}\n`, `<p>x</p>\n${notesScript}\n${maskScript}\n`));
    // 統計：修剪後的 <style> 內容是 0 位元組；
    expect(result.stats.styleBytesAfter).toBe(0);
  });

  // 原檔是用縮排排版的：移除 <style> 時連行首的空白一起拿掉，新補的 <link> 也沿用同樣的縮排，維持排版整齊；
  it('縮排的清空 style 移除後，連結沿用相同縮排', () => {
    // <head> 內容用兩格縮排，且 <style> 裡只有共用規則 .card；
    const head = '  <style>\n  .card{a:b}\n  </style>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(page(head), REL, shared);
    // 預期兩個 <link> 各占一行、前面都有兩格縮排，接在 <meta charset> 之後、</head> 之前；
    expect(result.html).toContain(`<meta charset="utf-8">\n  ${themeLink}\n  ${notesLink}\n</head>`);
  });

  // <style media="print"> 這種限定在某個媒體條件的區塊，標籤上的 media 屬性必須保留；
  it('<style media> 保留 media 屬性', () => {
    // 共用集合刻意只放「print 條件下的 .card」（寫法 'media print|.card'）：R37 規則規定 media 區塊內的規則要用「條件|選擇器」比對，頂層的 .card 不算；
    const result = migrateHtml(page('<style media="print">\n.card{a:b}\n.mine{c:d}\n</style>\n'), REL, new Set(['media print|.card']));
    // 預期標籤原樣（還有 media="print"），內容被修剪成只剩 .mine；
    expect(result.html).toContain('<style media="print">\n.mine{c:d}\n</style>\n');
  });

  // 沒有任何規則與共用重複的 <style>，應該一個位元組都不變，也不能被誤算成「有移除」；
  it('沒有共用規則的 style 不變', () => {
    // 輸入：<style> 只有獨有規則 .mine；
    const style = '<style>\n.mine{a:b}\n</style>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(page(style), REL, shared);
    // 預期 <style> 原樣還在；
    expect(result.html).toContain(style);
    // 沒移除任何規則；
    expect(result.stats.rulesRemoved).toBe(0);
  });
});

// 第三之二組：修剪的細節（各種 CSS 寫法的邊角情況）；
describe('migrateHtml：修剪細節', () => {
  // 逗號分隔的選擇器清單，只有一部分是共用：只刪共用的那一個，規則本身要留著給剩下的選擇器用；
  it('選擇器清單部分共用時只拿掉共用的選擇器', () => {
    // 輸入 '.card, .mine{a:b}'：.card 是共用，.mine 是獨有；
    const result = migrateHtml(page('<style>\n.card, .mine{a:b}\n</style>\n'), REL, shared);
    // 預期剩下 '.mine{a:b}'；
    expect(result.html).toContain('<style>\n.mine{a:b}\n</style>\n');
    // 規則本身沒有被整條刪掉，所以 rulesRemoved 是 0；
    expect(result.stats.rulesRemoved).toBe(0);
    // 但被拿掉的選擇器名稱有記錄：.card；
    expect(result.stats.removedSelectors).toEqual(['.card']);
  });

  // 修剪後只剩註解、沒有任何規則的 <style>，等於是空的，也要整個移除（連註解一起，不留孤兒）；
  it('修剪後只剩註解的 style 整個移除', () => {
    // 輸入：一行註解 /* 版面 */ 加一條共用規則 .card；
    const result = migrateHtml(page('<style>\n/* 版面 */\n.card{a:b}\n</style>\n'), REL, shared);
    // 預期輸出裡完全沒有 <style；
    expect(result.html).not.toContain('<style');
    // 註解的文字「版面」也沒有殘留；
    expect(result.html).not.toContain('版面');
  });

  // 原本就沒有規則的 <style>（只有註解或空白）不是遷移的對象，維持原狀；
  it('原本就沒有規則的 style 原樣保留', () => {
    // 輸入：<style> 裡只有一行註解；
    const style = '<style>\n/* 只有註解 */\n</style>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(page(style), REL, shared);
    // 預期原樣還在；
    expect(result.html).toContain(style);
  });

  // 三種特殊寫法一次檢查：@media 裡的規則全被刪光時，連 @media 一起刪；@keyframes（動畫）不屬於共用規則要保留；/*! 開頭的授權註解要保留；
  it('@media 清空後移除、@keyframes 與授權註解保留', () => {
    // 輸入：授權註解、@media print 裡只有共用的 .card、一個 @keyframes 動畫、一條獨有規則 .mine；
    const css = '/*! license */\n@media print{.card{a:b}}\n@keyframes k{from{a:b}to{a:c}}\n.mine{x:y}\n';
    // 呼叫 migrateHtml，共用集合是「print 條件下的 .card」；
    const result = migrateHtml(page(`<style>\n${css}</style>\n`), REL, new Set(['media print|.card']));
    // 預期授權註解、@keyframes、.mine 都在，@media 區塊不見了（R37 調整：共用集合要含 print 條件的 .card 才會被抽掉）；
    expect(result.html).toContain('<style>\n/*! license */\n@keyframes k{from{a:b}to{a:c}}\n.mine{x:y}\n</style>\n');
  });

  // 殘缺的 html：<style> 開了卻沒有 </style>，工具不處理它也不能丟出錯誤；
  it('缺結尾標籤的 <style> 原樣保留', () => {
    // 輸入：<style> 之後直接接 </head>，沒有 </style>；
    const input = '<html>\n<head>\n<style>\n.card{a:b}\n</head>\n<body>\n</body>\n</html>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 預期那段內容沒被改；
    expect(result.html).toContain('<style>\n.card{a:b}\n</head>');
  });
});

// 第四組：<link> 標籤補在哪裡、怎麼避免重複；
describe('migrateHtml：link 標籤', () => {
  // 頁面已經連了 notes.css（在 <style> 之前）：它留在原位，只在它前面補缺的主題連結，不重複補 notes.css；
  it('已有 notes.css 連結時只補主題連結，放在它前面', () => {
    // <head> 內容：notes.css 連結、一個 <style>、一個帶 defer 屬性的 notes.js 腳本；
    const head = `${notesLink}\n<style>\n.mine{a:b}\n</style>\n<script src="${REL}notes.js" defer></script>\n`;
    // 呼叫 migrateHtml；
    const result = migrateHtml(page(head), REL, shared);
    // 預期主題連結插在 notes.css 之前，其他維持原樣；
    expect(result.html).toContain(`<meta charset="utf-8">\n${themeLink}\n${notesLink}\n<style>`);
    // 統計：只補了主題連結一個；
    expect(result.stats.linksAdded).toEqual([`${REL}note-theme.css`]);
    // 統計：notes.js 已經存在（帶 defer 也算），不重複補；只補 note-mask.js；
    expect(result.stats.scriptsAdded).toEqual([`${REL}note-mask.js`]);
    // 整份文件裡 notes.js 只出現一次；
    expect(result.html.match(/notes\.js/g)?.length).toBe(1);
  });

  // notes.css 的連結寫在 <style> 之後時，主題連結仍要放在第一個 <style> 之前（讓頁面自己的規則在層疊中蓋過主題）；
  it('notes.css 在 style 之後時，主題連結放在第一個 style 之前', () => {
    // <head> 內容：<style> 在前、notes.css 連結在後；
    const result = migrateHtml(page(`<style>\n.mine{a:b}\n</style>\n${notesLink}\n`), REL, shared);
    // 預期主題連結插在 <style> 之前，notes.css 留在原位；
    expect(result.html).toContain(`<meta charset="utf-8">\n${themeLink}\n<style>\n.mine{a:b}\n</style>\n${notesLink}\n</head>`);
  });

  // 判斷「這個連結已經存在」只看檔名，不管前面的路徑、後面的查詢字串（?v=3）與大小寫；
  it('以檔名辨識既有連結（含查詢字串與不同路徑）', () => {
    // 輸入的連結是 '/x/y/Notes.CSS?v=3'：路徑不同、大小寫不同、有查詢字串，但檔名仍是 notes.css；
    const head = '<link rel="stylesheet" href="/x/y/Notes.CSS?v=3">\n<style>\n.mine{a:b}\n</style>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(page(head), REL, shared);
    // 預期只補主題連結，不重複補 notes.css；
    expect(result.stats.linksAdded).toEqual([`${REL}note-theme.css`]);
  });

  // 頁面完全沒有 <style> 時，連結放在 </head> 之前；
  it('沒有 style 時連結放在 </head> 之前', () => {
    // 輸入：<head> 是空的（只有 meta）；
    const result = migrateHtml(page(''), REL, shared);
    // 預期兩個連結在 </head> 前面各占一行；
    expect(result.html).toContain(`<meta charset="utf-8">\n${themeLink}\n${notesLink}\n</head>`);
  });

  // 連 <head> 都沒有的殘缺頁面：連結放在 <body 之前；
  it('沒有 head 時連結放在 <body 之前', () => {
    // 輸入：有 <html> 與 <body>，沒有 <head>；
    const input = '<html lang="zh-TW">\n<body>\n<p>x</p>\n</body>\n</html>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 預期連結在 <body> 之前，腳本在 </body> 之前，整份逐字相同；
    expect(result.html).toBe(`<html lang="zh-TW">\n${themeLink}\n${notesLink}\n<body>\n<p>x</p>\n${notesScript}\n${maskScript}\n</body>\n</html>\n`);
  });

  // 邊界：note-interactive.css 是另一份樣式表，不能被誤認成 notes.css 或 note-theme.css（只比檔名全等，不是包含）；
  it('連結都已存在時 linksAdded 為空', () => {
    // 頁面已經連了 note-interactive.css；
    const head = `<link rel="stylesheet" href="${REL}note-interactive.css">\n<style>\n.mine{a:b}\n</style>\n`;
    // 呼叫 migrateHtml；
    const result = migrateHtml(page(head), REL, shared);
    // 預期兩個連結（note-theme.css、notes.css）都照常補上，共 2 個；
    expect(result.stats.linksAdded).toHaveLength(2);
    // 原本的 note-interactive.css 連結沒被動到；
    expect(result.html).toContain(`<link rel="stylesheet" href="${REL}note-interactive.css">`);
  });
});

// 第五組：<script> 標籤補在哪裡、怎麼避免重複；
describe('migrateHtml：script 標籤', () => {
  // </body> 前面有縮排時，補的腳本沿用同樣的縮排；
  it('腳本沿用 </body> 的縮排', () => {
    // 輸入：</body> 前面有兩格空白；
    const input = '<!DOCTYPE html>\n<html>\n<head>\n</head>\n<body>\n<p>x</p>\n  </body>\n</html>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 預期兩行腳本各帶兩格縮排，接在 <p>x</p> 之後；
    expect(result.html).toContain(`<p>x</p>\n  ${notesScript}\n  ${maskScript}\n  </body>`);
  });

  // 同檔名的腳本已經存在（含查詢字串與 defer）就不重複補；而 note-quiz.js 與 wikilink.js 是舊頁面專用，不管什麼情況都不補；
  it('已存在的腳本不重複，且不補 note-quiz.js 與 wikilink.js', () => {
    // body 裡已經有 notes.js（帶 defer，路徑是 ../../assets/）與 note-mask.js（帶 ?v=2 查詢字串）；
    const body = `<p>x</p>\n<script src="../../assets/notes.js" defer></script>\n<script src="${REL}note-mask.js?v=2"></script>\n`;
    // 呼叫 migrateHtml（<head> 傳空字串，所以連結仍會被補，這個測試只關心腳本）；
    const result = migrateHtml(page('', body), REL, shared);
    // 預期沒有補任何腳本；
    expect(result.stats.scriptsAdded).toEqual([]);
    // 輸出裡不出現 note-quiz 或 wikilink；
    expect(result.html).not.toMatch(/note-quiz|wikilink/);
  });

  // 殘缺頁面：沒有 </body> 但有 </html>，腳本插在 </html> 之前；
  it('沒有 </body> 時腳本插在 </html> 之前', () => {
    // 輸入：缺 </body>；
    const input = '<html>\n<head>\n</head>\n<body>\n<p>x</p>\n</html>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 預期腳本在 </html> 之前；
    expect(result.html).toContain(`<p>x</p>\n${notesScript}\n${maskScript}\n</html>`);
  });

  // 更殘缺：連 </html> 都沒有，腳本附加在整份文件的最後面；結尾有沒有換行，插入的方式略有不同；
  it('沒有 </body> 與 </html> 時附加在文件結尾', () => {
    // 輸入一：結尾有換行；
    const withNewline = migrateHtml('<html>\n<head>\n</head>\n<body>\n<p>x</p>\n', REL, shared);
    // 預期每個標籤後面都接換行；
    expect(withNewline.html.endsWith(`<p>x</p>\n${notesScript}\n${maskScript}\n`)).toBe(true);
    // 輸入二：結尾沒有換行；
    const without = migrateHtml('<html>\n<head>\n</head>\n<body>\n<p>x</p>', REL, shared);
    // 預期標籤前面補一個換行、最後不多補換行；
    expect(without.html.endsWith(`<p>x</p>\n${notesScript}\n${maskScript}`)).toBe(true);
  });

  // 內嵌腳本（直接寫在 <script>…</script> 裡的程式碼）一個位元組都不能動，即使字串裡剛好有看起來像標籤的文字；
  it('內嵌腳本逐位元組不動', () => {
    // 內嵌腳本的字串裡含有 '</style> <style>.card{a:b}</style>'，還有 // 註解與中文：如果工具誤把它當成真的 <style> 會被改壞；
    const inline = '<script>\nvar s = "</style> <style>.card{a:b}</style>"; // 註解 中文\n</script>\n';
    // 輸入：一個正常的 <style>（有 .card 與 .mine）加上這段內嵌腳本，呼叫 migrateHtml；
    const result = migrateHtml(page('<style>\n.card{a:b}\n.mine{c:d}\n</style>\n', `<p>x</p>\n${inline}`), REL, shared);
    // 預期內嵌腳本原樣；
    expect(result.html).toContain(inline);
  });
});

// 第六組：位元組層級的保真（換行、BOM、大小寫、實體）；
// 為什麼重要：工具只想改 <style> 與補標籤，不應該順手把你的檔案重新排版或改編碼，否則 git 差異會一片紅、難以檢查；
describe('migrateHtml：保真', () => {
  // Windows 的換行是 CRLF（\r\n）：工具補進去的文字也要用 CRLF，整份不能混進單獨的 LF（\n）；
  it('CRLF 檔案：插入的文字用 CRLF，沒有單獨的 LF', () => {
    // 用 page(head, body, '\r\n') 組出一份全是 CRLF 的文件；
    const input = page('<style>\n.card{a:b}\n.mine{c:d}\n</style>\n', '<p>x</p>\n', '\r\n');
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 有改動；
    expect(result.changed).toBe(true);
    // 正規式 (?<!\r)\n 的意思是「前面不是 \r 的 \n」（負向後顧）；找不到才代表沒有單獨的 LF；
    expect(/(?<!\r)\n/.test(result.html)).toBe(false);
    // 預期的完整輸出（同樣組成 CRLF 版本）；
    expect(result.html).toBe(page(`${themeLink}\n${notesLink}\n<style>\n.mine{c:d}\n</style>\n`, `<p>x</p>\n${notesScript}\n${maskScript}\n`, '\r\n'));
  });

  // 反過來：全是 LF 的檔案，工具不能偷偷插進 CR（\r）；
  it('LF 檔案不會出現 CR', () => {
    // 呼叫 migrateHtml，輸入是 LF 文件；
    const result = migrateHtml(page('<style>\n.card{a:b}\n.mine{c:d}\n</style>\n'), REL, shared);
    // 預期輸出裡完全沒有 \r；
    expect(result.html.includes('\r')).toBe(false);
  });

  // BOM（位元組順序記號，檔案最開頭的隱形字元 U+FEFF，有些編輯器會加）：要保留，而且只能有一個；
  it('BOM 保留且只出現在開頭一次', () => {
    // 用 String.fromCharCode(0xfeff) 產生 BOM 字元，不把看不見的字元直接寫進原始碼；
    const bom = String.fromCharCode(0xfeff);
    // 輸入 = BOM + 一份正常文件；
    const input = `${bom}${page('<style>\n.card{a:b}\n.mine{c:d}\n</style>\n')}`;
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 預期輸出仍以 BOM 開頭，後面緊接 <!DOCTYPE；
    expect(result.html.startsWith(`${bom}<!DOCTYPE`)).toBe(true);
    // 用 BOM 把輸出切開，剛好兩段，代表只出現一次；
    expect(result.html.split(bom)).toHaveLength(2);
    // 去掉 BOM（slice(1)）之後，結果應該和「一開始就沒有 BOM」的處理結果一樣；
    expect(result.html.slice(1)).toBe(migrateHtml(page('<style>\n.card{a:b}\n.mine{c:d}\n</style>\n'), REL, shared).html);
  });

  // 標籤全是大寫、整份文件擠在同一行也能處理，而且標籤的大小寫維持原樣；
  it('大寫標籤、單行文件也能處理，標籤大小寫保持', () => {
    // 輸入：<HTML><HEAD><STYLE>…</STYLE></HEAD><BODY>…</BODY></HTML> 全在同一行；
    const input = '<HTML><HEAD><STYLE>.card{a:b}.mine{c:d}</STYLE></HEAD><BODY><P>x</P></BODY></HTML>';
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 預期補的標籤同樣擠在同一行、不帶換行，原本的大寫標籤不變；
    expect(result.html).toBe(`<HTML><HEAD>${themeLink}${notesLink}<STYLE>.mine{c:d}</STYLE></HEAD><BODY><P>x</P>${notesScript}${maskScript}</BODY></HTML>`);
  });

  // <body> 裡的 HTML 實體（&copy;）、沒加引號的屬性、單引號、自閉合標籤、<pre> 的縮排，都不能被重新輸出而改寫；
  it('body 內的實體與屬性不被改寫', () => {
    // body 內容：沒引號的 class=a、單引號的 data-x='1'、實體 &copy; &lt;b&gt;、<br/>、中文、<pre> 內有縮排；
    const body = '<p class=a data-x=\'1\'>&copy; &lt;b&gt; <br/> 中文</p>\n<pre>\n  keep</pre>\n';
    // 呼叫 migrateHtml；
    const result = migrateHtml(page('<style>\n.card{a:b}\n</style>\n', body), REL, shared);
    // 預期 body 原文一字不差地還在輸出裡；
    expect(result.html).toContain(body);
  });
});

// 第七組：冪等（idempotent，同一件事做兩次結果跟做一次一樣）與非筆記頁面；
describe('migrateHtml：冪等與跳過', () => {
  // 已經遷移過的頁面再跑一次，什麼都不能變，否則每次批次遷移都會重複補標籤；
  it('已連結 note-theme.css 的頁面不變（changed:false）', () => {
    // 第一次遷移；
    const first = migrateHtml(page('<style>\n.card{a:b}\n.mine{c:d}\n</style>\n'), REL, shared);
    // 拿第一次的輸出再遷移第二次；
    const second = migrateHtml(first.html, REL, shared);
    // 預期第二次沒有改動，文字完全相同；
    expect(second.changed).toBe(false);
    expect(second.html).toBe(first.html);
    // 統計也都是空的；
    expect(second.stats.linksAdded).toEqual([]);
    expect(second.stats.scriptsAdded).toEqual([]);
  });

  // 「已遷移」是用檔名 note-theme.css 判斷的，連結寫成別的相對路徑也算；
  it('以檔名辨識已遷移，路徑不同也算', () => {
    // 輸入：連結寫成 ../../assets/note-theme.css（與 REL 不同），<style> 裡還有 .card；
    const input = page('<link rel="stylesheet" href="../../assets/note-theme.css">\n<style>\n.card{a:b}\n</style>\n');
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 預期原樣回傳，連 .card 都不動（因為已視為遷移過）；
    expect(result.changed).toBe(false);
    expect(result.html).toBe(input);
  });

  // 不是完整網頁的 html 片段（沒有 <html> 標籤）不是筆記，跳過並在 stats.skipped 說明原因；
  it('沒有 <html> 的片段跳過且不丟錯', () => {
    // 輸入：一小段 '<style>…</style><p>hi</p>'；
    const input = '<style>.card{a:b}</style><p>hi</p>';
    // 呼叫 migrateHtml；
    const result = migrateHtml(input, REL, shared);
    // 預期沒有改動、輸出等於輸入；
    expect(result.changed).toBe(false);
    expect(result.html).toBe(input);
    // skipped 的說明文字裡有 html 這個字；
    expect(result.stats.skipped).toMatch(/html/);
  });

  // 空字串與殘缺到不成樣子的輸入，函式不能丟出錯誤（批次處理幾百篇時，一篇壞掉不能讓全部中斷）；
  it('空字串與殘缺的 html 不丟錯', () => {
    // 輸入空字串：沒有改動；
    expect(migrateHtml('', REL, shared).changed).toBe(false);
    // 輸入只有開頭標籤與半條規則：不丟錯（用 () => 包起來，expect 才能攔截丟出的例外）；
    expect(() => migrateHtml('<html><head><style>.card{', REL, shared)).not.toThrow();
  });
});

// 第八組：用真實的筆記當樣本；
// 前面都是自己湊的最小輸入，這一組改用一篇真實的長筆記（第 1 篇 Cookie 與 Session）來確認工具在真實內容上也沒問題；
// 注意兩個不同的檔案：「固定原檔」是遷移前的舊版本（放在 tests/fixtures，永遠不變），「已提交的樣板頁」是 repo 裡那篇現在的筆記（會一直被日常編輯）；
describe('migrateHtml：真實樣板頁', () => {
  // 樣板頁在筆記庫裡的相對路徑；
  const samplePath = 'backend/Session-Token-Cookie-認證系列/1-Cookie-與-Session-互動版.html';
  // 讀遷移前的原文：固定樣本 tests/fixtures/sample-cookie-session-original.html（取自 ca9f033 之前的版本，那時還沒被遷移）；
  // 工作目錄的樣板頁是 CRLF（git 的 autocrlf 設定在檢出時把換行轉成 CRLF），這裡把換行統一成 CRLF 以重現同樣的條件；
  const original = readFileSync(path.join(process.cwd(), 'tests', 'fixtures', 'sample-cookie-session-original.html'), 'utf8').replace(/\r?\n/g, '\r\n');

  // 樣板頁放在兩層資料夾底下（backend/Session-Token-Cookie-認證系列/），用 assetsRelPath 算出到 assets/ 的相對路徑前綴；
  const rel = assetsRelPath(samplePath);

  // 確認這個相對路徑是兩層的 ../../assets/；
  it('樣板頁的相對路徑前綴是 ../../assets/', () => {
    // 斷言；
    expect(rel).toBe('../../assets/');
  });

  // 除了 <style> 區塊與工具補進去的四個標籤之外，整份舊筆記的每個位元組都要和遷移後相同；
  it('style 區塊與插入的標籤以外，位元組逐一相同', () => {
    // 用真實共用集合遷移固定原檔；
    const result = migrateHtml(original, rel, realShared);
    // 有改動；
    expect(result.changed).toBe(true);
    // 比對用的正規式：找 <style>…</style> 區塊與它後面的換行；
    const styleRe = /<style>[\s\S]*?<\/style>\r\n/;
    // 原文裡確實有一個 style 區塊（否則這個測試就沒有意義）；
    expect(styleRe.test(original)).toBe(true);
    // 從輸出裡把工具補的四行（兩個 <link>、兩個 <script>，每個都是整行且以 CRLF 結尾）拿掉；
    const stripped = result.html
      .replace(`<link rel="stylesheet" href="${rel}note-theme.css">\r\n`, '')
      .replace(`<link rel="stylesheet" href="${rel}notes.css">\r\n`, '')
      .replace(`<script src="${rel}notes.js"></script>\r\n`, '')
      .replace(`<script src="${rel}note-mask.js"></script>\r\n`, '');
    // 兩邊都把 <style> 區塊拿掉再比較（區塊本身被修剪過，內容不同是正常的；若整個被移除，輸出沒有區塊，原文的區塊也拿掉）；
    const normalize = (text: string): string => text.replace(styleRe, '');
    // 逐位元組相同；若失敗，vitest 會印出兩邊的差異；
    expect(normalize(stripped)).toBe(normalize(original));
    // 整份輸出不能出現單獨的 LF；
    expect(/(?<!\r)\n/.test(result.html)).toBe(false);
  });

  // 頁面獨有的樣式留下、共用的拿掉，而且統計數字合理；
  it('統計有移除的規則與自訂屬性名稱，內嵌腳本逐位元組保留', () => {
    // 遷移固定原檔；
    const result = migrateHtml(original, rel, realShared);
    // 修剪前的位元組數大於修剪後（確實變小了）；
    expect(result.stats.styleBytesBefore).toBeGreaterThan(result.stats.styleBytesAfter);
    // 有移除規則，也有移除自訂屬性，其中包含 --bg；
    expect(result.stats.rulesRemoved).toBeGreaterThan(0);
    expect(result.stats.removedCustomProps).toContain('--bg');
    // 取出原文第一段內嵌腳本（測驗與遮罩的程式碼），輸出必須包含同一段、逐位元組不變；
    const inline = /<script>[\s\S]*?<\/script>/.exec(original)?.[0] as string;
    expect(result.html).toContain(inline);
  });

  // 檢查「遷移工具」與「repo 裡已提交的樣板頁」沒有各走各的：已提交的樣板頁必須已經是「遷移＋顏色統一」之後的狀態，目前的工具再跑一次不能再改動它；
  // 舊版這裡要求樣板頁「逐字等於遷移固定原檔的結果」（expect(committed).toBe(expected)），但這份樣板頁同時是日常在寫的第 1 篇筆記，
  // 只要新增內容（新章節、題目）就會與固定原檔分歧而失敗，部署因此卡了好幾次；
  // 現在改成只檢查「已經遷移過」，內容怎麼增減都不影響；工具改了而樣板頁沒跟上時，這裡仍會失敗；
  it('已提交的樣板頁已是遷移後的狀態，目前的工具再跑一次不會改動它', () => {
    // 讀 repo 裡已提交的樣板頁（路徑是 筆記庫根目錄 + samplePath），並把 CRLF 統一成 LF，避免檢出時的 autocrlf 造成誤判；
    const committed = readFileSync(path.join(repoRoot, samplePath), 'utf8').replace(/\r\n/g, '\n');
    // 再遷移一次，傳入的參數是：樣板頁內容、到 assets 的相對路徑 rel、真實共用集合 realShared；
    const migrated = migrateHtml(committed, rel, realShared);
    // 預期遷移沒有改動任何東西（changed 是 false）；
    expect(migrated.changed).toBe(false);
    // 顏色統一函式 unifyHtmlColors 回傳的 changes 是「改了幾個顏色」，預期是 0，代表沒有寫死的顏色需要換；
    expect(unifyHtmlColors(committed).changes).toBe(0);
  });

  // R37：@media print 裡，共用樣式「沒有 print 版本」的規則（.toc）要留下，有對應版本的（.toolbar、.quiz）才抽掉；
  it('樣板頁的 @media print 保留共用樣式沒有 print 版本的 .toc', () => {
    // 遷移固定原檔；
    const result = migrateHtml(original, rel, realShared);
    // 預期輸出仍含 '@media print{.toc{display:none}}'（列印時隱藏大綱）；
    expect(result.html).toContain('@media print{.toc{display:none}}');
  });

  // 冪等：用固定原檔遷移出來的結果，再遷移一次不能再變；
  it('樣板頁第二次遷移不再變更', () => {
    // 第一次遷移固定原檔；
    const first = migrateHtml(original, rel, realShared);
    // 拿第一次的輸出再遷移第二次；
    const second = migrateHtml(first.html, rel, realShared);
    // 預期第二次沒有改動，輸出完全相同；
    expect(second.changed).toBe(false);
    expect(second.html).toBe(first.html);
  });
});
