//html字串之標籤掃描(內部函數; R-SCAN-01): 標籤之界線與屬性之切法同html解析器, 對任何輸入皆為線性時間
//  引號只在等號後之第一個字元(可隔空白)時才是屬性值之起點; 標籤名稱、屬性名稱與未加引號之值內之 " ' < = 皆為其一部分
//  不以正規表示式掃描標籤: 標籤未閉合、註解相連等輸入會使其逐一重掃至字串結尾


//html之空白字元(tab, LF, FF, CR, 半形空格), 不含U+00A0
let isSpace = (c) => c === 32 || c === 9 || c === 10 || c === 12 || c === 13

let isLetter = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122)

//尚無結果之記號
const NONE = -1

//屬性: 名稱(首字元可為=或引號), 其後可有等號與值(雙引號, 單引號或無引號)
let reAttr = /([^ \t\n\f\r/>][^ \t\n\f\r/>=]*)(?:[ \t\n\f\r]*=[ \t\n\f\r]*(?:"([^"]*)"|'([^']*)'|([^ \t\n\f\r"'>][^ \t\n\f\r>]*))?)?/g


//getTagEnds, 各位置視為在標籤名稱內時, 該標籤結尾>之後一位置; 未閉合(無>, 或屬性值之引號不成對)者為NONE
//  自右而左, 各位置於各種所在(標籤名稱, 屬性之間, 屬性名稱, 等號之後, 無引號之值)之結果只由其右之結果得出
let getTagEnds = (s) => {
    let n = s.length
    let ends = new Int32Array(n + 1).fill(NONE) //標籤名稱內
    let gaps = new Int32Array(n + 1).fill(NONE) //屬性之間
    let atName = NONE //屬性名稱內或其後之空白
    let atEqual = NONE //等號之後, 值之前
    let atValue = NONE //無引號之值內
    let next = { 34: NONE, 39: NONE } //右側最近之雙引號與單引號
    for (let i = n - 1; i >= 0; i--) {
        let c = s.charCodeAt(i)
        if (c === 62) {
            atName = atEqual = atValue = ends[i] = gaps[i] = i + 1
        }
        else if (isSpace(c)) {
            atValue = ends[i] = gaps[i] = gaps[i + 1]
        }
        else {
            let isSlash = c === 47
            ends[i] = isSlash ? gaps[i + 1] : ends[i + 1]
            gaps[i] = isSlash ? gaps[i + 1] : atName
            if (isSlash) {
                atName = gaps[i + 1]
            }
            else if (c === 61) {
                atName = atEqual
            }
            atEqual = atValue
            if (c === 34 || c === 39) {
                atEqual = next[c] === NONE ? NONE : gaps[next[c] + 1]
                next[c] = i
            }
        }
    }
    return ends
}


//replaceTags, 以註解或標籤為單位由左而右掃描, 各標籤以fun(標籤全文, 標籤名稱, 其後之屬性字串)之回傳值取代, 註解與其餘文字原樣保留
//  註解整段為一個單位(未閉合者至字串結尾), 屬性值可含引號包住之>與<, 故註解內或其他標籤屬性值內之標籤字樣不會被當成標籤
//  未閉合之標籤延伸至字串結尾(同html解析器), 其後不再有標籤
let replaceTags = (s, fun) => {
    let n = s.length
    let ends = getTagEnds(s)
    let r = ''
    let done = 0 //已輸出至此
    let i = s.indexOf('<')
    while (i !== -1) {
        let to = i + 1 //下一個起找位置
        if (s.startsWith('<!--', i)) {
            let k = s.indexOf('-->', i + 4)
            to = k === -1 ? n : k + 3
        }
        else if (isLetter(s.charCodeAt(i + 1))) {
            to = ends[i + 1]
            if (to === NONE) {
                break
            }

            //標籤名稱至空白,/,>為止
            let e = i + 2
            while (!isSpace(s.charCodeAt(e)) && s[e] !== '/' && s[e] !== '>') {
                e++
            }

            r += s.slice(done, i) + fun(s.slice(i, to), s.slice(i + 1, e), s.slice(e, to - 1))
            done = to
        }
        i = s.indexOf('<', to)
    }
    return r + s.slice(done)
}


