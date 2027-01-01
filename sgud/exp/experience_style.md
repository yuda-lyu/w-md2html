# 累積經驗:樣式與表格標記

本檔為 `experience.md` 之分冊(2026-12-30 起,只搬移),總說明與索引見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依索引找到所在之檔.

## 2026-12-11 樣式類選項值之格式限制(R-STYLEOPT-01;主控派工)

- **清洗之後才加入之內容,不受清洗保護**:`styleDef` 與圖片 `style` 由選項值組出,清洗(含移除 `<style>`)管不到;盤點注入面要從「寫入輸出之全部來源」列,不只看 md.
- **給既有鍵加格式限制時,先列「原為合法而現改用預設者」**(`calc()`、CSS Color 4、含 `.` 之字型名),寫進 README 並交裁示;合格值之輸出以改前版對拍驗不變.
- 合格值之對拍須讓各組選項之輸出彼此相異,否則 0 差異不代表有走到(以相異組數作自檢).
- 改變既有行為後,前提改變之舊測試要改寫其前提(如以選項值把大括號帶進 `<style>` 之案,改以自訂模板帶入),不是只改預期值.
- 提示訊息之測試只核鍵名與「取用之預設」時,「要求之格式」整段變成 `undefined` 仍全綠(變異測試存活多數屬此);訊息之每一組成段各要有斷言,拒收之每條分支(型別不對、項目不合)各要有案.

## 2026-10-11 清洗移除使用者內容中之 `<style>`(下游使用端之 `建議w-md2html修正.md`)

- DOMPurify 預設允許 `<style>` 且不檢查其中之 CSS;md2html 輸出外包 `<div class="md">`,故即使 `<style>` 在 markdown 開頭也不會被解析器移到 head 而保留,置入頁面後作用於整頁.`FORBID_TAGS: ['style']` 移除元素後,其內容依預設 `FORBID_CONTENTS`(含 style,`purify.es.mjs` 之 `DEFAULT_FORBID_CONTENTS`)一併捨棄,不會外漏為文字.
- 外層 `contain:layout` 只讓區塊成為 fixed 子元素之定位基準,不裁切:style 屬性之 `position:fixed` 遮罩仍會蓋住區塊右方與下方之其他區塊;`contain: layout paint` 才裁切.w-web-api `MdPanel.vue` 以 `.md >>> .md { contain: none !important }` 解除外層 containment,該處遮罩可蓋滿視窗(見 sgud/rule/rulebook.md R-SANITIZE-01).
- 寫斷言時注意套件自身之 styleDef 含 `background: #eee` 等(冒號後有空白),比對使用者 CSS 須用完整字串(如 `background:red`),不可只比 `background`.
- 確認修法是否進入打包產物:bundle 壓縮後為單行,`grep -c` 計行數無意義,改搜具體設定字串(如 `FORBID_TAGS:["style"]`).
- 修正前後之瀏覽器對照:以專案根之範例頁(載入尚未重建之 `dist`)為修正前、以 `./tmp/build-check` 新打包者為修正後,同一腳本各跑一次.
- 以 sed 對 CRLF 原始檔產生複本會轉為 LF,`diff` 顯示全檔不同;比對語意差異用 `diff --strip-trailing-cr`.

## 2026-11-09 表格標記擴充(行內 code 字級、逐欄樣式依邏輯欄、data-merge-h/v/keep;使用端 Gitea #112、#113,主控派工)

