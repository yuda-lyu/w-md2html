//html字串之標籤掃描(內部函數, 供WMd2html.mjs使用; R-SCAN-01): 對任何輸入皆為線性時間
//  不以正規表示式掃描標籤: 標籤未閉合、註解相連等輸入會使其逐一重掃至字串結尾; 本檔之結果與各函數註解所列之正規表示式相同


//html之空白字元(tab, LF, FF, CR, 半形空格), 不含U+00A0
let isSpace = (c) => c === 32 || c === 9 || c === 10 || c === 12 || c === 13

let isLetter = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122)

//尚無結果之記號
const NONE = -1


//getTagEnds, 各位置(視為在標籤內且不在引號內)至該標籤結尾>之後一位置; 成對引號內之>不算, 引號不成對或無>者為NONE
//  自右而左, 各位置只由其右之結果得出
let getTagEnds = (s) => {
    let n = s.length
    let ends = new Int32Array(n + 1).fill(NONE)
    let next = { 34: NONE, 39: NONE } //右側最近之雙引號與單引號
    for (let i = n - 1; i >= 0; i--) {
        let c = s.charCodeAt(i)
        if (c === 62) {
            ends[i] = i + 1
        }
        else if (c === 34 || c === 39) {
            ends[i] = next[c] === NONE ? NONE : ends[next[c] + 1]
            next[c] = i
        }
        else {
            ends[i] = ends[i + 1]
        }
    }
    return ends
}


//replaceTags, 以註解或標籤為單位由左而右掃描, 各標籤以fun(標籤全文, 標籤名稱, 其後之屬性字串)之回傳值取代, 註解與其餘文字原樣保留
//  註解整段為一個單位(未閉合者至字串結尾), 屬性值可含引號包住之>與<, 故註解內或其他標籤屬性值內之標籤字樣不會被當成標籤
//  同 s.replace(/<!--[\s\S]*?(?:-->|$)|<([A-Za-z][^ \t\n\f\r/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, …)
let replaceTags = (s, fun) => {
    let n = s.length
    let ends = getTagEnds(s)
    let r = ''
    let done = 0 //已輸出至此
    let iNo = 0 //此前起首之標籤皆不成立
    let i = s.indexOf('<')
    while (i !== -1) {
        let to = i + 1 //下一個起找位置
        if (s.startsWith('<!--', i)) {
            let k = s.indexOf('-->', i + 4)
            to = k === -1 ? n : k + 3
        }
        else if (i >= iNo && isLetter(s.charCodeAt(i + 1))) {

            //標籤名稱至空白,/,>為止; 其後不成標籤者(引號不成對)名稱逐字縮短再試, 同正規表示式之回溯
            let e = i + 2
            while (e < n && !isSpace(s.charCodeAt(e)) && s[e] !== '/' && s[e] !== '>') {
                e++
            }
            let k = e
            while (k >= i + 2 && ends[k] === NONE) {
                k--
            }
            if (k >= i + 2) {
                to = ends[k]
                r += s.slice(done, i) + fun(s.slice(i, to), s.slice(i + 1, k), s.slice(k, to - 1))
                done = to
            }
            else {
                iNo = e //同一段名稱內起首者, 所試之位置皆已試過
            }

        }
        i = s.indexOf('<', to)
    }
    return r + s.slice(done)
}


//removeEmptyLinks, 移除內容只有空白、標籤、註解與記號mark(單一字元, 至少一個)之連結<a …>…</a>
//  同 s.replace(/<a(?:[ \t\n\f\r]屬性*)?>項*mark(?:項|mark)*<\/a[ \t\n\f\r]*>/gi, ''), 項為空白、註解<!--…-->或標籤<…>、</…>, 屬性同replaceTags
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


export { replaceTags, removeEmptyLinks }
