import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import { JSDOM } from 'jsdom'
import WMd2html from '../src/WMd2html.mjs'
import getImgRefs from '../src/getImgRefs.mjs'


//列出md實際引用之圖片(R-IMGREF-01), 規格:
//  判讀與WMd2html轉檔時相同; 依輸出之出現順序, 同一ref只列一次
//  ref為所寫之引用(不解碼, 不去查詢字串與錨點, {title}未取代); path為本機圖之絕對路徑({title}已取代), 非本機圖為空字串
//  不讀取圖檔、不寫檔; 圖檔不存在者照列
describe('unit-getImgRefs 列出md實際引用之圖片', function() {

    let fdTmp = path.resolve('./test/_tmp/unit-getImgRefs')
    let fdIn = path.join(fdTmp, 'docs') //不建立: 本函數不要求資料夾或圖檔存在
    let at = (rel) => path.resolve(fdIn, rel)

    after(function() {
        fs.rmSync(fdTmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
    })

    let refsOf = async (md, opt = {}) => (await getImgRefs(md, { fdIn, ...opt })).map((v) => v.ref)

    //reject之訊息, 並斷言為Error
    let errOf = async (...args) => {
        let err = await getImgRefs(...args).then(() => null, (e) => e)
        assert.equal(err instanceof Error, true)
        return err.message
    }

    it('掛於進入點, 與單獨匯入者為同一函數; 進入點仍為函數', function() {
        assert.equal(WMd2html.getImgRefs, getImgRefs)
        assert.equal(typeof WMd2html, 'function')
    })

    describe('回傳之內容', function() {

        it('本機圖: ref為所寫之引用, path為以fdIn解析之絕對路徑(絕對路徑照用); 圖檔不存在者照列', async function() {
            let abs = path.resolve(fdTmp, 'other/z.png')
            let md = [
                '![甲](p/a.png "標題")',
                '![乙](<../b c.png>)',
                '<img src="./p/a.png">',
                '![丙](p/%E5%9C%96.png?v=1&w=2#x)',
                '<img src=\'p/g&amp;g.png\'>',
                `<img src="${abs}">`,
            ].join('\n\n')
            assert.deepEqual(await getImgRefs(md, { fdIn }), [
                { ref: 'p/a.png', path: at('p/a.png') },
                { ref: '../b c.png', path: path.resolve(fdIn, '../b c.png') },
                { ref: './p/a.png', path: at('p/a.png') }, //同一檔之不同寫法各列一項
                { ref: 'p/%E5%9C%96.png?v=1&w=2#x', path: at('p/%E5%9C%96.png?v=1&w=2#x') },
                { ref: 'p/g&amp;g.png', path: at('p/g&amp;g.png') },
                { ref: abs, path: abs },
            ])
        })

        it('非本機圖: path為空字串, ref照原樣; md語法與<img>皆同', async function() {
            let urls = ['https://x.com/a.png?a=1&b=2', 'HTTP://x.com/{title}.png', '//x.com/b.png', '#t', 'data:image/png;base64,AAAA', 'https://x.com/a&amp;b.png']
            let want = urls.map((ref) => ({ ref, path: '' }))
            assert.deepEqual(await getImgRefs(urls.map((v) => `<img alt='x' src="${v}">`).join('\n'), { fdIn, title: 'r' }), want)
            assert.deepEqual(await getImgRefs(urls.map((v) => `![t](<${v}>)`).join('\n\n'), { fdIn, title: 'r' }), want)
        })

        it('{title}: 給opt.title者於path取代全部, ref不變; 未給或非字串者照原樣保留', async function() {
            let md = '![t]({title}/{title}.png) <img src="{title}">'
            for (let [title, name] of [['報告 1', '報告 1'], ['#k', '#k'], ['$&', '$&'], ['', ''], [undefined, '{title}'], [null, '{title}'], [5, '{title}'], [['a'], '{title}']]) {
                assert.deepEqual(await getImgRefs(md, { fdIn, title }), [
                    { ref: '{title}/{title}.png', path: path.resolve(fdIn, `${name}/${name}.png`) },
                    { ref: '{title}', path: path.resolve(fdIn, name) },
                ], JSON.stringify(title))
            }
        })

        it('依輸出之出現順序(註腳在最後), 同一ref只列一次', async function() {
            let md = 'x[^1] ![a](p/a.png)\n\n[^1]: ![n](p/n.png) ![a](p/a.png)\n\n<img src="p/b.png">\n\n![h](https://x.com/h.png)\n\n![a2](p/a.png) <img src="p/b.png"> <img src="https://x.com/h.png">\n\n![c](p/c.png)'
            assert.deepEqual(await refsOf(md), ['p/a.png', 'p/b.png', 'https://x.com/h.png', 'p/c.png', 'p/n.png'])
        })

        it('{圖:名稱}、{表:名稱}與圖n、表n取代後改變之引用, 為取代後者', async function() {
            let md = '![x]({甲}.png)\n\n<img src="p/{丙丁}/圖n.png">\n\n![甲](p/a.png)\n\n圖n 甲\n\n表n 丙丁\n\n| a |\n|---|\n| 1 |'
            assert.deepEqual(await refsOf(md), ['圖2.png', 'p/表1/圖1.png', 'p/a.png'])
        })

        it('沒有引用者為空陣列', async function() {
            for (let md of ['', '文字', '<img src="">', '<img src>', '<img alt="x">', '![x]()', '[a](p/a.png)']) {
                assert.deepEqual(await getImgRefs(md, { fdIn }), [], md)
            }
        })

    })

    describe('與轉檔時同一判讀', function() {

        //[說明, md, 預期之ref]
        let cases = [
            ['成對之括號, 角括號內含括號, 跳脫之括號', '![a](p/a(1).png) ![a](<p/a (1).png> "圖") ![a](p/a\\(2.png)', ['p/a(1).png', 'p/a (1).png', 'p/a(2.png']],
            ['參照式(完整、簡寫、省略)', '![a][p1] ![p2][] ![p3]\n\n[p1]: p/1.png\n[p2]: <p/2 b.png> "圖"\n[p3]: p/3.png', ['p/1.png', 'p/2 b.png', 'p/3.png']],
            ['參照未定義, 未使用, 用於連結', '![a][none] [b][p1]\n\n[p1]: p/1.png', []],
            ['連結、清單、引言、表格、標題內', '[![a](p/a.png)](https://x.com/)\n\n- ![a](p/1.png)\n\n> ![b](p/2.png)\n\n| h |\n|---|\n| ![c](p/3.png) |\n\n# ![d](p/4.png)', ['p/a.png', 'p/1.png', 'p/2.png', 'p/3.png', 'p/4.png']],
            ['未成圖片: 目的地含空白而無角括號, 驚嘆號經跳脫', '![a](p/a b.png) \\![a](p/a.png)', []],
            ['圍欄(含未閉合者)、縮排與行內程式碼', '```\n![a](p/a.png)\n<img src="p/b.png">\n```\n\nx\n\n    <img src="p/c.png">\n\n`![d](p/d.png)` ``<img src="p/e.png">``\n\n~~~html\n<img src="p/f.png">', []],
            ['html註解', '<!-- ![a](p/a.png)\n<img src="p/b.png"> -->\n\nx <!-- <img src="p/c.png"> --> y', []],
            ['數學式', '$![a](p/a.png)$ x$![a](p/a.png)$y\n\n$$\n![b](p/b.png)\n$$', []],
            ['未被引用之註腳', 'x[^1]\n\n[^1]: ![a](p/a.png)\n\n[^2]: ![b](p/b.png)', ['p/a.png']],
            ['清洗時移除之元素與display:none之元素', '<script>\nvar s = \'<img src="p/a.png">\'\n</script>\n\n<style>\n/* <img src="p/b.png"> */\n</style>\n\n<iframe><img src="p/c.png"></iframe>\n\n<noscript><img src="p/d.png"></noscript>\n\n<div style="display:none"><img src="p/e.png"></div>\n\n![f](p/f.png)', ['p/f.png']],
            ['template之內容照列(清洗後仍在輸出內, 轉檔時同樣要求圖檔存在)', '<template><img src="p/a.png"><img src="https://x.com/b.png"></template>', ['p/a.png', 'https://x.com/b.png']],
            ['textarea內之文字: 本機圖轉檔時同樣要求圖檔存在故照列, 網址不是圖片故不列', '<textarea><img src="p/a.png"><img src="https://x.com/b.png"></textarea>', ['p/a.png']],
            ['協定於清洗時移除者', '![a](<javascript:alert(1)>) ![b](file:///c:/a.png) ![c](ab:c)\n\n<img src="javascript:alert(1)">\n<img src="file:///c:/a.png">\n<img src="ab:c">', []],
            ['img: 雙引號、單引號、無引號、大小寫、等號旁之空白', '<img src="p/a.png">\n<IMG class=\'x\' SRC=\'p/b.png\'>\n<img alt=x src=p/c.png>\n<img src = "p/d.png" />\n<img/src=https://x.com/e.png>', ['p/a.png', 'p/b.png', 'p/c.png', 'p/d.png', 'https://x.com/e.png']],
            ['img: 未加引號之值含引號', '<div>\n<img alt=it\'s src=p/a.png>\n<img alt=5" src=\'https://x.com/b.png\'>\n</div>', ['p/a.png', 'https://x.com/b.png']],
            ['img: 其他屬性之值含src字樣, data-src, 重複之src', '<img alt="src=\'p/x.png\' > y" src="p/a.png">\n<img data-src="p/b.png" src="p/c.png">\n<img data-src="p/d.png">\n<img src="p/e.png" src="p/f.png">', ['p/a.png', 'p/c.png', 'p/e.png']],
            ['img: 位於其他標籤之屬性值內', '<a title="<img src=\'p/a.png\'>">x</a>', []],
            ['html區塊內之md圖片語法不解析, 空行後照常解析', '<div>\n![a](p/a.png)\n\n![b](p/b.png)\n\n</div>', ['p/b.png']],
            ['圖片說明文字內之圖片', '![x ![y](p/in.png) z](p/out.png)', ['p/out.png']],
            ['開頭之BOM', `${String.fromCharCode(0xFEFF)}<div>\n![a](p/a.png)\n</div>\n\n![b](p/b.png)`, ['p/b.png']],
            ['未編碼之data: SVG(清洗時改寫者)', '<img src="data:image/svg+xml;utf8,<svg><title>t</title></svg>">', ['data:image/svg+xml;utf8,<svg><title>t</title></svg>']],
        ]

        //oracle: WMd2html之實際輸出(imgConvertToBase64: false). 本機圖取輸出文字中src="絕對路徑"者, 其餘取輸出DOM之<img>
        let orderOf = async (md, name) => {
            let fd = path.join(fdTmp, name)
            fs.mkdirSync(path.join(fd, 'p'), { recursive: true })
            let fpIn = path.join(fd, 'in.md')
            let fpOut = path.join(fd, 'out.html')
            fs.writeFileSync(fpIn, md, 'utf8')
            let conv = () => WMd2html(fpIn, fpOut, { imgConvertToBase64: false, funLog: () => {} })
            let missing = (await conv().then(() => '', (e) => e.message)).split('\n').slice(1)
            for (let fp of missing) {
                fs.writeFileSync(fp, 'x')
            }
            if (missing.length > 0) {
                await conv()
            }
            let h = fs.readFileSync(fpOut, 'utf8')
            let pre = fd + path.sep
            let locals = Array.from(h.matchAll(/src="([^"]*)"/g), (m) => m[1]).filter((v) => v.startsWith(pre))
            let list = await getImgRefs(md, { fdIn: fd, title: 'in' })
            return { list, locals: [...new Set(locals)], missing, h }
        }

        for (let [i, [name, md, want]] of cases.entries()) {
            it(`${name}`, async function() {
                let { list, locals, missing } = await orderOf(md, `case${i}`)
                assert.deepEqual(list.map((v) => v.ref), want)
                let paths = list.filter((v) => v.path !== '').map((v) => v.path)
                assert.deepEqual(paths, locals)
                assert.deepEqual([...paths].sort(), [...missing].sort()) //各圖檔原皆不存在, 轉檔時全數列為缺圖
            })
        }

        it('隨機組合之md 120組: 本機圖與非本機圖之順序同輸出DOM之<img>', async function() {
            this.timeout(60000)
            let seed = 20261230
            let rnd = (n) => {
                seed = (seed * 1103515245 + 12345) % 2147483648
                return Math.floor(seed / 2147483648 * n)
            }
            let pick = (vs) => vs[rnd(vs.length)]
            let ref = () => pick(['p/a.png', 'p/b.png', 'p/圖n.png', 'p/{甲}.png', 'p/{title}.png', 'https://x.com/a.png', '//x.com/b.png', '#t', 'javascript:x', 'ab:c'])
            let img = () => pick([`![t](${ref()})`, `<img src="${ref()}">`, `<img alt='<img src="p/no.png">' src='${ref()}'/>`, `<img src=${ref()}>`, `\`<img src="${ref()}">\``, `<!-- <img src="${ref()}"> -->`, '<img src="">', '文字'])
            let line = () => `${img()} ${img()}`
            let block = () => pick([line(), `- ${line()}\n- ${line()}`, `<div>\n${line()}\n<img alt=it's src=${ref()}>\n</div>`, `| h |\n|---|\n| ${line()} |`, `\`\`\`\n${line()}\n\`\`\``, `x[^${rnd(1e9)}a]`, `${line()} 圖n 甲`, `<div style="display:none">${img()}</div>`])
            let n = { local: 0, other: 0 }
            for (let i = 0; i < 120; i++) {
                let md = Array.from({ length: 1 + rnd(5) }, block).join('\n\n')
                let { list, h } = await orderOf(md, 'random')
                let imgs = Array.from(new JSDOM(h).window.document.images, (el) => el.getAttribute('src')).filter((v) => v)
                assert.deepEqual(list.map((v) => v.path || v.ref), [...new Set(imgs)], md)
                n.local += list.filter((v) => v.path !== '').length
                n.other += list.filter((v) => v.path === '').length
            }
            assert.equal(n.local > 100 && n.other > 60, true, JSON.stringify(n))
        })

    })

    describe('輸入之檢測', function() {

        it('md非字串: 以固定訊息reject', async function() {
            for (let v of [undefined, null, 1, {}, ['![a](a.png)'], Buffer.from('![a](a.png)'), Object('![a](a.png)')]) {
                assert.equal(await errOf(v, { fdIn }), 'invalid md: must be a string')
            }
        })

        it('opt.fdIn: 未給取目前工作目錄, 相對路徑依工作目錄; 給了而無效以固定訊息reject(不含傳入之值)', async function() {
            for (let opt of [undefined, {}, { fdIn: undefined }, { fdIn: null }]) {
                assert.deepEqual(await getImgRefs('![a](a.png)', opt), [{ ref: 'a.png', path: path.resolve('a.png') }])
            }
            assert.deepEqual(await getImgRefs('![a](a.png)', { fdIn: 'x/y' }), [{ ref: 'a.png', path: path.resolve('x/y/a.png') }])
            for (let v of ['', 5, true, ['x'], {}]) {
                assert.equal(await errOf('x', { fdIn: v }), 'invalid opt.fdIn: must be a non-empty string')
            }
            assert.equal(await errOf('x', { fdIn: 'a\u0000b' }), 'invalid opt.fdIn: must not contain a NUL character')
        })

        it('opt給了而非一般物件: reject', async function() {
            for (let v of [[], 'x', 5, () => {}, new Date()]) {
                assert.equal(await errOf('x', v), 'invalid opt: must be a readable object')
            }
        })

        it('opt於呼叫當下讀取, 其後改寫不影響', async function() {
            let opt = { fdIn, title: 'r' }
            let p = getImgRefs('![a]({title}.png)', opt)
            opt.fdIn = 5
            opt.title = 'z'
            assert.deepEqual(await p, [{ ref: '{title}.png', path: at('r.png') }])
        })

        it('opt.debug為true: opt.title非字串時交opt.funLog警告, 不含傳入之值; 未給debug者不警告', async function() {
            let msgs = []
            let funLog = (msg, info) => msgs.push([msg, info.key])
            await getImgRefs('x', { title: 987, funLog })
            assert.deepEqual(msgs, [])
            await getImgRefs('x', { title: 987, debug: true, funLog })
            assert.equal(msgs.length, 1)
            assert.equal(msgs[0][1], 'title')
            assert.equal(msgs[0][0], '[w-md2html getImgRefs] invalid opt.title: must be a string, using default none')
        })

        it('不受opt.imgFdLimit限制', async function() {
            let list = await getImgRefs('![a](../../a.png)', { fdIn, imgFdLimit: fdIn })
            assert.deepEqual(list, [{ ref: '../../a.png', path: at('../../a.png') }])
        })

    })

    it('不存取圖檔與fdIn(以替身記錄fs之呼叫), 不建立資料夾', async function() {
        let md = '![a](p/a.png) <img src="p/b.png"> ![c](https://x.com/c.png)'
        await getImgRefs(md, { fdIn }) //先載入相依之模組
        let calls = []
        let keep = {}
        for (let k of Object.keys(fs).filter((v) => typeof fs[v] === 'function' && /^[a-z]/.test(v))) {
            keep[k] = fs[k]
            fs[k] = (...args) => {
                calls.push([k, String(args[0])])
                return keep[k].apply(fs, args)
            }
        }
        let list = null
        try {
            list = await getImgRefs(md, { fdIn })
        }
        finally {
            Object.assign(fs, keep)
        }
        assert.equal(list.length, 3)
        assert.deepEqual(calls.filter((v) => v[1].includes('unit-getImgRefs')), [])
        assert.equal(fs.existsSync(fdIn), false)
    })

})
