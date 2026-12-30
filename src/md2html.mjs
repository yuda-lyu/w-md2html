import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import join from 'lodash-es/join.js'
import trim from 'lodash-es/trim.js'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isWindow from 'wsemi/src/isWindow.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import replace from 'wsemi/src/replace.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { Marked } from 'marked'
import katex from 'katex'
import markedKatex from 'marked-katex-extension'
import markedFootnote from 'marked-footnote'
import hljs from 'highlight.js'
import { markedHighlight } from 'marked-highlight'
import DOMPurify from 'dompurify'


//樣式類選項值之格式(R-STYLEOPT-01): 此類值寫入<style>(styleDef)或圖片之style屬性, 給了而不合格式者視為未給、取預設(dspec K3; 排版鍵非K3例外, 不拒收), opt.debug時以固定詞彙提示
//  各格式皆不含< > ; { } \ / * @, 故值不能結束宣告、規則區塊或<style>元素, 亦不能開啟CSS註解
//  顏色, 尺寸, 對齊與圖片最大寬度可帶!important; 空白只認CSS之空白(tab, LF, FF, CR, 半形空格)
let WS = String.raw`[\t\n\f\r ]*`
let NUM = String.raw`(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?`
let UNIT = String.raw`(?:px|pt|pc|in|cm|mm|q|r?(?:em|ex|ch|cap|ic|lh)|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|%)`
let CSS_WIDE = 'inherit|initial|unset|revert|revert-layer'
let reCssValue = (body) => new RegExp(String.raw`^${WS}(?:${body})(?:${WS}!${WS}important)?${WS}$`, 'i')
let reColor = reCssValue(String.raw`#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgb|rgba|hsl|hsla)\([0-9,.%\t\n\f\r ]*\)|[a-z]+`)
let reSize = reCssValue(String.raw`\+?${NUM}${UNIT}?|xx?-small|small|medium|large|x{1,3}-large|smaller|larger|math|${CSS_WIDE}`)
let reAlign = reCssValue(`left|right|center|justify|justify-all|start|end|match-parent|${CSS_WIDE}`)
let reImgWidth = reCssValue(String.raw`\+?${NUM}${UNIT}?|none|max-content|min-content|fit-content|stretch|${CSS_WIDE}`)
let reUnit = new RegExp(`^${UNIT}$`, 'i')
let reNum = new RegExp(String.raw`^\+?${NUM}$`, 'i')
//字型名: Unicode字母(含組合記號)數字、空格、- _ , 與成對之單或雙引號
let reFontName = /^(?:[\p{L}\p{M}\p{N}\p{Zs}\t_,-]|'[\p{L}\p{M}\p{N}\p{Zs}\t_,-]*'|"[\p{L}\p{M}\p{N}\p{Zs}\t_,-]*")*$/u

//只收原始字串(包裝物件與帶toString之物件不收, 使檢測之值即寫入之值)
let isStrOf = (re) => (v) => typeof v === 'string' && re.test(v)

//尺寸字串(可帶單位與!important): 合於格式, 且數值部分為有限數('1e400px'不收); 關鍵字無數值部分. 寫入尺寸之各鍵(字型大小十鍵與imgWidthMax)共用
let isSizeOf = (re) => (v) => isStrOf(re)(v) && parseFloat(v) !== Infinity

//字型大小各鍵之基準值: 預設為 基準*fontSizeScale+fontSizeUnit (R-FONTSCALE-01)
//  fontSizeScale須使最大之基準乘之仍為有限數, 則全部預設之積皆為有限數(不寫出Infinity); 基準只在此定義, 倍率之檢測與各鍵之預設共用
let FONT_SIZE_BASES = {
    fontSizeDef: 12,
    fontSizeH1: 20,
    fontSizeH2: 16,
    fontSizeH3: 14,
    fontSizeH4: 12,
    fontSizeH5: 12,
    fontSizeH6: 12,
    fontSizeP: 12,
    fontSizeTab: 11,
    fontSizeCode: 10,
}
let FONT_SIZE_BASE_MAX = Math.max(...Object.values(FONT_SIZE_BASES))


//表格標記(div[data-for="tab"])之輔助函數, 皆為內部函數(R-SYNTAX-01、R-TABLE-01)

//addStyle, 於node之style屬性末尾附加style字串, 前值未以;結尾則先補;
let addStyle = (node, add) => {
    if (add === '') {
        return
    }
    let prev = node.getAttribute('style') || ''
    if (prev !== '' && !/;\s*$/.test(prev)) {
        prev += ';'
    }
    node.setAttribute('style', prev + add)
}

//setInlineTable, 將table之display設為inline-table, 只於style屬性末尾附加宣告, 不改寫使用者既有之宣告(R-JSDOM-01)
//  why 不用el.style.display賦值: 賦值後整串style屬性由DOM實作(Node端為jsdom之CSS引擎)重新序列化, 其結果隨版本而異, 如jsdom 31起page-break-*被改寫為break-*(Word匯入只認page-break-*)、
//      -webkit-前綴被移除、字型名之引號被拿掉, jsdom 30.x則整條丟棄大寫之屬性名; 以字串附加則使用者之宣告原樣保留, 與DOM實作無關
//  後宣告覆寫先宣告(同為important時), 故既有display為important時附加之宣告亦帶important; 已為inline-table(含important)則不重複附加; 讀取display僅用於判斷, 不影響屬性值
let setInlineTable = (node) => {
    if (node.style.display === 'inline-table') {
        return
    }
    let imp = node.style.getPropertyPriority('display') === 'important'
    addStyle(node, imp ? 'display: inline-table !important;' : 'display: inline-table;')
}

