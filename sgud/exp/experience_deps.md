# 累積經驗:依賴升版

本檔為 `experience.md` 之分冊(2026-12-30 起,只搬移),總說明與索引見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依索引找到所在之檔.

## 2026-11-14 jsdom 30.1.3 → 31.0.0 升版(R-JSDOM-01)

- **升 jsdom 先盤 `.style` 賦值站點**:31 之 CSS 引擎重寫後,`el.style.display = …` 會使整串 `style` 屬性由引擎重新序列化,結果與 30.x 不同(`page-break-*`→`break-*`、`-webkit-` 前綴被移除、字型名引號被拿掉、簡寫重排),且 30.x 本就靜默丟棄大寫屬性名、`mso-*`、`filter`、不合法宣告.語意上最要緊的是 `page-break-*`(Word 匯入只認它).整串被序列化之屬性不是契約,改以字串附加自己要加的宣告(`setInlineTable`),輸出即與 DOM 實作無關(jsdom 30.1.3、31.0.0、Chromium 156 皆相同).
- **修前/修後等價比對之作法**:修前環境不動 repo——`./tmp/<夾>/env30/` 內 `npm i --prefix` 另裝舊版 jsdom,再複製 `src`(裸模組 `marked`、`dompurify` 等仍往上解析到 repo 根 `node_modules`,`jsdom` 解析到 `env30/node_modules`);同一份 harness 以 `SRC_DIR` 指向複本或現行 src.語料分組:既有測試輸入、script(行內/外部阻塞式/async/defer/module/document.write)、style(元素與 `style` 屬性 96 種寫法)、大型與畸形、深度階梯、WMd2html 自訂模板 26 型,另直接探測 jsdom 行為(建構子回傳之文件、CSSOM 序列化、選擇器、表格 API、`innerHTML` 序列化、TreeWalker).**先確認決定性**(同版同輸入跑兩次逐位元組相同)才比兩版.輸出差異再以腳本分類(是否僅 `<table style>` 屬性值不同、宣告集合經輕度正規化是否相同),人工只看剩下者.
- **堆疊深度類差異不能憑單次判回歸**:同一個 6000 層輸入在同一行程內因案例順序(JIT 預熱後框架變小)成敗不定,前一輪曾因此誤報「31 才爆堆疊」.須「每次新行程」之階梯探測(30.1.3 與 31.0.0 皆 2200 層過、2300 層敗,失敗點在 parse5 `serializeElement` 遞迴),且各層重複 3 次.
- **jsdom 31 之「HTML 解析改非同步」對本套件無影響**:未設 `runScripts`/`resources` 時 script 不載入不執行,`new JSDOM(html)` 回傳即完整(外部阻塞式 script、async/defer/module、`document.write`、link、`@import`、iframe 皆實測);只有 `readyState` 由 `loading` 變 `interactive`(本套件不讀).
- DOMPurify 會去除屬性值頭尾空白,測試對 `style` 屬性之預期須以清洗後為準(`width:100%; ` 輸出為 `width:100%;`).
- 瀏覽器端驗證不跑 `toolg/gDistRollup.mjs`(會清 `./dist`):另寫暫存腳本呼叫 `w-package-tools` 之 `rollupFile`,`fdTar` 指到 `./tmp/<夾>/`,再以 w-playwright 之 `launchChromium`(無頭)載入 UMD 實跑;`import` 其 src 須用 `pathToFileURL`(Windows 絕對路徑)。

## 2026-11-09 katex 0.19.1 複評(strict 與 peer)

- 升版前以隔離複本看執行期相容,不動本套件:`./tmp/<名>/` 放 `src`、`test` 複本與 `node_modules/katex`(新版)、`node_modules/marked-katex-extension`(複本),其餘依賴由 `./tmp` 之上層 `node_modules` 解析;mocha 直接指向複本之 test.注意擴充套件須一併複製,否則它仍 import 到本套件之舊 katex,等於沒測.
- 同一份 `package.json` 之三種解析結果不同,判斷「能否升」須三種都看:①有鎖檔之 `npm install` 對 peer 衝突只警告(`ERESOLVE overriding peer dependency`)並寫入違規鎖檔;②之後再 `npm install` 或無鎖檔即 ERESOLVE;③消費端(`npm pack` 探測包再 `npm install --package-lock-only`)不報錯,但把新版 katex 巢狀於本套件下、頂層提升舊版給擴充套件,造成版本分裂.
- 把套件選項當契約者,以 `strict` 變異驗證測試之靈敏度:`'error'` 令中文公式與字型外符號之公式轉 `.katex-error`;只對 `symbolNotInFont` 回 `'error'` 之函式在 0.19.1 才生效(0.18.10 該錯誤碼不經 strict),可用來證明版本間行為差異.
- 中文公式於 Node 端會印 KaTeX 之 `console.warn`(math 內中文、字型外符號);測試以暫時替換 `console.warn` 吞掉(`finally` 還原),不斷言警告文字(依版本而異).

## 2026-10-07 依賴升版(dompurify、highlight.js、jsdom、katex、marked、marked-katex-extension、wsemi)

### 升版判斷

