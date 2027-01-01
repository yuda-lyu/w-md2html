# 規則帳本:限定可載入資源之來源(`opt.imgFdLimit`)

本檔由 `rulebook_image.md` 於 2026-12-30 續拆(只搬移,標題與內容不變),索引見 `rulebook.md`.內文之「本檔」「上節」「下表」等為拆分前之說法.

## R-IMGFD-01 `opt.imgFdLimit`:限定輸出中可載入資源之來源(服務端轉換不受信任之 md)

- 規則:①未給(`undefined`、`null`)不限,行為與輸出與無此選項時逐位元相同(R-ATTR-01 之引號逸出除外).②給了而非字串、為空字串、純空白(trim 後為空,含全形空白與不換行空白)或含 NUL 字元,即 reject(不含值;屬資料範圍之 K3 例外:給了而無效即拒,不改用預設),以 `getOptReader` 之 `rd.strictPath('imgFdLimit', null, { nonBlank: true })` 讀取一次(2026-12-14 排程第 1146 項起;原為 `rd.strict` 加自寫之 `isestr(s) && s.trim() !== ''`);訊息為 chkPath 之 V19 字串:非字串與空字串 `invalid opt.imgFdLimit: must be a non-empty string`、純空白 `…must be a non-blank string`、含 NUL `…must not contain a NUL character`(後兩者為 2026-12-14 起;行為收緊:含 NUL 者過去通過檢查);非一般物件之 opt(陣列、類別實例、原始值、函數)**不論是否帶本鍵**皆 reject `invalid opt: must be a readable object`(2026-12-11 裁示:不做舊版相容).③給了有效值(經 `path.resolve`)時,md 轉出內容(不含 `htmlTemp`)之參照:`<img>` 之 `src` 須為限定夾內之本機檔(`isPathInside(限定夾, fp, { path, real: true })`,依實體位置,跟進 junction 與符號連結,限定夾本身不算)或 `data:`,空值與 `#` 起首原樣保留;**其他可載入資源之參照只收 `data:`、`#…` 與空值**(預設拒絕,2026-12-11 裁示,不做 Word 實測).`\\` 起首與不同根之圖片引用以字串判定,**不得存取檔案系統**(避免對網路分享發出連線).④有任一不允許即 reject `N resource reference(s) are not allowed by opt.imgFdLimit`(只含處數,逐屬性計),須於未解析引用之警告、缺圖檢查與任何圖檔之 stat／讀取之前(dspec V17;警告自 2026-12-28 起移至檢查之後);`imgConvertToBase64` 兩值皆適用.
- ⑤**檢查對象為全部字串取代後之最終內容**(2026-12-28,md1740):md 轉出內容先經 `cvOut` 做完全部取代(`{title}`、註腳標題、清單項),再經 `resetRefs` 還原未成為 `src` 之佔位符(R-IMGREF-01 ④),該字串交 `chkImgFdLimit` 檢查後,原樣接入模板之各 `{html}` 處;模板之各段另以 `cvOut` 處理,同一段文字只取代一次(檔名含 `{title}`、`{html}` 字面者不再展開,同過去);圖片引用內之 `{title}` 於登記時即已取代,故 `regImg` 判定之路徑亦為最終路徑(2026-12-29).新增任何取代須寫在 `cvOut` 內;檢查之後可改變圖片來源之步驟盤點如下,多一項即須重審:

| 檢查之後之步驟 | 是否改變圖片來源 |
|---|---|
| `fillImgs` | 只把已登記且通過檢查之佔位符換成該檔之絕對路徑或 base64;佔位符每次轉換隨機產生,且避開 md、模板與標題內既有之文字 |
| `getUnresolvedRefs`、`warn` | 只讀 |
| 模板 `htmlTemp` | 呼叫端提供,刻意不檢查(見站點表) |
| `funProcFpOut` | 只收 `{ fpOut, pretitle }`、只決定輸出路徑,收不到也改不了內容;使用端於寫出後自行改寫檔案者屬使用端之責任 |

