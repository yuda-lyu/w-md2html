import assert from 'assert'
import fs from 'fs'
import path from 'path'
import md2html from '../src/md2html.mjs'
import WMd2html from '../src/WMd2html.mjs'


//入口之兩項檢查:
//  ① 開頭之U+FEFF(BOM): md2html(字串入口)與WMd2html(檔案入口)皆只去除開頭之一個U+FEFF, 兩入口結果一致; 其後之U+FEFF(含第二個)與內文中者不動
//     (readFileSync(…, 'utf8')不去BOM, 帶BOM之檔首行標題 `# 第一章` 過去成為 `<p> # 第一章</p>`, 無h1)
//  ② WMd2html之fpOut於入口檢查(轉換之前): 須為可寫入之檔案路徑(wsemi chkPath, file:true), 未給、非字串、空字串、含NUL、非檔案路徑者
//     以Error reject(同fpIn不存在之失敗方式, 訊息不含值), 不做任何轉換(不讀圖、不呼叫funProcFpOut、不寫檔); 過去於全部處理完才失敗, 且數字被當檔案代號寫出
describe('unit-inputGuard 入口: 開頭BOM與fpOut', function() {

    let fdBase = path.resolve('./test/_tmp/unit-inputGuard')
    let BOM = String.fromCharCode(0xFEFF) //以碼點建構, 避免原始碼出現隱形字元
    let BOM_BYTES = Buffer.from([0xEF, 0xBB, 0xBF])

    before(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
        fs.mkdirSync(fdBase, { recursive: true })
    })

    after(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
    })

    let seq = 0

    //於獨立資料夾以固定檔名in.md寫入md(Buffer或字串), 回傳{fd, fpIn, fpOut}; 各案同檔名, 使<title>相同而可逐字比對輸出
    let mk = (content) => {
        seq++
        let fd = path.join(fdBase, `job${seq}`)
        fs.mkdirSync(fd, { recursive: true })
        let fpIn = path.join(fd, 'in.md')
        fs.writeFileSync(fpIn, content)
        return { fd, fpIn, fpOut: path.join(fd, 'out.html') }
    }

    let runFile = async (content, opt = {}) => {
        let c = mk(content)
        let ret = await WMd2html(c.fpIn, c.fpOut, opt)
        assert.strict.equal(ret, 'ok')
        return fs.readFileSync(c.fpOut, 'utf8')
    }

    let h1s = (html) => (html.match(/<h1[ >]/g) || []).length

    describe('① 開頭BOM: 字串入口(md2html)', function() {

        let md = '# 第一章\n\n內文'

        it('開頭有BOM者首行標題照常成為h1, 輸出與無BOM者逐字相同', async function() {
            let a = await md2html(BOM + md)
            let b = await md2html(md)
            assert.strict.equal(h1s(a.html), 1)
            assert.strict.equal(a.html.includes('<p> #'), false)
            assert.strict.equal(a.html, b.html)
        })

        it('只去開頭一個: 連續兩個BOM時第二個保留(其後之#不再是標題)', async function() {
            let a = await md2html(BOM + BOM + '# x')
            assert.strict.equal(h1s(a.html), 0)
            assert.strict.equal(a.html.includes(BOM + '# x'), true)
        })

        it('內文中與非開頭之BOM不動', async function() {
            let a = await md2html('# a\n\n內' + BOM + '文')
            assert.strict.equal(a.html.includes('內' + BOM + '文'), true)
            let b = await md2html('# a\n' + BOM + '# b')
            assert.strict.equal(h1s(b.html), 1)
            assert.strict.equal(b.html.includes(BOM + '# b'), true)
        })

        it('只有BOM之輸入視同空字串', async function() {
            assert.strict.equal((await md2html(BOM)).html, (await md2html('')).html)
        })

        it('帶BOM之輸出不含BOM(行內碼與連結亦然)', async function() {
            let a = await md2html(BOM + '`x` [a](https://example.com)')
            assert.strict.equal(a.html.includes(BOM), false)
        })

        //非字串之md不經BOM判定, 維持marked之原錯誤(訊息同修前, 不因BOM判定而改成讀不到charCodeAt之TypeError)
        it('非字串之md: 維持marked之原錯誤(undefined, null, 數字, 物件, 陣列)', async function() {
            let cases = [
                [undefined, 'input parameter is undefined or null'],
                [null, 'input parameter is undefined or null'],
                [123, 'input parameter is of type [object Number], string expected'],
                [{}, 'input parameter is of type [object Object], string expected'],
                [['# a'], 'input parameter is of type [object Array], string expected'],
            ]
            for (let [v, msg] of cases) {
                let err = null
                try {
                    await md2html(v)
                }
                catch (e) {
                    err = e
                }
                assert.ok(err instanceof Error, `${typeof v}: rejects with Error`)
                assert.strict.equal(err instanceof TypeError, false, `${typeof v}: not a TypeError from the BOM check`)
                assert.ok(String(err.message).includes(msg), `${typeof v}: marked message kept, got: ${err.message}`)
            }
        })

    })

    describe('① 開頭BOM: 檔案入口(WMd2html)', function() {

        let md = '# 第一章\n\n內文\n'

        it('檔案開頭有BOM者首行標題成為h1, 輸出與無BOM之檔逐字相同', async function() {
            let withBom = await runFile(Buffer.concat([BOM_BYTES, Buffer.from(md, 'utf8')]))
            let plain = await runFile(Buffer.from(md, 'utf8'))
            assert.strict.equal(h1s(withBom), 1)
            assert.strict.equal(withBom.includes('<p> #'), false)
            assert.strict.equal(withBom, plain)
        })

        it('只去開頭一個: 檔案開頭兩個BOM時, 結果與字串入口(兩個BOM)一致', async function() {
            let h = await runFile(Buffer.concat([BOM_BYTES, BOM_BYTES, Buffer.from('# x\n', 'utf8')]))
            assert.strict.equal(h1s(h), 0)
            assert.strict.equal(h.includes(BOM + '# x'), true)
            let s = (await md2html(BOM + BOM + '# x\n')).html
            assert.strict.equal(h1s(s), 0)
            assert.strict.equal(s.includes(BOM + '# x'), true)
        })

        it('檔案內文中與非開頭之BOM不動', async function() {
            let h = await runFile(Buffer.from('# a\n\n內' + BOM + '文\n' + BOM + '# b\n', 'utf8'))
            assert.strict.equal(h.includes('內' + BOM + '文'), true)
            assert.strict.equal(h.includes(BOM + '# b'), true)
            assert.strict.equal(h1s(h), 1)
        })

        it('兩入口一致: 帶BOM之檔與其內容之字串入口皆得首行h1', async function() {
            let h = await runFile(Buffer.concat([BOM_BYTES, Buffer.from(md, 'utf8')]))
            let s = await md2html(BOM + md)
            assert.strict.equal(h1s(h), h1s(s.html))
            assert.strict.equal(h1s(s.html), 1)
        })

    })

    describe('② fpOut於入口檢查(轉換之前)', function() {

        //過去之處置: 全部處理完才於writeFileSync失敗(TypeError或ENOENT等), 數字被當檔案代號(使用極大之數, 不會是已開啟之代號, 只得EBADF)
        let msgEmpty = 'invalid fpOut: must be a non-empty string'

        let invalid = [
            ['undefined', undefined, msgEmpty],
            ['null', null, msgEmpty],
            ['空字串', '', msgEmpty],
            ['數字(檔案代號)', 99999, msgEmpty],
            ['布林', true, msgEmpty],
            ['物件', {}, msgEmpty],
            ['陣列', ['x.html'], msgEmpty],
            ['函數', () => 'x.html', msgEmpty],
            ['Symbol', Symbol('x'), msgEmpty],
            ['bigint', 10n, msgEmpty],
            ['String物件', Object('x.html'), msgEmpty],
            ['含NUL', 'a\0b.html', 'invalid fpOut: must not contain a NUL character'],
            //以下三案之路徑皆落在本測試之暫存夾內(絕對路徑, 字串串接不經normalize): 即使檢查被拿掉而寫出, 亦不會寫到工作目錄
            ['尾端為路徑分隔字元', path.join(fdBase, 'dir') + path.sep, 'invalid fpOut: must be a file path'],
            ['最末段為..', fdBase + path.sep + '..', 'invalid fpOut: must be a file path'],
            ['最末段為.', fdBase + path.sep + '.', 'invalid fpOut: must be a file path'],
            ['相對之.', '.', 'invalid fpOut: must be a file path'],
        ]

        let tryRun = async (c, fpOut, opt = {}) => {
            let before = fs.readdirSync(c.fd).sort()
            let err = null
            let ret = null
            try {
                ret = await WMd2html(c.fpIn, fpOut, opt)
            }
            catch (e) {
                err = e
            }
            return { ret, err, same: JSON.stringify(fs.readdirSync(c.fd).sort()) === JSON.stringify(before) }
        }

        for (let [name, v, msg] of invalid) {
            it(`${name}: 以Error reject固定訊息, 不寫出任何檔`, async function() {
                let c = mk('# t\n\ntext\n')
                let r = await tryRun(c, v)
                assert.ok(r.ret === null, 'must not resolve')
                assert.ok(r.err instanceof Error, 'rejects an Error')
                assert.ok(r.err.message === msg, 'fixed message')
                assert.ok(r.same, 'no file written')
            })
        }

        it('訊息不含傳入之值', async function() {
            let c = mk('# t\n\ntext\n')
            let r = await tryRun(c, 'a\0secret-name.html')
            assert.ok(r.err instanceof Error && String(r.err.message).includes('secret-name') === false)
        })

        //規格: 入口檢查先於轉換 — md內有缺圖時, 無效之fpOut得fpOut之訊息(轉換先做則得缺圖之訊息)
        it('先於轉換: md含缺圖時無效之fpOut仍得fpOut之訊息(不讀圖、不做缺圖檢查)', async function() {
            let c = mk('![a](missing.png)\n')
            let ok = await tryRun(c, c.fpOut)
            assert.ok(String(ok.err && ok.err.message).includes('image file(s) do not exist'), 'valid fpOut reaches the image check')
            for (let v of [undefined, '', 99999]) {
                let r = await tryRun(c, v)
                assert.ok(r.err.message === msgEmpty, 'entry check first')
            }
        })

        //規格: 無效之fpOut不呼叫funProcFpOut(過去先轉換並呼叫之, 其回傳之路徑可使寫出成功)
        it('無效之fpOut不呼叫funProcFpOut, 不寫出其回傳之路徑', async function() {
            let c = mk('# t\n\ntext\n')
            let calls = 0
            let alt = path.join(c.fd, 'alt.html')
            let opt = {
                funProcFpOut: () => {
                    calls++
                    return alt
                },
            }
            for (let v of [undefined, null, '']) {
                let r = await tryRun(c, v, opt)
                assert.ok(r.err.message === msgEmpty)
            }
            assert.ok(calls === 0, 'funProcFpOut not called')
            assert.ok(fs.existsSync(alt) === false, 'alt not written')
        })

        it('有效之fpOut照常: 絕對路徑、相對路徑、含空白與中文之檔名, 另funProcFpOut仍可改寫輸出位置', async function() {
            let c = mk('# t\n\ntext\n')
            assert.strict.equal(await WMd2html(c.fpIn, c.fpOut, {}), 'ok')
            assert.strict.equal(fs.existsSync(c.fpOut), true)
            let rel = path.relative(process.cwd(), path.join(c.fd, '子 夾 out.html'))
            assert.strict.equal(await WMd2html(c.fpIn, rel, {}), 'ok')
            assert.strict.equal(fs.existsSync(path.resolve(rel)), true)
            let alt = path.join(c.fd, 'alt.html')
            let got = null
            let funProcFpOut = (m) => {
                got = m
                return alt
            }
            assert.strict.equal(await WMd2html(c.fpIn, c.fpOut, { funProcFpOut }), 'ok')
            assert.strict.equal(fs.existsSync(alt), true)
            assert.strict.equal(got.fpOut, c.fpOut)
        })

        it('fpIn不存在: 固定訊息不帶路徑(先於fpOut之檢查)', async function() {
            let c = mk('x')
            let fpNope = path.join(c.fd, 'nope.md')
            let err = null
            try {
                await WMd2html(fpNope, undefined, {})
            }
            catch (e) {
                err = e
            }
            assert.strict.equal(err instanceof Error, true)
            assert.strict.equal(err.message, 'fpIn does not exist')
        })

        it('fpIn非字串: 同為固定訊息', async function() {
            let c = mk('x')
            for (let v of [undefined, null, 1, {}, []]) {
                let err = null
                try {
                    await WMd2html(v, c.fpOut, {})
                }
                catch (e) {
                    err = e
                }
                assert.strict.equal(err instanceof Error, true)
                assert.strict.equal(err.message, 'fpIn does not exist')
                assert.strict.equal(fs.existsSync(c.fpOut), false)
            }
        })

    })

})
