import path from 'path'
import fs from 'fs'
import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import split from 'lodash-es/split.js'
import trim from 'lodash-es/trim.js'
import join from 'lodash-es/join.js'
import map from 'lodash-es/map.js'
import filter from 'lodash-es/filter.js'
import size from 'lodash-es/size.js'
import uniq from 'lodash-es/uniq.js'
import isbol from 'wsemi/src/isbol.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import replace from 'wsemi/src/replace.mjs'
import html2str from 'wsemi/src/html2str.mjs'
import pmSeries from 'wsemi/src/pmSeries.mjs'
import getFileTrueName from 'wsemi/src/getFileTrueName.mjs'
import getPathParent from 'wsemi/src/getPathParent.mjs'
import fsIsFile from 'wsemi/src/fsIsFile.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import chkPath from 'wsemi/src/chkPath.mjs'
import htmlEncode from 'wsemi/src/htmlEncode.mjs'
import isPathInside from 'wsemi/src/isPathInside.mjs'
import genID from 'wsemi/src/genID.mjs'
import wi from 'w-image-proc/src/WImageProc.mjs'
import md2html from './md2html.mjs'
import { replaceTags, removeEmptyLinks } from './_htmlScan.mjs'


//轉給md2html之opt鍵(樣式類選項21鍵與debug、funLog): 由本函數以讀取器取原值(不檢測, 由md2html檢測與提示)後轉給, 不展開opt(展開會再讀一次存取器)
//  md2html另有之linkBlank、tableHorizontalAlignmentCenter、funWalkTokens、mergeStyle由本函數自行組給
let keysToMd2html = [
    'tableBorderColor', 'fontFamilies', 'fontSizeUnit', 'fontSizeScale',
    'fontSizeDef', 'fontSizeH1', 'fontSizeH2', 'fontSizeH3', 'fontSizeH4', 'fontSizeH5', 'fontSizeH6', 'fontSizeP', 'fontSizeTab', 'fontSizeCode',
    'textAlignH1', 'textAlignH2', 'textAlignH3', 'textAlignH4', 'textAlignH5', 'textAlignH6',
    'imgWidthMax',
    'debug', 'funLog',
]

//opt之全部鍵: 於入口依此次序一次讀畢(快照, 每鍵一次), 其後改寫opt不影響該次轉換; debug與funLog在最後
let keysOpt = ['imgFdLimit', 'linkBlank', 'tableHorizontalAlignmentCenter', 'htmlTemp', 'imgConvertToBase64', 'funProcFpOut', ...keysToMd2html]


//imgConvertToBase64為true時, 內嵌於輸出html之圖片base64字元總量(各data URL長度之合計, 同圖多處引用逐處計)上限: 2^27字元, 約96MiB之PNG
//  依據(2026-10-29, Node v24.22.1, 1600x900雜訊PNG每張0.52MiB): 圖片不經DOM後, 處理之峰值記憶體隨base64總字元數線性成長(RSS約為其4.5~5倍, 堆積約1~2倍),
//  245張(1.78億字元)於堆積上限576MB下通過, 300張(2.18億字元)於堆積上限576MB下OOM, 於704MB下通過; 本上限(1.34億字元)於堆積上限576MB下有約1.3倍餘裕,
//  與字串長度上限(V8, 536,870,888字元)相距甚遠; 超過者請改用imgConvertToBase64: false
//  修前(圖片隨html進DOMPurify與jsdom, 堆積約為字元數之35倍): 預設堆積4288MB下約80~100MB之圖片即OOM中止行程(審計md2docx-run01 E1b)
const IMG_BASE64_MAX_CHARS = 2 ** 27


//imgFdLimit之參照清單: 輸出DOM中可載入資源之屬性, 依清洗器(DOMPurify)預設允許屬性逐一歸類; 值須為data:、只有錨點(#…)或空值, <img>之src另依本機圖規則
//  src: video, audio, source, track, input, mglyph等載入該位址
//  srcset: img與source之候選圖, 逐一判定
//  poster: video之封面圖
//  background: body, table, td等之背景圖
//  href, xlink:href: SVG之image, feImage, pattern, textPath等引用該位址; 超連結(a, area, MathML之元素)須使用者動作故不在內; <link>另准本套件自身之樣式表
//  未列而允許之屬性不載入資源: action與cite(須使用者動作或不載入), usemap(頁內錨點), xmlns(命名空間), id等參照
const IMG_FD_REF_ATTRS = ['src', 'srcset', 'poster', 'background', 'href', 'xlink:href']

//  其值經CSS解析者(style屬性, SVG呈現屬性與動畫之values, by; 另<style>元素之內容), 以url()等函數載入資源
const IMG_FD_CSS_ATTRS = ['style', 'fill', 'stroke', 'filter', 'clip-path', 'mask', 'marker-start', 'marker-mid', 'marker-end', 'color-profile', 'values', 'by']

const NS_MATHML = 'http://www.w3.org/1998/Math/MathML'


