# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.

## 2026-12-30 修正輪 mh1990(列出圖片引用、標籤內引號、data: SVG、marked 18.4.4;主控派工)

- **標籤之結尾用自右而左之表求得**:引號是否起值取決於它是不是等號後之第一個字元,逐標籤向右掃描時,未閉合之標籤會各自重掃到字串結尾而成平方.改為對每個位置各記「在名稱內、屬性之間、等號之後、值內」時之結尾,由右向左一次算完.
- **列圖與轉檔要共用到「清洗之後」才算數**:只共用解析器設定不夠,何者會被清洗移除(`javascript:`、`file:`)、`<template>` 內者是否仍要求存在,都是清洗後之輸出決定.對照基準取轉檔之實際輸出或缺圖清單,不取列圖自己之結果.
- **圖片網址消失之原因在清洗器之屬性值檢查**:DOMPurify 之 `SAFE_FOR_XML` 見值內有 `</title` 等字樣即移除屬性.在其 `uponSanitizeAttribute` 掛鉤改寫值,清洗仍以改寫後之值判定,不必放寬任何設定;瀏覽器內清洗器與頁面共用,掛鉤用完即移除.
- **瀏覽器版之大小要在加入一個 import 後即量**:一個編碼函數(wsemi `u8arr2b64`)連同其相依使發布檔多 51 KB,改用平台之 `btoa` 後只多 0.7 KB.
- **相依之修正可能因本套件之擴充而不生效**:marked 18.4.4 之兩項修正,在註冊了區塊或行內擴充後結果與舊版相同,另有一項差異只在有擴充時出現.查明之法:對 marked 註冊一個永不命中之擴充,看結果是否改變.
- **以預載模組收錄測試輸入時**,收錄器不得自行讀取引數:`readFileSync(1)` 會等標準輸入輸出而使測試停住;多讀一次選項會使「getter 只讀一次」之案轉紅.收錄用之執行只取輸入,通過與否另以不帶收錄器之執行為準.
- **同一行程先後跑新舊兩版時**,「相同警告只輸出一次」之提示只有先跑者會有,對拍須排除或反序重跑.
- **改掃描規則後,以舊規則造情境之既有案會默默變弱而照樣全綠**:`unit-imgFdLimit` 一案以不成對之引號使引用落在屬性值內,新規則下已不再走到該處,斷言仍成立.由機械變異之存活列才發現;改規則時應把匯入該函數之既有案逐一確認仍走到原處.
- **機械變異之測試檔須含全部會走到改動處者**:首輪漏選 `unit-imgFdLimit` 等檔,32 項存活中有 11 項只是既有案沒被選到,多花一輪重跑.
- **對拍與排測試鎖不可同時進行**:測試鎖須待整機 CPU 降到門檻以下才放行,自己之 4 路對拍即足以使自己之測試一直排不到.

## 2026-12-29 修正輪 mh1837(外審發現:圖片引用內之 `{title}`、佔位符、宣告之拆法、尺寸之有限數、耗時;主控派工)

- **先取代再判定,會連帶改變「這是不是檔案路徑」之判定**:把 `{title}` 提前取代後,來源檔名以 `#` 起首者(`#k.md`)之 `{title}.png` 變成錨點而不再登記,輸出斷圖而不報缺圖.判定種類要看作者所寫之引用,取代只用於取得路徑.
- **外審所稱之「平方」要逐級量,可能更嚴重**:每級加倍看倍率,約 4 倍為平方、約 8 倍為三次方;另有一處是輸入多 16 個單位就慢千倍之指數成長.只讀樣式會低估,由小到大量、超過 5 秒即停,才不會把行程卡死.
- **一處樣式平方,先盤點全部帶量詞之樣式再動手**:外審只指出兩處,同形另有三處(`srcset` 之尾端逗號、大括號、欄索引清單);只修被指出者,換一種輸入仍慢.
- **把正規表示式改成掃描函數,要以原樣式為基準大量對拍**:回溯會接受直覺想不到之切法(標籤名逐字縮短、註解之結尾取後面某一個).以只含語法字元之短字串隨機產生,30 萬組約數秒,命中率要印出來;先植入一個差異確認驗得出來.
- **耗時類測試之門檻**:掃描類修前修後差數十倍以上,用固定 5 秒即可;表格類差距小,改與「同一表格不帶標記」相比,並用欄數多而列數少之表使差距放大,才不受整機負載影響.
- **隨機樣式之值要先排除本套件不判定者**:對 `getComputedStyle` 對拍時,產生器若含無效值(`font-size:abc`),不符之案其實是刻意之界限.另外 md 內之 html 區塊遇空白行即結束,隨機樣式含連續換行會把表格切斷.
- **找「內部字串外洩到輸出」要刻意產生引號錯位之標籤**:一般之隨機 md 跑再多組也是 0;修前版要先跑出不為 0 之組數,修後之 0 才有意義.
- **記憶體上限下之長時對拍**:連續轉換數千份時行程用量逾 1 GB,加 `--max-old-space-size=450` 後同一批可跑完,是回收較晚而不是洩漏;判斷前先以較小之堆積重跑.
- **掃描迴圈之變異多為無窮迴圈,且邊跑邊加長輸出字串**:機械變異首跑時測試行程一秒內逾 1 GB,用到工具之預設上限 4 GB 才被終止.作法:測試傳入計次之字串(繼承 `String`,覆寫 `charCodeAt`、`indexOf`,次數逾長度之固定倍數即拋錯),1 毫秒內轉紅,不必改 `src`;只以索引 `s[i]` 取字元之迴圈計不到.跑變異一開始就給 `--mem-max 1536`.
- **`vm` 之 `timeout` 不能保證中止同步迴圈**(Node 26 實測):單純計數與只含 `indexOf` 之迴圈可中止,迴圈內有 `startsWith` 者中止不了.計次也計不到者只能由外部逾時終止,以「既有案走到該處」為證.

## 2026-12-28 修正輪 md1740(外審發現:檢查時機、選項快照、符號連結、reject 之形式、表格標記;主控派工)

