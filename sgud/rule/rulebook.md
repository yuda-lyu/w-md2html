# 規則帳本

本檔為套件設計與開發階段之規則帳本,為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.

## 分冊索引

2026-12-26 起依類型分冊(只搬移,條號、節號、標題與內容不變).他處所引之「rulebook.md 之某條」依下表找到所在之檔.新增規則時編號續用、寫入所屬分冊,並更新本表.

| 檔 | 內容 | 條號或節 |
|---|---|---|
| `rulebook.md`(本檔) | 總說明、依賴與建置、範例、測試清單、已知限制、破壞性變更紀錄 | R-DEP-01、R-MARKED-01、R-BUILD-01、R-EXAMPLE-01、R-TEST-01、〈已知限制〉、〈破壞性變更紀錄〉 |
| `rulebook_image.md` | 本機圖片佔位與內嵌、列出圖片引用、圖片網址之保留 | R-IMGREF-01、R-IMGKEEP-01 |
| `rulebook_figref.md` | 圖表名只取「圖n」「表n」所在之文字、`{圖名}`／`{表名}` 之取代、對不上之 `{…}` 之警告 | R-FIGREF-01 |
| `rulebook_imgfd.md` | `opt.imgFdLimit`:服務端轉換不受信任之 md 時,限定輸出中可載入資源之來源 | R-IMGFD-01 |
| `rulebook_style.md` | 第三方 CSS 版本、公式、換行與表格標記、行內 code 字級、樣式選項值 | R-CSS-01、R-KATEX-01、R-SYNTAX-01、R-TABLE-01、R-TABLE-02、R-CODEFONT-01、R-STYLEOPT-01、R-FONTSCALE-01 |
| `rulebook_input.md` | 輸出之隔離、屬性值逸出、jsdom 依賴面、選項讀取、`<title>`、BOM、`fpOut`、reject 之形式、符號連結、掃描之線性時間 | R-SANITIZE-01、R-ATTR-01、R-JSDOM-01、R-OPTREAD-01、R-TITLE-01、R-BOM-01、R-FPOUT-01、R-FPOUT-02、R-REJECT-01、R-FILELINK-01、R-SCAN-01 |

## R-DEP-01 katex 宣告範圍須落在 marked-katex-extension 之 peerDependencies 內

- 規則:marked-katex-extension 釘精確版本(不得為 5.1.11,其入口為 ts 原始碼,rollup/webpack 無法打包;5.1.12 起提供 `lib/index.esm.js`);katex 宣告範圍須落在該釘選版之 peer 範圍內,且不得解析到 deprecated 版本.
- 現況(2026-10-07):marked-katex-extension `5.1.13`(peer `katex >=0.16 <0.19`、`marked >=4 <19`);katex `^0.18.2`,npm 解析為 0.18.10.已套.
- 裁決紀錄:2026-10-07 不升 katex 0.19(宣告 `^0.19.0` 會 npm ERESOLVE),不以 `--legacy-peer-deps` 或 overrides 繞過,待 marked-katex-extension 放寬 peer 後一併升;0.18.11 被官方標 deprecated,不宣告 `^0.18.11`(0.19.0 程式與 0.18.11 相同,停在 0.18.10 無功能損失).
- 驗證指令:`npm view marked-katex-extension@<釘選版> peerDependencies`;於專案複本 `npm install --package-lock-only` 無 ERESOLVE;`npm view katex@<解析版> deprecated` 應為空.
- 對應紀錄:根目錄 `marked-katex-extension與katex版本限制.txt`.
- 複評(2026-11-09,katex 已有 0.19.1、無 deprecated):結論仍不升,待裁示.①marked-katex-extension 最新仍為 5.1.13,peer 仍 `katex >=0.16 <0.19`;②於複本改宣告 `^0.19.1`:無鎖檔解析 ERESOLVE(離開碼 1);有鎖檔第一次 `npm install` 僅警告 `ERESOLVE overriding peer dependency` 而成功並寫入違規鎖檔,其後任何 `npm install` 即 ERESOLVE(離開碼 1);③消費端安裝以 `npm pack` 之探測包實測:npm 不報錯,但把 katex 0.19.1 巢狀置於本套件之下、頂層提升 katex 0.18.10 供 marked-katex-extension 使用,即渲染(0.18.10)與 `katex.version` 組 CSS 網址(0.19.1)來自兩份 katex,正是 R-CSS-01 要避免之版本分裂;④執行期相容性無虞(0.19.1 隔離複本跑既有測試:僅 `reportTrue.html` 之 CSS 版號一行不同,正規化版號後逐字相同;新增之 R-KATEX-01 三條皆綠).能解之路徑:待 marked-katex-extension 放寬 peer;或改自寫 marked 擴充取代之(範圍擴大,須裁示);`overrides` 只對本套件自身之安裝有效,對消費端無效,不採.