//getColMap, 取得表格各cell之邏輯欄索引(cell為key, 值為其起始欄, 0起算), 計入上方rowspan與左方colspan所佔之格
//  rowspan不跨區段(thead/tbody/tfoot), 換區段時重置佔用表; rowspan=0為至區段末列; 跨度取DOM之rowSpan/colSpan(已限縮於合法範圍), 再限縮於區段列數
//  hasSpan為表內是否有實際跨列或跨欄之cell, nCol為邏輯欄數(各cell起始欄加跨欄數之最大者)
let getColMap = (tab) => {
    let kpCol = new Map()
    let hasSpan = false
    let nCol = 0
    let occ = [] //occ[欄]為佔住該欄最久之cell: until為佔至區段內第幾列之前, end為其右緣之下一欄; 不逐列記錄, 用量不隨跨列數放大
    let r = 0 //列於區段內之序
    let secPrev = null
    each(tab.rows, (tr) => {
        let sec = tr.parentNode
        if (sec !== secPrev) {
            secPrev = sec
            occ = []
            r = 0
        }
        let nLeft = sec.rows.length - r //含本列, 區段內剩餘列數
        let c = 0
        each(tr.cells, (cell) => {
            while (occ[c] && occ[c].until > r) {
                c = occ[c].end
            }
            kpCol.set(cell, c)
            let rs = cell.rowSpan === 0 ? nLeft : Math.min(Math.max(cell.rowSpan, 1), nLeft)
            let cs = Math.max(cell.colSpan, 1)
            if (rs > 1 || cs > 1) {
                hasSpan = true
            }
            nCol = Math.max(nCol, c + cs)
            let o = { until: r + rs, end: c + cs }
            for (let j = c; j < o.end; j++) {
                if (!occ[j] || occ[j].until < o.until) {
                    occ[j] = o //含本列, 下一格由上方while跳過已佔用者
                }
            }
        })
        r++
    })
    return { kpCol, hasSpan, nCol }
}

//getNthCells, 取得表格各欄之th與td供逐欄樣式使用, 鍵為'標籤名-欄索引', 整表只走訪一次
//  表內有rowspan/colspan時依邏輯欄(kpCol, 計入上方rowspan與左方colspan所佔之格, 跨欄之格只屬起始欄), 否則為各列第n個同標籤(th/td)之cell(與過去相同, 混用th/td之列照舊)
//  why 邏輯欄: 以「該列第n個」定位時, 遇rowspan之表(下方列少了左側cell)會錯欄
let getNthCells = (tab, kpCol, hasSpan) => {
    let kp = new Map()
    let add = (cell, idx) => {
        let k = `${cell.tagName}-${idx}`
        if (!kp.has(k)) {
            kp.set(k, [])
        }
        kp.get(k).push(cell)
    }
    if (hasSpan) {
        kpCol.forEach((idx, cell) => add(cell, idx))
        return kp
    }
    each(tab.querySelectorAll('tr'), (tr) => {
        let n = { TH: 0, TD: 0 }
        each(tr.children, (cell) => {
            if (n[cell.tagName] !== undefined) {
                add(cell, n[cell.tagName])
                n[cell.tagName]++
            }
        })
    })
    return kp
}

//parseCols, 解析欄索引清單(0起算, 逗號分隔, 各項去頭尾空白後須為非負整數), 依出現順序去重, 無效之項略過
let parseCols = (t) => {
    let cols = new Set()
    each(t.split(','), (s) => {
        s = s.trim()
        if (!/^\d+$/.test(s)) {
            return
        }
        let n = parseInt(s, 10)
        if (Number.isSafeInteger(n)) {
            cols.add(n)
        }
    })
    return Array.from(cols)
}