- **限制類檢查須排在全部改寫之後,並讓結構擋住日後之新增**:只把檢查往後移一行,下次加取代時又會排到檢查之後.本輪把全部取代收進單一函數(`cvOut`),檢查只看其輸出,輸出再原樣接入模板;新取代寫進 `cvOut` 即自動在檢查之前.模板與內容分段處理,同一段文字只取代一次,否則檔名含 `{title}` 字面者會被取代兩次而改變既有輸出.
- **改「檔案存在」之判定方式會打到別檔之替身**:入口由 lstat 改為 stat 後,`unit-WMd2html-out` 只替換 `fs.lstatSync` 之 9 案轉紅(名稱含 `< > "` 之檔在 Windows 建不出,靠替身).替身應同時涵蓋 lstat 與 stat.
- **放行前後兩道檢查對同一路徑須用同一種連結語意**:一道跟進、一道不跟進,就會先放行再報不存在;修其一時要連同下一個使用該路徑之相依(w-image-proc 之 `proc` 亦以 lstat 判定)一起看,否則錯誤只是往後移.
- **「要不要關閉資源」先量再改**:jsdom 之 window 在預設選項下不呼叫 `close()` 也會被回收(200 次轉換之堆積、RSS、存活 window 數皆無差異,R-JSDOM-01).量測要跑到數量穩定(第 50 次之後),只看前 10 次會以為在累積.
- **新舊對拍之記憶體**:同一行程連續建立大量 jsdom 文件時,同步迴圈不讓 GC 有機會收 window,約 1,000 份輸入 × 5 種模式即逾 1 GB.作法:輸入長度設上限、RSS 逾門檻即 `gc()`(`--expose-gc`)並讓出事件迴圈、分 6 片各開行程.
- **入口快照之測試要驗「何時讀」,不只驗「值對」**:以 getter 記錄讀取次序與時點,斷言呼叫返回時已全部讀畢;只驗輸出者,換成晚讀之寫法仍可能因時序湊巧而綠.陣列值另驗其內容(改寫陣列項目不影響),只存參照不算快照.
- **機械變異遇「反覆加長字串直到不重複」之迴圈**:條件反相後為不讓出事件迴圈之無窮迴圈,單案逾時攔不住,行程用到工具之記憶體上限(預設 4 GB)才被終止.重跑時給 `--mem-max 2048`(給 1024 時,單一行程模式之基準自身用到 1,057 MB 即被中止);判定附一支小腳本,把同一變異加上迴圈上限,證明一般輸入即跑滿上限.
- **改到既有函數呼叫之同一列,該列原有之測試缺口會一併現形**:本輪只加 `await`,機械變異卻指出傳入 `funProcFpOut` 之 `pretitle` 從未被斷言;補案比辯稱「非本輪改動」省事.
- **CSS 宣告之取捨**:「同名取最後者」只在沒有 `!important` 且值有效時成立;繼承宣告時至少處理 `!important` 與空值兩種.**繼承取的是生效之值,`!important` 不可一起帶過去**:本輪首版只改取捨、照原樣寫入,使「儲存格 `9pt !important; 14pt`、code 自帶 6pt」由 6pt 生效變成 9pt 生效;當時之測試只比寫出之字串而全綠,新舊對拍之語料也沒有這種組合.凡涉及宣告先後者,測試須以 CSS 引擎取實際生效之值,並含「另一方自帶同名宣告」之案;另跑「儲存格 × code × 表格標記」之矩陣,同時比改前、改後與獨立算出之應有值,才看得出「改前對而改後錯」者.其他無效值(如 `font-size:abc`)刻意不判,避免重做 CSS 語法檢查.

## 2026-12-11 限定圖片來源資料夾 `opt.imgFdLimit`(R-IMGFD-01;主控派工)

- **限制類之檢查須對「輸出」做,不能只對登記點做**:只在 `walkTokens`/`cvPicRef` 判定時,下列寫法照樣進入輸出——`<image src>`(html 解析器視為 `<img>`)、md 圖之 alt/title 內注入之標籤、`<kbd>`/`<code>` 行內 raw 文字、`<!-->` 與 `--!>` 之後、`<template>` 內容(`querySelectorAll` 不進入,須另走訪 `template.content`).反向亦有漏:`file:`、`javascript:` 之 src 被 DOMPurify 靜默移除,輸出看不到,須於登記時給佔位符使其現形.兩段合用才不漏.
- 佔位符落於 `<textarea>`、`<title>` 之文字內時不是 DOM 元素,須以字串計數(`src="佔位符N"`),不能只查 DOM.
- **只以字串判定的拒絕要放在任何 fs 呼叫之前**:`\\` 起首(UNC、裝置命名空間)與其他磁碟之路徑一旦 `realpath`/`stat` 即可能對分享發出連線;測試以包裝 `fs` 之呼叫紀錄驗「不存取該路徑」,不靠讀碼.
- 「未給時行為不變」以改前原始碼(`git archive HEAD src` 解至 `./tmp/`)與現行對拍整個輸出樹與訊息;對拍工具先以「多一檔、少一檔、改一數字」驗過——只改 `fpOut` 之變異抓不到 `funProcFpOut` 另寫他處之情形,變異須作用於輸出資料夾全部檔.
- `mutcheck` 於原檔就地變異:執行中不可讀 `src` 當定稿(會讀到變異版;多行引數被換成 `undefined` 時行號亦位移),改讀其 `orig/` 或審查副本;探測腳本亦匯入開跑前複製之副本.
- **擴及「全部可載入資源之參照」時,清單由清洗器之允許屬性反推**(DOMPurify 之 `DEFAULT_ALLOWED_ATTR` = html、svg、mathMl、xml 四陣列),比逐一舉元素完整:CSS 值不只 `style` 屬性,SVG 呈現屬性(`fill`、`filter`、`mask`、`marker-*` 等)與 `animateColor` 之 `values`/`by` 亦可含 `url()`.
- DOMPurify 對 `srcset` 之值以 `data:` 起首者整個移除(`data:` 只在 `src`/`href`/`xlink:href` 放行),測 `srcset` 解析器之案要以 `#a` 當首個候選,否則斷言根本走不到解析器而照樣 resolve.
- **屬性值注入只需逸出 `"`**:md 內之字元參照(`&amp;`)原由瀏覽器解碼,另逸出 `&` 會雙重逸出.改前 `![a](x.png 'say "hi"')` 之 title 亦被截斷,修注入同時修正既有合法寫法.
- **以正規式判 CSS／srcset 的繞過都出在「和瀏覽器的切詞不一致」**(2026-12-11 自查,四類皆實測放行過,而當時之首版 168 案全綠):①JS 之 `\s` 含不換行空白、全形空白,CSS 空白只有 tab/LF/FF/CR/半形空格;②先把跳脫還原成明文再判,跳脫出來的引號與 `)` 就變成語法;③`url(' )…')` 引號內之 `)` 被當結束;④`srcset` 描述子之括號 HTML 不巢狀,用深度計數會吞掉後面的候選.寫這類判定時逐一對規格之切詞狀態機,測資放「規格上不算分隔／不算空白／不算結束」之字元.
- 〔2026-12-28 起全部字串取代皆在檢查之前,見上節第 1 條〕`<li>` 之字串取代(加帶引號之 `style`)仍靠序列化器把屬性值內之 `<` 寫成 `&lt;`(parse5 8)而不動到屬性值,非本套件自身保證,故以測試釘住;改後處理或降版 jsdom 時留意.

## 2026-12-11 樣式類選項值之格式限制(R-STYLEOPT-01;主控派工)

- **清洗之後才加入之內容,不受清洗保護**:`styleDef` 與圖片 `style` 由選項值組出,清洗(含移除 `<style>`)管不到;盤點注入面要從「寫入輸出之全部來源」列,不只看 md.
- **給既有鍵加格式限制時,先列「原為合法而現改用預設者」**(`calc()`、CSS Color 4、含 `.` 之字型名),寫進 README 並交裁示;合格值之輸出以改前版對拍驗不變.
- 合格值之對拍須讓各組選項之輸出彼此相異,否則 0 差異不代表有走到(以相異組數作自檢).
- 改變既有行為後,前提改變之舊測試要改寫其前提(如以選項值把大括號帶進 `<style>` 之案,改以自訂模板帶入),不是只改預期值.
- 提示訊息之測試只核鍵名與「取用之預設」時,「要求之格式」整段變成 `undefined` 仍全綠(變異測試存活多數屬此);訊息之每一組成段各要有斷言,拒收之每條分支(型別不對、項目不合)各要有案.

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

## 2026-10-10 評估下游之 `建議w-md2docx擴充.md`(圖名表名與圖表同頁)