//findAttr, attrs為replaceTags所給之屬性字串, 回傳第一個名稱(不分大小寫, 須完整相等)為name(小寫)者{value: 屬性值, index: 該屬性(含名稱, 等號與值)於attrs之起點, length: 其長度}, 無此屬性回傳null
//  屬性不帶值時value為空字串; 同名者只取第一個, 與html解析器一致; 值內之字元參照不解碼
let findAttr = (attrs, name) => {
    for (let m of attrs.matchAll(reAttr)) {
        if (m[1].toLowerCase() === name) {
            return { value: m[2] ?? m[3] ?? m[4] ?? '', index: m.index, length: m[0].length }
        }
    }
    return null
}


//getAttr, 取屬性值, 無此屬性回傳null, 屬性不帶值回傳空字串
let getAttr = (attrs, name) => {
    let a = findAttr(attrs, name)
    return a === null ? null : a.value
}


//removeEmptyLinks, 移除內容只有空白、標籤、註解與記號mark(單一字元, 至少一個)之連結<a …>…</a>
//  註解之結尾可為其後任一-->(由近而遠), 逐一嘗試之組合數隨註解數倍增; 改為自右而左記下各位置之結果, 各位置只算一次
let removeEmptyLinks = (s, mark) => {
    let n = s.length
    let ends = getTagEnds(s)

    //各位置起可至之連結結尾: to1為尚未遇記號者, to2為已遇記號者; cm1, cm2為該位置起最近之註解結尾而其後有結果者
    let [to1, to2, cm1, cm2] = Array.from({ length: 4 }, () => new Int32Array(n + 8).fill(NONE))

    //</a>之結尾
    let getClose = (i) => {
        if (s[i] !== '<' || s[i + 1] !== '/' || (s[i + 2] !== 'a' && s[i + 2] !== 'A')) {
            return NONE
        }
        let k = i + 3
        while (isSpace(s.charCodeAt(k))) {
            k++
        }
        return s[k] === '>' ? k + 1 : NONE
    }

    //以項前進時之結果, to與cm為同一組
    let getNext = (i, to, cm) => {
        if (isSpace(s.charCodeAt(i))) {
            return to[i + 1]
        }
        if (s[i] !== '<') {
            return NONE
        }
        if (s.startsWith('<!--', i)) {
            let k = cm[i + 7] //<!--與-->不重疊, 故至少7字元
            return k === NONE ? NONE : to[k]
        }
        let k = s[i + 1] === '/' ? i + 2 : i + 1
        if (!isLetter(s.charCodeAt(k)) || ends[k + 1] === NONE) {
            return NONE
        }
        return to[ends[k + 1]]
    }

    for (let i = n; i >= 0; i--) {
        to2[i] = s[i] === mark ? to2[i + 1] : getNext(i, to2, cm2)
        if (to2[i] === NONE) {
            to2[i] = getClose(i)
        }
        to1[i] = s[i] === mark ? to2[i + 1] : getNext(i, to1, cm1)
        let isCmEnd = s.startsWith('-->', i - 3)
        cm1[i] = isCmEnd && to1[i] !== NONE ? i : cm1[i + 1]
        cm2[i] = isCmEnd && to2[i] !== NONE ? i : cm2[i + 1]
    }

    let r = ''
    let done = 0
    let i = s.indexOf('<')
    while (i !== -1) {
        let to = NONE
        if ((s[i + 1] === 'a' || s[i + 1] === 'A') && (s[i + 2] === '>' || isSpace(s.charCodeAt(i + 2))) && ends[i + 2] !== NONE) {
            to = to1[ends[i + 2]]
        }
        if (to !== NONE) {
            r += s.slice(done, i)
            done = to
        }
        i = s.indexOf('<', to !== NONE ? to : i + 1)
    }
    return r + s.slice(done)
}


export { replaceTags, findAttr, getAttr, removeEmptyLinks }
