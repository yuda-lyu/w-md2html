# 規則帳本:公式、表格、字級與樣式

本檔為 `rulebook.md` 之分冊(2026-12-26 起,只搬移),總說明與〈分冊索引〉見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依〈分冊索引〉找到所在之檔.

## R-CSS-01 輸出引用之第三方 CSS 版本須與產出 HTML 之套件版本一致

- 規則:md2html 回傳之 `styleSrcs`(mergeStyle:true 時內嵌為 `<link>`)所引用之 KaTeX CSS,版本一律由 `katex.version` 組成,不得寫死.why:katex 0.18 起內部 class 加 `katex-` 前綴,CSS 與 JS 版本不符即跑版(2026-10-07 實測:上標字級 19.36px,應為 13.55px).
- 單一擁有者:`src/md2html.mjs` 之 `styleSrcs`;WMd2html 經 `mergeStyle:true` 共用,不另定義.
- 盤點指令:`git grep --untracked -n "cdn" -- src`
- 站點全集與判準(2026-10-07):

| 站點 | 判準 |
|---|---|
| `src/md2html.mjs` KaTeX CSS(`katex@${katex.version}`) | 已套 |
| `src/md2html.mjs` highlight.js github 主題 CSS(cdnjs 11.9.0 寫死) | 刻意不套:hljs 11.x 主題 class 相容,11.12.0 輸出以此 CSS 實測渲染正常(11.13.0 只多出 bash 參數之 `hljs-attr`,為既有 class);cdnjs 鏡像可能落後,動態版號有 404 風險.若要對齊,改 jsdelivr npm 路徑 `highlight.js@<版>/styles/github.min.css` |

- 測試:`test/unit-md2html-deps.test.mjs` 之「KaTeX CSS 版本與已安裝 katex 一致」3 條(md2html mergeStyle:false、mergeStyle:true、WMd2html).指令:`npx mocha --no-parallel "test/unit-md2html-deps.test.mjs" --timeout 180000`

## R-KATEX-01 公式含中文或字型外符號時須仍渲染為公式,不因 KaTeX strict 丟錯或轉為錯誤呈現

- 規則:`src/md2html.mjs` 傳給 marked-katex-extension 之選項為 `throwOnError:false`、`nonStandard:true`,**不明設 `strict`**(依 KaTeX 預設:0.19.1 `src/Settings.ts` 之 `strict` 無 `default`,依該檔規則「未指定時由首個允許型別決定」=列舉首值 `'warn'`;實測行為同 `'warn'`).含中文等非數學字元(`unicodeTextInMathMode`)與不在 KaTeX 字型內之符號(`unknownSymbol`、`symbolNotInFont`,如 emoji、☃、阿拉伯字母)之公式須渲染為公式(`.katex`,字元排入顯示層 `.katex-html`),僅 KaTeX 以 `console.warn` 提示,不丟錯、不轉為 `.katex-error`;只有 TeX 語法錯誤(ParseError,如 `\frac{1`)才以 `.katex-error` 紅字呈現原始碼.若日後要明設 `strict`:不得為 `'error'`,亦不得為對上列錯誤碼回 `'error'`/`true` 之函式;明設須同時於 README 說明.
- why:KaTeX 0.19.0 起缺字元度量改經 `strict` 回報(錯誤碼 `symbolNotInFont`),`strict` 為 `'error'` 時丟 ParseError(0.18.10 該錯誤碼不經 `strict`,實測);本套件 `throwOnError:false` 會把丟錯轉成 `.katex-error`,中文公式將整個變紅字原文.
- 單一擁有者:`src/md2html.mjs` 之 `markedKatex({...})` 選項;marked-katex-extension(`lib/index.esm.js`)以 `katex.renderToString(text, { ...options, displayMode })` 原樣透傳選項,不自設 `strict`(2026-11-09 讀碼).
- 盤點指令:`git grep -n "strict" -- src` 應無結果(離開碼 1;2026-11-09 實測無符合);`git grep -n "markedKatex" -- src` 應只有 `src/md2html.mjs` 之 import 與 `marked.use(markedKatex({` 兩處.
- 站點全集與判準(2026-11-09):

| 站點 | 判準 |
|---|---|
| `src/md2html.mjs` `markedKatex({ throwOnError:false, nonStandard:true })` | 已套(刻意不明設 `strict`) |
| `src/WMd2html.mjs` | 經 md2html,不另呼叫 KaTeX;其 `getUnresolvedRefs` 排除 `.katex`/`.katex-error`/`math`(見 R-FIGREF-01) |

- 實測矩陣(2026-11-09,`katex.renderToString(tex, { throwOnError:false, strict })`,katex 0.18.10 與 0.19.1 各一;`.katex-error` 欄為輸出含 `katex-error`):

