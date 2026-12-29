import assert from 'assert/strict'
import { replaceTags, removeEmptyLinks } from '../src/_htmlScan.mjs'


//html字串之標籤掃描(R-SCAN-01), 規格:
//  replaceTags: 以註解或標籤為單位由左而右, 各標籤以fun(標籤全文, 標籤名稱, 屬性字串)之回傳值取代; 註解與其餘文字原樣保留, 註解內或屬性值內之標籤字樣不算標籤
//  removeEmptyLinks: 內容只有空白、標籤、註解與記號(至少一個)之<a …>…</a>整段移除, 其餘原樣保留
//  兩者之結果定義為與下列正規表示式相同(短字串以其為準), 而耗時隨字串長度成正比
describe('unit-htmlScan html字串之標籤掃描', function() {

    let mark = '\u0001'
    let reTag = /<!--[\s\S]*?(?:-->|$)|<([A-Za-z][^ \t\n\f\r/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g
    let sk = String.raw`[ \t\n\f\r]|<!--[\s\S]*?-->|<\/?[A-Za-z](?:[^>"']|"[^"]*"|'[^']*')*>`
    let reLink = new RegExp(String.raw`<a(?:[ \t\n\f\r](?:[^>"']|"[^"]*"|'[^']*')*)?>(?:${sk})*\u0001(?:${sk}|\u0001)*<\/a[ \t\n\f\r]*>`, 'gi')

    //固定種子之亂數(整數0~n-1)
    let mkRnd = (seed) => (n) => {
        seed = (seed * 1103515245 + 12345) % 2147483648
        return Math.floor(seed / 2147483648 * n)
    }

    //各標籤以[標籤全文|名稱|屬性]取代, 使三個引數皆現於結果
    let show = (m, name, attrs) => `[${m}|${name}|${attrs}]`

    //計次之字串: 取字元與找字元之次數不逾長度之固定倍數, 逾者即拋錯, 使掃描位置不前進者立即轉紅而不無限執行
    class CountStr extends String {
        #n = 0

        #add() {
            this.#n++
            if (this.#n > 100 + 20 * this.length) {
                throw new Error(`取字元次數逾上限: ${JSON.stringify(String(this))}`)
            }
        }

        charCodeAt(i) {
            this.#add()
            return super.charCodeAt(i)
        }

        indexOf(...args) {
            this.#add()
            return super.indexOf(...args)
        }
    }

    let runTags = (s) => replaceTags(new CountStr(s), show)

    let runLinks = (s) => removeEmptyLinks(new CountStr(s), mark)

    let msOf = (fun) => {
        let t = performance.now()
        fun()
        return performance.now() - t
    }

    describe('replaceTags', function() {

        it('標籤名稱與屬性字串; 結束標籤、非字母起首者與未閉合者不是標籤', function() {
            for (let [s, want] of [
                ['', ''],
                ['無標籤', '無標籤'],
                ['a<b>c</b>', 'a[<b>|b|]c</b>'],
                ['<img src="a.png"/>', '[<img src="a.png"/>|img| src="a.png"/]'],
                ['<br/>', '[<br/>|br|/]'],
                ['<a\nhref=x>t', '[<a\nhref=x>|a|\nhref=x]t'],
                ['<1> < b> <>', '<1> < b> <>'],
                ['<b', '<b'],
                ['<b c="d', '<b c="d'],
                ['<b><i>', '[<b>|b|][<i>|i|]'],
            ]) {
                assert.equal(runTags(s), want, s)
            }
        })

        it('標籤名稱之起首只限英文字母(A至Z與a至z, 含首尾字母)', function() {
            for (let c of ['A', 'Z', 'a', 'z']) {
                assert.equal(runTags(`<${c}>`), `[<${c}>|${c}|]`)
            }
            for (let c of ['@', '[', '`', '{', '0', '-', '圖']) { //前四者為字元碼緊鄰A, Z, a, z者
                assert.equal(runTags(`<${c}>`), `<${c}>`)
            }
        })

        it('引號包住之>與<屬於屬性值; 註解(含未閉合者)整段不處理', function() {
            for (let [s, want] of [
                ['<p t="<b>">x', '[<p t="<b>">|p| t="<b>"]x'],
                ['<p t=\'">\'>x', '[<p t=\'">\'>|p| t=\'">\']x'],
                ['<!-- <b> --><i>', '<!-- <b> -->[<i>|i|]'],
                ['<!--><b>--><i>', '<!--><b>-->[<i>|i|]'],
                ['<i><!-- <b>', '[<i>|i|]<!-- <b>'],
            ]) {
                assert.equal(runTags(s), want, s)
            }
        })

        it('引號不成對者: 不成標籤之<略過, 其後之標籤照常', function() {
            for (let [s, want] of [
                ['<b "><i>', '<b ">[<i>|i|]'],
                ['<b\'c d><i>', '[<b\'c d>|b\'c| d][<i>|i|]'], //引號在名稱內者屬於名稱
                ['<b \'c d><i>', '<b \'c d>[<i>|i|]'],
                ['<a <b>', '[<a <b>|a| <b]'],
            ]) {
                assert.equal(runTags(s), want, s)
            }
        })

        it('隨機字串30000組: 結果同對照之正規表示式', function() {
            let toks = ['<', '>', '"', '\'', '/', ' ', '\n', '\u00a0', '=', 'a', 'B', '<a', '<img', '<img src=x>', '<!--', '-->', '--', '!', '<b c="d>">', '</b>', '圖n', '<a"', '\'>']
            let rnd = mkRnd(20261229)
            let hit = 0
            for (let i = 0; i < 30000; i++) {
                let s = Array.from({ length: 1 + rnd(24) }, () => toks[rnd(toks.length)]).join('')
                let want = s.replace(reTag, (m, name, attrs) => (name === undefined ? m : show(m, name, attrs)))
                assert.equal(runTags(s), want, JSON.stringify(s))
                hit += want !== s ? 1 : 0
            }
            assert.equal(hit > 10000, true, `含標籤者${hit}組`)
        })

        it('未閉合之標籤極多或名稱極長者: 耗時不隨長度平方成長', function() {
            for (let s of ['<a '.repeat(100000), '<a'.repeat(100000), `<${'a'.repeat(200000)}`, `<${'a"'.repeat(100001)}`]) {
                let ms = msOf(() => assert.equal(replaceTags(s, show) === s, true))
                assert.equal(ms < 5000, true, `${s.slice(0, 6)}… ${ms}ms`)
            }
        })

    })

    describe('removeEmptyLinks', function() {

        it('內容只有空白、標籤、註解與記號之連結移除; 無記號或有文字者保留', function() {
            for (let [s, want] of [
                [`甲<a href="x">${mark}</a>乙`, '甲乙'],
                [`<A href='x>y'>${mark}</A >`, ''],
                [`<a>\n<b>${mark}${mark}</b> <!-- 註 --></a>乙`, '乙'],
                [`<a><!-- 註 -->${mark}</a>`, ''],
                [`<a>字${mark}</a>`, `<a>字${mark}</a>`],
                [`<a>${mark}字</a>`, `<a>${mark}字</a>`],
                [`<a>\u00a0${mark}</a>`, `<a>\u00a0${mark}</a>`],
                ['<a><b></b></a>', '<a><b></b></a>'],
                [`<ab>${mark}</ab>`, `<ab>${mark}</ab>`],
                [`<a>${mark}`, `<a>${mark}`],
                [`<a>${mark}</a`, `<a>${mark}</a`],
                [`<a>${mark}</a><a>${mark}</a>`, ''],
                [`甲<a>${mark}</a>乙<a>${mark}</a>丙`, '甲乙丙'],
            ]) {
                assert.equal(runLinks(s), want, JSON.stringify(s))
            }
        })

        it('隨機字串30000組: 結果同對照之正規表示式', function() {
            let toks = ['<a>', '<A >', '<a href="x>y">', '<a href=\'', '</a>', '</A \n>', '</a', '</b>', '<b>', '<ab>', mark, mark, mark, ' ', '\n', '<!--', '-->', '<!---->', '<!-- c -->', '>', '"', '\'', '字', '\u00a0', '<', '/']
            let rnd = mkRnd(20261230)
            let hit = 0
            let chk = (s) => {
                let want = s.replace(reLink, '')
                assert.equal(runLinks(s), want, JSON.stringify(s))
                hit += want !== s ? 1 : 0
            }
            for (let i = 0; i < 15000; i++) {
                chk(Array.from({ length: 1 + rnd(16) }, () => toks[rnd(toks.length)]).join(''))
                chk(`${toks[rnd(3)]}${Array.from({ length: 1 + rnd(8) }, () => toks[rnd(toks.length)]).join('')}</a>`)
            }
            assert.equal(hit > 1000, true, `有移除者${hit}組`)
        })

        it('註解、連結或未閉合之標籤極多者: 耗時不隨長度平方成長', function() {
            for (let s of [`<a>${'<!---->'.repeat(20000)}${mark}字</a>`, `${'<a>'.repeat(60000)}${mark}`, `${'<a '.repeat(60000)}${mark}`, `<a>${mark.repeat(200000)}`]) {
                let ms = msOf(() => assert.equal(removeEmptyLinks(s, mark) === s, true))
                assert.equal(ms < 5000, true, `${s.slice(0, 10)}… ${ms}ms`)
            }
        })

    })

})