- 清單:`src/WMd2html.mjs` 模組層常數 `IMG_FD_REF_ATTRS`(src、srcset、poster、background、href、xlink:href)與 `IMG_FD_CSS_ATTRS`(style 與 SVG 呈現屬性、values、by),逐項理由寫在常數註解;`<style>` 元素之內容同 CSS 判定;`<template>` 內容遞迴.清單之依據為 DOMPurify 預設允許屬性中可載入資源者——**升版 dompurify 時須重新盤點**:比對 `node_modules/dompurify/dist/purify.cjs.js` 內組成 `DEFAULT_ALLOWED_ATTR` 之 `const html`、`const svg`、`const mathMl`、`const xml` 四個陣列之新增項,可載入資源者加入常數並補測試.
- 例外(不拒):超連結 `a`、`area` 與 MathML 元素之 `href`／`xlink:href`(須使用者動作);`form action`、`cite`、`usemap`(不自動載入);本套件 `styleSrcs` 之兩個 CDN `<link>`(以 `md2html('', { mergeStyle: false })` 取得網址清單,逐字相等;使用者寫入之 `<link>` 由清洗移除).
- CSS 判定(`isNoAccessCss`):先還原跳脫(`\十六進位` 與 `\字元`)、轉小寫,含 `image-set(`、`image(`、`cross-fade(`、`src(`、`@import`、`progid:` 或非 `data:`／`#`／空之 `url(` 即不允許(不解析 CSS,寧嚴).三個必守之點(2026-12-11,自查實測各有放行案例):①跳脫出之 `"`、`'`、`)` 不是語法字元,還原為 U+FFFD(否則 `url(\)/../x)`、`url('\')/../x')` 被讀成空值);②`url(` 與值之間只認 CSS 空白(tab、LF、FF、CR、半形空格),不用 `\s`(否則不換行空白、全形空白之後的 `data:` 被當成 data:,瀏覽器則視為相對路徑);③空值只認無引號或成對空字串(`url(' )…')` 引號內之 `)` 不結束 url).超界跳脫(大於 U+10FFFF)還原為 U+FFFD.`srcset` 依 HTML 之候選解析(`getSrcsetUrls`:網址不含空白,尾端逗號分隔候選,描述子之圓括號內逗號不分隔,且**括號不巢狀**,第一個 `)` 即離開),各候選皆須合規.兩者之掃描須為線性(R-SCAN-01);改寫樣式時以改前之版本隨機對拍,判定結果不得改變.
- why 兩段檢查(缺一即漏):①登記時 `regImg` 對不允許之引用仍給佔位符而 `fpsImg[i] = null`:否則 `file:`、`javascript:` 等之 src 被 DOMPurify 靜默移除、處數亦不準;②輸出時 `chkImgFdLimit(mdh)`:數 `src="佔位符"` 中 `fpsImg[N] === null` 者(含落於 `<textarea>`、`<title>` 文字內、DOM 看不到者),再以 jsdom 解析輸出掃全部元素之屬性——原始碼掃描(`walkTokens`→`cvPicRef`)掃不到而仍進入輸出之寫法(`<image src>`、`<kbd>`／`<code>` 起首之原樣文字、`<!-->` 與 `--!>` 之解析差異、`<template>` 內容,及 `<img>` 以外之一切元素)只有這一段抓得到.
- 檢查對象取「仍在輸出中者」(清洗移除者不計,與 `fillImgs` 只讀輸出中出現之佔位符一致),且不漏之依據:只有出現於輸出之佔位符編號對應之檔會被讀取,佔位符只由 `regImg` 產生(登記時已判定;`phImg` 隨機產生且避開 md、`htmlTemp` 與標題既有字串),其餘非佔位符之 `src` 一律由 DOM 掃描把關.
- 單一擁有者:`src/WMd2html.mjs` 之 `regImg`、`isInImgFd`、`regRefused`、`chkImgFdLimit` 與模組層 `IMG_FD_REF_ATTRS`、`IMG_FD_CSS_ATTRS`、`NS_MATHML`、`isNoAccessSrc`、`isNoAccessCss`、`getSrcsetUrls`.`md2html.mjs`(瀏覽器端)無此選項.
- 盤點指令:`git grep --untracked -nE "imgFdLimit|isInImgFd|isNoAccessSrc|isNoAccessCss|getSrcsetUrls|IMG_FD_|regRefused|chkImgFdLimit" -- src`;判準:`regRefused(` 呼叫恰 2 處(定義除外)(皆在 `regImg`)、`isInImgFd(` 呼叫恰 1 處(`regImg`)、`isNoAccessSrc` 之使用只在 `regImg` 與 `chkImgFdLimit`、`isNoAccessCss(` 呼叫恰 2 處(屬性與 `<style>` 內容,皆在 `chkImgFdLimit`)、`chkImgFdLimit(` 呼叫恰 1 處且位於 `getUnresolvedRefs(h)` 與 `fillImgs(h)` 呼叫之前、`resetRefs(cvOut(mdh))` 之後;另以 `git grep --untracked -nE "replaceAll\(|replace\(" -- src/WMd2html.mjs` 確認 `chkImgFdLimit(mdh)` 之後對輸出之取代只有 `fillImgs` 內之佔位符.新增任何讀圖或寫圖路徑時,須先經 `regImg`(R-IMGREF-01);新增任何寫入輸出之屬性時,判斷是否可載入資源.
- 站點全集與判準:

