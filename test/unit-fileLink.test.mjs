import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import { JSDOM } from 'jsdom'
import WMd2html from '../src/WMd2html.mjs'


//輸入檔與圖片檔為符號連結(指向檔案)者, 規格:
//  fpIn與本機圖皆跟進連結: 連結指向一般檔案者照常轉換, 標題與相對路徑之基準為傳入之路徑(連結本身), 不是指向之檔
//  imgConvertToBase64=true內嵌指向之檔之內容; false寫入連結本身之絕對路徑
//  指向不存在之處, 或指向資料夾者, 視為檔案不存在
//  給了imgFdLimit者依實體位置判定(R-IMGFD-01)
describe('unit-fileLink 輸入檔與圖片檔為符號連結', function() {

    let fdBase = path.resolve('./test/_tmp/unit-fileLink')

    //1x1 PNG
    let png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

    before(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
        fs.mkdirSync(fdBase, { recursive: true })
    })

    after(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
    })

    //各案資料夾: job/in.png與job/in.md為一般檔案, real/src.png與real/src.md為夾外之檔
    let mk = (name) => {
        let fd = path.join(fdBase, name)
        let job = path.join(fd, 'job')
        let real = path.join(fd, 'real')
        fs.mkdirSync(job, { recursive: true })
        fs.mkdirSync(real, { recursive: true })
        fs.writeFileSync(path.join(job, 'in.png'), png1)
        fs.writeFileSync(path.join(real, 'src.png'), png1)
        return { fd, job, real, fpOut: path.join(fd, 'out.html') }
    }

    //使fp成為指向target之檔案連結後執行fun: 先建真的連結; 無權建立者(Windows一般帳號)以替身使fs對該路徑之反應同檔案連結(lstat得連結本身, stat、realpath與讀檔跟進)
    let withLink = async (fp, target, fun) => {
        let real = true
        try {
            fs.symlinkSync(target, fp, 'file')
        }
        catch (err) {
            real = false
        }
        let ori = { lstatSync: fs.lstatSync, statSync: fs.statSync, realpathSync: fs.realpathSync, readFileSync: fs.readFileSync }
        if (!real) {
            let to = (p) => (typeof p === 'string' && path.resolve(p) === fp ? target : p)
            let stLink = { size: 0, isFile: () => false, isDirectory: () => false, isSymbolicLink: () => true }
            fs.lstatSync = (p, ...a) => (to(p) !== p ? stLink : ori.lstatSync.call(fs, p, ...a))
            fs.statSync = (p, ...a) => ori.statSync.call(fs, to(p), ...a)
            fs.readFileSync = (p, ...a) => ori.readFileSync.call(fs, to(p), ...a)
            fs.realpathSync = (p, ...a) => ori.realpathSync.call(fs, to(p), ...a)
            fs.realpathSync.native = (p, ...a) => ori.realpathSync.native.call(fs, to(p), ...a)
        }
        try {
            assert.equal(fs.lstatSync(fp).isFile(), false) //前提: 本身不是一般檔案
            return await fun()
        }
        finally {
            Object.assign(fs, ori)
            fs.rmSync(fp, { force: true })
        }
    }

    let errOf = async (fpIn, fpOut, opt) => {
        try {
            await WMd2html(fpIn, fpOut, opt)
        }
        catch (err) {
            return err.message
        }
        assert.fail('should reject')
    }

    let srcsOf = (fpOut) => {
        let { window } = new JSDOM(fs.readFileSync(fpOut, 'utf8'))
        let r = [...window.document.querySelectorAll('img')].map((el) => el.getAttribute('src'))
        window.close()
        return r
    }

    it('fpIn為檔案連結: 轉換指向之檔, 標題與圖片相對路徑以連結本身為準', async function() {
        let c = mk('in')
        let fpIn = path.join(c.job, '連結.md')
        fs.writeFileSync(path.join(c.real, 'src.md'), '# 內文\n\n![a](in.png)\n', 'utf8')
        await withLink(fpIn, path.join(c.real, 'src.md'), () => WMd2html(fpIn, c.fpOut, { imgConvertToBase64: false }))
        let h = fs.readFileSync(c.fpOut, 'utf8')
        assert.equal(h.includes('內文</h1>'), true)
        assert.equal(h.includes('<title>連結</title>'), true)
        assert.deepEqual(srcsOf(c.fpOut), [path.join(c.job, 'in.png')])
    })

    for (let b64 of [false, true]) {

        it(`imgConvertToBase64=${b64}: 圖片檔為檔案連結者照常`, async function() {
            let c = mk(`img-${b64}`)
            let fpIn = path.join(c.job, 'in.md')
            let fpLink = path.join(c.job, 'ln.png')
            fs.writeFileSync(fpIn, '![a](ln.png)\n\n![b](in.png)\n', 'utf8')
            await withLink(fpLink, path.join(c.real, 'src.png'), () => WMd2html(fpIn, c.fpOut, { imgConvertToBase64: b64 }))
            let srcs = srcsOf(c.fpOut)
            if (b64) {
                assert.equal(srcs[0].startsWith('data:image/png;base64,'), true)
                assert.equal(srcs[0], srcs[1]) //兩檔內容相同
            }
            else {
                assert.deepEqual(srcs, [fpLink, path.join(c.job, 'in.png')])
            }
        })

        it(`imgConvertToBase64=${b64}: 給了imgFdLimit者依指向之位置, 夾內者照常, 夾外者reject`, async function() {
            let c = mk(`limit-${b64}`)
            let fpIn = path.join(c.job, 'in.md')
            let fpLink = path.join(c.job, 'ln.png')
            let opt = { imgConvertToBase64: b64, imgFdLimit: c.job }
            fs.writeFileSync(fpIn, '![a](ln.png)\n', 'utf8')
            await withLink(fpLink, path.join(c.job, 'in.png'), () => WMd2html(fpIn, c.fpOut, opt))
            assert.equal(srcsOf(c.fpOut).length, 1)
            fs.rmSync(c.fpOut)
            let msg = await withLink(fpLink, path.join(c.real, 'src.png'), () => errOf(fpIn, c.fpOut, opt))
            assert.equal(msg, '1 resource reference(s) are not allowed by opt.imgFdLimit')
            assert.equal(fs.existsSync(c.fpOut), false)
        })

    }

    it('指向不存在之處者視為檔案不存在', async function() {
        let c = mk('dangling')
        let gone = path.join(c.real, 'gone')
        let fpIn = path.join(c.job, 'in.md')
        let fpLinkMd = path.join(c.job, 'ln.md')
        let fpLink = path.join(c.job, 'ln.png')
        fs.writeFileSync(fpIn, '![a](ln.png)\n', 'utf8')
        assert.equal(await withLink(fpLinkMd, gone, () => errOf(fpLinkMd, c.fpOut, {})), 'fpIn does not exist')
        assert.equal(await withLink(fpLink, gone, () => errOf(fpIn, c.fpOut, {})), `1 image file(s) do not exist:\n${fpLink}`)
    })

    it('指向資料夾者視為檔案不存在', async function() {
        let c = mk('folder')
        let fpIn = path.join(c.job, 'in.md')
        let jnMd = path.join(c.job, 'jn.md')
        let jnPng = path.join(c.job, 'jn.png')
        fs.writeFileSync(fpIn, '![a](jn.png)\n', 'utf8')
        fs.symlinkSync(c.real, jnMd, 'junction')
        fs.symlinkSync(c.real, jnPng, 'junction')
        try {
            assert.equal(await errOf(jnMd, c.fpOut, {}), 'fpIn does not exist')
            assert.equal(await errOf(fpIn, c.fpOut, {}), `1 image file(s) do not exist:\n${jnPng}`)
        }
        finally {
            fs.unlinkSync(jnMd) //只移除連結本身
            fs.unlinkSync(jnPng)
        }
        assert.equal(fs.existsSync(path.join(c.real, 'src.png')), true)
    })

})