//CSS之語彙單位(供getDecls逐一取出, 各分支之首字元互斥或依序先中, 為線性掃描): 註解(未閉合者至結尾), 字串(群組1為引號, 2為結尾引號), 無引號之url(…)(群組3, 4為結尾括號), 跳脫, 識別字或函數名(含其左括號), 其餘單一字元
let reCssToken = /\/\*[\s\S]*?(?:\*\/|$)|(["'])(?:(?!\1)[^\\\n\f\r]|\\[\s\S])*(\1)?|(url\()[\t\n\f\r ]*(?=[^\t\n\f\r "'])(?:[^)\\]|\\[\s\S])*(\))?|\\[\s\S]|[-\w\u0080-\uffff]+\(?|[\s\S]/gi
let kpBracket = { '(': ')', '[': ']', '{': '}' }

//getDecls, 依CSS語法將style字串拆為各宣告之文字: 字串, 括號與url()內之;不分段, 註解換為一個空格(註解分隔前後之文字, 不可直接刪除)
//  不完整之宣告不影響寫入處其後之宣告: 尾端未閉合之括號補上(CSS於結尾視為已閉合); 含未閉合之字串或url(), 或反斜線後為空白或結尾者, 於font-size等必為無效值, 該宣告捨棄
let getDecls = (st) => {
    let decls = []
    let cur = ''
    let ends = [] //尚未閉合之括號所待之右括號
    let bad = false
    let push = () => {
        if (!bad) {
            decls.push(cur + ends.reverse().join(''))
        }
        cur = ''
        ends = []
        bad = false
    }
    for (let [t, q, qEnd, url, urlEnd] of st.matchAll(reCssToken)) {
        if (t.startsWith('/*')) {
            cur += ' '
            continue
        }
        if (t === ';' && ends.length === 0) {
            push()
            continue
        }
        cur += t
        if ((q && !qEnd) || (url && !urlEnd) || /^\\[\t\n\f\r ]?$/.test(t)) {
            bad = true
        }
        else if (!q && !url && t[0] !== '\\') {
            let end = kpBracket[t[t.length - 1]]
            if (end) {
                ends.push(end)
            }
            else if (t === ends[ends.length - 1]) {
                ends.pop()
            }
        }
    }
    push()
    return decls
}

//trimCss, 去頭尾之CSS空白(不含U+00A0等, 其於CSS屬識別字)
let trimCss = (s) => trim(s, '\t\n\f\r ')

//pickProps, 自style字串取指定屬性(依keys之順序輸出), 回傳'k:v;k:v;', 值去除!important, 其餘照原樣(註解已由getDecls換為空格)
//  同名宣告之取捨同CSS: 值為空(含只有!important)或!不在尾端之!important者無效而略過; 帶!important者不被其後未帶者覆寫, 其餘取最後者
//  why 去除!important: CSS繼承只取生效之值, 優先度不隨之傳遞; 帶著寫入code會蓋過其自帶之style與data-style-code
let reImportant = /![\t\n\f\r ]*important$/i
let pickProps = (st, keys) => {
    let kp = {}
    each(getDecls(st), (s) => {
        let i = s.indexOf(':')
        if (i < 0) {
            return
        }
        let k = trimCss(s.slice(0, i)).toLowerCase()
        let v = trimCss(s.slice(i + 1))
        let value = trimCss(v.replace(reImportant, ''))
        let important = value !== v
        if (keys.indexOf(k) < 0 || value === '' || value.includes('!')) {
            return
        }
        if (kp[k] !== undefined && kp[k].important && !important) {
            return
        }
        kp[k] = { value, important }
    })
    let t = ''
    each(keys, (k) => {
        if (kp[k] !== undefined) {
            t += `${k}:${kp[k].value};`
        }
    })
    return t
}

//cellKey, cell之內容鍵(innerHTML去頭尾空白)
let cellKey = (cell) => {
    return cell.innerHTML.trim()
}

//canMerge, cell是否可參與合併: 存在, 無既有rowspan/colspan, 有內容(空白格不視為相同而合併)
let canMerge = (cell) => {
    return cell !== null && cell.rowSpan === 1 && cell.colSpan === 1 && cellKey(cell) !== ''
}

//sameCell, 兩cell是否相同而可合併: 皆可參與合併, 同為th或同為td, 內容相同
let sameCell = (a, b) => {
    return canMerge(a) && canMerge(b) && a.tagName === b.tagName && cellKey(a) === cellKey(b)
}

//mergeCellsH, 左右合併(data-merge-h): 同一列內指定欄之間邏輯欄相鄰且相同之cell合併為一格(colspan), 刪除右側之格, 保留最左格之內容與樣式
//  適用thead/tbody/tfoot之各列; 相鄰以邏輯欄連續判定, 被上方rowspan佔住之欄不算相鄰
let mergeCellsH = (tab, kpCol, cols) => {
    let kp = new Set(cols)
    each(tab.rows, (tr) => {
        let cells = Array.from(tr.cells).filter((cell) => kp.has(kpCol.get(cell)) && canMerge(cell))
        let s = 0
        for (let i = 1; i <= cells.length; i++) {
            let same = i < cells.length && kpCol.get(cells[i]) === kpCol.get(cells[i - 1]) + 1 && sameCell(cells[s], cells[i])
            if (!same) {
                if (i - 1 > s) {
                    cells[s].setAttribute('colspan', String(i - s))
                    for (let k = s + 1; k < i; k++) {
                        cells[k].remove()
                    }
                }
                s = i
            }
        }
    })
}

//mergeCellsV, 上下合併(data-merge-v): 各tbody內, 指定欄上下相鄰且相同之cell合併為一格(rowspan), 刪除下方之格
//  cols之順序為階層: 後列之欄只在前列各欄之同一合併區塊內才合併; 先左右後上下, 故已左右合併(colspan)之格不參與
//  keep為true: 第一個合併欄之各區塊不跨頁, 區塊內各列加page-break-inside:avoid(Word之cantSplit), 非末列各格內容外包page-break-after:avoid之div(Word之keepNext)
let mergeCellsV = (tab, kpCol, cols, keep, doc) => {
    each(tab.tBodies, (tb) => {
        let rows = Array.from(tb.rows)
        let kpCells = rows.map((row) => new Map(Array.from(row.cells, (cell) => [kpCol.get(cell), cell]))) //各列之邏輯欄對應cell; 被合併移除之cell其欄已處理完, 不再取用
        let cellAt = (i, c) => kpCells[i].get(c) || null
        let keys = rows.map(() => '') //各列所屬之上層區塊鍵
        let blocksTop = null
        each(cols, (c) => {
            let keysNew = rows.map(() => '')
            let blocks = []
            let s = 0
            for (let i = 1; i <= rows.length; i++) {
                let same = i < rows.length && keys[i] === keys[s] && sameCell(cellAt(s, c), cellAt(i, c))
                if (!same) {

                    //區塊[s, i-1]
                    blocks.push([s, i - 1])
                    for (let k = s; k < i; k++) {
                        keysNew[k] = `${keys[s]}|${s}`
                    }
                    if (i - 1 > s) {
                        cellAt(s, c).setAttribute('rowspan', String(i - s))
                        for (let k = s + 1; k < i; k++) {
                            cellAt(k, c).remove()
                        }
                    }
                    s = i
                }
            }
            keys = keysNew
            if (blocksTop === null) {
                blocksTop = blocks
            }
        })
        if (keep && blocksTop) {
            each(blocksTop, ([s, e]) => {
                for (let i = s; i <= e; i++) {
                    addStyle(rows[i], 'page-break-inside:avoid;')
                    if (i < e) {
                        each(rows[i].cells, (cell) => {
                            let wrap = doc.createElement('div')
                            wrap.setAttribute('style', 'page-break-after:avoid;')
                            while (cell.firstChild) {
                                wrap.appendChild(cell.firstChild)
                            }
                            cell.appendChild(wrap)
                        })
                    }
                }
            })
        }
    })
}


//encImgSrc, 圖片網址改為不含<與>之同義寫法(R-IMGKEEP-01)
//  未以base64編碼之data: SVG: 內容(逗號之後, 還原百分比編碼)改以base64編碼, 內容之#未編碼亦不因被視為錨點而截斷; 最後一個<或>之後之#…仍為錨點, 照留於末尾
//  其餘網址: <與>以百分比編碼(瀏覽器解析網址時本即如此)
let encImgSrc = (v) => {
    let m = /^(data:image\/svg\+xml(?:;[^,<>]*)?),/i.exec(v)
    if (m === null || /;[\t\n\f\r ]*base64[\t\n\f\r ]*$/i.test(m[1])) {
        return v.replaceAll('<', '%3C').replaceAll('>', '%3E')
    }
    let i = v.indexOf('#', Math.max(v.lastIndexOf('<'), v.lastIndexOf('>')))
    let end = i === -1 ? v.length : i
    //bin, 內容之各位元組(UTF-8)以一個字元表示, 供btoa: 非ASCII者先成為百分比編碼(孤立代理無法編碼, 同TextEncoder取U+FFFD), 再連同原有者一併還原; %之後非兩個十六進位字元者照留
    //  why btoa: 用wsemi之u8arr2b64會使瀏覽器版多打包約50KB
    let bin = v.slice(m[0].length, end)
        .replace(/\p{Cs}/gu, '\ufffd')
        .replace(/\P{ASCII}+/gu, encodeURIComponent)
        .replace(/%([0-9a-f]{2})/gi, (t, hex) => String.fromCharCode(parseInt(hex, 16)))
    return `${m[1].replace(/;utf-?8$/i, '')};base64,${btoa(bin)}${v.slice(end)}`
}


/**
 * Markdown轉Html
 *
 * 輸出之html經DOMPurify清洗，並移除內容中之style元素(置入頁面後會作用於整頁)；mergeStyle為true時套件自身之樣式於清洗之後加入，不受影響
 *
 * 表格標記：於表格前以空div(data-for="tab")之屬性指定表格樣式與合併，data-style-th/data-style-td/data-style-th-{n}/data-style-td-{n}/data-style-code為樣式，data-merge-h/data-merge-v/data-merge-keep為合併儲存格(欄索引0起算)，詳見README之Table Markup
 *
 * 樣式類選項(opt.tableBorderColor至opt.imgWidthMax)之值寫入styleDef或圖片之style屬性：給了而不合各鍵所列格式者改用預設(不reject)，undefined與null視為未給。下列之空白(fontFamilies除外)僅指tab、換行(LF、FF、CR)與半形空格；顏色、字型大小、對齊與最大寬度之字串可加!important
 *
 * @param {String} md 輸入Markdown字串，開頭之U+FEFF(BOM)去除一個再轉換(其後與內文中者不動；WMd2html讀檔後亦交此處理，兩入口一致)
 * @param {Object} [opt={}] 輸入設定物件，預設{}。須為一般物件(原型為Object.prototype或null)，只讀其自有屬性，不讀原型鏈上之鍵；給了而非一般物件(陣列、函數、類別實例、原始值等)時各鍵皆視為未給(不reject)
 * @param {Boolean} [opt.linkBlank=false] 輸入連結是否為另開新頁布林值，預設false
 * @param {Boolean} [opt.tableHorizontalAlignmentCenter=false] 輸入表格是否水平置中布林值，預設false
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
 * @param {Boolean} [opt.debug=false] 輸入是否輸出警告布林值，須恰為true才生效，預設false。上列樣式類選項給了而不合格式、linkBlank、tableHorizontalAlignmentCenter、funWalkTokens、mergeStyle給了而非預期型別、或該鍵之讀取拋錯(存取器拋錯)時，警告其鍵名與預設值(不含傳入之值)，同一行程相同之警告只輸出一次
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，格式為(msg, { fn, reason, key })=>{}，僅debug為true時使用，未給則用console.warn，預設null
 * @param {Function} [opt.funWalkTokens=null] 輸入marked轉換時的walkTokens函數，可執行進階處理，預設null
 * @param {Boolean} [opt.mergeStyle=false] 輸入是否將style放入html內布林值，預設false
 * @returns {Promise} 回傳Promise，resolve回傳轉換後物件，包含html、styleSrcs、styleDef，reject回傳錯誤訊息
 * @example
 *
 * let markdown = `...`
 * md2html(markdown,{mergeStyle:true})
 *     .then((res)=>{
 *         console.log(res)
 *         ele.innerHTML = res.html
 *     })
 *     .catch((err)=>{
 *         console.log(err)
 *     })
 *
 */
async function md2html(md, opt = {}) {

    //opt之讀取(dspec 輸入參數之檢測機制 V4、V5、K3): 只讀一般物件之自有屬性(不讀原型鏈), 每鍵只取一次, 讀取拋錯者視為未給;
    //  opt給了而非一般物件(陣列、函數、類別實例、原始值、已撤銷之Proxy等)時各鍵皆視為未給(本函數各鍵皆非K3例外之鍵, 不拒收);
    //  未給(undefined, null)取預設; 給了而非預期之型別或不合格式者取預設, opt.debug時提示(不含值)
    let rd = getOptReader('w-md2html md2html', opt)

    //linkBlank
    let linkBlank = rd('linkBlank', false, isbol, 'a boolean', 'false')

    //tableHorizontalAlignmentCenter
    let tableHorizontalAlignmentCenter = rd('tableHorizontalAlignmentCenter', false, isbol, 'a boolean', 'false')

    //tableBorderColor
    let tableBorderColor = rd('tableBorderColor', '#666', isStrOf(reColor), 'a CSS color: #hex, rgb(), rgba(), hsl(), hsla() or a color name', `'#666'`)

    //fontFamilies, 檢測與使用同一份副本(空位視為undefined; 檢測函數內複製, 通過時存於外部變數, 其後只用該副本)
    let fontFamiliesChk = null
    let fontFamiliesDef = ['Microsoft JhengHei', 'Avenir', 'Helvetica', 'Arial', 'sans-serif']
    // fontFamilies = ['Times New Roman', '標楷體'] //網頁使用, 因由左往右設定可不覆蓋無字元, 故可先設定Times New Roman再設定標楷體
    let isFontFamilies = (v) => {
        if (!isearr(v)) {
            return false
        }
        let a = Array.from(v)
        if (!a.every(isStrOf(reFontName))) {
            return false
        }
        fontFamiliesChk = a
        return true
    }
    rd('fontFamilies', null, isFontFamilies, 'a non-empty array of font names (letters, digits, spaces, "-", "_", "," and paired quotes)', 'the built-in font list')
    let fontFamilies = fontFamiliesChk !== null ? fontFamiliesChk : fontFamiliesDef

    //字型名項目已是合法之引號寫法者照原樣, 其餘包單引號(與過去相同)
    //  合法之引號寫法: 含引號, 以引號段外之逗號分項後, 各項為單一完整引號字串('X'或"X", 其內無同種引號)或不含引號之非空字型名, 如'Times New Roman'、"X"、'a', 'b'、Arial, 'Times New Roman'
    //  含引號而不合上述者(如Arial "Foo"、"A" B)維持過去之包單引號(其內為字串, 仍為有效CSS)
    let isQuotedFont = (v) => {
        if (!/['"]/.test(v)) {
            return false
        }
        let parts = []
        let q = ''
        let cur = ''
        for (let c of v) {
            if (q === '' && c === ',') {
                parts.push(cur)
                cur = ''
                continue
            }
            if (q === '' && (c === `'` || c === '"')) {
                q = c
            }
            else if (q === c) {
                q = ''
            }
            cur += c
        }
        parts.push(cur)
        return parts.every((p) => {
            let t = p.trim()
            if (t === '') {
                return false
            }
            if (!/['"]/.test(t)) {
                return true
            }
            let c = t[0]
            return (c === `'` || c === '"') && t.length >= 2 && t[t.length - 1] === c && t.indexOf(c, 1) === t.length - 1
        })
    }
    fontFamilies = join(map(fontFamilies, (v) => {
        return isQuotedFont(v) ? v : `'${v}'`
    }), ', ')

    //fontSizeUnit
    let fontSizeUnit = rd('fontSizeUnit', 'pt', isStrOf(reUnit), 'a CSS length unit or %', `'pt'`)

    //fontSizeScale
    //  倍率須為大於等於0之有限數, 且與最大基準之積為有限數(溢位者視為不合格式, 倍率改用預設1; 與數字型fontSizeH1等「與倍率之積須為有限數」同一判準)
    let isScale = (v) => isnum(v) && Number(v) >= 0 && Number.isFinite(Number(v)) && Number.isFinite(FONT_SIZE_BASE_MAX * Number(v))
    let fontSizeScale = rd('fontSizeScale', 1, isScale, 'a non-negative finite number that keeps every default font size finite', '1')
    fontSizeScale = cdbl(fontSizeScale)

    //fontSize*, 預設為基準值乘倍率加單位; 給數字(有效有限正數, 與倍率之積須為有限數)n時同預設算式, 為n*倍率加單位, 給字串時照用(格式見reSize)
    let isSizeNum = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0 && Number.isFinite(v * fontSizeScale)
    let getFontSize = (key) => {
        let n = FONT_SIZE_BASES[key]
        let v = rd(key, n * fontSizeScale + fontSizeUnit, (x) => isSizeNum(x) || isSizeOf(reSize)(x), 'a positive finite number, a string of a number with an optional CSS unit, or a CSS font-size keyword', `${n}*fontSizeScale+fontSizeUnit`)
        return typeof v === 'number' ? v * fontSizeScale + fontSizeUnit : v
    }
    let fontSizeDef = getFontSize('fontSizeDef')
    let fontSizeH1 = getFontSize('fontSizeH1')
    let fontSizeH2 = getFontSize('fontSizeH2')
    let fontSizeH3 = getFontSize('fontSizeH3')
    let fontSizeH4 = getFontSize('fontSizeH4')
    let fontSizeH5 = getFontSize('fontSizeH5')
    let fontSizeH6 = getFontSize('fontSizeH6')
    let fontSizeP = getFontSize('fontSizeP')
    let fontSizeTab = getFontSize('fontSizeTab')
    let fontSizeCode = getFontSize('fontSizeCode')

    //textAlign*
    let getTextAlign = (key) => {
        return rd(key, 'left', isStrOf(reAlign), 'a CSS text-align keyword', `'left'`)
    }
    let textAlignH1 = getTextAlign('textAlignH1')
    let textAlignH2 = getTextAlign('textAlignH2')
    let textAlignH3 = getTextAlign('textAlignH3')
    let textAlignH4 = getTextAlign('textAlignH4')
    let textAlignH5 = getTextAlign('textAlignH5')
    let textAlignH6 = getTextAlign('textAlignH6')

    //imgWidthMax, 數字(含數字字串)之單位為px, 數值須有限; 帶負號之字串不收, 數值-0轉為字串'0'故同0
    let isImgWidth = (v) => (isnum(v) ? reNum.test(String(v).trim()) && Number.isFinite(Number(v)) : isSizeOf(reImgWidth)(v))
    let imgWidthMax = rd('imgWidthMax', '', isImgWidth, 'a non-negative number (px) or a CSS size', 'no max-width')
    if (isnum(imgWidthMax)) {
        imgWidthMax = `${String(imgWidthMax).trim()}px`
    }

    //funWalkTokens
    let funWalkTokens = rd('funWalkTokens', null, isfun, 'a function', 'none')

    //mergeStyle
    let mergeStyle = rd('mergeStyle', false, isbol, 'a boolean', 'false')

    //marked
    let marked = new Marked()

    //擴充KaTeX
    marked.use(markedKatex({
        throwOnError: false, //不要遇錯就丟例外
        nonStandard: true, //允許單行公式$...$可支援沒有空白格式
        strict: 'ignore', //含中文或不在KaTeX字型內之符號者照常呈現, 不逐字於console輸出警告
    }))

    //擴充註腳Footnote
    marked.use(markedFootnote())

    //擴充highlight
    marked.use(markedHighlight({
        langPrefix: 'hljs language-', //指定給code用的class為'hljs language-js'
        emptyLangClass: 'hljs', //沒指定語言時的class
        highlight(code, lang) {
            let language = lang && hljs.getLanguage(lang) ? lang : 'plaintext'
            return hljs.highlight(code, { language }).value
        },
    }))

    //renderer
    //escAttr: 雙引號屬性值之逸出, 使md內之引號不能提前結束屬性而讓其後之文字成為標籤或屬性; 只逸出" (原有之&amp;等字元參照照舊由瀏覽器解碼, 逸出&會雙重逸出)
    let escAttr = (v) => String(v).replaceAll('"', '&quot;')
    let renderer = {
        image: ({ href, title, text }) => {
            // console.log('href', href, 'title', title, 'text', text)

            //attrTitle
            let attrTitle = isestr(title) ? `title="${escAttr(title)}"` : ''

            //st
            let st = ''
            if (isestr(imgWidthMax)) {
                st = `max-width:${imgWidthMax}; height:auto;`
            }

            //h
            let h = `<img src="${escAttr(href)}" alt="${escAttr(text)}" ${attrTitle} style="${escAttr(st)}">`

            return h
        },
    }

    //optMd
    let optMd = {
        async: true,
        renderer, //無法使用async
    }
    if (isfun(funWalkTokens)) {
        optMd.walkTokens = funWalkTokens //可用async, 圖片轉成base64時因svg轉換須async, 故只能通過walkTokens攔截進行轉換
    }

    //其他擴充
    marked.use(optMd)

    //h
    //開頭之U+FEFF(BOM)只去一個, 其後與內文中者不動(兩入口一致: WMd2html以utf8讀檔不去BOM, 交本函數處理, 與字串入口同一實作); 非字串不處理(維持marked之原錯誤)
    //  why: BOM使首行之標題標記不在行首, `# 第一章` 成為 `<p> # 第一章</p>`; 以碼點判定, 避免原始碼出現隱形字元
    if (typeof md === 'string' && md.charCodeAt(0) === 0xFEFF) {
        md = md.slice(1)
    }

    let h = await marked.parse(md)
    // console.log('h', h)

    //封裝h
    h = `
        <div class="md" style="contain:layout;">
            ${h}
        </div>
    `

    //styleSrcs
    let styleSrcs = [
        `https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css`, //highlight
        `https://cdn.jsdelivr.net/npm/katex@${katex.version}/dist/katex.min.css`, //KaTeX, CSS版本須與產出html之katex一致(0.18起內部class加katex-前綴, 版本不符會跑版), 故由katex.version取得
    ]

    //styleDef
    let styleDef = `

.md {
    font-family: {fontFamilies};
    font-size: {fontSizeDef};
}

.md table {
    border-collapse: collapse;
    margin: 0;
    padding: 0;
    word-break: initial;
    font-family: {fontFamilies};
    font-size: {fontSizeTab};
}

.md tr {
    margin: 0;
    padding: 0;
}

.md table tr th {
    font-weight: bold;
    background: #eee;
    border: 1px solid {tableBorderColor};
    border-bottom: 0;
    margin: 0;
    padding: 6px 13px;
}

.md table tr td {
    border: 1px solid {tableBorderColor};
    margin: 0;
    padding: 6px 13px;
}

.md h1 {
    display: block;
    font-size: {fontSizeH1};
    margin: 1rem 0;
    padding: 0;
    font-weight: bold;
    text-align: {textAlignH1};
}

.md h2 {
    display: block;
    font-size: {fontSizeH2};
    margin: 1rem 0;
    padding: 0;
    font-weight: bold;
    text-align: {textAlignH2};
}

.md h3 {
    display: block;
    font-size: {fontSizeH3};
    margin: 1rem 0;
    padding: 0;
    font-weight: bold;
    text-align: {textAlignH3};
}

.md h4 {
    display: block;
    font-size: {fontSizeH4};
    margin: 1rem 0;
    padding: 0;
    font-weight: bold;
    text-align: {textAlignH4};
}

.md h5 {
    display: block;
    font-size: {fontSizeH5};
    margin: 1rem 0;
    padding: 0;
    font-weight: bold;
    text-align: {textAlignH5};
}

.md h6 {
    display: block;
    font-size: {fontSizeH6};
    margin: 1rem 0;
    padding: 0;
    font-weight: bold;
    text-align: {textAlignH6};
}

.md p {
    display: block;
    font-size: {fontSizeP};
    margin: 1rem 0;
    padding: 0;
} 

.md ol {
    display: block;
    list-style-type: decimal;
    margin: 1rem 0;
    padding: 0;
    padding-inline-start: 40px;
} 

.md li {
    display: list-item;
    /* margin: 0.4rem 0; */ /* 須個別元素用style給予才能用於docx */
    padding: 0;
}

.md blockquote {
    font-style: italic;
    border-left: 5px solid #debc76;
    background: #f9f2e3;
    margin: 1rem 0;
    padding: 0.1rem 1.0rem 0.1rem 1.0rem;
}

.md pre {
    display: block;
    font-size: {fontSizeCode};
    overflow: auto;
    background: #eee;
    margin: 1rem 0;
    padding: 0;
}
.md pre code.hljs {
    background: transparent !important;
    line-height: 1.6 !important;
}

.md code {
    font-family: Consolas, "Courier New", monospace;
}

/* 行內code明訂為所在元素之字級(Word匯入html時code不繼承父層字級, font-size:inherit亦無效, 會沿用文件預設字級而與周圍文字不一) */
/* 後宣告優先: li、table先於p, 使清單項目與儲存格內之p內code隨p; 區塊程式碼(pre code)於li、table內維持fontSizeCode */
.md li code {
    font-size: {fontSizeDef};
}
.md table code {
    font-size: {fontSizeTab};
}
.md p code {
    font-size: {fontSizeP};
}
.md h1 code {
    font-size: {fontSizeH1};
}
.md h2 code {
    font-size: {fontSizeH2};
}
.md h3 code {
    font-size: {fontSizeH3};
}
.md h4 code {
    font-size: {fontSizeH4};
}
.md h5 code {
    font-size: {fontSizeH5};
}
.md h6 code {
    font-size: {fontSizeH6};
}
.md li pre code {
    font-size: {fontSizeCode};
}
.md table pre code {
    font-size: {fontSizeCode};
}

.md a {
    color: #0066cc;
    cursor: pointer;
}

.md a[data-footnote-ref]::before {
    content: "[";
}
.md a[data-footnote-ref]::after {
    content: "]";
}
.md sup:has(a[data-footnote-ref]) {
    position: relative;
    vertical-align: baseline; /* 不要推高行距 */
    top: -0.5em;              /* 往上移動看起來像上標 */
    line-height: 0;           /* 避免影響行距 */
}

.md hr {
    margin: 2rem 0;
    padding: 0;
}

.md section {
    margin: 0;
    padding: 0;
}

    `

    //replace
    styleDef = replace(styleDef, '{fontFamilies}', fontFamilies)
    styleDef = replace(styleDef, '{fontSizeDef}', fontSizeDef)
    styleDef = replace(styleDef, '{fontSizeH1}', fontSizeH1)
    styleDef = replace(styleDef, '{fontSizeH2}', fontSizeH2)
    styleDef = replace(styleDef, '{fontSizeH3}', fontSizeH3)
    styleDef = replace(styleDef, '{fontSizeH4}', fontSizeH4)
    styleDef = replace(styleDef, '{fontSizeH5}', fontSizeH5)
    styleDef = replace(styleDef, '{fontSizeH6}', fontSizeH6)
    styleDef = replace(styleDef, '{fontSizeP}', fontSizeP)
    styleDef = replace(styleDef, '{fontSizeTab}', fontSizeTab)
    styleDef = replace(styleDef, '{fontSizeCode}', fontSizeCode)
    styleDef = replace(styleDef, '{textAlignH1}', textAlignH1)
    styleDef = replace(styleDef, '{textAlignH2}', textAlignH2)
    styleDef = replace(styleDef, '{textAlignH3}', textAlignH3)
    styleDef = replace(styleDef, '{textAlignH4}', textAlignH4)
    styleDef = replace(styleDef, '{textAlignH5}', textAlignH5)
    styleDef = replace(styleDef, '{textAlignH6}', textAlignH6)
    styleDef = replace(styleDef, '{tableBorderColor}', tableBorderColor)

    //dp, doc
    let dp = null
    let doc = null
    if (isWindow()) {
        dp = DOMPurify
        doc = document
    }
    else {
        let clib = 'jsdom'
        let { JSDOM } = await import(clib)

        //先讓出一次事件迴圈再建立DOM(R-JSDOM-01(9))
        //  why: jsdom以WeakRef存取其物件, 被讀取過之WeakRef依規範於同一工作(含其全部微任務)結束前不得回收; 本函數除此之外只有微任務, 使用端以迴圈連續await時全部轉換同屬一個工作, 先前各次之DOM皆無從回收, 終至記憶體不足而行程中止(close()無助於此)
        await new Promise((resolve) => setTimeout(resolve, 0))

        let { window } = new JSDOM('')
        dp = DOMPurify(window)
        doc = window.document
    }

    //fixImgSrc, <img>之網址含</title、</style、-->之類字樣者(如未編碼之data: SVG), 清洗器會移除整個src而使圖片消失, 故先改為不含<與>之同義寫法再交其判定(R-IMGKEEP-01)
    //  只處理清洗器自身判定(isValidAttribute)不收者, 其餘維持原寫法; 改寫後仍由清洗器判定, 故危險協定等照舊移除
    let fixImgSrc = (el, ev) => {
        if (el.localName === 'img' && ev.attrName === 'src' && /[<>]/.test(ev.attrValue) && !dp.isValidAttribute('img', 'src', ev.attrValue)) {
            ev.attrValue = encImgSrc(ev.attrValue)
        }
    }

    //sanitize
    //  FORBID_TAGS style: DOMPurify預設允許<style>且不檢查其中之CSS, 輸出以innerHTML(如v-html)置入頁面後會作用於整頁(改整頁背景、隱藏他處區塊), 故移除使用者內容中之style元素(其內CSS一併捨棄, 不外漏為文字)
    //  套件自身之樣式(styleDef)於mergeStyle為true時在清洗之後才加入, 不受影響
    //  fixImgSrc只於本次清洗期間掛上(sanitize為同步), 瀏覽器內與頁面共用同一清洗器時不影響他處
    dp.addHook('uponSanitizeAttribute', fixImgSrc)
    try {
        h = dp.sanitize(h, { FORBID_TAGS: ['style'] })
    }
    finally {
        dp.removeHook('uponSanitizeAttribute', fixImgSrc)
    }

    //DOM後處理: 於sanitize之後以DOM補處理(原htmlConvert之處理併入此處, 消除重複解析)
    //  why DOM: DOMPurify預設會洗掉<a target>, 不可只靠marked renderer; 用已建立之DOM(瀏覽器document / Node端jsdom)避免引入cheerio與addHook全域污染
    //  display:none / data-for="br" / data-for="tab" 為無條件處理; linkBlank / tableHorizontalAlignmentCenter 依opt有條件處理
    let zwsp = String.fromCharCode(0x200B) //零寬空格U+200B, 以ASCII碼點建構避免原始碼出現隱形字元
    let box = doc.createElement('div')
    box.innerHTML = h

    //移除display:none元素
    each(box.querySelectorAll('[style*="display:none"]'), (el) => {
        el.remove()
    })

    //data-for="br": 空div之「換行/空段落」語意標記, 於div內插入零寬空格(U+200B)佔位,
    //使轉docx時段落不被Word匯入丟棄(由w-html2docx端還原移除); 僅對內容為空者處理避免覆蓋既有內容
    //  why data-for(非for): DOMPurify 3.4.12起將for視為label限定屬性, 於div會被洗掉; data-*屬性預設保留故改用data-for承載標記
    each(box.querySelectorAll('div[data-for="br"]'), (el) => {
        if (el.textContent === '') {
            el.textContent = zwsp
        }
    })

    //data-for="tab": 表格標記, 空div之屬性套用至往下第一張table再移除此標記(R-SYNTAX-01、R-TABLE-01)
    //  data-style-th/data-style-td: 分別為th/td之style; data-style-th-{n}/data-style-td-{n}: 逐欄之style; data-style-code: 表內全部行內code之style
    //  data-merge-h/data-merge-v: 左右/上下合併之欄索引; data-merge-keep: 上下合併之區塊不跨頁
    //  處理順序: 全域樣式 → 逐欄樣式 → code繼承 → 左右合併 → 上下合併 → 不跨頁(逐欄樣式先於合併, 合併格保留其欄之樣式; 左右合併後之格不再參與上下合併, 故分類列會切斷上下合併)
    //  why data-*: 標記(data-for)與樣式(data-style-th/td)皆用data-*承載, DOMPurify預設保留; 空div於md預覽不顯示且處理後移除, 與data-for="br"同慣例
    //  why inline於th/td元素: 對應w-html2docx(Word匯入)實測生效寫法, 直接置於th/td元素上(非cell內span)可避免殘留多餘run
    //  無效之屬性值(非欄索引之項、非'true'之data-merge-keep)視為未給, 不拋錯且不影響其餘處理
    //  須先於tableHorizontalAlignmentCenter外包置中之前執行, 否則table被包入div後不再為此標記div之兄弟節點抓不到
    let doneCodes = new WeakSet() //本段已處理之code, 供其後「未標記表格之code繼承字級」略過(R-TABLE-02)
    each(box.querySelectorAll('div[data-for="tab"]'), (el) => {
        let styleTh = el.getAttribute('data-style-th') || ''
        let styleTd = el.getAttribute('data-style-td') || ''
        let styleCode = el.getAttribute('data-style-code') || ''
        let colsH = parseCols(el.getAttribute('data-merge-h') || '')
        let colsV = parseCols(el.getAttribute('data-merge-v') || '')
        let mergeKeep = (el.getAttribute('data-merge-keep') || '').trim() === 'true'
        let tab = el.nextElementSibling
        while (tab && tab.tagName !== 'TABLE') {
            tab = tab.nextElementSibling
        }
        if (tab) {
            let { kpCol, hasSpan, nCol } = getColMap(tab)
            colsV = colsV.filter((c) => c < nCol) //超出欄數之索引無效, 先略過使其不成為合併之階層(超出者於左右合併本無對應之格)
            if (styleTh !== '') {
                each(tab.querySelectorAll('th'), (th) => {
                    addStyle(th, styleTh)
                })
            }
            if (styleTd !== '') {
                each(tab.querySelectorAll('td'), (td) => {
                    addStyle(td, styleTd)
                })
            }

            //逐欄樣式: data-style-th-{n} / data-style-td-{n}, n為0起算之欄索引(4欄則n=0~3)
            //  語意為「第n欄」非「整表第n個cell」, 使該欄各列皆生效(如white-space:nowrap讓整欄不換行)
            //  定位見getNthCells, 有逐欄樣式時才建立
            //  置於全域data-style-th/td之後, 使逐欄可於全域基礎上追加或覆寫(CSS後宣告優先)
            let kpNth = null
            each(el.attributes, (attr) => {
                let ms = attr.name.match(/^data-style-(th|td)-(\d+)$/) //屬性名經HTML解析已小寫化
                if (!ms) {
                    return
                }
                let add = attr.value || ''
                if (add === '') {
                    return
                }
                kpNth = kpNth || getNthCells(tab, kpCol, hasSpan)
                each(kpNth.get(`${ms[1].toUpperCase()}-${cdbl(ms[2])}`), (cell) => {
                    addStyle(cell, add)
                })
            })

            //code繼承所在儲存格之字級與行高, 再附加data-style-code
            //  why: Word匯入html時行內code不繼承所在th/td之inline字級(沿用文件預設字級), 於固定行高下被裁切
            //  取所在cell最終style之font-size、mso-line-height-rule、line-height(同名之取捨見pickProps)寫入code, 置於code自帶style之前(自帶者優先)
            each(tab.querySelectorAll('code'), (code) => {
                doneCodes.add(code)
                let cell = code.closest('th, td')
                let inh = ''
                if (cell && tab.contains(cell)) {
                    inh = pickProps(cell.getAttribute('style') || '', ['font-size', 'mso-line-height-rule', 'line-height'])
                }
                let st = inh + styleCode
                if (st !== '') {
                    if (!/;\s*$/.test(st)) {
                        st += ';'
                    }
                    code.setAttribute('style', st + (code.getAttribute('style') || ''))
                }
            })

            //左右合併, 再上下合併(含不跨頁)
            if (colsH.length > 0) {
                mergeCellsH(tab, kpCol, colsH)
            }
            if (colsV.length > 0) {
                mergeCellsV(tab, kpCol, colsV, mergeKeep, doc)
            }
        }
        el.remove()
    })

    //未標記之表格(markdown表格、手寫html表格)之code繼承所在th/td之inline字級(R-TABLE-02)
    //  why: Word匯入html時行內code不繼承所在th/td之inline字級(沿用文件預設字級), 手寫style之儲存格(如font-size:8pt)內之code因此與儲存格字級不一致, 與data-for="tab"標記之表格同一問題, 故不限標記之表格
    //  只取font-size(行高等不繼承, 與標記之表格不同: 未標記者之行高為使用者手寫, 不代為複製); 已於上段處理之code(標記之表格內者)略過, 不重複寫入; 置於code自帶style之前(自帶者優先)
    each(box.querySelectorAll('th code, td code'), (code) => {
        if (doneCodes.has(code)) {
            return
        }
        let cell = code.closest('th, td') //選擇器為'th code, td code', 故必有所在之th或td
        let inh = pickProps(cell.getAttribute('style') || '', ['font-size'])
        if (inh !== '') {
            code.setAttribute('style', inh + (code.getAttribute('style') || ''))
        }
    })

    //linkBlank: 外部連結另開新頁, 排除同頁錨點(footnote之#fnX)避免註腳連結誤開新分頁
    if (linkBlank) {
        each(box.querySelectorAll('a[href]'), (el) => {
            let href = el.getAttribute('href') || ''
            if (href.slice(0, 1) !== '#') {
                el.setAttribute('target', '_blank')
                el.setAttribute('rel', 'noopener noreferrer')
            }
        })
    }

    //tableHorizontalAlignmentCenter: table設inline-table並外包text-align:center之div, 使html/docx皆可水平置中(block table用margin:auto無法帶入docx)
    if (tableHorizontalAlignmentCenter) {
        each(box.querySelectorAll('table'), (el) => {
            setInlineTable(el) //table變inline-level才吃父層text-align置中(內層仍維持表格排版), 用inline-table而非inline-block以保留border-collapse與欄寬; 不經el.style賦值(R-JSDOM-01)
            let wrap = doc.createElement('div')
            wrap.setAttribute('style', 'text-align: center;') //不經wrap.style賦值: 屬性值不隨DOM實作之序列化而異(與jsdom 30.1.3、31.0.0之輸出逐字相同)
            el.parentNode.insertBefore(wrap, el)
            wrap.appendChild(el)
        })
    }

    h = box.innerHTML

    //r
    let r = {}
    if (mergeStyle) {
        let _h = `\n`
        each(styleSrcs, (v) => {
            let t = `<link rel="stylesheet" href="${v}">\n`
            _h += t
        })
        _h += `<style>${styleDef}</style>\n`
        _h += h
        r = {
            html: _h,
            styleSrcs: [],
            styleDef: '',
        }
    }
    else {
        r = {
            html: h,
            styleSrcs,
            styleDef,
        }
    }

    return r
}


export default md2html
