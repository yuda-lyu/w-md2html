# w-md2html
A tool for Markdown to Html.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-md2html.svg?style=flat)](https://npmjs.org/package/w-md2html) 
[![license](https://img.shields.io/npm/l/w-md2html.svg?style=flat)](https://npmjs.org/package/w-md2html) 
[![npm download](https://img.shields.io/npm/dt/w-md2html.svg)](https://npmjs.org/package/w-md2html) 
[![npm download](https://img.shields.io/npm/dm/w-md2html.svg)](https://npmjs.org/package/w-md2html) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-md2html.svg)](https://www.jsdelivr.com/package/npm/w-md2html)

## 定位
把Markdown轉為html之工具,含公式、圖表編號與表格合併

## 何時用 / 不適用
- 適用:把 Markdown 檔轉成帶樣式之 html 檔(`WMd2html`,Node),含數學式(KaTeX)、程式碼上色與註腳(公式與上色之樣式表由 CDN 載入,開啟 html 時需連網)
- 適用:轉檔前列出 md 實際引用之圖片(`WMd2html.getImgRefs`,Node)
- 適用:報告類文件之圖表自動編號與交叉引用、表格樣式與合併儲存格(見〈Figure and Table Numbering〉〈Table Markup〉)
- 適用:瀏覽器或 Node 端把 Markdown 字串轉為經清洗之 html 字串(`md2html`)
- 不適用:產出 docx 請用 w-md2docx;已有 html 要轉 docx 請用 w-html2docx
- 不適用:html 轉圖片請用 w-html2png

## API 一覽
<!-- wpt:api:start -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| WMd2html | fpIn, fpOut, [opt], [opt.linkBlank], [opt.tableHorizontalAlignmentCenter], [opt.tableBorderColor], [opt.fontFamilies], [opt.fontSizeUnit], [opt.fontSizeScale], [opt.fontSizeDef], [opt.fontSizeH1], [opt.fontSizeH2], [opt.fontSizeH3], [opt.fontSizeH4], [opt.fontSizeH5], [opt.fontSizeH6], [opt.fontSizeP], [opt.fontSizeTab], [opt.fontSizeCode], [opt.textAlignH1], [opt.textAlignH2], [opt.textAlignH3], [opt.textAlignH4], [opt.textAlignH5], [opt.textAlignH6], [opt.imgWidthMax], [opt.debug], [opt.funLog], [opt.htmlTemp], [opt.imgConvertToBase64], [opt.imgFdLimit], [opt.funProcFpOut] | Markdown檔轉Html檔 |
| getImgRefs | md, [opt], [opt.fdIn], [opt.title], [opt.debug], [opt.funLog] | 列出Markdown內容實際引用之圖片 |
| md2html | md, [opt], [opt.linkBlank], [opt.tableHorizontalAlignmentCenter], [opt.tableBorderColor], [opt.fontFamilies], [opt.fontSizeUnit], [opt.fontSizeScale], [opt.fontSizeDef], [opt.fontSizeH1], [opt.fontSizeH2], [opt.fontSizeH3], [opt.fontSizeH4], [opt.fontSizeH5], [opt.fontSizeH6], [opt.fontSizeP], [opt.fontSizeTab], [opt.fontSizeCode], [opt.textAlignH1], [opt.textAlignH2], [opt.textAlignH3], [opt.textAlignH4], [opt.textAlignH5], [opt.textAlignH6], [opt.imgWidthMax], [opt.debug], [opt.funLog], [opt.funWalkTokens], [opt.mergeStyle] | Markdown轉Html |

<!-- wpt:api:end -->

## Example
To view some examples for more understanding, visit examples:
> **convertCoordinate:** [ex-md2html.html](https://yuda-lyu.github.io/w-md2html/examples/ex-md2html.html) [[source code](https://github.com/yuda-lyu/w-md2html/blob/master/docs/examples/ex-md2html.html)]

## Upgrade Notes

### Breaking changes after 1.1.97: relative paths of `WMd2html`, return value of `opt.funLog`, escaped image paths

Programs without the cases below give the same output, byte for byte.

1. **A relative `fpOut` belongs to the working directory at the time of the call** (`WMd2html`).
   - Before: the output was written to the working directory at the end of the conversion. When the program called `process.chdir` after the call, the file went to the new directory and replaced a file of the same name there.
   - Now: the file goes to the directory of the call. The same is true for a relative path that `opt.funProcFpOut` returns. `opt.funProcFpOut` still receives `fpOut` as you wrote it.
   - What to do: nothing, if the working directory does not change. If you change it on purpose to choose the output folder, give an absolute path.
2. **An object with only a `then` method, returned by `opt.funLog`, is not started** (`WMd2html`). `opt.funLog` is called without waiting, and an error or a rejected Promise from it is ignored, as before.
   - Before: `then` of any returned object was called once.
   - Now: only a real Promise is handled. Other objects are ignored.
   - What to do: nothing for a function or an `async` function. If you return a lazy query object, start it yourself. Do not return a Promise that sets its own `Symbol.toStringTag`: when it is rejected, Node.js reports an unhandled rejection.
3. **Special characters in image paths are written as numeric references** (`WMd2html` with `imgConvertToBase64: false`). `&` is written as `&#x26;` (before: `&amp;`), and `'` and the backtick are now written as references too. The path that a browser or Word reads from `src` is the same.
   - What to do: nothing. If you search the output for a path as text, decode the references first.

### Breaking changes after 1.1.96: raw HTML tags with a quote in an unquoted value, `data:` SVG images, marked 18.4.4, new function `getImgRefs`

Documents without the cases below give the same output, byte for byte.

1. **New function `WMd2html.getImgRefs(md, opt)`**: lists the images that a Markdown text uses, without reading any file. It finds the same images as the conversion does. See 用法. What to do: nothing.
2. **In a raw HTML tag, a quote starts a value only directly after `=`** (`WMd2html`), as in an HTML parser. Inside an unquoted value or a name, a quote or an apostrophe is an ordinary character.
   - Before: in `<div><img alt=it's src=a.png></div>`, the apostrophe was read as the start of a quoted value. The image kept its path as written and was not embedded, and a figure name on the same line did not match its `{name}`.
   - Now: the image is resolved and embedded like any other image. If its file does not exist, the conversion is rejected with the list of missing files. The same is true for a tag with a missing quote: `<img src="a.png <img src="b.png">` asks for the file `a.png <img src=`, which is what a browser does. Before, the output had a broken image.
   - What to do: nothing. If a missing file has a name like the one above, add the missing quote in the Markdown.
3. **An SVG image written as text in a `data:` URL is kept** (`WMd2html`, `md2html`).
   - Before: when the SVG had `</title`, `</style`, `</script` or a comment, the sanitizer removed the `src`. The output had an empty `<img>` and no message.
   - Now: the SVG is written in base64 with the same bytes, and the image is shown. A `{title}` inside such an SVG stays as written. In any other URL that lost its `src` for the same reason, `<` and `>` are written as `%3C` and `%3E`. An image that was already kept does not change, and a URL that is not allowed, such as `javascript:`, is still removed. A browser does not run scripts of an SVG in `<img>`.
   - What to do: nothing.
4. **marked 18.4.2 → 18.4.4** (`WMd2html`, `md2html`). These forms are now read as in CommonMark and GFM:
   - Table right under a line of a list item or a quote, not indented and without a blank line: `- item`, `| a | b |`, `|---|---|`. Before: a table inside the item. Now: plain text of the item. What to do: add a blank line before the table, or indent the table to the text of the item.
   - Tab in the delimiter row of a table: `|` tab `---` tab `|`. Before: a paragraph. Now: a table.
   - Parentheses in a bare URL. Before: `https://example.com/a(b` was linked up to `/a`, and `https://example.com/?q=(a:(b))` lost its last `)`. Now: both are linked in full. A last `)` without a partner stays outside: `https://example.com/a)b(c)` is linked up to `(c`.
   - Emphasis. Before: `*a**b** c*` showed its outer asterisks. Now: it is emphasis with strong text inside. Before: `_` right after a combining accent or a zero-width character opened emphasis. Now: it is plain text.
   - `_` right before `*` or `**`, with punctuation right after: `x_*(a)*`. Before: `(a)` was emphasis. Now: the asterisks are plain text. This is not CommonMark. It is a defect of marked 18.4.4 that shows when marked has inline extensions, as it has here for formulas and footnotes. What to do: escape the underscore, `x\_*(a)*`.
   - Strikethrough right after `*` or `_`, with punctuation inside: `*~~"a"~~`. Before: plain text. Now: `"a"` is struck through.
   - List item in a quote that ends with a space, then a line without `>`: `> - a `, `b`. Before: `b` was a separate paragraph. Now: `b` belongs to the item.
   - Checkbox with a tab, a no-break space or a full-width space: `- [　] a`. Before: the brackets were shown. Now: an unchecked box.
   - Reference label with a dotless `ı`: `[kır]` no longer matches `[kir]`.
   - A line of only `|---|` followed by `---` or `===`. Before: text. Now: a heading.
   - Tabs in fenced code inside a list item: no change. marked 18.4.4 keeps such tabs only when it has no block extensions. Here a tab at the start of a line is still turned into spaces, before and now. What to do: indent such code with spaces.

### Behavior change after 1.1.95：公式含中文時不再輸出警告

公式內含中文、全形標點等字元時，過去 KaTeX 於 Node 端逐字以 `console.warn` 輸出 `LaTeX-incompatible input and strict mode is set to 'warn' …`；現不再輸出，產出之 HTML 逐字相同。不在 KaTeX 字型內之符號（emoji、☃ 等）仍由 KaTeX 各輸出一則 `No character metrics …`。無須調整。

### Breaking changes after 1.1.94：圖片引用內之 `{title}`、儲存格 `style` 之解析、尺寸選項之數值須有限、內部佔位符、大量資料之耗時

未碰到下列情形者，輸出逐字不變。

1. **圖片引用內之 `{title}` 先取代才解析路徑**（`WMd2html`；md 語法圖與原始 `<img>` 之 `src`）：改前 `report.md` 內之 `![圖]({title}.png)` 去找檔名為 `{title}.png` 之檔，找不到即以缺圖 reject；改後取用 `report.png`，缺圖之訊息與 `opt.imgFdLimit` 之檢查皆以取代後之路徑為準。填入路徑者為來源檔名（不含副檔名）之原文，不逸出。**使用端須改**：檔名或資料夾名本身含 `{title}` 字面之圖檔無法再引用，須改名。
2. **儲存格 `style` 依 CSS 語法拆為各宣告**（儲存格內 `<code>` 繼承之字級與行高）：改前逐一以分號切開，註解、字串與括號內之分號會被當成宣告之結尾，`!important` 之後接註解者不被認出；改後註解略過，字串、括號與 `url()` 內之分號不分段，寫入 `<code>` 之值不含註解與 `!important`。例：`style="font-size:9pt !important /*x*/; font-size:14pt"` 之儲存格，其內 `<code>` 由 `font-size:14pt` 改為 `font-size:9pt`，與儲存格文字相同。**使用端須改**：無。
3. **尺寸選項之字串，數值部分須為有限數**（`imgWidthMax`、`fontSizeDef`、`fontSizeH1`～`fontSizeH6`、`fontSizeP`、`fontSizeTab`、`fontSizeCode`）：改前 `'1e400px'`、`'1e400 !important'` 等照原樣寫出；改後視為不合格式，`imgWidthMax` 不設寬度，字型大小取預設（`opt.debug: true` 時提示）。**使用端須改**：無。
4. **內部之圖片佔位符不與輸出之文字相混**（`WMd2html`）：改前 md 或模板內之文字恰與內部佔位符同形者，會被換成圖檔路徑或 `undefined`；引號不成對而使 `<img …>` 字樣落在他標籤屬性值內者，其引用於輸出成為佔位符之文字。改後前者原樣輸出，後者輸出原引用。**使用端須改**：無。
5. **耗時不再隨輸入長度之平方成長**：大量未閉合之標籤、連續之空白或逗號、長串之註解，以及欄數多之表格（逐欄樣式、`data-merge-v`、大量 `rowspan`／`colspan`），結果不變而耗時縮短。例：200 欄 × 200 列且各欄皆列入 `data-merge-v` 之表，由約 7.3 秒降為約 1.2 秒。**使用端須改**：無。

### Breaking changes after 1.1.93：`WMd2html` 之 reject 一律為 `Error`、`imgFdLimit` 依最終內容檢查、`opt` 於呼叫當下讀畢、符號連結、`funProcFpOut` 之回傳值、`imgWidthMax` 之溢位、表格標記與儲存格字級

未碰到下列情形者，輸出逐字不變。

1. **`WMd2html` 之 reject 一律為 `Error` 物件**：改前 `fpIn` 不存在與 `fpOut` 無效時 reject 字串，其餘（`opt`、`imgFdLimit`、缺圖等）為 `Error`；改後皆為 `Error`，訊息文字不變（`fpIn does not exist`、`invalid fpOut: must be …`）。`opt.funProcFpOut` 所拋或 reject 之值則原樣傳出。**使用端須改**：以 `err === 'fpIn does not exist'` 或 `typeof err === 'string'` 判斷者，改讀 `err.message`；以 `${err}` 組字串者，前面會多 `Error: `，亦改用 `err.message`。
2. **`opt.imgFdLimit` 之檢查以全部字串取代後之最終內容為準**：md 轉出內容做完 `{title}`、註腳標題、清單項之取代後才檢查；改前不通過時可能先發出未解析引用之警告，改後只 reject。**使用端須改**：無；md 內引用之資源皆在允許範圍者，結果不變。
3. **`WMd2html` 之 `opt` 各鍵於呼叫當下讀取一次**：改前樣式類選項與 `funLog` 於讀檔與編號之後才讀，呼叫後未等完成即改寫同一個 `opt`（含 `fontFamilies` 陣列之內容）會影響進行中之轉換；改後不影響。**使用端須改**：依賴呼叫後再改寫 `opt` 者，須於呼叫前給定。
4. **輸入檔與圖片檔為符號連結者照常轉換**：改前指向檔案之符號連結被視為檔案不存在；改後跟進連結，標題與圖片相對路徑以傳入之路徑（連結本身）為準，`imgConvertToBase64: false` 寫入連結本身之絕對路徑。指向不存在處或資料夾者仍視為不存在；給了 `imgFdLimit` 者依實體位置判定，不變。**使用端須改**：以「符號連結即 reject」作為篩選者，須自行檢查。
5. **`opt.funProcFpOut` 之回傳值一律 await**：改前只等待可由標籤辨識之 Promise，回傳 thenable 等物件時寫檔失敗；改後取其結果。**使用端須改**：無。
6. **`imgWidthMax` 之數字字串須為有限數**：改前 `'1e400'` 寫出無效之 `max-width:1e400px`；改後視為不合格式而不設寬度（`opt.debug: true` 時提示）。**使用端須改**：無。
7. **儲存格內 `<code>` 繼承之字級與行高，取儲存格上實際生效之宣告**：同名宣告有多個時，改前一律取最後一個；改後帶 `!important` 者不被其後未帶者取代，值為空之宣告略過；寫入 `<code>` 之值不帶 `!important`，`<code>` 自帶之 `style` 與 `data-style-code` 才能優先（改前連同 `!important` 寫入而蓋過兩者）。例：`style="font-size:9pt !important; font-size:14pt;"` 之儲存格，其內 `<code>` 由 `font-size:14pt` 改為 `font-size:9pt`；`style="font-size:9pt !important;"` 者由 `font-size:9pt !important` 改為 `font-size:9pt`。**使用端須改**：無；須以 `!important` 強制 `<code>` 之樣式者，改寫於 `data-style-code` 或 `<code>` 自帶之 `style`。
8. **`data-merge-v` 超出欄數之索引略過**：改前超出者仍佔合併之一層，使其後各欄不合併，且配 `data-merge-keep="true"` 時每一列都加上 `page-break-inside:avoid`；改後同未列出（如兩欄之表 `data-merge-v="9,0"` 等同 `"0"`，`"9"` 等同未給）。**使用端須改**：無。
9. **於 Node 連續轉換大量檔案時，記憶體可回收**：改前以迴圈連續 `await` 而各份之間沒有其他非同步工作時，先前各份占用之記憶體不會回收，數百份以上可能因記憶體不足而使行程中止；改後 `md2html` 每次轉換先讓出一次事件迴圈。**使用端須改**：無；測試以假計時器取代 `setTimeout` 者，須讓該計時器前進，否則轉換不會完成。

### Behavior changes after 1.1.82：開頭 BOM、`fpOut` 入口檢查、`fontSizeScale` 上限、`imgFdLimit` 拒收 NUL、表格內 `code` 字級、`fpIn` 訊息不帶路徑

**行為變更**（使用端回報之缺陷修正；不保留舊行為）。未碰到下列情形者，輸出逐字不變。

1. **開頭之 U+FEFF（BOM）去除一個再轉換**（`md2html`；`WMd2html` 以 UTF-8 讀檔後交 `md2html` 處理，兩入口行為相同）：過去 BOM 使首行之標題標記不在行首，`# 第一章` 成為 `<p> # 第一章</p>`。現只去除字串開頭之一個 U+FEFF；其後之 U+FEFF（含第二個）與內文中者不動，非字串之輸入不處理。**影響**：以 BOM 開頭之 md，首行之標題現成為標題。
2. **`WMd2html` 之 `fpOut` 於轉換前檢查**：須為可寫入之檔案路徑字串（非空、不含 NUL 字元、不以 `/` 或 `\` 結尾、最末段不為 `.`／`..`、不為磁碟根或網路分享根），否則於任何轉換之前 reject 說明字串 `invalid fpOut: must be a non-empty string`、`invalid fpOut: must not contain a NUL character` 或 `invalid fpOut: must be a file path`（不含傳入之值；1.1.93 之後改為 `Error` 物件，訊息不變，見前節）。過去不檢查，無效值（`undefined`、`null`、非字串、空字串）要等轉換完才於寫檔時拋出與 `fpOut` 無關之 `TypeError`／`ENOENT`，缺圖等其他錯誤且先於此出現。**影響**：①`fpOut` 傳 `undefined`、`null` 或空字串而由 `funProcFpOut` 回傳實際路徑者，現直接 reject，須傳有效之 `fpOut`（`funProcFpOut` 仍可改寫之，其回傳之路徑不另檢查）；②傳入以分隔字元結尾之路徑（如 `./out/x.html/`）者，現 reject（Windows 下過去寫出一個無結尾分隔字元之檔案）。下游 `w-md2docx` 恆傳非空之絕對路徑，不受影響。
3. **`fontSizeScale` 須使各預設字級為有限數**：現須為大於等於 0 之有限數，且與最大基數 20 之積為有限數（約 `Number.MAX_VALUE / 20`，即 `8.98e306` 以下）；過去 `1e308`、`Number.MAX_VALUE` 等值被收，預設字級輸出無效之 `font-size: Infinitypt`。超過者視為不合格式，改用預設 `1`（`opt.debug:true` 時提示）。**影響**：`fontSizeScale` 大於約 `8.98e306` 者，字級由 `Infinitypt` 改為預設；其餘值逐字不變（字串 `'0x10'`、`'0b11'` 等數字字串寫法仍照過去收）。
4. **`opt.imgFdLimit` 改以 wsemi `rd.strictPath` 判定**：除原有之非字串、空字串（`must be a non-empty string`）與純空白（trim 後為空，含全形空白與不換行空白）仍 reject 外，含 NUL 字元者亦 reject `invalid opt.imgFdLimit: must not contain a NUL character`（過去通過檢查）；純空白之訊息由 `must be a non-empty string` 改為 `must be a non-blank string`。
5. **未標記之表格內，`<code>` 繼承所在 th／td 之 inline `font-size`**：`data-for="tab"` 標記之表格自 1.1.21 起即如此（見 Behavior change after 1.1.21），原因同為 Word 匯入 html 時行內 `<code>` 不繼承儲存格字級；現 md 表格與手寫 html 表格（含其內之 `<pre><code>`）之 th／td 帶 inline `font-size` 者亦同，寫入其內 `<code>` 之 `style`（置於 `<code>` 自帶 style 之前，自帶者優先；只繼承 `font-size`，不含行高）。**影響**：手寫 `style="font-size:…"` 之儲存格內含 `<code>` 者，該 `<code>` 多一個 `font-size`（經 `w-html2docx` 轉 docx 後，程式碼之字級由表格預設字級改為儲存格字級）；儲存格無 inline `font-size` 者逐字不變。
6. **`WMd2html` 之 `fpIn` 不存在時之訊息不帶路徑**：由 `fpIn[<路徑>] does not exist` 改為固定之 `fpIn does not exist`（`fpIn` 非字串者亦同），不回顯本機路徑。**影響**：以訊息比對或擷取其中路徑之使用端須改比對固定字串；下游 `w-md2docx` 於呼叫前自行檢查輸入檔，不受影響。

### Breaking changes after 1.1.80：字型大小數字、`<title>` 逸出、字型族引號、`opt` 之讀取與警告輸出

**行為變更**（`md2html`／`WMd2html`）。未給下列相關選項者，產出之 HTML（含 `styleDef`）除第 2 項（檔名含特殊字元者）外逐字不變；第 5 項為診斷訊息（console 或 `funLog`），不屬輸出。

1. **字型大小選項收數字**：`fontSizeDef`、`fontSizeH1`～`fontSizeH6`、`fontSizeP`、`fontSizeTab`、`fontSizeCode` 之 JSDoc 一向載明 `Number|String`，實際上 Number 型別被忽略（`fontSizeH1: 30` 得 `20pt`）。現收有效有限正數 `n`，寫入 `n × fontSizeScale` 接 `fontSizeUnit`（同預設之算式，基數換成所給數字）：`fontSizeH1: 30` 得 `30pt`；配 `fontSizeScale: 2`、`fontSizeUnit: 'px'` 得 `60px`。`0`、負數、`NaN`、`Infinity`、與 `fontSizeScale` 之積非有限、包裝物件與 `bigint` 仍改用預設（`opt.debug:true` 時提示）。字串寫法不變（照用，不乘倍率）。**影響**：過去給了數字而被忽略（輸出為預設字級）者，輸出之字級改變。
2. **`WMd2html` 之 `<title>` 依 HTML 逸出**：`{title}` 取自來源檔名（不含副檔名），過去未逸出即寫入模板，檔名含 `&`、`<`、`>`、`"`、`'` 時標題字面被解碼或改變（如檔名 `Q&lt;A` 顯示為 `Q<A`），自訂模板把 `{title}` 放入屬性值時檔名可跳出屬性。現將 `&`、`<`、`>`、`"`、`'` 與 `` ` `` 轉為數字字元參照（如 `&` 為 `&#x26;`），其餘字元（含中文、空白）原樣。**影響**：檔名含上列字元者，`<title>` 之原始字串改變（瀏覽器顯示之標題為檔名字面）；不含者逐字不變。
3. **`fontFamilies` 已帶引號之項目不再重複包引號**：過去每項一律外包單引號，`'Times New Roman'` 成 `''Times New Roman''`（無效之 CSS 宣告，瀏覽器丟棄整條 `font-family`）。現只有「整項是一個完整之引號字串，或以逗號分隔之多個完整引號字串與不含引號之名稱」者（如 `'Times New Roman'`、`"Microsoft JhengHei"`、`'a', 'b'`、`Arial, 'Times New Roman'`）照原樣輸出；不含引號之項目外包單引號（同過去）；引號只包住項內一部分者（如 `Arial "Foo"`、`"A" B`、`'a' b`）亦照過去外包單引號，輸出同過去。引號須成對之格式限制不變。
4. **`opt` 只讀自有屬性**：`md2html` 過去以 lodash `get` 讀 `opt`（含原型鏈上之鍵；存取器拋錯與已撤銷之 Proxy 使轉換拋錯）。現與 `WMd2html` 同以 wsemi `getOptReader` 讀取：`opt` 須為一般物件（原型為 `Object.prototype` 或 `null`），只讀自有屬性、每鍵只取一次，原型鏈上之鍵不讀；存取器拋錯之鍵視為未給；`md2html` 之 `opt` 給了而非一般物件（陣列、函數、類別實例、原始值、已撤銷之 Proxy）時各鍵視為未給（不 reject；`WMd2html` 仍依 `imgFdLimit` 之規定 reject）。`opt.debug:true` 時，`linkBlank`、`tableHorizontalAlignmentCenter`、`mergeStyle`、`funWalkTokens`（`WMd2html` 為 `htmlTemp`、`imgConvertToBase64`、`funProcFpOut`）給了而非預期型別、或讀取拋錯時亦提示（不含值）。`WMd2html` 轉給 `md2html` 之樣式鍵改為逐鍵轉給（不再展開整份 `opt`；不可列舉之自有屬性亦轉給，讀取拋錯之鍵以拋錯之存取器轉給，使 `md2html` 之 `opt.debug` 提示可見）。**影響**：以類別實例、帶原型之物件或原型鏈上之鍵給 `opt` 呼叫 `md2html` 者，原被讀到之鍵現視為未給。
5. **對不上圖表名之 `{…}` 警告不再印出 md 原文，改經 `opt.funLog`**：過去 `WMd2html` 以 `console.log` 輸出 `warning: N reference(s) match no figure/table name: {a}, {b}`（含 md 原文，不受 `funLog` 控制）。現預設只輸出 `warning: N reference(s) match no figure/table name`（不含原文，仍為 `console.log` 一行）；`opt.funLog` 為函數時改交 `funLog(msg, { fn: 'w-md2html WMd2html', reason: 'unresolved', names })`（`names` 為所列之 `{…}` 陣列，依輸出內首次出現順序；`msg` 同預設之筆數訊息；不須 `opt.debug`），此時不再輸出至 console；`funLog` 之拋錯與回傳之 rejection 皆忽略，非函數視為未給。檢查本身失敗時（過去為 `console.log(err)`）改為 `warning: failed to check unresolved references`（`funLog` 之第二參數為 `{ fn, reason: 'failed', err }`）。**影響**：依賴 console 輸出之原文者，改由 `funLog` 之 `names` 取得。

### Behavior change after 1.1.79：樣式類選項值須合於格式，否則改用預設

`md2html` 與 `WMd2html` 之樣式類選項值會寫入 `<style>`（`mergeStyle:false` 時為 `styleDef`）或圖片之 `style` 屬性。過去原樣寫入，不合 CSS 之值可使輸出之結構改變（`opt.imgFdLimit` 之限定亦因此可被繞過）；現各鍵須合於下表格式。

- 給了而不合格式者改用該鍵之預設值，不 reject；`undefined`、`null` 視為未給。
- `opt.debug:true` 時另輸出提示，如 `[w-md2html md2html] invalid opt.textAlignH1: must be a CSS text-align keyword, using default 'left'`（不含傳入之值；出口為 `opt.funLog`，未給為 `console.warn`；同一行程相同之提示只輸出一次）。
- 合於格式之值，輸出與過去相同。

| 鍵 | 格式 | 不合格式時 |
| --- | --- | --- |
| `tableBorderColor` | `#` 加 3、4、6 或 8 位十六進位；`rgb()`、`rgba()`、`hsl()`、`hsla()`（括號內僅數字、逗號、小數點、`%`、空白）；僅英文字母之色名 | `#666` |
| `fontFamilies` | 非空陣列，各項僅含 Unicode 字母與數字、空白（含 tab 與全形空白，不含換行）、`-`、`_`、`,` 與成對之單或雙引號；不含引號之項目寫入時外包單引號，整項即完整引號字串（或以逗號分隔之多個）之項目（如 `'Times New Roman'`）照原樣，引號只包住一部分者仍外包單引號（after 1.1.80） | 內建字型清單（任一項不合則整個列表） |
| `fontSizeUnit` | CSS 長度單位或 `%` | `pt` |
| `fontSizeScale` | 大於等於 0 之有限數字（含數字字串），且與最大基數 20 之積須為有限數（約 `Number.MAX_VALUE / 20` 以下；after 1.1.82，過去 `1e308` 等值被收而輸出 `font-size: Infinitypt`） | `1` |
| `fontSizeDef`、`fontSizeH1`～`fontSizeH6`、`fontSizeP`、`fontSizeTab`、`fontSizeCode` | 數字：有效有限正數 `n`，寫入 `n × fontSizeScale` 接 `fontSizeUnit`（與 `fontSizeScale` 之積須為有限數；after 1.1.80，過去 Number 型別被忽略）；字串：數字（可帶 CSS 長度單位或 `%`；數值須為有限數，after 1.1.94）或字型大小關鍵字（如 `small`、`x-large`、`inherit`），照用、不乘倍率 | 各鍵基數 × `fontSizeScale`，接 `fontSizeUnit` |
| `textAlignH1`～`textAlignH6` | `left`、`right`、`center`、`justify`、`justify-all`、`start`、`end`、`match-parent`、`inherit`、`initial`、`unset`、`revert`、`revert-layer` | `left` |
| `imgWidthMax` | 大於等於 0 之有限數字（含數字字串，單位 px；數值 `-0` 同 `0`，帶負號之字串不收）；數字加 CSS 長度單位或 `%` 之字串（數值須為有限數；after 1.1.94）；`none`、`max-content`、`min-content`、`fit-content`、`stretch`、`inherit`、`initial`、`unset`、`revert`、`revert-layer` | 不設 `max-width` |

顏色、字型大小、對齊與 `imgWidthMax` 之字串可加 `!important`。

- **原為合法之 CSS 而現改用預設者**：`calc()`、`var()`、`clamp()` 等函數；CSS Color 4 之寫法（如 `rgb(0 0 0 / 50%)`、`hsl(120deg 50% 50%)`、`oklch()`）；含 `.`、括號等字元之字型名。
- `imgWidthMax` 之數字字串，前後空白現會去除（`' 500 '` 得 `500px`，過去得無效之寬度）；負數、`Infinity` 與十六進位字串改為不設寬度。

### New option after 1.1.79：`opt.imgFdLimit` 限定輸出中可載入資源之來源

**新增選項**（`WMd2html`；使用端需求）。用於處理不受信任之 md（例如服務端代使用者轉檔）：md 之圖片引用可寫絕對路徑、網路分享（`\\server\share\x.png`）、`..` 跳出或網址，也可用原始 html 寫其他會載入資源之元素；不限定時本機之任意圖檔會被內嵌進輸出，網址與協定相對（`//host/…`）寫法會原樣留在輸出，之後開啟 html（如交給 Word）時可能對外載入。

- **未給（`undefined`、`null`）**：不限，輸出同過去（雙引號之逸出與樣式類選項之格式限制除外，見前後各節）。
- **給了而非字串、為空字串、純空白（trim 後為空，含全形空白與不換行空白）或含 NUL 字元**：reject（不改用預設），訊息依序為 `invalid opt.imgFdLimit: must be a non-empty string`（非字串與空字串）、`invalid opt.imgFdLimit: must be a non-blank string`（純空白）、`invalid opt.imgFdLimit: must not contain a NUL character`（含 NUL；after 1.1.82 改以 wsemi `rd.strictPath` 判定，過去含 NUL 者通過檢查，純空白之訊息為 `must be a non-empty string`）。
- **給了有效字串**（經 `path.resolve` 後為限定資料夾），輸出中之參照須合於下列規則，否則 reject：
  - `<img>` 之 `src`（md 語法圖與原始 `<img>`）：限定資料夾內之本機檔（依實體位置判定，跟進 junction 與符號連結；限定資料夾本身不算）或 `data:` URL；空值與只有錨點（`#…`）者原樣保留。跳出限定資料夾（絕對路徑或 `..`）、其他磁碟、`\\` 起首之路徑（以字串判定，不存取該路徑）、`http:`／`https:`／`file:` 等協定、`//host/…` 一律不允許。
  - 其他會載入資源之參照：只收 `data:`、`#…` 與空值，任何路徑或網址皆不允許。包括 `srcset`、`poster`、`<video>`／`<audio>`／`<source>`／`<track>`／`<input>` 之 `src`、`background`、svg 之 `href`／`xlink:href`，以及 `style` 屬性、`<style>` 內容與 svg 呈現屬性內之 `url()`；CSS 之 `image-set()`、`@import` 等一律不允許。
  - 不在內：超連結（`<a>`、`<area>`）與 `form action`（須使用者動作）、`cite` 與 `usemap`（不載入）。
  - 以 `{title}` 等字串取代後之最終內容為準；reject 發生在未解析引用之警告、缺圖檢查與讀取任何圖檔之前，訊息只含處數（如 `2 resource reference(s) are not allowed by opt.imgFdLimit`），`imgConvertToBase64` 兩種值皆適用。
  - **例外**：本套件自身之兩個 CDN 樣式表 `<link>`（highlight.js、KaTeX）不受限，開啟 html 時可能連網取得。其網址固定、不含使用者資料，md 無法改動；要求主機完全不對外者，由開啟 html 之一端擋網路。呼叫端自備之 `htmlTemp` 亦不檢查。
- **行為變更**：`WMd2html` 之 `opt` 若非一般物件（陣列、類別實例、原始值、函數），不論是否帶 `imgFdLimit` 一律 reject `invalid opt: must be a readable object`；未給（`undefined`、`null`）與一般物件照常。

### Behavior change after 1.1.79：md 圖之 alt、title、網址內之雙引號改為逸出

`md2html` 與 `WMd2html` 輸出之 `<img>`，其 `alt`、`title`、`src`、`style` 內之雙引號改寫為 `&quot;`。過去引號會提前結束屬性值，其後之文字成為其他屬性或元素（清洗仍作用，但可插入指向外部之元素），含引號之合法寫法亦被截斷（如 `![a](x.png 'say "hi"')` 之 `title` 只剩 `say`）。不含雙引號者輸出不變。

### Behavior change with the jsdom 31 upgrade：`tableHorizontalAlignmentCenter` 不再改寫 table 既有之 `style` 宣告

**行為變更**（`md2html`／`WMd2html`；僅影響 md 內手寫帶 `style` 之 `<table>` 且啟用 `tableHorizontalAlignmentCenter`〔`WMd2html` 預設為 `true`〕者）。
- **依賴**：`jsdom` 由 30.1.3 升為 31.0.0（只在 Node 端轉換時載入，瀏覽器端不載入）。Node 下限與 30.x 相同：`^22.22.2 || ^24.15.0 || >=26.0.0`；jsdom 31 之 canvas 後端改為 `@napi-rs/canvas`、CSS 引擎重寫、HTML 解析改非同步，本套件皆未用到（不使用 canvas、`getComputedStyle`、`runScripts`、`resources`、`readyState`／`load`，`new JSDOM(html)` 於預設選項下回傳即為完整解析）。
- **table 之 `style` 屬性原樣保留**：過去置中時以 DOM 之 CSS 引擎設 `display` 並整串重新序列化 `<table>` 之 `style`，結果隨 jsdom 版本而異（jsdom 31 起 `page-break-*` 會被改寫為 `break-*`、`-webkit-` 前綴被移除，而 Word 匯入只認 `page-break-*`；30.x 則會丟棄大寫之屬性名與 `mso-*`、`filter`、不合法之宣告）。現改為只在 `style` 末尾附加 `display: inline-table;`（前值未以 `;` 結尾則先補 `;`），使用者之其他宣告（含 `page-break-*`、`mso-*`、大小寫、引號、`#666` 等色彩寫法、`!important`）一律原樣輸出，與 DOM 實作無關，瀏覽器端與 Node 端輸出相同。
- 使用者於 `<table>` 已設其他 `display` 者，附加之 `display: inline-table;` 後宣告覆寫之（該 `display` 帶 `!important` 時，附加之宣告亦帶 `!important`）；已為 `inline-table` 者不重複附加；`display:none`（無空白）之 table 仍先被移除。外包之 `<div>` 仍為 `style="text-align: center;"`。
- **不變**：未帶 `style` 之 `<table>`（含 md 語法表格）輸出逐字不變（`style="display: inline-table;"`）；`tableHorizontalAlignmentCenter:false` 時 table 不動。
- **影響**：帶 `style` 之 table 其屬性文字改為使用者所寫之原樣（過去為引擎序列化形態，如 `width: 100%;`、`border: 1px solid rgb(102, 102, 102);`），宣告之語意不變；過去被丟棄之宣告（大寫屬性名、`mso-*` 等）現會保留。

### Behavior change after 1.1.21：表格標記擴充（行內程式碼字級、逐欄樣式依邏輯欄、合併儲存格）

**行為變更**（`md2html`／`WMd2html`；使用端需求見 Gitea #112、#113；新增標記屬性，未使用者不受影響）。
- **styleDef 增列行內程式碼依所在元素明訂字級**：`.md li code`（`fontSizeDef`）、`.md table code`（`fontSizeTab`）、`.md p code`（`fontSizeP`）、`.md h1 code`～`.md h6 code`（`fontSizeH1`～`fontSizeH6`）；清單與表格內之區塊程式碼（`pre code`）維持 `fontSizeCode`。原因：Word 匯入 html 時 `<code>` 不繼承父層字級（`font-size:inherit` 亦無效），其 run 沿用文件預設字級，使同一表格、標題內程式碼與周圍文字字級不一，固定行高之表格並裁掉底線。`mergeStyle:true` 之輸出其 `<style>` 多出此 36 行（含註解，`mergeStyle:false` 則在 `styleDef`）；含程式碼之文件於瀏覽器之外觀不變（程式碼原即繼承所在元素字級）。**例外**：元素之字級若是以手寫 `style` 設定（而非 `fontSize*` 選項或 `data-style-th`／`data-style-td` 標記），其內行內程式碼於瀏覽器改採該元素種類之 `fontSize*` 選項值（如手寫 `style="font-size:9pt"` 之儲存格，其內程式碼為 `fontSizeTab`），請改用標記。**after 1.1.82**：th／td 之 inline `font-size` 現亦於未標記之表格內由其中之 `<code>` 繼承（見 Behavior changes after 1.1.82），此例外不再適用於字級（行高等其他手寫宣告仍不繼承）。
- **`data-for="tab"` 之標記表內，行內程式碼繼承所在 th／td 最終 style 之 `font-size`、`mso-line-height-rule`、`line-height`**（同名宣告取實際生效者，寫入之值不帶 `!important`），寫入其內 `<code>` 之 `style`（置於 `<code>` 自帶 style 之前，自帶者優先）。過去無此處理，儲存格設 9pt 時程式碼於 Word 仍為 12pt。
- **逐欄樣式（`data-style-th-{n}`／`data-style-td-{n}`）於含 `rowspan`／`colspan` 之表改依邏輯欄定位**（計入上方 rowspan 與左方 colspan 所佔之格；跨欄之格只在起始欄套用）：過去以「該列第 n 個 th／td」定位，rowspan 下方各列少了左側之格，樣式會錯欄或漏套。**無 `rowspan`／`colspan` 之表定位不變**（含混用 th／td 之列：`data-style-td-0` 仍為該列第 0 個 td）。
- **新增標記**：`data-style-code`、`data-merge-h`、`data-merge-v`、`data-merge-keep`，見下方 Table Markup。
- **影響**：未使用新屬性且無 `rowspan`／`colspan` 之表，輸出逐位元組不變（含 `data-style-*` 之標記表，僅其內行內程式碼於儲存格設字級時多一個 `style`）；`test/reportTrue.html` 因 styleDef 增列與範例新增而重產。

### Breaking changes after 1.1.12：原始 `<img>` 之 `src` 解析（引號形態、同行多個、處理範圍）

**行為變更**（`WMd2html`；不保留舊行為，下游須連帶評估）。以下取代 after 1.1.11 與 Behavior change after 1.1.9 兩節末尾所列「同一行多個 `<img src>` 丟 `size(s)!==2`」「只處理雙引號 `src`」之已知限制。
- **原始 `<img>` 之 `src` 值可為雙引號、單引號或無引號**，等號兩側可有空白，標籤名與屬性名不分大小寫，與雙引號寫法走同一流程（先登記，轉換完成後依 `imgConvertToBase64` 寫入絕對路徑或內嵌 base64，缺圖 reject 並列全部路徑）。過去只處理雙引號 `src="…"`，單引號與無引號之本機圖保持原值（路徑模式留相對路徑、base64 模式不內嵌）。無引號之值依 HTML 解析器規則至空白或 `>` 為止（`<img src=a.png/>` 之值為 `a.png/`，解析為路徑時尾端分隔符被去除，等同 `a.png`）；無引號之值若含 `=`、引號或 `<`（如 `a.png?x=1`），Markdown 不視為 HTML 標籤而以文字輸出，請加引號；`%XX` 與 HTML 實體不解碼（同過去）。
- **同一行（同一段文字）可有任意多個 `<img>`**，各自登記，亦可與 md 語法圖 `![](…)` 混用於同一行；標籤之屬性可跨行。過去同一行含兩個以上 `src="` 會丟 `size(s)!==2`（`imgConvertToBase64` 兩種值皆然）。
- **只處理 `<img>` 標籤之 `src` 屬性**：屬性名稱須完整相等，`data-src`、`alt` 等屬性值內之 `src="…"` 字樣、其他標籤（如 `<video src>`、`<source src>`）之 `src` 不處理，HTML 註解內之 `<img>` 亦不處理。過去只要一行含 `src="` 字樣即被當圖片：缺檔使整個轉換 reject（`<video src>` 指向之本機檔亦然）、`alt` 值內之 `src="…"` 字樣被改寫、`data-src` 與 `src` 同行即丟 `size(s)!==2`；本機媒體檔（`<video>`、`<audio>`）自此保持原值，不寫成絕對路徑亦不內嵌。
- **程式碼區塊與行內程式碼內之 `<img …>` 文字不視為圖片引用**：不登記、缺檔不 reject、輸出之程式碼文字原樣。過去（以雙引號寫法為例）：行內程式碼內者缺檔時使整個轉換 reject，存在時文字被改寫為絕對路徑（`false`）或整段 base64（`true`）；經語法上色之程式碼區塊內者，內部佔位符 `wmd2htmlimgN` 殘留於輸出。
- **影響**：只含雙引號且每行一個 `<img src="…">` 之既有文件，輸出逐字不變（`test/report.md` 於兩種 `imgConvertToBase64` 值，修前修後輸出逐字相同）。依賴「單引號或無引號 `src` 保持原值」「`<video src>` 被當圖片處理」者須改寫。**未處理（維持原值）**：`srcset`、`<picture><source>`、CSS `url()`、`<input type="image">`。

### Breaking changes after 1.1.11：本機圖片之引用（路徑模式、缺圖 reject、base64 總量上限）

**破壞性變更**（`WMd2html`；不保留舊行為，下游須連帶修正）。
- **`imgConvertToBase64: false`：md 語法圖與原始 `<img src="…">` 行之本機圖，一律改寫為以 md 所在資料夾解析之絕對路徑**（Windows 為反斜線形式，如 `C:\docs\圖 資料夾\a b.png`；路徑原樣寫入，不做百分比編碼，僅逸出屬性值內之 `& " < >`），不讀取、不轉碼。Word 只能解析反斜線絕對路徑，正斜線絕對路徑與百分比編碼皆不可解析，故不採用。輸出之 html 含本機路徑而不可攜，僅供同機之後續處理（如轉 Word 之中介 html）；要自足 html 請用預設（`true`）。過去：md 語法圖保留原 `href`，原始 `<img>` 行不受此選項控制，仍被轉為 base64（給 `false` 仍可能因字串過長而失敗）。
- **路徑模式下 SVG 與 JPG 保持原檔**：不再經 `sharp` 重新編碼（過去 SVG 以 96 dpi 點陣化為 PNG、JPG 轉為 PNG），由後續處理讀取原檔（轉 Word 時 SVG 以向量、JPG 以原檔內嵌）。DPI 不為 96 之 JPG，Word 依 96 dpi 計顯示尺寸，與瀏覽器之 CSS px 一致（過去轉 PNG 時保留原 DPI，顯示尺寸不同）。
- **圖片檔不存在一律 reject**（兩種模式；md 語法圖與原始 `<img>` 行皆然）：訊息為 `N image file(s) do not exist:` 之後逐行列出全部缺圖之絕對路徑（同一缺圖只列一次）。過去 md 語法圖缺圖只 `console.log` 後保留原 `href`，原始 `<img>` 行缺圖則丟出只含第一個缺圖之錯誤。只檢查輸出中實際引用之圖（如 HTML 註解內之 `<img>` 不進輸出，不檢查）。
- **本機圖一律以 md 所在資料夾解析**（絕對路徑照用）：過去原始 `<img>` 行先以工作目錄（cwd）解析，cwd 下恰有同名檔時會誤用。原始 `<img>` 之 `src` 值內之字元參照（`&…;`）與 `%XX` 不解碼，檔名須與引用之字面一致。
- **非本機圖不處理、不 reject**：具通訊協定之網址（`https:`、`data:`、`file:` 等）、協定相對網址（`//host/x.png`）、錨點（`#x`）與空值維持原樣（過去原始 `<img>` 行遇網址會丟 `fp[…] does not exist`，md 語法圖則 `console.log` 後保留）。
- **`imgConvertToBase64: true`（預設）：圖片總量過大時明確 reject**：轉換前依原檔大小估算內嵌之 base64 字元總量（同一圖多處引用逐處計），超過上限（2^27 字元＝134,217,728，約 96 MiB 之 PNG）即 reject，訊息指出張數、檔案總量、估算字元數、上限與「改用 `imgConvertToBase64: false` 或減少圖片」；轉碼後再依實際長度檢查一次（JPG、SVG 重新編碼為 PNG 後可能遠大於原檔）。過去超過約 80～100 MB（預設堆積）時行程直接中止（離開碼 134，呼叫端收不到 reject）或丟出 `Invalid string length`（訊息指向 marked）。未超過上限者之輸出與過去逐字相同（各圖重新編碼為 PNG 內嵌）。
- **處理方式之改變（輸出不變）**：圖片改為先登記、待 md 轉 html 完成後才寫入 `src`，base64 資料不再經過 marked、DOMPurify 與 jsdom（過去其記憶體約為 html 字元數之 35 倍）。實測 150 張（82 MB）之 md 轉換，峰值 RSS 由約 4294 MB 降為 649 MB。
- **遷移**：依賴 `imgConvertToBase64: false` 保留相對路徑者（例如把輸出 html 放在別處再載入）須改為預設 `true`，或自行處理路徑；缺圖由「記錄後繼續」改為 reject，呼叫端須處理；下游 w-md2docx 以 `imgConvertToBase64: false` 產生中介 html、並由 w-html2docx 內嵌圖片（另案連動）。已知限制（與本版前相同）：同一行寫兩個以上 `<img src="…">` 仍會丟 `size(s)!==2`；原始 `<img>` 只處理雙引號之 `src="…"`（單引號與無引號寫法不處理）。

### Behavior change after 1.1.9：圖題與 `<img>` 同一行時圖表名之取法，以及對不上圖表名之 `{…}` 警告

**行為變更**（`WMd2html`，兩處）。
- **圖題與 `<img>` 同一行時圖表名之取法**：過去單行寫法之圖表名會被併入 `<img>` 轉成之文字（如 `[pics/a.png]`），與內文之 `{圖名}` 對不上，引用靜默不取代、原樣留在輸出；本版起取名前先移除同一行中有 `src`（值非空）之 `<img>`（屬性值可含 `>`；包在 `<a href>` 內者連同變空的連結一併移除），單行與多行寫法得到相同之圖表名與編號，引用皆取代。沒有 `src`（含 `src` 為空）之 `<img>` 維持過去行為（其 `alt` 視為文字）；不含有 `src` 之 `<img>` 的行，取名與過去逐字相同。若「圖n」只出現在被移除之 `<img>` 的屬性內（例如 `<img alt="圖n" src="…">`），該行不視為圖題、不登記圖表名（仍佔用編號，同過去）。
- **轉換後輸出中仍殘留對不上任何圖表名之 `{…}` 時輸出警告**：預設以 `console.log` 輸出一行 `warning: N reference(s) match no figure/table name`（after 1.1.80 起只含筆數、不含 md 原文；1.1.80 以前該行尾端附 `: {a}, {b}`；原文〔重複者只列一次、依輸出內首次出現順序〕改由 `opt.funLog` 之 `names` 取得，見該節），轉換照常完成，回傳值仍為 `'ok'`、輸出檔照常寫出，不增加選項。判準是「輸出的可見文字中仍有 `{…}`」：程式碼區塊與行內程式碼（輸出為 `<pre>`、`<code>`）、數學式內之大括號不檢查；模板符號 `{title}`（隨後會被換成檔名）不列；連結 title、圖片 alt 等屬性值不是可見文字不檢查；以反斜線逸出之 `\{x\}` 在輸出中是可見文字，會列出；被 Markdown 修飾字元包住者（`{**x**}`）列其可見文字（`{x}`）；跨行（含跨段落、跨區塊、跨行內碼）之大括號不檢查，巢狀大括號列最內層；以 HTML 元素種類判定區塊邊界，不依 CSS 實際顯示（如 `display:inline` 之 `div`）。
- **影響與遷移**：多行寫法之輸出不變。單行寫法過去殘留於輸出之 `{圖名}` 自此被取代為圖號；若您依賴「輸出中仍有 `{…}`」做檢查，請改依警告。正文中本就含大括號者（例如以 `{n}` 說明語法而未用反引號包住）會多一行警告，不影響輸出，可改用行內程式碼 `` `{n}` `` 避免。已知限制（與本版前相同）：以 Markdown 修飾字元包住整個圖題（`**圖n 名**`）、圖題後同行另有區塊文字、圖題後同行之 Markdown 圖片語法或連結、圖題文字本身包在連結內（圖表名會帶 `[連結位址]`）、`<img>` 標籤之屬性跨多行，其文字仍會併入圖表名（對不上時由警告列出），請改以 HTML 寫圖題並將 `<img>` 寫在同一行內；同一行寫兩個以上 `<img src="…">` 仍會於轉 Base64 時丟錯（`size(s)!==2`），請將圖片分行。

## Figure and Table Numbering

`WMd2html` 於轉換前先為圖題、表題自動編號並解析內文交叉引用：

- 圖題、表題以「圖n」「表n」開頭（可包在 `<div>` 等標籤內），依出現順序編為「圖1」「圖2」…、「表1」「表2」…（圖、表各自獨立計數）。
- 圖表名＝「圖n」「表n」之後之文字（去頭尾空白）；內文以 `{圖表名}` 引用，轉換時取代為對應編號（含前向引用與重複引用）。
- 圖片與圖題可寫在同一行或分多行，兩種寫法得到相同之圖表名與編號。
- 轉換後輸出之可見文字中仍對不上任何圖表名之 `{…}`（程式碼區塊、行內程式碼、數學式除外）會輸出警告 `warning: N reference(s) match no figure/table name`（預設為 `console.log` 一行，不含原文；該字串只由 `opt.funLog` 之第二參數 `names` 取得，見 Breaking changes after 1.1.80），轉換不中斷，回傳值不變。

```alias
單行之架構如{單行圖}所示，多行之架構如{多行圖}所示。

<div style="text-align:center;"><img src="pics/a.png" /><div>圖n 單行圖</div></div>

<div style="text-align:center;">
    <img src="pics/a.png" />
    <div>圖n 多行圖</div>
</div>
```

## Table Markup

於表格前以空 `<div data-for="tab" …></div>`（與表格間可隔空行，md 與 html 表格皆可）標記，屬性套用至其後第一張表格，處理後標記自動移除。欄索引一律 0 起算。

| 屬性 | 作用 |
|---|---|
| `data-style-th`、`data-style-td` | 附加於全部 th、td 之 style |
| `data-style-th-{n}`、`data-style-td-{n}` | 附加於第 n 欄之 th、td（於全域之後，可覆寫）；有 rowspan／colspan 之表依邏輯欄，否則為該列第 n 個同標籤之格 |
| `data-style-code` | 附加於表內全部行內程式碼之 style（置於繼承之字級之後） |
| `data-merge-h="0,1,2"` | 同一列內，指定欄之間左右相鄰且內容相同者合併為一格（colspan，保留最左格之內容與樣式），thead／tbody／tfoot 之列皆適用 |
| `data-merge-v="0,1"` | 各 tbody 內，指定欄上下相鄰且內容相同者合併為一格（rowspan）；依列出順序為階層，後面列出之欄只在前面列出之各欄之同一合併區塊內才合併 |
| `data-merge-keep="true"` | 第一個 `data-merge-v` 欄之各區塊不跨頁（轉 docx 時區塊內各列不斷開、非末列與下一列同頁） |

- 處理順序：全域樣式 → 逐欄樣式 → 行內程式碼繼承（儲存格之 `font-size`、`mso-line-height-rule`、`line-height`；同名宣告取實際生效者）→ 左右合併 → 上下合併 → 不跨頁。逐欄樣式先於合併，故合併格保留其欄之樣式；左右合併後之格不再參與上下合併，故跨整列之分類列會切斷上下合併。
- 「內容相同」以儲存格 `innerHTML`（去頭尾空白）比對，同字而格式不同者不合併；空白格不合併；th 與 td 不互併；已有 `rowspan`／`colspan` 之格不參與；「相鄰」以邏輯欄連續判定，被上方 rowspan 佔住之欄不算相鄰。
- 欄索引以逗號分隔，各項去頭尾空白後須為非負整數，重複者只取一次，無效之項（含超出欄數者）略過（不拋錯、不影響其餘處理）；`data-merge-keep` 只有值為 `true`（去頭尾空白、全小寫）才啟用，且須有有效之 `data-merge-v`。

```alias
<div data-for="tab" data-style-td="font-size:9pt;" data-style-td-0="text-align:center; vertical-align:middle;" data-merge-h="0,1,2" data-merge-v="0" data-merge-keep="true"></div>

| 系統 | 內容 | 內容 |
|------|------|------|
| 第一類 | 第一類 | 第一類 |
| 系統甲 | `unit01` | 說明一 |
| 系統甲 | `unit02` | 說明二 |
```

## Installation

### Using npm(ES6 module):
```alias
npm i w-md2html
```

#### Example:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-md2html/blob/master/g.mjs)]
```alias
import w from 'wsemi'
import WMd2html from './src/WMd2html.mjs'
//import WMd2html from 'w-md2html/src/WMd2html.mjs'
//import WMd2html from 'w-md2html'

async function test() {

    let fpIn = `./test/report.md`
    let fpOut = `./test/report.html`
    let opt = {
        imgWidthMax: '500px',
        funProcFpOut: (msg) => {
            console.log('msg', msg)
            return msg.fpOut
        },
    }

    let r = await WMd2html(fpIn, fpOut, opt)
    console.log(r)
    // => ok

    w.fsDeleteFile(fpOut)

}
test()
    .catch((err) => {
        console.log('catch', err)
    })
```

## 用法
前置條件:Node 版本須符合相依 jsdom 之要求(見〈Upgrade Notes〉).

把 Markdown 檔轉為 html 檔:

```js
import WMd2html from 'w-md2html'

async function test() {

    let r = await WMd2html('./report.md', './report.html', { imgWidthMax: '500px' })
    console.log(r)
    // => ok

}
test()
    .catch((err) => {
        console.log('catch', err)
    })
```

處理不受信任之 md(如服務端代使用者轉檔)時,傳入 `imgFdLimit` 限定可載入資源之來源,例如該次請求之作業資料夾(見〈Upgrade Notes〉):

```js
await WMd2html(path.join(fdJob, 'in.md'), path.join(fdJob, 'out.html'), { imgFdLimit: fdJob })
```

列出 md 實際引用之圖片(例如送往遠端轉檔前,決定要夾帶哪些圖檔).判讀與 `WMd2html` 轉檔時相同:程式碼、註解、數學式、未被引用之註腳內之同形文字不算;不讀圖檔、不連網,圖檔不存在者照列:

```js
import WMd2html from 'w-md2html'

async function test() {

    let md = [
        '![甲](pics/a.png)',
        '',
        '<img src="{title}.png"> ![乙](https://example.com/b.png)',
        '',
        '`![丙](c.png)`',
    ].join('\n')

    //fdIn 為 md 檔所在資料夾, title 為來源檔名(不含副檔名)
    let r = await WMd2html.getImgRefs(md, { fdIn: '/docs', title: 'report' })
    console.log(r)
    // => [
    //   { ref: 'pics/a.png', path: '/docs/pics/a.png' },
    //   { ref: '{title}.png', path: '/docs/report.png' },
    //   { ref: 'https://example.com/b.png', path: '' }
    // ]

}
test()
    .catch((err) => {
        console.log('catch', err)
    })
```

`ref` 為 md 內所寫之引用,同一引用只列一次;`path` 為本機圖之絕對路徑(Windows 為反斜線形式),網址、`data:` 等非本機圖為空字串.`opt.imgFdLimit` 之限制不在本函數,由使用端自行判斷 `path`.

把 Markdown 字串轉為 html 字串(`mergeStyle` 預設 `false`,不含套件樣式):

```js
import md2html from 'w-md2html/src/md2html.mjs'

async function test() {

    let r = await md2html('**bold** 與 $a^2$')
    console.log(r.html)

}
test()
    .catch((err) => {
        console.log('catch', err)
    })
```

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-md2html/global.html).
