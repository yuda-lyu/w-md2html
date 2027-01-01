# 規則帳本:輸出安全、選項與檔案輸入輸出

本檔為 `rulebook.md` 之分冊(2026-12-26 起,只搬移),總說明與〈分冊索引〉見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依〈分冊索引〉找到所在之檔.

## R-SANITIZE-01 輸出置入頁面後不得影響區塊以外

- 規則:md2html 之輸出以 innerHTML(如 Vue 之 `v-html`)置入頁面一區塊後,不得改變區塊以外之樣式或執行程式;清洗一律經 `src/md2html.mjs` 之 `dp.sanitize(h, { FORBID_TAGS: ['style'] })`,瀏覽器與 Node 共用此一處(WMd2html 經 md2html).
- 單一擁有者:`src/md2html.mjs` 之 sanitize 一行;套件自身樣式(styleDef)於 mergeStyle 為 true 時在清洗之後加入,不受此規則影響.
- 盤點指令:`git grep --untracked -n "sanitize(\|FORBID_TAGS" -- src`,應只有一處 sanitize 且帶 `FORBID_TAGS: ['style']`(另有註解列).該次清洗期間另掛 `uponSanitizeAttribute`,只改寫 `<img>` 之 `src` 之寫法,不改允許清單(R-IMGKEEP-01).
- 站點全集與判準(2026-10-11 實測):

| 途徑 | 判準 |
|---|---|
| `<style>` 元素(開頭、行內、表格內、svg 內、含 `@import`) | 已套:FORBID_TAGS;其內 CSS 依 DOMPurify 預設 FORBID_CONTENTS(含 style)一併捨棄,不外漏為文字 |
| `<link>`、`<base>`、`<meta>` | 已套:DOMPurify 預設即移除 |
| `<script>`、`<iframe>`、on* 屬性、`javascript:` 網址 | 已套:DOMPurify 預設即移除 |
| style 屬性之定位與溢出(`position:fixed/absolute`、負邊距等) | 未套,已知限制:外層 `contain:layout` 只改定位基準不裁切,fixed 遮罩會蓋住區塊右方與下方之其他區塊;下游 w-web-api `MdPanel.vue` 以 `contain:none` 解除後可蓋滿視窗.2026-10-11 決定另案處理;候選作法為外層改 `contain: layout paint`(實測可裁切,但會裁掉寬表格等合法溢出,且對覆寫 contain 之呼叫端無效),須先量測寬內容之影響再決定 |
| `<form>`、`<input>`、`<button>` | 刻意不套:只在區塊內呈現,不影響區塊以外 |

- 測試:`test/unit-md2html-deps.test.mjs` 之 DOMPurify 7 條(on*、script/iframe、javascript:、移除 `<style>`、各位置之 `<style>`、程式碼中之 `<style>` 字樣照常顯示、mergeStyle 只留套件之 `<style>`)與 WMd2html 1 條(只留套件之 `<style>`).

## R-ATTR-01 以字串組出之 HTML 屬性值須逸出雙引號