- 下游 docx 之分頁保護在 w-md2docx `src/docxToc.mjs` 之 `prepDocxToc`(keepLines、keepWithObject,1.0.12 起,僅於 toc 開啟且文件有標題時套用);圖名表名以段首「標籤＋編號＋空白」判斷,圖表與其名須相鄰(之間只容空白或書籤).
- w-md2html 之 `<div data-for="br"></div>` 經 w-html2docx 移除零寬佔位後成為真正之空段落(`srcPython/htmlToDocx.py` 移除 U+200B 段);若夾在圖表與圖表名之間,w-md2docx 會判為不相鄰而不套保護.
- 表名之「與下段同頁」來自 md 作者手寫之 `page-break-after:avoid`(經 Word 匯入轉為 keepNext),w-md2html 與 w-html2docx 皆未自動加;圖片段無任何保護.
- w-html2docx 轉檔器之圖片最大高度預留圖名空間為版心高之 0.937 倍(`htmlToDocx.py`),另以 `imgRatioHeightMax` 縮放.
- 對標:pandoc 預設 docx 樣式(`https://raw.githubusercontent.com/jgm/pandoc/main/data/docx/word/styles.xml`)之「Table Caption」與「Captioned Figure」皆帶 keepNext、「Image Caption」不帶,隨樣式一律套用、與目錄無關.
- w-md2docx 所附樣板 `src/templates/temp_tpc.docx` 之 heading 1~9 樣式皆帶 keepNext、皆不帶 keepLines(2026-10-10 實測);曾憑印象以為兩者皆有,寫進文件前須實測.
- 本套件無須配合修改:分頁屬性屬 docx 層,由 w-md2docx 以純 XML 處理即可,不在 HTML 層重複實作圖表名之辨識規則.

## 2026-10-11 清洗移除使用者內容中之 `<style>`(下游使用端之 `建議w-md2html修正.md`)

- DOMPurify 預設允許 `<style>` 且不檢查其中之 CSS;md2html 輸出外包 `<div class="md">`,故即使 `<style>` 在 markdown 開頭也不會被解析器移到 head 而保留,置入頁面後作用於整頁.`FORBID_TAGS: ['style']` 移除元素後,其內容依預設 `FORBID_CONTENTS`(含 style,`purify.es.mjs` 之 `DEFAULT_FORBID_CONTENTS`)一併捨棄,不會外漏為文字.
- 外層 `contain:layout` 只讓區塊成為 fixed 子元素之定位基準,不裁切:style 屬性之 `position:fixed` 遮罩仍會蓋住區塊右方與下方之其他區塊;`contain: layout paint` 才裁切.w-web-api `MdPanel.vue` 以 `.md >>> .md { contain: none !important }` 解除外層 containment,該處遮罩可蓋滿視窗(見 sgud/rule/rulebook.md R-SANITIZE-01).
- 寫斷言時注意套件自身之 styleDef 含 `background: #eee` 等(冒號後有空白),比對使用者 CSS 須用完整字串(如 `background:red`),不可只比 `background`.
- 確認修法是否進入打包產物:bundle 壓縮後為單行,`grep -c` 計行數無意義,改搜具體設定字串(如 `FORBID_TAGS:["style"]`).
- 修正前後之瀏覽器對照:以專案根之範例頁(載入尚未重建之 `dist`)為修正前、以 `./tmp/build-check` 新打包者為修正後,同一腳本各跑一次.
- 以 sed 對 CRLF 原始檔產生複本會轉為 LF,`diff` 顯示全檔不同;比對語意差異用 `diff --strip-trailing-cr`.

## 2026-10-24~25 圖題與 `<img>` 同行時內文 `{圖名}` 不取代(下游使用端之 `建議w-md2html修正.md`)

