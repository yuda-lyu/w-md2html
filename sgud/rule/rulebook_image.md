# 規則帳本:圖片

本檔為 `rulebook.md` 之分冊(2026-12-26 起,只搬移),總說明與〈分冊索引〉見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依〈分冊索引〉找到所在之檔.

本檔於 2026-12-30 續拆為 `rulebook_image.md`(本檔)、`rulebook_figref.md`、`rulebook_imgfd.md`(只搬移,標題與內容不變);各條所在之檔見 `rulebook.md` 之索引,或以條號 Grep 本資料夾.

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