| 輸入 | `strict` 未設 | `'warn'` | `'ignore'` | `'error'` |
|---|---|---|---|---|
| `面積 = x^2`(math 內中文) | 公式,warn 2 則 | 同未設 | 公式,0 則 | `.katex-error` |
| `\text{面積} = x^2` | 公式,0 則 | 同未設 | 同未設 | 公式 |
| `x = 😀`、`☃`、`ب` | 公式,warn 2 則(`unknownSymbol`+`symbolNotInFont`) | 同未設 | 公式;0.19.1 為 0 則(0.18.10 仍 1 則 `No character metrics`) | `.katex-error` |
| `\frac{1`(ParseError) | `.katex-error` | 同未設 | 同未設 | 同未設 |
| U+E000(私用區) | `.katex-error` | 同未設 | 同未設 | 同未設 |

  另:`strict` 為回傳 undefined 之函式時,0.19.1 視同未設(警告;與 0.19.0 發布說明「回傳 undefined/null 改為警告」一致),0.18.10 視同 `'ignore'`(中文 0 則警告);兩版皆不丟錯、不轉 `.katex-error`.

- 測試:`test/unit-md2html-deps.test.mjs` 之「含中文字元之公式」、「含不在字型內之符號」、「語法錯誤之公式以 .katex-error 呈現原始碼」3 條(語意斷言:`.katex`/`.katex-display` 在、無 `katex-error`、字元在顯示層、前後文不受影響;警告之有無與文字依版本而異,不斷言).指令:`npx mocha --no-parallel "test/unit-md2html-deps.test.mjs" --timeout 180000`.
- 變異證據(2026-11-09,於 `./tmp` 之 src 複本改 `markedKatex` 選項,0.18.10 與 0.19.1 各跑):`strict:'error'` 兩版皆 3 條轉紅(23 綠);`strict:(code)=>code==='symbolNotInFont'?'error':'ignore'` 於 0.19.1 僅「字型外符號」1 條轉紅(25 綠)、於 0.18.10 全綠(26)——證實 0.19.0 之行為變更;無變異對照組兩版皆 26 全綠.
- 已知限制:未設 `strict` 時,每個中文字元(math 模式)或字型外符號於 Node 端各印一則 `console.warn`(KaTeX 自身,非錯誤);要靜音須明設 `strict:'ignore'`(0.19.1 全靜音,0.18.10 仍有缺度量一則)並於 README 說明,尚未做,待裁示.

## R-SYNTAX-01 換行與表格樣式標記一律用 data-for

- 規則:換行佔位用 `<div data-for="br"></div>`,表格樣式用 `<div data-for="tab" data-style-th=... data-style-td=...>`.`<docx_br>`(2026-06-22 `4470986` 廢止)與 `for="..."`(2026-07-16 `88da0ce` 改為 `data-for`,因 DOMPurify 3.4.12 起洗掉 div 之 for)不得再用;marked 18.0.12 起含底線之標籤名(如 `<docx_br>`)會以字面文字顯示.
- 盤點指令:`git grep --untracked -nE "docx_br|[^-]for=\"(br|tab)\"" -- src test examples`,應無結果(離開碼 1).
- 站點:處理於 `src/md2html.mjs`(data-for="br"/"tab" 區段);使用於 `test/report.md`、`examples/ex-md2html.html`.已套.
- 表格標記(`data-for="tab"`)之屬性全集、定位、處理順序與無效值處置見 R-TABLE-01(2026-11-09 起);行內 code 之字級見 R-CODEFONT-01.
- 測試:`test/md2html.test.mjs`(data-for=br 2 條、data-for=tab 與逐欄樣式 7 條;表格標記之擴充見 R-TABLE-01).

## R-TABLE-01 表格標記(data-for="tab")以邏輯欄定位,處理順序固定,無效值視為未給

