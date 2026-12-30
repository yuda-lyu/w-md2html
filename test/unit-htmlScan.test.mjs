import assert from 'assert/strict'
import { JSDOM } from 'jsdom'
import { replaceTags, findAttr, getAttr, removeEmptyLinks } from '../src/_htmlScan.mjs'


//html字串之標籤掃描(R-SCAN-01), 規格:
//  replaceTags: 以註解或標籤為單位由左而右, 各標籤以fun(標籤全文, 標籤名稱, 屬性字串)之回傳值取代; 註解與其餘文字原樣保留, 註解內或屬性值內之標籤字樣不算標籤
//  removeEmptyLinks: 內容只有空白、標籤、註解與記號(至少一個)之<a …>…</a>整段移除, 其餘原樣保留
//  標籤之界線與屬性之切法同html解析器: 引號只在等號後之第一個字元(可隔空白)時才是屬性值之起點, 其餘位置(標籤名稱, 屬性名稱, 未加引號之值內)之 " ' < = 為其一部分; 未閉合之標籤延伸至字串結尾, 其後不再有標籤
//  對照: 下列依html解析規則寫成之正規表示式(短字串以其為準), 與jsdom; 耗時隨字串長度成正比
describe('unit-htmlScan html字串之標籤掃描', function() {

    let mark = '\u0001'
    //各段後之否定預看使其只能取最長者, 不因回溯而切成別種
    let W = String.raw`[ \t\n\f\r]`
    let val = String.raw`"[^"]*"|'[^']*'|(?=>)|[^ \t\n\f\r"'>][^ \t\n\f\r>]*(?![^ \t\n\f\r>])`
    let name = String.raw`[^ \t\n\f\r/>][^ \t\n\f\r/>=]*(?![^ \t\n\f\r/>=])`
    let attrsHtml = String.raw`(?:[ \t\n\f\r/]|${name}(?:${W}*=${W}*(?:${val})|(?!${W}*=)))*`
    let tagName = String.raw`[A-Za-z][^ \t\n\f\r/>]*(?![^ \t\n\f\r/>])`
    let reTag = new RegExp(String.raw`<!--[\s\S]*?(?:-->|$)|<(${tagName})(${attrsHtml})>|<[A-Za-z][\s\S]*$`, 'g')
    let sk = String.raw`${W}|<!--[\s\S]*?-->|<\/?${tagName}${attrsHtml}>`
    let reLink = new RegExp(String.raw`<a(?:${W}${attrsHtml})?>(?:${sk})*\u0001(?:${sk}|\u0001)*<\/a${W}*>`, 'gi')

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

        it('引號只在等號後之第一個字元時才是屬性值之起點, 其餘位置之引號不影響標籤之結尾', function() {
            for (let [s, want] of [
                ['<b "><i>', '[<b ">|b| "][<i>|i|]'], //屬性名稱
                ['<b\'c d><i>', '[<b\'c d>|b\'c| d][<i>|i|]'], //標籤名稱
                ['<b \'c d><i>', '[<b \'c d>|b| \'c d][<i>|i|]'],
                ['<a <b>', '[<a <b>|a| <b]'],
                ['<b c=it\'s d>\'<i>', '[<b c=it\'s d>|b| c=it\'s d]\'[<i>|i|]'], //未加引號之值
                ['<b c=5">"<i>', '[<b c=5">|b| c=5"]"[<i>|i|]'],
                ['<b c=d=">">', '[<b c=d=">|b| c=d="]">'],
                ['<b c=/>', '[<b c=/>|b| c=/]'],
                ['<b c/=">">', '[<b c/=">|b| c/="]">'], //名稱後遇/者, 其後之=為下一個名稱之起首
                ['<b =">">', '[<b =">|b| ="]">'],
                ['<b c=>">', '[<b c=>|b| c=]">'],
                ['<b c=">">', '[<b c=">">|b| c=">"]'], //以下為屬性值之起點
                ['<b c \n= \t">">', '[<b c \n= \t">">|b| c \n= \t">"]'],
                ['<b/c=\'>\'>', '[<b/c=\'>\'>|b|/c=\'>\']'],
                ['<b c="x"d=\'>\'>', '[<b c="x"d=\'>\'>|b| c="x"d=\'>\']'],
                ['<b "c=">">', '[<b "c=">">|b| "c=">"]'],
            ]) {
                assert.equal(runTags(s), want, s)
            }
        })

        it('未閉合之標籤(無>, 或屬性值之引號不成對)延伸至字串結尾, 其後之標籤字樣不算標籤', function() {
            for (let s of ['<b c="><i>', '<b c=\'d><i e="\'f">', '<b c <i', '<b <!-- ']) {
                let want = s.endsWith('f">') ? '[<b c=\'d><i e="\'f">|b| c=\'d><i e="\'f"]' : s
                assert.equal(runTags(s), want, s)
                assert.equal(runTags(`<u>${s}`), `[<u>|u|]${want}`, s)
            }
        })

        it('隨機標籤10000組: 標籤之結尾與第一個src之值同jsdom', function() {
            let box = new JSDOM('').window.document.createElement('div')
            let toks = [' ', ' ', '\n', '\t', '\f', '/', '>', '=', '"', '\'', 'src', 'SRC', 'src=', ' src=', ' src=b', '="', '=\'', 'alt=it\'s', 'a.png', 'b', '<5', 'src="a>b"', '\u00a0']
            let rnd = mkRnd(20261231)
            let [nTag, nSrc] = [0, 0]
            for (let i = 0; i < 10000; i++) {
                let s = `<${['img', 'IMG', 'img"', 'img=\''][rnd(12)] ?? 'img'}${Array.from({ length: 1 + rnd(14) }, () => toks[rnd(toks.length)]).join('')}`
                box.innerHTML = s
                let el = box.firstElementChild
                let want = el === null ? null : [el.localName, el.getAttribute('src'), el.localName === 'img' ? el.nextSibling?.nodeValue ?? '' : el.textContent]
                let got = null
                let k = 0
                replaceTags(s, (m, name, attrs) => {
                    k++
                    got = [name.toLowerCase(), getAttr(attrs, 'src'), s.slice(m.length)]
                    return m
                })
                assert.equal(k <= 1, true, JSON.stringify(s))
                assert.deepEqual(got, want, JSON.stringify(s))
                nTag += got === null ? 0 : 1
                nSrc += got !== null && got[1] ? 1 : 0
            }
            assert.equal(nTag > 3000 && nTag < 10000 && nSrc > 1000, true, `成標籤者${nTag}組, 有src者${nSrc}組`)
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
            for (let s of ['<a '.repeat(100000), '<a'.repeat(100000), `<${'a'.repeat(200000)}`, `<${'a"'.repeat(100001)}`, '<a b=\''.repeat(60001), `<a b="${'<a>'.repeat(60000)}`]) {
                let ms = msOf(() => assert.equal(replaceTags(s, show) === s, true))
                assert.equal(ms < 5000, true, `${s.slice(0, 6)}… ${ms}ms`)
            }
        })

    })

    describe('findAttr, getAttr', function() {

        it('取第一個同名(不分大小寫, 完整相等)之屬性: 值, 起點與長度; 無此屬性為null', function() {
            for (let [attrs, want] of [
                [' src="a b"', { value: 'a b', index: 1, length: 9 }],
                [' SRC=\'a"b\'', { value: 'a"b', index: 1, length: 9 }],
                [' x src=a/b.png y', { value: 'a/b.png', index: 3, length: 11 }],
                [' src \n=\t"a"', { value: 'a', index: 1, length: 10 }],
                [' src', { value: '', index: 1, length: 3 }],
                [' src=', { value: '', index: 1, length: 4 }],
                [' src="" src=b', { value: '', index: 1, length: 6 }],
                [' src=a src="b"', { value: 'a', index: 1, length: 5 }],
                [' alt=it\'s src=a.png', { value: 'a.png', index: 10, length: 9 }],
                [' alt=5" src="a"', { value: 'a', index: 8, length: 7 }],
                [' alt=x=y src=a=\'b<c', { value: 'a=\'b<c', index: 9, length: 10 }],
                [' al\'t=x src=a', { value: 'a', index: 8, length: 5 }],
                [' alt="x"src=\'a\'', { value: 'a', index: 8, length: 7 }],
                ['/src=a/', { value: 'a/', index: 1, length: 6 }],
                [' src=a\u00a0b', { value: 'a\u00a0b', index: 1, length: 7 }], //不換行空白不是分隔
                [' data-src="x" src="y"', { value: 'y', index: 14, length: 7 }],
                [' =src=a', null], //名稱為 =src
                [' "src=a', null],
                [' src"=a', null],
                [' alt="src=x" title=src=y', null],
                ['', null],
            ]) {
                assert.deepEqual(findAttr(attrs, 'src'), want, attrs)
                assert.equal(getAttr(attrs, 'src'), want === null ? null : want.value, attrs)
            }
        })

    })

    describe('removeEmptyLinks', function() {

        it('內容只有空白、標籤、註解與記號之連結移除; 無記號或有文字者保留', function() {
            for (let [s, want] of [
                [`甲<a href="x">${mark}</a>乙`, '甲乙'],
                [`<A href='x>y'>${mark}</A >`, ''],
                [`<a title=it's href=b>${mark}</a>乙'`, '乙\''], //未加引號之值內之引號
                [`<a><b c=5">${mark}</b></a>乙"`, '乙"'],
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