- 規則:src 內以樣板字串組 html 屬性(`="${…}"`)而值含使用者可控內容(md 之圖片 alt、title、網址,選項值 `imgWidthMax`)者,一律先逸出 `"`(md2html 之 `escAttr`;WMd2html 寫圖檔絕對路徑時以 wsemi `htmlEncode(…, { onlySymbols: true })` 將 `` & < > " ' ` `` 轉為數字參照,2027-01-01 前為自寫之四個取代;解析後之 `src` 相同).只逸出 `"` 之理由:md 內之 `&amp;` 等字元參照原由瀏覽器解碼,另逸出 `&` 會雙重逸出;屬性值內之 `<`、`>` 不會結束屬性.
- why(2026-12-11,主控裁示併修):`a" onerror="…`、`"><img src=…>` 之類提前結束屬性,清洗雖移除可執行者,仍可插入任意元素(外部 `<img>`、連結);含引號之合法 alt/title 亦被截斷.
- 盤點指令:`git grep --untracked -nF '="${' -- src`.判準:`md2html.mjs` image renderer 之 `src`/`alt`/`title`/`style` 皆經 `escAttr`;`md2html.mjs` styleSrcs 之 `<link href>`(套件常數)與 `WMd2html.mjs` 之佔位符、base64、已逸出之路徑不需另逸出.新增組屬性之站點須對照此判準.
- 測試:`test/md2html.test.mjs` 〈md2html 圖片之屬性值逸出〉6 條;`test/unit-imgFdLimit.test.mjs` 〈md圖之alt, title與網址內之標籤文字為屬性值, 不成為元素〉.
- 樣式類選項值寫入 `<style>` 與 `style` 屬性另受 R-STYLEOPT-01 之格式限制.

## R-JSDOM-01 Node 端對 jsdom 之依賴限於下列面向;輸出不得隨 jsdom 之 CSS 引擎序列化而變

- 規則:①`tableHorizontalAlignmentCenter` 將 table 設 inline-table 時,只於 `style` 屬性末尾附加 `display: inline-table;`(`setInlineTable`,前值未以 `;` 結尾先補;既有 display 帶 `!important` 則附加之宣告亦帶;已為 `inline-table` 不重複),**不得以 `el.style.xxx = …` 賦值**(賦值會使整串 style 由 DOM 實作重新序列化);外包 div 以 `setAttribute('style', 'text-align: center;')`.②`new JSDOM(html)` 只用預設選項(不設 `runScripts`、`resources`),建構子回傳即視為完整解析,不讀 `readyState`、不等 `load`、不用 `getComputedStyle`、不用 canvas.③`rowSpan`/`colSpan` 直接用 DOM 之 IDL 值(已夾限),不自行 `parseInt`.⑨(2026-12-28)`md2html` 於 Node 端建立 DOM 之前以 `setTimeout(…, 0)` 讓出一次事件迴圈;瀏覽器端用頁面之 `document`,不讓出.
- why⑨:jsdom 以 `WeakRef` 存取其物件,被讀取過之 `WeakRef` 依規範於同一工作(含其全部微任務)結束前不得回收.本套件之轉換除此之外只有微任務,使用端以迴圈連續 `await` 時全部轉換同屬一個工作,先前之 DOM 皆無從回收:堆積上限 350 MB 時不到 400 份小型 md 即因記憶體不足而行程中止,改後 400 份之堆積維持約 100 MB.另試只補 `window.close()` 者照樣中止.
- why①:jsdom 31 之 CSS 引擎重寫,對 `el.style` 賦值後整串 style 之序列化結果與 30.x 不同:`page-break-*` 被改寫為 `break-*`(Word 匯入只認 `page-break-*`)、`-webkit-` 前綴被移除、字型名引號被拿掉、簡寫重排與值正規化;30.x 則靜默丟棄大寫屬性名、`mso-*`、`filter`、不合法宣告(31 同樣丟 `mso-*`、`filter`).改以字串附加後,輸出與 jsdom 版本、瀏覽器引擎皆無關(同一份 src 於 jsdom 30.1.3、31.0.0 之輸出逐字相同;HeadlessChrome 156 與 Node 端相同).
- 單一擁有者:`src/md2html.mjs` 之 `setInlineTable`(含其呼叫處);`src/WMd2html.mjs` 之 `getUnresolvedRefs`、`chkImgFdLimit`(R-IMGFD-01).
- 盤點指令:①`git grep -n -E "\.style(\.[A-Za-z]+)* *=[^=]" -- src`,判準:`.style` 賦值 0 處(`.style` 只出現在 `setInlineTable` 之讀取 `.style.display`、`.style.getPropertyPriority`,及說明註解);②`git grep -n -E "getComputedStyle|runScripts|resources *:|readyState|createCanvas|getContext|fromURL|fromFile|\.serialize\(" -- src`,判準:0 命中;③`git grep --untracked -n "new JSDOM" -- src`,判準:恰 3 處(`md2html.mjs` `new JSDOM('')`、`WMd2html.mjs` `new JSDOM(html)`〔`getUnresolvedRefs`〕與 `new JSDOM(mdh)`〔`chkImgFdLimit`〕),皆無第二個引數(預設選項).
- 站點全集與判準(2026-11-14,jsdom 31.0.0):

| 站點 | 依賴之 jsdom 行為 | 31 破壞性變更之影響 | 判準 |
|---|---|---|---|
| `src/md2html.mjs:736-740` `new JSDOM('')`、`DOMPurify(window)`、`window.document` | 空文件、DOM API | 無 | 不受影響 |
| `src/md2html.mjs:753、892` `box.innerHTML` 解析片段與序列化 | parse5 片段解析與序列化 | 無(序列化 13 型探測輸出不變;片段解析不經非同步) | 不受影響 |
| `src/md2html.mjs:756-872` `querySelectorAll`(`[style*="display:none"]`、`div[data-for=…]`、`th`、`td`、`tr`、`code`、`a[href]`、`table`)、`closest('th, td')`、`getAttribute/setAttribute` | 選擇器、屬性 | CSS 引擎重寫含選擇器;9 組選擇器探測輸出不變 | 不受影響 |
| `src/md2html.mjs:51-227` `getColMap`、`cellKey`、`canMerge`、`mergeCellsH/V`:`tab.rows`、`tr.cells`、`rowSpan`、`colSpan`、`innerHTML` | IDL 夾限(rowspan=0 回 0、colspan=0 回 1、無效回 1、colspan 上限 1000、rowspan 上限 65534) | 無 | 不受影響 |
| `src/md2html.mjs:36-47、883-886` `setInlineTable`、外包 div(原為 `el.style.display=`、`wrap.style.textAlign=`) | CSSOM 賦值後整串序列化 | **受影響**(見上 why①) | 已調適 |
| `src/WMd2html.mjs:225-248` `getUnresolvedRefs`:`new JSDOM(html)` 後同步 `createTreeWalker`、`querySelectorAll`、`replaceWith/before/after`、`textContent`、`window.close()` | 建構子回傳完整解析 | HTML 解析改非同步(遇阻塞式 script 暫停);預設選項下 script 不載入不執行,實測 8 型含外部阻塞式 script/async/defer/module/document.write/link/@import/iframe 皆回傳即完整(`readyState` 30.x 為 `loading`、31 為 `interactive`,不屬契約) | 不受影響,測試鎖定 |
| `test/unit-imgPath.test.mjs:63、544` `new JSDOM(html)` | 測試端解析輸出 | 同上 | 不受影響 |
| `src/WMd2html.mjs` `chkImgFdLimit`:`new JSDOM(mdh)` 後同步 `querySelectorAll`、`attributes`、`namespaceURI`、`textContent`、`window.HTMLTemplateElement`、`template.content`、`window.close()`(2026-12-11,R-IMGFD-01) | 建構子回傳完整解析;parse5 之標籤改寫(`<image>`→`img`) | (2026-12-11 新增站點) | 以 R-IMGFD-01 之測試鎖定 |

- 測試:`test/unit-md2html-jsdom.test.mjs` 29 條——連續轉換之記憶體 2 條(⑨:轉換期間已排定之計時器會執行;堆積上限 160 MB 之子行程連續轉換 120 份)、table 之 style 不改寫與 display 覆寫 13 條(①)、jsdom 行為契約 6 條(②③:預設選項即完整解析 8 型、片段解析、rowSpan/colSpan 夾限、畸形跨度不丟錯、宣告主版號與已安裝一致且 Node 符合 engines、1000 層巢狀)、未解析引用警告於含 script/外部資源之自訂模板 8 條(②);另 `test/md2html.test.mjs` 之 table 置中既有案.指令:`npx mocha --no-parallel "test/unit-md2html-jsdom.test.mjs" --timeout 180000`
- 驗證紀錄(2026-11-14,jsdom 30.1.3 → 31.0.0):①**修前紅**:未調適之 src(以 el.style 賦值)配 jsdom 31 跑新測試 10 敗、17 綠(綠者為 jsdom 行為與警告之守衛案).②**變異**:`setInlineTable` 拿掉 `!important` 分支、拿掉已為 inline-table 之早退、改為「已有 display 即不覆寫」、`getUnresolvedRefs` 於首個 `<script` 截斷,4 種全被抓到(1、1、3、6 條敗).③**等價比對**(L3):同一份輸入(md 207 份×2 組選項=414、WMd2html 26、jsdom 探測 133,共 573)於 30.1.3 與 31.0.0 各跑兩次,同版兩次逐位元組相同(決定性);調適後 src 於兩版輸出 0 差異(md 414、WMd2html 26);調適前 src 兩版差異 24/414,皆僅 `<table style>` 屬性值(其餘逐位元組相同).④**瀏覽器端**:以 w-package-tools 之 `rollupFile` 將 src 打包至暫存夾,headless Chromium 156 載入實跑 9 案與 Node 端預期逐字相同.⑤`npm audit --omit=dev` 0 vulnerabilities.
- `window.close()`(2026-12-28 量測,md1740;各份之間有讓出事件迴圈,未讓出者見 why⑨):`md2html` 之 `new JSDOM('')` 不呼叫 `close()`,`WMd2html` 之兩處未置於 `finally`,皆**刻意不改**:預設選項下 window 沒有計時器、腳本或載入中之資源,失去參照即由 GC 回收.同一份 md(約 40 節)連續轉換 200 次,不關閉與關閉之堆積於第 200 次為 42.8 與 44.1 MB、RSS 為 394.6 與 397.2 MB,以 `WeakRef` 計仍存活之 window 為 0 與 1 個.改用 `runScripts`、`resources` 或計時器時須重量.
- 已知限制:巢狀深度——轉換遞迴上限在 jsdom/parse5 之 `innerHTML` 序列化(`serializeElement` 遞迴),未預熱行程約 2200 層通過、2300 層丟 `Maximum call stack size exceeded`(30.1.3 與 31.0.0 相同,每次新行程階梯探測各 3 次);已預熱行程可更深(6000 層邊界成敗不定);屬既有限制,範圍外未修.

## R-OPTREAD-01 選項只讀自有屬性,經 `getOptReader` 讀取(dspec V4、K3)

- **入口快照**(2026-12-28,md1740;dspec V11):`WMd2html` 於第一個 `await` 之前以 `getOptReader(…, { keys: keysOpt })` 依序讀畢全部鍵(`imgFdLimit` 最先,`debug`、`funLog` 最後),`fontFamilies` 為陣列者另取副本,其後改寫 `opt` 不影響該次轉換.`WMd2html` 新增之鍵須加入 `keysOpt`(轉給 `md2html` 者加入 `keysToMd2html`).`md2html` 之全部 `rd(` 皆在第一個 `await` 之前,不需預讀.
- 規則(2026-12-12,主控裁示 ④):`md2html` 與 `WMd2html` 讀 `opt` 一律經 wsemi `getOptReader(tag, opt)` 之 `rd(key, 預設, 檢查, 描述, 預設描述)`(`WMd2html` 另以 `rd.strict` 讀 `imgFdLimit`,以 `rd.read(key)` 取得須透傳給 `md2html` 之 21 個樣式鍵與 `debug`、`funLog` 之原始快照);**不用 lodash `get`**(會走原型鏈:`Object.prototype.fontSizeH1 = …` 汙染、類別實例之繼承屬性皆被當成選項).`opt` 非一般物件(類別實例、陣列、函數、`Object.create(...)`、原始值)時一般鍵一律不讀(取預設);每鍵只讀一次(getter 只呼叫一次、讀取拋錯視為未給、`rd.status` 記 `unreadable`).
- `WMd2html` 傳給 `md2html` 之 `optMd` 為**明列之鍵傳遞**(模組層 `keysToMd2html`:`tableBorderColor`、`fontFamilies`、`fontSizeUnit`、`fontSizeScale`、`fontSizeDef`、`fontSizeH1`~`H6`、`fontSizeP`、`fontSizeTab`、`fontSizeCode`、`textAlignH1`~`H6`、`imgWidthMax`、`debug`、`funLog`)加固定之 `linkBlank`、`tableHorizontalAlignmentCenter`、`funWalkTokens`、`mergeStyle: true`,**不再 `{...opt}` 展開**(展開會多讀 getter 一次、帶入非列舉屬性之差異與其他鍵).逐鍵轉給之細則(外審 #2):`rd.read(key)` 非 `undefined` 者以資料屬性轉給(自有之不可列舉屬性亦轉給,與直接呼叫 `md2html` 一致);`rd.status(key) === 'unreadable'`(getter 拋錯)者以拋錯之存取器轉給,使 `md2html` 讀取時同樣視為未給,且 `opt.debug` 之提示(reason `unreadable`,經 `funLog`)可見,不因 `WMd2html` 先讀過而漏提示.新增被 `md2html` 讀取之鍵須同時加入 `keysToMd2html`(由 `test/unit-optReader.test.mjs` 之「21 鍵逐一透傳」守住).
- `getImgRefs`(2026-12-30):`getOptReader(…, { keys: ['fdIn', 'title', 'debug', 'funLog'] })` 於第一個 `await` 之前讀畢;`fdIn` 以 `rd.strictPath` 讀取(路徑類,給了而無效即拒),`title` 以 `rd` 讀取(給了而非字串者視為未給).
- 站點全集與判準:

| 站點 | 判準 |
|---|---|
| `md2html` 之 `linkBlank`、`tableHorizontalAlignmentCenter`、`tableBorderColor`、`fontFamilies`、`fontSizeUnit`、`fontSizeScale`、`fontSize*`(10)、`textAlignH1`~`H6`、`imgWidthMax`、`funWalkTokens`、`mergeStyle` | 已套 `rd`,各鍵有「自有有效／汙染原型被忽略／非一般物件被忽略／getter 拋錯視為未給／getter 讀一次」測試 |
| `WMd2html` 之 `imgFdLimit` | 已套 `rd.strict`(既有,R-IMGFD-01) |
| `WMd2html` 之 `linkBlank`、`tableHorizontalAlignmentCenter`、`htmlTemp`、`imgConvertToBase64`、`funProcFpOut` | 已套 `rd`,有測試 |
| `WMd2html` 傳給 `md2html` 之 21 鍵 + `debug`、`funLog` | 已套 `rd.read` 明列傳遞,有「逐鍵透傳」測試 |
| `WMd2html` 之 `opt.funLog`(警告通道) | `rd.read('funLog')`,非函數退回預設通道(R-FIGREF-01) |
| 範圍外:md 正文中 `<textarea>`/`<title>` 內之圖片於未給 `imgFdLimit` 時照填(主控 2026-12-12 裁示 ⑤ 不改) | 刻意不動,README 已記 |

- 盤點指令:`git grep --untracked -nE "lodash-es/get|\bget\(opt" -- src`,應無站點(`WMd2html.mjs` 內 `get(s, k + 1, '')`、`get(rh, 'html', '')` 讀的是陣列與內部結果、不是 `opt`,不在此限);`git grep --untracked -nE "\.\.\.opt\b" -- src` 應無站點;新增之選項讀取須經 `rd`,並補測試於 `test/unit-optReader.test.mjs`.
- 測試:`test/unit-optReader.test.mjs`(`md2html` 逐站點探針:自有有效／原型汙染／非一般物件／getter 拋錯／getter 一次;已撤銷 Proxy 與原始值;debug 提示與 `unreadable` 原因;`WMd2html` 逐站點與 21 鍵透傳;不可列舉之自有樣式鍵經 `WMd2html` 生效〔對 HEAD 修前版為紅〕;樣式鍵 getter 拋錯經 `WMd2html` 之 debug 提示〔對外審前之副本為紅〕).指令:`npx mocha --no-parallel "test/unit-optReader.test.mjs" --timeout 180000`.

## R-TITLE-01 `WMd2html` 之 `<title>` 取自來源檔名,須逸出 HTML 符號

- 規則(2026-12-12,主控裁示 ②):模板中之 `{title}` 以 `htmlEncode(getFileTrueName(fpIn), { onlySymbols: true })`(`wsemi/src/htmlEncode.mjs`)輸出——`& < > " ' \`` 一律轉為數字字元參照(十六進位),使檔名不能結束 `<title>` 元素、也不能於自訂模板之引號屬性內提前結束屬性.其他字元(含中日韓)不變,一般檔名輸出與修前逐位相同.
- why:Windows 與 Linux 之檔名皆可含 `& ' \`` 等;Linux 可含 `< > "`;修前未逸出時,檔名 `a</title><script>…` 之類可使輸出結構改變(script 由清洗之後的模板位置寫入,不經 DOMPurify).不用具名參照(`useNamedReferences`):`'` 與反引號會得 `&apos;`、`&grave;`(後者非 HTML 5 通用寫法),數字參照無此疑慮.
- 盤點指令:`git grep --untracked -nE "title" -- src/WMd2html.mjs`,判準:`{title}` 取代來源只有一處、值經 `htmlEncode`;`htmlTemp` 之其他呼叫端提供內容原樣(刻意不檢查,同 R-IMGFD-01).
- 測試:`test/unit-WMd2html-out.test.mjs`(11 種含特殊字元之檔名於預設模板與引號屬性之自訂模板;一般檔名(含中日韓)不變;Windows 無法建檔之名稱以 `fs.lstatSync`/`fs.readFileSync` 替身注入).指令:`npx mocha --no-parallel "test/unit-WMd2html-out.test.mjs" --timeout 180000`.

## R-BOM-01 輸入 Markdown 開頭之 U+FEFF(BOM)只去一個,兩入口同一實作

- 規則(2026-12-14,排程第 1035 項 MD-D1;使用端回報):`md2html(md)` 於 `marked.parse` 之前,`md` 為字串且 `md.charCodeAt(0) === 0xFEFF` 時去除該一個字元;其後之 U+FEFF(含第二個)與內文中者不動;非字串不處理(維持 marked 之原錯誤).`WMd2html` 以 `fs.readFileSync(fpIn, 'utf8')` 讀檔(utf8 解碼不去 BOM)後交 `md2html`,**不在檔案入口另去一次**:兩層各去一個會使檔案入口去兩個、字串入口去一個,行為不一;單一實作在 `md2html`.以碼點判定,原始碼不含隱形字元(測試以 `String.fromCharCode(0xFEFF)` 建構).
- why:BOM 使首行之 `# 第一章` 之 `#` 不在行首,成為 `<p> # 第一章</p>`(Windows 記事本與部分匯出工具存檔常帶 BOM).
- 已知限制:`WMd2html` 於把 `md` 交 `md2html` 之前,`getPretitle`、`cvItemNum`(圖、表編號)、`phImg` 之檢查皆對含 BOM 之原字串運算;BOM 只在檔案第一個字元,僅當第一行本身即為 `pretitle` 標記或圖表題時才可能受影響(標記以其後一列取值、圖表題以「圖n」計),未改.
- 盤點指令:`git grep --untracked -nE "0xFEFF|FEFF|readFileSync\(fpIn" -- src`;判準:`0xFEFF` 只在 `src/md2html.mjs` 一處(`marked.parse` 之前),`WMd2html.mjs` 讀檔處無 BOM 處理.
- 站點全集與判準:

| 入口 | 輸入 | 判準 |
|---|---|---|
| `md2html`(字串) | 開頭一個 BOM | 去除,首行標題成為標題 |
| `md2html` | 開頭兩個以上 BOM | 只去第一個,其餘不動(其後之 BOM 使行首非標記,同修前之該字元) |
| `md2html` | 內文中之 BOM | 不動 |
| `md2html` | 非字串 | 不處理(維持原錯誤) |
| `WMd2html`(檔案) | 檔首有 BOM(utf8 編碼之 EF BB BF) | 與字串入口同結果(逐位相同之輸出內容),有測試 |

- 測試:`test/unit-inputGuard.test.mjs` 之 BOM 組(字串與檔案入口、只去一個、中間 BOM、兩入口對等、非字串〔`undefined`、`null`、數字、物件、陣列〕維持 marked 之原訊息且非 `TypeError`).指令:`npx mocha --no-parallel "test/unit-inputGuard.test.mjs" --timeout 180000`.

## R-FPOUT-01 `WMd2html` 之 `fpOut` 須於任何轉換之前檢查

- 規則(2026-12-14,排程第 1035 項 MD4):`fpOut` 須為可寫入之檔案路徑字串,以 wsemi `chkPath(fpOut, 'fpOut', { file: true })` 判定(單一實作,與 `rd.strictPath` 共用 `_chkPathMsg`);非空字串、不含 NUL、不以 `/` 或 `\` 結尾、最末段不為 `.`／`..`、不為根(磁碟根、UNC 分享根)、不為 `\\.\` 裝置命名空間;不合者於**任何轉換之前**回傳 `Promise.reject(new Error(<說明>))`(2026-12-28 前為字串 reject,見 R-REJECT-01),訊息 `invalid fpOut: must be a non-empty string`、`…must not contain a NUL character`、`…must be a file path`,不含傳入之值(dspec V19、V20).置於 `fpIn` 存在檢查之後(兩者皆無效時先報 `fpIn`);**無條件**:有給 `funProcFpOut` 時此處仍須有效,`funProcFpOut` 回傳之路徑不另檢查(寫入時由 fs 處理).`funProcFpOut` 之回傳值一律 `await`,不以 `ispm` 先判定(2026-12-28;thenable 與自設 `Symbol.toStringTag` 之 Promise 亦取其結果);盤點 `git grep --untracked -nE "ispm\(|ispm\.mjs" -- src` 應為 0 命中(對照:同式把 `ispm` 換成 `isfun` 應有命中).
- why:過去不檢查,無效之 `fpOut`(`undefined`、`null`、非字串、空字串、含 NUL)要等整個轉換完才於 `fs.writeFileSync` 拋出與 `fpOut` 無關之 `TypeError`／`ENOENT`,缺圖等其他錯誤且先於此現身,肇因難辨;以分隔字元結尾之路徑(`x/`)於 Windows 過去寫出無結尾分隔字元之檔(實測).
- 行為變更(裁定維持拒收,已寫入 README):`fpOut` 給 `undefined`/`null`/空字串而由 `funProcFpOut` 回傳實際路徑者,過去可行,現被拒;下游自有套件(w-md2docx `src/cvMdTo.mjs:164`、`src/cvMdToDocx.mjs:142`)恆傳非空之絕對路徑,不受影響.
- 盤點指令:`git grep --untracked -nE "chkPath|fpOut" -- src/WMd2html.mjs`;判準:`chkPath(fpOut` 恰 1 處,位於 `fsIsFile(fpIn)` 檢查之後、任何 `fs`／轉換呼叫之前;其後 `fpOut` 不改寫(寫檔用 `fpOutAbs`,見 R-FPOUT-02).
- 測試:`test/unit-inputGuard.test.mjs` 之 fpOut 組(無效值表含精確訊息、先於轉換〔缺圖時仍報 `fpOut`、`funProcFpOut` 不被呼叫〕、有效形態、`fpIn` 不存在與非字串之固定訊息不帶路徑).指令同上.
- `fpIn` 之訊息(2026-12-14 主控複審時改):不存在(含非字串)一律 `Promise.reject(new Error('fpIn does not exist'))`,不回顯路徑(dspec V20、K9;與 w-md2docx 之 `'fpInMd does not exist'` 同).盤點指令:`git grep -n "does not exist" -- src`;判準:`WMd2html.mjs` 恰 1 處且為固定字串,無 `${fpIn}`.

## R-FPOUT-02 使用端所給之相對路徑,以呼叫當時之工作目錄為準

- 規則(2027-01-01;dspec V25):對外入口所收之檔案或資料夾路徑,於檢測之後、任何等待之前轉為絕對路徑,其後只用該值;先檢測再轉(空字串轉出者為工作目錄).交給使用端函數之路徑與訊息維持使用端所給之原字串.
- why:轉換須數百毫秒至數秒,寫檔在最後;其間行程若切換工作目錄(同一行程之他段程式、命令列工具之下一步),相對之 `fpOut` 於寫檔當下才解析,會覆寫他處之同名檔.
- 站點全集(會收路徑之對外入口與鍵;套件無命令列與設定檔):

| 站點 | 轉換處 | 判準 |
|---|---|---|
| `WMd2html` 之 `fpOut` | `src/WMd2html.mjs`,`chkPath(fpOut` 之後 | 已套(2027-01-01):`fpOutAbs = fsGetAbsPath(fpOut)` |
| `opt.funProcFpOut` 之回傳值 | 寫檔前 | 已套(2027-01-01):`fsGetAbsPath(回傳值, { cwd: cwdCall })`,`cwdCall` 為呼叫當時之工作目錄;傳入之 `fpOut` 為原字串.非字串者原樣交 `fs`(錯誤不變);純空白之字串亦原樣,仍於寫檔當下解析(已知限制,罕見) |
| `WMd2html` 之 `fpIn` | 入口同步段 | 已套(既有,`path.resolve`):輸出之圖片路徑由它導出,須為正規化之寫法,故不改用 `fsGetAbsPath`(後者保留尾端分隔字元) |
| `WMd2html` 之 `opt.imgFdLimit` | 入口同步段 | 已套(既有,`path.resolve`;用於所在資料夾之比對,須正規化) |
| `getImgRefs` 之 `opt.fdIn` | 入口同步段 | 已套(既有,`path.resolve`;同上) |
| md 內之圖片引用 | `src/_cvMd.mjs` 之 `regRef` | 不適用:以已定案之 `fdIn` 為基準 |
| `md2html` | — | 不適用:不收路徑 |

- 盤點指令:`git grep --untracked -nE "fsGetAbsPath\(|path\.resolve\(" -- src`,應為 6 處(`WMd2html.mjs` 之 `imgFdLimit`、`cwdCall`、`fpOutAbs`、`fpIn`、`funProcFpOut` 回傳值,`getImgRefs.mjs` 之 `fdIn`)加 `_cvMd.mjs` 之 1 處;新增收路徑之鍵者補入上表.
- 測試:`test/unit-latePath.test.mjs`(以子行程在甲夾呼叫後立即切換至放有同名項目之乙夾;產物須在甲夾,乙夾逐位不變;給絕對路徑者改前改後相同).指令:`npx mocha --no-parallel "test/unit-latePath.test.mjs" --timeout 180000`.

## R-REJECT-01 `WMd2html` 之 reject 一律為 `Error`

- 規則(2026-12-28,md1740;dspec V16):`WMd2html` 只以 reject 表達失敗,其值一律為 `Error`,說明在 `message`;無效輸入與操作失敗同此.例外:`opt.funProcFpOut` 所拋或 reject 之值由使用端產生,原樣傳出,不包裝.`md2html` 亦以 `Error` reject.
- why:過去 `fpIn` 不存在與 `fpOut` 無效為字串,`opt`、`imgFdLimit`、缺圖、base64 超限為 `Error`,呼叫端須兩種都處理.
- 盤點指令:`git grep --untracked -nE "Promise\.reject\(|throw " -- src`;判準:每處皆為 `new Error(…)`(`src/WMd2html.mjs` 之 `Promise.reject(` 恰 2 處,皆在入口).`getImgRefs` 同此規則.
- 測試:`test/unit-inputGuard.test.mjs`(各無效 `fpOut` 與 `fpIn` 皆斷言 `instanceof Error` 與訊息)、`test/unit-WMd2html-out.test.mjs`(`funProcFpOut` 之 reject 值原樣傳出).

## R-FILELINK-01 輸入檔與圖片檔跟進符號連結

- 規則(2026-12-28,md1740):判斷 `fpIn` 與本機圖是否存在,一律 `fsIsFile(fp, { followLink: true })`(以 stat 判定);指向不存在處或資料夾者為不存在.標題與相對路徑之基準為傳入之路徑,不改用指向之檔.`imgFdLimit` 之實體位置判定不變(R-IMGFD-01).
- why:`fsIsFile` 預設以 lstat 判定,指向檔案之符號連結一律為 false;而 `imgFdLimit` 之檢查跟進連結放行,同一檔先放行後又判為不存在.
- 站點全集與判準:

| 站點 | 判準 |
|---|---|
| `WMd2html` 入口之 `fpIn` | 已套 `followLink` |
| `fillImgs` 之缺圖檢查 | 已套 `followLink` |
| `fillImgs` 轉碼前之 `fsIsFile(fp)`(無 `followLink`) | 刻意不套:用來認出符號連結,認出者改給 `fs.realpathSync(fp)`.w-image-proc 之 `proc` 以 lstat 判定而不收連結;該套件改為跟進後,此段可移除 |
| `fs.statSync(…).size`、`fs.readFileSync(fpIn)` | 本即跟進連結 |

- 盤點指令:`git grep --untracked -n "fsIsFile(" -- src`,應恰 3 處如上表.
- 測試:`test/unit-fileLink.test.mjs`.Windows 一般帳號無權建立檔案連結,該檔先試建真的連結,建不出者以 `fs` 之替身代之(lstat 得連結本身,stat、realpath 與讀檔跟進);真的檔案連結未於 Windows 實測,可建立連結之環境執行同一測試檔即為實測.

## R-SCAN-01 掃描輸入內容之程式須於線性時間完成

- 規則(2026-12-29,mh1837):對 md、html 屬性值、CSS 值與表格之掃描,輸入加倍時耗時約加倍.正規表示式不得有:①相鄰而可比對同一字元、中間各項皆可為空之量詞;②以 `$` 錨定而其前之量詞可由字串中間任一處起算者;③起首可重複出現,而找不到結尾時各自重掃至字串結尾者;④同一段文字可有多種切法之巢狀量詞.做不到者改為逐字掃描,或自右而左記下各位置之結果.表格以列與欄之索引(Map、Set)取格,不為每一欄或每一格重掃整列.
- why:md 可為他人所給之長文,轉換期間占住事件迴圈;規則①～④之樣式於一般文件看不出差別.
- **標籤與屬性之切法同 html 解析器**(2026-12-30,mh1990):引號只在等號後之第一個字元(其間可有空白)時才是屬性值之起點;標籤名稱、屬性名稱與未加引號之值內之 `"`、`'`、`<`、`=` 皆為其一部分;`/` 於未加引號之值內為值之一部分,於名稱之後為分隔;未閉合之標籤(無 `>`,或屬性值之引號不成對)延伸至字串結尾,其後不再有標籤.過去凡撇號與引號皆視為引號起點,`<img alt=it's src=a.png>` 於 html 區塊內不被認出.以 jsdom 為基準.
- 改寫掃描之要求:判定結果不得改變.以改前之版本為基準,含固定案、隨機短字串(字元集只取語法字元,使命中率夠高)之對拍,且先植入一個差異確認對拍驗得出來.
- 站點全集與判準:

| 站點 | 作法 |
|---|---|
| `src/_htmlScan.mjs` `replaceTags`(圖表名、圖片引用、列出引用) | 已套:`getTagEnds` 自右而左求得各位置於各種所在(名稱、屬性之間、等號之後、值內)時之標籤結尾,再由左而右逐標籤處理 |
| `src/_htmlScan.mjs` `removeEmptyLinks`(圖片移除後之無文字連結) | 已套:自右而左記下各位置起可否接到連結結尾 |
| `src/WMd2html.mjs` `isNoAccessCss` | 已套:樣式內之空白量詞各由一個必要字元隔開 |
| `src/WMd2html.mjs` `getSrcsetUrls` | 已套:尾端逗號逐字去除 |
| `src/WMd2html.mjs` `getUnresolvedRefs` | 已套:先取出成對大括號,再濾除只有空白者 |
| `src/md2html.mjs` `getDecls`、`reCssToken` | 已套:各分支之首字元互斥或依序先中,每個字元只屬一個單位 |
| `src/md2html.mjs` `parseCols`、`mergeCellsH` | 已套:欄索引以 Set 去重與查找 |
| `src/md2html.mjs` `getColMap`、`getNthCells`、`mergeCellsV` | 已套:每欄只記佔住最久之格,各列、各欄之格以 Map 取得 |
| `src/md2html.mjs` 之 `/;\s*$/`(2 處)、`reImportant` | 不需改:起首為必要字元,其後之空白段互不重疊 |
| `src/_htmlScan.mjs` `findAttr` 之 `reAttr`、`src/md2html.mjs` `encImgSrc` 與 `fixImgSrc`、`src/WMd2html.mjs` `getSrcsetUrls` 之 `re`、`isNoAccessCss` 之跳脫還原、`getUnresolvedRefs` 之空白折疊 | 不需改:每次比對由前一次之結尾續行,各段互不重疊 |
| `src/md2html.mjs` 之樣式選項格式(`reColor` 等) | 不在內:對象為呼叫端之選項值,不是輸入內容 |
| `src/_cvMd.mjs` `cvItemNum` 逐一圖表名取代全文 | 刻意不改:耗時為圖表數與文件長度之積,數字見 `rulebook.md`〈已知限制〉 |
| marked、DOMPurify、jsdom、KaTeX、highlight.js、wsemi `html2str` | 不在內:相依套件之耗時,由該套件處理 |

- 盤點指令:`git grep --untracked -nE "/.*[*+{].*/[gimsuy]*[,.;)]|new RegExp\(" -- src`(另含註解與 import 列);判準:作用於輸入內容而帶量詞者皆在上表.新增掃描時補列.
- 測試:`test/unit-htmlScan.test.mjs`(`replaceTags`、`removeEmptyLinks` 與測試內之對照正規表示式逐一比對:固定案、隨機 30,000 組,皆傳入計次之字串,掃描位置不前進者立即轉紅而不懸置;隨機標籤 10,000 組之標籤結尾與第一個 `src` 同 jsdom;長輸入於時限內完成)、`test/unit-scale.test.mjs`(經 `md2html`、`WMd2html` 之長輸入與大表格).掃描類以固定 5 秒為界(現行皆不到 1 秒),表格類與同一表格不帶標記時之耗時相比,不以絕對時間判定.指令:`npx mocha --no-parallel "test/unit-htmlScan.test.mjs" "test/unit-scale.test.mjs" --timeout 180000`.