## R-MARKED-01 marked 升版時須以兩版對拍,不只看發布說明

- 規則(2026-12-30,mh1990;marked 18.4.2 → 18.4.4):升版前後以同一份 `src` 對同一批輸入(示範、測試樣本、隨機組合)對拍,差異逐類對到發布說明;對不上者查明後寫入 README〈Breaking changes〉與 `test/unit-md2html-deps.test.mjs` 之〈marked:〉各案.
- why:本套件註冊了行內與區塊擴充(公式、註腳),marked 之部分修正在有擴充時不生效,亦有只在有擴充時才出現之差異,單看發布說明或單跑 marked 皆看不出.
- 18.4.4 之查明事項:①發布說明所列「清單項內圍欄程式碼之定位字元保留」於本套件不生效(有區塊擴充時仍先轉為空白),輸出不變;②未明寫於發布說明而有差者:清單項或引言列之後緊接未縮排之表格成為該項之文字(與 GFM 一致)、單欄之 `|---|` 後接 `---` 或 `===` 成為標題;③`_` 緊接 `*` 且其後為標點者(`x_*(a)*`)不成強調,只在有行內擴充時出現,為 marked 之缺陷,本套件不補救(README 已寫改法).下次升版時重驗③.
- 未變慢:長重複輸入 12 種兩版耗時相當;`*…a*` 兩版皆約隨長度平方成長(4 萬字約 10 秒),屬 marked.

## R-BUILD-01 src 直接 import 之第三方 runtime 依賴須列為 Node 版 UMD 之 external

- 規則:`toolg/gDistRollup.mjs` 之 w-md2html bundle(Node 版 UMD,package.json main)須將 src 直接 import 之第三方 runtime 依賴列入 `external` 與 `globals`;瀏覽器版 md2html bundle 刻意內嵌(僅 path/fs/sharp/cheerio/jsdom 為 external).
- 盤點指令:`git grep --untracked -nE "^import .* from '[^.]|import\(" -- src`,對照 `toolg/gDistRollup.mjs` 之 external 陣列.
- 站點全集與判準(w-md2html bundle,2026-10-07):

| 依賴 | 判準 |
|---|---|
| path、fs | 已套 external |
| marked、katex、marked-katex-extension、marked-footnote、highlight.js、marked-highlight | 已套 external(katex 於 2026-10-07 新增) |
| jsdom(`md2html.mjs` 以 `import(clib)` 動態載入) | 已套 external |
| sharp(經 w-image-proc) | 已套 external |
| lodash-es、wsemi/src、w-image-proc/src | 刻意內嵌(工具函式與自有套件原始碼) |
| dompurify | 現況內嵌(既有,未裁決):Node 版 UMD 使用打包當下之 dompurify,其安全修正須重新打包發佈才生效;以 src 匯入之下游不受影響 |

- 驗證:打包後 `grep -c "KaTeX parse error" dist/w-md2html.umd.js` 應為 0(2026-10-07 實測 189,552 bytes;未列 katex external 時為 445,229 bytes).

## R-EXAMPLE-01 範例頁測試 md 須與 test/report.md 逐字一致

- 規則:`examples/ex-md2html.html` 之 textarea 內容須與 `test/report.md` 逐字一致(textarea 為 RCDATA,內容不可縮排,開標籤後第一個換行會被丟棄);report.md 以相對路徑引用之資產須同步置於 `examples/`(發佈時 `toolg/gDocsExams.mjs` 會複製 examples 下所有檔案至 docs/examples).
- 盤點指令:`node -e "const fs=require('fs');const h=fs.readFileSync('examples/ex-md2html.html','utf8');const m=fs.readFileSync('test/report.md','utf8');const v=h.split('oninput=\"rdr()\">')[1].split('</textarea>')[0].replace(/^\r?\n/,'');const n=s=>s.replace(/\r\n/g,'\n').replace(/\s+$/,'');console.log(n(v)===n(m))"`,應印 true;並確認 `examples/cocktail.svg` 存在.
- 站點:已套(2026-10-07).無自動化測試,驗收以 Playwright 開啟範例頁.

## R-TEST-01 測試清單與基準檔重產規則

