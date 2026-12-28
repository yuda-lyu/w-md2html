import assert from 'assert'
import fs from 'fs'
import path from 'path'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import md2html from '../src/md2html.mjs'
import WMd2html from '../src/WMd2html.mjs'


//opt之讀取(dspec 輸入參數之檢測機制 V4、V5、K3; mh1090 ④), 規格:
//  opt 須為一般物件(原型為 Object.prototype 或 null), 只讀其自有屬性, 每鍵只取一次; 不讀原型鏈上之鍵;
//  opt 給了而非一般物件(陣列、函數、類別實例、原始值)或判型即拋錯(已撤銷之Proxy)者, 一般之鍵視為未給取預設, 不報錯(本套件各鍵皆非K3例外之鍵;
//  K3例外之 WMd2html 之 opt.imgFdLimit 屬資料範圍, 已於 unit-imgFdLimit 釘住, 不在此);
//  自有存取器拋錯者該鍵視為未給取預設, 不報錯, opt.debug時以 reason 'unreadable' 提示(不含錯誤訊息);
//  給了而非預期型別之鍵(linkBlank、tableHorizontalAlignmentCenter、mergeStyle、funWalkTokens; WMd2html 之 htmlTemp、imgConvertToBase64、funProcFpOut)
//  取預設, opt.debug時以固定詞彙提示(不含值)
describe('unit-optReader opt之讀取(只讀自有屬性、不讀原型鏈)', function() {

    let fdBase = path.resolve('./test/_tmp/unit-optReader')
    let png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

    let mdSrc = ['# t', '', '[a](https://example.invalid/x)', '', '![a](in.png)', '', '| a |', '|---|', '| `c` |', ''].join('\n')

    //funWalkTokens之呼叫計數
    let walkCalls = 0
    let walkFun = () => {
        walkCalls++
    }

    //md2html之各讀取站點: own為給予之有效值, on為該值之效果是否可見於輸出(輸出為 { html, styleDef })
    let probes = [
        { key: 'linkBlank', own: true, on: (r) => r.html.includes('target="_blank"') },
        { key: 'tableHorizontalAlignmentCenter', own: true, on: (r) => r.html.includes('inline-table') },
        { key: 'mergeStyle', own: true, on: (r) => r.html.includes('<style') },
        { key: 'funWalkTokens', own: walkFun, on: () => walkCalls > 0 },
        { key: 'fontFamilies', own: ['Foo'], on: (r) => r.styleDef.includes(`font-family: 'Foo';`) },
        { key: 'tableBorderColor', own: 'red', on: (r) => r.styleDef.includes('border: 1px solid red;') },
        { key: 'fontSizeUnit', own: 'px', on: (r) => r.styleDef.includes('font-size: 12px;') },
        { key: 'fontSizeScale', own: 2, on: (r) => r.styleDef.includes('font-size: 24pt;') },
        { key: 'fontSizeH1', own: '31pt', on: (r) => r.styleDef.includes('font-size: 31pt;') },
        { key: 'textAlignH1', own: 'right', on: (r) => r.styleDef.includes('text-align: right;') },
        { key: 'imgWidthMax', own: 300, on: (r) => r.html.includes('max-width:300px;') },
    ]

    let run = async (opt) => {
        walkCalls = 0
        let r = await md2html(mdSrc, opt)
        return { html: r.html, styleDef: r.styleDef }
    }

    //於Object.prototype暫掛不可列舉之屬性(原型鏈上之鍵), 測完移除
    let withProto = async (key, val, fn) => {
        assert.strict.equal(Object.hasOwn(Object.prototype, key), false, key)
        // eslint-disable-next-line no-extend-native
        Object.defineProperty(Object.prototype, key, { value: val, configurable: true, writable: true, enumerable: false })
        try {
            return await fn()
        }
        finally {
            delete Object.prototype[key]
        }
    }

    let thrower = (key) => Object.defineProperty({}, key, {
        get() {
            throw new Error('boom-secret')
        },
        enumerable: true,
        configurable: true
    })

    describe('md2html: 各讀取站點', function() {

        for (let p of probes) {

            it(`${p.key}: 自有屬性生效(對照: 未給時效果不可見)`, async function() {
                assert.strict.equal(p.on(await run({})), false, '未給時不可見')
                assert.strict.equal(p.on(await run({ [p.key]: p.own })), true, '自有屬性可見')
            })

            it(`${p.key}: 原型鏈上之鍵不讀`, async function() {
                let base = await run({})
                let r = await withProto(p.key, p.own, () => run({}))
                assert.strict.equal(p.on(r), false, '原型鏈上之值不生效')
                assert.strict.deepEqual(r, base)
            })

            it(`${p.key}: 非一般物件之opt(類別實例、陣列、函數)之自有屬性視為未給, 不報錯`, async function() {
                let base = await run({})
                let Cls = class {
                    constructor() {
                        this[p.key] = p.own
                    }
                }
                let arr = Object.assign([], { [p.key]: p.own })
                let fun = Object.assign(() => {}, { [p.key]: p.own })
                for (let opt of [new Cls(), arr, fun, Object.create({ [p.key]: p.own })]) {
                    let r = await run(opt)
                    assert.strict.equal(p.on(r), false)
                    assert.strict.deepEqual(r, base)
                }
            })

            it(`${p.key}: 自有存取器拋錯視為未給, 不報錯`, async function() {
                let base = await run({})
                let r = await run(thrower(p.key))
                assert.strict.deepEqual(r, base)
            })

            it(`${p.key}: 自有存取器只讀一次`, async function() {
                let n = 0
                let opt = Object.defineProperty({}, p.key, {
                    get() {
                        n++
                        return p.own
                    },
                    enumerable: true,
                    configurable: true
                })
                let r = await run(opt)
                assert.strict.equal(p.on(r), true)
                assert.strict.equal(n, 1)
            })

        }

        it('opt為原始值、已撤銷之Proxy: 視為未給, 不報錯', async function() {
            let base = await run({})
            let { proxy, revoke } = Proxy.revocable({ linkBlank: true, fontSizeH1: '31pt' }, {})
            revoke()
            for (let opt of ['abc', 123, true, proxy, undefined, null]) {
                assert.strict.deepEqual(await run(opt), base, String(typeof opt))
            }
        })

        it('以自有存取器與不可列舉之自有屬性給值皆可讀', async function() {
            let opt = Object.defineProperty({}, 'fontSizeH1', { value: '31pt', enumerable: false })
            let r = await run(opt)
            assert.strict.equal(r.styleDef.includes('font-size: 31pt;'), true)
        })

    })

    describe('md2html: opt.debug之提示', function() {

        let collect = async (opt) => {
            getOptReader.resetWarned()
            let msgs = []
            await md2html(mdSrc, { ...opt, debug: true, funLog: (msg, info) => msgs.push([msg, info]) })
            return msgs
        }

        let cases = [
            ['linkBlank', 'yes', 'a boolean', 'false'],
            ['tableHorizontalAlignmentCenter', 1, 'a boolean', 'false'],
            ['mergeStyle', 'true', 'a boolean', 'false'],
            ['funWalkTokens', 'x', 'a function', 'none'],
        ]

        for (let [key, bad, desc, defDesc] of cases) {
            it(`${key}: 非預期型別取預設並提示(不含值), 合格值與未給不提示`, async function() {
                let msgs = await collect({ [key]: bad })
                assert.strict.deepEqual(msgs, [[`[w-md2html md2html] invalid opt.${key}: must be ${desc}, using default ${defDesc}`, { fn: 'w-md2html md2html', reason: 'invalid', key }]])
                assert.strict.deepEqual(await run({ [key]: bad }), await run({}))
                let ok = probes.find((p) => p.key === key).own
                assert.strict.deepEqual(await collect({ [key]: ok }), [])
                assert.strict.deepEqual(await collect({ [key]: undefined }), [])
                assert.strict.deepEqual(await collect({ [key]: null }), [])
            })
        }

        it('存取器拋錯: 以reason unreadable提示, 不含錯誤訊息', async function() {
            for (let key of ['linkBlank', 'fontSizeH1', 'tableBorderColor', 'fontFamilies']) {
                getOptReader.resetWarned()
                let msgs = []
                let opt = thrower(key)
                opt.debug = true
                opt.funLog = (msg, info) => msgs.push([msg, info])
                await md2html(mdSrc, opt)
                assert.strict.equal(msgs.length, 1, key)
                assert.strict.equal(msgs[0][0].startsWith(`[w-md2html md2html] invalid opt.${key}: must be `), true, msgs[0][0])
                assert.strict.equal(msgs[0][0].includes('boom-secret'), false)
                assert.strict.deepEqual(msgs[0][1], { fn: 'w-md2html md2html', reason: 'unreadable', key })
            }
        })

    })

    describe('WMd2html: 各讀取站點', function() {

        let mdW = ['# t', '', '[a](https://example.invalid/x)', '', '![a](in.png)', '', '| a |', '|---|', '| b |', ''].join('\n')

        let runW = async (name, opt) => {
            let job = path.join(fdBase, name)
            fs.rmSync(job, { recursive: true, force: true })
            fs.mkdirSync(job, { recursive: true })
            fs.writeFileSync(path.join(job, 'in.png'), png1)
            fs.writeFileSync(path.join(job, 'in.md'), mdW, 'utf8')
            let fpOut = path.join(job, 'out.html')
            await WMd2html(path.join(job, 'in.md'), fpOut, opt)
            let files = fs.readdirSync(job).sort()
            let h = files.includes('out.html') ? fs.readFileSync(fpOut, 'utf8').replaceAll(job, 'JOB') : null
            return { h, files }
        }

        let probesW = [
            { key: 'htmlTemp', own: '<!DOCTYPE html><html><body id="own">{html}</body></html>', on: (r) => r.h.includes('id="own"') },
            { key: 'imgConvertToBase64', own: false, on: (r) => !r.h.includes('data:image/png;base64,') },
            { key: 'funProcFpOut', own: (m) => m.fpOut.replace(/out\.html$/, 'alt.html'), on: (r) => r.files.includes('alt.html') },
            { key: 'linkBlank', own: false, on: (r) => !r.h.includes('target="_blank"') },
            { key: 'tableHorizontalAlignmentCenter', own: false, on: (r) => !r.h.includes('inline-table') },
        ]

        before(function() {
            fs.mkdirSync(fdBase, { recursive: true })
        })

        after(function() {
            fs.rmSync(fdBase, { recursive: true, force: true })
        })

        for (let p of probesW) {

            it(`${p.key}: 自有屬性生效(對照: 未給時效果不可見)`, async function() {
                assert.strict.equal(p.on(await runW('own0', {})), false, '未給時不可見')
                assert.strict.equal(p.on(await runW('own1', { [p.key]: p.own })), true, '自有屬性可見')
            })

            it(`${p.key}: 原型鏈上之鍵不讀`, async function() {
                let base = await runW('base', {})
                let r = await withProto(p.key, p.own, () => runW('proto', {}))
                assert.strict.equal(p.on(r), false, '原型鏈上之值不生效')
                assert.strict.deepEqual(r, base)
            })

            it(`${p.key}: 自有存取器拋錯視為未給, 不報錯`, async function() {
                let base = await runW('base', {})
                let r = await runW('thr', thrower(p.key))
                assert.strict.deepEqual(r, base)
            })

            it(`${p.key}: 自有存取器只讀一次`, async function() {
                let n = 0
                let opt = Object.defineProperty({}, p.key, {
                    get() {
                        n++
                        return p.own
                    },
                    enumerable: true,
                    configurable: true
                })
                let r = await runW('once', opt)
                assert.strict.equal(p.on(r), true)
                assert.strict.equal(n, 1)
            })

        }

        it('轉給md2html之樣式鍵: 自有存取器拋錯視為未給(不報錯), 只讀一次', async function() {
            let base = await runW('base', {})
            assert.strict.deepEqual(await runW('thr2', thrower('fontSizeH1')), base)
            assert.strict.deepEqual(await runW('thr3', thrower('imgWidthMax')), base)
            let n = 0
            let opt = Object.defineProperty({}, 'fontSizeH1', {
                get() {
                    n++
                    return '31pt'
                },
                enumerable: true,
                configurable: true
            })
            let r = await runW('once2', opt)
            assert.strict.equal(r.h.includes('font-size: 31pt;'), true)
            assert.strict.equal(n, 1)
        })

        it('轉給md2html之樣式鍵: 原型鏈上之鍵不讀', async function() {
            let base = await runW('base', {})
            for (let [key, val] of [['fontSizeH1', '31pt'], ['tableBorderColor', 'red'], ['imgWidthMax', 300]]) {
                let r = await withProto(key, val, () => runW('protoS', {}))
                assert.strict.deepEqual(r, base, key)
            }
        })

        it('轉給md2html之樣式鍵: 不可列舉之自有屬性亦生效(同直接呼叫md2html; 外審#2)', async function() {
            let base = await runW('base', {})
            let optSize = Object.defineProperty({}, 'fontSizeH1', { value: '31pt', enumerable: false, configurable: true, writable: true })
            let r1 = await runW('nonenum1', optSize)
            assert.strict.equal(r1.h.includes('font-size: 31pt;'), true)
            assert.strict.notEqual(r1.h, base.h)
            let optFont = Object.defineProperty({}, 'fontFamilies', { value: ['Foo'], enumerable: false, configurable: true, writable: true })
            let r2 = await runW('nonenum2', optFont)
            assert.strict.equal(r2.h.includes(`font-family: 'Foo';`), true)
        })

        //規格(dspec V11): 各鍵於呼叫當下讀取一次, 其後改寫opt或其內之陣列不影響本次轉換; debug與funLog晚於其餘各鍵
        it('呼叫後改寫opt不影響該次轉換: 樣式鍵、fontFamilies之項目、funLog與其餘各鍵', async function() {
            let job = path.join(fdBase, 'snap')
            fs.rmSync(job, { recursive: true, force: true })
            fs.mkdirSync(job, { recursive: true })
            fs.writeFileSync(path.join(job, 'in.md'), '# t\n\n本文{甲}\n\n[a](https://example.invalid/x)\n', 'utf8')
            let fpOut = path.join(job, 'out.html')
            let calls = []
            let fontFamilies = ['Foo']
            let opt = { fontSizeH1: '31pt', fontFamilies, linkBlank: false, funLog: () => calls.push('before') }
            let pm = WMd2html(path.join(job, 'in.md'), fpOut, opt)
            opt.fontSizeH1 = '32pt'
            opt.fontSizeH2 = '33pt'
            opt.linkBlank = true
            opt.funLog = () => calls.push('after')
            opt.funProcFpOut = () => path.join(job, 'alt.html')
            fontFamilies[0] = 'Bar'
            await pm
            let h = fs.readFileSync(fpOut, 'utf8')
            assert.strict.equal(h.includes('font-size: 31pt;'), true)
            assert.strict.equal(/3[23]pt/.test(h), false)
            assert.strict.equal(h.includes(`font-family: 'Foo';`), true)
            assert.strict.equal(h.includes('Bar'), false)
            assert.strict.equal(h.includes('target="_blank"'), false)
            assert.strict.deepEqual(calls, ['before'])
            assert.strict.deepEqual(fs.readdirSync(job).sort(), ['in.md', 'out.html'])
        })

        it('各鍵於呼叫當下即全部讀取, 各一次; imgFdLimit最先, debug與funLog最後', async function() {
            let job = path.join(fdBase, 'order')
            fs.rmSync(job, { recursive: true, force: true })
            fs.mkdirSync(job, { recursive: true })
            fs.writeFileSync(path.join(job, 'in.md'), '# t\n', 'utf8')
            let keys = ['funLog', 'debug', 'imgFdLimit', 'linkBlank', 'tableHorizontalAlignmentCenter', 'htmlTemp', 'imgConvertToBase64', 'funProcFpOut',
                'tableBorderColor', 'fontFamilies', 'fontSizeUnit', 'fontSizeScale',
                'fontSizeDef', 'fontSizeH1', 'fontSizeH2', 'fontSizeH3', 'fontSizeH4', 'fontSizeH5', 'fontSizeH6', 'fontSizeP', 'fontSizeTab', 'fontSizeCode',
                'textAlignH1', 'textAlignH2', 'textAlignH3', 'textAlignH4', 'textAlignH5', 'textAlignH6', 'imgWidthMax']
            let reads = []
            let opt = {}
            for (let key of keys) {
                Object.defineProperty(opt, key, {
                    get() {
                        reads.push(key)
                        return undefined
                    },
                    enumerable: true,
                    configurable: true
                })
            }
            let pm = WMd2html(path.join(job, 'in.md'), path.join(job, 'out.html'), opt)
            let sync = reads.slice()
            await pm
            assert.strict.deepEqual(sync.slice().sort(), keys.slice().sort())
            assert.strict.deepEqual(reads, sync)
            assert.strict.equal(sync[0], 'imgFdLimit')
            assert.strict.deepEqual(sync.slice(-2), ['debug', 'funLog'])
        })

        it('fontFamilies之項目讀取拋錯者視為不合格式, 取預設', async function() {
            let base = await runW('base', {})
            let v = ['Foo']
            Object.defineProperty(v, 0, {
                get() {
                    throw new Error('x')
                },
                enumerable: true
            })
            assert.strict.deepEqual(await runW('ffthr', { fontFamilies: v }), base)
        })

        it('全部樣式鍵與debug、funLog經轉檔路徑皆到達md2html(各給一個非預設值, 輸出皆與未給不同)', async function() {
            let base = await runW('base', {})
            let sizeKeys = ['fontSizeDef', 'fontSizeH1', 'fontSizeH2', 'fontSizeH3', 'fontSizeH4', 'fontSizeH5', 'fontSizeH6', 'fontSizeP', 'fontSizeTab', 'fontSizeCode']
            let alignKeys = ['textAlignH1', 'textAlignH2', 'textAlignH3', 'textAlignH4', 'textAlignH5', 'textAlignH6']
            let cases = [
                ['tableBorderColor', 'red', 'border: 1px solid red;'],
                ['fontFamilies', ['Foo'], `font-family: 'Foo';`],
                ['fontSizeUnit', 'px', 'font-size: 12px;'],
                ['fontSizeScale', 3, 'font-size: 36pt;'],
                ...sizeKeys.map((k, i) => [k, `${31 + i}pt`, `font-size: ${31 + i}pt;`]),
                ...alignKeys.map((k) => [k, 'right', 'text-align: right;']),
                ['imgWidthMax', 300, 'max-width:300px;'],
            ]
            assert.strict.equal(cases.length, 21)
            for (let [key, val, s] of cases) {
                let r = await runW('pass', { [key]: val })
                assert.strict.equal(r.h.includes(s), true, key)
                assert.strict.notEqual(r.h, base.h, key)
            }
            getOptReader.resetWarned()
            let msgs = []
            await runW('passdbg', { fontSizeH1: 'bad', debug: true, funLog: (msg, info) => msgs.push([msg, info]) })
            assert.strict.deepEqual(msgs.map((v) => v[1]), [{ fn: 'w-md2html md2html', reason: 'invalid', key: 'fontSizeH1' }])
        })

    })

    describe('WMd2html: opt.debug之提示', function() {

        //本組自建之暫存夾(collect於其內建立dbg), 前一組之after已移除過fdBase, 故本組另行移除
        after(function() {
            fs.rmSync(fdBase, { recursive: true, force: true })
        })

        let collect = async (opt) => {
            getOptReader.resetWarned()
            let job = path.join(fdBase, 'dbg')
            fs.rmSync(job, { recursive: true, force: true })
            fs.mkdirSync(job, { recursive: true })
            fs.writeFileSync(path.join(job, 'in.md'), 'text\n', 'utf8')
            let msgs = []
            await WMd2html(path.join(job, 'in.md'), path.join(job, 'out.html'), { ...opt, debug: true, funLog: (msg, info) => msgs.push([msg, info]) })
            return msgs
        }

        let cases = [
            ['linkBlank', 'yes', 'a boolean', 'true'],
            ['tableHorizontalAlignmentCenter', 1, 'a boolean', 'true'],
            ['htmlTemp', 5, 'a non-empty string', 'the built-in template'],
            ['imgConvertToBase64', 'false', 'a boolean', 'true'],
            ['funProcFpOut', 'x', 'a function', 'none'],
        ]

        for (let [key, bad, desc, defDesc] of cases) {
            it(`${key}: 非預期型別取預設並提示(不含值)`, async function() {
                let msgs = await collect({ [key]: bad })
                assert.strict.deepEqual(msgs, [[`[w-md2html WMd2html] invalid opt.${key}: must be ${desc}, using default ${defDesc}`, { fn: 'w-md2html WMd2html', reason: 'invalid', key }]])
                assert.strict.deepEqual(await collect({ [key]: undefined }), [])
                assert.strict.deepEqual(await collect({ [key]: null }), [])
            })
        }

        it('轉給md2html之樣式鍵: 存取器拋錯時, debug提示經funLog到達(reason unreadable, 不含錯誤訊息; 外審#2)', async function() {
            for (let key of ['fontSizeH1', 'tableBorderColor', 'fontFamilies', 'imgWidthMax']) {
                getOptReader.resetWarned()
                let job = path.join(fdBase, 'dbgThr')
                fs.rmSync(job, { recursive: true, force: true })
                fs.mkdirSync(job, { recursive: true })
                fs.writeFileSync(path.join(job, 'in.md'), 'text\n', 'utf8')
                let msgs = []
                let opt = thrower(key)
                opt.debug = true
                opt.funLog = (msg, info) => msgs.push([msg, info])
                await WMd2html(path.join(job, 'in.md'), path.join(job, 'out.html'), opt)
                assert.strict.equal(msgs.length, 1, key)
                assert.strict.equal(msgs[0][0].startsWith(`[w-md2html md2html] invalid opt.${key}: must be `), true, msgs[0][0])
                assert.strict.equal(msgs[0][0].includes('boom-secret'), false)
                assert.strict.deepEqual(msgs[0][1], { fn: 'w-md2html md2html', reason: 'unreadable', key })
            }
        })

    })

})
