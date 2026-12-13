import assert from 'assert'
import fs from 'fs'
import path from 'path'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import md2html from '../src/md2html.mjs'
import WMd2html from '../src/WMd2html.mjs'


//樣式類選項之兩項補正(mh1090; 續 unit-styleOpt 之格式規則):
//  ① fontSizeDef、fontSizeH1~H6、fontSizeP、fontSizeTab、fontSizeCode 依JSDoc收數字: 有效有限正數n寫入 n*fontSizeScale+fontSizeUnit
//     (同未給時之預設算式, 基數換成所給數字); 非有效數字(0、負數、NaN、Infinity、與倍率之積非有限)、包裝物件、bigint等取預設, opt.debug時提示
//     與字串寫法並存(字串寫法之格式規則同 unit-styleOpt, 不變)
//  ③ fontFamilies 之項目已帶引號者(含成對之單或雙引號)不再於外層重複包引號, 使字型名不含引號字元且宣告為有效CSS;
//     不含引號之項目仍包單引號(同修前)
describe('unit-styleOptNum 字型大小數字與字型族引號', function() {

    let fdBase = path.resolve('./test/_tmp/unit-styleOptNum')
    let png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

    let sizeKeys = ['fontSizeDef', 'fontSizeH1', 'fontSizeH2', 'fontSizeH3', 'fontSizeH4', 'fontSizeH5', 'fontSizeH6', 'fontSizeP', 'fontSizeTab', 'fontSizeCode']
    let sizeBase = [12, 20, 16, 14, 12, 12, 12, 12, 11, 10]

    //各鍵尺寸寫入之選擇器(同 unit-styleOpt)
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
            assert.strict.equal(hasDecl(css, sel, d), true, `${sel} { ${d} } ${String(JSON.stringify(opt))}`)
        }
    }

    describe('① 字型大小收有效有限正數(JSDoc: 基數乘fontSizeScale接fontSizeUnit)', function() {

        //規格: opt.fontSizeXxx 給數字30 => 30*fontSizeScale+fontSizeUnit(預設時為 基數*fontSizeScale+fontSizeUnit)
        sizeKeys.forEach((key) => {
            it(`${key}: 數字30寫入為30pt(各選擇器)`, async function() {
                await assertDecl({ [key]: 30 }, sizeSels[key], 'font-size: 30pt;')
            })
        })

        it('數字隨 fontSizeScale 與 fontSizeUnit 換算(同預設算式)', async function() {
            for (let key of sizeKeys) {
                await assertDecl({ [key]: 30, fontSizeScale: 2, fontSizeUnit: 'px' }, sizeSels[key], 'font-size: 60px;')
            }
            //其他鍵仍為 基數*倍率 接單位(不受所給鍵影響)
            await assertDecl({ fontSizeH1: 30, fontSizeScale: 2, fontSizeUnit: 'px' }, ['.md h2'], 'font-size: 32px;')
            await assertDecl({ fontSizeH1: 30, fontSizeScale: 2, fontSizeUnit: 'px' }, ['.md'], 'font-size: 24px;')
        })

        it('只影響所給之鍵: 其他鍵維持預設', async function() {
            let base = await def({})
            let css = await def({ fontSizeH1: 30 })
            for (let [i, key] of sizeKeys.entries()) {
                if (key === 'fontSizeH1') {
                    continue
                }
                for (let sel of sizeSels[key]) {
                    assert.strict.equal(hasDecl(css, sel, `font-size: ${sizeBase[i]}pt;`), true, `${key} ${sel}`)
                }
            }
            assert.strict.notEqual(css, base)
        })

        it('小數與極小之正數', async function() {
            await assertDecl({ fontSizeP: 10.5 }, sizeSels.fontSizeP, 'font-size: 10.5pt;')
            await assertDecl({ fontSizeP: 0.5 }, sizeSels.fontSizeP, 'font-size: 0.5pt;')
            await assertDecl({ fontSizeP: Number.MIN_VALUE }, sizeSels.fontSizeP, 'font-size: 5e-324pt;')
        })

        it('fontSizeScale 為 0: 數字亦為 0 接單位(同預設算式)', async function() {
            await assertDecl({ fontSizeH1: 30, fontSizeScale: 0 }, sizeSels.fontSizeH1, 'font-size: 0pt;')
            await assertDecl({ fontSizeScale: 0 }, sizeSels.fontSizeH1, 'font-size: 0pt;')
        })

        it('數字與字串寫法並存於不同鍵', async function() {
            let css = await def({ fontSizeH1: 30, fontSizeH2: '15px', fontSizeH3: 13 })
            assert.strict.equal(hasDecl(css, '.md h1', 'font-size: 30pt;'), true)
            assert.strict.equal(hasDecl(css, '.md h2', 'font-size: 15px;'), true)
            assert.strict.equal(hasDecl(css, '.md h3', 'font-size: 13pt;'), true)
        })

        it('非有效之數字取預設: 0、-0、負數、NaN、Infinity', async function() {
            let base = await def({})
            for (let key of sizeKeys) {
                for (let v of [0, -0, -1, -0.5, -Number.MIN_VALUE, NaN, Infinity, -Infinity]) {
                    assert.strict.equal(await def({ [key]: v }), base, `${key} ${String(v)}`)
                }
            }
        })

        it('與 fontSizeScale 之積非有限者取預設(不寫出 Infinity)', async function() {
            let opt = { fontSizeScale: 10 }
            let base = await def(opt)
            for (let key of sizeKeys) {
                let css = await def({ ...opt, [key]: Number.MAX_VALUE })
                assert.strict.equal(css, base, key)
                assert.strict.equal(css.includes('Infinity'), false, key)
            }
            //積仍有限者照用
            await assertDecl({ fontSizeH1: Number.MAX_VALUE, fontSizeScale: 1 }, sizeSels.fontSizeH1, `font-size: ${Number.MAX_VALUE}pt;`)
        })

        it('非原始數字(包裝物件、bigint、布林、陣列、帶valueOf之物件)取預設', async function() {
            let base = await def({})
            for (let key of sizeKeys) {
                for (let v of [Object(12), 12n, true, [12], { valueOf: () => 12 }, { toString: () => '12pt' }]) {
                    assert.strict.equal(await def({ [key]: v }), base, `${key} ${typeof v}`)
                }
            }
        })

        it('opt.debug: 非有效之數字提示該鍵(不含值), 有效之數字不提示', async function() {
            let collect = async (opt) => {
                getOptReader.resetWarned()
                let msgs = []
                await md2html('x', { ...opt, debug: true, funLog: (msg, info) => msgs.push([msg, info]) })
                return msgs
            }
            for (let key of sizeKeys) {
                for (let v of [0, -1, NaN, Infinity]) {
                    let msgs = await collect({ [key]: v })
                    assert.strict.equal(msgs.length, 1, `${key} ${String(v)}`)
                    let [msg, info] = msgs[0]
                    assert.strict.equal(msg.startsWith(`[w-md2html md2html] invalid opt.${key}: must be `), true, msg)
                    assert.strict.equal(msg.includes('positive finite number'), true, msg)
                    assert.strict.equal(msg.includes('font-size'), true, msg)
                    if (v !== 0) {
                        assert.strict.equal(msg.includes(String(v)), false, msg) //不含傳入之值(0太短而於鍵名之數字重複, 略過)
                    }
                    assert.strict.deepEqual(info, { fn: 'w-md2html md2html', reason: 'invalid', key })
                }
                assert.strict.deepEqual(await collect({ [key]: 30 }), [], key)
            }
        })

        it('WMd2html: 數字經轉檔路徑寫入輸出', async function() {
            let job = path.join(fdBase, 'num')
            fs.rmSync(job, { recursive: true, force: true })
            fs.mkdirSync(job, { recursive: true })
            fs.writeFileSync(path.join(job, 'in.md'), '# t\n\ntext\n', 'utf8')
            let fpOut = path.join(job, 'out.html')
            await WMd2html(path.join(job, 'in.md'), fpOut, { fontSizeH1: 31, fontSizeScale: 2, fontSizeUnit: 'px' })
            let h = fs.readFileSync(fpOut, 'utf8')
            assert.strict.equal(h.includes('font-size: 62px;'), true)
        })

    })

    describe('③ fontFamilies: 已帶引號之項目不再重複包引號', function() {

        let cases = [
            ['單引號包住之字型名', [`'Times New Roman'`], `'Times New Roman'`],
            ['雙引號包住之字型名', ['"Times New Roman"'], '"Times New Roman"'],
            ['含引號與不含引號之項目並存', [`'Times New Roman'`, '標楷體', '"Microsoft JhengHei"', 'sans-serif'], `'Times New Roman', '標楷體', "Microsoft JhengHei", 'sans-serif'`],
            ['一項內含多個引號段', [`'a', 'b'`], `'a', 'b'`],
            ['一項內不含引號段與引號段並存', [`Arial, 'Times New Roman'`], `Arial, 'Times New Roman'`],
            ['不含引號之項目仍包單引號(同修前)', ['Arial', 'Microsoft JhengHei', '中文 字型'], `'Arial', 'Microsoft JhengHei', '中文 字型'`],
            // 以下: 項內有引號但不是「整項即一個(或以逗號分隔之多個)完整引號字串」者, 不原樣放行, 仍照修前包單引號(外審#1: 原樣輸出會得到無效CSS)
            ['引號段前有無引號字: Arial "Foo" (同修前包單引號)', ['Arial "Foo"'], `'Arial "Foo"'`],
            ['無引號字後接引號段: a"b" (同修前包單引號)', ['a"b"'], `'a"b"'`],
            ['引號段後接無引號字: "A" B (同修前包單引號)', ['"A" B'], `'"A" B'`],
            ['兩引號段間夾無引號字: "A" B "C" (同修前包單引號)', ['"A" B "C"'], `'"A" B "C"'`],
            ['單引號段後接無引號字: \'a\' b (同修前包單引號)', [`'a' b`], `''a' b'`],
            ['逗號分隔之多項中任一項不完整即整項包單引號', [`"A" B, 'C'`], `'"A" B, 'C''`],
            // 以下: 分項與完整性判定之邊界(mutcheck存活者補案: 引號內之逗號不分項、空引號字串、空項)
            ['雙引號內之逗號不分項: "Foo, Bar" (原樣)', ['"Foo, Bar"'], `"Foo, Bar"`],
            ['單引號內之逗號不分項: \'Foo, Bar\' (原樣)', [`'Foo, Bar'`], `'Foo, Bar'`],
            ['空之單引號字串: \'\' 為完整引號字串(原樣)', [`''`], `''`],
            ['空之雙引號字串: "" 為完整引號字串(原樣)', ['""'], `""`],
            ['引號字串後之多餘逗號(尾端空項): \'a\', (同修前包單引號)', [`'a',`], `''a','`],
            ['引號字串前之多餘逗號(前端空項): , \'a\' (同修前包單引號)', [`, 'a'`], `', 'a''`],
            ['兩逗號間之空項: \'a\',,\'b\' (同修前包單引號)', [`'a',,'b'`], `''a',,'b''`],
        ]

        for (let [name, v, expected] of cases) {
            it(`${name}`, async function() {
                await assertDecl({ fontFamilies: v }, ['.md', '.md table'], `font-family: ${expected};`)
            })
        }

        it('已帶引號者不出現重複引號(宣告為有效CSS)', async function() {
            let css = await def({ fontFamilies: [`'Times New Roman'`, '"Arial"'] })
            let m = css.match(/font-family: ([^;\n]*);/)
            assert.ok(m)
            assert.strict.equal(m[1].includes(`''`), false, m[1])
            assert.strict.equal(m[1].includes(`'"`), false, m[1])
            assert.strict.equal(m[1].includes(`"'`), false, m[1])
        })

        it('格式檢查不變: 引號不成對仍取預設', async function() {
            let base = await def({})
            for (let v of [[`'a`], ['a"'], [`"a'`], ['Arial', `'a`]]) {
                assert.strict.equal(await def({ fontFamilies: v }), base, JSON.stringify(v))
            }
        })

        it('WMd2html: 經轉檔路徑寫入輸出', async function() {
            let job = path.join(fdBase, 'ff')
            fs.rmSync(job, { recursive: true, force: true })
            fs.mkdirSync(job, { recursive: true })
            fs.writeFileSync(path.join(job, 'in.png'), png1)
            fs.writeFileSync(path.join(job, 'in.md'), '# t\n\ntext\n', 'utf8')
            let fpOut = path.join(job, 'out.html')
            await WMd2html(path.join(job, 'in.md'), fpOut, { fontFamilies: [`'Times New Roman'`, '標楷體'] })
            let h = fs.readFileSync(fpOut, 'utf8')
            assert.strict.equal(h.includes(`font-family: 'Times New Roman', '標楷體';`), true)
        })

    })

    //④ fontSizeScale之上限: 預設為「各鍵基準 × fontSizeScale」接單位, 積溢位(非有限數)時不得寫出Infinity
    //  規格(同數字型fontSizeH1等「與fontSizeScale之積須為有限數」之判準): fontSizeScale須使最大之基準(h1之20)乘倍率仍為有限數, 否則視為不合格式、倍率改用預設1(opt.debug時提示)
    //  過去: fontSizeScale為1e308時 h1得 `font-size: Infinitypt`(非有限之倍率已拒, 但有限而積溢位者未檢)
    describe('④ fontSizeScale: 與各鍵基準之積須為有限數(預設路徑之溢位)', function() {

        let MAX = Number.MAX_VALUE
        let bad = (css) => /Infinity|NaN/.test(css)

        //下一個較大之double
        let nextUp = (x) => {
            let b = new BigUint64Array(1)
            let f = new Float64Array(b.buffer)
            f[0] = x
            b[0] += 1n
            return f[0]
        }

        //有效之上界: 20(最大基準)乘之仍為有限數; 其下一個double乘20溢位(測試前提, 見下)
        let okMax = MAX / 20
        let overMin = nextUp(okMax)

        it('前提: 上界乘最大基準為有限數, 其下一個double乘之為Infinity(不成立即邊界案失去鑑別力)', function() {
            assert.strict.equal(Number.isFinite(20 * okMax), true)
            assert.strict.equal(20 * overMin, Infinity)
            assert.strict.equal(Number.isFinite(12 * overMin), true) //較小之基準仍為有限: 邊界須依最大基準, 不依單一鍵
        })

        it('審計輸入: fontSizeScale為1e308時不寫出Infinity, 倍率取預設(輸出同未給)', async function() {
            let base = await def({})
            for (let v of [1e308, '1e308', MAX, 1e307, '1e307', 9e306, overMin]) {
                let css = await def({ fontSizeScale: v })
                assert.strict.equal(bad(css), false, String(v))
                assert.strict.equal(css, base, String(v))
            }
        })

        it('最大有效倍率(最大基準乘之仍為有限數)照用, 各鍵皆為有限數', async function() {
            for (let [i, key] of sizeKeys.entries()) {
                assert.strict.equal(Number.isFinite(sizeBase[i] * okMax), true, key)
                await assertDecl({ fontSizeScale: okMax }, sizeSels[key], `font-size: ${sizeBase[i] * okMax}pt;`)
            }
            let css = await def({ fontSizeScale: okMax })
            assert.strict.equal(bad(css), false)
        })

        it('較大之有效倍率(8e306)與字串寫法照用', async function() {
            await assertDecl({ fontSizeScale: 8e306 }, sizeSels.fontSizeH1, `font-size: ${20 * 8e306}pt;`)
            await assertDecl({ fontSizeScale: '8e306' }, sizeSels.fontSizeDef, `font-size: ${12 * 8e306}pt;`)
        })

        it('倍率溢位而改用預設1後, 數字型之鍵以倍率1計(不因倍率溢位而取預設)', async function() {
            await assertDecl({ fontSizeScale: 1e308, fontSizeH1: 5 }, sizeSels.fontSizeH1, 'font-size: 5pt;')
            await assertDecl({ fontSizeScale: 1e308, fontSizeH1: 5 }, ['.md h2'], 'font-size: 16pt;')
        })

        it('opt.debug: 溢位之倍率提示一次(含鍵名與預設之描述, 不含值)', async function() {
            getOptReader.resetWarned()
            let msgs = []
            await md2html('x', { fontSizeScale: 1e308, debug: true, funLog: (msg, info) => msgs.push([msg, info]) })
            assert.strict.equal(msgs.length, 1)
            let [msg, info] = msgs[0]
            assert.strict.equal(msg.startsWith('[w-md2html md2html] invalid opt.fontSizeScale: must be a non-negative finite number'), true, msg)
            assert.strict.equal(msg.endsWith(', using default 1'), true, msg)
            assert.strict.equal(msg.includes('1e308') || msg.includes('e+308'), false, msg)
            assert.strict.deepEqual(info, { fn: 'w-md2html md2html', reason: 'invalid', key: 'fontSizeScale' })
        })

        it('WMd2html: 審計輸入經轉檔路徑, 輸出之h1不含Infinity', async function() {
            let job = path.join(fdBase, 'scale')
            fs.rmSync(job, { recursive: true, force: true })
            fs.mkdirSync(job, { recursive: true })
            fs.writeFileSync(path.join(job, 'in.md'), '# t\n\ntext\n', 'utf8')
            let fpOut = path.join(job, 'out.html')
            await WMd2html(path.join(job, 'in.md'), fpOut, { fontSizeScale: 1e308 })
            let h = fs.readFileSync(fpOut, 'utf8')
            assert.strict.equal(bad(h), false)
            assert.strict.equal(h.includes('font-size: 20pt;'), true)
        })

    })

    after(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
    })

})