- 成因:`cvItemNum` 逐行以 wsemi `html2str`(底層 html-to-text)取整行純文字當圖表名;html-to-text 把 `<img>` 轉為「alt [src]」文字(`formatImage`:無 src 只輸出 alt),單行寫法的圖名因而夾帶 `[pics/a.png]`.重現不必起服務:`WMd2html` 吃 md 檔路徑,一份含單行/多行圖區塊與 `{圖名}` 內文的 md,`imgConvertToBase64:false` 仍會跑 `cvPicB64`(逐行 `src="` 就讀檔,不存在即丟錯),故夾具須備真圖檔(1x1 png 即可);要避開讀檔就用 `src=x`(不帶雙引號).
- 修法擁有者:`html2str` 是通用函式、其對 `<img>` 之行為屬設計,不改 wsemi;「圖題文字」之語意屬本套件,故在 `WMd2html` 取名前先移除**有 src 且非空**之 `<img>`.**守則:修 bug 的範圍限定在「修前必定出錯」那一類輸入,其餘路徑要能證明與修前逐字相同**.先前試過的每一項「順手清理」都被外審抓到會改變修前已可解析之輸出:`html2str` 後 `slice` 到「圖n」位置(丟掉 `補充：圖n 名` 之前綴、多區塊名 `{前文⏎ 甲}`)、一併移除 svg(圖名在 svg 內)、移除無 src 或 src 為空之 img(`<img alt="圖n 甲" src=''>` 之 alt 本是圖題文字)、一律清除空連結(原本就空之連結要保留其 href 文字).證明「逐字相同」有兩招:程式上讓沒有移除任何 img 的行走同一條路徑(`rm` 旗標);另以差異對照腳本把修前複本與現行 src 對同一份 md 轉換、整份輸出 html 逐字比對(`diff-old-new.mjs`,21 種寫法).
- 取名細節(皆來自外審):①不能用 `/<img\b[^>]*>/` 或 `/\ssrc\s*=/.test(整個標籤)`——屬性值可含 `>`、alt 值內可含「 src=」、其他標籤屬性值或註解內可含「<img」;改以「註解或標籤」為單位由左而右掃描(`/<!--[\s\S]*?(?:-->|$)|<(名)(屬性,引號感知)>/g`),`getAttr` 逐屬性解析.②HTML 空白只有 `[ \t\n\f\r]`,JS 的 `\s` 含 U+00A0(`<img alt="…"`+NBSP+`src=x>` 對解析器不是 src 屬性);無引號屬性值到空白或 `>` 為止(可含 `=`);重複屬性取第一個.③移除 img 後留下的連結:html2str 對沒有文字的 `<a href>` 輸出 href,需一併移除,但只限「內容只剩空白/標籤/註解/被移除之圖片(至少一個)」者——用記號字元 `\u0001` 標示被移除位置再比對(舊作法一律清空連結會動到與圖片無關者).④移除後「圖n」若只剩在 img 或其他元素的屬性內,不可再登記(`{}` 會讓內文任何 `{}` 變成編號,或以他字覆寫真圖題):守門要看 html2str 後的純文字是否仍含「圖n」,不是看標籤字串;僅在有移除圖片時才守門,其餘行維持修前.該行仍佔用編號.
- 偵測殘留 `{…}`:**不要在 md 原文上做排除**——前三輪外審共 31 條,多數證明所有「用 token 或正規式在原文上排除程式碼」的作法都有洞:`marked.lexer` 預設未註冊 katex/footnote 擴充;`walkTokens` 收集之 token `raw` 與 md 文字不盡相同(引用/清單已去除 `> `/縮排前綴、表格內 `\|` 與連結 label 內 `\[` 已還原、CR 已正規化、圖片 alt 由自訂 renderer 直接取 `text` 不渲染 codespan、html 區塊範圍由 marked 判定);自 md 刪除會因相同文字出現於他處、短 raw 先刪破壞長 raw、刪後拼出原文不存在之字串而誤刪,逐 raw 全文掃描亦 O(KN);改「計次差」仍受兩側清理不對稱影響.**最終作法:改看輸出**——對寫檔前的最終 `h`(模板取代後)以 jsdom 解析:文字節點內 HTML 空白折疊為單一空白 → `code, pre, style, script, math, .katex, .katex-error` 以 `\n` 取代 → inline 白名單以外之元素前後插 `\n` → `textContent` 折疊連續空白後取 `{…}`.判準因而明確:「輸出的可見文字中仍殘留之 `{…}`」(逸出之 `\{x\}` 會列出、屬性值不列、軟換行折疊為空白).要在**模板取代後**判定:`replace(h,'{title}',title)` 會把內文的 `{title}` 也換掉,且 `{甲{title}乙}` 取代後才形成新的殘留.
- KaTeX 0.18 輸出結構(實測):`<span class="katex"><span class="katex-mathml"><math>…TeX 原文為 math 內之文字…</math></span><span class="katex-html">…顯示層…`;**顯示層含字面大括號**(`$\{x\}$` 的 `{x}`),所以 `.katex` 與 `math` 都要排除(只排除 `math` 不夠;使用者自寫之 MathML 也靠 `math`).未定義指令(`\badcmd`)是以紅字排版而非錯誤;**真正的 `.katex-error` 只在 ParseError**(如 `x_{1}_{2}` 雙下標、`\frac{a` 括號不成對),其文字是原始式.KaTeX 對 math 內 CJK 字元會 `console.warn` 一行 strict 警告,測試用 ASCII.
- **空白折疊後 `style` 必須排除**:折疊文字節點空白會把套件自身多行 `<style>` CSS 變成單行,`{…}` 立即被正規式取出(變異 D4 使 17 條全敗);`script` 對自訂模板(`htmlTemp`)內之 script 才需要.區塊邊界不能只列常見標籤(article/search/hgroup/menu…會漏):改「inline 白名單以外皆為區塊」(DOMPurify 清洗後只剩標準 html/svg 元素);marked 在區塊間輸出 `\n`,要用使用者 html(`<div>{a</div><div>b}</div>`)才測得到區塊邊界插 `\n` 之必要性.
- 測試手法:警告走 `console.log`(同檔 `walkTokens` 慣例),測試暫換 `console.log` 擷取並於 finally 還原;**警告類斷言要對所列字串做完整相等比對**(`deepEqual` 警告列出之清單,並驗證警告中的數量),不要寫「不包含某字串」——曾有負向斷言查錯字串使排除退化也不會敗.修前紅用 `git show HEAD:src/WMd2html.mjs` 存成複本、把整個 `src/` 與測試檔複製到 `./tmp/<夾>/pre/`(測試之相對 import 指向複本 src),以 mocha 直接指定複本測試檔,不 checkout/stash;變異同法,用 Write 寫一支 `mkmut.mjs` 讀現行 src、逐一套「舊字串→新字串」(要求舊字串恰出現一次,否則略過並印出)產生各變異複本;原始檔為 CRLF,多行舊字串比對前先把原始檔 `\r\n` 正規化為 `\n`;含反斜線的正規式用 `String.raw`.複本在 `./tmp` 之下仍解析得到 repo 根的 `node_modules`.**活下來的變異就是多餘或無測試之程式碼**:本輪以此移除了 `annotation`、`.katex-display` 選擇器,並補了「區塊間無換行字元」「重複屬性」「katex-error」「顯示層大括號」等測試;改測試或改實作後,先前的變異結果就不算數,要全部重跑.測試原始碼不要放字面 U+00A0(用 `String.fromCharCode(0xA0)`),eslint 另有 `no-control-regex`(控制字元用字串 `replaceAll`).
- `test/report.md` 第 140 行標題含正文 `{n}`(說明 `data-style-th-{n}` 語法而未用反引號),加警告後 `test/WMd2html.test.mjs` 會多印一行警告;屬實警告,不改該檔(逐字比對 `reportTrue.html`).
- 外審:C 類免費模型(nemotron-3.5-super-vl-free、beam-free)於 2026-10-24 22:44~22:45 皆回 `Free usage limit reached`(`--print-logs --log-level ERROR` 之 stderr 立即可見,行程不會自行結束,須 `taskkill /T` 並回驗 PID);Claude API 額度之 opus5.5 於 2026-10-25 回 `Credit balance is too low`.只剩 B 類(sol,唯讀沙箱,約 10~15 分鐘/輪,靜態推導)時,靠「送審材料含輸入空間表 + 述語 + 前輪處置摘要」讓它專挑漏格:六輪共 60 條(11/12/8/11/8/10),前幾輪多為真實回歸(改變既有輸出),價值遠高於評價方案;第 6 輪起已多屬畸形輸入與顯示層細節.**每輪修完要重做變異驗證與新舊差異對照再送下一輪**;何時停:發現開始集中在畸形輸入(`<img 'src=x'>`)、罕見元素(`<slot>`、`textarea`)而修法複雜度大於收益時,列入已知限制收尾.
- **`claude -p` 以 `env.ANTHROPIC_API_KEY` 傳金鑰時,有 OAuth 登入則金鑰被忽略**(2026-10-25 實測,Claude Code 本機版):無效金鑰仍回成功,init 事件 `apiKeySource` 為 `none`,實際走登入帳號之訂閱額度;**必須加 `--bare`** 才走 API 金鑰(`apiKeySource` 為 `ANTHROPIC_API_KEY`;無效金鑰回 `Invalid API key`,額度不足回 `Credit balance is too low`).`--bare` 會略過 hooks、CLAUDE.md 自動載入、keychain 與 OAuth,適合審查用.探測時用 `onStdout` 累積完整輸出再解析 stream-json:派工失敗結果之 `stdout` 只留 500 字元,`result` 事件在其後而讀不到.

## 2026-10-29 本機圖片引用(路徑模式、缺圖 reject、base64 總量上限;主控依審計 md2docx-run01 之 `建議w-md2html調整.md`)