- 規則:`div[data-for="tab"]` 之屬性套用至其後第一張表格(md 或 html 表格),處理後移除標記;屬性全集、語意與處理順序如下.使用端需求出處:Gitea #112、#113(2026-11-09).單一擁有者:`src/md2html.mjs` 之 data-for="tab" 區段與其上之內部輔助函數(`addStyle`、`getColMap`、`getNthCells`、`parseCols`、`getDecls`、`trimCss`、`pickProps`、`cellKey`、`canMerge`、`sameCell`、`mergeCellsH`、`mergeCellsV`).
  1. **逐欄樣式依邏輯欄**:`data-style-th-{n}`/`data-style-td-{n}` 之 n 為 0 起算之欄索引;表內有實際跨列或跨欄之 cell 時,依邏輯欄定位——`getColMap` 計入上方 rowspan 與左方 colspan 所佔之格,rowspan 不跨 thead/tbody/tfoot 區段(超出者截至區段末列,`rowspan=0` 為至區段末列),跨欄之格只在起始欄套用.各欄之 cell 由 `getNthCells` 走訪整表一次取得,不逐欄重掃(R-SCAN-01).why:過去以「該列第 n 個 th/td」定位,rowspan 下方各列少了左側之格而錯欄或漏套.
  2. **無跨列跨欄之表維持舊定位**:同列第 n 個同標籤(th 或 td)之 cell,混用 th/td 之列照舊(`data-style-td-0` 為該列第 0 個 td).why:使用端之既有輸出須逐位元組不變(主控裁示);邏輯欄於此類表與舊定位只在「混用 th/td 之列」不同.
  3. **行內 code 繼承儲存格字級**:表內每個 code 取其所在 th/td 最終 style(全域與逐欄套用後)之 `font-size`、`mso-line-height-rule`、`line-height`(同名宣告之取捨同 CSS,見下),依此順序寫入 code 之 style,置於 code 自帶 style 之前(自帶者優先).why:Word 匯入 html 時 code 不繼承 th/td 之 inline 字級,於固定行高下被裁切.表外之 code 不處理.`pickProps` 對同名宣告之取捨(2026-12-28,md1740;R-TABLE-02 共用):值為空(含只有 `!important`)者略過,帶 `!important` 者不被其後未帶者取代,其餘取最後者;寫入 code 之值去除 `!important`,其餘照原樣(CSS 繼承只取生效之值,優先度不隨之傳遞;帶著寫入會蓋過 code 自帶之 `style` 與 `data-style-code`,與「自帶者優先」不合).**宣告之拆法同 CSS 語法**(`getDecls`,2026-12-29,mh1837):註解略過(換為一個空格,前後之文字仍分開);字串、括號與 `url()` 內之 `;` 不分段;`!important` 與 `important` 之間可有空白與註解,其後可有註解;`!` 不在尾端之 `!important` 者該宣告無效而略過;字串或 `url()` 未閉合者該宣告捨棄,括號未閉合者補上右括號,使其不影響寫入處其後之宣告;空白只認 CSS 空白.寫入之值不含註解.不判其他無效值(如 `font-size:abc`),該類照原樣寫入;不展開 `font` 簡寫.基準為瀏覽器之 `getComputedStyle`:以隨機宣告對拍儲存格原 `style` 與寫入 `<code>` 之 `style` 於同一父元素下之字級與行高(jsdom 為測試內之固定案,Chromium headless shell 1,000 組 0 不符).
  4. **`data-style-code`**:附加於表內全部 code 之 style(位於繼承值之後、code 自帶 style 之前),缺結尾 `;` 者補之.
  5. **`data-merge-h="0,1,2"`**:同一列內,指定欄之間邏輯欄相鄰且 `innerHTML`(去頭尾空白)相同者合併為一格(colspan,刪除右側之格,保留最左格之內容與樣式);thead/tbody/tfoot 之列皆適用;被上方 rowspan 佔住之欄不算相鄰.
  6. **`data-merge-v="0,1"`**:各 tbody 內,指定欄上下相鄰且內容相同者合併為一格(rowspan,刪除下方之格);依列出順序為階層,後面列出之欄只在前面列出之各欄之同一合併區塊內才合併(2026-12-14 起 README 〈Table Markup〉之同句已由「後列之欄」改為此措辭,因「列」易誤為表格之列);僅 tbody(thead/tfoot 刻意不併);各 tbody 獨立.
  7. **`data-merge-keep="true"`**:第一個 `data-merge-v` 欄之各區塊不跨頁——區塊內各列加 `page-break-inside:avoid`(Word 之 cantSplit),非末列各格內容外包 `<div style="page-break-after:avoid;">`(Word 之 keepNext);須有有效之 `data-merge-v`.
  8. **處理順序**:全域樣式 → 逐欄樣式 → code 繼承 → 左右合併 → 上下合併 → 不跨頁.逐欄樣式先於合併,故合併格保留其欄之樣式;左右合併後之格不再參與上下合併,故跨整列之分類列切斷上下合併.標記處理先於 `tableHorizontalAlignmentCenter` 之外包.
  9. **無效值視為未給,不拋錯、不影響其餘處理**(依 `輸入參數之檢測機制.md` K3 之精神:選填之值給了而不合,改用未給;此為 md 內容之標記屬性,非函數 opt):欄索引逗號分隔,各項去頭尾空白後須為 `^\d+$` 且為安全整數,重複者取一次,無效之項略過;超出欄數者亦略過(2026-12-28,md1740:`getColMap` 回傳邏輯欄數 `nCol`,`colsV` 先濾除 `>= nCol` 者,使其不成為合併之階層,也不使 `data-merge-keep` 對各列生效;`colsH` 之超出者無對應 cell,本無作用,不另濾);`data-merge-keep` 只有去頭尾空白後等於 `true`(全小寫,同 B2 廣義布林)才啟用;標記後無表格者只移除標記.
  10. **合併之保守判準**:空白格(`innerHTML` 去頭尾空白為空)不合併;th 與 td 不互併;已有 rowspan/colspan(含先行左右合併而成之 colspan)之格不參與;內容以 `innerHTML` 比對(含行內 code 已繼承之 style),同字而格式不同者不合併.
