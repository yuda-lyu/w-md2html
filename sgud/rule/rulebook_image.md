# 規則帳本:圖表名與圖片

本檔為 `rulebook.md` 之分冊(2026-12-26 起,只搬移),總說明與〈分冊索引〉見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依〈分冊索引〉找到所在之檔.

## R-FIGREF-01 圖表名只取「圖n」「表n」所在之文字;取代後對不上之 `{…}` 須警告

- 規則:①`WMd2html` 之 `cvItemNum` 取圖表名一律經 `getItemName`:以「註解或標籤」為單位由左而右掃描該行(註解整段略過;標籤屬性值可含 `<`、`>`,故其他標籤屬性值內的「`<img`」字樣不是圖片),標籤名為 `img` 且 `getAttr` 取得之 `src` 非空者整個移除(`getAttr` 逐屬性解析,名稱與分隔只認 HTML 空白 `[ \t\n\f\r]`、不含 U+00A0,名稱不分大小寫、重複屬性取第一個、值可為雙引號/單引號/無引號且無引號值至空白或 `>` 為止);有移除圖片時,再移除「內容只剩空白、標籤、註解與被移除之圖片(至少一個)」之連結 `<a>…</a>`(否則 html2str 會輸出其 href;原本就沒有文字之連結不動);接著 `html2str`,**有移除圖片且純文字已不含「圖n/表n」**(原本只在被移除之 img 或其他標籤之屬性內)即非圖題、回傳 null 不登記(該行仍照舊佔用編號);其餘照舊去掉「圖n」→ trim → 包成 `{名}`.**無 src 或 src 為空之 img 不移除**(html2str 對其只輸出 alt,同修前);**沒有移除任何 img 之行走與修前逐字相同之路徑**.②寫檔前(模板取代與後處理之後)對最終輸出 `h` 呼叫 `getUnresolvedRefs(h)`,輸出之可見文字中仍有 `{…}` 即經 `warn()` 發出警告 `warning: N reference(s) match no figure/table name`(**訊息只含筆數,不含 md 原文**,去重、依首次出現順序計數),不中斷轉換、不改回傳值('ok').**通道(2026-12-12,主控裁示 ⑥,dspec 診斷輸出與遮罩 D2/D3)**:`opt.funLog` 為函數時改交 `funLog(msg, { fn: 'w-md2html WMd2html', reason: 'unresolved', names })`——原文 `{…}` 之陣列只在 `names`(交給使用端自己之出口),console 不輸出、不須 `opt.debug`;未給(或非函數)時預設只以 `console.log` 輸出該筆數一行(通道維持 `console.log`,與修前相同,不改 `console.warn`);`funLog` 拋錯與回傳之 rejection 皆忽略,不中斷轉換(回傳值只要有 `then` 函數即掛 `then(null, () => {})`,不以 `ispm` 之 `Object.prototype.toString` 標籤判斷——自設 `Symbol.toStringTag` 之 rejected Promise 標籤判不出,會成為未處理之拒絕;`then` 拋錯亦被忽略,2026-12-12 外審 #5);偵測本身失敗(`getUnresolvedRefs` 拋錯)時同通道發出 `warning: failed to check unresolved references`,第二參數為 `{ fn, reason: 'failed', err }`.
- why(取名):`html2str`(wsemi)把 `<img>` 轉成「alt [src]」文字是通用 html→純文字之設計,不是缺陷;需要的是「圖題文字」,故由呼叫端(本套件)先移除有 src 之 img,不在 wsemi 改(改了影響其他呼叫者,且圖題語意之判斷本就屬本套件).**修 bug 的範圍限定在「修前必定出錯」那一類輸入(同行有 src 之 img),其餘路徑要能證明與修前逐字相同**:截斷「圖n」之前的文字、移除 svg、移除無 src 或 src 為空之 img、一律清除空連結都曾試過,皆改變修前已可解析之輸出(sol 外審實例:`{前文⏎ 甲}`、svg 內文字之圖名、`<img alt="圖n 甲" src=''>`、原本就空之連結).
- why(警告):判準定為「輸出的可見文字中仍殘留之 `{…}`」,即下游 docx 檢查(`checkDocxTables`)會報「大括號殘留」者.以**最終輸出之 DOM**(jsdom,`import(clib)` 動態載入,同 md2html.mjs 慣例)為準:①文字節點內之 HTML 空白(含軟換行)折疊為單一空白;②`code, pre, style, script, math, .katex, .katex-error` 以 `\n` 取代;③inline 元素白名單以外之元素前後插 `\n`;④取 `textContent`(再折疊連續空白)後以 `/\{[^{}\n]*\}/g` 取出,再濾除大括號內只有空白者(分兩步,R-SCAN-01).**不採「在 md 原文上排除」**:`walkTokens` 收集 token raw 後自 md 刪除或計次差,曾因 token raw 與 md 文字不盡相同(引用/清單已去前綴、表格 `\|` 與 `\[` 已還原、CR 已正規化、圖片 alt 不渲染 codespan、html 區塊範圍由 marked 判定)而漏警或誤報(sol 外審前三輪共 31 條,多數屬此);渲染後 DOM 就是輸出本身,排除範圍即元素.排除 `.katex` 因 KaTeX 同時輸出 MathML 與含字面大括號之顯示層(`\{x\}`);`style` 因其內容不是可見文字——套件自身樣式之多行 CSS 折疊空白後變單行,自訂模板(`htmlTemp`)於 body 內放置之 `<style>` 亦可含單行之 `{…}`(樣式類選項值不能含大括號,見 R-STYLEOPT-01);`script` 因自訂模板(`htmlTemp`)中可有 script(使用者內容中者 md2html 清洗時已移除).代價/語意:逸出之 `\{x\}` 在輸出中是可見文字故會列出;屬性值(alt/title/href)不是可見文字不檢查;軟換行折疊為空白(列 `{跨行 引用}`);區塊邊界依元素種類不依 CSS 實際顯示.警告為非致命訊息(缺圖已於 2026-10-29 改為 reject,見 R-IMGREF-01);2026-12-12 起預設通道只印筆數、原文改經 `funLog` 之 `names`(修前預設即把 md 原文印至 console,使用端以 `funLog` 無從控制,見上).`getUnresolvedRefs` 於圖片 `src` 寫入之前執行,解析之 html 只含佔位符、不含 base64(R-IMGREF-01),可見文字不受影響.
- 單一擁有者(2026-12-30 起):`src/_htmlScan.mjs` 之 `replaceTags`、`findAttr`、`getAttr`(標籤與屬性之掃描,與 R-IMGREF-01 共用,單一定義;引號規則見 R-SCAN-01)與 `removeEmptyLinks`(移除圖片後留下之無文字連結);`src/_cvMd.mjs` 之 `getItemName`(取名)、`cvItemNum`(編號與取代);`src/WMd2html.mjs` 之 `getUnresolvedRefs`(偵測)與寫檔前之警告輸出段.md2html(瀏覽器端)不處理圖表編號.`walkTokens` 只登記 image 與 html token 內 `<img>` 之本機圖(R-IMGREF-01),不涉圖表名.
- 盤點指令:`git grep --untracked -n "html2str" -- src`,應只有 `import` 與 `getItemName` 內一處;`git grep --untracked -n "warning:" -- src` 應為 `WMd2html.mjs` 之 JSDoc 一行與 `warn(` 呼叫兩處(unresolved、failed);`getItemName` 在 `src/_cvMd.mjs`;`git grep --untracked -nE "console\.(log|warn|error)\(" -- src` 之非註解站點應只有 `warn` 內預設通道一處(輸出之任何文字不得含 md 原文,新增輸出站點須對照 dspec 診斷輸出與遮罩);`git grep --untracked -n "import(clib)" -- src` 應有 md2html.mjs 一處、WMd2html.mjs 兩處(`getUnresolvedRefs`、R-IMGFD-01 之 `chkImgFdLimit`).
- 站點全集與判準(2026-10-25):

| 站點 | 判準 |
|---|---|
| 無 img 之圖題寫法(純文字行、單/雙層 `<div>`、全形標點、`**圖n 名**`、標題、清單、表格列、連結、`<b>`、`<table><caption>`、多區塊、圖題內 `<svg>`、同一文字行內「圖n」之前的字、空連結、U+00A0、title 內含 `<img`) | 已套(保持修前行為):21 種寫法整份輸出 html 與修前逐字相同(`diff-old-new.mjs` 組 A),既有 `genNumForPicAndTab` 與 `reportTrue.html` 比對 |
| 多行圖題(img 與圖題分行) | 已套(同修前),有測試 |
| 單行圖題:有 src 之 img 在圖題前/後、帶 alt、alt/title 值含 `>`、未加引號之 `SRC=… ALT=…`、大寫標籤、包在 `<a>`、`<a><span>`、`<a>` 含註解;表區塊同 | 已套,有測試 |
| 無 src(srcset)、src 為空、alt 值內含「 src=」、重複屬性 `src='' src='x'`、屬性間 U+00A0、`data-x=a=src=x`、註解內或其他標籤屬性值內之「<img」,且 alt 為圖題文字 | 已套(保持修前行為),有測試 |
| 有移除圖片之行,與圖片無關且原本就沒有文字之連結 | 已套(不動,同修前取名規則),有測試 |
| 「圖n」只在有 src 之 img 之 alt,或只在其他元素之屬性(`data-note="圖n"`) | 已套:不登記、仍佔用編號(同修前)、不覆寫真圖題,有測試 |
| `href` 內含「圖n」;連結同時包住圖片與圖題文字(名帶 `[href]`);`<img 'src=x'>` 類畸形屬性;img 標籤之屬性跨多行 | 已知限制:html2str 輸出 href 文字或解析器容錯行為與本函式不同;`cvItemNum`、`cvPicRef` 皆逐行處理;無測試 |
| 圖題以 Markdown 修飾字元包住、在標題/清單/表格列/連結內,圖題後同行另有區塊文字(含真 `<table>` 儲存格)或 Markdown 圖片語法/連結 | 已知限制,與修前行為相同(名稱含修飾字元或多餘文字而對不上;對不上時由警告列出) |
| 同行出現兩個「圖n」;純 `圖n`(無名)使內文 `{}` 被取代成編號;同行兩個 `<img src="…">` 使 `cvPicRef` 丟 `size(s)!==2` | 範圍外,修前既有,未動 |
| `getUnresolvedRefs` 排除:`<pre>`(圍欄/縮排/html 區塊/未閉合含外層容器)、`<code>`(行內碼、註腳內、表格內含 `\|`、html 行內)、數學式(`$…$`、含強調字元、單 `$` 跨行、`$$…$$`、顯示層含 `\{x\}`、使用者 `<math>`、無法解析之 `.katex-error`)、套件自身 `<style>`、自訂模板 `<script>` | 已套,有測試 |
| `getUnresolvedRefs` 檢查:段落、標題、引用、清單、表格儲存格、註腳正文、逸出之 `\{x\}`、`{**x**}`(列 `{x}`)、軟換行(列折疊後 `{a b}`)、取代模板符號後才形成者(`{甲{title}乙}`) | 已套,有測試 |
| `getUnresolvedRefs` 不列:屬性值、跨段落/跨區塊/跨 `<br>`/跨程式碼之大括號、`{}`、`{ }`、已被換成檔名之 `{title}`;巢狀 `{{x}}` 列最內層;相鄰文字節點之連續空白折疊後相同者只列一次 | 已套,有測試 |
| `<slot>`/svg `<tspan>` 等預設連續顯示卻不在 inline 白名單內之元素;`textarea`(預設 pre-wrap);`hidden`、svg `<defs>`;`<input value>`;CSS `display:inline` 之 div;使用者自稱 `class="katex-error"` 之正文;註腳標號 CSS 方括號 | 已知限制:依元素種類判定,不依實際顯示;無測試 |
| 取代本身(`replaceAll`)仍作用於整份 md,含程式碼區塊內之 `{圖名}` | 修前既有行為,本輪不改 |

- 警告通道之測試:`test/unit-WMd2html-out.test.mjs`(預設只印筆數且不含原文;`funLog` 收到 `(msg, { fn, reason: 'unresolved', names })` 且 console 靜默;`funLog` 拋錯或 rejection 不中斷,含自設 `Symbol.toStringTag` 之 rejected Promise 與 `then` 拋錯之 thenable 無未處理之拒絕;非函數之 `funLog` 退回預設;無對不上引用時不輸出;偵測失敗之 `failed` 路徑);`unit-genNumRefs`、`unit-md2html-jsdom` 之警告斷言改以 `funLog` 之 `names` 收集.
- 測試:`test/unit-genNumRefs.test.mjs`(18 條:圖單行/多行、表單行/多行、單行 img 各種寫法(alt、屬性含 `>`、未加引號、包在連結內、連結含 span/註解)、維持修前取名(svg、前綴、多區塊、無 src、src 為空、alt 含 src=、重複屬性、U+00A0、註解內與屬性值內之 `<img`、無關連結、`data-x=a=src=x`)、img alt 或其他屬性中之「圖n」非圖題、非圖題行之其餘文字(含半形 n)不成為圖表名、引用不存在之警告、排除位置不誤報、標題/引用/清單/使用者 style script、html 程式碼與未閉合 pre、可見文字判準(逸出列出、屬性不列)、軟換行/跨區塊/跨 br/跨程式碼/巢狀/空白折疊、相同文字他處與表格 `\|`、數學式(含 `\{x\}`)與註腳與 CRLF、MathML 與 fontFamilies、自訂模板 script、模板符號、無誤報;警告以完整相等比對並驗證警告中之數量).指令:`npx mocha --no-parallel "test/unit-genNumRefs.test.mjs" --timeout 180000`.
- 變異驗證(2026-10-25,`./tmp/md2html-run02/mkmut.mjs` 於複本逐一改動 src 後跑上列測試,34 種皆被抓到,括號為失敗條數):A 不移除任何 img(6)、B 拿掉警告(9)、K 警告中數量錯誤(9)、C1 不排除 code(5)、C2 不排除 pre(1)、D1 不排除 katex-error(1)、D2 不排除 math(1)、D3 不排除 .katex(1)、D4 不排除 style(17,全敗)、D5 不排除 script(1)、E 拿掉「有移除圖片且純文字已不含圖n即不登記」(1)、F1 區塊間不插換行(1)、F2 把 div/article/search 當 inline(1)、F3 不折疊文字節點空白(1)、Z 不折疊跨節點連續空白(1)、G 標籤正規式不認屬性值內 `>`(1)、H 被排除元素以空字串取代(1)、I 無 src 之 img 亦移除(1)、J src 為空之 img 亦移除(1)、L 不去重(2)、M 大括號可跨行(1)、N 允許空白內容之大括號(1)、O 屬性分隔認 JS 的 `\s`(1)、P 屬性名稱區分大小寫(1)、Q 不認無引號屬性值(1)、R 重複屬性取最後一個(1)、S1 不移除移除圖片後留下之空連結(6)、S3 空連結只認內容為空白(1)、S4 不要求連結內有被移除之圖片(1)、Y 空連結內不認註解(1)、U 於模板符號取代之前判定(1)、V 只掃描 img 標籤(1)、W 不認註解(1)、X 無引號屬性值遇等號或引號即結束(1).修前(`git show HEAD:src/WMd2html.mjs` 複本)跑同一檔:17 條中 14 條敗,不敗之 3 條為「不應警告」類(MathML 與 fontFamilies、自訂模板 script、只有程式碼與數學式含大括號),修前無警告功能故本就不敗.
- 設計歷程(2026-10-24~25,六輪 sol 外審共 60 條,run01 第 1~3 輪 11/12/8 條、run02 第 4~6 輪 11/8/10 條):初版「token raw 排除 + 計次差」與「`slice` 到圖n所在行」被指出多條回歸與漏警,改為上述兩項簡化;以變異殺不死為準移除了冗餘選擇器(`annotation`、`.katex-display`);第 6 輪起發現已屬畸形輸入與顯示層細節,餘者列入已知限制,不再續審.

## R-IMGREF-01 本機圖片一律先登記為佔位符,於 md 轉 html 完成後才寫入 src;缺圖 reject;base64 有總量上限

- 規則:①md 語法圖(`walkTokens` 之 image token)與原始 `<img>` 標籤之 `src`(`walkTokens` 之 html token,區塊與行內皆是,呼叫 `cvPicRef(token.text)`:以 `replaceTags` 逐標籤掃描[註解整段略過],只處理標籤名為 `img`[不分大小寫]者,`findAttr` 取第一個名稱完整相等之 `src`[值可為雙引號/單引號/無引號,`data-src` 與他屬性值內之 `src` 字樣皆非],非空且為本機圖時整個屬性改寫為 `src="佔位符"`;一段文字可有任意多個標籤、標籤屬性可跨行;程式碼區塊與行內碼不是 html token 故不處理;不再逐行、不再有 `size(s)!==2`;2026-10-31 由「逐行 `split('src="')` 且須恰一個」改此,見破壞性變更紀錄)之本機圖皆只經 `regImg(ref)` 登記:以 **md 所在資料夾**解析為絕對路徑(絕對路徑照用,不做 cwd 優先回退、不解碼 `%XX`;引用內之 `{title}` 於解析之前先取代為來源檔名之原文 `nameIn`〔不逸出〕,2026-12-29,故檔名或所寫路徑本身含 `{title}` 字面之圖檔無法引用),回傳佔位符 `${phImg}${編號}`(同一檔共用一個)取代 `src`;非本機圖(空值、`^[A-Za-z][A-Za-z0-9+.-]+:` 之協定[至少 2 字元,磁碟代號 `C:\` 不是協定]、`//`、`#` 開頭)回傳 null,維持原值、不檢查、不 reject;是否為本機圖以**所寫之引用**判定(取代 `{title}` 之前),故來源檔名以 `#` 起首者之 `{title}.png` 仍為本機圖.②`md2html` 完成並套模板、`getUnresolvedRefs` 偵測後,`fillImgs(h)` 一次處理:掃 `src="${phImg}(\d+)"` 得各圖引用次數(未出現於輸出者不檢查);**任一被引用之圖檔不存在即 reject**,訊息 `N image file(s) do not exist:` 之後逐行列出全部缺圖絕對路徑(去重);`imgConvertToBase64=false` 時寫入路徑原樣(`path.resolve` 之原生形式,Windows 為反斜線,不做百分比編碼,僅逸出屬性值內 `& " < >`),不讀檔不轉碼;`true` 時先以原檔大小估算 `Σ ceil(n/3)*4*引用次數`,超過 `IMG_BASE64_MAX_CHARS`(2^27 字元)即 reject(訊息含張數、檔案 MB、估算字元數、上限與建議改用 `imgConvertToBase64=false`),再依序以 `wi.base64(fp,'png')` 轉碼(各檔一次,同檔多處共用字串),轉碼後累計實際字元數超過上限再 reject(JPG、SVG 轉 PNG 後可能遠大於原檔).③`phImg` 每次轉換為 `wmd2htmlimg` 加 wsemi `genID()`(隨機;不得用 `Math.random` 或固定字串),md、`htmlTemp` 或標題含該字串即再加 `x` 直到不含,使 md 與模板內之任何文字(含轉換中才成形者)不被當成佔位符(2026-12-29;過去為固定字串).④輸出不得含佔位符:`resetRefs(mdh)` 把未成為 `src` 屬性之佔位符(引號不成對時,`<img …>` 字樣可落在他標籤之屬性值內)還原為該編號首次登記時之引用文字(`refsImg`,只逸出 `"`、`<`、`>`),須在 `chkImgFdLimit` 之前,還原之文字同受檢查.
- ⑤**判讀只有一處**(2026-12-30,mh1990):何者為圖片引用由 `src/_cvMd.mjs` 之 `cvMd` 決定(圖表編號 → 登記引用 → 解析與清洗),轉檔(`WMd2html`)與列出引用(`getImgRefs`)皆經它,兩者只在 `regImg({ ref, text, fp })` 與清洗後之處理不同;不得另寫解析器設定或標籤掃描.`regImg` 回傳編號即以佔位符取代 `src`,回傳 null 即維持原值.`WMd2html` 對非本機圖回傳 null;`getImgRefs` 對非空之引用一律登記(`keepOther: true`),其非本機圖之去留仍須由清洗依協定決定,故 md 語法圖保留協定(協定加佔位符),原始 `<img>` 照原樣另加一個暫時之 `data-` 屬性,清洗後仍有 `src` 者才算.
- ⑥`getImgRefs(md, opt)`(`src/getImgRefs.mjs`,掛於 `WMd2html.getImgRefs`):回傳依輸出順序之 `{ ref, path }`,同一 `ref` 一項;不讀圖、不寫檔、不連網;`md` 非字串與 `opt.fdIn` 無效者 reject(`rd.strictPath`),`opt.title` 給了而非字串者視為未給;`imgFdLimit` 不屬本函數.`src` 為空者不列;`<template>`、`<textarea>` 內之本機圖照列(轉檔時同樣登記,缺圖即 reject).
- why 佔位符(不在 `md2html` 之前或 `walkTokens` 內直接寫路徑/base64):①**DOMPurify 會移除值為 Windows 絕對路徑(`C:\…`)之 `src`**(視為未知通訊協定,實測 `<img src="C:\x.png">` 清洗後成 `<img>`),絕對路徑只能於清洗之後寫入——審計 md2docx-run01 §7.2 預期「改寫 href 即可」未涵蓋此點;②base64 資料不進 marked、DOMPurify、jsdom:修前清洗後堆積約為 html 字元數之 35 倍,預設堆積(4288MB)下約 80~100MB 圖片即 OOM 中止行程(離開碼 134,呼叫端收不到 reject);改後 150 張(82MB)RSS 649MB(修前約 4294MB)、耗時 5.3s(修前約 30s).
- 上限常數 `IMG_BASE64_MAX_CHARS = 2 ** 27` 之依據(2026-10-29,Node v24.22.1,1600x900 雜訊 PNG 每張 0.52MiB,量測腳本副本見任務證據夾 `md2html-run01-evidence/scripts/meas-run.mjs`,`./tmp/` 已清):圖片不經 DOM 後峰值記憶體隨 base64 字元數線性成長(RSS 約 4.5~5 倍、堆積約 1~2 倍):150/300/450/600 張(1.09/2.18/3.27/4.36 億字元)RSS 649/1091/1527/1982MB;750 張(5.45 億字元)超過 V8 字串上限(536,870,888)丟 `Invalid string length`;245 張(1.78 億字元)於 `--max-old-space-size=384`(堆積上限 576MB)通過、300 張於同設定 OOM、於 512 通過.取 2^27(約 96MiB 之 PNG,與審計「約 80 MB 量級」一致)於 576MB 堆積上限下有約 1.3 倍餘裕;**可提高**(實測 4288MB 預設堆積下 4.36 億字元仍通過),但小堆積機器風險隨之增加,未經裁示不提高.
- 單一擁有者(2026-12-30 起):`src/_cvMd.mjs` 之 `regRef`(本機圖之判定、`{title}` 取代、路徑解析)、`cvPicRef`(只由 `walkTokens` 呼叫;`replaceTags` 與 `findAttr` 與 R-FIGREF-01 之 `getItemName` 共用)、`phImg`;`src/WMd2html.mjs` 之 `regImg`(登記)、`resetRefs`、`fillImgs`、`fpsImg`/`refsImg`/`kpFpImg` 與常數 `IMG_BASE64_MAX_CHARS`;`src/getImgRefs.mjs` 之 `regImg` 與依序取出;`wi.base64` 只應出現在 `fillImgs`.`md2html.mjs`(瀏覽器端)不處理檔案路徑,`funWalkTokens` 之契約不變.
- 盤點指令:`git grep --untracked -nE "wi\.base64|path\.resolve\(fdIn|fsIsFile|IMG_BASE64_MAX_CHARS|regImg\(" -- src`:`wi.base64` 應只有 `fillImgs` 內一處;`path.resolve(fdIn` 只有 `_cvMd.mjs` 之 `regRef`;`regImg(` 呼叫只有 `regRef`;`regRef(` 呼叫只有 `cvPicRef` 與 `walkTokens`(`git grep --untracked -n "regRef(" -- src`);`fsIsFile` 於 `WMd2html` 為 fpIn 檢查與 `fillImgs` 缺圖檢查;`cvMd(` 呼叫恰 2 處(`WMd2html.mjs`、`getImgRefs.mjs`),`md2html(` 於 `src` 之呼叫只有 `_cvMd.mjs`.另 `git grep --untracked -nE "cvPicRef\(|replaceTags\(|removeEmptyLinks\(|split\(.*src=" -- src`(5 列):`cvPicRef(` 呼叫只有 `walkTokens` 一處;`replaceTags(` 只有 `getItemName`、`cvPicRef` 與 `getImgRefs`(清洗後之非本機圖)三處;`removeEmptyLinks(` 只有 `getItemName` 一處;無 `split(…src=` 之結果(2026-10-31 前逐行 `split('src="')` 之寫法不得復現).有 `opt.imgFdLimit` 時之拒絕與輸出檢查見 R-IMGFD-01.
- 站點全集與判準(2026-10-29):

| 站點 | 判準 |
|---|---|
| md 語法圖(相對、`./`、子夾、`<…>` 包空白、中文、`& # % '`、絕對路徑) | 已套(`regImg`),有測試 |
| 原始 `<img>` 之 `src`(雙引號/單引號/無引號、等號兩側空白、標籤與屬性名大小寫、他屬性前後、標籤屬性跨行;相對、中文與空白、絕對路徑、`&amp;` 樣式檔名、單引號值含 `"`、雙引號值含 `'`) | 已套(`walkTokens` html token→`cvPicRef`→`regImg`),有測試(2026-10-31 起通用解析;修前只認雙引號) |
| 具協定之網址、`data:`、`//`、`#`、空值(md 語法與原始 `<img>`) | 已套(不處理不 reject),有測試;修前原始 `<img>` 行遇網址丟錯 |
| 引用內之 `{title}`(md 語法與原始 `<img>` 之 `src`;含來源檔名帶 `&`、`'`、`#` 者) | 已套(`regImg`),有測試;其餘屬性(`srcset` 等)不解析路徑,由 `cvOut` 取代 |
| 落在他標籤屬性值內之 `<img …>` 字樣 | 已套(`resetRefs` 還原為原引用),有測試 |
| 缺圖(兩處、兩種模式、多個、重複只列一次、不進輸出者不查) | 已套(`fillImgs` reject),有測試 |
| 總量上限(預檢邊界、逐處計、轉碼後實際長度、路徑模式不受限) | 已套,有測試 |
| 同一段文字多個 `<img>`(同行、混合引號形態、同圖重複、與 md 語法圖同行混用、區塊 `<div>` 內多個且含圖題) | 已套,有測試;修前同行兩個 `src="` 丟 `size(s)!==2`(2026-10-31 修) |
| 屬性名稱須完整相等(`data-src`、`alt` 等屬性值內之 `src=` 字樣不是 `src`);同一標籤重複 `src` 取第一個 | 已套(`findAttr`),有測試;修前 `data-src` 使同行丟錯、`alt` 內之 `src="…"` 被改寫且佔位符殘留 |
| 非 `<img>` 標籤之 `src`(`<video>`、`<source>` 等) | 刻意不處理(README 契約為 `<img>`),有測試;修前被當圖片(缺檔 reject) |
| 程式碼區塊/行內碼內之 `<img …>` 文字 | 已套(不是 html token,不登記不改寫),有測試;修前:行內碼內被改寫(路徑/整段 base64)或缺檔 reject,上色之區塊內佔位符殘留 |
| 表格儲存格、清單、引用區塊、連結內之行內 `<img>`(單引號/無引號/雙引號);HTML 註解內之 `<img>` | 已套(行內 html token / 註解整段略過),有測試 |
| `srcset`、`<picture><source>`、CSS `url()`、`<input type="image">` | 刻意不處理(修前亦不處理),維持原值 |
| 無引號 `src` 值含 `=`、引號、`<`(如 `a.png?x=1`) | 在段落內(行內 html)者 marked(CommonMark)不視為 HTML 標籤而輸出為文字,本套件無從處理,README 已註明請加引號;在 html 區塊內(如 `<div>` 內)者照 html 解析器讀取(2026-12-30,R-SCAN-01),有測試;`<img src=a.png/>` 之值依 HTML 規則為 `a.png/`,`path.resolve` 去尾端分隔符故等同 `a.png`(實測,無測試) |
| 路徑含 `# % %20 & '` 及 `&amp;` 樣式檔名時 Word 是否能解析 | 已實測可解析(見下「Word 探測」);其餘 Word 不可解析之情形(若有)由下游 w-html2docx 之連結檢查報錯 |
| 路徑含 `"` 之逸出 | 有測試但 Windows 無法建此檔名(pending);Ubuntu CI 才會跑 |

- 列出引用之測試:`test/unit-getImgRefs.test.mjs`(回傳之內容與順序;`WMd2html` 實際輸出或缺圖清單為基準之逐案與隨機對照;輸入檢測;不存取檔案系統).
- 測試:`test/unit-imgPath.test.mjs`(45 條 + 1 pending:21 條為路徑模式[md 語法/原始 img/絕對/原生形式/不以 cwd 解析/特殊字元/實體樣式檔名/多處引用/網址/註解內/模板同形/不讀內容]、缺圖 reject[兩模式]、base64[預設內嵌與 `wi.base64` 同、超限訊息、邊界、逐處計、轉碼後實際長度、路徑模式不受限、無本機圖];2026-10-31 新增 24 條為 `describe('原始<img>之src屬性解析…')`:引號形態[雙/單/無引號、等號兩側空白、大小寫、他屬性]×2 模式、同行多個×2、md 語法圖與 `<img>` 混合×2、缺圖列全部×2、屬性名稱完整相等×2、重複 src、引號內含另一種引號與中文空白、標籤屬性跨行×2、非本機圖×2、註解內、非 img 標籤×2、程式碼內×2、表格/清單/引用/連結內×2、圖題與同行多個 img 之交叉引用;2026-12-29 新增 9 條:引用內之 `{title}` 5、內部佔位符 4[含以替身固定隨機值而與 md 相同者].各檔以 `sharp` 產內容不同之 1x1 PNG,使 base64 模式下可區分各圖).指令:`npx mocha --no-parallel "test/unit-imgPath.test.mjs" --timeout 180000`.大檔以稀疏檔(`ftruncate`)於 `test/_tmp/unit-imgPath/` 產生,執行時產生、測完即刪.上限由訊息取得,測試不複製常數.
- 變異驗證(2026-10-29,`md2html-run01-evidence/scripts/runmut.mjs` 於 src 複本逐一變異後跑上列測試):31 種中 30 種被抓到(括號為失敗條數):網址不排除(2)、不含 `//`(1)、不含 `#`(1)、單字元協定(1)、空值不排除(1)、以 cwd 解析(18)、cwd 優先回退(1)、正斜線(11)、百分比編碼(11)、不逸出 `&`(2)、路徑模式走 base64(11)、base64 走路徑(5)、預設改 false(5)、不查缺圖(3)、只列第一個(2)、缺圖含未進輸出者(1)、張數錯(2)、無預檢(3)、邊界 `>=`(1)、估算不乘次數(1)、無實際長度檢查(1)、實際長度不乘次數(1)、floor 少算(1)、不呼叫 `fillImgs`(19)、`walkTokens` 不登記(12)、`cvPicRef` 不處理(14)、不避模板同形(1)、不共用編號(4)、`s1s[0]` 錯(9)、訊息無建議(1);**存活 1 種:不逸出 `"`**(Windows 無法建含 `"` 之檔名,該測試於 Windows 為 pending,待 Ubuntu CI).
- 修前紅(2026-10-29,`git show HEAD:src` 複本跑同一測試檔):路徑/缺圖/網址等 11 條敗、2 條(預設 base64、無本機圖)綠;超限類 4 條使修前之行程 OOM 中止(離開碼 134),即為紅.
- Word 探測(2026-10-29,Word 16,經 `quiet-run --lock`;`wordprobe-prep.mjs` 以本套件路徑模式輸出 html,`word-inspect.py`[審計證據夾腳本]以 Word 唯讀開啟並列 `InlineShapes`):10 張 100x50 之圖,路徑分別為「中文與空白」「目錄含 `#`」「檔名含 `#`」「目錄含 `%`」「檔名含 `%`」「目錄含 `%20`」「目錄含 `&`」「檔名含 `&`」「檔名含 `'`」「檔名含 `&amp;` 樣式」,`src` 皆為反斜線絕對路徑(`&` 於 html 內逸出為 `&amp;`):**10/10 之 `LinkFormat.SourceFullName` 等於原檔路徑、顯示尺寸為圖之原尺寸(283.45x141.7 pt),非破圖之 24x24**(`InlineShape.Type=4` 為 Word 直開 html 之連結圖,屬預期,下游斷開連結後內嵌).故路徑原樣寫入(不編碼)對上述特殊字元可用;僅逸出 `& " < >` 為 html 屬性語法所需.證據 `md2html-run01-evidence/word-probe.json`.
- 等價(L3):`md2html-run01-evidence/scripts/equiv.mjs` 以 `test/report.md` 加 png/jpg/svg、md 語法圖與原始 `<img>`(含重複引用、網址圖)於預設與 `imgWidthMax` 兩組選項,修前與修後輸出逐字相同(149,678 與 149,794 字元,各 6 個 data URL);修前多印一行 `href[https://example.com/x.png] does not exist`(md 語法網址圖),修後無.

- 變異驗證(2026-10-31,於 src 複本逐一變異後跑新增之 24 條,對照組無變異 0 失敗):17 種全被抓到(括號為失敗條數):標籤名區分大小寫(2)、屬性名區分大小寫(2)、不認單引號值(17)、不認無引號值(16)、重複 `src` 取最後(1)、屬性名只比後綴使 `data-src` 視為 `src`(2)、不限 `<img>` 標籤(2)、`walkTokens` 不處理 html token(20)、改寫時丟棄 `src` 之前屬性(20)、丟棄之後屬性(2)、掃描式不認單引號值(19)、只處理區塊 html token(10)、`cvPicRef` 非全域(1)、等號兩側不容空白(2)、無引號值於 `/` 截止(16)、非本機圖亦改寫(2)、另對整份 md 文字先做一次 `cvPicRef`(22).未列入:掃描式拿掉註解分支(等價變異:註解內之圖雖被登記,但註解不進輸出,`fillImgs` 只查輸出中被引用者,輸出相同).
- 修前紅(2026-10-31,`git archive HEAD src` 解到 `./tmp/` 之複本,以 mocha 跑新測試檔之新 describe):24 條中 22 條敗、2 條綠(非本機圖×2 模式,屬保護「不處理」不被破壞之案).
- 等價(L3,2026-10-31,以 HEAD 複本與現行 src 轉同一批 md,各 `imgConvertToBase64` 兩值):`test/report.md`、`SECURITY.md`、`sgud/exp/experience.md` 輸出逐字相同;`README.md`、`sgud/rule/rulebook.md`、`sgud/state/state.md`(文中說明含 `src="` 字樣)修前丟 `size(s)!==2`,現可轉換.

## R-IMGKEEP-01 圖片網址不因含標籤或註解字樣而於清洗時消失

- 規則(2026-12-30,mh1990;使用端回報):`<img>` 之網址會因其內之字樣(`</title`、`</style`、`</script`、`-->`、`<!--` 等)被 DOMPurify 移除整個 `src` 者,先改為不含 `<` 與 `>` 之同義寫法(`encImgSrc`)再交清洗判定,不放寬清洗之設定:①未以 base64 編碼之 `data:image/svg+xml` 改為 base64(還原百分比編碼後以 UTF-8 編碼;最後一個 `<` 或 `>` 之後之 `#…` 為錨點,照留於末尾);②其餘網址只把 `<`、`>` 改為 `%3C`、`%3E`(瀏覽器解析網址時本即如此).清洗器原本即收者一字不改(以清洗器自己之 `isValidAttribute('img', 'src', 值)` 判定,不另寫條件).
- why:DOMPurify 3.5.2 之 `SAFE_FOR_XML`(預設開)移除值內含上列字樣之任何屬性,圖片因此成為無 `src` 之 `<img>` 而無任何提示.改寫後全部此類圖片皆得保留,故不需另設 reject;危險協定等其他原因仍由清洗移除(改寫不改協定).
- why 掛於 `uponSanitizeAttribute` 而非改寫輸入:此時網址已由 html 解析器取得(字元參照已解碼、未加引號者亦已切開),且只作用於 `<img>` 之 `src`.`sanitize` 為同步,掛上與移除在同一段程式內(`finally` 移除),瀏覽器內與頁面共用同一清洗器時不影響頁面自己之清洗.
- why 以平台之 `btoa` 編碼:wsemi 之 `u8arr2b64` 會使瀏覽器版發布檔多約 50 KB.
- `<img>` 載入之 SVG 由瀏覽器以受限模式呈現,其內之指令碼不執行(無頭 Chromium 實測:改寫後之圖寬度與畫面同原 SVG,指令碼與 `onload` 執行 0 次).
- 單一擁有者:`src/md2html.mjs` 之 `encImgSrc`、`fixImgSrc`.
- 盤點指令:`git grep --untracked -nE "encImgSrc|fixImgSrc|addHook|removeHook" -- src`;判準:`addHook`、`removeHook` 各恰 1 處且夾住唯一之 `sanitize(`;升版 dompurify 時跑 `test/unit-imgKeep.test.mjs`,即可得知 `isValidAttribute` 與實際移除之條件是否仍一致.
- 站點與判準:

| 寫法 | 判準 |
|---|---|
| 含上列字樣之 `data:` SVG(`;utf8,`、`;charset=utf-8,`、無參數;md 語法、區塊與行內 `<img>`) | 已套,有測試(輸出解碼後與原 SVG 逐字相同) |
| 內容含未編碼之 `#`(色碼)、百分比編碼、不合法之 `%`、孤立代理 | 已套,有測試 |
| 已為 base64、或不含上列字樣者 | 不改,有測試 |
| `https:` 等網址含上列字樣 | 只改 `<`、`>`,有測試 |
| `javascript:` 等協定 | 照舊移除,有測試 |
| 本機圖之路徑 | 不經此處(登記為佔位符,R-IMGREF-01) |
| 其他元素之 `src`、`href`、`srcset` 與其他屬性 | 刻意不套:非圖片引用,維持清洗之結果,有測試 |

- 測試:`test/unit-imgKeep.test.mjs`.指令:`npx mocha --no-parallel "test/unit-imgKeep.test.mjs" --timeout 180000`.

## R-IMGFD-01 `opt.imgFdLimit`:限定輸出中可載入資源之來源(服務端轉換不受信任之 md)

- 規則:①未給(`undefined`、`null`)不限,行為與輸出與無此選項時逐位元相同(R-ATTR-01 之引號逸出除外).②給了而非字串、為空字串、純空白(trim 後為空,含全形空白與不換行空白)或含 NUL 字元,即 reject(不含值;屬資料範圍之 K3 例外:給了而無效即拒,不改用預設),以 `getOptReader` 之 `rd.strictPath('imgFdLimit', null, { nonBlank: true })` 讀取一次(2026-12-14 排程第 1146 項起;原為 `rd.strict` 加自寫之 `isestr(s) && s.trim() !== ''`);訊息為 chkPath 之 V19 字串:非字串與空字串 `invalid opt.imgFdLimit: must be a non-empty string`、純空白 `…must be a non-blank string`、含 NUL `…must not contain a NUL character`(後兩者為 2026-12-14 起;行為收緊:含 NUL 者過去通過檢查);非一般物件之 opt(陣列、類別實例、原始值、函數)**不論是否帶本鍵**皆 reject `invalid opt: must be a readable object`(2026-12-11 裁示:不做舊版相容).③給了有效值(經 `path.resolve`)時,md 轉出內容(不含 `htmlTemp`)之參照:`<img>` 之 `src` 須為限定夾內之本機檔(`isPathInside(限定夾, fp, { path, real: true })`,依實體位置,跟進 junction 與符號連結,限定夾本身不算)或 `data:`,空值與 `#` 起首原樣保留;**其他可載入資源之參照只收 `data:`、`#…` 與空值**(預設拒絕,2026-12-11 裁示,不做 Word 實測).`\\` 起首與不同根之圖片引用以字串判定,**不得存取檔案系統**(避免對網路分享發出連線).④有任一不允許即 reject `N resource reference(s) are not allowed by opt.imgFdLimit`(只含處數,逐屬性計),須於未解析引用之警告、缺圖檢查與任何圖檔之 stat／讀取之前(dspec V17;警告自 2026-12-28 起移至檢查之後);`imgConvertToBase64` 兩值皆適用.
- ⑤**檢查對象為全部字串取代後之最終內容**(2026-12-28,md1740):md 轉出內容先經 `cvOut` 做完全部取代(`{title}`、註腳標題、清單項),再經 `resetRefs` 還原未成為 `src` 之佔位符(R-IMGREF-01 ④),該字串交 `chkImgFdLimit` 檢查後,原樣接入模板之各 `{html}` 處;模板之各段另以 `cvOut` 處理,同一段文字只取代一次(檔名含 `{title}`、`{html}` 字面者不再展開,同過去);圖片引用內之 `{title}` 於登記時即已取代,故 `regImg` 判定之路徑亦為最終路徑(2026-12-29).新增任何取代須寫在 `cvOut` 內;檢查之後可改變圖片來源之步驟盤點如下,多一項即須重審:

| 檢查之後之步驟 | 是否改變圖片來源 |
|---|---|
| `fillImgs` | 只把已登記且通過檢查之佔位符換成該檔之絕對路徑或 base64;佔位符每次轉換隨機產生,且避開 md、模板與標題內既有之文字 |
| `getUnresolvedRefs`、`warn` | 只讀 |
| 模板 `htmlTemp` | 呼叫端提供,刻意不檢查(見站點表) |
| `funProcFpOut` | 只收 `{ fpOut, pretitle }`、只決定輸出路徑,收不到也改不了內容;使用端於寫出後自行改寫檔案者屬使用端之責任 |

- 清單:`src/WMd2html.mjs` 模組層常數 `IMG_FD_REF_ATTRS`(src、srcset、poster、background、href、xlink:href)與 `IMG_FD_CSS_ATTRS`(style 與 SVG 呈現屬性、values、by),逐項理由寫在常數註解;`<style>` 元素之內容同 CSS 判定;`<template>` 內容遞迴.清單之依據為 DOMPurify 預設允許屬性中可載入資源者——**升版 dompurify 時須重新盤點**:比對 `node_modules/dompurify/dist/purify.cjs.js` 內組成 `DEFAULT_ALLOWED_ATTR` 之 `const html`、`const svg`、`const mathMl`、`const xml` 四個陣列之新增項,可載入資源者加入常數並補測試.
- 例外(不拒):超連結 `a`、`area` 與 MathML 元素之 `href`／`xlink:href`(須使用者動作);`form action`、`cite`、`usemap`(不自動載入);本套件 `styleSrcs` 之兩個 CDN `<link>`(以 `md2html('', { mergeStyle: false })` 取得網址清單,逐字相等;使用者寫入之 `<link>` 由清洗移除).
- CSS 判定(`isNoAccessCss`):先還原跳脫(`\十六進位` 與 `\字元`)、轉小寫,含 `image-set(`、`image(`、`cross-fade(`、`src(`、`@import`、`progid:` 或非 `data:`／`#`／空之 `url(` 即不允許(不解析 CSS,寧嚴).三個必守之點(2026-12-11,自查實測各有放行案例):①跳脫出之 `"`、`'`、`)` 不是語法字元,還原為 U+FFFD(否則 `url(\)/../x)`、`url('\')/../x')` 被讀成空值);②`url(` 與值之間只認 CSS 空白(tab、LF、FF、CR、半形空格),不用 `\s`(否則不換行空白、全形空白之後的 `data:` 被當成 data:,瀏覽器則視為相對路徑);③空值只認無引號或成對空字串(`url(' )…')` 引號內之 `)` 不結束 url).超界跳脫(大於 U+10FFFF)還原為 U+FFFD.`srcset` 依 HTML 之候選解析(`getSrcsetUrls`:網址不含空白,尾端逗號分隔候選,描述子之圓括號內逗號不分隔,且**括號不巢狀**,第一個 `)` 即離開),各候選皆須合規.兩者之掃描須為線性(R-SCAN-01);改寫樣式時以改前之版本隨機對拍,判定結果不得改變.
- why 兩段檢查(缺一即漏):①登記時 `regImg` 對不允許之引用仍給佔位符而 `fpsImg[i] = null`:否則 `file:`、`javascript:` 等之 src 被 DOMPurify 靜默移除、處數亦不準;②輸出時 `chkImgFdLimit(mdh)`:數 `src="佔位符"` 中 `fpsImg[N] === null` 者(含落於 `<textarea>`、`<title>` 文字內、DOM 看不到者),再以 jsdom 解析輸出掃全部元素之屬性——原始碼掃描(`walkTokens`→`cvPicRef`)掃不到而仍進入輸出之寫法(`<image src>`、`<kbd>`／`<code>` 起首之原樣文字、`<!-->` 與 `--!>` 之解析差異、`<template>` 內容,及 `<img>` 以外之一切元素)只有這一段抓得到.
- 檢查對象取「仍在輸出中者」(清洗移除者不計,與 `fillImgs` 只讀輸出中出現之佔位符一致),且不漏之依據:只有出現於輸出之佔位符編號對應之檔會被讀取,佔位符只由 `regImg` 產生(登記時已判定;`phImg` 隨機產生且避開 md、`htmlTemp` 與標題既有字串),其餘非佔位符之 `src` 一律由 DOM 掃描把關.
- 單一擁有者:`src/WMd2html.mjs` 之 `regImg`、`isInImgFd`、`regRefused`、`chkImgFdLimit` 與模組層 `IMG_FD_REF_ATTRS`、`IMG_FD_CSS_ATTRS`、`NS_MATHML`、`isNoAccessSrc`、`isNoAccessCss`、`getSrcsetUrls`.`md2html.mjs`(瀏覽器端)無此選項.
- 盤點指令:`git grep --untracked -nE "imgFdLimit|isInImgFd|isNoAccessSrc|isNoAccessCss|getSrcsetUrls|IMG_FD_|regRefused|chkImgFdLimit" -- src`;判準:`regRefused(` 呼叫恰 2 處(定義除外)(皆在 `regImg`)、`isInImgFd(` 呼叫恰 1 處(`regImg`)、`isNoAccessSrc` 之使用只在 `regImg` 與 `chkImgFdLimit`、`isNoAccessCss(` 呼叫恰 2 處(屬性與 `<style>` 內容,皆在 `chkImgFdLimit`)、`chkImgFdLimit(` 呼叫恰 1 處且位於 `getUnresolvedRefs(h)` 與 `fillImgs(h)` 呼叫之前、`resetRefs(cvOut(mdh))` 之後;另以 `git grep --untracked -nE "replaceAll\(|replace\(" -- src/WMd2html.mjs` 確認 `chkImgFdLimit(mdh)` 之後對輸出之取代只有 `fillImgs` 內之佔位符.新增任何讀圖或寫圖路徑時,須先經 `regImg`(R-IMGREF-01);新增任何寫入輸出之屬性時,判斷是否可載入資源.
- 站點全集與判準:

| 寫法 | 判準(給了 imgFdLimit 時) |
|---|---|
| md 語法圖(行內、參照式、註腳、表格、標題、清單、引用、連結內) | 經 `walkTokens`→`regImg`,有測試 |
| 原始 `<img>` 之 `src` | 經 `cvPicRef`→`regImg`,有測試 |
| `<image src>`、`<kbd>`／`<code>` 後之文字、`<!-->`／`--!>`、`<template>` | 由輸出 DOM 掃描拒絕,有測試 |
| `<textarea>`、`<title>` 文字內之 md 圖與 `<img>` | 由佔位符計數拒絕,有測試 |
| `file:`、`javascript:`、`http:`、`https:`、`//`、絕對路徑、`..`、UNC、`\\?\`(含指向夾內者)、其他磁碟 | reject,有測試 |
| 引用內之 `{title}` | 以取代後之路徑判定,有測試 |
| 落在他標籤屬性值內之圖片引用 | 以輸出之文字判定,有測試 |
| 限定夾內之 junction 指向夾外／經夾外 junction 指入夾內 | reject／允許,有測試 |
| `data:`、空值、`#…` | 允許,有測試 |
| CSS 空白以外之空白、跳脫出或引號內之引號與 `)`、`srcset` 描述子內多個 `(` | reject,有測試(2026-12-11 自查,修前放行) |
| 字串取代(`{title}`、`<li>` 加 style、Footnotes 之 h2)| 皆在檢查之前做完(規則⑤),有測試;屬性值內之類標籤文字不成為元素,前提為序列化器(jsdom 31／parse5 8)逸出屬性值內之 `<`,有測試釘住 |
| HTML 註解(含條件式註解) | 清洗移除,不進輸出(2026-12-11 探測,無獨立測試) |
| `srcset`(`img`、`source`)、`video` 之 `poster`／`src`、`audio`／`source`／`track`／`input`／`mglyph` 之 `src` | 只收 `data:`／`#`／空,有測試 |
| svg `image`／`feImage`／`pattern`／`textPath` 之 `href`／`xlink:href`、非超連結元素之 `href`、`background` | 同上,有測試 |
| `style` 屬性、`<style>` 內容、SVG 呈現屬性、`animateColor` 之 `values`／`by` 內之 `url()` 等 | 只收 `data:`／`#`／空,有測試 |
| 超連結 `a`／`area`、`form action`、`cite`、`usemap`、套件自身之樣式 `<link>` | 刻意不檢查,有測試 |
| `htmlTemp`(呼叫端提供) | 刻意不檢查,有測試 |

- 測試:`test/unit-imgFdLimit.test.mjs`(以 `spyFs` 替身使 `\\` 起首與指定路徑之 fs 呼叫拋錯,UNC 案不連網;junction 建於 `test/_tmp/` 內,`afterEach` 拆除).指令:`npx mocha --no-parallel "test/unit-imgFdLimit.test.mjs" --timeout 180000`.
- 變異(2026-12-11,主控之 mutcheck,改動行):見 `sgud/state/state.md`〈版本與驗證〉;等價判定者之理由:`getOptReader` 之 tag(只用於本套件不呼叫之 `get`)、`isPathInside` 第一道之 `path`／`includeSelf` 與第二道之 `path`(本用法同結果)、`catch` 分支清空後回 `undefined`(回傳值只供否定判斷)、`window.close()`(移除後無殘留資源;量測見 R-JSDOM-01).改動這幾行時須重判.
- 已知限制:①本套件自身之兩個 CDN 樣式表 `<link>` 仍寫入輸出,開啟 html 之程式可能連網(固定網址,不含使用者資料,md 無法改動;2026-12-11 裁示:維持,README 寫明此例外,要求主機完全不對外者由開啟端擋網路);②以實體路徑判定,限定夾內指向夾外之硬連結視為夾內檔(md 無法建立硬連結);③判定與讀檔之間若有他行程同時改寫限定夾內之路徑(如換成 junction),不在本選項防護內.
- 樣式類選項值依 R-STYLEOPT-01 限定格式,不能經 `<style>` 寫入元素;`chkImgFdLimit` 對 `<style>` 內容與非套件 `<link>` 之檢查自此無輸入可達,保留為縱深防護.