- **審計方案「`false` 時把 href 改寫為絕對路徑」直接做會得到沒有 `src` 之 `<img>`**:DOMPurify 視 `C:\…` 為未知通訊協定(`C:` 非白名單、第一字元為字母故 `[^a-z]` 不成立)而移除 `src`(實測 `md2html` 對 `<img src="C:\x.png">` 輸出 `<img>`).審計 E3 之路徑案是自行寫 html 繞過了清洗.解法:登記→佔位符→清洗後才寫入;不要改 `ALLOWED_URI_REGEXP`(會放寬 `<a href>`,動到 R-SANITIZE-01 語意).佔位符同時使 base64 不進 marked/DOMPurify/jsdom,故 base64 模式亦大幅省記憶體(150 張:RSS 4294→649MB、30→5.3s),**順帶把「約 80~100MB 即 OOM」之瓶頸移走**,上限改由字串長度與機器堆積決定.
- **量測上限之手法**:(腳本副本存任務證據夾 `md2html-run01-evidence/scripts/`,`./tmp/` 已清)`meas-gen.mjs`(同審計 `gen-imgs.mjs`:1600x900、上方 112 列隨機位元組,每張 0.52MiB,750 張約 25 秒)+ `meas-run.mjs`(子行程跑 `WMd2html` 回報 `resourceUsage().maxRSS`);**`peakHeapMB` 以 `setInterval` 取樣會被同步工作遮蔽,僅供參考**,堆積需求以 `--max-old-space-size` 階梯(256/384/512/768/1024)判定通過與否(`FATAL ERROR … heap out of memory` 離開碼 134;256 之案曾「印出 ok 後才 FATAL」,以 FATAL 為準).上限常數取保守之 2^27 字元,實測可更高,見規則帳本 R-IMGREF-01.
- **md 語法圖之路徑寫法**:含空白須 `![](<路徑>)`(marked 之角括號目的地);md 目的地內反斜線後接標點會被當逸出(`\.` → `.`),絕對路徑之 md 語法測試要寫正斜線;`marked` 之 renderer(`md2html.mjs:262`)輸出 `${href}` 未逸出,故路徑一律不經 renderer,改由 `fillImgs` 自行逸出 `& " < >`.原始 `<img>` 行以字面讀值(不解碼實體),檔名為 `a&amp;b.png` 者字面比對;測試用 `&amp;` 樣式檔名才抓得到「不逸出 `&`」(單純 `&w` 非實體,逸不逸出解析後相同,變異殺不死).
- **測試手法**:大圖案用稀疏檔(`fs.ftruncateSync`)——預檢發生在轉碼之前,不需真圖;邊界案由訊息取得上限再造 `n=(limit/4)*3` 與 `n+1`,不複製常數;轉碼後實際長度之案用雜訊 JPG(`sharp` 產,555KB → PNG 重編後 base64 約 564 萬字元,估算 74 萬字元),引用 80 次使估算未超而實際超.**修前紅**:舊碼在超限案直接 OOM 使整個 mocha 行程中止(離開碼 134),同檔其他案跟著沒結果,須以 `--grep` 分批(路徑與缺圖類一批、超限類單獨記為行程中止).變異腳本 31 種,多行舊字串須先把工作樹之 CRLF 正規化.
- **工作樹為 CRLF(autocrlf)而 HEAD 為 LF**:`git show HEAD:src/…` 取得之舊檔為 LF,新舊比對用輸出而非原始碼;`git diff --stat` 會因換行顯示全檔變動時,以 `git diff --stat -w` 或 `--ignore-cr-at-eol` 核對實際變動量.
- **測試鎖**:他套件持鎖時 `quiet-run --lock` 常等 1~3 分鐘;一次變異驗證(31 次 mocha)併入同一個指令(`runmut.mjs` 內 spawn)一取一放,比每次各取鎖省時;逾時預設不夠時加 `--timeout`.
- **Word 探測**:審計說 `#`、`%`、`&` 之 Word 解析「未實測」;以本套件路徑模式輸出含這些字元(及 `%20`、`'`、`&amp;` 樣式檔名)之 html,用審計證據夾之 `word-inspect.py`(複本放 `./tmp`)以 Word COM 唯讀開 html、列 `InlineShapes` 之 `LinkFormat.SourceFullName` 與尺寸:10/10 解析為原檔路徑、尺寸為圖原尺寸(破圖為 24x24;圖用 100x50 且尺寸異於 24x24 才分辨得出).探測圖勿用 1x1:破圖與真圖尺寸難分.sharp 以 `create` 產之 100x50 PNG 於 Word 顯示為 283.45x141.7 pt(非 96 dpi 之 75x37.5 pt;疑為 PNG 解析度中繼資料所致,未查證,與判定無關).經 `quiet-run --lock` 取鎖遇 wsemi 負載試驗獨佔雙槽,等了 15 分鐘(背景指令之 `timeout` 10 分鐘會先被收掉,須加 `--lock-wait` 並用 `run_in_background` 與較長 `timeout`,於同回合輪詢).

## 2026-10-31 原始 `<img>` 之 `src` 通用解析(排程第 173 項;主控派工)

- **缺陷屬實與附帶發現**(以 HEAD 複本實測,`./tmp` 已清):`cvPicRef` 逐行 `split(c,'src="')` 要求恰二段,故①同行兩個 `src="` 丟 `size(s)!==2`;②單引號/無引號/等號兩側有空白/大寫 `SRC` 皆不含 `src="` 字面而原樣保留(路徑模式留相對路徑、base64 模式不內嵌);另有未被指出者:③`data-src="…"`(`split` 以字面比對,屬性名不看)使同行丟錯或被誤當 src;④`alt='my src="x"'` 被改寫且佔位符殘留於 alt;⑤非 img 標籤(`<video src>`)被當圖片,缺檔 reject;⑥程式碼內之 `<img src="…">` 文字:行內碼被改寫(`false` 寫入絕對路徑,`true` 把整段 base64 灌進程式碼文字)或缺檔 reject,上色之區塊因 hljs 把引號包進 `<span>`,`fillImgs` 之 `src="佔位符"` 比對不到,佔位符殘留於輸出.**本專案自己的 `README.md`、`sgud/rule/rulebook.md`、`sgud/state/state.md`(說明文字含 `src="`)修前就轉不了**(`size(s)!==2`),是最好之 L3 語料.
- **改在 token 層而非文字層**:文字層掃描(逐行或整份)分不出程式碼語境,「通用化」會把雙引號寫法既有之改寫/殘留問題擴大到單引號/無引號(程式碼範例中之單引號 `<img src='x.png'>` 原本顯示正常);改在 `walkTokens` 對 `html` token(區塊 `block=true` 與行內皆是)之 `text` 呼叫 `cvPicRef`,marked 之 `code`/`codespan` 不是 html token,自然排除(marked 18.1 之 renderer 為 `html({text}){return text}`,改 `token.text` 即改輸出);掃描式沿用 `getItemName` 之 `reTag`(註解整段略過、引號感知)、`getAttr` 拆出 `findAttr`(回傳位置)共用,單一定義.改寫為整個 `src` 屬性換成 `src="佔位符"`(DOMPurify 輸出必為雙引號,`fillImgs` 比對不變).代價:行為依 marked 之 html 判定——無引號值含 `=`/引號/`<`(`a.png?x=1`)不成標籤、輸出為文字(實測),請使用者加引號,README 已註.
- **測試陷阱**:①多行標籤之收尾 `>` 獨佔一行會被 marked 當引用區塊標記而截斷段落(實測 token:`paragraph` 後接 `blockquote`),測試夾具之 `>` 須與最後一個屬性同行;②**「同一段文字多個 img」要區塊與行內兩種 token 都測**:行內 html 每個標籤是獨立 token,只測行內殺不到「`cvPicRef` 非全域」之變異(M13),須有單一區塊 token 含多標籤(`<div>…<img/><img/>…</div>`,本輪併入圖題交叉引用測試)才殺得到;③base64 模式下要區分各圖,夾具各檔須內容不同(`sharp` `create` 產 1x1 純色 PNG,三色),否則各圖 data URL 相同、順序錯亂也測不出.
- **變異腳本**:同 2026-10-25 之作法(用 Write 寫 `run.mjs`,舊字串須恰出現一次,否則回 `ERROR` 不計存活);工作樹 CRLF,多行舊字串須先 `\r\n` → `\n`(首批 3 種因此顯示「mutation not applied」,補正後重跑);**整支腳本以單一 `quiet-run --lock` 執行**(17 種約 45 秒);等價變異(拿掉掃描式註解分支:註解內之圖被登記但不進輸出,`fillImgs` 只查輸出中被引用者)不列入存活.
- **HEAD 複本**:`git archive HEAD src | tar -x -C ./tmp/<夾>/head`,測試檔複製到 `head/test/`;複本在 repo 之下,裸模組(`wsemi`、`jsdom`…)仍解析到 repo 根之 `node_modules`,不需 junction;測試內 `./test/_tmp`、`./test/cocktail.svg` 以 cwd 解析,於 repo 根執行;與正式測試同用 `test/_tmp/unit-imgPath` 故不得並行.
- **`npm i` 自有相依**:`npm i wsemi@latest w-image-proc@latest` 只動了 wsemi(`^1.9.25` → `^1.9.33`),且 npm 會在 `package.json` 末尾補換行(原檔無);`w-image-proc` 已是最新 1.0.26.`npm i` 後有 3 個套件之 install script 被 `allowScripts` 擋下之警告(core-js、@parcel/watcher),與本套件無關.

## 2026-11-09 表格標記擴充(行內 code 字級、逐欄樣式依邏輯欄、data-merge-h/v/keep;使用端 Gitea #112、#113,主控派工)

