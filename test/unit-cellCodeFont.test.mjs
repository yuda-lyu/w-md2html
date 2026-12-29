import assert from 'assert'
import { JSDOM } from 'jsdom'
import md2html from '../src/md2html.mjs'


//無標記之表: 行內code繼承所在th/td之inline font-size(R-CODEFONT-01(3))
//  過去只有data-for="tab"之標記表會把儲存格之字級寫入其內code; 無標記之html表以手寫style設儲存格字級時, 其內code於Word匯入後採styleDef之fontSizeTab而非儲存格字級
//  現無標記之表亦同: code取所在th/td(最近者)之inline style之font-size(同名者取實際生效之宣告), 置於code自帶style之前(自帶者優先); 儲存格無inline font-size者不加style
//  標記表之處理(font-size、mso-line-height-rule、line-height與data-style-code)不變, 其內之code不重複處理
describe('unit-cellCodeFont 無標記之表: 行內code繼承儲存格之inline字級', function() {

    let conv = async (md, opt = {}) => (await md2html(md, { mergeStyle: false, ...opt })).html

    //一個儲存格之html表(單一區塊, 其內無空行)
    let tab = (cell, tag = 'td') => `<table><tr><${tag} ${cell.attrs}>${cell.body}</${tag}></tr></table>`

    it('td: code取儲存格inline font-size', async function() {
        let out = await conv(tab({ attrs: 'style="font-size:9pt;"', body: '項目 <code>a_b</code>' }))
        assert.strict.equal(out.includes('<code style="font-size:9pt;">a_b</code>'), true)
    })

    it('th: code取儲存格inline font-size', async function() {
        let out = await conv(tab({ attrs: 'style="font-size:11pt"', body: '代號 <code>h_a</code>' }, 'th'))
        assert.strict.equal(out.includes('<code style="font-size:11pt;">h_a</code>'), true)
    })

    it('儲存格style含其他宣告: 只取font-size(值去頭尾空白)', async function() {
        let out = await conv(tab({ attrs: 'style="color:red; font-size: 9pt ; line-height:12pt; mso-line-height-rule:exactly"', body: '<code>a</code>' }))
        assert.strict.equal(out.includes('<code style="font-size:9pt;">a</code>'), true)
    })

    it('同名宣告取最後者, 屬性名不分大小寫', async function() {
        let out = await conv(tab({ attrs: 'style="font-size:8pt; FONT-SIZE:9pt"', body: '<code>a</code>' }))
        assert.strict.equal(out.includes('<code style="font-size:9pt;">a</code>'), true)
    })

    //規格: 取儲存格上實際生效之宣告(CSS): 帶!important者不被其後未帶者覆寫, 皆帶或皆不帶時取最後者; 寫入code之值不帶!important(優先度不隨繼承傳遞)
    it('帶!important之宣告優先於未帶者, 同為!important取最後者', async function() {
        for (let [st, want] of [
            ['font-size:9pt !important;', '9pt'],
            ['font-size:9pt !important; font-size:14pt;', '9pt'],
            ['font-size:14pt; font-size:9pt ! IMPORTANT;', '9pt'],
            ['font-size:9pt!important; font-size:8pt!important; font-size:14pt', '8pt'],
        ]) {
            let out = await conv(tab({ attrs: `style="${st}"`, body: '<code>a</code>' }))
            assert.strict.equal(out.includes(`<code style="font-size:${want};">a</code>`), true, st)
        }
    })

    //規格: 值為空之宣告無效, 視為沒有該宣告
    it('值為空之宣告(含只有!important者)略過', async function() {
        for (let st of ['font-size:9pt; font-size: ;', 'font-size:9pt; font-size:', 'font-size:9pt; font-size: !important;']) {
            let out = await conv(tab({ attrs: `style="${st}"`, body: '<code>a</code>' }))
            assert.strict.equal(out.includes('<code style="font-size:9pt;">a</code>'), true, st)
        }
        let out = await conv(tab({ attrs: 'style="font-size: ;"', body: '<code>a</code>' }))
        assert.strict.equal(out.includes('<code>a</code>'), true)
    })

    it('標記表: 各繼承之屬性同上規則', async function() {
        let md = [
            '<div data-for="tab" data-style-td="font-size:9pt !important; line-height:11pt; line-height: ;"></div>',
            '',
            '<table><tr><td>x <code>a</code></td></tr></table>',
        ].join('\n')
        let out = await conv(md)
        assert.strict.equal(out.includes('<code style="font-size:9pt;line-height:11pt;">a</code>'), true)
        let out2 = await conv(md.replace('line-height: ;', 'font-size:14pt;'))
        assert.strict.equal(out2.includes('<code style="font-size:9pt;line-height:11pt;">a</code>'), true)
    })

    //規格: 自帶者優先; 以CSS引擎判定實際生效之值(不只看字串之先後)
    it('儲存格帶!important時, code自帶之style與data-style-code仍優先', async function() {
        let eff = (html) => {
            let { window } = new JSDOM(html)
            let v = window.document.querySelector('code').style.fontSize
            window.close()
            return v
        }
        for (let st of ['font-size:9pt !important;', 'font-size:9pt !important; font-size:14pt;']) {
            let own = '<code style="font-size:6pt">a</code>'
            assert.strict.equal(eff(await conv(tab({ attrs: `style="${st}"`, body: own }))), '6pt', st)
            let mark = (attrs, body) => `<div data-for="tab" ${attrs}></div>\n\n<table><tr><td style="${st}">${body}</td></tr></table>`
            assert.strict.equal(eff(await conv(mark('', own))), '6pt', st)
            assert.strict.equal(eff(await conv(mark('data-style-code="font-size:7pt;"', '<code>a</code>'))), '7pt', st)
            assert.strict.equal(eff(await conv(mark('', '<code>a</code>'))), '9pt', st)
        }
    })

    it('code自帶之style排在繼承值之後(自帶者優先)', async function() {
        let out = await conv(tab({ attrs: 'style="font-size:9pt;"', body: '<code style="font-size:7pt;color:red;">z</code>' }))
        assert.strict.equal(out.includes('<code style="font-size:9pt;font-size:7pt;color:red;">z</code>'), true)
    })

    it('同一儲存格內多個code皆取', async function() {
        let out = await conv(tab({ attrs: 'style="font-size:9pt;"', body: '<code>a</code> 與 <code>b</code>' }))
        assert.strict.equal(out.includes('<code style="font-size:9pt;">a</code> 與 <code style="font-size:9pt;">b</code>'), true)
    })

    it('儲存格內之區塊元素內之code: 取最近之th/td', async function() {
        let out = await conv(tab({ attrs: 'style="font-size:9pt;"', body: '<div>x <code>c</code></div>' }))
        assert.strict.equal(out.includes('<code style="font-size:9pt;">c</code>'), true)
    })

    it('巢狀表: 內層之code取內層儲存格, 外層之code取外層儲存格, 各只一次', async function() {
        let inner = '<table><tr><td style="font-size:8pt;">in <code>c_in</code></td></tr></table>'
        let out = await conv(`<table><tr><td style="font-size:10pt;"><code>c_out</code> ${inner}</td></tr></table>`)
        assert.strict.equal(out.includes('<code style="font-size:10pt;">c_out</code>'), true)
        assert.strict.equal(out.includes('<code style="font-size:8pt;">c_in</code>'), true)
    })

    it('儲存格內之區塊程式碼(pre code)同標記表之處理: 亦取儲存格之字級', async function() {
        let out = await conv(tab({ attrs: 'style="font-size:9pt;"', body: '<pre><code>x</code></pre>' }))
        assert.strict.equal(out.includes('<pre><code style="font-size:9pt;">x</code></pre>'), true)
    })

    //規格: 儲存格style依CSS語法拆為各宣告(註解不屬於值, 字串、括號與url()內之分號不分段), 取實際生效者; 寫入code之值不含註解與!important
    describe('儲存格style依CSS語法取宣告', function() {

        //標記表之一格一列, 回傳各格內code之style屬性值(無者為'')
        let stylesOf = async (sts) => {
            let trs = sts.map((st) => `<tr><td style="${st.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}"><code>c</code></td></tr>`).join('')
            let { window } = new JSDOM(await conv(`<div data-for="tab"></div>\n\n<table>${trs}</table>`))
            let r = Array.from(window.document.querySelectorAll('code')).map((el) => el.getAttribute('style') || '')
            window.close()
            assert.strict.equal(r.length, sts.length)
            return r
        }

        let chk = async (cases) => {
            let r = await stylesOf(cases.map(([st]) => st))
            cases.forEach(([st, want], i) => {
                assert.strict.equal(r[i], want, st)
            })
        }

        it('註解: 不屬於值, 內含之分號與宣告不算, !important之判定不受其影響', async function() {
            await chk([
                ['font-size:9pt !important /*x*/; font-size:14pt', 'font-size:9pt;'],
                ['font-size:9pt ! /*x*/ important; font-size:14pt', 'font-size:9pt;'],
                ['font-size:9pt/*;font-size:14pt*/', 'font-size:9pt;'],
                ['/*a*/font-size/*b*/:/*c*/9pt/*d*/;', 'font-size:9pt;'],
                ['font-size:9pt; /* font-size:14pt; */', 'font-size:9pt;'],
                ['font-size:9pt; font-size:/* 空 */;', 'font-size:9pt;'],
                ['font-size:9pt; /* 未閉合 ; font-size:14pt', 'font-size:9pt;'],
                ['font-size:9pt; /* " */ line-height:11pt; /* " */', 'font-size:9pt;line-height:11pt;'],
                ['font-size:9pt /**/ /**/;line-height:11pt', 'font-size:9pt;line-height:11pt;'],
            ])
        })

        it('註解分隔前後之文字: 不拼成他字', async function() {
            await chk([
                ['font-size:9pt; font-/**/size:14pt', 'font-size:9pt;'],
                ['font-size:max(9pt,/**/8pt)', 'font-size:max(9pt, 8pt);'],
            ])
        })

        it('字串內之分號與註解記號屬於字串', async function() {
            await chk([
                ['font-size:9pt; content:";font-size:14pt;"', 'font-size:9pt;'],
                ['font-size:9pt; content:\';font-size:14pt;\'', 'font-size:9pt;'],
                ['content:"/*"; font-size:9pt; quotes:"*/" "x"', 'font-size:9pt;'],
                [String.raw`content:"\";font-size:14pt;"; font-size:9pt`, 'font-size:9pt;'],
                ['content:"\'"; font-size:9pt; content:"\'"', 'font-size:9pt;'],
            ])
        })

        it('括號與url()內之分號不分段; 無引號之url()內註解記號屬於位址', async function() {
            await chk([
                ['font-size:9pt; --a:(;font-size:14pt;)', 'font-size:9pt;'],
                ['font-size:9pt; --a:{font-size:14pt;}; line-height:11pt', 'font-size:9pt;line-height:11pt;'],
                ['font-size:9pt; --a:[;font-size:14pt;]', 'font-size:9pt;'],
                ['font-size:9pt; --a:{;font-size:14pt;}', 'font-size:9pt;'],
                [String.raw`font-size:9pt; --a:\(;font-size:14pt`, 'font-size:14pt;'], //跳脫之括號不算括號
                ['background:url(#a;font-size:14pt;); font-size:9pt', 'font-size:9pt;'],
                ['background:url(#/*); font-size:9pt; color:red/**/', 'font-size:9pt;'],
                ['background:url( "#;)" ); font-size:9pt', 'font-size:9pt;'],
                ['font-size:calc(8pt + (1pt)); line-height:11pt', 'font-size:calc(8pt + (1pt));line-height:11pt;'],
            ])
        })

        it('不完整之宣告不影響寫入之其他宣告與code自帶之style', async function() {
            await chk([
                ['font-size:9pt; content:"未閉合; font-size:14pt', 'font-size:9pt;'],
                ['font-size:9pt; background:url(#a; font-size:14pt', 'font-size:9pt;'],
                ['line-height:11pt; font-size:max(9pt, 8pt', 'font-size:max(9pt, 8pt);line-height:11pt;'],
                ['font-size:9pt; font-size:"14pt', 'font-size:9pt;'],
                ['line-height:11pt; font-size:9pt\\', 'line-height:11pt;'],
            ])
        })

        it('空白只認CSS之空白; 屬性名含其他字元者不是該屬性', async function() {
            await chk([
                ['\tfont-size\n:\t9pt\n', 'font-size:9pt;'],
                ['font-size:9pt; \u00a0font-size:14pt', 'font-size:9pt;'],
                ['font-size:9pt; *font-size:14pt', 'font-size:9pt;'],
                ['font-size:9pt; font-size', 'font-size:9pt;'],
            ])
        })

        it('!不在尾端之!important者無效', async function() {
            await chk([
                ['font-size:9pt; font-size:14pt !important !important', 'font-size:9pt;'],
                ['font-size:9pt; font-size:14pt !', 'font-size:9pt;'],
                ['font-size:9pt; font-size:!important 14pt', 'font-size:9pt;'],
            ])
        })

        //以CSS引擎(getComputedStyle)為準: 儲存格原style與寫入code之style, 於同一父元素下算得之字級與行高須相同
        //  產生之宣告不含對font-size與line-height為無效之值(本套件不判定值是否有效, R-TABLE-01(3))
        it('隨機宣告400組: 寫入code者與CSS引擎算得之生效值相同', async function() {
            let seed = 20261229
            let rnd = (n) => {
                seed = (seed * 1103515245 + 12345) % 2147483648
                return Math.floor(seed / 2147483648 * n)
            }
            let pick = (vs) => vs[rnd(vs.length)]
            let gap = () => pick(['', '', '', ' ', '\t', '/**/', ' /* x */ ', '/*;font-size:31pt;*/', '/*"*/', '/*\'*/', '/*)*/'])
            let imp = () => pick(['', '', '', '!important', ' !important', ` !${gap()}important`, '!IMPORTANT'])
            let decl = () => {
                if (rnd(3) === 0) {
                    return pick([
                        'color:red', 'content:";font-size:32pt;"', 'content:\'/*\'', 'content:"*/;line-height:33pt"', String.raw`content:"\";font-size:34pt;"`,
                        'background:url(#a;font-size:35pt;)', 'background:url("#;)")', 'background:url(#/*)', '--a:(;font-size:36pt;)', '--b:{line-height:37pt;}', '--c:[";]"]',
                        'font-size:', 'line-height:!important', 'font-size-adjust:none', 'x-font-size:38pt', '',
                    ])
                }
                let name = pick(['font-size', 'font-size', 'FONT-SIZE', 'line-height'])
                let value = pick(['9pt', '10pt', '14pt', '22px', '1.5em', '+7pt', '1e1px'])
                return `${gap()}${name}${gap()}:${gap()}${value}${gap()}${imp()}${gap()}`
            }
            let sts = Array.from({ length: 400 }, () => {
                let tail = pick(['', '', ';', ' ; ', ';/* 未閉合', ';content:"未閉合;font-size:39pt', ';background:url(#a;font-size:39pt', ';--d:(;font-size:39pt'])
                return Array.from({ length: 1 + rnd(5) }, decl).join(';') + tail
            })
            let got = await stylesOf(sts)
            let { window } = new JSDOM('<div style="font-size:20pt; line-height:50pt;"></div>')
            let box = window.document.querySelector('div')
            let eff = (st) => {
                let el = window.document.createElement('span')
                el.setAttribute('style', st)
                box.append(el)
                let { fontSize, lineHeight } = window.getComputedStyle(el)
                el.remove()
                return `${fontSize} ${lineHeight}`
            }
            let kinds = new Set()
            let nUnset = 0
            sts.forEach((st, i) => {
                let want = eff(st)
                kinds.add(want)
                nUnset += want === eff('') ? 1 : 0
                assert.strict.equal(eff(got[i]), want, JSON.stringify([st, got[i]]))
                assert.strict.equal(/\/\*|!/.test(got[i]), false, got[i])
            })
            window.close()
            assert.strict.equal(kinds.size > 20 && nUnset < 200, true, `相異結果${kinds.size}種, 未設者${nUnset}組`) //前提: 各組之結果多樣
        })

        it('註解、字串與括號極多者: 耗時不隨長度平方成長', async function() {
            for (let v of ['/*'.repeat(100000), '/**/'.repeat(50000), '"'.repeat(100000), 'url('.repeat(50000), '('.repeat(100000), 'a'.repeat(200000), '!'.repeat(100000), '\\'.repeat(100000), ';'.repeat(100000)]) {
                let t = performance.now()
                let r = await stylesOf([`font-size:9pt;--a:${v}`])
                let ms = performance.now() - t
                assert.strict.equal(r[0], 'font-size:9pt;', v.slice(0, 5))
                assert.strict.equal(ms < 5000, true, `${v.slice(0, 5)} ${ms.toFixed(0)}ms`)
            }
        })

    })

    describe('不變之輸出', function() {

        it('儲存格無inline font-size: code不加style(含只有其他宣告、只有行高、無style)', async function() {
            for (let attrs of ['', 'style="color:red;"', 'style="line-height:12pt; mso-line-height-rule:exactly;"', 'class="a"', 'style="x-font-size:9pt"']) {
                let out = await conv(tab({ attrs, body: '<code>a_b</code>' }))
                assert.strict.equal(out.includes('<code>a_b</code>'), true, attrs)
                assert.strict.equal(out.includes('<code style'), false, attrs)
            }
        })

        it('只在儲存格設行高而無字級: 不繼承行高(無標記之表只繼承字級)', async function() {
            let out = await conv(tab({ attrs: 'style="line-height:12pt;"', body: '<code>a</code>' }))
            assert.strict.equal(out.includes('<code>a</code>'), true)
        })

        it('md管線表(無儲存格style)之code不變', async function() {
            let out = await conv(['| 代號 |', '|---|', '| `a_b` |'].join('\n'))
            assert.strict.equal(out.includes('<code>a_b</code>'), true)
            assert.strict.equal(out.includes('<code style'), false)
        })

        it('表外之code與table元素本身之字級不受影響', async function() {
            let out = await conv('<div style="font-size:9pt;"><code>d</code></div>\n\n<table style="font-size:9pt;"><tr><td>x <code>t</code></td></tr></table>')
            assert.strict.equal(out.includes('<code>d</code>'), true)
            assert.strict.equal(out.includes('<code>t</code>'), true)
        })

        it('標記表: 照舊繼承字級與行高並附加data-style-code, 不重複處理', async function() {
            let md = [
                '<div data-for="tab" data-style-td="font-size:9pt; line-height:11pt;" data-style-code="color:red;"></div>',
                '',
                '| 代號 |',
                '|---|',
                '| `a_b` |',
            ].join('\n')
            let out = await conv(md)
            assert.strict.equal(out.includes('<code style="font-size:9pt;line-height:11pt;color:red;">a_b</code>'), true)
        })

        it('標記表內之巢狀無標記表: 內層之code只處理一次(同標記表之處理)', async function() {
            let md = [
                '<div data-for="tab" data-style-code="color:red;"></div>',
                '',
                '<table><tr><td>外 <table><tr><td style="font-size:8pt;">in <code>c_in</code></td></tr></table></td></tr></table>',
            ].join('\n')
            let out = await conv(md)
            assert.strict.equal(out.includes('<code style="font-size:8pt;color:red;">c_in</code>'), true)
        })

    })

})