- 盤點指令:`git grep --untracked -nE "kpCol|hasSpan|colsH|colsV|mergeKeep" -- src`;表格標記屬性全集:`git grep --untracked -noE "data-(style|merge)-[a-z]+(-\{n\})?" -- src README.md test/report.md`.
- 站點全集與判準(2026-11-09):

| 站點 | 判準 |
|---|---|
| `data-style-th/td-{n}`(有 span 之表) | 已套邏輯欄(`kpCol`) |
| `data-style-th/td-{n}`(無 span 之表) | 刻意不套邏輯欄:(2) 之舊定位,輸出逐位元組不變 |
| 全域 `data-style-th/td` | 不涉定位(`tab.querySelectorAll('th'/'td')`),維持 |
| code 繼承與 `data-style-code` | 已套(`tab.querySelectorAll('code')` 取最近之 th/td,表外與 caption 內之 code 只附加 `data-style-code`) |
| `data-merge-h` | 已套(thead/tbody/tfoot 各列) |
| `data-merge-v`、`data-merge-keep` | 已套(僅 tbody);thead/tfoot 刻意不套(建議以 tbody 資料列之群組為範圍) |
| 巢狀表(cell 內之 table) | 邏輯欄、合併只處理外層 `tab.rows`;全域 `data-style-th/td` 與無 span 之舊定位仍含巢狀表之 th/td/tr(與過去相同,已知限制) |

- 測試:宣告之拆法見 `test/unit-cellCodeFont.test.mjs`〈儲存格style依CSS語法取宣告〉(9 條);欄數多之表之耗時見 `test/unit-scale.test.mjs`.其餘(`test/md2html.test.mjs`,2026-11-09 共 35 條,依 R-TABLE-01 條號標註):逐欄樣式依邏輯欄 5 條((1)(2));行內 code 之 code 繼承與 `data-style-code` 5 條((3)(4));合併 22 條((5)~(10));另 3 條 styleDef(R-CODEFONT-01).指令:`npx mocha --no-parallel "test/md2html.test.mjs" --timeout 180000`.
- 驗證(2026-11-09):①修前紅:新測試 35 條對 HEAD 版 `src/md2html.mjs` 之 28 紅(其餘 7 條為「不變」類之守衛:未用字級與 `data-style-code` 時 code 不加 style、表外 code 不受影響、無 span 之表維持舊定位、未指定與不相鄰不合併、已有 span 不參與、空白格與 th/td 不併、標記後無表格不拋),守衛類與其餘以變異驗證:25 種變異全殺(各變異與其被殺之測試見 `sgud/exp/experience.md` 2026-11-09);②等價(L3):無標記之表 60 份、只用既有屬性且無 rowspan/colspan 之表 120 份(含 raw html 混用 th/td、tfoot、caption)、repo 既有 md 6 份,HEAD 版與現行版輸出逐位元組相同(含 code 者僅差 `<code style>`);③轉 docx(Word 16,w-html2docx 1.0.49):建議附錄之表 A~E 與左右合併表 F 共 13 項皆符(`w:sz`、`w:vMerge`、`w:gridSpan`、`w:cantSplit`、`w:keepNext`、`w:shd`、`w:color`、`w:jc`),HEAD 版 13 項皆不符.

## R-TABLE-02 未標記之表格:th/td 之 inline `font-size` 須由其內之 `<code>` 繼承

