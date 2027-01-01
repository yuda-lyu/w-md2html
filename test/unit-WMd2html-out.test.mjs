import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { JSDOM } from 'jsdom'
import WMd2html from '../src/WMd2html.mjs'


//WMd2html 之輸出面兩項補正(mh1090), 規格:
//  ② <title> 取自來源檔名(不含副檔名), 寫入模板前依HTML逸出(& < > " ' 皆轉為字元參照), 使檔名不能成為標籤或屬性、&lt;等字面不被解碼;
//     不含上列字元之檔名(含中文、空白)輸出與修前逐字相同
//  ⑥ 圖表編號後仍對不上之 {…} 警告(內含md原文): 預設只輸出筆數(不含原文), 經 console.log 一行(同修前之出口);
//     opt.funLog 為函數時改交 funLog(msg, { fn, reason, names }): msg 同預設之筆數訊息, 原文(names)只在第二參數;
//     給了funLog則不再輸出至console; funLog拋錯或回傳之rejection皆忽略, 不中斷轉換; funLog非函數視為未給; 無未解析引用則皆不輸出
describe('unit-WMd2html-out 標題逸出與警告輸出', function() {

    let fdBase = path.resolve('./test/_tmp/unit-WMd2html-out')

    before(function() {
        fs.mkdirSync(fdBase, { recursive: true })
    })

    after(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
    })

    //轉換md並回傳輸出html; 檔名name可含Windows不允許之字元(<, >, ", |, :, *, ?):
    //  先嘗試建真檔, 建不出(Windows)者另建一個安全檔名之檔, 並以 fs.lstatSync、fs.statSync 與 fs.readFileSync 之替身只對該路徑改讀安全檔(轉換後還原)
    let seq = 0
    let convName = async (name, opt = {}) => {
        seq++
        let fp = path.join(fdBase, `${name}.md`)
        let fpOut = path.join(fdBase, `out${seq}.html`)
        let fpSafe = path.join(fdBase, `safe${seq}.md`)
        let md = '本文\n'
        let real = true
        try {
            fs.writeFileSync(fp, md, 'utf8')
        }
        catch (err) {
            real = false
            fs.writeFileSync(fpSafe, md, 'utf8')
        }
        let lstOri = fs.lstatSync
        let stOri = fs.statSync
        let rdOri = fs.readFileSync
        if (!real) {
            fs.lstatSync = (p, ...a) => lstOri.call(fs, String(p) === fp ? fpSafe : p, ...a)
            fs.statSync = (p, ...a) => stOri.call(fs, String(p) === fp ? fpSafe : p, ...a)
            fs.readFileSync = (p, ...a) => rdOri.call(fs, String(p) === fp ? fpSafe : p, ...a)
        }
        try {
            await WMd2html(fp, fpOut, opt)
        }
        finally {
            fs.lstatSync = lstOri
            fs.statSync = stOri
            fs.readFileSync = rdOri
        }
        let h = fs.readFileSync(fpOut, 'utf8')
        return { h, real }
    }

    describe('② title 逸出', function() {

        //含HTML特殊字元之檔名(不含路徑分隔字元: / 與 \ 不可為檔名)
        let names = [
            'a&b',
            'a&amp;b',
            'Q&lt;A',
            '&#60;x&#x3C;',
            `a'b`,
            'a<b>c',
            'a"b',
            'a`b',
            '<img src=x onerror=alert(1)>',
            'x" onmouseover="alert(1)',
            `x' onmouseover='alert(1)`,
        ]

        let titleOf = (h) => new JSDOM(h).window.document.title

        //title元素之原始內文
        let rawTitle = (h) => {
            let m = h.match(/<title>([\s\S]*?)<\/title>/)
            assert.ok(m, 'title element')
            return m[1]
        }

        for (let name of names) {

            it(`預設模板: 檔名 ${JSON.stringify(name)} 之標題字面不變, 原始內文不含 < > " ' 與裸之 &`, async function() {
                let { h } = await convName(name)
                let doc = new JSDOM(h).window.document
                assert.strict.equal(doc.title, name)
                assert.strict.equal(doc.querySelectorAll('title').length, 1)
                let raw = rawTitle(h)
                assert.strict.equal(/[<>"']/.test(raw), false, raw)
                assert.strict.equal(/&(?![#A-Za-z0-9]+;)/.test(raw), false, raw)
            })

            it(`自訂模板(雙引號與單引號屬性): 檔名 ${JSON.stringify(name)} 不能跳出屬性`, async function() {
                for (let q of ['"', `'`]) {
                    let htmlTemp = `<!DOCTYPE html><html><head><meta name=${q}t${q} content=${q}{title}${q}></head><body>{html}</body></html>`
                    let { h } = await convName(name, { htmlTemp })
                    let meta = new JSDOM(h).window.document.querySelector('meta[name="t"]')
                    assert.ok(meta, 'meta')
                    assert.strict.equal(meta.getAttribute('content'), name)
                    assert.strict.deepEqual(meta.getAttributeNames().sort(), ['content', 'name'])
                }
            })

        }

        it('不含特殊字元之檔名: 輸出之title逐字不變(含中文與空白不轉為字元參照)', async function() {
            for (let name of ['report', '中文 報告 1', 'a-b_c 2', 'Ünï 日本語']) {
                let { h } = await convName(name)
                assert.strict.equal(rawTitle(h), name)
                assert.strict.equal(titleOf(h), name)
                assert.strict.equal(h.includes(`<title>${name}</title>`), true)
            }
        })

        it('Windows不允許之字元以替身注入檔名時亦成立(Windows走替身, 其他系統建真檔)', async function() {
            let r = await convName('p<q>"r')
            assert.strict.equal(r.real, process.platform !== 'win32')
            assert.strict.equal(new JSDOM(r.h).window.document.title, 'p<q>"r')
            assert.strict.equal(/[<>"']/.test(rawTitle(r.h)), false, rawTitle(r.h))
        })

    })

    //規格: opt.funProcFpOut可為sync或async, 回傳值一律await(Promise、thenable皆取其結果); 其reject之值原樣傳出, 不寫出任何檔
    describe('funProcFpOut之回傳值', function() {

        let runProc = async (name, mkRet) => {
            let fd = path.join(fdBase, name)
            fs.mkdirSync(fd, { recursive: true })
            let fpIn = path.join(fd, 'in.md')
            fs.writeFileSync(fpIn, '本文\n', 'utf8')
            let alt = path.join(fd, 'alt.html')
            let err = null
            let ret = null
            try {
                ret = await WMd2html(fpIn, path.join(fd, 'out.html'), { funProcFpOut: () => mkRet(alt) })
            }
            catch (e) {
                err = e
            }
            return { ret, err, files: fs.readdirSync(fd).sort() }
        }

        for (let [name, mkRet] of [
            ['字串', (fp) => fp],
            ['Promise', (fp) => Promise.resolve(fp)],
            ['自設Symbol.toStringTag之Promise', (fp) => Object.defineProperty(Promise.resolve(fp), Symbol.toStringTag, { value: 'NotAPromise' })],
            ['thenable', (fp) => ({
                then(res) {
                    res(fp)
                }
            })],
        ]) {
            it(`回傳${name}: 寫至其路徑`, async function() {
                let r = await runProc(`proc-${name}`, mkRet)
                assert.strict.equal(r.err, null)
                assert.strict.equal(r.ret, 'ok')
                assert.strict.deepEqual(r.files, ['alt.html', 'in.md'])
            })
        }

        it('回傳之Promise或thenable為reject者, 其值原樣傳出, 不寫檔', async function() {
            let e0 = new Error('proc failed')
            let rej = () => Object.defineProperty(Promise.reject(e0), Symbol.toStringTag, { value: 'NotAPromise' })
            let r1 = await runProc('proc-rej1', rej)
            assert.strict.ok(r1.err === e0)
            assert.strict.deepEqual(r1.files, ['in.md'])
            let r2 = await runProc('proc-rej2', () => ({
                then(res, reject) {
                    reject('x')
                }
            }))
            assert.strict.equal(r2.err, 'x')
            assert.strict.deepEqual(r2.files, ['in.md'])
        })

        //規格: 傳入{ fpOut, pretitle }, 分別為原始輸出檔位置與md內pretitle區之文字; 恰呼叫一次
        it('傳入原始輸出檔位置與pretitle', async function() {
            let fd = path.join(fdBase, 'proc-args')
            fs.mkdirSync(fd, { recursive: true })
            let fpIn = path.join(fd, 'in.md')
            let fpOut = path.join(fd, 'out.html')
            fs.writeFileSync(fpIn, '<!-- pretitle -->\n 前置標題 \n\n本文\n', 'utf8')
            let args = []
            await WMd2html(fpIn, fpOut, {
                funProcFpOut: (...a) => {
                    args.push(a)
                    return fpOut
                }
            })
            assert.strict.deepEqual(args, [[{ fpOut, pretitle: '前置標題' }]])
        })

    })

    describe('⑥ 未解析引用警告之輸出', function() {

        let mdRef = '本文{秘密名稱甲}與{秘密名稱乙}\n'
        let safeMsg = 'warning: 2 reference(s) match no figure/table name'
        let methods = ['log', 'warn', 'info', 'error', 'debug']

        //轉換並擷取全部console輸出([方法, 文字]); 同時收集unhandledRejection
        let conv = async (name, md, opt = {}) => {
            let fpIn = path.join(fdBase, `${name}.md`)
            let fpOut = path.join(fdBase, `${name}.html`)
            fs.writeFileSync(fpIn, md, 'utf8')
            let logs = []
            let ori = {}
            for (let m of methods) {
                ori[m] = console[m]
                console[m] = (...args) => {
                    logs.push([m, args.map(String).join(' ')])
                }
            }
            let unhandled = []
            let onUn = (r) => {
                unhandled.push(String(r))
            }
            process.on('unhandledRejection', onUn)
            let ret = null
            try {
                ret = await WMd2html(fpIn, fpOut, opt)
                await new Promise((resolve) => setImmediate(resolve))
                await new Promise((resolve) => setImmediate(resolve))
            }
            finally {
                for (let m of methods) {
                    console[m] = ori[m]
                }
                process.off('unhandledRejection', onUn)
            }
            return { ret, logs, unhandled: [...new Set(unhandled)], h: fs.readFileSync(fpOut, 'utf8') }
        }

        it('預設(未給funLog): 只輸出筆數一行, 不含md原文', async function() {
            let { ret, logs } = await conv('def', mdRef)
            assert.strict.equal(ret, 'ok')
            assert.strict.deepEqual(logs, [['log', safeMsg]])
            let all = logs.map((v) => v[1]).join('\n')
            assert.strict.equal(/秘密|[{}]/.test(all), false, all)
        })

        it('opt.debug為true、未給funLog: 亦只輸出筆數(不含原文)', async function() {
            let { logs } = await conv('defdbg', mdRef, { debug: true })
            assert.strict.deepEqual(logs, [['log', safeMsg]])
        })

        it('給funLog(函數): 交funLog, msg同預設之筆數訊息, 原文只在第二參數names; 不輸出至console', async function() {
            for (let extra of [{}, { debug: true }, { debug: 'true' }]) {
                let calls = []
                let { ret, logs } = await conv('fl', mdRef, { ...extra, funLog: (msg, info) => calls.push([msg, info]) })
                assert.strict.equal(ret, 'ok')
                assert.strict.deepEqual(logs, [])
                assert.strict.equal(calls.length, 1)
                assert.strict.equal(calls[0][0], safeMsg)
                assert.strict.deepEqual(calls[0][1], { fn: 'w-md2html WMd2html', reason: 'unresolved', names: ['{秘密名稱甲}', '{秘密名稱乙}'] })
            }
        })

        it('輸出html不受警告方式影響(同預設)', async function() {
            let a = await conv('o1', mdRef)
            let b = await conv('o1', mdRef, { funLog: () => {} })
            assert.strict.equal(a.h, b.h)
            assert.strict.equal(a.h.includes('{秘密名稱甲}'), true)
        })

        it('funLog拋錯或回傳rejection: 忽略, 轉換不中斷, 無未處理之rejection', async function() {
            let n = 0
            let funThrow = () => {
                n++
                throw new Error('boom-secret')
            }
            let funReject = () => {
                n++
                return Promise.reject(new Error('boom-secret'))
            }
            let r1 = await conv('thr', mdRef, { funLog: funThrow })
            assert.strict.equal(r1.ret, 'ok')
            assert.strict.deepEqual(r1.logs, [])
            assert.strict.equal(n, 1)
            let r2 = await conv('rej', mdRef, { funLog: funReject })
            assert.strict.equal(r2.ret, 'ok')
            assert.strict.deepEqual(r2.logs, [])
            assert.strict.equal(n, 2)
            assert.strict.deepEqual(r2.unhandled, [])
        })

        //規格: funLog於警告當下同步呼叫而不等其結果; 回傳之物件只有then而非Promise者(如資料庫之查詢建構器, 呼叫then才執行)視為一般值, 不讀取亦不呼叫其then
        it('funLog回傳只有then之物件: 視為一般值而不啟動, 轉換照常', async function() {
            for (let then of [() => {}, (resolve, reject) => reject(new Error('boom-secret')), () => {
                throw new Error('boom-secret')
            }]) {
                let st = { call: 0, read: 0, then: 0 }
                let funLog = () => {
                    st.call++
                    return Object.defineProperty({}, 'then', {
                        get() {
                            st.read++
                            return (...a) => {
                                st.then++
                                return then(...a)
                            }
                        },
                    })
                }
                let r = await conv('onlythen', mdRef, { funLog })
                assert.strict.equal(r.ret, 'ok')
                assert.strict.deepEqual(r.logs, [])
                assert.strict.deepEqual(r.unhandled, [])
                assert.strict.deepEqual(st, { call: 1, read: 0, then: 0 })
            }
        })

        it('funLog永不完成者: 不等待, 轉換照常完成', async function() {
            let r = await conv('never', mdRef, { funLog: () => new Promise(() => {}) })
            assert.strict.equal(r.ret, 'ok')
            assert.strict.deepEqual(r.logs, [])
        })

        it('funLog非函數: 視為未給, 輸出預設之筆數一行', async function() {
            for (let v of ['x', 5, {}, [], true, null, undefined]) {
                let { logs } = await conv('nf', mdRef, { funLog: v })
                assert.strict.deepEqual(logs, [['log', safeMsg]], String(typeof v))
            }
        })

        it('無未解析引用: funLog不呼叫、console無輸出', async function() {
            let calls = []
            let { logs } = await conv('none', '本文\n', { debug: true, funLog: (...a) => calls.push(a) })
            assert.strict.deepEqual(calls, [])
            assert.strict.deepEqual(logs, [])
            let r2 = await conv('none2', '本文\n')
            assert.strict.deepEqual(r2.logs, [])
        })

        it('檢查本身失敗(以替身使String.prototype.match對掃描式拋錯): 轉換不中斷, 預設只輸出固定詞彙, 錯誤交funLog', async function() {
            let matchOri = String.prototype.match
            let isTarget = (re) => re instanceof RegExp && re.source.startsWith('\\{[^{}\\n]*')
            let hits = 0
            // eslint-disable-next-line no-extend-native
            String.prototype.match = function(re) {
                if (isTarget(re)) {
                    hits++
                    throw new Error('boom-secret {秘密名稱甲}')
                }
                return matchOri.apply(this, arguments)
            }
            let r1 = null
            let r2 = null
            let calls = []
            try {
                r1 = await conv('chk1', mdRef)
                r2 = await conv('chk2', mdRef, { funLog: (msg, info) => calls.push([msg, info]) })
            }
            finally {
                // eslint-disable-next-line no-extend-native
                String.prototype.match = matchOri
            }
            assert.strict.equal(hits, 2)
            assert.strict.equal(r1.ret, 'ok')
            assert.strict.deepEqual(r1.logs, [['log', 'warning: failed to check unresolved references']])
            assert.strict.equal(r2.ret, 'ok')
            assert.strict.deepEqual(r2.logs, [])
            assert.strict.equal(calls.length, 1)
            assert.strict.equal(calls[0][0], 'warning: failed to check unresolved references')
            assert.strict.equal(calls[0][1].fn, 'w-md2html WMd2html')
            assert.strict.equal(calls[0][1].reason, 'failed')
            assert.strict.equal(calls[0][1].err instanceof Error, true)
            assert.strict.equal(calls[0][1].err.message.includes('boom-secret'), true)
        })

    })

})
