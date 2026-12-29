import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { JSDOM } from 'jsdom'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import md2html from '../src/md2html.mjs'
import WMd2html from '../src/WMd2html.mjs'


//樣式類選項之格式(dspec 輸入參數之檢測機制 K3, V5), 規格:
//  值寫入<style>(styleDef)或圖片之style屬性; 給了而不合格式者視為未給、取預設(排版鍵, 不reject), opt.debug時以固定詞彙提示(不含值)
//  顏色: #十六進位3/4/6/8位, rgb()/rgba()/hsl()/hsla()只含數字、逗號、空白、小數點、%, 或具名色字母
//  字型族清單: 非空陣列, 各項為字串, 只含Unicode字母(含組合記號)數字、空格、-、_、, 與成對之單或雙引號
//  尺寸: 字串之數字或「數字+單位」, 或CSS尺寸關鍵字; 單位: CSS長度單位或%; 倍率: 非負有限數(含數字字串)
//  對齊: left, right, center, justify, justify-all, start, end, match-parent與CSS全域關鍵字
//  顏色、尺寸、對齊與imgWidthMax之字串可帶!important
describe('unit-styleOpt 樣式類選項值之格式', function() {

    let fdBase = path.resolve('./test/_tmp/unit-styleOpt')
    let png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

    let md = ['# t', '', '![a](in.png)', '', '| a |', '|---|', '| `c` |', ''].join('\n')

    let sizeKeys = ['fontSizeDef', 'fontSizeH1', 'fontSizeH2', 'fontSizeH3', 'fontSizeH4', 'fontSizeH5', 'fontSizeH6', 'fontSizeP', 'fontSizeTab', 'fontSizeCode']
    let alignKeys = ['textAlignH1', 'textAlignH2', 'textAlignH3', 'textAlignH4', 'textAlignH5', 'textAlignH6']

    //各鍵尺寸與對齊寫入之選擇器
    let sizeSels = {
        fontSizeDef: ['.md', '.md li code'],
        fontSizeH1: ['.md h1', '.md h1 code'],
        fontSizeH2: ['.md h2', '.md h2 code'],
        fontSizeH3: ['.md h3', '.md h3 code'],
        fontSizeH4: ['.md h4', '.md h4 code'],
        fontSizeH5: ['.md h5', '.md h5 code'],
        fontSizeH6: ['.md h6', '.md h6 code'],
        fontSizeP: ['.md p', '.md p code'],
        fontSizeTab: ['.md table', '.md table code'],
        fontSizeCode: ['.md pre', '.md li pre code', '.md table pre code'],
    }

    //注入值: 皆含</style><script>或</style><object data=…>
    let U = 'https://probe.invalid/o'
    let scr = '</style><script>alert(1)</script><style>'
    let obj = `</style><object data="${U}"></object><style>`
    let inj = {
        tableBorderColor: `red;}${scr}`,
        fontFamilies: [`x'; }${obj}`],
        fontSizeUnit: `pt;}${scr}`,
        fontSizeScale: `1${scr}`,
        ...Object.fromEntries(sizeKeys.map((k) => [k, `12pt;}${scr}`])),
        ...Object.fromEntries(alignKeys.map((k) => [k, `left;}${obj}`])),
        imgWidthMax: `1px; background:url(${U}) ${scr}`,
    }

    //預設值之描述(opt.debug之提示)
    let defDescs = {
        tableBorderColor: `'#666'`,
        fontFamilies: 'the built-in font list',
        fontSizeUnit: `'pt'`,
        fontSizeScale: '1',
        ...Object.fromEntries(sizeKeys.map((k, i) => [k, `${[12, 20, 16, 14, 12, 12, 12, 12, 11, 10][i]}*fontSizeScale+fontSizeUnit`])),
        ...Object.fromEntries(alignKeys.map((k) => [k, `'left'`])),
        imgWidthMax: 'no max-width',
    }

    //提示中該鍵所要求格式必含之詞(JSDoc各鍵「格式」: 顏色、字型名清單、單位、數字、字型大小、對齊、寬度之px)
    let descWords = {
        tableBorderColor: 'color',
        fontFamilies: 'font names',
        fontSizeUnit: 'unit',
        fontSizeScale: 'number',
        ...Object.fromEntries(sizeKeys.map((k) => [k, 'font-size'])),
        ...Object.fromEntries(alignKeys.map((k) => [k, 'text-align'])),
        imgWidthMax: 'px',
    }

    //合格值(正向對照): 原樣寫入
    let colors = ['#333', '#FFF8', '#a1b2c3', '#a1b2c3d4', 'rgb(1, 2, 3)', 'rgba(0,0,0,.5)', 'hsl(120, 50%, 50%)', 'HSLA(0,0%,0%,0.3)', 'red', 'transparent', 'currentColor', 'red !important', 'red!important', ' #333 ']
    //(已帶引號之項目照原樣不再包引號, 見 unit-styleOptNum)
    let fonts = [['標楷體', 'Times New Roman', 'Microsoft JhengHei', 'sans-serif'], ['-apple-system', 'DFKai-SB', 'Noto_Sans', 'メイリオ'], ['a, b', ''], ['Source Sans 3', 'Cafe\u{0301} Sans', 'नोटो सैन्स', 'Aa\tBb', 'A\u{3000}B'], ['Arial']]
    let units = ['px', 'pt', 'PT', 'pc', 'in', 'cm', 'mm', 'Q', 'em', 'rem', 'ex', 'rex', 'ch', 'rch', 'cap', 'rcap', 'ic', 'ric', 'lh', 'rlh', 'vw', 'vh', 'vi', 'vb', 'vmin', 'vmax', 'svh', 'lvw', 'dvmin', 'cqw', 'cqmax', '%']
    let scales = [1.5, '1.5', 0, '2', 10, ' 3 ', '0x10']
    let sizes = ['12pt', '14', '.5em', '1.5rem', '1e1px', '1E+1px', '100%', 'large', 'Large', 'xx-small', 'x-small', 'small', 'medium', 'x-large', 'xx-large', 'xxx-large', 'smaller', 'larger', 'math', 'inherit', 'initial', 'unset', 'revert', 'revert-layer', '12pt !important', '+2px', ' 9pt ', '0']
    let aligns = ['left', 'right', 'center', 'justify', 'justify-all', 'start', 'end', 'match-parent', 'RIGHT', 'center !important', 'inherit', 'unset']
    let widths = [[500, '500px'], ['500', '500px'], [12.5, '12.5px'], ['+3', '+3px'], [0, '0px'], ['100%', '100%'], ['500px', '500px'], ['30em', '30em'], ['none', 'none'], ['max-content', 'max-content'], ['min-content', 'min-content'], ['fit-content', 'fit-content'], ['stretch', 'stretch'], ['inherit', 'inherit'], ['50% !important', '50% !important'], ['1E1', '1E1px']]

    let esc = (s) => s.replace(/\./g, '\\.')
    //styleDef中選擇器sel之區塊是否含宣告d
    let hasDecl = (css, sel, d) => {
        let m = css.match(new RegExp(`\\n${esc(sel)} \\{\\n([\\s\\S]*?)\\n\\}`))
        assert.ok(m, `selector ${sel}`)
        return m[1].split('\n').map((s) => s.trim()).includes(d)
    }
    let def = async (opt) => (await md2html('x', opt)).styleDef
    let assertDecl = async (opt, sels, d) => {
        let css = await def(opt)
        for (let sel of sels) {
            assert.strict.equal(hasDecl(css, sel, d), true, `${sel} { ${d} } ${JSON.stringify(opt)}`)
        }
    }

    //輸出中之script與object元素
    let injected = (html) => {
        let { window } = new JSDOM(html)
        let r = [...window.document.querySelectorAll('script, object')].map((el) => el.localName)
        window.close()
        return r
    }

    let imgStyle = async (imgWidthMax) => {
        let { window } = new JSDOM((await md2html('![a](in.png)', { imgWidthMax })).html)
        let r = window.document.querySelector('img').getAttribute('style')
        window.close()
        return r
    }

    //給opt後之完整輸出(含styleDef)須與未給相同
    let assertDefault = async (opt) => {
        let base = await md2html(md, { mergeStyle: true })
        let r = await md2html(md, { mergeStyle: true, ...opt })
        assert.strict.equal(r.html, base.html, JSON.stringify(opt))
        assert.strict.equal((await def(opt)), (await def({})), JSON.stringify(opt))
    }

    describe('含</style>之值不成為元素, 該鍵取預設', function() {

        it('各鍵之注入值皆涵蓋', function() {
            assert.strict.equal(Object.keys(inj).length, 21)
            assert.strict.deepEqual(Object.keys(inj).sort(), Object.keys(defDescs).sort())
        })

        for (let key of Object.keys(inj)) {
            it(`${key}: 注入值取預設`, async function() {
                let r = await md2html(md, { mergeStyle: true, [key]: inj[key] })
                assert.strict.deepEqual(injected(r.html), [])
                await assertDefault({ [key]: inj[key] })
            })
        }

    })

    describe('合格值照用(正向對照)', function() {

        it('tableBorderColor: 各顏色寫法', async function() {
            for (let v of colors) {
                await assertDecl({ tableBorderColor: v }, ['.md table tr th', '.md table tr td'], `border: 1px solid ${v};`)
            }
        })

        it('fontFamilies: 各字型清單', async function() {
            for (let v of fonts) {
                await assertDecl({ fontFamilies: v }, ['.md', '.md table'], `font-family: ${v.map((s) => `'${s}'`).join(', ')};`)
            }
        })

        it('fontSizeUnit: 各單位', async function() {
            for (let v of units) {
                await assertDecl({ fontSizeUnit: v }, ['.md'], `font-size: 12${v};`)
                await assertDecl({ fontSizeUnit: v }, ['.md h1'], `font-size: 20${v};`)
            }
        })

        it('fontSizeScale: 非負有限數與數字字串', async function() {
            for (let v of scales) {
                let s = Number(v)
                await assertDecl({ fontSizeScale: v }, ['.md'], `font-size: ${12 * s}pt;`)
                await assertDecl({ fontSizeScale: v }, ['.md h1'], `font-size: ${20 * s}pt;`)
            }
        })

        for (let key of sizeKeys) {
            it(`${key}: 各尺寸寫法`, async function() {
                for (let v of sizes) {
                    await assertDecl({ [key]: v }, sizeSels[key], `font-size: ${v};`)
                }
            })
        }

        alignKeys.forEach((key, i) => {
            it(`${key}: 各對齊值`, async function() {
                for (let v of aligns) {
                    await assertDecl({ [key]: v }, [`.md h${i + 1}`], `text-align: ${v};`)
                }
            })
        })

        it('imgWidthMax: 數字轉px, 尺寸與關鍵字照用', async function() {
            for (let [v, w] of widths) {
                assert.strict.equal(await imgStyle(v), `max-width:${w}; height:auto;`, JSON.stringify(v))
            }
        })

        it('imgWidthMax: 數字字串之前後空白依數值取px', async function() {
            assert.strict.equal(await imgStyle(' 500 '), 'max-width:500px; height:auto;')
        })

    })

    describe('不合格式之值取預設', function() {

        let rej = async (key, vs) => {
            for (let v of vs) {
                await assertDefault({ [key]: v })
            }
        }

        it('顏色', async function() {
            await rej('tableBorderColor', ['red;', 'red}', 'red{', 'url(x)', '#12', '#12345', '#1234567', '#123456789', '#ggg', 'rgb(0,0,0)/*', 'rgb(calc(1),0,0)', 'rgb(0,0,0)x', 'rgb (0,0,0)', 'rgb(0 0 0 / 50%)', 'oklch(1 0 0)', 'red blue', 'red !importantx', '!important', '1px', '', '   ', 123, ['red'], true, Object('red')])
        })

        it('字型族清單: 禁用字元、引號不成對、非字串之項、非陣列', async function() {
            let bad = ['a<', 'a>', 'a;', 'a{', 'a}', 'a\\', 'a/', 'a*', 'a@', 'a.b', 'a(b)', 'a:b', 'a!', 'a\nb', `a'`, 'a"', `a'b"`, `"a'`, 1, null, undefined, { toString: () => `x'; }${scr}` }, Object('a')]
            for (let v of bad) {
                await assertDefault({ fontFamilies: ['Arial', v] })
                await assertDefault({ fontFamilies: [v] })
            }
            await rej('fontFamilies', [new Array(2), [], 'Arial', {}, 1, true])
        })

        it('單位', async function() {
            await rej('fontSizeUnit', ['pxx', 'p x', ' px', 'px ', 'px;', 'px}', 'px !important', 'foo', '', '12', '1px', 1, ['px'], Object('px')])
        })

        it('倍率', async function() {
            await rej('fontSizeScale', [-1, '-0.5', Infinity, -Infinity, 'Infinity', '1e400', NaN, 'abc', '', '  ', true, [2], Object(2), {}])
        })

        it('尺寸', async function() {
            for (let key of sizeKeys) {
                await rej(key, ['12 pt', '-1pt', 'calc(1pt)', 'var(--a)', '12pt;', '12px}', '1e', '.', '12.', '12ptx', '12pt 12pt', 'x-largex', 'xxxx-large', 'xxx-small', 'bold', '!important', '12pt!importantx', ''])
            }
            //(原始數字為有效有限正數時照 JSDoc 收下, 見 unit-styleOptNum; 其餘型別仍取預設)
            await rej('fontSizeDef', [true, ['12pt'], { toString: () => '12pt' }, Object('12pt')])
        })

        //規格: 數值部分須為有限數, 帶單位與!important者亦同(寫出Infinity或溢位之數值者, 瀏覽器視為無效或極大)
        it('尺寸: 數值部分非有限數者, 不論有無單位與!important皆不收', async function() {
            for (let key of sizeKeys) {
                await rej(key, ['1e400', '1e400pt', '+1e309px', '1e400 !important', '1e400pt!important', ' 1e400% '])
            }
        })

        it('對齊', async function() {
            for (let key of alignKeys) {
                await rej(key, ['middle', 'left;', 'left right', 'leftx', 'xleft', 'centre', ''])
            }
            await rej('textAlignH1', [1, true, ['center'], Object('center')])
        })

        //規格: 數字與數字字串須為非負有限數; 帶負號之字串不收, 數值-0等於0故收
        it('imgWidthMax: 數字字串之數值須有限; -0同0', async function() {
            for (let v of ['1e400', ' 1e400 ', '+1e309', '1e400px', '1e400 !important', '+1e309%!important', '-0', -1e-9]) {
                assert.strict.equal(await imgStyle(v), '', String(v))
            }
            for (let [v, w] of [['1e3', '1e3px'], ['1e308', '1e308px'], ['1e308px', '1e308px'], ['1e3 !important', '1e3 !important'], [-0, '0px'], [0, '0px'], ['0', '0px']]) {
                assert.strict.equal(await imgStyle(v), `max-width:${w}; height:auto;`, String(v))
            }
        })

        it('imgWidthMax', async function() {
            for (let v of [-5, '-5', Infinity, 'Infinity', NaN, '0x10', '100%;', '100% !importantx', 'calc(100% - 1px)', '100px 100px', 'abc', '', {}, ['1'], true, Object('1px'), Object(1)]) {
                assert.strict.equal(await imgStyle(v), '', String(v))
            }
        })

    })

    describe('opt.debug之提示', function() {

        let collect = async (opt) => {
            getOptReader.resetWarned()
            let msgs = []
            await md2html(md, { ...opt, debug: true, funLog: (msg, info) => msgs.push([msg, info]) })
            return msgs
        }

        //提示之固定形狀: 鍵名, 要求之格式, 取用之預設
        let assertHint = (msgs, key, word) => {
            assert.strict.equal(msgs.length, 1, key)
            let [msg, info] = msgs[0]
            let head = `[w-md2html md2html] invalid opt.${key}: must be `
            let tail = `, using default ${defDescs[key]}`
            assert.strict.equal(msg.startsWith(head), true, msg)
            assert.strict.equal(msg.endsWith(tail), true, msg)
            assert.strict.equal(msg.slice(head.length, -tail.length).includes(word), true, msg)
            assert.strict.deepEqual(info, { fn: 'w-md2html md2html', reason: 'invalid', key })
            return msg
        }

        it('各鍵之不合格值提示一次, 含鍵名、要求之格式與預設之描述, 不含值', async function() {
            for (let key of Object.keys(inj)) {
                let msg = assertHint(await collect({ [key]: inj[key] }), key, descWords[key])
                assert.strict.equal(/probe|alert|<|12pt|left;/.test(msg), false, msg)
            }
        })

        it('fontFamilies非陣列或空陣列: 提示須為非空陣列', async function() {
            for (let v of [[], 'Arial', {}, 1, true]) {
                assertHint(await collect({ fontFamilies: v }), 'fontFamilies', 'non-empty array')
            }
        })

        it('合格值、undefined與null不提示; 未開debug不提示', async function() {
            let ok = { tableBorderColor: '#333', fontFamilies: ['Arial'], fontSizeUnit: 'px', fontSizeScale: '2', fontSizeDef: '10pt', textAlignH1: 'center', imgWidthMax: 500 }
            assert.strict.deepEqual(await collect(ok), [])
            for (let v of [undefined, null]) {
                assert.strict.deepEqual(await collect(Object.fromEntries(Object.keys(inj).map((k) => [k, v]))), [])
            }
            getOptReader.resetWarned()
            let msgs = []
            await md2html(md, { ...inj, funLog: (msg) => msgs.push(msg) })
            await md2html(md, { ...inj, debug: 'true', funLog: (msg) => msgs.push(msg) })
            assert.strict.deepEqual(msgs, [])
        })

    })

    describe('WMd2html(轉檔服務之路徑)', function() {

        let run = async (name, opt) => {
            let job = path.join(fdBase, name)
            fs.rmSync(job, { recursive: true, force: true })
            fs.mkdirSync(job, { recursive: true })
            fs.writeFileSync(path.join(job, 'in.png'), png1)
            fs.writeFileSync(path.join(job, 'in.md'), md, 'utf8')
            let fpOut = path.join(job, 'out.html')
            await WMd2html(path.join(job, 'in.md'), fpOut, { imgConvertToBase64: false, ...opt })
            let html = fs.readFileSync(fpOut, 'utf8')
            return html.replaceAll(job, 'JOB')
        }

        after(function() {
            fs.rmSync(fdBase, { recursive: true, force: true })
        })

        it('全部樣式鍵為注入值: 轉換成功, 輸出同未給, 帶imgFdLimit亦同', async function() {
            let base = await run('base', {})
            let h = await run('inj', inj)
            assert.strict.deepEqual(injected(h), [])
            assert.strict.equal(h, base)
            let hl = await run('injlim', { ...inj, imgFdLimit: path.join(fdBase, 'injlim') })
            assert.strict.equal(hl, base)
        })

        it('合格值寫入輸出', async function() {
            let h = await run('legal', { tableBorderColor: '#123456', fontFamilies: ['標楷體'], fontSizeDef: '9pt', textAlignH2: 'center', imgWidthMax: '80%' })
            for (let s of ['border: 1px solid #123456;', `font-family: '標楷體';`, 'font-size: 9pt;', 'text-align: center;', 'style="max-width:80%; height:auto;"']) {
                assert.strict.equal(h.includes(s), true, s)
            }
        })

    })

})