| 寫法 | 判準(給了 imgFdLimit 時) |
|---|---|
| md 語法圖(行內、參照式、註腳、表格、標題、清單、引用、連結內) | 經 `walkTokens`→`regImg`,有測試 |
| 原始 `<img>` 之 `src` | 經 `cvPicRef`→`regImg`,有測試 |
| `<image src>`、`<kbd>`／`<code>` 後之文字、`<!-->`／`--!>`、`<template>` | 由輸出 DOM 掃描拒絕,有測試 |
| `<textarea>`、`<title>` 文字內之 md 圖與 `<img>` | 由佔位符計數拒絕,有測試 |
| `file:`、`javascript:`、`http:`、`https:`、`//`、絕對路徑、`..`、UNC、`\\?\`(含指向夾內者)、其他磁碟 | reject,有測試 |
| 引用內之 `{title}` | 以取代後之路徑判定,有測試 |
| 落在他標籤屬性值內之圖片引用 | 以輸出之文字判定,有測試 |
| 限定夾內之 junction 指向夾外／經夾外 junction 指入夾內 | reject／允許,有測試 |
| `data:`、空值、`#…` | 允許,有測試 |
| CSS 空白以外之空白、跳脫出或引號內之引號與 `)`、`srcset` 描述子內多個 `(` | reject,有測試(2026-12-11 自查,修前放行) |
| 字串取代(`{title}`、`<li>` 加 style、Footnotes 之 h2)| 皆在檢查之前做完(規則⑤),有測試;屬性值內之類標籤文字不成為元素,前提為序列化器(jsdom 31／parse5 8)逸出屬性值內之 `<`,有測試釘住 |
| HTML 註解(含條件式註解) | 清洗移除,不進輸出(2026-12-11 探測,無獨立測試) |
| `srcset`(`img`、`source`)、`video` 之 `poster`／`src`、`audio`／`source`／`track`／`input`／`mglyph` 之 `src` | 只收 `data:`／`#`／空,有測試 |
| svg `image`／`feImage`／`pattern`／`textPath` 之 `href`／`xlink:href`、非超連結元素之 `href`、`background` | 同上,有測試 |
| `style` 屬性、`<style>` 內容、SVG 呈現屬性、`animateColor` 之 `values`／`by` 內之 `url()` 等 | 只收 `data:`／`#`／空,有測試 |
| 超連結 `a`／`area`、`form action`、`cite`、`usemap`、套件自身之樣式 `<link>` | 刻意不檢查,有測試 |
| `htmlTemp`(呼叫端提供) | 刻意不檢查,有測試 |

- 測試:`test/unit-imgFdLimit.test.mjs`(以 `spyFs` 替身使 `\\` 起首與指定路徑之 fs 呼叫拋錯,UNC 案不連網;junction 建於 `test/_tmp/` 內,`afterEach` 拆除).指令:`npx mocha --no-parallel "test/unit-imgFdLimit.test.mjs" --timeout 180000`.
- 變異(2026-12-11,主控之 mutcheck,改動行):見 `sgud/state/state.md`〈版本與驗證〉;等價判定者之理由:`getOptReader` 之 tag(只用於本套件不呼叫之 `get`)、`isPathInside` 第一道之 `path`／`includeSelf` 與第二道之 `path`(本用法同結果)、`catch` 分支清空後回 `undefined`(回傳值只供否定判斷)、`window.close()`(移除後無殘留資源;量測見 R-JSDOM-01).改動這幾行時須重判.
- 已知限制:①本套件自身之兩個 CDN 樣式表 `<link>` 仍寫入輸出,開啟 html 之程式可能連網(固定網址,不含使用者資料,md 無法改動;2026-12-11 裁示:維持,README 寫明此例外,要求主機完全不對外者由開啟端擋網路);②以實體路徑判定,限定夾內指向夾外之硬連結視為夾內檔(md 無法建立硬連結);③判定與讀檔之間若有他行程同時改寫限定夾內之路徑(如換成 junction),不在本選項防護內.
- 樣式類選項值依 R-STYLEOPT-01 限定格式,不能經 `<style>` 寫入元素;`chkImgFdLimit` 對 `<style>` 內容與非套件 `<link>` 之檢查自此無輸入可達,保留為縱深防護.
