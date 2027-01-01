# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.

較早之章節於 2026-12-30 抽出至下列各檔(只搬移,標題與內容不變),需要時以項次或代號 Grep:

| 檔 | 內容 |
|---|---|
| `experience_image.md` | 圖片與圖表名:2026-10-10 圖名表名與圖表同頁之評估、2026-10-24～25 圖題與 `<img>` 同行、2026-10-29 本機圖片引用、2026-10-31 `<img>` 之 `src` 通用解析、2026-12-11 `opt.imgFdLimit` |
| `experience_style.md` | 樣式與表格標記:2026-10-11 清洗移除 `<style>`、2026-11-09 表格標記擴充與行內 code 字級、2026-12-11 樣式類選項值之格式限制 |
| `experience_deps.md` | 依賴升版:2026-10-07(dompurify、highlight.js、jsdom、katex、marked、marked-katex-extension 等)、2026-11-09 katex 0.19.1 複評、2026-11-14 jsdom 31.0.0 |

## 2027-01-01 修正輪(相對路徑於呼叫當時定案、`funLog` 改用 `pm2resolve`、路徑之逸出改用 `htmlEncode`;主控派工)

- **只在最後才用到之路徑最易漏**:`fpIn`、`imgFdLimit`、`fdIn` 因入口就要讀檔或比對,早已轉絕對;`fpOut` 只在寫檔時用到,入口只檢測而未轉,轉換期間行程切換工作目錄即寫到他處.查同類時以「檢測與使用之間有沒有等待」為準,不以「有沒有檢測」為準.
- **使用端函數回傳之路徑也是入口**:`funProcFpOut` 之回傳值在數次等待之後才拿到,須以呼叫當時記下之工作目錄(`fsGetAbsPath(v, { cwd })`)轉換,不能以當下之工作目錄.
- **`path.resolve` 與 `fsGetAbsPath` 不可互換**:後者保留尾端分隔字元與絕對路徑之原寫法,且對空字串原樣回傳.用於比對或寫入輸出之路徑(`fpIn`、`imgFdLimit`、`fdIn`)須正規化,維持 `path.resolve`;只用來開檔者用 `fsGetAbsPath`.
- **測試須另起行程**:`process.chdir` 對整個行程有效,於 mocha 行程內切換會影響同時執行之其他案.子行程回報切換後之工作目錄,斷言它確已在乙夾,否則「乙夾逐位不變」必然成立而沒有鑑別力.
- **以共用函數取代自寫之檢測前,單一空元素須在輸入表內**:`fontFamilies` 曾試改用 `rd.arr(…, { min: 1 })`,34 種輸入中 `['']` 之結果不同——原用之 `isearr` 視「只有一個空元素之陣列」為無效而取預設,`rd.arr` 只看個數,會寫出 `font-family: ''`.故維持原寫法.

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

## 2026-12-12 修正輪(排程第 1090 項:數字字型大小、`<title>` 逸出、字型引號、`getOptReader`、警告通道;主控派工)

