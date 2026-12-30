import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { JSDOM } from 'jsdom'
import WMd2html from '../src/WMd2html.mjs'


//opt.imgFdLimit(限定輸出中可載入資源之來源), 規格:
//  未給(undefined, null)不限, 行為與輸出不變; 給了而非字串或trim後為空即reject(固定訊息, 不含值); opt本身非一般物件(陣列, 類別實例, 原始值, 函數)者一律reject
//  給了有效字串(path.resolve後為限定夾): <img>之src(md語法圖與原始<img>)須為限定夾內之本機檔(實體位置判定, 限定夾本身不算)或data: URL; 空值與錨點(#)無外部存取, 維持原樣
//  輸出中其餘可載入資源之參照(srcset, poster, src, background, href/xlink:href, style屬性, <style>內容與SVG呈現屬性之url()等)只收data:與錨點
//  須使用者動作者(a, area, MathML之href, form action)與不載入者(cite, usemap)不在內
//  其他(跳出限定夾, UNC, 其他磁碟, 通訊協定, 協定相對)一律reject; 於讀取任何圖檔之前, 先於缺圖檢查; 訊息固定且只含處數
describe('unit-imgFdLimit 限定圖片來源資料夾(opt.imgFdLimit)', function() {

    let fdBase = path.resolve('./test/_tmp/unit-imgFdLimit')
    let isWin = process.platform === 'win32'

    //1x1 PNG
    let png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
    let dataUrl = `data:image/png;base64,${png1.toString('base64')}`

    let msgOpt = 'invalid opt.imgFdLimit: must be a non-empty string'
    let msgBlank = 'invalid opt.imgFdLimit: must be a non-blank string'
    let msgNul = 'invalid opt.imgFdLimit: must not contain a NUL character'
    let msgNo = (n) => `${n} resource reference(s) are not allowed by opt.imgFdLimit`

    let put = (fp) => {
        fs.mkdirSync(path.dirname(fp), { recursive: true })
        fs.writeFileSync(fp, png1)
        return fp
    }

    //各案資料夾: fd/job為作業夾(限定夾), 夾內有in.png與'子 夾/圖 c.png'; fd/outside/secret.png與fd/job-evil/x.png(名稱以限定夾名起首之鄰夾)為夾外之檔
    let mk = (name) => {
        let fd = path.join(fdBase, name)
        fs.rmSync(fd, { recursive: true, force: true })
        let job = path.join(fd, 'job')
        let c = {
            fd,
            job,
            secret: put(path.join(fd, 'outside', 'secret.png')),
            inPng: put(path.join(job, 'in.png')),
        }
        put(path.join(job, '子 夾', '圖 c.png'))
        put(path.join(fd, 'job-evil', 'x.png'))
        return c
    }

    //轉換, md寫於作業夾, 輸出寫於案資料夾; 回傳{html, msg, outExists}, reject時msg為訊息
    let run = async (c, md, opt) => {
        let fpIn = path.join(c.job, 'in.md')
        let fpOut = path.join(c.fd, 'out.html')
        fs.rmSync(fpOut, { force: true })
        fs.writeFileSync(fpIn, md, 'utf8')
        let msg = null
        try {
            await WMd2html(fpIn, fpOut, opt)
        }
        catch (err) {
            msg = String(err && err.message !== undefined ? err.message : err)
        }
        let outExists = fs.existsSync(fpOut)
        return { msg, outExists, html: outExists ? fs.readFileSync(fpOut, 'utf8') : null }
    }

    //須成功
    let ok = async (c, md, opt) => {
        let r = await run(c, md, opt)
        assert.strict.equal(r.msg, null)
        return r.html
    }

    //須reject且訊息完全相符(固定詞彙, 不含路徑或網址), 不寫出輸出檔
    let no = async (c, md, opt, msg) => {
        let r = await run(c, md, opt)
        assert.strict.equal(r.msg, msg)
        assert.strict.equal(r.outExists, false)
    }

    //攔截同步fs呼叫: 記錄(函數, 路徑); UNC/裝置命名空間(兩個分隔字元起首)與blocked所指之路徑直接拋錯, 不觸及檔案系統(不連網路分享)
    let spyFs = async (blocked, fun) => {
        let calls = []
        let names = ['statSync', 'lstatSync', 'existsSync', 'accessSync', 'openSync', 'readFileSync', 'readdirSync', 'realpathSync']
        let saved = {}
        let wrap = (n, f) => function(p, ...args) {
            if (typeof p === 'string') {
                let isBlocked = /^[\\/]{2}/.test(p) || blocked(p)
                calls.push({ n, p, isBlocked })
                if (isBlocked) {
                    throw Object.assign(new Error('test guard: access blocked'), { code: 'EACCES' })
                }
            }
            return f.call(this, p, ...args)
        }
        for (let n of names) {
            saved[n] = fs[n]
            fs[n] = wrap(n, saved[n])
        }
        fs.realpathSync.native = wrap('realpathSync.native', saved.realpathSync.native)
        try {
            let r = await fun()
            return { r, calls }
        }
        finally {
            for (let n of names) {
                fs[n] = saved[n]
            }
        }
    }

    let modes = [false, true]

    before(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
        fs.mkdirSync(fdBase, { recursive: true })
    })

    after(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
    })

    describe('選項值之檢查', function() {

        //規格: 給了而非字串, 或trim後為空 → reject, 固定訊息, 不含值
        it('非字串或空字串者reject固定訊息, 不寫出輸出檔', async function() {
            let c = mk('bad-value')
            let bads = [0, 1, NaN, true, false, '', {}, [], [c.job], { fd: c.job }, () => c.job, Object(c.job), Symbol('x'), 10n]
            for (let v of bads) {
                let r = await run(c, '![a](in.png)', { imgFdLimit: v })
                assert.ok(r.msg === msgOpt, `msg for ${typeof v}`)
                assert.ok(r.outExists === false, `no output for ${typeof v}`)
            }
        })

        //規格(經wsemi getOptReader之rd.strictPath, nonBlank): 純空白(trim後為空)reject, 訊息為non-blank(過去與空字串同為non-empty)
        it('純空白字串reject固定訊息(non-blank), 不寫出輸出檔', async function() {
            let c = mk('bad-blank')
            for (let v of ['   ', '\t\r\n', String.fromCharCode(0x3000), String.fromCharCode(0xA0) + ' ']) { //全形空白與不換行空白以碼點建構, 避免原始碼出現隱形字元
                let r = await run(c, '![a](in.png)', { imgFdLimit: v })
                assert.ok(r.msg === msgBlank, `msg for ${JSON.stringify(v)}`)
                assert.ok(r.outExists === false, `no output for ${JSON.stringify(v)}`)
            }
        })

        //規格(收緊, 經rd.strictPath): 含NUL之路徑reject固定訊息(不含值); 過去不檢查, 於其後之fs呼叫才拋出含路徑之原生錯誤
        it('含NUL字元之路徑reject固定訊息(不含值), 不寫出輸出檔', async function() {
            let c = mk('bad-nul')
            for (let v of [`${c.job}\0x`, '\0', `a\0${c.job}`]) {
                let r = await run(c, '![a](in.png)', { imgFdLimit: v })
                assert.ok(r.msg === msgNul, `msg for ${JSON.stringify(v).length}`)
                assert.ok(r.outExists === false, 'no output')
            }
        })

        //前後有空白但trim後非空之路徑照舊收下(經path.resolve; 不trim): 回歸護欄
        it('相對路徑與含空白之路徑照常收下', async function() {
            let c = mk('ok-forms')
            let rel = path.relative(process.cwd(), c.job)
            assert.ok((await run(c, '![a](in.png)', { imgFdLimit: rel })).msg === null)
            assert.ok((await run(c, '![a](in.png)', { imgFdLimit: c.job })).msg === null)
        })

        //規格: 讀取即拋錯之鍵亦為無效(不外洩原錯誤)
        it('讀取imgFdLimit即拋錯者reject固定訊息', async function() {
            let c = mk('bad-getter')
            let opt = {
                get imgFdLimit() {
                    throw new Error(`secret ${c.job}`)
                },
            }
            await no(c, '![a](in.png)', opt, msgOpt)
        })

        //資料範圍之選項不得因opt不是一般物件而靜默不套用: 非一般物件之opt不論是否帶imgFdLimit一律reject(只接受一般物件或未給)
        it('非一般物件之opt不論是否帶imgFdLimit一律reject', async function() {
            let c = mk('bad-opt')
            class Opt {
                constructor(o) {
                    Object.assign(this, o)
                }
            }
            let msg = 'invalid opt: must be a readable object'
            let bads = [
                new Opt({ imgFdLimit: c.job }),
                new Opt({ imgConvertToBase64: false }),
                new Opt({ imgConvertToBase64: false, imgFdLimit: null }),
                Object.assign([], { imgFdLimit: c.job }),
                [],
                new Map(),
                'x',
                1,
                true,
                () => 1,
            ]
            for (let v of bads) {
                let r = await run(c, '![a](in.png)', v)
                assert.ok(r.msg === msg, `msg for ${Object.prototype.toString.call(v)}`)
                assert.ok(r.outExists === false, `no output for ${Object.prototype.toString.call(v)}`)
            }
        })

        //未給opt(undefined, null)與一般物件照常
        it('opt未給(undefined, null)與一般物件照常', async function() {
            let c = mk('plain-opt')
            let h = await ok(c, '![a](in.png)', {})
            assert.strict.equal(await ok(c, '![a](in.png)', undefined), h)
            assert.strict.equal(await ok(c, '![a](in.png)', null), h)
        })

    })

    describe('未給imgFdLimit', function() {

        //規格: 未給(undefined, null)不限, 維持現行行為(逐位元相同之輸出)
        for (let b64 of modes) {
            it(`imgConvertToBase64=${b64}: undefined, null與未帶之輸出相同, 夾外圖與網址照舊`, async function() {
                let c = mk(`unset-${b64}`)
                let md = [
                    '![a](../outside/secret.png)',
                    '',
                    '<img src="https://probe.invalid/x.png"><img src="//probe.invalid/y.png">',
                    '',
                    '<image src="https://probe.invalid/z.png">',
                    '',
                    'a <textarea>![x](in.png)</textarea> b',
                ].join('\n')
                let h = await ok(c, md, { imgConvertToBase64: b64 })
                assert.strict.equal(await ok(c, md, { imgConvertToBase64: b64, imgFdLimit: undefined }), h)
                assert.strict.equal(await ok(c, md, { imgConvertToBase64: b64, imgFdLimit: null }), h)
                assert.strict.equal(h.includes('https://probe.invalid/z.png'), true)
            })
        }

    })

    describe('給了imgFdLimit: 允許之引用, 輸出與未給時逐字相同', function() {

        let same = async (c, md, b64, imgFdLimit = c.job) => {
            let h = await ok(c, md, { imgConvertToBase64: b64 })
            assert.strict.equal(await ok(c, md, { imgConvertToBase64: b64, imgFdLimit }), h)
            return h
        }

        let mdIn = (c) => [
            '![a](in.png) ![b](./in.png) ![c](<子 夾/圖 c.png>) ![d](<子 夾/../in.png>)',
            '',
            `![e](<${c.inPng.replaceAll('\\', '/')}>)`,
            '',
            `<img src="in.png"><img src='子 夾/圖 c.png'><img src=in.png>`,
            '',
            `<img src="${c.inPng}">`,
            '',
            `![f](${dataUrl}) <img src="${dataUrl}"> <img src="DATA:image/png;base64,AAAA">`,
            '',
            'a <textarea>![x](in.png)</textarea> b',
        ].join('\n')

        for (let b64 of modes) {

            //規格①②: 限定夾內之本機檔(相對, ./, 子夾中文空白, 絕對, 繞回夾內之..)與data: URL
            it(`imgConvertToBase64=${b64}: 夾內之本機圖與data:`, async function() {
                let c = mk(`allow-${b64}`)
                let h = await same(c, mdIn(c), b64)
                assert.strict.equal(h.includes('wmd2htmlimg'), false)
            })

            //規格: 空值與只有錨點(#…)者無外部存取, 維持原樣
            it(`imgConvertToBase64=${b64}: 空值與錨點維持原樣`, async function() {
                let c = mk(`empty-${b64}`)
                let h = await same(c, '![a]() ![b](#x) <img src=""> <img src="#y"> <img src> <img alt="z">\n\n<image src=""><image src="#z">', b64)
                assert.strict.equal(h.includes('src="#y"'), true)
            })

            //解析器將<image>改為<img>, 原始碼掃描不登記; data:仍屬允許
            it(`imgConvertToBase64=${b64}: <image>之data: URL允許`, async function() {
                let c = mk(`image-data-${b64}`)
                let h = await same(c, `<image src="${dataUrl}">\n\n<image src="DATA:image/png;base64,AAAA">`, b64)
                assert.strict.equal(h.includes(`<img src="${dataUrl}">`), true)
            })

        }

        //規格: path.resolve後為限定夾(相對路徑依工作目錄, 尾端分隔字元不計); 限定夾之上層亦可
        it('限定夾給相對路徑, 帶尾端分隔字元或上層資料夾', async function() {
            let c = mk('allow-rel')
            let md = mdIn(c)
            await same(c, md, false, path.relative(process.cwd(), c.job))
            await same(c, md, false, `${c.job}${path.sep}`)
            await same(c, md, false, c.fd)
        })

        //只檢查md轉出之內容; htmlTemp由呼叫端提供, 不在檢查範圍
        it('htmlTemp內之遠端<img>不受限', async function() {
            let c = mk('allow-temp')
            let htmlTemp = '<html><body><img src="https://probe.invalid/logo.png">{html}</body></html>'
            let h = await ok(c, '![a](in.png)', { imgFdLimit: c.job, htmlTemp, imgConvertToBase64: false })
            assert.strict.equal(h.includes('src="https://probe.invalid/logo.png"'), true)
        })

        //只檢查清洗後仍出現在輸出中之引用
        it('清洗後不在輸出中之引用不檢查', async function() {
            let c = mk('allow-removed')
            let md = '<iframe><img src="https://probe.invalid/a.png"></iframe>\n\n<noscript><img src="../outside/secret.png"></noscript>\n\n<!-- <img src="https://probe.invalid/b.png"> -->\n\n<style>@import "https://probe.invalid/s.css";</style>\n\n<object data="https://probe.invalid/o"></object><link rel="stylesheet" href="https://probe.invalid/l.css">\n\n<svg><use href="https://probe.invalid/u.svg#a"/><use xlink:href="https://probe.invalid/v.svg#a"/></svg>'
            let h = await ok(c, md, { imgFdLimit: c.job })
            assert.strict.equal(h.includes('probe.invalid'), false)
            assert.strict.equal(h.includes('data:'), false)
        })

    })

    describe('給了imgFdLimit: 拒絕之引用', function() {

        let forms = [
            ['md之..跳出', () => '![a](../outside/secret.png)'],
            ['原始img雙引號之..', () => '<img src="../outside/secret.png">'],
            ['原始img單引號之..', () => `<img src='../outside/secret.png'>`],
            ['原始img無引號之..', () => '<img src=../outside/secret.png>'],
            ['夾內路徑之..繞出', () => '![a](<子 夾/../../outside/secret.png>)'],
            ['md絕對路徑', (c) => `![a](<${c.secret.replaceAll('\\', '/')}>)`],
            ['原始img絕對路徑', (c) => `<img src="${c.secret}">`],
            ['名稱以限定夾名起首之鄰夾', () => '![a](../job-evil/x.png)'],
            ['限定夾本身', () => '![a](.)'],
            ['限定夾之上層', () => '![a](..)'],
            ['夾外不存在之檔', () => '![a](../nothing/n.png)'],
            ['http', () => '![a](http://probe.invalid/x.png)'],
            ['https之原始img', () => '<img src="https://probe.invalid/x.png">'],
            ['大寫HTTPS', () => '<img src="HTTPS://probe.invalid/x.png">'],
            ['md之file:', () => '![a](file:///C:/probe/x.png)'],
            ['原始img之file:', () => '<img src="file:///C:/probe/x.png">'],
            ['ftp', () => '![a](ftp://probe.invalid/x.png)'],
            ['javascript:', () => '<img src="javascript:alert(1)">'],
            ['md協定相對', () => '![a](//probe.invalid/x.png)'],
            ['原始img協定相對', () => '<img src="//probe.invalid/x.png">'],
        ]

        for (let b64 of modes) {
            for (let [name, md] of forms) {
                //規格: 其他src(跳出限定夾之絕對路徑或.., 通訊協定, 協定相對)皆reject; 限定夾本身不算
                it(`imgConvertToBase64=${b64}: ${name}`, async function() {
                    let c = mk(`deny-${b64}`)
                    await no(c, md(c), { imgFdLimit: c.job, imgConvertToBase64: b64 }, msgNo(1))
                })
            }
        }

        //md語法圖各所在區塊(參照式, 註腳, 表格, 標題, 清單, 引用, 連結內), 共7處
        let blocks = (p) => [
            '![r][ref]',
            '',
            `[ref]: ${p}`,
            '',
            '文字[^1]',
            '',
            `[^1]: ![f](${p})`,
            '',
            '| h |',
            '| --- |',
            `| ![t](${p}) |`,
            '',
            `## ![hd](${p})`,
            '',
            `- ![li](${p})`,
            '',
            `> ![q](${p})`,
            '',
            `[![ln](${p})](https://probe.invalid/)`,
        ].join('\n')

        //規格: 輸出中每一處圖片引用皆須判定, 不論所在之區塊; 夾內者允許且輸出與未給時相同
        for (let b64 of modes) {
            it(`imgConvertToBase64=${b64}: 各區塊內之md圖逐處判定`, async function() {
                let c = mk(`blocks-${b64}`)
                await no(c, blocks('../outside/secret.png'), { imgFdLimit: c.job, imgConvertToBase64: b64 }, msgNo(7))
                let md = blocks('in.png')
                let h = await ok(c, md, { imgConvertToBase64: b64 })
                assert.strict.equal(await ok(c, md, { imgConvertToBase64: b64, imgFdLimit: c.job }), h)
                let { window } = new JSDOM(h)
                assert.strict.equal(window.document.querySelectorAll('img').length, 7) //前提: 7處皆確實成為圖
                window.close()
            })
        }

        //規格: UNC與\\…皆reject; 以字串判定, 不存取該路徑(不連網路分享)
        let uncs = [
            ['md之UNC', String.raw`![a](\\\\wmd2html.invalid\\share\\x.png)`],
            ['原始img之UNC', String.raw`<img src="\\wmd2html.invalid\share\x.png">`],
            ['混用分隔字元\\/', String.raw`<img src="\/wmd2html.invalid/share/x.png">`],
            ['混用分隔字元/\\', String.raw`<img src="/\wmd2html.invalid\share\x.png">`],
            ['裝置命名空間之具名管道', String.raw`<img src="\\.\pipe\wmd2html-none">`],
        ]
        for (let b64 of modes) {
            for (let [name, md] of uncs) {
                it(`imgConvertToBase64=${b64}: ${name}, 不存取該路徑`, async function() {
                    let c = mk(`unc-${b64}`)
                    let { calls } = await spyFs(() => false, () => no(c, md, { imgFdLimit: c.job, imgConvertToBase64: b64 }, msgNo(1)))
                    assert.strict.deepEqual(calls.filter((v) => v.isBlocked), [])
                })
            }
        }

        //規格: 其他磁碟reject; 以字串判定, 不存取該磁碟
        it('其他磁碟(不存取該磁碟)', async function() {
            if (!isWin) {
                this.skip()
            }
            let c = mk('drive')
            let letter = ['Q', 'R', 'S', 'T', 'U', 'V', 'W'].find((d) => d !== fdBase[0].toUpperCase() && !fs.existsSync(`${d}:\\`))
            let blocked = (p) => p.toUpperCase().startsWith(`${letter}:`)
            for (let md of [`![a](${letter}:/x.png)`, `<img src="${letter}:\\x.png">`, `<img src="${letter}:x.png">`]) {
                let { calls } = await spyFs(blocked, () => no(c, md, { imgFdLimit: c.job }, msgNo(1)))
                assert.strict.deepEqual(calls.filter((v) => v.isBlocked), [])
            }
        })

        //\\?\前綴屬\\…之寫法, 即使指向夾內亦reject
        it('\\\\?\\前綴之夾內路徑', async function() {
            if (!isWin) {
                this.skip()
            }
            let c = mk('long-prefix')
            await no(c, `<img src="\\\\?\\${c.inPng}">`, { imgFdLimit: c.job }, msgNo(1))
        })

        //解析後之絕對路徑以Windows單一反斜線起首(目前磁碟之根)而在夾外
        it('目前磁碟之根起算之路徑', async function() {
            let c = mk('drive-root')
            await no(c, '![a](/wmd2html-none/x.png)', { imgFdLimit: c.job }, msgNo(1))
        })

    })

    describe('給了imgFdLimit: 原始碼掃描不到而仍進入輸出之引用(以輸出DOM檢查)', function() {

        let U = 'https://probe.invalid/x.png'
        let forms = [
            ['<image>標籤(解析器改為<img>)之網址', `<image src="${U}">`],
            ['<image>標籤之夾外相對路徑', '<div><image src="../outside/secret.png"></div>'],
            //未經登記之相對路徑維持原值而不改寫, 使用端依輸出檔位置解析, 無從保證在限定夾內
            ['<image>標籤之夾內相對路徑(未登記)', '<image src="in.png">'],
            //此畸形寫法使該<img>同時帶有src與href兩個參照, 逐屬性計2處
            ['<kbd>後未轉義之文字', `a <kbd><img src=${U}?a=1></kbd> b`, 2],
            ['<code>後未轉義之文字', `a <code><img src=${U}?a=1></code> b`, 2],
            ['空註解<!-->之後', `<!--><img src="${U}">-->`],
            ['--!>結束之註解之後', `<!-- a --!><img src="${U}">-->`],
            ['<template>內容', `<div><template><image src="${U}"></template></div>`],
            ['巢狀<template>內容', `<div><template><template><image src="${U}"></template></template></div>`],
            ['宣告式shadow root之<template>', `<div><template shadowrootmode="open"><image src="${U}"></template></div>`],
            ['以實體寫成之佔位符', '<image src="&#119;md2htmlimg7">'],
        ]

        for (let b64 of modes) {
            for (let [name, md, n = 1] of forms) {
                it(`imgConvertToBase64=${b64}: ${name}`, async function() {
                    let c = mk(`bypass-${b64}`)
                    await no(c, md, { imgFdLimit: c.job, imgConvertToBase64: b64 }, msgNo(n))
                })
            }
        }

        //佔位符落於RCDATA元素之文字時, 寫入階段仍會讀取該檔並寫入輸出, 故一併判定
        let texts = [
            ['行內<textarea>內之md圖', 'a <textarea>![x](../outside/secret.png)</textarea> b'],
            ['區塊<textarea>內之原始img', '<textarea><img src="../outside/secret.png"></textarea>'],
            ['<title>元素內之md圖', 'a <title>![x](../outside/secret.png)</title> b'],
            ['<textarea>內之網址', 'a <textarea>![x](https://probe.invalid/x.png)</textarea> b'],
        ]
        for (let b64 of modes) {
            for (let [name, md] of texts) {
                it(`imgConvertToBase64=${b64}: ${name}`, async function() {
                    let c = mk(`text-${b64}`)
                    await no(c, md, { imgFdLimit: c.job, imgConvertToBase64: b64 }, msgNo(1))
                })
            }
        }

    })

    describe('給了imgFdLimit: <img>之src以外可載入資源之參照', function() {

        let U = 'https://probe.invalid/x'
        let css = (v) => `<div style="${v}">x</div>`

        //[參照類別, md] 每例恰一處不允許
        let forms = [
            ['img之srcset', `<img src="in.png" srcset="${U}.png 2x">`],
            //data:起首之srcset清洗時即整個移除, 故以#起首之首候選使屬性留在輸出
            ['img之srcset第二個候選', '<img src="in.png" srcset="#a 1x, ../outside/secret.png 2x">'],
            ['img之srcset前一候選帶尾端逗號', `<img src="in.png" srcset="#a,, ${U}.png">`],
            ['img之srcset描述子帶括號後之候選', `<img src="in.png" srcset="#a (a, b) 1x, ${U}.png 2x">`],
            //HTML之srcset解析: 括號不巢狀, 第一個)即離開括號, 其後之逗號分隔下一候選
            ['img之srcset描述子兩個(後之候選', `<img src="in.png" srcset="#a ((), ${U}.png 2x">`],
            ['picture內source之srcset', `<picture><source srcset="${U}.png"><img src="in.png"></picture>`],
            ['video之poster', `<video poster="${U}.png"></video>`],
            ['video之src', `<video src="${U}.mp4"></video>`],
            ['audio之src', `<audio src="${U}.mp3"></audio>`],
            ['video內source之src', `<video><source src="${U}.mp4"></video>`],
            ['video內track之src', `<video><track src="${U}.vtt"></video>`],
            ['input之src', `<input type="image" src="${U}.png">`],
            ['mglyph之src', `<math><mglyph src="${U}.png"></mglyph></math>`],
            ['svg image之href', `<svg><image href="${U}.png"/></svg>`],
            ['svg image之xlink:href', `<svg><image xlink:href="${U}.png"/></svg>`],
            ['svg image之夾內相對路徑', '<svg><image href="in.png"/></svg>'],
            ['svg feImage之href', `<svg><filter><feImage href="${U}.png"/></filter></svg>`],
            ['svg feImage之xlink:href', `<svg><filter><feImage xlink:href="${U}.png"/></filter></svg>`],
            ['svg pattern之href', `<svg><pattern href="${U}.svg#p"></pattern></svg>`],
            ['svg textPath之href', `<svg><text><textPath href="${U}.svg#a">t</textPath></text></svg>`],
            ['非超連結元素之href', `<div href="${U}">x</div>`],
            ['td之background', `<table><tr><td background="${U}.png">x</td></tr></table>`],
            ['div之background', `<div background="${U}.png">x</div>`],
            ['style之url()', css(`background:url(${U}.png)`)],
            ['style之url()帶引號與空白', css(`background-image:url( '${U}.png' )`)],
            ['style之大寫URL(', css(`background:URL(${U}.png)`)],
            ['style之第二個url()', css(`background:url(#a), url(${U}.png)`)],
            ['style以CSS跳脫寫url', css(`background:\\75\\72\\6c(${U}.png)`)],
            ['style以帶終止空白之CSS跳脫', css(`background:\\75 \\72 \\6C (${U}.png)`)],
            ['style以六位CSS跳脫', css(`background:\\000075rl(${U}.png)`)],
            ['style以單字元CSS跳脫', css(`background:u\\rl(${U}.png)`)],
            ['style以CRLF終止之CSS跳脫', css(`background:\\75&#13;&#10;rl(${U}.png)`)],
            ['style之image-set()', css(`background-image:image-set('${U}.png' 1x)`)],
            ['style之-webkit-image-set()', css(`background-image:-webkit-image-set('${U}.png' 1x)`)],
            ['style之image()', css(`background-image:image('${U}.png')`)],
            ['style之cross-fade()', css(`background-image:cross-fade('${U}.png', 'in.png', 50%)`)],
            ['style之src()', css(`background-image:src('${U}.png')`)],
            ['style之progid:濾鏡', css(`filter:progid:DXImageTransform.Microsoft.AlphaImageLoader(src='${U}.png')`)],
            //CSS之空白僅tab, LF, FF, CR與半形空格: 其他空白為位址之一部分, 其後之data:不使位址成為data:(解析為相對路徑)
            ['style之url()前為不換行空白實體', css('background:url(&nbsp;data:/../outside/secret.png)')],
            ['style之url()前為全形空白', css('background:url(\u{3000}data:/../outside/secret.png)')],
            ['style之url()前為CSS跳脫之不換行空白', css('background:url(\\a0 data:/../outside/secret.png)')],
            ['style之url()前為超界CSS跳脫', css('background:url(\\110000 data:/../outside/secret.png)')],
            ['style之url()引號內前導不換行空白', css('background:url(\'&nbsp;data:/../outside/secret.png\')')],
            //引號內之)與跳脫出之引號, )不是url()之語法字元
            ['style之url()引號內以)起首', css('background:url(\' )/../outside/secret.png\')')],
            ['style之url()引號內以跳脫引號起首', css('background:url(\'\\\')/../outside/secret.png\')')],
            ['style之url()引號內以十六進位跳脫引號起首', css('background:url(\'\\27 )/../outside/secret.png\')')],
            ['style之url()無引號而以跳脫引號起首', css('background:url(\\\'data:/../outside/secret.png)')],
            ['style之url()無引號而以跳脫右括號起首', css('background:url(\\)/../outside/secret.png)')],
            ['style之url()無引號而以十六進位跳脫右括號起首', css('background:url(\\29 /../outside/secret.png)')],
            ['<template>內容之style', `<div><template>${css(`background:url(${U}.png)`)}</template></div>`],
            ['表格標記data-style-td複製至儲存格之style', `<div data-for="tab" data-style-td="background:url(${U}.png)"></div>\n\n| h |\n| --- |\n| c |`],
            ...['fill', 'stroke', 'filter', 'clip-path', 'mask', 'marker-start', 'marker-mid', 'marker-end', 'color-profile'].map((a) => [`svg呈現屬性${a}`, `<svg><rect ${a}="url(${U}.svg#g)"/></svg>`]),
            ['svg animateColor之values', `<svg><animateColor attributeName="fill" values="url(${U}.svg#g)"/></svg>`],
            ['svg animateColor之by', `<svg><animateColor attributeName="fill" by="url(${U}.svg#g)"/></svg>`],
        ]

        //規格: 上列各參照非data:或錨點者reject, 每處計一
        for (let [name, md] of forms) {
            it(name, async function() {
                let c = mk('res-deny')
                await no(c, md, { imgFdLimit: c.job }, msgNo(1))
            })
        }

        //規格: 兩種imgConvertToBase64模式皆同
        it('imgConvertToBase64=false亦同', async function() {
            let c = mk('res-deny-nob64')
            await no(c, `<video poster="${U}.png"></video>`, { imgFdLimit: c.job, imgConvertToBase64: false }, msgNo(1))
        })

        //規格: 處數逐處計, 計入同一則訊息(含<img>之src)
        it('各類參照合計處數', async function() {
            let c = mk('res-count')
            let md = [
                '![a](../outside/secret.png)',
                `<img src="in.png" srcset="${U}.png">`,
                `<video src="${U}.mp4" poster="${U}.png"></video>`,
                css(`background:url(${U}.png)`),
                `<svg><image href="${U}.png"/></svg>`,
            ].join('\n\n')
            await no(c, md, { imgFdLimit: c.job }, msgNo(6))
        })

        //規格: data:與只有錨點(#…)者允許, 且輸出與未給時逐字相同
        it('data:與錨點之各參照允許, 輸出與未給時相同', async function() {
            let c = mk('res-allow')
            let md = [
                //描述子內之逗號不分隔候選, 位址內之逗號屬位址
                '<img src="in.png" srcset="#a (x, y) 1x, data:image/png;base64,BBBB 2x">',
                '<img src="in.png" srcset="#a,,, data:image/png;base64,AAAA 2x, #x"><img src="in.png" srcset="">',
                `<video poster="${dataUrl}" src="data:video/mp4;base64,AAAA"></video><audio src="#a"></audio><audio src=""></audio>`,
                `<input type="image" src="${dataUrl}">`,
                `<svg><image href="${dataUrl}"/><image xlink:href="#x"/><rect fill="url(#g)" filter="url('#f')" mask="url( &quot;#m&quot; )" stroke="red"/></svg>`,
                '<div style="background:url(data:image/png;base64,AAAA)">x</div>',
                '<div style="background:url( \'data:image/png;base64,AAAA\' ); width:10px">x</div>',
                '<div style="background:url(); color:red">x</div>',
                '<div style="background:url(\' data:image/png;base64,AAAA\')">x</div>',
                '<div style=\'background:url("")\'>x</div>',
                '<div style="font-family:\\ffffff x; content:\'\\0 \'; background:url(#a)">x</div>',
                '<table><tr><td background="data:image/png;base64,AAAA">x</td></tr></table>',
                //只有分隔逗號之srcset無任何候選
                '<img src="in.png" srcset=" , ">',
                //CSS之空白可出現於url()之值前後; 空字串位址
                '<div style="background:url(&#9;&#10;&#13;&#12; data:image/png;base64,CCCC)">x</div>',
                '<div style="background:url( \' \' ); width:1px">x</div>',
            ].join('\n\n')
            let h = await ok(c, md, { imgConvertToBase64: false })
            assert.strict.equal(await ok(c, md, { imgConvertToBase64: false, imgFdLimit: c.job }), h)
            assert.strict.equal(h.includes('data:video/mp4;base64,AAAA'), true)
            assert.strict.equal(h.includes('url(#g)'), true)
            assert.strict.equal(h.includes('data:image/png;base64,AAAA 2x'), true) //前提: srcset確實留在輸出而經解析
            assert.strict.equal(h.includes('(x, y)'), true)
            assert.strict.equal(h.includes('srcset=","'), true) //前提: 只有分隔逗號之srcset留在輸出
            assert.strict.equal(h.includes('base64,CCCC'), true)
        })

        //規格: 通過檢查之內容, 其後之字串取代(<li>加上style)不得使屬性值內之文字成為未經檢查之元素; 前提為序列化器逸出屬性值內之<
        it('屬性值內之<li>後接<img>不成為元素', async function() {
            let c = mk('res-li-attr')
            let h = await ok(c, `<div title='<li><img src=${U}.png>'>t</div>`, { imgFdLimit: c.job })
            assert.strict.equal(h.includes('probe.invalid'), true) //前提: 該屬性值確實留在輸出
            let { window } = new JSDOM(h)
            assert.strict.equal(window.document.querySelectorAll('img').length, 0)
            window.close()
        })

        //規格: 須使用者動作之連結與不載入之屬性不在檢查範圍
        it('超連結, form action, cite與usemap不在檢查範圍', async function() {
            let c = mk('res-action')
            let md = [
                '[l](https://probe.invalid/a) <a href="https://probe.invalid/b">b</a>',
                '<img usemap="#m" src="in.png"><map name="m"><area shape="rect" coords="0,0,1,1" href="https://probe.invalid/c"></map>',
                '<form action="https://probe.invalid/d"><input type="text"></form>',
                '<blockquote cite="https://probe.invalid/e">q</blockquote>',
                '<svg><a href="https://probe.invalid/f"><text>t</text></a></svg>',
                '<svg><a xlink:href="https://probe.invalid/g"><text>t</text></a></svg>',
                '<math><mi href="https://probe.invalid/h">x</mi></math>',
            ].join('\n\n')
            let h = await ok(c, md, { imgConvertToBase64: false })
            assert.strict.equal(await ok(c, md, { imgConvertToBase64: false, imgFdLimit: c.job }), h)
            for (let k of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
                assert.strict.equal(h.includes(`https://probe.invalid/${k}`), true) //前提: 各網址確實留在輸出
            }
        })

        //規格: 套件自身之兩個樣式表(highlight.js, KaTeX)不計; 樣式類選項值不合格式者取預設(R-STYLEOPT-01), 無法經<style>寫入<link>, url()或@import
        it('套件自身之樣式表允許; 經樣式選項寫入<link>, url()或@import之值取預設', async function() {
            let c = mk('res-style')
            let h = await ok(c, '![a](in.png)', { imgFdLimit: c.job })
            assert.strict.equal(h.includes('<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/'), true)
            assert.strict.equal(h.includes('<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@'), true)
            let vs = [
                'left; background:url(https://probe.invalid/c.png)',
                'left}@import "https://probe.invalid/x.css";.y{',
                'left}</style><link rel="stylesheet" href="https://probe.invalid/x.css">',
            ]
            for (let v of vs) {
                assert.strict.equal(await ok(c, '![a](in.png)', { imgFdLimit: c.job, textAlignH6: v }), h)
            }
        })

        //規格: 未給imgFdLimit時上列參照照舊保留, 不reject
        it('未給imgFdLimit時照舊', async function() {
            let c = mk('res-unset')
            let h = await ok(c, forms.map(([, md]) => md).join('\n\n'), { imgConvertToBase64: false })
            for (let s of ['srcset=', 'poster=', 'background=', 'xlink:href=', 'image-set(', 'progid:']) {
                assert.strict.equal(h.includes(s), true)
            }
        })

    })

    describe('md圖之alt, title與網址內之標籤文字為屬性值, 不成為元素', function() {

        let U = 'https://probe.invalid/x.png'
        let md = [
            `![a](in.png '"><img src="${U}">')`,
            `![x"><img src="${U}">](in.png)`,
            `![a](#"><img/src=${U}>)`,
        ].join('\n\n')

        //規格: 不論是否給imgFdLimit皆逸出; 給了且全部引用合格者通過
        it('不給與給imgFdLimit皆只有原本之圖, 輸出相同', async function() {
            let c = mk('escape')
            let h = await ok(c, md, {})
            assert.strict.equal(await ok(c, md, { imgFdLimit: c.job }), h)
            let { window } = new JSDOM(h)
            let imgs = [...window.document.querySelectorAll('img')]
            assert.strict.equal(imgs.length, 3)
            assert.strict.equal(imgs.some((el) => el.getAttribute('src') === U), false)
            window.close()
        })

    })

    describe('給了imgFdLimit: 佔位符與屬性值之邊界', function() {

        //規格: 輸出中偽造之佔位符(編號恰等於已登記數)非已知之夾內檔, 一併計數
        it('偽造之佔位符編號恰等於已登記數者reject', async function() {
            let c = mk('forged-index')
            await no(c, '![ok](in.png)\n\n<image src="&#119;md2htmlimg1">', { imgFdLimit: c.job }, msgNo(1))
        })

        //規格: 輸出中除限定夾內之圖與data:外無其他圖片引用; 屬性值內之類標籤文字於其後之字串取代(模板, 腳註, 清單)後仍非元素
        it('屬性值內之類標籤文字於其後之字串取代後仍非元素', async function() {
            let c = mk('attr-text')
            let md = [
                '<a title="<li><img src=//probe.invalid/x.png>">t</a>',
                '![<li><img src=//probe.invalid/y.png>](in.png)',
                `<a title='<h2 id="footnote-label" class="sr-only">Footnotes</h2><img src=//probe.invalid/z.png>'>t</a>`,
            ].join('\n\n')
            let h = await ok(c, md, { imgFdLimit: c.job })
            let { window } = new JSDOM(h)
            let srcs = [...window.document.querySelectorAll('img')].map((el) => el.getAttribute('src'))
            window.close()
            assert.strict.equal(srcs.length, 1) //唯一之圖為md圖語法之in.png
            assert.strict.equal(srcs[0].startsWith('data:image/png;base64,'), true)
        })

    })

    //規格: 檢查以全部字串取代({title}, 腳註標題, 清單項)之後之最終內容為準, 其後只有佔位符之寫入
    describe('給了imgFdLimit: 以取代之後之最終內容為準', function() {

        //以指定之檔名轉換(檔名即{title}之值), 回傳{html, msg}
        let runAs = async (c, name, md, opt = {}) => {
            let fpIn = path.join(c.job, `${name}.md`)
            let fpOut = path.join(c.fd, 'out.html')
            fs.rmSync(fpOut, { force: true })
            fs.writeFileSync(fpIn, md, 'utf8')
            let msg = null
            try {
                await WMd2html(fpIn, fpOut, opt)
            }
            catch (err) {
                msg = err.message
            }
            return { msg, html: fs.existsSync(fpOut) ? fs.readFileSync(fpOut, 'utf8') : null }
        }

        it('md內之{title}以取代後之內容檢查, 不合者reject', async function() {
            let c = mk('title-no')
            let md = '<p style="background:{title}">t</p>'
            let h = (await runAs(c, 'url(in.png)', md)).html
            assert.strict.equal(h.includes('style="background:url(in.png)"'), true) //前提: 未給時之輸出含該參照
            assert.strict.deepEqual(await runAs(c, 'url(in.png)', md, { imgFdLimit: c.job }), { msg: msgNo(1), html: null })
        })

        it('md內之{title}取代後合於限制者允許, 輸出與未給時相同', async function() {
            let c = mk('title-ok')
            for (let [name, md] of [
                ['red', '<p style="background:{title}">t</p>\n\n![a](in.png)'],
                ['#a', '<img src="in.png" srcset="{title} 2x">'],
            ]) {
                let r = await runAs(c, name, md)
                assert.strict.equal(r.html.includes(`"${name === 'red' ? 'background:red' : '#a 2x'}"`), true) //前提: 取代後之值留在輸出
                assert.strict.deepEqual(await runAs(c, name, md, { imgFdLimit: c.job }), r)
            }
        })

        it('圖片引用內之{title}: 以取代後之路徑判定', async function() {
            let c = mk('title-img')
            for (let md of ['![a]({title}.png)', '<img src="{title}.png">']) {
                let r = await runAs(c, 'in', md)
                assert.strict.equal(r.html.includes('src="data:image/png;base64,'), true)
                assert.strict.deepEqual(await runAs(c, 'in', md, { imgFdLimit: c.job }), r)
            }
            for (let md of ['![a]({title}/outside/secret.png)', '<img src="{title}/outside/secret.png">', '![a]({title}/outside/none.png)']) {
                assert.strict.deepEqual(await runAs(c, '..', md, { imgFdLimit: c.job }), { msg: msgNo(1), html: null }, md)
            }
        })

        it('落在屬性值內之圖片引用: 以輸出之文字判定', async function() {
            let c = mk('attr-ref')

            //屬性值為pre加<img>字樣加post: 前者同一html區塊, 不登記為圖片; 後者跨越空白行, 其內之<img>自成html區塊而先登記為圖片, 合併後始落在屬性值內
            for (let [pre, post] of [['#a ', ''], ['#a\n\n', '\n\n<p>']]) {
                let mkMd = (attr, src) => `<div>\n<img x' ${attr}='${pre}<img src="${src}">${post}' >\n</div>`
                assert.strict.equal((await runAs(c, 'in', mkMd('srcset', 'a, #x'), { imgFdLimit: c.job })).msg, null)
                for (let ref of ['//probe.invalid/x.png', '../outside/secret.png']) {
                    assert.strict.deepEqual(await runAs(c, 'in', mkMd('srcset', `a, ${ref}`), { imgFdLimit: c.job }), { msg: msgNo(1), html: null })
                }

                //不載入資源之屬性: 各引用依所寫之文字留在輸出
                let refs = ['//probe.invalid/x.png', '../outside/secret.png', '//probe.invalid/y.png']
                let md = refs.map((ref) => mkMd('title', ref)).join('\n\n')
                for (let opt of [{}, { imgFdLimit: c.job }]) {
                    let { msg, html } = await runAs(c, 'in', md, opt)
                    assert.strict.equal(msg, null)
                    let titles = [...new JSDOM(html).window.document.querySelectorAll('img')].map((el) => el.getAttribute('title').replace(/\n/g, ''))
                    assert.strict.deepEqual(titles, refs.map((ref) => `${pre}<img src="${ref}">${post}`.replace(/\n/g, '')))
                }
            }
        })

        it('各取代只做一次: 檔名含{title}或{html}字面者照原樣, md與htmlTemp內皆同', async function() {
            let c = mk('title-once')
            let htmlTemp = '<html><head><title>{title}</title></head><body><ul><li>t</li></ul>{html}<hr>{html}</body></html>'
            for (let opt of [{ htmlTemp }, { htmlTemp, imgFdLimit: c.job }]) {
                let { html } = await runAs(c, 'a{title}{html}b', '本文 {title} 完\n\n- 項\n', opt)
                assert.strict.equal(html.includes('<title>a{title}{html}b</title>'), true)
                assert.strict.equal(html.split('<p>本文 a{title}{html}b 完</p>').length - 1, 2) //{html}有兩處, 皆填入
                assert.strict.equal(html.split('<li style="margin:7px 0;">').length - 1, 3)
                assert.strict.equal(html.includes('<li>'), false)
            }
        })

        it('檔名與圖片佔位符同形者不視為佔位符', async function() {
            let c = mk('title-ph')
            let md = '![a](in.png)\n\n<image src="{title}">'
            let { html } = await runAs(c, 'wmd2htmlimg0', md, { imgConvertToBase64: false })
            let { window } = new JSDOM(html)
            let srcs = [...window.document.querySelectorAll('img')].map((el) => el.getAttribute('src'))
            window.close()
            assert.strict.deepEqual(srcs, [c.inPng, 'wmd2htmlimg0'])
            assert.strict.equal((await runAs(c, 'wmd2htmlimg0', md, { imgFdLimit: c.job })).msg, msgNo(1))
        })

        it('md內與圖片佔位符同形之文字不視為佔位符', async function() {
            let c = mk('md-ph')
            let md = '![a](in.png)\n\n<video src="wmd2htmlimg0"></video>'
            let { html } = await runAs(c, 'in', md, { imgConvertToBase64: false })
            let { window } = new JSDOM(html)
            let srcs = [...window.document.querySelectorAll('img, video')].map((el) => el.getAttribute('src'))
            window.close()
            assert.strict.deepEqual(srcs, [c.inPng, 'wmd2htmlimg0'])
        })

    })

    describe('給了imgFdLimit: 時機與訊息', function() {

        //規格: 訊息固定, 只含處數(逐處計, 同一檔引用兩次計兩處)
        it('處數逐處計: 佔位符引用與僅見於DOM之引用合計', async function() {
            let c = mk('count')
            let md = [
                '![a](../outside/secret.png) ![b](../outside/secret.png) ![ok](in.png)',
                '',
                '<img src="https://probe.invalid/a.png">',
                '',
                '<image src="https://probe.invalid/b.png">',
            ].join('\n')
            await no(c, md, { imgFdLimit: c.job }, msgNo(4))
        })

        //規格: 先於缺圖檢查, 不使限定夾外之檔案是否存在可被探知
        it('先於缺圖檢查: 夾外檔存在與否訊息相同, 同時缺夾內圖亦同', async function() {
            let c = mk('before-missing')
            let opt = { imgFdLimit: c.job }
            await no(c, '![a](../outside/secret.png)', opt, msgNo(1))
            await no(c, '![a](../outside/nothing.png)', opt, msgNo(1))
            await no(c, '![m](missing.png)\n\n![a](../outside/secret.png)', opt, msgNo(1))
            await no(c, '![m](missing.png)\n\n![a](https://probe.invalid/x.png)', opt, msgNo(1))
        })

        //規格: reject於讀取任何圖檔之前
        for (let b64 of modes) {
            it(`imgConvertToBase64=${b64}: reject前不對任何圖檔做stat或讀取`, async function() {
                let c = mk(`before-read-${b64}`)
                let md = '![ok](in.png)\n\n![a](../outside/secret.png)'
                let { calls } = await spyFs(() => false, () => no(c, md, { imgFdLimit: c.job, imgConvertToBase64: b64 }, msgNo(1)))
                let reads = calls.filter((v) => v.p.toLowerCase().endsWith('.png') && ['statSync', 'lstatSync', 'openSync', 'readFileSync'].includes(v.n))
                assert.strict.deepEqual(reads, [])
            })
        }

        //規格: 檢查先於副作用(dspec V17), reject者不先發出未解析引用之警告; 通過者照常警告
        it('先於未解析引用之警告', async function() {
            let c = mk('before-warn')
            let calls = []
            let opt = { imgFdLimit: c.job, funLog: (msg, info) => calls.push(info.reason) }
            await no(c, '本文{甲}\n\n![a](../outside/secret.png)', opt, msgNo(1))
            assert.strict.deepEqual(calls, [])
            await ok(c, '本文{甲}\n\n![a](in.png)', opt)
            assert.strict.deepEqual(calls, ['unresolved'])
        })

        //夾內之缺圖照舊以缺圖訊息列出路徑
        it('夾內缺圖仍為缺圖錯誤', async function() {
            let c = mk('missing-in')
            let r = await run(c, '![m](missing.png)', { imgFdLimit: c.job })
            assert.strict.equal(r.msg, `1 image file(s) do not exist:\n${path.join(c.job, 'missing.png')}`)
            assert.strict.equal(r.outExists, false)
        })

    })

    describe('給了imgFdLimit: 以實體位置判定(junction或符號連結)', function() {

        let links = []

        //建立連結, 無法建立(如無權限)者略過該案
        let link = (ctx, target, fp) => {
            try {
                fs.symlinkSync(target, fp, 'junction')
            }
            catch (err) {
                console.log(`skip: can not create junction (${err.code})`)
                ctx.skip()
            }
            links.push(fp)
        }

        afterEach(function() {
            for (let fp of links.splice(0)) {
                fs.unlinkSync(fp) //只移除連結本身
                assert.strict.equal(fs.lstatSync(fp, { throwIfNoEntry: false }), undefined) //以lstat核對連結本身已不在(懸空連結之existsSync恆為false)
            }
        })

        //規格: 無從判定(懸空之junction或符號連結, 指向處不存在)者reject, 不當成缺圖
        it('夾內之懸空junction者reject, 非缺圖錯誤', async function() {
            let c = mk('jn-dangling')
            let gone = path.join(c.fd, 'gone')
            fs.mkdirSync(gone, { recursive: true })
            link(this, gone, path.join(c.job, 'jn'))
            fs.rmdirSync(gone)
            await no(c, '![a](jn/x.png)', { imgFdLimit: c.job }, msgNo(1))
        })

        //規格: 限定夾內之junction指向夾外者reject
        for (let b64 of modes) {
            it(`imgConvertToBase64=${b64}: 夾內junction指向夾外者reject`, async function() {
                let c = mk(`jn-out-${b64}`)
                link(this, path.dirname(c.secret), path.join(c.job, 'jn'))
                await no(c, '![a](jn/secret.png)', { imgFdLimit: c.job, imgConvertToBase64: b64 }, msgNo(1))
                assert.strict.equal(fs.existsSync(c.secret), true)
            })
        }

        //實體位置在限定夾內者允許: 經夾外之junction指入, 或限定夾本身以junction路徑給定
        it('經夾外junction指入夾內, 或限定夾以junction給定者允許', async function() {
            let c = mk('jn-in')
            let jnIn = path.join(c.fd, 'jn-to-job')
            link(this, c.job, jnIn)
            let md = '![a](../jn-to-job/in.png)'
            let h = await ok(c, md, { imgConvertToBase64: false })
            assert.strict.equal(await ok(c, md, { imgConvertToBase64: false, imgFdLimit: c.job }), h)
            let h2 = await ok(c, '![a](in.png)', { imgConvertToBase64: false })
            assert.strict.equal(await ok(c, '![a](in.png)', { imgConvertToBase64: false, imgFdLimit: jnIn }), h2)
        })

    })

})