| 測試檔 | 涵蓋 | 條數 |
|---|---|---|
| `test/unit-getImgRefs.test.mjs` | 列出圖片引用(R-IMGREF-01 ⑤⑥):回傳之內容與順序、以 `WMd2html` 之實際輸出或缺圖清單為基準之逐案與隨機對照、輸入檢測、不存取檔案系統(2026-12-30) | 36 |
| `test/unit-imgKeep.test.mjs` | 含標籤字樣之圖片網址於清洗時保留(R-IMGKEEP-01):解碼後同原 SVG、原可收者不改、危險協定照舊移除、共用清洗器不受影響、耗時(2026-12-30) | 14 |
| `test/unit-imgPath.test.mjs` | 本機圖片引用:路徑模式、缺圖 reject、base64 總量上限、原始 `<img>` 之 `src` 屬性解析、引用內之 `{title}`、內部佔位符(R-IMGREF-01;後二者 2026-12-29) | 54(+1 pending) |
| `test/unit-htmlScan.test.mjs` | `src/_htmlScan.mjs`:標籤界線與屬性之切法(隨機標籤 10,000 組同 jsdom;2026-12-30)、`replaceTags` 與 `removeEmptyLinks` 對照測試內之正規表示式(固定案、隨機 30,000 組)、長輸入之耗時(R-SCAN-01) | 12 |
| `test/unit-scale.test.mjs` | 經 `md2html`、`WMd2html` 之長輸入與大表格之耗時(R-SCAN-01;2026-12-29) | 10 |
| `test/md2html.test.mjs` | DOM 後處理(display:none、data-for=br/tab、逐欄樣式、linkBlank、表格置中) 13 條;表格標記擴充 36 條(2026-12-28 補 1 條:`data-merge-v` 超出欄數者;R-TABLE-01、R-CODEFONT-01:行內 code 字級 8、逐欄樣式依邏輯欄 5、合併儲存格 22);圖片屬性值逸出 7 條(R-ATTR-01;2026-12-14 補 1 條審計輸入:alt 與 title 皆含雙引號且其後有文字) | 56 |
| `test/genNumForPicAndTab.test.mjs` | 圖表自動編號與交叉引用 | 4 |
| `test/unit-genNumRefs.test.mjs` | 圖表名取法(單行/多行)與未解析引用警告(R-FIGREF-01) | 18 |
| `test/WMd2html.test.mjs` | report.md 全文逐字比對 `test/reportTrue.html`(現狀指紋;4.1.3、4.1.4 為表格標記之範例,與 `examples/ex-md2html.html` 同步,R-EXAMPLE-01) | 1 |
| `test/unit-md2html-deps.test.mjs` | 依賴契約:KaTeX(CSS 版本、行內、區塊、nonStandard、throwOnError、含中文與字型外符號之公式不因 strict 變錯誤呈現,見 R-KATEX-01)、highlight(已知/未知/未指定語言)、footnote 屬性、marked renderer 與 async walkTokens、DOMPurify(on*、script/iframe、javascript:、`<style>` 移除與其邊界,見 R-SANITIZE-01)、WMd2html(CSS、`<style>` 移除、Footnotes 標題隱藏、圖片轉 base64)、marked 之解讀(表格、網址、強調、刪除線、清單;R-MARKED-01,2026-12-30) | 37 |
| `test/unit-md2html-jsdom.test.mjs` | jsdom 依賴契約(R-JSDOM-01):table 置中時 style 宣告不改寫與 display 覆寫、預設選項下建構子回傳即完整解析、rowSpan/colSpan 夾限、含 script/外部資源之模板之未解析引用警告、宣告主版號與已安裝一致、1000 層巢狀;連續轉換之記憶體可回收(2026-12-28,⑨) | 29 |
| `test/unit-imgFdLimit.test.mjs` | `opt.imgFdLimit` 限定輸出中可載入資源之來源(R-IMGFD-01):無效值與讀取拋錯、非一般物件之 opt、未給時行為不變、允許之引用(夾內本機圖、`data:`、空值、錨點)、拒絕之引用(兩模式;不存取網路分享與其他磁碟)、原始碼掃描不到而由輸出 DOM 抓到之寫法、`<img>` 之 src 以外之參照(各屬性與 CSS)、佔位符與屬性值之邊界、時機與訊息、junction 實體位置判定、md 圖屬性值不成為元素(R-ATTR-01);2026-12-14 起另有純空白與含 NUL 之固定訊息、相對路徑與含空白之路徑照常收下(`rd.strictPath`);以取代後之最終內容為準、先於未解析引用之警告(2026-12-28,規則④⑤);引用內之 `{title}`、落在屬性值內之引用(2026-12-29) | 192 |
| `test/unit-styleOpt.test.mjs` | 樣式類選項值之格式(R-STYLEOPT-01);`imgWidthMax` 之有限性與 `-0`(2026-12-28);尺寸字串之數值部分須有限(2026-12-29) | 58 |
| `test/unit-styleOptNum.test.mjs` | 字型大小之數字值(① 十鍵、換算、無效數字、debug 提示、`WMd2html` 路徑)與字型族引號(③ 完整引號字串放行、引號只包一部分者包單引號同修前)(R-STYLEOPT-01);④ `fontSizeScale` 與各鍵基準之積須為有限數(R-FONTSCALE-01:邊界前提、審計輸入、最大有效倍率、debug 提示、`WMd2html` 路徑,2026-12-14 新增 7 條) | 49 |
| `test/unit-inputGuard.test.mjs` | 入口之兩項檢查(2026-12-14):開頭 BOM(R-BOM-01:字串入口與檔案入口、只去一個、中間 BOM 不動、兩入口對等、非字串維持 marked 原錯誤)與 `fpOut` 入口檢查(R-FPOUT-01:無效值表含精確訊息、先於轉換、`funProcFpOut` 不被呼叫、有效形態、`fpIn` 不存在訊息不變;必須拒絕之路徑一律落在測試暫存夾內);兩者皆以 `Error` reject(R-REJECT-01) | 32 |
| `test/unit-cellCodeFont.test.mjs` | 未標記之表格內 `code` 繼承所在 th/td 之 inline 字級(R-TABLE-02:md 表格、手寫 html 表格、th 與 td、巢狀、自帶 style 優先、不繼承行高、標記表不重複處理、無字級者不變);同名宣告之取捨(`!important`、空值;R-TABLE-01(3),2026-12-28);宣告依 CSS 語法拆分,含隨機 400 組對 `getComputedStyle`(2026-12-29) | 28 |
| `test/unit-optReader.test.mjs` | `opt` 只讀自有屬性(R-OPTREAD-01):`md2html`／`WMd2html` 逐站點、debug 提示與 `unreadable`、21 鍵透傳、不可列舉之自有樣式鍵、樣式鍵 getter 拋錯之 debug 提示;`WMd2html` 之入口快照(呼叫後改寫 `opt` 不影響、讀取時點與次序,2026-12-28) | 95 |
| `test/unit-WMd2html-out.test.mjs` | `<title>` 逸出(R-TITLE-01)與未解析引用警告之輸出通道(R-FIGREF-01:預設只印筆數、`funLog`、拋錯／rejection 皆忽略、只有 `then` 之物件不啟動、永不完成者不等待、檢查失敗路徑);`funProcFpOut` 之回傳值(sync、Promise、thenable、reject;R-FPOUT-01、R-REJECT-01,2026-12-28) | 39 |
| `test/unit-latePath.test.mjs` | 相對路徑以呼叫當時之工作目錄為準(R-FPOUT-02):`fpIn`、`fpOut`、`imgFdLimit`、`funProcFpOut` 之回傳值與所收之原字串、絕對路徑對照(以 `test/tools/latePathChild.mjs` 為子行程) | 7 |
| `test/unit-fileLink.test.mjs` | 輸入檔與圖片檔為符號連結(R-FILELINK-01):標題與相對路徑之基準、兩模式、與 `imgFdLimit` 併用、指向不存在處或資料夾者;建不出檔案連結之環境以 `fs` 之替身代之 | 7 |

