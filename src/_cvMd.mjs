import path from 'path'
import each from 'lodash-es/each.js'
import split from 'lodash-es/split.js'
import trim from 'lodash-es/trim.js'
import join from 'lodash-es/join.js'
import isestr from 'wsemi/src/isestr.mjs'
import replace from 'wsemi/src/replace.mjs'
import html2str from 'wsemi/src/html2str.mjs'
import pmSeries from 'wsemi/src/pmSeries.mjs'
import genID from 'wsemi/src/genID.mjs'
import md2html from './md2html.mjs'
import { replaceTags, findAttr, getAttr, removeEmptyLinks } from './_htmlScan.mjs'


//md內容轉html(內部函數): 圖表編號、登記圖片引用、解析與清洗(R-IMGREF-01)
//  轉檔(WMd2html)與列出圖片引用(getImgRefs)皆經本檔, 故何者為圖片引用之判讀相同


//圖片引用之起首屬非本機圖者: 通訊協定(至少2字元, 故磁碟代號C:\不誤判), 協定相對(//)與錨點(#)
let reOther = /^(?:[A-Za-z][A-Za-z0-9+.-]+:|\/\/|#)/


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


//圖表編號: 「圖n」「表n」依序編號, 並將{圖表名}取代為對應之編號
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


//cvMd, md內容轉html, 圖片引用以佔位符標示
//  md語法圖(image token)與原始<img>標籤(html token)皆於walkTokens逐一交regImg({ ref, text, fp })登記: ref為所寫之引用, text為其中{title}已取代者, fp為本機圖之絕對路徑(非本機圖與空值為空字串)
//    regImg回傳編號者, src改為佔位符(phImg加編號), 待清洗後由呼叫端處理; 回傳null者維持原值
//  why 佔位符: ①DOMPurify會移除值為Windows絕對路徑(C:\...)之src(視為未知通訊協定), 絕對路徑只能於清洗之後寫入; ②圖片之data URL不經marked, DOMPurify與jsdom, 其堆積不隨圖片總量放大(清洗後堆積約為html字元數之35倍)
//  路徑一律以fdIn解析(絕對路徑照用); 引用內之{title}於解析路徑之前先取代為nameIn, 是否為本機圖則以所寫之引用判定, 故來源檔名以#起首者(#a.md之{title}.png)仍為本機圖
//  keepOther為true時, 非本機圖之去留仍須由清洗依其協定決定, 故不以佔位符取代全值: md語法圖保留協定(協定加佔位符), 原始<img>照原樣另加屬性attrOther(值為編號)
//  texts為呼叫端其後會併入輸出之文字, 佔位符不得與其重複; optMd為轉給md2html之選項
//  回傳{ html, phImg, attrOther }
let cvMd = async (md, { fdIn, nameIn, regImg, keepOther = false, texts, optMd }) => {

    //圖表編號
    md = await cvItemNum(md, '圖')
    md = await cvItemNum(md, '表')
    // console.log(md)

    //phImg, 佔位符每次轉換隨機產生, 使md與模板無從預先寫出同形文字(含取代{title}或解碼字元參照之後才成形者); 且不得與md及texts內文字重複
    let phImg = `wmd2htmlimg${genID()}`
    while ([md, ...texts].some((s) => s.includes(phImg))) {
        phImg += 'x'
    }
    let attrOther = `data-${phImg}`.toLowerCase()

    //regRef, 登記一處引用; 回傳{ id: 編號或null, other: 保留原值者之協定, 其餘為null }
    let regRef = (ref) => {
        let m = reOther.exec(ref)
        let text = replace(ref, '{title}', nameIn)
        let fp = isestr(ref) && m === null ? path.resolve(fdIn, text) : ''
        return { id: regImg({ ref, text, fp }), other: keepOther && m !== null ? m[0] : null }
    }

    //原始<img>標籤之src: 對html token(區塊與行內)之text呼叫, 故程式碼區塊與行內程式碼(非html token)內之文字不處理
    //  以getItemName同一掃描函數(replaceTags)逐標籤處理, 一段文字可有任意多個<img>(不分行, 標籤屬性可跨行); 只處理<img>標籤(不分大小寫)之src屬性, 屬性名稱須完整相等(data-src, 他標籤之src皆不是, 註解內之<img>亦不處理)
    //  src值可為雙引號, 單引號或無引號(依html解析器規則, 見findAttr), 同一標籤有多個src時只取第一個(與html解析器一致); 取代者整個src屬性改寫為src="佔位符"(一律雙引號), 之後與md語法圖同一流程
    let cvPicRef = (html) => {
        return replaceTags(html, (m, name, attrs) => {
            let a = name.toLowerCase() === 'img' ? findAttr(attrs, 'src') : null
            if (a === null) {
                return m
            }
            let { id, other } = regRef(a.value)
            if (id === null) {
                return m
            }
            if (other !== null) {
                return `<${name} ${attrOther}=${id} ${attrs}>`
            }
            return `<${name}${attrs.slice(0, a.index)}src="${phImg}${id}"${attrs.slice(a.index + a.length)}>`
        })
    }

    //funWalkTokens, md語法圖(image token)與原始<img>(html token, 區塊與行內)皆於此登記
    optMd.funWalkTokens = (token) => {
        if (token.type === 'image') {
            let { id, other } = regRef(token.href)
            if (id !== null) {
                token.href = `${other ?? ''}${phImg}${id}`
            }
        }
        else if (token.type === 'html') {
            token.text = cvPicRef(token.text)
        }
    }

    let { html } = await md2html(md, optMd)

    return { html, phImg, attrOther }
}


export default cvMd