- **「數字可用」要依 JSDoc 解讀**:原 JSDoc 即寫「自動轉字型為 `20*fontSizeScale+fontSizeUnit`」,故數字 n 之輸出為 `n*fontSizeScale+fontSizeUnit`(不是 `n` 加單位);字串照舊原樣.合格判準除有限且大於 0 外,**須再判 `v*fontSizeScale` 有限**(`fontSizeScale` 為 10 而 `v=Number.MAX_VALUE` 時積為 `Infinity`,會寫出 `Infinitypt`);`0`、`-0`、`NaN`、`±Infinity`、布林、`null`、陣列等一律取預設.預設路徑之同類洞(`12*1e308` 之 `Infinity`)修前即有,本輪不動並列入範圍外.
- **字型引號之放行範圍(經外審收窄)**:`reFontName` 只保證引號成對,**不保證引號段佔滿整項**;初版「含引號字元之項一律原樣」會把 `Arial "Foo"`、`"A" B`、`'a' b` 原樣寫成無效之 `font-family: Arial "Foo"`(修前包單引號為有效字串),是新增之迴歸(外審 #1,首輪全套、L3 與變異皆未抓到,因測試與對拍輸入都只有「整項即引號字串」與「無引號」兩類).現行判準 `isQuotedFont`:以引號段外之逗號分項,每項須為「單一完整引號字串(其內無同種引號)」或「不含引號之非空名稱」才原樣,其餘照舊包單引號;因此 `'Times New Roman'`、`"X"`、`'a', 'b'`、`Arial, 'Times New Roman'` 原樣,混合形態維持修前輸出.**教訓**:放行一類輸入時,測試與對拍之輸入須列「格式檢查放行之全部形狀」(本例為引號段在項內之位置:全項、項首、項尾、中間),不只列預期放行者與預期不放行者.
- **`<title>` 逸出**:用 wsemi `htmlEncode(str, { onlySymbols: true })`(數字字元參照,`& < > " ' \`` 皆轉);`useNamedReferences: true` 會把 `'` 轉 `&apos;`、反引號轉 `&grave;`,後者非通用 HTML 5 寫法,不採.**Windows 無法建立含 `< > "` 之檔名**,測試以替身注入:暫換 `fs.lstatSync`、`fs.readFileSync` 讓指定之假路徑回報為檔案/回傳固定 md,並以 `real === (platform !== 'win32')` 標記是否可建真檔(可建者另走真檔),先驗替身自身(修前版之輸出標題含未逸出符號)才算數.測試之檢查式須含 `'`(`/[<>"']/`),否則 `a'b` 類案修前也綠.
- **`getOptReader` 之接法**:①`rd` 之 check 須回傳**恰為 `true`**;陣列鍵(`fontFamilies`)於 check 內複製快照並使用該副本(同一鍵不得讀兩次,getter 只許讀一次);②debug 提示以 (tag,key) 於行程內去重,測試每案前呼叫 `getOptReader.resetWarned()` 並以 `opt.funLog` 收集;③`md2html` 與 `WMd2html` 各用自己之 tag(`w-md2html md2html`、`w-md2html WMd2html`);④`WMd2html` 把樣式鍵傳給 `md2html` 時,**用 `rd.read(key)` 取快照後明列傳遞,不用 `{...opt}`**(展開會再觸發一次 getter、帶入原型鏈外之非預期鍵),並以「21 鍵逐一透傳」測試守住日後新增鍵漏列;逐鍵傳遞須處理三形態(外審 #2):值非 `undefined` 者以資料屬性傳(含不可列舉之自有鍵,與直接呼叫 `md2html` 一致)、`rd.status(key) === 'unreadable'` 者以**拋錯之存取器**傳(使 `md2html` 亦視為讀取拋錯並於 debug 時提示;只略過會令 `WMd2html` 路徑之 debug 少一則提示)、未給者不傳;⑤`rd.strict` 只留 `imgFdLimit`.汙染測試以 `Object.defineProperty(Object.prototype, key, { value, configurable: true })` 並於 `finally` 刪除,每案各鍵一次,另測類別實例、陣列、函數、`Object.create(…)`、已撤銷 Proxy、原始值.
- **警告通道**:預設 `console.log` 只印筆數;`funLog` 為函數時 `funLog(msg, { fn, reason, names })` 且 console 靜默,函數之拋錯與 rejection 皆忽略(同步拋錯以 try/catch,回傳值只要有 `then` 函數者 `r.then(null, () => {})`,不用 `ispm`——它以 `Object.prototype.toString` 標籤判斷,自設 `Symbol.toStringTag` 之 rejected Promise 判不出,拒絕即成未處理,外審 #5〔2027-01-01 起改用 wsemi `pm2resolve`,與各自有套件同一作法:只有 `then` 之物件不啟動,該種 Promise 之拒絕列為已知限制,見 R-FIGREF-01〕;測試以案內自行收集 `unhandledRejection` 並讓出兩次事件迴圈,見 skill[role-coder-for-test] §10 第 7 點).偵測失敗之分支(`getUnresolvedRefs` 拋錯)於真輸入中不易觸發(10 萬層巢狀亦未觸發,反而逾時),測試以 `String.prototype.match` 暫換為拋錯觸發,`finally` 還原.原有 `unit-genNumRefs`、`unit-md2html-jsdom` 之斷言原以 `console.log` 擷取,改為 `funLog` 之 `info.names`,並新增「console 不含 `warning:`」之斷言.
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
