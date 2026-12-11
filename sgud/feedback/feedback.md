# 回饋

任務中發現之自有套件、全域技能、全域設定之調整與抽提提案;只增不改,處置結果另記一列.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-11-14 | 全域技能 | update-pks(或 role-coder-for-validate) | 升相依主版後之「修前/修後等價比對」宜有固定作法:①修前環境不動 repo,於 `./tmp/<夾>/env-old/` 以 `npm i --prefix` 另裝舊版並複製 src;②同一輸入先各跑兩次確認決定性,再比兩版;③輸出差異以腳本分類(是否僅某一屬性不同、經輕度正規化是否相同),人工只看剩餘者;④堆疊/深度類差異以「每次新行程」階梯探測判定,不憑同行程內單次成敗(JIT 預熱使邊界成敗不定,曾造成前一輪誤報);⑤被依賴套件之序列化結果若直接成為輸出(如 DOM 之 `el.style` 賦值後之 `style` 屬性),升版時盤點全部賦值站點 | `sgud/exp/experience.md` 2026-11-14;`sgud/rule/rulebook.md` R-JSDOM-01 驗證紀錄(573 輸入、深度階梯 30.1.3 與 31.0.0 皆 2200 過、2300 敗) |
| 2026-11-14 | 自有套件 | w-fetch-web | 升 jsdom 31 時,`src/parseArticle.mjs` 交 Readability 之文件含 CSS 引擎重寫之影響:本套件實測 31 對 `style` 屬性之解析與序列化有差異(大寫屬性名如 `DISPLAY:NONE` 30.x 不認、31 認;`el.style` 賦值後整串重新序列化;簡寫與值正規化不同),Readability 之可見性判斷讀 `style` 者可能因而改變抽取結果;建議以含 `style="DISPLAY:NONE"`、`display: none !important` 等樣本做修前/修後比對.另:預設選項(未設 `runScripts`/`resources`)下 `new JSDOM(html)` 回傳即完整解析(含外部阻塞式 script、async/defer/module、`document.write` 8 型實測),主控調研報告所列「部分解析」風險於預設選項下不成立 | `sgud/rule/rulebook.md` R-JSDOM-01 驗證紀錄;`test/unit-md2html-jsdom.test.mjs` 之「(4)預設選項…」案;探測 P2(`style` 屬性)30.1.3 與 31.0.0 之輸出差異 23 項(探測 133 項中 P1 14 項為 `readyState`、P2 23 項為 `style`) |
| 2026-11-09 | 全域技能 | update-pks | 升相依套件(尤其 0.x 之 peer 受限者)前,宜納入「peer 衝突三面向驗證」:①無鎖檔解析;②鎖檔被改後再次解析;③以 `npm pack` 探測包模擬消費端安裝(檢查是否巢狀出第二份被依賴套件).有鎖檔之 `npm install` 對 peer 衝突只警告而成功,易被誤判為「可升」,且會把違規寫入鎖檔 | `sgud/rule/rulebook.md` R-DEP-01 複評(2026-11-09);katex `^0.19.1` 於 npm 12.1.0 之實測:有鎖檔第一次成功、其後與無鎖檔皆 ERESOLVE,消費端不報錯但版本分裂 |
| 2026-12-11 | 自有套件 | w-md2html(本套件) | md 語法圖之 alt、title 未逸出即寫入屬性,可由 md 注入任意 HTML(清洗後之標籤仍保留);`<textarea>`、`<title>` 元素內之 md 圖,其佔位符於寫入階段仍讀檔並把內容寫入輸出. 兩者皆為既有行為,本輪未改(改了會改變未給 `imgFdLimit` 時之輸出);建議另排一輪修 | `test/unit-imgFdLimit.test.mjs`「md圖title注入」「md圖alt注入」「行內<textarea>內之md圖」三案之輸入 |
| 2026-12-11 | 自有套件 | w-md2html(本套件) | `opt.imgFdLimit` 只管圖片引用(`img` 之 `src`);`srcset`、`video`/`audio` 之 `src`、`video poster`、`table`/`td` 之 `background`、`input type="image"`、SVG `image href`、`style` 之 `url()` 等仍留在輸出. 若使用端要防的是「開啟輸出時對外連線」,建議評估給了 `imgFdLimit` 時一併處理上列寫法(是否為 Word 所載入未驗) | 本輪探測:`md2html` 清洗後逐一檢查 43 種寫法,其中另有 `track`、`feImage`、`rect fill=url()`、`form action`、`area href`、`blockquote cite` 之參照亦留在輸出 |
| 2026-12-11 | 自有套件 | w-md2html(本套件) | 處置(承接「md 語法圖之 alt、title 未逸出」列之前半):屬性值之 `"` 已逸出(alt、title、網址、`style`),不論是否給 `imgFdLimit`;後半(`<textarea>`、`<title>` 內之 md 圖於未限定時仍讀檔)依裁示本輪不改 | `test/md2html.test.mjs` 〈md2html 圖片之屬性值逸出〉6 條 |
| 2026-12-11 | 自有套件 | w-md2html(本套件) | 處置(承接「`opt.imgFdLimit` 只管圖片引用」列):已依裁示改為預設拒絕——給了本選項時 `<img>` 之 `src` 以外之可載入資源參照只收 `data:`/`#`/空值 | `test/unit-imgFdLimit.test.mjs` 〈給了imgFdLimit: <img>之src以外可載入資源之參照〉 |
| 2026-12-11 | 自有套件 | w-md2html(本套件) | 樣式類選項值寫入 `<style>` 與 `style` 屬性前未檢查格式 | R-STYLEOPT-01 |
| 2026-12-11 | 自有套件 | w-md2html(本套件) | 處置(承接「樣式類選項值寫入 `<style>`」列):已修——各鍵限定格式,給了而不合者取預設 | `test/unit-styleOpt.test.mjs` |
| 2026-12-11 | 自有套件 | w-md2html(本套件) | `fontFamilies` 之項目本身帶引號者會再包一層引號,產生無效之 `font-family` 宣告(既有行為,本輪合格值輸出不得改變故未改);建議另排一輪:已帶引號者不再包 | 讀 `src/md2html.mjs` 之 `fontFamilies` 組字串處 |
| 2026-12-11 | 自有套件 | w-md2html(本套件) | `WMd2html` 之 `<title>` 取自來源檔名,寫入模板前未做 HTML 逸出(不屬選項值,本輪範圍外) | 讀 `src/WMd2html.mjs` 之 `title` 組入處 |
| 2026-12-11 | 全域技能 | role-coder-for-validate | 以正規表示式模擬他方語言斷詞(CSS、HTML 屬性)之安全檢查,宜明列對抗案例後才算驗過:該語言認定之空白(與 JS `\s` 之差異)、跳脫出之語法字元(引號、右括號)、引號內之語法字元、分組是否巢狀. 僅有一般案例時,測試與變異皆綠仍漏 | 本輪四類繞過皆在首版測試全綠後以逐項探測找到;`test/unit-imgFdLimit.test.mjs` 之 url() 空白、跳脫、引號內右括號、srcset 括號各案 |
| 2026-12-11 | 全域技能 | role-coder-for-test(主控之變異工具) | 逾時判定之探測期限預設 10 秒,短於單一測試檔時長時(本套件約 20 秒),同步懸置會被標為非同步逾時而列為未判定. 建議探測期限依基線時長放大,或於清單註明「探測期限短於基線時長」 | 本輪一個迴圈條件取反之變異首跑標 async,以較長探測期限重跑判為同步懸置 |
| 2026-12-11 | 全域技能 | role-coder-for-test(主控之變異工具) | 存活清單檔頭之補案指引只寫 `--rerun <本輸出夾> --ids`,未寫明另需新的 `--out`;沿用同一輸出夾即以「輸出夾非空」離開碼 1. 建議指引補上 `--out <新夾>`,或 `--rerun` 時自動另開子夾 | 本輪第一次重跑以同一夾為 `--out`,2 秒即敗 |
| 2026-12-11 | 全域技能 | dispatch-opencode | 以條目表走遞補層時,技能未載 `dispatchAiFallback(prompt, opt)` 之引數順序(提示詞在前;dispatch-codex 技能有載). 建議於「條目表」節附一行呼叫範例 | 本輪寫成 (providers, prompt) 而得 `errorType: 'params'`「prompt must be a non-empty string」 |