//不存取任何外部資源之位址: 空值, 錨點與data:
let isNoAccessSrc = (src) => src === '' || /^(?:#|data:)/i.test(src)


//CSS值是否不存取外部資源: 先還原CSS跳脫(使\75rl(…)現形), url()之內容只准data:、錨點與空值;
//  其他可載入資源之寫法(image-set(), image(), cross-fade(), src(), @import, IE之progid:濾鏡)不論其內容一律不准; 不剔除註解(避免字串內之註解記號遮蔽其後內容)
//  跳脫出之引號與)不是語法字元(url()不因而結束), 還原為U+FFFD; url()之值前後只認CSS之空白(tab, LF, FF, CR, 半形空格),
//  其他空白(如不換行空白)屬位址之一部分; 空值僅限無引號或成對之空字串; 樣式內不得有相鄰之空白量詞(空白長時耗時成平方, R-SCAN-01)
let isNoAccessCss = (v) => {
    let t = v.replace(/\\(?:([0-9a-f]{1,6})(?:\r\n|[\t\n\f\r ])?|([\s\S]))/gi, (m, hex, ch) => {
        let c = ch
        if (hex !== undefined) {
            let cp = parseInt(hex, 16)
            c = cp > 0x10FFFF ? '\u{FFFD}' : String.fromCodePoint(cp)
        }
        return /["')]/.test(c) ? '\u{FFFD}' : c
    }).toLowerCase()
    return !/image-set\(|image\(|cross-fade\(|src\(|@import|progid:|url\((?![\t\n\f\r ]*(?:(?:["'][\t\n\f\r ]*)?(?:data:|#)|(?:(?:"[\t\n\f\r ]*"|'[\t\n\f\r ]*')[\t\n\f\r ]*)?\)))/.test(t)
}


//取出srcset之各候選位址(依HTML之解析規則: 位址為不含空白之一段, 尾端逗號分隔候選; 否則略過描述子至括號外之逗號, 括號不巢狀)
let getSrcsetUrls = (v) => {
    let urls = []
    let re = /[\t\n\f\r ,]*([^\t\n\f\r ]+)/y
    let m
    while ((m = re.exec(v)) !== null) {
        let url = m[1]
        if (url.endsWith(',')) {
            let n = url.length //逐字自尾端去逗號, 不用/,+$/(位址中間之連續逗號會使其耗時成平方)
            while (url[n - 1] === ',') {
                n--
            }
            url = url.slice(0, n)
        }
        else {
            let inParens = false
            let i = re.lastIndex
            for (; i < v.length; i++) {
                if (v[i] === '(') {
                    inParens = true
                }
                else if (v[i] === ')') {
                    inParens = false
                }
                else if (v[i] === ',' && !inParens) {
                    break
                }
            }
            re.lastIndex = i
        }
        urls.push(url)
    }
    return urls
}


/**
 * Markdown檔轉Html檔
 *
 * 樣式類選項(opt.tableBorderColor至opt.imgWidthMax)之值寫入<style>或圖片之style屬性：給了而不合各鍵所列格式者改用預設(不reject)，undefined與null視為未給。下列之空白(fontFamilies除外)僅指tab、換行(LF、FF、CR)與半形空格；顏色、字型大小、對齊與最大寬度之字串可加!important
 *
 * @param {String} fpIn 輸入來源Markdown檔位置字串，不存在(含非字串)時reject 'fpIn does not exist'(訊息不帶路徑)；為符號連結者跟進，標題與圖片相對路徑以傳入之路徑為準
 * @param {String} fpOut 輸入轉出Html檔位置字串。須為可寫入之檔案路徑字串(不含NUL字元，不以分隔字元結尾，不為根、'.'、'..')，否則於任何轉換之前reject，訊息為 'invalid fpOut: must be a non-empty string'、'invalid fpOut: must not contain a NUL character' 或 'invalid fpOut: must be a file path'(不含傳入之值)；有給funProcFpOut時此處仍須有效，funProcFpOut回傳之路徑則不另檢查
 * @param {Object} [opt={}] 輸入設定物件，預設{}。須為一般物件(原型為Object.prototype或null)，只讀其自有屬性，不讀原型鏈上之鍵；各鍵於呼叫當下讀取一次，其後改寫不影響該次轉換；給了而非一般物件(陣列、函數、類別實例、原始值等)時依opt.imgFdLimit之規定reject
 * @param {Boolean} [opt.linkBlank=true] 輸入連結是否為另開新頁布林值，預設true
 * @param {Boolean} [opt.tableHorizontalAlignmentCenter=true] 輸入表格是否水平置中布林值，預設true
 * @param {String} [opt.tableBorderColor='#666'] 輸入表格邊框顏色 (CSS color)。格式：'#'加3、4、6或8位十六進位；rgb()、rgba()、hsl()、hsla()且括號內只含數字、逗號、小數點、%與空白；或只含英文字母之具名色字
 * @param {string[]} [opt.fontFamilies=['Microsoft JhengHei','Avenir','Helvetica','Arial','sans-serif']] 輸入內文字型優先順序列表。格式：非空陣列，各項為只含Unicode字母數字、空白(tab與Unicode空白分隔字元，不含換行)、'-'、'_'、','與成對之單或雙引號之字串；任一項不合則整個列表改用預設。寫入時不含引號之項目外包單引號，整項即完整引號字串(或以逗號分隔之多個完整引號字串與不含引號之名稱)之項目(如"'Times New Roman'")照原樣不再重複包引號，引號只包住項內一部分者(如'Arial "Foo"')仍外包單引號
 * @param {String} [opt.fontSizeUnit='pt'] 輸入字型大小單位字串，可使用例如'pt'、'px'等，預設'pt'。格式：CSS長度單位(px、pt、pc、in、cm、mm、q、em、rem、ex、ch、cap、ic、lh、vw與vh類、cq類)或%
 * @param {Number} [opt.fontSizeScale=1] 輸入字型大小縮放倍率數字，預設1。格式：大於等於0之有限數字或數字字串，且與最大基數20之積須為有限數(約Number.MAX_VALUE/20以下，超過者視為不合格式而改用預設，不輸出Infinity)
 * @param {Number|String} [opt.fontSizeDef] 輸入內文字型大小數字或字串，例如12或'14px'，預設為12*fontSizeScale+fontSizeUnit。格式：有效有限正數n(寫入n*fontSizeScale+fontSizeUnit，同預設之算式，與fontSizeScale之積須為有限數；包裝物件、bigint不收)；字串型之數字或數字加單位(數值須為有限數，單位限fontSizeUnit格式所列者，照用不乘倍率)，或CSS字型大小關鍵字(如'small'、'x-large'、'smaller'、'inherit')
 * @param {Number|String} [opt.fontSizeH1] 輸入h1字型大小數字或字串，預設為20*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {Number|String} [opt.fontSizeH2] 輸入h2字型大小數字或字串，預設為16*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {Number|String} [opt.fontSizeH3] 輸入h3字型大小數字或字串，預設為14*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {Number|String} [opt.fontSizeH4] 輸入h4字型大小數字或字串，預設為12*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {Number|String} [opt.fontSizeH5] 輸入h5字型大小數字或字串，預設為12*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {Number|String} [opt.fontSizeH6] 輸入h6字型大小數字或字串，預設為12*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {Number|String} [opt.fontSizeP] 輸入p字型大小數字或字串，預設為12*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {Number|String} [opt.fontSizeTab] 輸入表格文字字型大小數字或字串，預設為11*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {Number|String} [opt.fontSizeCode] 輸入程式碼區塊字型大小數字或字串，預設為10*fontSizeScale+fontSizeUnit，格式同fontSizeDef
 * @param {String} [opt.textAlignH1='left'] 輸入h1對齊方式，例如'left'、'center'、'right'，預設'left'。格式：left、right、center、justify、justify-all、start、end、match-parent、inherit、initial、unset、revert、revert-layer
 * @param {String} [opt.textAlignH2='left'] 輸入h2對齊方式，預設'left'，格式同textAlignH1
 * @param {String} [opt.textAlignH3='left'] 輸入h3對齊方式，預設'left'，格式同textAlignH1
 * @param {String} [opt.textAlignH4='left'] 輸入h4對齊方式，預設'left'，格式同textAlignH1
 * @param {String} [opt.textAlignH5='left'] 輸入h5對齊方式，預設'left'，格式同textAlignH1
 * @param {String} [opt.textAlignH6='left'] 輸入h6對齊方式，預設'left'，格式同textAlignH1
 * @param {Number|String} [opt.imgWidthMax=null] 輸入圖片樣式給予最大寬度，可輸入數字500單位為px，或是字串例如'100%'，預設null。格式：大於等於0之有限數字或數字字串(單位px；數值-0同0，帶負號之字串不收)；數字加單位之字串(數值須為有限數，單位限fontSizeUnit格式所列者)；或none、max-content、min-content、fit-content、stretch、inherit、initial、unset、revert、revert-layer
 * @param {Boolean} [opt.debug=false] 輸入是否輸出警告布林值，須恰為true才生效，預設false。上列樣式類選項給了而不合格式、linkBlank、tableHorizontalAlignmentCenter、htmlTemp、imgConvertToBase64、funProcFpOut給了而非預期型別、或該鍵之讀取拋錯(存取器拋錯)時，警告其鍵名與預設值(不含傳入之值)，同一行程相同之警告只輸出一次
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，預設null。(1)上述debug警告：格式為(msg, { fn, reason, key })=>{}，僅debug為true時使用，未給則用console.warn。(2)圖表編號後仍對不上之{…}警告(其所列為md原文)：未給funLog(或非函數)時只以console.log輸出一行筆數('warning: N reference(s) match no figure/table name'，不含原文)；給了函數則改交funLog(msg, { fn, reason: 'unresolved', names })，msg同上之筆數訊息，原文{…}之陣列只在names，不再輸出至console，不須debug；檢查本身失敗時msg為'warning: failed to check unresolved references'、第二參數為{ fn, reason: 'failed', err }。funLog之拋錯與回傳之rejection皆忽略，不中斷轉換
 * @param {String} [opt.htmlTemp=null] 輸入模板字串，其內須取代{title}與{html}，{title}取代為來源檔名(不含副檔名)經HTML逸出(& < > " ' 與`轉為字元參照)之字串，預設null
 * @param {Boolean} [opt.imgConvertToBase64=true] 輸入本機圖片是否自動轉Base64內嵌布林值，預設true。md語法圖與原始<img>標籤之src皆以md所在資料夾解析路徑(絕對路徑則照用)，原始<img>之src值可為雙引號、單引號或無引號，同一行(同一段文字)可有任意多個，只處理<img>標籤之src屬性(data-src與其他標籤之src不處理)，程式碼區塊與行內程式碼內之文字不視為圖片引用；原始<img>之src值照字面解讀，字元參照(&…;)與百分比編碼不解碼；圖片檔為符號連結者跟進；具通訊協定(如https:、data:)之網址不處理；src內之{title}先取代為來源檔名(不含副檔名，不逸出)才解析路徑，故檔名或所寫路徑本身含{title}字面之圖檔無法引用。true時輸出為自足html，各圖重新編碼為PNG內嵌，圖片總量過大(base64合計超過上限)則reject。false時不讀取、不轉碼，圖片src改寫為本機絕對路徑(Windows為反斜線形式，Word可解析；正斜線與百分比編碼不可)，輸出html不可攜，僅供同機之後續處理(如轉Word)。兩種模式下，圖片檔不存在皆reject，訊息列出全部缺圖路徑
 * @param {String} [opt.imgFdLimit=null] 輸入限定輸出中可載入資源之來源之資料夾字串，用於處理不受信任之md(例如服務端轉換請求之md時傳入其作業夾)，未給(undefined、null)不限。給了須為非空、非純空白(含全形空白與不換行空白)且不含NUL字元之字串，否則reject 'invalid opt.imgFdLimit: must be a non-empty string'(非字串或空字串)、'invalid opt.imgFdLimit: must be a non-blank string'(純空白)或 'invalid opt.imgFdLimit: must not contain a NUL character'(不改用預設)，經path.resolve後為限定資料夾(相對路徑依工作目錄)；另非一般物件之opt(陣列、類別實例、原始值、函數)不論是否帶本鍵皆reject 'invalid opt: must be a readable object'。給了有效值時，md轉出內容(不含htmlTemp)之各參照須合於下列規則，否則reject：(1)<img>之src(md語法圖與原始<img>)須為解析後位於限定資料夾內之本機檔(依實體位置判定，跟進junction與符號連結；限定資料夾本身不算)或data: URL；空值與只有錨點(#…)者無外部存取，維持原樣。其餘一律不允許：絕對路徑或..跳出限定資料夾、其他磁碟、\\起首之路徑(UNC、裝置命名空間與\\?\寫法，即使指向限定資料夾內亦同；以字串判定，不存取該路徑)、通訊協定(http:、https:、file:等)、協定相對(//)，以及輸出中未經本套件登記之相對路徑(如寫成<image>標籤者)。(2)其他可載入資源之參照只收data: URL、只有錨點(#…)與空值(不收任何路徑或網址)：srcset(各候選逐一判定)、poster、非<img>之src(video、audio、source、track、input、mglyph等)、background、href與xlink:href(svg之image、feImage、pattern、textPath等；超連結a、area與MathML元素除外)、style屬性與<style>內容與SVG呈現屬性(fill、stroke、filter、clip-path、mask、marker-start/mid/end、color-profile)及動畫之values、by內之url()；該等CSS值中之image-set()、image()、cross-fade()、src()、@import與progid:一律不收(CSS跳脫先還原後判定)。須使用者動作者(超連結、form action)與不載入者(cite、usemap)不在內；本套件自身之兩個樣式表<link>(highlight.js與KaTeX之CDN)不受限，開啟html之程式可能連網取得。判定以{title}等字串取代後之最終內容為準，先於未解析引用之警告、缺圖檢查與讀取任何圖檔，reject訊息固定且只含處數(如 '2 resource reference(s) are not allowed by opt.imgFdLimit')，不含路徑或網址。兩種imgConvertToBase64模式皆適用
 * @param {Function} [opt.funProcFpOut=null] 輸入處理輸出檔名函數，函數會傳入{fpOut,pretitle}，分別為原始輸出檔位置與提取Markdown內pretitle區文字，須回傳輸出檔位置，可為sync或async(回傳值一律await，thenable亦可)，預設null
 * @returns {Promise} 回傳Promise，resolve回傳成功訊息，reject一律回傳Error物件(說明在message)；opt.funProcFpOut所拋或reject之值則原樣傳出
 * @example
 *
 * import w from 'wsemi'
 * import WMd2html from './src/WMd2html.mjs'
 * //import WMd2html from 'w-md2html/src/WMd2html.mjs'
 * //import WMd2html from 'w-md2html'
 *
 * async function test() {
 *
 *     let fpIn = `./test/report.md`
 *     let fpOut = `./test/report.html`
 *     let opt = {
 *         imgWidthMax: '500px',
 *         funProcFpOut: (msg) => {
 *             console.log('msg', msg)
 *             return msg.fpOut
 *         },
 *     }
 *
 *     let r = await WMd2html(fpIn, fpOut, opt)
 *     console.log(r)
 *     // => ok
 *
 *     w.fsDeleteFile(fpOut)
 *
 * }
 * test()
 *     .catch((err) => {
 *         console.log('catch', err)
 *     })
 *
 */
async function WMd2html(fpIn, fpOut, opt = {}) {

    //opt之讀取(dspec 輸入參數之檢測機制 V4、V5、K3): 只讀一般物件之自有屬性(不讀原型鏈), 每鍵只取一次, 讀取拋錯者視為未給
    //  只有imgFdLimit為K3例外之鍵(見下); 其餘鍵未給(undefined, null)取預設, 給了而非預期之型別者取預設, opt.debug時提示(不含值)
    let rd = getOptReader('w-md2html WMd2html', opt, { keys: keysOpt })

    //fontFamilies, 陣列者取副本(其後改寫該陣列亦不影響該次轉換); 複製時拋錯者照原值, 由md2html判為不合格式
    let fontFamilies = rd.read('fontFamilies')
    try {
        fontFamilies = Array.isArray(fontFamilies) ? Array.from(fontFamilies) : fontFamilies
    }
    catch (err) {
        //複製時拋錯者照原值
    }

    //imgFdLimit, 限定輸出中可載入資源之來源, 未給(undefined, null)不限; 屬資料範圍之K3例外: 給了而非字串、為空、純空白或含NUL字元即拒, 不改用預設
    //  以getOptReader之strictPath嚴格讀取(路徑類之K3例外鍵之單一實作, 判定與訊息同chkPath; 讀取一次, 讀取拋錯亦拒); 既讀本鍵, 非一般物件之opt(陣列, 類別實例, 原始值, 函數)一律拒(不論是否帶本鍵), 未給(undefined, null)之opt照常
    //  nonBlank: 純空白(trim後為空, 含全形空白與不換行空白)拒收, 與過去「trim後為空即拒」同; 較過去另拒含NUL字元之路徑
    let imgFdLimit = null
    let vImgFdLimit = rd.strictPath('imgFdLimit', null, { nonBlank: true })
    if (vImgFdLimit !== null) {
        imgFdLimit = path.resolve(vImgFdLimit)
    }

    //linkBlank
    let linkBlank = rd('linkBlank', true, isbol, 'a boolean', 'true')

    //tableHorizontalAlignmentCenter
    let tableHorizontalAlignmentCenter = rd('tableHorizontalAlignmentCenter', true, isbol, 'a boolean', 'true')

    //check, 跟進符號連結(指向一般檔案者照常轉換)
    if (!fsIsFile(fpIn, { followLink: true })) {
        return Promise.reject(new Error('fpIn does not exist')) //不回顯路徑(dspec V20, K9), 與w-md2docx之'fpInMd does not exist'同
    }

    //fpOut之入口檢查(R-FPOUT-01): 須為可寫入之檔案路徑字串(非字串、空字串、含NUL、以分隔字元結尾或為根/./..者拒), 於任何轉換之前reject, 訊息為chkPath之說明字串(不含傳入之值)
    //  本函數之reject一律為Error(R-REJECT-01)
    //  why: 過去不檢查, 無效之fpOut(undefined, 非字串, 空字串)要等轉換完才於writeFileSync拋出與fpOut無關之TypeError/ENOENT(缺圖等其他錯誤亦先於此現身, 難以辨認肇因)
    //  只檢查傳入之fpOut, funProcFpOut回傳之路徑不在此檢查(寫入時由fs處理)
    let msgFpOut = chkPath(fpOut, 'fpOut', { file: true })
    if (msgFpOut !== '') {
        return Promise.reject(new Error(msgFpOut))
    }

    //轉絕對路徑
    fpIn = path.resolve(fpIn)
    // console.log('fpIn', fpIn)

    //fdIn
    let fdIn = getPathParent(fpIn)

    //htmlTemp
    let htmlTemp = rd('htmlTemp', null, isestr, 'a non-empty string', 'the built-in template')
    if (htmlTemp === null) {
        htmlTemp = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta http-equiv="Cache-Control" content="no-siteapp"/>
    <meta name="renderer" content="webkit" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <title>{title}</title>
</head>
<body style="padding:20px; margin:0; overflow-y:auto;">
    {html}
</body>
</html>
`
    }

    //imgConvertToBase64
    let imgConvertToBase64 = rd('imgConvertToBase64', true, isbol, 'a boolean', 'true')

    //funProcFpOut
    let funProcFpOut = rd('funProcFpOut', null, isfun, 'a function', 'none')

    let getPretitle = (md) => {
        let s = split(md, '\n')
        let pretitle = ''
        each(s, (v, k) => {
            if (v.indexOf(' pretitle ') >= 0) {
                pretitle = get(s, k + 1, '') //取有pretitle的下一列
                pretitle = trim(pretitle) //因整行須trim
                return false //跳出
            }
        })
        return pretitle
    }

    //找屬性, attrs為標籤名稱之後的屬性字串, 回傳第一個名稱(不分大小寫, 須完整相等)為name者{value: 屬性值, index: 該屬性(含名稱, 等號與值)於attrs之起點, length: 其長度}, 無此屬性回傳null
    //  屬性值可為雙引號, 單引號或無引號(至空白或>為止, 含/與=), 可含>與另一種引號; 屬性不帶值時value為空字串; 空白只認html之空白字元(不含U+00A0), 與html解析器一致
    let findAttr = (attrs, name) => {
        let reAttr = /([^ \t\n\f\r"'<>/=]+)(?:[ \t\n\f\r]*=[ \t\n\f\r]*(?:"([^"]*)"|'([^']*)'|([^ \t\n\f\r>]+)))?/g
        let m = reAttr.exec(attrs)
        while (m !== null) {
            if (m[1].toLowerCase() === name) {
                return { value: m[2] ?? m[3] ?? m[4] ?? '', index: m.index, length: m[0].length }
            }
            m = reAttr.exec(attrs)
        }
        return null
    }

    //取屬性值, 無此屬性回傳null, 屬性不帶值回傳空字串
    let getAttr = (attrs, name) => {
        let a = findAttr(attrs, name)
        return a === null ? null : a.value
    }

    //取圖表名, 只取「圖n」「表n」所在之文字: 圖片與圖題寫在同一行時, 有src之<img>須先移除, 否則html2str會將其轉為「alt [src]」併入圖表名, 使圖表名對不上內文之{圖表名}
    //  以註解或標籤為單位由左而右掃描(replaceTags, 屬性值可含<與>), 故註解內或其他標籤屬性值內的「<img」字樣不會被當成圖片; 移除圖片後留下之無文字連結(<a href><img></a>)亦移除, 否則html2str會輸出其href
    //  無src(含src為空)之<img>維持原狀(html2str僅輸出alt), 沒有移除任何圖片時該行與修正前完全相同; 有移除圖片時, 若轉為純文字後已不含「圖n」(原本只在被移除之img屬性或其他標籤之屬性內)則非圖題, 回傳null不登記, 避免以空名稱或他字覆寫真正之圖題
    let getItemName = async (v, type) => {
        let rm = false
        let t = replaceTags(v, (m, name, attrs) => {
            if (name.toLowerCase() === 'img' && getAttr(attrs, 'src')) {
                rm = true
                return '\u0001' //以記號標示被移除之圖片位置, 供下方判斷連結是否因此變空
            }
            return m
        })
        if (rm) {
            //連結之內容只剩空白, 標籤, 註解與被移除之圖片(至少一個)時, 連結一併移除; 原本就沒有文字之連結(與圖片無關者)不動
            t = removeEmptyLinks(t, '\u0001')
            t = t.replaceAll('\u0001', '')
        }
        t = await html2str(t)
        if (rm && t.indexOf(`${type}n`) < 0) {
            return null
        }
        t = replace(t, `${type}n`, '')
        t = trim(t)
        return `{${t}}`
    }

    //取得輸出(最終html)之可見文字中仍殘留之{…}(即圖表編號與模板符號取代後仍對不上任何圖表名者): 以渲染後之html為準, 移除程式碼(code, pre)、數學式(math, katex)、style與script後, 於區塊邊界以換行分隔之文字取出
    //  文字節點內之空白(含軟換行)依html規則視為單一空白; 被移除之元素與區塊邊界以換行取代, 故不會拼出原文不存在之字串, 也不會將跨越程式碼或區塊之大括號視為一對
    //  屬性值(alt, title, href)不是可見文字不檢查; 逸出之大括號在輸出中是可見文字故會列出; math與katex: KaTeX同時輸出MathML與顯示層(後者含字面之大括號, 如\{x\}); style: 其內容不是可見文字, 折疊空白後套件自身之樣式與自訂模板(htmlTemp)內之style皆可能出現單行之{…}; script: 使用者內容中者已於md2html清洗時移除, 自訂模板(htmlTemp)中者仍在
    //  inline以外之元素皆視為區塊(清洗後只剩標準html/svg元素, 預設顯示皆已知), 不依CSS實際顯示
    let getUnresolvedRefs = async (html) => {
        let inlineTags = new Set(['a', 'abbr', 'acronym', 'audio', 'b', 'bdi', 'bdo', 'big', 'button', 'canvas', 'cite', 'data', 'del', 'dfn', 'em', 'embed', 'font', 'i', 'iframe', 'img', 'input', 'ins', 'kbd', 'label', 'mark', 'meter', 'nobr', 'object', 'output', 'picture', 'progress', 'q', 'rp', 'rt', 'ruby', 's', 'samp', 'select', 'small', 'source', 'span', 'strike', 'strong', 'sub', 'sup', 'svg', 'textarea', 'time', 'tt', 'u', 'var', 'video', 'wbr'])
        let clib = 'jsdom'
        let { JSDOM } = await import(clib)
        let { window } = new JSDOM(html)
        let doc = window.document
        let box = doc.body
        let tw = doc.createTreeWalker(box, window.NodeFilter.SHOW_TEXT)
        let nds = []
        while (tw.nextNode()) {
            nds.push(tw.currentNode)
        }
        each(nds, (nd) => {
            nd.nodeValue = nd.nodeValue.replace(/[ \t\n\f\r]+/g, ' ')
        })
        each(box.querySelectorAll('code, pre, style, script, math, .katex, .katex-error'), (el) => {
            el.replaceWith('\n')
        })
        each(box.querySelectorAll('*'), (el) => {
            if (!inlineTags.has(el.localName)) {
                el.before('\n')
                el.after('\n')
            }
        })
        let txt = box.textContent.replace(/ {2,}/g, ' ') //相鄰文字節點各自折疊後可能留下連續空白
        window.close()
        return uniq(filter(txt.match(/\{[^{}\n]*\}/g), (m) => /[^{}\s]/.test(m))) //大括號內只有空白者不算; 分兩步判定, 單一樣式於未閉合之{後文字長時耗時成平方
    }

    let cvItemNum = async(md, type) => {
        let s = split(md, '\n') //不能用sep避免md內手動分行消失
        let i = 0
        let rs = []
        let kp = {}
        await pmSeries(s, async (v) => {
            let vv = v
            if (v.indexOf(`${type}n`) >= 0) {
                i++

                //圖表編號
                let nn = `${type}${i}`

                //更新成圖表編號
                vv = replace(v, `${type}n`, nn)

                //儲存圖表名對應之圖表編號
                let t = await getItemName(v, type)
                if (t !== null) {
                    kp[t] = nn
                }
                // console.log(t, '-->', kp[t])

            }

            //儲存圖表編號
            rs.push(vv)

        })

        //取代圖表名為對應圖表編號
        let h = join(rs, '\n')
        each(kp, (v, k) => {
            // h = replace(h, k, v)
            h = h.replaceAll(k, v)
        })

        return h
    }

    //本機圖片引用: md語法圖(image token)與原始<img>標籤(html token, cvPicRef)皆於walkTokens只登記並暫以佔位符取代src, 待md2html完成後再依imgConvertToBase64一次寫入(fillImgs)
    //  why 佔位符: ①DOMPurify會移除值為Windows絕對路徑(C:\...)之src(視為未知通訊協定), 絕對路徑只能於清洗之後寫入; ②圖片之data URL不經marked, DOMPurify與jsdom, 其堆積不隨圖片總量放大(清洗後堆積約為html字元數之35倍)
    //  路徑一律以md所在資料夾解析(絕對路徑照用), 同一檔共用一個佔位符; 空值, 具通訊協定(https:, data:, file:等), 協定相對(//)與錨點(#)者非本機圖, 維持原值不處理
    //  引用內之{title}於解析路徑之前先取代(md轉出內容之其餘{title}於其後由cvOut取代); 是否為本機圖以所寫之引用判定, 故來源檔名以#起首者(#a.md之{title}.png)仍為本機圖
    //  有imgFdLimit時: 不允許之引用亦給佔位符(fpsImg之值為null), 使其於輸出中現形而由chkImgFdLimit計數並拒絕(否則file:等之src被清洗移除後靜默消失)
    let phImg = '' //佔位符前綴, 讀入md後決定
    let fpsImg = [] //已登記之圖片絕對路徑, 佔位符之編號即其索引; null為imgFdLimit不允許之引用
    let refsImg = [] //各編號首次登記時之引用文字({title}已取代), 供resetRefs還原
    let kpFpImg = {} //絕對路徑對應之編號

    //imgFdLimit之本機圖判定: 先以字串判定, 不合者不存取檔案系統(避免對網路分享發出連線): \\起首(UNC, 裝置命名空間與\\?\寫法)及與限定夾不同根(其他磁碟)者不允許;
    //  其餘依實體位置判定(跟進junction與符號連結), 限定夾本身不算; 無從判定(如無權限, 懸空連結)而拋錯者不允許
    let isInImgFd = (ref, fp) => {
        if (/^[\\/]{2}/.test(ref) || !isPathInside(path.parse(imgFdLimit).root, fp, { path, includeSelf: true })) {
            return false
        }
        try {
            return isPathInside(imgFdLimit, fp, { path, real: true })
        }
        catch (err) {
            return false
        }
    }

    let regRefused = (ref) => {
        fpsImg.push(null)
        refsImg.push(ref)
        return `${phImg}${size(fpsImg) - 1}`
    }

    let regImg = (ref) => {
        let isLocal = isestr(ref) && !/^(?:[A-Za-z][A-Za-z0-9+.-]+:|\/\/|#)/.test(ref) //協定至少2字元, 故磁碟代號(C:\)不誤判為協定
        ref = replace(ref, '{title}', nameIn)
        if (!isLocal) {
            if (imgFdLimit !== null && !isNoAccessSrc(ref)) {
                return regRefused(ref)
            }
            return null
        }
        let fp = path.resolve(fdIn, ref)
        if (imgFdLimit !== null && !isInImgFd(ref, fp)) {
            return regRefused(ref)
        }
        if (kpFpImg[fp] === undefined) {
            kpFpImg[fp] = size(fpsImg)
            fpsImg.push(fp)
            refsImg.push(ref)
        }
        return `${phImg}${kpFpImg[fp]}`
    }

    //原始<img>標籤之src: 於walkTokens對html token(區塊與行內)之text呼叫, 故程式碼區塊與行內程式碼(非html token)內之文字不處理
    //  以getItemName同一掃描函數(replaceTags)逐標籤處理, 一段文字可有任意多個<img>(不分行, 標籤屬性可跨行); 只處理<img>標籤(不分大小寫)之src屬性, 屬性名稱須完整相等(data-src, 他標籤之src皆不是, 註解內之<img>亦不處理)
    //  src值可為雙引號, 單引號或無引號(依html解析器規則, 見findAttr), 同一標籤有多個src時只取第一個(與html解析器一致); 本機圖整個src屬性改寫為src="佔位符"(一律雙引號), 之後與md語法圖同一流程由fillImgs填入; 非本機圖, 空值與無src者原樣保留
    let cvPicRef = (html) => {
        return replaceTags(html, (m, name, attrs) => {
            if (name.toLowerCase() !== 'img') {
                return m
            }
            let a = findAttr(attrs, 'src')
            if (a === null) {
                return m
            }
            let ph = regImg(a.value)
            if (ph === null) {
                return m
            }
            return `<${name}${attrs.slice(0, a.index)}src="${ph}"${attrs.slice(a.index + a.length)}>`
        })
    }

    //未成為src屬性之佔位符還原為原引用: 畸形之引號可使原始碼中之<img>落在他標籤之屬性值內(其引號於輸出為&quot;), 該處不是圖片, 不得留下佔位符
    //  還原之文字須受imgFdLimit檢查(如落在srcset內), 故於檢查之前呼叫; 引用文字原即屬性值之寫法, 只逸出"與<, >
    let resetRefs = (h) => {
        return h.replace(new RegExp(`src="${phImg}\\d+"|${phImg}(\\d+)`, 'g'), (m, i) => {
            return i === undefined ? m : refsImg[i].replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        })
    }

    //imgFdLimit之檢查: md轉出內容(不含htmlTemp)之每一處可載入資源之參照, 有不允許者reject, 訊息固定且只含處數; 須於缺圖檢查與讀取任何圖檔之前呼叫
    //  傳入之mdh須已做完全部字串取代(即寫入輸出之內容), 其後只准fillImgs寫入佔位符
    //  ①不允許之佔位符(登記時已判定, 含落於<textarea>, <title>等文字內者)
    //  ②輸出DOM(含<template>內容)之各元素: <img>之src非佔位符者(原始碼掃描不到而仍進入輸出之寫法, 如<image>標籤, <kbd>後之文字, <!-->之後等)只准空值, 錨點與data:;
    //    其餘參照依IMG_FD_REF_ATTRS與IMG_FD_CSS_ATTRS判定; <link>另准本套件自身之樣式表(清洗已移除使用者之<link>, 故輸出中者由本套件所加)
    let chkImgFdLimit = async (mdh) => {
        let n = 0
        for (let m of mdh.matchAll(new RegExp(`src="${phImg}(\\d+)"`, 'g'))) {
            if (fpsImg[Number(m[1])] === null) {
                n++
            }
        }
        let clib = 'jsdom'
        let { JSDOM } = await import(clib)
        let { styleSrcs } = await md2html('', { mergeStyle: false }) //本套件自身之樣式表位址
        let { window } = new JSDOM(mdh)
        let rePh = new RegExp(`^${phImg}(\\d+)$`)
        let isAllowed = (el, name, v) => {
            if (name === 'src' && el.localName === 'img') {
                let m = rePh.exec(v)
                return (m !== null && Number(m[1]) < size(fpsImg)) || isNoAccessSrc(v) //已登記之佔位符: 允許者通過, 不允許者已於①計
            }
            if (name === 'srcset') {
                return getSrcsetUrls(v).every(isNoAccessSrc)
            }
            if (name === 'href' || name === 'xlink:href') {
                let isHyperlink = el.namespaceURI === NS_MATHML || el.localName === 'a' || el.localName === 'area'
                return isHyperlink || (el.localName === 'link' && styleSrcs.includes(v)) || isNoAccessSrc(v)
            }
            if (IMG_FD_REF_ATTRS.includes(name)) {
                return isNoAccessSrc(v)
            }
            return !IMG_FD_CSS_ATTRS.includes(name) || isNoAccessCss(v)
        }
        let chkRoot = (root) => {
            each(root.querySelectorAll('*'), (el) => {
                each(el.attributes, (attr) => {
                    if (!isAllowed(el, attr.name, attr.value)) {
                        n++
                    }
                })
                if (el.localName === 'style' && !isNoAccessCss(el.textContent)) {
                    n++
                }
                if (el instanceof window.HTMLTemplateElement) {
                    chkRoot(el.content)
                }
            })
        }
        chkRoot(window.document)
        window.close()
        if (n > 0) {
            throw new Error(`${n} resource reference(s) are not allowed by opt.imgFdLimit`)
        }
    }

    //輸出html之圖片src寫入: 先檢查各圖檔是否存在(缺圖一次列出全部), base64模式再檢查總量, 通過後才轉碼; 於md2html完成後呼叫, 此時html仍只含佔位符
    let fillImgs = async (h) => {

        //各圖於輸出中之引用次數, 未出現於輸出者(如被清洗移除)不檢查亦不處理
        let reImg = new RegExp(`src="${phImg}(\\d+)"`, 'g')
        let cnt = new Array(size(fpsImg)).fill(0)
        for (let m of h.matchAll(reImg)) {
            cnt[Number(m[1])]++
        }
        let ids = []
        each(cnt, (c, i) => {
            if (c > 0) {
                ids.push(i)
            }
        })

        //缺圖, 跟進符號連結(指向一般檔案者為存在)
        let fpsNo = filter(map(ids, (i) => fpsImg[i]), (fp) => !fsIsFile(fp, { followLink: true }))
        if (size(fpsNo) > 0) {
            throw new Error(`${size(fpsNo)} image file(s) do not exist:\n${join(fpsNo, '\n')}`)
        }

        //urls
        let urls = {}
        if (imgConvertToBase64) {

            //總量, 以原檔大小估算data URL長度(重新編碼為PNG後之大小須轉完才知, 於轉碼中再依實際長度檢查)
            let msgOver = (nChar, nb, bEst) => {
                let mb = (n) => (n / 1048576).toFixed(1)
                return `images are too large to embed as base64 (imgConvertToBase64=true): ${size(ids)} image file(s), ${mb(nb)} MB, ${bEst ? 'estimated ' : ''}${nChar} chars of base64 data in one html string, over the limit of ${IMG_BASE64_MAX_CHARS} chars (${mb(IMG_BASE64_MAX_CHARS)} MB of base64 text, about ${mb(IMG_BASE64_MAX_CHARS * 3 / 4)} MB of image data); set imgConvertToBase64=false to reference the image files by absolute path instead, or reduce the images`
            }
            let nb = 0 //原檔位元組合計(各圖一次)
            let nEst = 0 //data URL長度之估算(逐處計)
            each(ids, (i) => {
                let n = fs.statSync(fpsImg[i]).size
                nb += n
                nEst += Math.ceil(n / 3) * 4 * cnt[i]
            })
            if (nEst > IMG_BASE64_MAX_CHARS) {
                throw new Error(msgOver(nEst, nb, true))
            }

            //轉碼, 依序處理以限制同時暫存之圖片量; 各檔轉一次, 同檔多處引用共用同一字串
            let nChar = 0
            for (let i of ids) {
                let fp = fpsImg[i]
                if (!fsIsFile(fp)) {
                    fp = fs.realpathSync(fp) //符號連結: w-image-proc只收一般檔案, 改給指向之檔
                }
                urls[i] = await wi.base64(fp, 'png')
                nChar += size(urls[i]) * cnt[i]
                if (nChar > IMG_BASE64_MAX_CHARS) {
                    throw new Error(msgOver(nChar, nb, false))
                }
            }

        }
        else {

            //絕對路徑原樣寫入(不轉碼, 不編碼), 僅逸出屬性值內之&, ", <, >; Windows下path.resolve即為反斜線形式
            each(ids, (i) => {
                urls[i] = fpsImg[i].replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
            })

        }

        return h.replace(reImg, (m, i) => `src="${urls[i]}"`)
    }

    // //tableBorderColor
    // let tableBorderColor = get(opt, 'tableBorderColor', '')
    // if (!isestr(tableBorderColor)) {
    //     tableBorderColor = '#666'
    // }

    // //fontFamilies
    // let fontFamilies = get(opt, 'fontFamilies', [])
    // if (!isearr(fontFamilies)) {
    //     fontFamilies = ['Microsoft JhengHei', 'Avenir', 'Helvetica', 'Arial', 'sans-serif']
    //     // fontFamilies = ['Times New Roman', '標楷體'] //網頁使用, 因由左往右設定可不覆蓋無字元, 故可先設定Times New Roman再設定標楷體
    // }
    // fontFamilies = join(map(fontFamilies, (v) => {
    //     return `'${v}'`
    // }), ', ')

    // //fontSizeUnit
    // let fontSizeUnit = get(opt, 'fontSizeUnit', '')
    // if (!isestr(fontSizeUnit)) {
    //     fontSizeUnit = 'pt'
    // }

    // //fontSizeScale
    // let fontSizeScale = get(opt, 'fontSizeScale', '')
    // if (!isnum(fontSizeScale)) {
    //     fontSizeScale = 1
    // }
    // fontSizeScale = cdbl(fontSizeScale)

    // //fontSizeDef
    // let fontSizeDef = get(opt, 'fontSizeDef', '')
    // if (!isestr(fontSizeDef)) {
    //     fontSizeDef = 12 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeH1
    // let fontSizeH1 = get(opt, 'fontSizeH1', '')
    // if (!isestr(fontSizeH1)) {
    //     fontSizeH1 = 20 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeH2
    // let fontSizeH2 = get(opt, 'fontSizeH2', '')
    // if (!isestr(fontSizeH2)) {
    //     fontSizeH2 = 16 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeH3
    // let fontSizeH3 = get(opt, 'fontSizeH3', '')
    // if (!isestr(fontSizeH3)) {
    //     fontSizeH3 = 14 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeH4
    // let fontSizeH4 = get(opt, 'fontSizeH4', '')
    // if (!isestr(fontSizeH4)) {
    //     fontSizeH4 = 12 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeH5
    // let fontSizeH5 = get(opt, 'fontSizeH5', '')
    // if (!isestr(fontSizeH5)) {
    //     fontSizeH5 = 12 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeH6
    // let fontSizeH6 = get(opt, 'fontSizeH6', '')
    // if (!isestr(fontSizeH6)) {
    //     fontSizeH6 = 12 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeP
    // let fontSizeP = get(opt, 'fontSizeP', '')
    // if (!isestr(fontSizeP)) {
    //     fontSizeP = 12 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeTab
    // let fontSizeTab = get(opt, 'fontSizeTab', '')
    // if (!isestr(fontSizeTab)) {
    //     fontSizeTab = 11 * fontSizeScale + fontSizeUnit
    // }

    // //fontSizeCode
    // let fontSizeCode = get(opt, 'fontSizeCode', '')
    // if (!isestr(fontSizeCode)) {
    //     fontSizeCode = 10 * fontSizeScale + fontSizeUnit
    // }

    // //textAlignH1
    // let textAlignH1 = get(opt, 'textAlignH1', '')
    // if (!isestr(textAlignH1)) {
    //     textAlignH1 = 'left'
    // }

    // //textAlignH2
    // let textAlignH2 = get(opt, 'textAlignH2', '')
    // if (!isestr(textAlignH2)) {
    //     textAlignH2 = 'left'
    // }

    // //textAlignH3
    // let textAlignH3 = get(opt, 'textAlignH3', '')
    // if (!isestr(textAlignH3)) {
    //     textAlignH3 = 'left'
    // }

    // //textAlignH4
    // let textAlignH4 = get(opt, 'textAlignH4', '')
    // if (!isestr(textAlignH4)) {
    //     textAlignH4 = 'left'
    // }

    // //textAlignH5
    // let textAlignH5 = get(opt, 'textAlignH5', '')
    // if (!isestr(textAlignH5)) {
    //     textAlignH5 = 'left'
    // }

    // //textAlignH6
    // let textAlignH6 = get(opt, 'textAlignH6', '')
    // if (!isestr(textAlignH6)) {
    //     textAlignH6 = 'left'
    // }

    //title, 來源檔名(不含副檔名)經HTML逸出(& < > " ' 與`轉為數字字元參照, 任何解碼器皆認得; 其餘字元含中文原樣保留), 使檔名不能成為標籤或屬性, &lt;等字面亦不被解碼
    //  nameIn為未逸出之檔名, 只供圖片引用解析路徑
    let nameIn = getFileTrueName(fpIn)
    let title = htmlEncode(nameIn, { onlySymbols: true })
    // console.log('title', title)

    //md
    let md = fs.readFileSync(fpIn, 'utf8')

    //getPretitle
    let pretitle = getPretitle(md)
    // console.log(fpIn, 'pretitle', pretitle)

    //cvItemNum 圖
    md = await cvItemNum(md, '圖')
    // console.log(md)

    //cvItemNum 表
    md = await cvItemNum(md, '表')
    // console.log(md)

    //phImg, 佔位符每次轉換隨機產生, 使md與模板無從預先寫出同形文字(含取代{title}或解碼字元參照之後才成形者); 且不得與md、模板或標題({title}之值)內文字重複
    phImg = `wmd2htmlimg${genID()}`
    while (md.includes(phImg) || htmlTemp.includes(phImg) || title.includes(phImg)) {
        phImg += 'x'
    }

    //walkTokens, md語法圖(image token)與原始<img>(html token, 區塊與行內)皆於此登記
    let walkTokens = (token) => {
        if (token.type === 'image') {
            let ph = regImg(token.href)
            if (ph !== null) {
                token.href = ph
            }
        }
        else if (token.type === 'html') {
            token.text = cvPicRef(token.text)
        }
    }

    //md2html (linkBlank/tableHorizontalAlignmentCenter及for=br/for=tab/display:none等DOM後處理皆於md2html內執行)
    let optMd = {
        linkBlank,
        tableHorizontalAlignmentCenter,
        funWalkTokens: walkTokens,
        mergeStyle: true,
    }
    each(keysToMd2html, (key) => {
        let v = key === 'fontFamilies' ? fontFamilies : rd.read(key)
        if (v !== undefined) {
            optMd[key] = v
        }
        else if (rd.status(key) === 'unreadable') {
            //讀取拋錯之鍵(K3視為未給): 轉一個讀取即拋錯之存取器, 使md2html亦視為讀取拋錯並於opt.debug時提示(各鍵之格式描述在md2html, 此處不重複)
            Object.defineProperty(optMd, key, {
                get() {
                    throw new Error('unreadable')
                },
                enumerable: true,
                configurable: true
            })
        }
    })
    let rh = await md2html(md, optMd)

    //mdh
    let mdh = get(rh, 'html', '')

    // //check, 可能傳入markdown為空字串, 不能檢測報錯
    // if (!isestr(mdh)) {
    //     throw new Error(`can not convert markdown`)
    // }

    //cvOut, 輸出文字之字串取代, 對模板與md轉出內容各做一次
    let cvOut = (s) => {

        //模板符號
        s = replace(s, '{title}', title)

        //隱藏markedFootnote會自動添加的h2且無法更換Footnotes, 故於style設定強制隱藏, 避免轉docx時仍會出現, 注意不能刪除否則語音閱讀器查不到關聯, 也不能用display:none會於md2html被清除
        s = replace(s, '<h2 id="footnote-label" class="sr-only">Footnotes</h2>', '<h2 id="footnote-label" class="sr-only" style="height:0px; line-height:0px; min-height:0px; overflow:hidden;">Footnotes</h2>')

        //li不能於head給予style無法轉docx, 改為個別給予style, 且margin不支援rem須給px
        s = s.replaceAll(`<li>`, `<li style="margin:7px 0;">`)

        return s
    }

    //h, md轉出內容先做完全部字串取代, 再原樣接入模板之各{html}處: 使imgFdLimit檢查之內容即寫入輸出之內容(R-IMGFD-01)
    mdh = resetRefs(cvOut(mdh))
    let h = join(map(split(htmlTemp, '{html}'), (s) => cvOut(s)), mdh)
    // h = replace(h, '{fontFamilies}', fontFamilies)
    // h = replace(h, '{fontSizeDef}', fontSizeDef)
    // h = replace(h, '{fontSizeH1}', fontSizeH1)
    // h = replace(h, '{fontSizeH2}', fontSizeH2)
    // h = replace(h, '{fontSizeH3}', fontSizeH3)
    // h = replace(h, '{fontSizeH4}', fontSizeH4)
    // h = replace(h, '{fontSizeH5}', fontSizeH5)
    // h = replace(h, '{fontSizeH6}', fontSizeH6)
    // h = replace(h, '{fontSizeP}', fontSizeP)
    // h = replace(h, '{fontSizeTab}', fontSizeTab)
    // h = replace(h, '{fontSizeCode}', fontSizeCode)
    // h = replace(h, '{textAlignH1}', textAlignH1)
    // h = replace(h, '{textAlignH2}', textAlignH2)
    // h = replace(h, '{textAlignH3}', textAlignH3)
    // h = replace(h, '{textAlignH4}', textAlignH4)
    // h = replace(h, '{textAlignH5}', textAlignH5)
    // h = replace(h, '{textAlignH6}', textAlignH6)
    // h = replace(h, '{tableBorderColor}', tableBorderColor)
    // console.log('h', h)

    //限定圖片來源(imgFdLimit), 先於警告、缺圖檢查與讀取任何圖檔; 其後只有fillImgs寫入佔位符
    if (imgFdLimit !== null) {
        await chkImgFdLimit(mdh)
    }

    //圖表編號與模板符號取代後仍對不上任何圖表名之{…}會原樣殘留於輸出, 輸出警告, 不中斷轉換
    //  警告所列之{…}為md原文, 預設只輸出筆數(經console.log一行); opt.funLog為函數時改交funLog(msg, { fn, reason, names }), 原文只在names(交給使用端自己之出口), 不再輸出至console
    //  funLog之拋錯與回傳之rejection皆忽略(不中斷轉換); 非函數視為未給
    let warn = (msg, info) => {
        let funLog = rd.read('funLog')
        if (!isfun(funLog)) {
            console.log(msg)
            return
        }
        try {
            let r = funLog(msg, { fn: 'w-md2html WMd2html', ...info })
            if (r !== null && r !== undefined && typeof r.then === 'function') {
                //Promise或thenable(含自設Symbol.toStringTag而ispm判不出之Promise)皆掛上忽略之拒絕處理
                r.then(null, () => {})
            }
        }
        catch (err) {
            //funLog拋錯忽略
        }
    }
    try {
        let ms = await getUnresolvedRefs(h)
        if (size(ms) > 0) {
            warn(`warning: ${size(ms)} reference(s) match no figure/table name`, { reason: 'unresolved', names: ms })
        }
    }
    catch (err) {
        warn('warning: failed to check unresolved references', { reason: 'failed', err })
    }

    //圖片src寫入(缺圖或base64總量過大則reject), 於警告偵測之後, 使其解析之html不含base64資料
    h = await fillImgs(h)

    //funProcFpOut, sync或async皆可, 回傳值一律await(不先判定是否為Promise, thenable與自設Symbol.toStringTag之Promise亦取其結果)
    if (isfun(funProcFpOut)) {
        fpOut = await funProcFpOut({ fpOut, pretitle })
    }
    // console.log('fpOut', fpOut)

    //writeFileSync
    fs.writeFileSync(fpOut, h, 'utf8')

    // //writeFileSync
    // fs.writeFileSync(fpOutMd, md, 'utf8')

    return 'ok'
}


export default WMd2html