- 指令:`npm test`(2026-12-30 修正輪 mh1990 後為 771 passing、1 pending、0 failing[基準 706;新增案見上表];2026-12-29 修正輪 mh1837 後為 706 passing、1 pending、0 failing[基準 666;新增案見上表];2026-12-28 修正輪 md1740 後為 664 passing、1 pending、0 failing[基準 636;新增案見上表];2026-12-14 修正輪[排程第 1035、1090 f、374、1146 項]後為 635 passing、1 pending、0 failing[基準 578;新增 57 案:`unit-inputGuard` 31、`unit-cellCodeFont` 15、`unit-styleOptNum` +7、`unit-imgFdLimit` +3、`md2html.test` +1;pending 同前,為 `unit-imgPath` 路徑含 `"` 之案];2026-12-12 修正輪[排程第 1090 項]後為 578 passing、1 pending、0 failing,連跑兩次相同[基準 411;外審前 562;外審後補 9 案為 571,即 `unit-styleOptNum` 6、`unit-optReader` 2、`unit-WMd2html-out` 1;機械變異存活補 7 案為 578,皆在 `unit-styleOptNum`];該輪新增或修改之六檔共 267 案,對 HEAD 修前版 134 紅/133 綠[綠者為對照案與行為保持案];2026-12-11 樣式類選項值之格式限制後為 411 passing、1 pending[`unit-styleOpt` 56];同日稍早 `opt.imgFdLimit` 擴及全部可載入資源之參照與屬性值逸出後為 342 passing、1 pending[`unit-imgFdLimit` 168、`md2html.test` 54;R-IMGFD-01、R-ATTR-01];同日稍早 `unit-imgFdLimit` 114 條時為 282 passing、1 pending;2026-11-14 jsdom 30.1.3 → 31.0.0 升版與 R-JSDOM-01 新增 27 條後為 168 passing、1 pending,升版前後既有 141 條皆綠[修前 jsdom 30.1.3 與升版後 31.0.0 配未調適 src 各為 141 passing、1 pending、0 failing];2026-11-09 之 R-KATEX-01 新增 3 條後為 141 passing、1 pending[見 state.md];同日稍早為 138 passing、1 pending,其中 `md2html.test.mjs` 48 條[13+35];2026-10-31 為 103 passing、1 pending,其中 `unit-imgPath` 45 條、其餘各檔合計 58 條[13+4+17+1+23];2026-10-29 為 76 passing、1 pending[`unit-imgPath` 之 `"` 路徑,Windows 無法建檔],加 `unit-imgPath` 21 條;2026-10-25 為 58 passing;2026-10-11 為 41,加 `unit-genNumRefs` 17 條).`test/report.md` 第 140 行標題含正文 `{n}`,`test/WMd2html.test.mjs` 轉換時會多印一行警告(屬實:該 `{n}` 對不上任何圖表名),不影響逐字比對.
- 基準檔重產:`test/reportTrue.html` 僅在依賴升版造成之預期差異時重產;先列預期差異,以腳本逐行驗證差異僅限預期項目,經使用者授權才覆蓋.2026-10-07 重產,差異 3 行(KaTeX CSS 版本、base/strut/sizing 改名).2026-11-09 重產(主控授權,Gitea #112、#113):分兩階段驗證——① report.md 不動、僅 styleDef 增列行內 code 規則(R-CODEFONT-01),輸出差異為單一處純新增 36 行(0 刪除);② report.md 新增 4.1.3、4.1.4 兩節範例後,與修前之總差異為兩處純新增(styleDef 36 行、新增兩節 65 行,0 刪除),其餘 459 行逐字不變.重產指令:以 `test/WMd2html.test.mjs` 相同選項(`imgWidthMax:'500px'`)對 `test/report.md` 呼叫 `WMd2html` 寫至暫存路徑,與現行 `reportTrue.html` 以 `git diff --no-index -U0` 比對,確認僅新增後覆蓋.

## 已知限制

- 瀏覽器端 bundle(`dist/md2html.umd.js`)與下游 bundler 以 src 匯入之路徑無自動化測試,升版時以 Playwright 開啟範例頁驗收.
- dompurify 內嵌於 Node 版 UMD(見 R-BUILD-01).
- style 屬性之定位與溢出可蓋住區塊以外之頁面(見 R-SANITIZE-01,另案處理).
- md2html 與 WMd2html 不對稱(範圍外,未修):隱藏 Footnotes 標題與 li 間距只在 `src/WMd2html.mjs` 處理,瀏覽器端會顯示「Footnotes」標題;WMd2html 以字串取代 `<li>` 加間距,不涵蓋帶屬性之 `<li id="...">`(註腳項目).
- `toolg/gDistRollup.mjs` 之 `getFiles` import 未使用(eslint no-unused-vars,既有).
- `test/genNumForPicAndTab.test.mjs` 以 `./tmp` 為測試暫存(全域規範應為 `test/_tmp/`,既有).
- 2026-12-12 修正輪之範圍外觀察:①預設路徑之 `12*fontSizeScale` 於 `fontSizeScale` 趨近 1e308 時得 `Infinitypt`——**2026-12-14 已修**(R-FONTSCALE-01);②`<textarea>`/`<title>` 文字內之 md 圖於未給 `imgFdLimit` 時照填圖檔路徑或 base64(裁示 ⑤ 不改,未修);③預設警告通道維持 `console.log`(不改 `console.warn`,未修).
- 表格標記(R-TABLE-01、R-CODEFONT-01)之已知限制:①巢狀表只處理外層之邏輯欄與合併;②合併以 `innerHTML` 比對,同字而行內 code 樣式因欄而異者不合併;③超出區段末列之 rowspan 截至區段末列(依 HTML 表格模型,未以瀏覽器實測);④raw html 之 div/span 內之 code 與 th/td 以外以手寫 `style` 設字級之元素內之 code 不在 styleDef 之 code 規則內(見 R-CODEFONT-01 站點表;th/td 者自 2026-12-14 起依 R-TABLE-02 繼承字級);⑤Word 實測僅 Word 16 與 w-html2docx 1.0.49 一組;⑥儲存格內 code 所繼承之字級與行高,不展開 `font` 簡寫,亦不判值是否有效.
- 大量資料之耗時(2026-12-29,mh1837 量測,單一行程、記憶體上限 1 GB;數字只供估算):
  - 圖表交叉引用:`cvItemNum` 逐一圖表名取代全文,耗時約為圖表數與文件長度之積.圖表 1,000／2,000／4,000 個(各有一處引用)為 0.49／1.4／2.6 秒,同長度而無圖表者為 0.12／0.25／0.34 秒;合理規模(1,000 個以內)遠低於 5 秒,故不改.
  - 表格標記:耗時與格數成正比,約為同表無標記時之 1～2 倍.200 欄之表各欄皆列入 `data-merge-v` 者,100／200／400／800 列為 0.9／1.2／2.6／5.9 秒,800 列(160,000 格)用約 785 MB;記憶體多為 jsdom 之節點,更大之表須提高 `--max-old-space-size`.
  - `<a>` 巢狀極深之圖題,於取圖表名時受 `html2str`(html-to-text)之遞迴深度限制而失敗;一般文件不會遇到.

## 破壞性變更紀錄

| 日期 | 變更 | 影響 |
|---|---|---|
| 2027-01-01 | 修正輪(晚於 1.1.97):①`WMd2html` 之相對 `fpOut` 與 `funProcFpOut` 回傳之相對路徑,以呼叫當時之工作目錄為準(R-FPOUT-02);②`funLog` 回傳只有 `then` 之物件者不再啟動(R-FIGREF-01);③`imgConvertToBase64: false` 時,寫入 `src` 之路徑以數字參照逸出(R-ATTR-01) | 逐項之改前、改後與使用端須改者見 README〈Breaking changes after 1.1.97〉;工作目錄於轉換期間不變者,①無影響;③之字面只在路徑含 `&`、`'`、反引號時不同,解析後之 `src` 相同 |
| 2026-12-30 | 修正輪 mh1990(晚於 1.1.96):①新增 `WMd2html.getImgRefs`(R-IMGREF-01 ⑥);②原始 `<img>` 等標籤之引號只在等號後之第一個字元才起值(R-SCAN-01);③含標籤字樣之圖片網址於清洗時保留(R-IMGKEEP-01);④marked 18.4.2 → 18.4.4(R-MARKED-01) | 逐項之改前、改後與使用端須改者見 README〈Breaking changes after 1.1.96〉;②使過去未登記之圖片改為解析與內嵌,其檔不存在者改為 reject.未碰到者輸出逐字不變(新舊對拍見 `sgud/state/state.md`) |
| 2026-12-29 | 修正輪 mh1837(外審發現,晚於 1.1.94):①圖片引用內之 `{title}` 先取代才解析路徑(R-IMGREF-01 ①);②儲存格 `style` 依 CSS 語法拆為各宣告(R-TABLE-01(3)、R-TABLE-02);③尺寸字串之數值部分須有限(R-STYLEOPT-01);④內部佔位符每次轉換隨機產生,未成為 `src` 者還原(R-IMGREF-01 ③④);⑤掃描與表格處理改為線性時間(R-SCAN-01) | 逐項之改前、改後與使用端須改者見 README〈Breaking changes after 1.1.94〉;①檔名本身含 `{title}` 字面之圖檔無法再引用.未碰到者輸出逐字不變(與修前對拍:函數 160 萬組、表格 7,300、儲存格樣式 9,500、整份轉換 276 次,0 差異) |
| 2026-12-28 | 修正輪 md1740(外審發現,晚於 1.1.93):①`WMd2html` 之 reject 一律為 `Error`(R-REJECT-01);②`imgFdLimit` 以全部取代後之最終內容檢查,先於警告(R-IMGFD-01 ⑤);③`WMd2html` 之 `opt` 於入口快照(R-OPTREAD-01);④`fpIn` 與圖片檔跟進符號連結(R-FILELINK-01);⑤`funProcFpOut` 之回傳值一律 await(R-FPOUT-01);⑥`imgWidthMax` 之數字字串須有限(R-STYLEOPT-01);⑦儲存格內 code 繼承實際生效之宣告,寫入之值不帶 `!important`(R-TABLE-01(3)、R-TABLE-02);⑧`data-merge-v` 超出欄數之索引略過(R-TABLE-01(9)) | 逐項之改前、改後與使用端須改者見 README〈Breaking changes after 1.1.93〉;①為介面變更:以字串比對 reject 值者改讀 `err.message`,自有下游(w-md2docx 經 `getErrorMessage` 取訊息,w-web-api 只用 `md2html`)不受影響.未碰到者輸出逐字不變(新舊對拍 5,395 筆 0 差異) |
| 2026-12-14 | 修正輪(主控排程第 1035、1090 f、374、1146 項;使用端回報):①`md2html`、`WMd2html` 皆去除輸入開頭之一個 U+FEFF(R-BOM-01);②`fontSizeScale` 須使最大基數之積為有限數,否則視為無效取預設 1(R-FONTSCALE-01);③`WMd2html` 之 `fpOut` 於轉換之前以 `chkPath(file:true)` 檢查,無效者字串 reject(R-FPOUT-01);④`imgFdLimit` 改以 `rd.strictPath` 讀,含 NUL 者拒收、純空白訊息改為 `must be a non-blank string`(R-IMGFD-01);⑤未標記之表格內 `<code>` 繼承所在 th/td 之 inline `font-size`(R-TABLE-02);⑥README `data-merge-v` 措辭;⑦`fpIn` 不存在之訊息由 `fpIn[<路徑>] does not exist` 改為固定之 `fpIn does not exist`(R-FPOUT-01 末條;主控複審時改) | **輸出變更**:①帶 BOM 之輸入首行標題由 `<p> # …</p>` 變為 `<h1>`;②`fontSizeScale` 大於約 8.98e306 者過去預設字級為 `Infinitypt`,現取倍率 1;⑤手寫 `style` 設 `font-size` 之 th/td 內之 `<code>`(含 `pre code`)改帶該字級,無此寫法之表輸出不變;**行為變更**:③`fpOut` 為 `undefined`/`null`/非字串/空字串/含 NUL/以分隔字元結尾/最末段為 `.` 或 `..`/根者過去於轉換後才失敗(或寫出無結尾分隔字元之檔),現於轉換之前字串 reject(`fpOut` 空而由 `funProcFpOut` 回傳實際路徑者過去可行,現被拒;自有下游 w-md2docx 恆傳非空絕對路徑);④含 NUL 之 `imgFdLimit` 過去通過檢查,現固定訊息 reject,純空白者之訊息改為 `must be a non-blank string`;未涉上列之輸入與輸出逐位相同(`test/WMd2html.test.mjs` 對 `reportTrue.html` 比對通過;與修前對拍 41 案 24 同、17 為上述預期差異、0 非預期) |
| 2026-12-12 | 修正輪(主控排程第 1090 項,裁示 ①②③④⑥;⑤ 不改):①`fontSizeDef`、`fontSizeH1`~`H6`、`fontSizeP`、`fontSizeTab`、`fontSizeCode` 收有限正數(輸出 `n*fontSizeScale+fontSizeUnit`);②`WMd2html` 之 `<title>` 逸出 `& < > " ' \``;③已帶引號之 `fontFamilies` 項不再包第二層;④`md2html`、`WMd2html` 讀 `opt` 改經 `getOptReader`(只讀一般物件之自有屬性,不再走原型鏈;無效鍵取預設並於 `opt.debug` 時提示);⑥未解析引用警告預設只印筆數、原文經 `opt.funLog`(R-STYLEOPT-01、R-TITLE-01、R-OPTREAD-01、R-FIGREF-01) | **輸出變更**:①過去被忽略之數字值(如 `fontSizeH1: 30` 得 `20pt`)自此生效(`30pt`),只有傳數字者受影響;②檔名含上述符號者之 `<title>`(與自訂模板之 `{title}`)由原樣改為數字字元參照,一般檔名不變;③字型項本身為完整引號字串(或逗號分隔之多個)者由 `''…''` 之無效 CSS 改為有效宣告(引號只包一部分者仍包單引號,同修前);**行為變更**:④原型鏈上之選項(`Object.prototype.x`、類別實例之繼承屬性)與非一般物件之 `opt`(類別實例、陣列、函數)不再被讀取——只影響以繼承屬性傳選項者(`imgFdLimit` 之非一般物件拒絕自 2026-12-11 已有);`opt.debug` 對 `linkBlank`、`tableHorizontalAlignmentCenter`、`mergeStyle`、`funWalkTokens`、`htmlTemp`、`imgConvertToBase64`、`funProcFpOut` 之無效值新增提示(輸出不變);⑥預設之 console 訊息不再含 md 原文(只有筆數),須取得原文者傳 `funLog` 讀 `info.names`;`test/report.md` 之 `{n}` 警告之訊息由 `warning: 1 reference(s) match no figure/table name: {n}` 改為不含 `: {n}`;未給選項之其他輸出逐位相同(`test/WMd2html.test.mjs` 對 `reportTrue.html` 比對通過) |
| 2026-11-14 | jsdom 30.1.3 → 31.0.0(R-JSDOM-01;由外部依賴升級原則觸發,使用端無對應 Gitea 編號):canvas 後端、CSS 引擎、HTML 解析非同步三項破壞性變更;`tableHorizontalAlignmentCenter` 改以字串附加 `display: inline-table;`,不再經 `el.style` 賦值 | Node 下限不變(`^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`);本套件未用 canvas、`getComputedStyle`、`runScripts`、`resources`、`readyState`;**行為變更一處**:md 內手寫帶 `style` 之 `<table>` 且啟用置中者,其 style 屬性文字改為使用者所寫之原樣(過去為 jsdom 序列化形態,如 `width: 100%;`、`#666`→`rgb(102, 102, 102)`),宣告語意不變,過去被丟棄之宣告(大寫屬性名、`mso-*`、`filter`、不合法者)現保留;未帶 style 之 table、其他輸出逐字不變(等價比對 md 414 筆之修前修後差異 102 筆中,97 筆僅 `<table style>` 屬性值不同、5 筆為 6000 層巢狀邊界之堆疊雜訊[兩版上限相同],見 R-JSDOM-01);新增依賴 bcp-47、bcp-47-match、parse5-parser-stream,移除 css-tree、@asamuzakjp/*、@csstools/* 等 |
| 2026-11-09 | 表格標記擴充(R-TABLE-01、R-CODEFONT-01;Gitea #112、#113):styleDef 增列行內 code 依所在元素之字級;標記表內 code 繼承儲存格字級行高、`data-style-code`;逐欄樣式於有 rowspan/colspan 之表改依邏輯欄;新增 `data-merge-h`、`data-merge-v`、`data-merge-keep` | 新增屬性,未使用者不受影響;未使用新屬性且無 rowspan/colspan 之表輸出逐位元組不變(差異比對 180 份 + repo 既有 md 6 份,含 code 者僅差 `<code style>`);行為變更三處:①styleDef 多 36 行(`mergeStyle:true` 之 `<style>` 同);②元素以手寫 `style` 設字級者,其內行內 code 於瀏覽器改採該元素種類之 `fontSize*`;③有 rowspan/colspan 之表之逐欄樣式由「該列第 n 個」改為邏輯欄(過去錯欄/漏套者自此正確).下游 w-md2docx/w-html2docx 不需改(轉 docx 實測 13 項皆符) |
| 2026-10-07 | katex 0.16.47 → 0.18.10 | 輸出之 KaTeX 內部 class(base、strut、sizing 等 20 個)加 `katex-` 前綴;styleSrcs 之 KaTeX CSS 改隨安裝版;下游自行載入 KaTeX CSS 或以其內部 class 寫樣式者須同步 |
| 2026-10-07 | jsdom 29.1.1 → 30.1.2 | Node 下限 `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`(Node 端轉換路徑;瀏覽器端不載入 jsdom);程式碼無須改 |
| 2026-10-07 | marked 18.0.10 → 18.1.0 | CommonMark 修正:含底線之自訂標籤以字面顯示、括號不成對之連結目的地不成連結、巢狀連結外層不成連結、硬換行後前導空白去除 |
| 2026-10-11 | 清洗移除 `<style>`(R-SANITIZE-01) | markdown 內容中之 `<style>` 不再出現於輸出(含其 CSS);w-md2docx、w-web-api 與本專案之 md 內容皆無依賴者(grep 實測);一般 markdown 之輸出逐字不變(`test/reportTrue.html` 比對通過) |
| 2026-10-25 | 圖題與有 src 之 `<img>` 同行時圖表名只取圖題文字;輸出可見文字中對不上之 `{…}` 警告(R-FIGREF-01) | 單行寫法(圖題與 `<img src>` 同行)過去靜默不取代之 `{圖名}` 自此取代;不含有 src 之 img 之行取名與修前逐字相同(多行寫法輸出不變,既有測試與 `reportTrue.html` 比對通過);「圖n」只出現在有 src 之 img 屬性內之行不再登記圖表名(仍佔用編號);新增 `console.log` 警告一行(`test/report.md` 之 `{n}` 會觸發),回傳值仍為 'ok';WMd2html 於警告偵測時動態載入 jsdom(本套件既有依賴) |
| 2026-10-29 | 本機圖片引用(R-IMGREF-01):`imgConvertToBase64:false` 時 md 語法圖與原始 `<img>` 一律改寫為以 md 所在資料夾解析之絕對路徑(Windows 反斜線);缺圖兩處兩模式皆 reject 並列全部路徑;base64 模式總量超過 2^27 字元即 reject;原始 `<img>` 行改以 md 所在資料夾解析(不再 cwd 優先);網址圖不處理不 reject | 不保留舊行為(專案原則 14):`false` 之輸出由原 href 變絕對路徑(下游須連帶,w-md2docx 另案);缺圖由「log 後繼續」變 reject;SVG/JPG 於路徑模式保持原檔(Word 內嵌向量/原檔,DPI≠96 之 JPG 顯示尺寸依 96 dpi,主控 2026-10-29 裁定接受);預設 `true` 未超上限者輸出逐字不變;內部改為佔位符流程使圖片不經 DOM(RSS 大幅下降) |
| 2026-10-31 | 原始 `<img>` 之 `src` 解析通用化(R-IMGREF-01,排程第 173 項):`src` 值可為雙引號/單引號/無引號,同一段文字可有任意多個 `<img>`;只處理 `<img>` 標籤(`data-src`、`alt` 內 `src=` 字樣、`<video src>` 等不處理);改於 `walkTokens` 對 html token 處理,程式碼區塊/行內碼內文字不再被當圖片 | 不保留舊行為(專案原則 14):同行多個 `<img src>` 不再丟 `size(s)!==2`;單引號/無引號之本機圖由「保持原值」變「登記並填入」(路徑模式為絕對路徑、base64 模式內嵌,缺檔 reject);`<video src>` 等非 img 標籤之本機檔由「被當圖片(缺檔 reject)」變「保持原值」;程式碼內之 `<img src="…">` 文字由「改寫/reject/佔位符殘留」變「原樣」;只含雙引號且每行一個 `<img src>` 之文件輸出逐字不變(`report.md` 兩模式實測);下游 w-md2docx、w-html2docx 以 `imgConvertToBase64:false` 取得之 html 中單引號/無引號圖自此為絕對路徑(過去為相對路徑,Word 端解析不到由 w-html2docx 之連結檢查報錯) |