- **建議附有 diff 草案,只當參考**:邏輯欄、左右/上下合併、code 繼承之骨架採用,偏離處皆有原因(實測或測試殺得到):①**`.md li code`/`.md table code` 會把 li、table 內之區塊程式碼(`li > pre > code`)由 pre 繼承之 `fontSizeCode` 蓋成 `fontSizeDef`/`fontSizeTab`**(瀏覽器外觀回歸;草案未發現),故加 `.md li pre code`、`.md table pre code` 兩條回復 `fontSizeCode`;②li、table 規則須先於 p(td/li 內之 p 之文字為 `fontSizeP`,同特異度後宣告優先),草案順序為 p、li、table;③**逐欄樣式改全面邏輯欄會改變無 span 之表之輸出**:raw html 之混用 th/td 之列(`<th>列標題</th><td>…`),舊定位 `data-style-td-0` 為該列第 0 個 td(邏輯欄 1),邏輯欄則無 cell——違反「無 rowspan/colspan 之表輸出逐位元組不變」,故以 `hasSpan`(有實際跨列跨欄之 cell)分流:有 span 才用邏輯欄;④欄索引草案用 `parseInt`,`1.5`、`1e1`、`0x1` 會被當 1、1、0,改嚴格 `^\d+$`;⑤草案 code 之 style 附加在 code 自帶 style 之後(會蓋掉自帶之 `font-size`),改為置於其前;⑥code 取最近之 th/td(`closest`),巢狀表不誤取外層;⑦空白格不合併(草案會合併,草案列為須主責判斷)、th 與 td 不互併、`data-merge-keep` 值去頭尾空白;⑧輔助函數移至模組層(`getColMap`、`parseCols`、`pickProps`、`mergeCellsH`、`mergeCellsV`),避免 md2html 本體再長 150 行.
- **不採 `:not(pre)` 選擇器限縮「行內」code**:Word 匯入 html 對 CSS 選擇器之支援有限(未實測 `:not()`),草案實測有效者為簡單後代選擇器;故以兩條 pre 規則回復,而非改選擇器.
- **Word 之 code 字級事實(使用端實測,本輪 docx 實測再證)**:`<code>` 不繼承父層之字級,run 無 `w:sz`;`font-size:inherit` 無效;故行內 code 須逐元素明訂.本輪 HEAD 版轉 docx:表 A/B/C 之 code run 皆無 `w:sz`(文字 18/22),新版皆為同字級.
- **冗餘碼與等價變異**:`getColMap` 之 `c += cs` 與佔用表標記重複(`while (occ[r][c]) c++` 已跳過),變異 `c += 1` 殺不死而移除;單獨拿掉「rowspan 截至區段末列」或「換區段重置佔用表」亦是等價變異(兩者互為冗餘防線),測試只殺得到兩者皆拿掉(thead 單列 `rowspan=2` + tbody 有 `colspan` 使 `hasSpan` 為真).`rowspan=0`、超大 rowspan、`colspan>1000`、非數字:jsdom 之 `rowSpan`/`colSpan` 已限縮(`rowspan=0` 回 0、超大回上限、無效回 1、`colspan=0` 回 1),直接用 DOM 之 IDL 值而不自行 `parseInt`.
- **測試與驗證手法**:HEAD 複本 `git show HEAD:src/md2html.mjs`(LF)存 `./tmp/md118/orig/src/`,現行測試檔複製到 `orig/test/`,以 mocha 指定該檔得修前紅(28/35 紅,7 條為守衛);變異腳本讀現行 src 並先把 CRLF 正規化為 LF,逐一寫入 `mut/<名>/src` 與測試複本,25 種 mocha 約 1 分鐘,**整支以單一 `quiet-run --lock`**;差異比對(L3)用種子固定之亂數產 md 表與 raw html 表(含 tfoot、caption、混用 th/td),HEAD 版與現行版輸出逐位元組比對,含 code 之案去除 `<code style>` 後比對;`test/reportTrue.html` 分階段重產(先只增 styleDef 驗證純新增,再加範例),每階段以 `git diff --no-index -U0` 確認只有純新增之 hunk.**變異之後改了測試,結果就不算數,須重跑**(本輪因此重跑兩次).
- **轉 docx 實測手法**(Word 16、w-html2docx 1.0.49;`quiet-run --lock-word`):以 `WMd2html`(`imgConvertToBase64:false`,同 w-md2docx 之 `cvMdToDocx`)產 html,再以 w-md2docx 之 node_modules 內安裝版 `WHtml2docx`(唯讀使用,`fpInTemp` 取其 `src/tmp.docx`,與預設模板相同)轉 docx,HEAD 版與現行版各一份(各約 10~13 秒),`fflate`(取自 w-md2docx 之 node_modules)解 `word/document.xml`,jsdom 以 XML 模式解析逐表逐格取 `w:gridSpan`、`w:vMerge`、`w:jc`、`w:keepNext`、`w:cantSplit`、run 之 `w:sz`/`w:color`/`w:shd`.注意:被 vMerge 之格 Word 仍保留 `w:tc`(`<w:vMerge/>` 無 `w:val`),故以 cells 索引取而非列內位置;`w:cantSplit` 在 `w:trPr`、`w:keepNext` 在各段落之 `w:pPr`.測試 md 以中性文字改寫建議附錄之案例(結構相同,不帶使用端名稱).
- **終端機工具與換行**:各檔換行不一(`src/md2html.mjs`、`README.md`、`test/report.md`、`examples/ex-md2html.html` 為 CRLF;`sgud/`、`test/md2html.test.mjs`、`test/reportTrue.html` 為 LF;`git show HEAD:` 一律 LF);Edit 工具保留各檔原有換行,多行 `old_string` 以 LF 書寫即可比對成功;變異腳本與讀工作樹原始碼之腳本須自行把 CRLF 正規化為 LF.**檢查換行勿用 `grep -c $'\r'`**(此環境對 LF 檔亦回報全部行含 CR,曾因此誤判),改用 `git ls-files --eol <檔>` 或 node 唯讀計數 `\r\n` 與單獨 `\n`.
- **公開庫之中性命名**:建議附錄之模組代號與系統名稱屬使用端專案內容,不帶入範例、測試、README 與 `sgud/`,改用 `unit01`~`unit03`、`moduleA`、「系統甲」;既有 `sgud/state/state.md` 下游一行含使用端腳本路徑,一併改為「使用端之文件產製腳本」.

## 2026-12-12 修正輪(排程第 1090 項:數字字型大小、`<title>` 逸出、字型引號、`getOptReader`、警告通道;主控派工)