- 規則(2026-12-14,排程第 374 項①;使用端回報):`data-for="tab"` 標記之表格已依 R-TABLE-01(3) 把所在 th/td 最終 style 之 `font-size`、`mso-line-height-rule`、`line-height` 寫入其內 `<code>`;**未標記之表格**(md 表格、手寫 html 表格,含 `<pre><code>`)之 th/td 若帶 inline `font-size`,其內 `<code>` 同樣以 `pickProps(cell style, ['font-size'])` 取得並置於 code 自帶 `style` 之前(自帶者優先).只繼承 `font-size`:標記表之行高係標記所產生之既定行為,未標記者之行高為使用者手寫,不代為複製.th/td 無 inline `font-size` 者逐字不變(不加 `style`).
- why:Word 匯入 html 時 `<code>` 不繼承所在 th/td 之 inline 字級(沿用表格或文件預設字級),手寫字級之儲存格內 code 與儲存格文字字級不一(實測 w-html2docx 轉出之 docx:儲存格 8pt/14pt 內之 code 皆為表格預設 11pt;修後為 8pt/14pt).
- 單一擁有者:`src/md2html.mjs` 之 `doneCodes`(標記段已處理之 code 之 `WeakSet`)與其後之 `th code, td code` 一段(位於標記段之後、`linkBlank` 之前,即先於 `tableHorizontalAlignmentCenter` 之外包);標記段以 `doneCodes.add(code)` 登記其處理之每個 code,通用段略過之,故標記表之 code 不重複寫入(含巢狀於標記表內之未標記表:其 code 由標記段處理,取最近之 th/td 即內層儲存格).
- 盤點指令:`git grep --untracked -nE "doneCodes|th code, td code|pickProps\(" -- src`;判準:`pickProps(` 呼叫恰 2 處(標記段三項、通用段 `['font-size']`),`doneCodes.add` 於標記段之 `tab.querySelectorAll('code')` 迴圈首行、`doneCodes.has` 於通用段迴圈首行.
- 站點全集與判準:

| code 之位置 | 判準 |
|---|---|
| 標記表(`data-for="tab"`)之 th/td 內 | 標記段處理(R-TABLE-01(3),三項繼承 + `data-style-code`),通用段略過 |
| 未標記之 md 表格、手寫 html 表格之 th、td 內(含 `pre > code`、多個 code、儲存格內之區塊元素內) | 已套:只取 inline `font-size`(同名宣告之取捨見 R-TABLE-01(3)、屬性名大小寫不分) |
| th/td 無 inline `font-size` | 不加 `style`,輸出逐字不變 |
| code 自帶 `style` 含 `font-size` | 自帶者在後而優先(已套,有測試) |
| 巢狀表(標記表之儲存格內之未標記表) | 由標記段處理(迴圈含巢狀表之 code),取內層儲存格之字級(已套,有測試) |
| 表外之 code、`<caption>` 內之 code(不在 th/td 內) | 不處理(同 R-TABLE-01) |
| 瀏覽器端(`md2html` 於瀏覽器執行) | 同一程式,無平台差異;inline `font-size` 勝過 styleDef 之 `.md table code`,故手寫字級之儲存格內 code 於瀏覽器亦隨儲存格(R-CODEFONT-01 之該站點已更新) |

- 測試:`test/unit-cellCodeFont.test.mjs`(td、th、其他宣告共存、同名取最後者與大小寫、自帶 style 之順序、多個 code、儲存格內之區塊元素、巢狀表、`pre code`、不變類〔無 font-size、表外、caption〕、行高不繼承、標記表不重複寫入、標記表內巢狀未標記表).指令:`npx mocha --no-parallel "test/unit-cellCodeFont.test.mjs" --timeout 180000`.真 Word 驗證:`WMd2html` 產出之 html 交 `w-html2docx` 轉 docx,讀 `word/document.xml` 各 code 之 `w:sz`(2026-12-14 實測,結果見 state.md).

## R-CODEFONT-01 行內 code 之字級須明訂為所在元素之字級(styleDef)

- 規則:styleDef 須對 li、table、p、h1~h6 內之行內 code 明訂 `font-size` 為該元素種類之字級選項值(`fontSizeDef`、`fontSizeTab`、`fontSizeP`、`fontSizeH1`~`fontSizeH6`);li、table 內之區塊程式碼(`pre code`)維持 `fontSizeCode`.why:Word 匯入 html 時 `<code>` 不繼承父層字級(`font-size:inherit` 亦無效),其 run 無 `w:sz` 而沿用文件預設字級(12pt),使同表同標題內程式碼與周圍文字不一,固定行高下底線被裁.不採等長字型(w-html2docx 以 `fontFamilies` 強制全文字型,使用端確認不需).
- 順序(同特異度,後宣告優先):li、table 先於 p(td/li 內 p 之文字為 `fontSizeP`,其內 code 須同);pre 規則(`.md li pre code`、`.md table pre code`)後於 li、table 規則.
- 單一擁有者:`src/md2html.mjs` 之 styleDef(R-CSS-01 之同一字串);表格標記內之 code 另依 R-TABLE-01(3) 依儲存格 inline style 明訂.
- 盤點指令:`git grep --untracked -nE "^\.md .*code \{" -- src`;各元素內 code 之父元素鏈以 md2html 轉 `p/li/blockquote/h1/表格/註腳/清單內 pre` 實測(2026-11-09).
- 站點全集與判準(2026-11-09):