- ncu 之建議不可直接照升:先查擴充套件之 peerDependencies(`npm view marked-katex-extension peerDependencies`),再於專案複本以 `npm install --package-lock-only` 驗證能否解析.本次 katex `^0.19.0` 即因 marked-katex-extension 5.1.13 之 peer `katex <0.19` 而 ERESOLVE.
- npm 解析範圍時會避開 deprecated 版本(`^0.18.2` 解析為 0.18.10,而非 deprecated 之 0.18.11);但 lockfile 內已存在且滿足範圍之版本會被保留.驗證解析須從原始 lockfile 或無 lockfile 起算,不可沿用已被試驗污染之 lockfile.
- 0.x 套件之 minor 等同 major(katex 0.17、0.18、0.19 皆有 BREAKING),patch 也可能偷渡破壞性變更(katex 0.18.11 因此被官方 deprecate,其內容後來以 0.19.0 重發).
- 判斷兩版是否實質相同:`npm pack <pkg>@<a> <pkg>@<b>` 解壓後,去除版本字串再 diff dist.本次證實 katex 0.19.0 與 0.18.11 之程式與 CSS 相同.
- 現行 caret 宣告於全新安裝時本就會取得新版(如 marked `^18.0.6` 會裝到 18.1.0),本機 lockfile 會遮蔽此事;評估行為差異以全新解析為準.
- jsdom 之破壞性變更多為 Node 下限;本專案 DOM 用法不受 API 影響,真正要查的是 Node 端轉換之部署環境版本(jsdom 30 須 `^22.22.2 || ^24.15.0 || >=26.0.0`).
- 套件輸出 HTML 又引用 CDN CSS 者,升版時必查 CSS 與 class 是否同步;逐字比對測試只會顯示 class 差異,看不出畫面跑版,須以真瀏覽器量測確認.

### 變更日誌與漏洞來源

- jsdom 倉庫已無 Changelog.md,改用 GitHub Releases API(`https://api.github.com/repos/jsdom/jsdom/releases`);KaTeX 用 raw `CHANGELOG.md`;marked、dompurify、marked-katex-extension 用各自之 releases API.
- `npm audit --omit=dev` 只看 runtime 樹,可直接看出升版清掉哪些 advisory(本次清掉 katex、dompurify、經 jsdom 之 undici 7、經 jsdom→css-tree 之 source-map-js).
- transitive 漏洞之修正版若仍在上游宣告範圍內(source-map-js 1.2.2 落在 css-tree `^1.2.1`),`npm update <pkg>` 刷新 lockfile 即可,不必改 package.json.

### 驗證手法

- 於 `./tmp/` 建專案複本實裝新版(複製 src、test、toolg、package.json、package-lock.json 後 `npm install --prefix <dir>`),不動本體;`npm test --prefix <dir>` 之 cwd 即為該目錄.
- 打包驗證不動專案 dist:複製 src、toolg、babel.config.js、package.json 至 `./tmp/build-check/`,以 `process.chdir` 後動態 import `toolg/gDistRollup.mjs`;模組解析會往上找到專案根之 node_modules.
- `test/reportTrue.html` 逐字比對失敗時,逐行再以標籤切 token 列出差異,以正規化(去 `katex-` 前綴、換版號)證明差異僅限預期項目後才重產.
- 新裝套件後第一次跑測試可能極慢(本次首條 14 秒,平常 1.6 秒),屬冷啟動;以專用量測腳本重複量測後再下結論,不要當成效能退化.
- KaTeX 渲染是否正確用真瀏覽器量:上標 `.msupsub .mtight` 之 fontSize 應為本文之 0.7 倍,`.katex-base` 之 display 應為 inline-block.跨來源樣式表讀 `cssRules` 會 SecurityError,改量套用效果(`.katex` 之 fontFamily 含 KaTeX_Main).
- Playwright 不在本專案依賴內:可以 `pathToFileURL` 動態 import 本機另一自有套件(w-screenctl)之 `node_modules/playwright/index.mjs`(1.63.0),chromium 已在 Playwright 之使用者層級瀏覽器資料夾.
- 取已安裝版本:dompurify 之 exports 未開放 package.json(require 會 ERR_PACKAGE_PATH_NOT_EXPORTED),改以 fs 讀 `node_modules/dompurify/package.json`;katex 之 exports 有 `./*`,可 `require('katex/package.json')`.
- 下游 bundler 相容性:以 acorn 對各套件 ESM 入口逐一嘗試 ecmaVersion,比較新舊版所需最低語法版本(本次皆未提高).
- 本 shell 之 `rg` 為環境提供之別名,寫進文件之盤點指令改用 `git grep --untracked`.

### 下游與周邊

- 以 src 匯入 md2html 之下游:使用端之 Vue 元件、w-web-api `src/components/MdPanel.vue`(只用 `res.html`,不載 styleSrcs);Node 端轉換(會載入 jsdom):w-md2docx、使用端之轉 docx 腳本.兄弟套件 w-html2docx、w-md2docx、w-web-api 之原始碼無 KaTeX 內部 class 選擇器.
- w-web-api 之 spec 依賴 md2html「會剝 onerror / javascript: / <script>」之保證,已由 `test/unit-md2html-deps.test.mjs` 鎖住.
- `<docx_br>` 為已廢止語法(見 sgud/rule/rulebook.md R-SYNTAX-01),舊內容若殘留,marked 18.1.0 起會以字面文字顯示.
- `test/reportTrue.html` 本即混用換行,git 之 LF/CRLF 警告為既有且無害(blob 已含 CRLF,checkout 不轉換).