- **「數字可用」要依 JSDoc 解讀**:原 JSDoc 即寫「自動轉字型為 `20*fontSizeScale+fontSizeUnit`」,故數字 n 之輸出為 `n*fontSizeScale+fontSizeUnit`(不是 `n` 加單位);字串照舊原樣.合格判準除有限且大於 0 外,**須再判 `v*fontSizeScale` 有限**(`fontSizeScale` 為 10 而 `v=Number.MAX_VALUE` 時積為 `Infinity`,會寫出 `Infinitypt`);`0`、`-0`、`NaN`、`±Infinity`、布林、`null`、陣列等一律取預設.預設路徑之同類洞(`12*1e308` 之 `Infinity`)修前即有,本輪不動並列入範圍外.
- **字型引號之放行範圍(經外審收窄)**:`reFontName` 只保證引號成對,**不保證引號段佔滿整項**;初版「含引號字元之項一律原樣」會把 `Arial "Foo"`、`"A" B`、`'a' b` 原樣寫成無效之 `font-family: Arial "Foo"`(修前包單引號為有效字串),是新增之迴歸(外審 #1,首輪全套、L3 與變異皆未抓到,因測試與對拍輸入都只有「整項即引號字串」與「無引號」兩類).現行判準 `isQuotedFont`:以引號段外之逗號分項,每項須為「單一完整引號字串(其內無同種引號)」或「不含引號之非空名稱」才原樣,其餘照舊包單引號;因此 `'Times New Roman'`、`"X"`、`'a', 'b'`、`Arial, 'Times New Roman'` 原樣,混合形態維持修前輸出.**教訓**:放行一類輸入時,測試與對拍之輸入須列「格式檢查放行之全部形狀」(本例為引號段在項內之位置:全項、項首、項尾、中間),不只列預期放行者與預期不放行者.
- **`<title>` 逸出**:用 wsemi `htmlEncode(str, { onlySymbols: true })`(數字字元參照,`& < > " ' \`` 皆轉);`useNamedReferences: true` 會把 `'` 轉 `&apos;`、反引號轉 `&grave;`,後者非通用 HTML 5 寫法,不採.**Windows 無法建立含 `< > "` 之檔名**,測試以替身注入:暫換 `fs.lstatSync`、`fs.readFileSync` 讓指定之假路徑回報為檔案/回傳固定 md,並以 `real === (platform !== 'win32')` 標記是否可建真檔(可建者另走真檔),先驗替身自身(修前版之輸出標題含未逸出符號)才算數.測試之檢查式須含 `'`(`/[<>"']/`),否則 `a'b` 類案修前也綠.
- **`getOptReader` 之接法**:①`rd` 之 check 須回傳**恰為 `true`**;陣列鍵(`fontFamilies`)於 check 內複製快照並使用該副本(同一鍵不得讀兩次,getter 只許讀一次);②debug 提示以 (tag,key) 於行程內去重,測試每案前呼叫 `getOptReader.resetWarned()` 並以 `opt.funLog` 收集;③`md2html` 與 `WMd2html` 各用自己之 tag(`w-md2html md2html`、`w-md2html WMd2html`);④`WMd2html` 把樣式鍵傳給 `md2html` 時,**用 `rd.read(key)` 取快照後明列傳遞,不用 `{...opt}`**(展開會再觸發一次 getter、帶入原型鏈外之非預期鍵),並以「21 鍵逐一透傳」測試守住日後新增鍵漏列;逐鍵傳遞須處理三形態(外審 #2):值非 `undefined` 者以資料屬性傳(含不可列舉之自有鍵,與直接呼叫 `md2html` 一致)、`rd.status(key) === 'unreadable'` 者以**拋錯之存取器**傳(使 `md2html` 亦視為讀取拋錯並於 debug 時提示;只略過會令 `WMd2html` 路徑之 debug 少一則提示)、未給者不傳;⑤`rd.strict` 只留 `imgFdLimit`.汙染測試以 `Object.defineProperty(Object.prototype, key, { value, configurable: true })` 並於 `finally` 刪除,每案各鍵一次,另測類別實例、陣列、函數、`Object.create(…)`、已撤銷 Proxy、原始值.
- **警告通道**:預設 `console.log` 只印筆數;`funLog` 為函數時 `funLog(msg, { fn, reason, names })` 且 console 靜默,函數之拋錯與 rejection 皆忽略(同步拋錯以 try/catch,回傳值只要有 `then` 函數者 `r.then(null, () => {})`,**不用 `ispm`**——它以 `Object.prototype.toString` 標籤判斷,自設 `Symbol.toStringTag` 之 rejected Promise 判不出,拒絕即成未處理,外審 #5;測試以案內自行收集 `unhandledRejection` 並讓出兩次事件迴圈,見 skill[role-coder-for-test] §10 第 7 點).偵測失敗之分支(`getUnresolvedRefs` 拋錯)於真輸入中不易觸發(10 萬層巢狀亦未觸發,反而逾時),測試以 `String.prototype.match` 暫換為拋錯觸發,`finally` 還原.原有 `unit-genNumRefs`、`unit-md2html-jsdom` 之斷言原以 `console.log` 擷取,改為 `funLog` 之 `info.names`,並新增「console 不含 `warning:`」之斷言.
- **修前紅之鏡像根**:`git archive HEAD src` 解出至 `./tmp/mh1090/pre/` 並把待測之 6 個測試檔複製到 `pre/test/`,複本在 repo 之下,裸模組仍解析到 repo 根之 `node_modules`,無須目錄連結;結果 JSON(`--reporter json`)留存供逐案「修前紅/修後綠」對照.離開碼 127 為失敗數(127 敗),非錯誤.
- **測試鎖**:他套件持鎖時 `quiet-run --lock` 之前景指令常超過工具之 300 秒而被轉背景,通知到時再讀日誌;不手動動鎖目錄.背景指令預設 10 分鐘即終止,鎖等候可達 1~12 分鐘,全套另要數分鐘:全套與變異一律 `--lock-wait 3600` 加長 `--timeout`(曾因此首輪被終止而重跑).
- **變異測試(機械式)之處置**:①候選數逾預設 `--max 200` 時先 `--dry` 看候選數、以 `--max 300` 取足,否則摘要行之 `sampled` 小於候選即未涵蓋全部改動行;②只跑「該輪新增或修改之測試檔」時,存活者先查是否被**既有他檔**殺(本輪 M009、M012 於他檔 `unit-imgFdLimit` 即殺,納入該檔重跑即得;不應為此另補案);③真存活者(本輪 M153、M154、M159 引號內之逗號、M170 引號字串後之尾端逗號、M187、M188、M199 空引號字串)補的是**分項邊界之案**,與外審 #1 同源——放行一類輸入時須列到邊界(空項、前後端、引號內之分隔字元);④等價者(14 項)逐項以腳本比對變異前後輸出(`equiv.mjs` 類,同一輸入集之輸出樹雜湊)或以窮舉輸入論證,不以「看起來等價」記.
- **外審備援**:`opencode/deepseek-v4.1-flash-free` 免費額度用盡時約 13 秒即回(`errorType` 為額度類,無輸出),改走 `opencode-go/deepseek-v4.1-flash`(`ocgo:`,需 Go 金鑰,不匿名)約 19 分鐘完成;提示詞須附 `git diff` 全文之副本(審查者唯讀、不入本庫版控),並要求每條附證據與失敗情境.外審 5 條皆為獨家且成立,其中 #1、#2 為首版實作之迴歸或缺漏,提醒:**自寫之測試與對拍輸入只涵蓋自己想到之形狀,審查者之價值在於列出格式檢查放行之全部形狀**.

## 2026-12-14 修正輪(排程第 1035、1090 f、374、1146:BOM、`fpOut` 入口檢查、`fontSizeScale` 溢位、表格內 code 字級、`imgFdLimit` 改 `rd.strictPath`;主控派工)

- **BOM 只能在一處去除**:`WMd2html` 以 `readFileSync(…, 'utf8')` 讀檔,utf8 解碼**不去 BOM**(`TextDecoder` 預設才去);兩層各去一個會使檔案入口去兩個、字串入口去一個.實作放 `md2html`(`marked.parse` 之前、以 `charCodeAt(0) === 0xFEFF` 判定,原始碼不含隱形字元),`WMd2html` 不動;`getPretitle`、`cvItemNum` 於交給 `md2html` 之前仍見到 BOM,只在第一行即為標記或圖表題時才有影響(已知限制,R-BOM-01).測試以 `String.fromCharCode(0xFEFF)` 建夾具,檔案入口把它接在內容之前以 utf8 寫出(落盤即 EF BB BF),不依賴編輯器是否保留該字元.
- **「與基數之積溢位」要在倍率層擋,不要逐鍵補**:預設路徑為 `基數 × fontSizeScale`,基數最大 20,故 `fontSizeScale ≤ MAX_VALUE/20` 即全部十鍵之預設積皆有限;`isScale` 加「最大基數之積有限」一條,各鍵不必再判.基數表抽成模組層 `FONT_SIZE_BASES`(唯一定義),`getFontSize(key)` 由鍵取基數,不再由呼叫端各傳一次——否則「最大基數」與各呼叫端之字面各是一份.邊界測試用 `nextUp(MAX_VALUE/20)`(以 `Float64Array`/`BigUint64Array` 求下一個浮點數),恰在界上與界外各一案;`MAX_VALUE/20` 與 `nextUp` 皆在 `isnum` 之可接受範圍內才有意義,先以前提測試驗兩值之積分別為有限與 `Infinity`.
- **`isnum` 收 `'0x10'`、`'0b11'`、`'Infinity'` 字串**(wsemi `isnum` 依 JS 數字字串規則),`fontSizeScale` 因此一向收十六進位字串並轉為 16;`'Infinity'` 與負數被 `isScale` 之有限與非負條件擋下.dspec §7.2 建議用 `isenum`/`rd.num`,本輪不改(改了會改變既有合格輸入之輸出),列待裁示.
- **`fpOut` 之入口檢查有兩個意外**:①用 `chkPath(…, { file: true })` 即同時擋下「以分隔字元結尾之路徑」,而 Windows 上舊版對 `x/` 寫出一個名為 `x` 之檔(對拍實測),故此檢查同時是行為變更;②`fpOut` 傳 `undefined` 而由 `funProcFpOut` 回傳實際路徑者過去可行,現被拒——若要保留,須改為「有 `funProcFpOut` 時 `fpOut` 可省」並於其回傳後再檢查;未採(任務書寫「undefined、非字串、空字串即報」),列需裁示.數字型 `fpOut`(如 `99999`)舊版會對該 fd 寫檔(`EBADF`),測試用不存在之 fd 值避免寫入真實描述符.
- **`imgFdLimit` 改 `rd.strictPath` 之差異只有兩處**:純空白之訊息由 `must be a non-empty string` 改為 `must be a non-blank string`、含 NUL 者過去通過(`path.resolve` 不報錯,對拍實測 `resolve: ok` 且輸出完整)現被拒;非字串與空字串之訊息不變(既有測試之 `msgOpt` 沿用).`nonBlank` 對全形空白 U+3000 與不換行空白 U+00A0 皆拒,測試以 `String.fromCharCode` 建構(Write/Edit 會把 `\uXXXX` 解碼為字元,寫入隱形字元後之匹配易失敗,見 skill[role-coder-for-validate] Step 2 第 8 點).
- **374①:標記段先登記、通用段略過,不用「是否已有 style」判斷**:要避免標記表之 code 被通用段再寫一次,以 `WeakSet` 於標記段之 `tab.querySelectorAll('code')` 迴圈內登記(含巢狀表內之 code),通用段依登記略過;以「code 之 style 是否已含 font-size」判斷會把使用者自帶之 `font-size` 當成已處理而漏繼承,或把已繼承者再寫一次.通用段置於標記段之後、`linkBlank` 之前(先於 `tableHorizontalAlignmentCenter` 之外包,與標記段同一理由:外包後不影響 `closest('th, td')`,但保持處理順序單純).只取 `font-size`:標記表之三項繼承含行高係 R-TABLE-01 之既定行為,未標記者之行高為使用者手寫,不代為複製(需裁示:範圍).
- **真 Word 驗證要經 w-html2docx,不經 w-md2docx**:w-md2docx 之 `node_modules` 內之 w-md2html 是已發布之舊版,直接跑它只驗得到舊版;其轉 docx 步驟即 `WHtml2docx(html, docx, opt)` 一呼叫(`cvMdToDocx.mjs:161`),改以本機 `WMd2html` 產出之 html 直接交 `WHtml2docx`(`imgConvertToBase64:false`、明給 `fpInTemp` 為 w-md2docx 之 `src/templates/temp.docx`〔預設模板以 cwd 查找〕、`W_BIN_OFFLINE=1`、`timeout`),同機同一轉檔器與模板.讀結果以 `tar -xf docx word/document.xml`(**用 `C:/Windows/System32/tar.exe`**:PATH 上之 Git Bash GNU tar 對含磁碟機代號之路徑報 `Cannot connect to C:`),逐 `<w:r>` 取文字等於標記字串者之 `w:sz`.修前 11pt(表格預設)、修後 8pt/14pt,自帶 `font-size:6pt` 者 6pt.
- **隱藏 Word 之「無可見視窗」難以用 `tasklist /v` 證明**:隱藏之自動化實例仍回傳隱藏輔助視窗之名(實測為 `HardwareMonitorWindow`),不能以標題判可見;本輪只記錄、並於報告據實寫為「未以 IsWindowVisible 驗證」(回饋已記).啟動前確認無 WINWORD、全程經 `quiet-run --lock`、結束後回驗無殘留 WINWORD.
- **對拍之語料要含「預期相異」與「預期相同」兩類並逐案宣告**:本輪 41 案中 24 案預期逐位相同、17 案預期相異(附肇因),工具以三變異自證後,逐案核對實際與預期一致(`unexpected=0`);預期相異者之相異檔須是單一預期之檔(如 `html.html`、`styleDef.css`、`result.txt`),出現其他檔即列為非預期.
- **手動變異用「鏡像副本 + 向上解析」**:`./tmp/<案>/mut/<id>/` 內只放 `src`、`test`、`package.json`(不含 `test/_tmp`),以 `node <repo>/node_modules/mocha/bin/mocha.js --no-parallel <檔…>` 於鏡像為工作目錄執行,裸名匯入向上解析至專案之 `node_modules`;基準先跑(387 過)才採信;錨點須恰一次且依檔案換行(本庫 `src` 為 CRLF,錨點含 `\n` 者改為 `\r\n`)——與 skill[role-coder-for-test] §10 第 2、8 點同.
- **手動變異揪出之缺案與官方 mutcheck 之等價者**:①`typeof md === 'string'` 之守衛(「非字串維持 marked 原錯誤」)拿掉後原測試全綠(BOM-4 存活),補一案逐一餵 `undefined`、`null`、數字、物件、陣列並斷言為 marked 之原訊息且不是 `TypeError`(拿掉守衛則先拋 `md.charCodeAt is not a function`);修前與修後對這五種輸入之訊息逐字相同(`probe` 實測);②官方 `mutcheck`(改動行機械變異,124 項殺 122)存活之 2 項皆為等價:`charCodeAt(0)`→`charCodeAt(undefined)`(規格上 `undefined` 經 ToIntegerOrInfinity 為 0),與 `cell.getAttribute('style') || ''`→`|| 'x'`(預設字串只餵 `pickProps`,其對不含冒號之字串回 `''`);證據為「於 tmp 建變異副本,對同一批輸入比對輸出逐字相同」並附**負對照**(把預設改成 `font-size:99pt` 則出現差異,證明比對有鑑別力);③防禦式 `cell ? … : ''` 於選擇器為 `th code, td code` 時必有 th/td,分支不可達,改為直接取用(少一段不可達碼,不為消存活變異).
- **變異期間之副作用檔**:「必須拒絕」類測試若以相對於工作目錄之路徑(如 `'dir/'`)為輸入,檢查被變異拿掉後會真的寫檔到工作目錄(本輪於專案根出現 `dir`,內容為轉出之 html);此類案之輸入一律用測試暫存夾內之絕對路徑(字串串接不經 normalize,如 `fdBase + sep + '..'`),被變異放行時至多寫進暫存夾而由 `after` 清除.`mutcheck` 加 `--bail` 與 `--test-timeout 60000` 後 125 個變異約 5 分鐘跑完(基準 23 秒).