| 站點(code 之位置) | 判準 |
|---|---|
| p、li、table(td/th)、h1~h6 | 已套 |
| blockquote | 已套:marked 於 blockquote 內必包 p(實測 `blockquote > p > code`),隨 p |
| 註腳(`section > ol > li > p`) | 已套:隨 p |
| li、table 內之 `pre code`(區塊) | 已套 `fontSizeCode`(與過去之瀏覽器外觀相同:pre 之 `fontSizeCode` 由 code 繼承) |
| 頂層 `pre code`(區塊) | 刻意不套:過去即無 code 規則,維持 |
| raw html 之 div/span 等內之 code | 未套,已知限制:瀏覽器繼承 `.md` 之 `fontSizeDef`,Word 沿用文件預設字級 |
| th/td 以手寫 `style` 設 `font-size` 者之內之 code(含 `pre code`) | 已套(2026-12-14,R-TABLE-02):code 帶儲存格之 inline `font-size`(inline 勝過 styleDef,故瀏覽器亦不再改採 `fontSizeTab`);行高等其他手寫宣告不繼承 |
| 其他元素(div、span、li、p 等)以手寫 `style` 設字級者之內之 code | 未套,已知限制:瀏覽器改採該元素種類之 `fontSize*`(README〈Upgrade Notes〉已註明) |

- 測試:`test/md2html.test.mjs` 之 styleDef 3 條(各元素之規則、後宣告順序與 pre 規則、`mergeStyle:true` 內嵌);`test/reportTrue.html` 之 styleDef 增列 36 行(含 2 行註解與 1 空行)為此規則之標準輸出.

## R-STYLEOPT-01 樣式類選項值須合於格式(寫入 `<style>` 與 `style` 屬性者)

- 規則:呼叫端之選項值寫入 `<style>`(styleDef)或 html 屬性者,先以該鍵之格式判定;給了而不合格式者取該鍵預設(dspec K3:排版鍵,不屬安全、資料範圍、寫入目標、埠之例外,故不 reject);`undefined`、`null` 視為未給;`opt.debug` 恰為 `true` 時以固定詞彙提示(不含值),經 `getOptReader(...).warn`.各格式皆不含 `< > ; { } \ / * @`,值不能結束宣告、規則區塊或 `<style>` 元素,亦不能開啟 CSS 註解;空白(字型名除外)只認 CSS 空白(tab、LF、FF、CR、半形空格),字型名收 tab 與 Unicode 空白分隔字元(`\p{Zs}`)、不收換行.提示須含鍵名、要求之格式與取用之預設.
- why(2026-12-11,主控裁示):樣式值於清洗之後寫入,未檢查時可改變輸出結構(轉檔服務之請求可帶這些鍵),並使 `opt.imgFdLimit` 失效.
- 單一擁有者:`src/md2html.mjs` 之格式常數(`reColor`、`reSize`、`reAlign`、`reImgWidth`、`reUnit`、`reNum`、`reFontName`)、尺寸字串之共用判定 `isSizeOf`(合於格式且數值部分為有限數)與 `getOptReader` 之 `rd`;`WMd2html` 經 `md2html` 取得同一判定.
- 格式表:

| 鍵 | 寫入位置 | 格式 | 不合者 | 理由 |
|---|---|---|---|---|
| `tableBorderColor` | styleDef 之 `border` | `#` 3/4/6/8 位十六進位;`rgb`/`rgba`/`hsl`/`hsla`(括號內僅數字、`,`、`.`、`%`、CSS 空白);`[a-z]+`;可 `!important` | `#666` | 常用顏色寫法皆在內;具名色以字母界定,不列清單 |
| `fontFamilies` | styleDef 之 `font-family`(各項以 `'…'` 包;**僅「整項為完整引號字串,或以引號外之逗號分隔之多段、每段為完整引號字串或不含引號之名稱」者原樣輸出,不再包一層**〔`isQuotedFont`〕;引號只包住項內一部分者〔`Arial "Foo"`、`a"b"`、`"A" B`、`"A" B "C"`、`'a' b`、`"A" B, 'C'`〕仍包單引號,輸出同修前;2026-12-12 主控裁示 ③,經外審 #1 自「含引號字元者一律原樣」收窄) | 非空陣列(快照後逐項判定,以快照之副本使用),各項只含 `\p{L}\p{M}\p{N}`、`\p{Zs}`、tab、`_ , -` 與成對引號段 | 內建清單(整個) | 字型名含中日韓文字與空白;引號須成對,否則吞掉其後宣告;已帶引號者(`'Times New Roman'`、`"X"`、`'a', 'b'`、`Arial, 'Times New Roman'`)再包一層會成 `''…''` 之無效 CSS,故原樣輸出;引號只包一部分者若也原樣輸出(初版之「含引號字元者一律原樣」)會得 `font-family: Arial "Foo"` 之無效宣告(修前包單引號為有效字串,屬新增之迴歸,外審 #1),故不放行 |
| `fontSizeUnit` | 組入 10 個預設字型大小 | CSS 長度單位或 `%`,前後無空白 | `pt` | 列舉單位 |
| `fontSizeScale` | 同上(乘數) | `isnum` 且大於等於 0 之有限數,**且與最大基數(20)之積為有限數**(R-FONTSCALE-01,2026-12-14) | `1` | 數值鍵;過去 `1e308` 使預設字級寫出 `Infinitypt` |
| `fontSizeDef`、`fontSizeH1`~`H6`、`fontSizeP`、`fontSizeTab`、`fontSizeCode` | styleDef 之 `font-size` | **數字**:有限且大於 0,且乘 `fontSizeScale` 後仍有限者,輸出 `n*fontSizeScale+fontSizeUnit`(與 JSDoc 一致,2026-12-12 主控裁示 ①;修前被忽略,如 `fontSizeH1:30` 得 `20pt`);**字串**:數字(可帶單位)、字型大小關鍵字、CSS-wide 關鍵字,可 `!important`,**數值部分須為有限數(2026-12-29,mh1837:`'1e400pt'`、`'1e400 !important'` 不收)**,原樣使用 | 基數×`fontSizeScale`+`fontSizeUnit`,`opt.debug` 時提示 | 單一尺寸值;不收函數寫法;`0`、`-0`、負數、`NaN`、`±Infinity`、乘積溢位者、非字串非數字者皆取預設 |
| `textAlignH1`~`H6` | styleDef 之 `text-align` | `left`、`right`、`center`、`justify`、`justify-all`、`start`、`end`、`match-parent`、CSS-wide 關鍵字;可 `!important` | `left` | 列舉 |
| `imgWidthMax` | 圖片 `style` 之 `max-width` | 數字或數字字串(大於等於 0 之**有限數**,去前後空白後補 `px`;2026-12-28 起 `'1e400'` 不收;數值 `-0` 等於 0 故得 `0px`,帶負號之字串 `'-0'` 依格式不收,兩者刻意不同);字串:數字加單位(**數值須為有限數,帶 `!important` 者亦同**,2026-12-29)、`none`、`max-content`、`min-content`、`fit-content`、`stretch`、CSS-wide 關鍵字;可 `!important` | 不設 `max-width` | 尺寸值 |

- 不寫入 `<style>` 或 html 屬性之選項:`linkBlank`、`tableHorizontalAlignmentCenter`(布林,輸出固定字串)、`mergeStyle`、`debug`、`funLog`、`funWalkTokens`、`imgConvertToBase64`、`imgFdLimit`、`funProcFpOut`;`htmlTemp` 為呼叫端之原樣模板,刻意不檢查.
- 盤點指令:`git grep --untracked -nE "\brd\(|rd\.strict\(|getFontSize\(|getTextAlign\(" -- src`(2026-12-12 起 `getStyleOpt` 併入 R-OPTREAD-01 之 `rd`);尺寸字串之站點:`git grep --untracked -n "isSizeOf(" -- src`,應恰 2 處(`getFontSize` 之十鍵、`isImgWidth`),定義除外;`fontSizeScale`、`fontSizeUnit` 不是尺寸字串(前者另有有限數之判定,後者只收單位).判準:新增之選項值若寫入 styleDef 或 html 屬性,須經 `rd` 以明定之格式判定並補入上表.
- K3 逐鍵(2026-12-12 主控裁示 ④,dspec 輸入參數之檢測機制):本表各鍵(寫入 `<style>` 或屬性者)與 `linkBlank`、`tableHorizontalAlignmentCenter`、`mergeStyle`、`funWalkTokens`(md2html)、`htmlTemp`、`imgConvertToBase64`、`funProcFpOut`(WMd2html)皆為「一般鍵」——給了而無效即取預設、`opt.debug` 時提示(`getOptReader` 之 `rd` 讀取,訊息為 `[tag] invalid opt.<key>: must be <desc>, using default <defDesc>`,不含值);**嚴格鍵只有 `imgFdLimit`**(安全／資料範圍,給了無效即 reject,`rd.strict`);無效時之預設即未給時之值,輸出與修前相同(修前即取預設者).
- 範圍外(不含):不收 `calc()`、`var()`、`clamp()`、CSS Color 4 寫法、含 `.` 或括號之字型名(README〈Upgrade Notes〉已列);放寬須重新推演格式不含之字元.
- 測試:`test/unit-styleOpt.test.mjs`(每鍵注入值、合格值正向對照、格式邊界、`opt.debug` 提示、`WMd2html` 路徑;2026-12-12 隨 ①③ 調整:字型清單不再含 `'x'`、`"y"`,無效之 `fontSizeDef` 清單不再含數字 `12`)、`test/unit-styleOptNum.test.mjs`(① 十鍵之數字值、`fontSizeScale`／`fontSizeUnit` 組合、小數與 `Number.MIN_VALUE`、乘積溢位、無效數字與非原始型別、混用字串與數字、debug 提示、`WMd2html` 路徑;③ 已帶引號之字型項〔完整引號字串放行〕、引號只包一部分者包單引號同修前〔6 案〕、分項邊界〔引號內之逗號不分項、空引號字串、前後端與兩逗號間之空項,7 案,機械變異存活者補案〕、無效配對、`WMd2html` 路徑).指令:`npx mocha --no-parallel "test/unit-styleOpt.test.mjs" "test/unit-styleOptNum.test.mjs" --timeout 180000`.

## R-FONTSCALE-01 預設字級(基數 × `fontSizeScale`)須為有限數,不得寫出 `Infinitypt`

- 規則(2026-12-14,排程第 1090 項 f;使用端回報):十個字級選項之預設為 `基數 × fontSizeScale + fontSizeUnit`;`fontSizeScale` 須為大於等於 0 之有限數**且 `FONT_SIZE_BASE_MAX × fontSizeScale` 為有限數**(`FONT_SIZE_BASE_MAX` 為各基數之最大值 20,即 `fontSizeScale ≤ Number.MAX_VALUE / 20` 約 `8.98e306`);不合者視為不合格式,`fontSizeScale` 取預設 `1`(`opt.debug` 時提示 `invalid opt.fontSizeScale: must be a non-negative finite number that keeps every default font size finite, using default 1`).此條件蘊含全部十鍵之預設積皆有限(最大基數之積有限 ⇒ 較小基數之積有限).與數字型 `fontSizeH1` 等之「給了數字 n,`n × fontSizeScale` 須有限」(R-STYLEOPT-01)同一判準.
- 解讀(需裁示,見 state):採「倍率整體無效、取預設 1」,不採「逐鍵退回該鍵之預設」——後者使同一倍率下部分鍵為倍率積、其餘為預設 1,且「該鍵之預設」本身即是溢位之積,語意不通;若採逐鍵,應為各鍵基數 × 1.
- 單一擁有者:`src/md2html.mjs` 之模組層 `FONT_SIZE_BASES`(十鍵之基數,唯一定義處)、`FONT_SIZE_BASE_MAX`、`getFontSize(key)`(基數取自 `FONT_SIZE_BASES[key]`,不另傳)、`isScale`、`isSizeNum`.產品站點(基數乘 `fontSizeScale` 之處)只有 `getFontSize` 內之兩處(預設值與數字型之積)與 `isSizeNum`(乘積有限判定),經 `git grep --untracked -n "fontSizeScale" -- src` 全集盤點;`WMd2html` 不自行運算,只轉傳 `fontSizeScale` 與十鍵.
- 已知限制:`fontSizeScale` 用 `isnum`,字串 `'0x10'`、`'0b11'`(依 JS 數字字串規則)仍被收並轉為 16、3(過去同,輸出不變);dspec 輸入參數之檢測機制 §7.2 建議 `isenum`/`rd.num`,本輪未改(待裁示).
- 盤點指令:`git grep --untracked -nE "FONT_SIZE_BASE|fontSizeScale|getFontSize\(" -- src`;判準:基數字面(12、20、16、14、11、10)只出現在 `FONT_SIZE_BASES` 定義處與 README/JSDoc 文字,`getFontSize(` 十個呼叫皆只傳鍵名.
- 測試:`test/unit-styleOptNum.test.mjs` 之 ④ 組(以 `nextUp(Number.MAX_VALUE / 20)` 為界之邊界案、前提測試、審計輸入清單〔1e308、'1e308'、MAX_VALUE、1e307、9e306〕與預設一致、最大合格倍率、`fontSizeScale:1e308` 配 `fontSizeH1:5`、debug 訊息與 info、`WMd2html` 路徑).指令:`npx mocha --no-parallel "test/unit-styleOptNum.test.mjs" --timeout 180000`.