- **建議附有 diff 草案,只當參考**:邏輯欄、左右/上下合併、code 繼承之骨架採用,偏離處皆有原因(實測或測試殺得到):①**`.md li code`/`.md table code` 會把 li、table 內之區塊程式碼(`li > pre > code`)由 pre 繼承之 `fontSizeCode` 蓋成 `fontSizeDef`/`fontSizeTab`**(瀏覽器外觀回歸;草案未發現),故加 `.md li pre code`、`.md table pre code` 兩條回復 `fontSizeCode`;②li、table 規則須先於 p(td/li 內之 p 之文字為 `fontSizeP`,同特異度後宣告優先),草案順序為 p、li、table;③**逐欄樣式改全面邏輯欄會改變無 span 之表之輸出**:raw html 之混用 th/td 之列(`<th>列標題</th><td>…`),舊定位 `data-style-td-0` 為該列第 0 個 td(邏輯欄 1),邏輯欄則無 cell——違反「無 rowspan/colspan 之表輸出逐位元組不變」,故以 `hasSpan`(有實際跨列跨欄之 cell)分流:有 span 才用邏輯欄;④欄索引草案用 `parseInt`,`1.5`、`1e1`、`0x1` 會被當 1、1、0,改嚴格 `^\d+$`;⑤草案 code 之 style 附加在 code 自帶 style 之後(會蓋掉自帶之 `font-size`),改為置於其前;⑥code 取最近之 th/td(`closest`),巢狀表不誤取外層;⑦空白格不合併(草案會合併,草案列為須主責判斷)、th 與 td 不互併、`data-merge-keep` 值去頭尾空白;⑧輔助函數移至模組層(`getColMap`、`parseCols`、`pickProps`、`mergeCellsH`、`mergeCellsV`),避免 md2html 本體再長 150 行.
- **不採 `:not(pre)` 選擇器限縮「行內」code**:Word 匯入 html 對 CSS 選擇器之支援有限(未實測 `:not()`),草案實測有效者為簡單後代選擇器;故以兩條 pre 規則回復,而非改選擇器.
- **Word 之 code 字級事實(使用端實測,本輪 docx 實測再證)**:`<code>` 不繼承父層之字級,run 無 `w:sz`;`font-size:inherit` 無效;故行內 code 須逐元素明訂.本輪 HEAD 版轉 docx:表 A/B/C 之 code run 皆無 `w:sz`(文字 18/22),新版皆為同字級.
- **冗餘碼與等價變異**:`getColMap` 之 `c += cs` 與佔用表標記重複(`while (occ[r][c]) c++` 已跳過),變異 `c += 1` 殺不死而移除;單獨拿掉「rowspan 截至區段末列」或「換區段重置佔用表」亦是等價變異(兩者互為冗餘防線),測試只殺得到兩者皆拿掉(thead 單列 `rowspan=2` + tbody 有 `colspan` 使 `hasSpan` 為真).`rowspan=0`、超大 rowspan、`colspan>1000`、非數字:jsdom 之 `rowSpan`/`colSpan` 已限縮(`rowspan=0` 回 0、超大回上限、無效回 1、`colspan=0` 回 1),直接用 DOM 之 IDL 值而不自行 `parseInt`.
- **測試與驗證手法**:HEAD 複本 `git show HEAD:src/md2html.mjs`(LF)存 `./tmp/md118/orig/src/`,現行測試檔複製到 `orig/test/`,以 mocha 指定該檔得修前紅(28/35 紅,7 條為守衛);變異腳本讀現行 src 並先把 CRLF 正規化為 LF,逐一寫入 `mut/<名>/src` 與測試複本,25 種 mocha 約 1 分鐘,**整支以單一 `quiet-run --lock`**;差異比對(L3)用種子固定之亂數產 md 表與 raw html 表(含 tfoot、caption、混用 th/td),HEAD 版與現行版輸出逐位元組比對,含 code 之案去除 `<code style>` 後比對;`test/reportTrue.html` 分階段重產(先只增 styleDef 驗證純新增,再加範例),每階段以 `git diff --no-index -U0` 確認只有純新增之 hunk.**變異之後改了測試,結果就不算數,須重跑**(本輪因此重跑兩次).
- **轉 docx 實測手法**(Word 16、w-html2docx 1.0.49;`quiet-run --lock-word`):以 `WMd2html`(`imgConvertToBase64:false`,同 w-md2docx 之 `cvMdToDocx`)產 html,再以 w-md2docx 之 node_modules 內安裝版 `WHtml2docx`(唯讀使用,`fpInTemp` 取其 `src/tmp.docx`,與預設模板相同)轉 docx,HEAD 版與現行版各一份(各約 10~13 秒),`fflate`(取自 w-md2docx 之 node_modules)解 `word/document.xml`,jsdom 以 XML 模式解析逐表逐格取 `w:gridSpan`、`w:vMerge`、`w:jc`、`w:keepNext`、`w:cantSplit`、run 之 `w:sz`/`w:color`/`w:shd`.注意:被 vMerge 之格 Word 仍保留 `w:tc`(`<w:vMerge/>` 無 `w:val`),故以 cells 索引取而非列內位置;`w:cantSplit` 在 `w:trPr`、`w:keepNext` 在各段落之 `w:pPr`.測試 md 以中性文字改寫建議附錄之案例(結構相同,不帶使用端名稱).
- **終端機工具與換行**:各檔換行不一(`src/md2html.mjs`、`README.md`、`test/report.md`、`examples/ex-md2html.html` 為 CRLF;`sgud/`、`test/md2html.test.mjs`、`test/reportTrue.html` 為 LF;`git show HEAD:` 一律 LF);Edit 工具保留各檔原有換行,多行 `old_string` 以 LF 書寫即可比對成功;變異腳本與讀工作樹原始碼之腳本須自行把 CRLF 正規化為 LF.**檢查換行勿用 `grep -c $'\r'`**(此環境對 LF 檔亦回報全部行含 CR,曾因此誤判),改用 `git ls-files --eol <檔>` 或 node 唯讀計數 `\r\n` 與單獨 `\n`.
- **公開庫之中性命名**:建議附錄之模組代號與系統名稱屬使用端專案內容,不帶入範例、測試、README 與 `sgud/`,改用 `unit01`~`unit03`、`moduleA`、「系統甲」;既有 `sgud/state/state.md` 下游一行含使用端腳本路徑,一併改為「使用端之文件產製腳本」.
