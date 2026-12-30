import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import { JSDOM } from 'jsdom'
import WMd2html from '../src/WMd2html.mjs'
import md2html from '../src/md2html.mjs'


//圖片網址含 </title、</style、--> 之類字樣者於清洗時保留(R-IMGKEEP-01), 規格:
//  清洗器會移除含此類字樣之屬性值; 未以base64編碼之data: SVG改以base64編碼其內容, 其餘網址之<與>改為百分比編碼, 再交清洗器判定
//  清洗器原本即收者一字不改; 危險協定等其他移除原因照舊
describe('unit-imgKeep 圖片網址含標籤或註解字樣者於清洗時保留', function() {

    let fdTmp = path.resolve('./test/_tmp/unit-imgKeep')

    after(function() {
        fs.rmSync(fdTmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
    })

    let ns = 'xmlns=\'http://www.w3.org/2000/svg\''

    //輸出之第一個<img>之src, 沒有src者為null
    let srcOf = (html) => new JSDOM(html).window.document.querySelector('img').getAttribute('src')

    let conv = async (md) => srcOf((await md2html(md)).html)

    //經檔案轉換
    let convFile = async (md, opt = {}) => {
        fs.mkdirSync(fdTmp, { recursive: true })
        fs.writeFileSync(path.join(fdTmp, 'in.md'), md, 'utf8')
        await WMd2html(path.join(fdTmp, 'in.md'), path.join(fdTmp, 'out.html'), opt)
        return fs.readFileSync(path.join(fdTmp, 'out.html'), 'utf8')
    }

    let decode = (src) => {
        let [head, b64, ...rest] = src.split(',')
        assert.deepEqual(rest, [])
        return [head, Buffer.from(b64, 'base64').toString('utf8')]
    }

    let svgs = [
        `<svg ${ns}><title>圖 & 名</title><rect width='9' height='9' fill='#f00'/></svg>`, //內容之#不截斷
        `<svg ${ns}><style>rect{fill:red}</style><rect width='50%' height='9'/></svg>`,
        `<svg ${ns}><!-- 註 --><rect/></svg>`,
        `<svg ${ns}><script>top.x=1</script></svg>`,
        `<svg ${ns}><![CDATA[a]]></svg>`,
        `<svg ${ns}><foreignObject><textarea>a</textarea></foreignObject></svg>`,
        `<svg ${ns} width='9' style='background:#f00' data-x='-->'/>`, //內容之#在最後一個<與最後一個>之間
    ]

    for (let [i, svg] of svgs.entries()) {
        it(`未編碼之data: SVG ${i + 1}: 輸出之內容與原SVG相同(區塊、行內、md語法、經檔案轉換)`, async function() {
            for (let head of ['data:image/svg+xml;utf8', 'data:image/svg+xml;UTF-8', 'data:image/svg+xml']) {
                assert.deepEqual(decode(await conv(`<img alt="x" src="${head},${svg.replaceAll('&', '&amp;')}">`)), ['data:image/svg+xml;base64', svg])
            }
            let tag = `<img src="data:image/svg+xml;charset=utf-8,${svg.replaceAll('&', '&amp;')}">`
            let head = 'data:image/svg+xml;charset=utf-8;base64' //其他參數照留
            assert.deepEqual(decode(await conv(`前 ${tag} 後`)), [head, svg])
            assert.deepEqual(decode(await conv(`![x](<data:image/svg+xml;charset=utf-8,${svg.replace(/[<>&!]/g, '\\$&')}>)`)), [head, svg])
            for (let opt of [{}, { imgConvertToBase64: false }, { imgFdLimit: fdTmp }]) {
                assert.deepEqual(decode(srcOf(await convFile(tag, opt))), [head, svg])
            }
        })
    }

    it('內容之百分比編碼還原為位元組, 不合法之序列照留; 最後一個>之後之#…為錨點, 照留於末尾', async function() {
        for (let [body, want, tail] of [
            ['<svg a=\'%23f00\'><title>%E7%94%B2 100% %zz %4</title></svg>', '<svg a=\'#f00\'><title>甲 100% %zz %4</title></svg>', ''],
            ['<title>a</title>%', '<title>a</title>%', ''],
            [`<title>a${String.fromCharCode(0xD800)}b${String.fromCharCode(0xDC00)}</title>`, '<title>a\ufffdb\ufffd</title>', ''], //孤立代理無法編碼, 同TextEncoder取U+FFFD
            ['<title>a</title>%4', '<title>a</title>%4', ''],
            ['<svg fill=\'#f00\'><title>a</title></svg>#v1', '<svg fill=\'#f00\'><title>a</title></svg>', '#v1'],
            ['<svg fill=\'#f00\'><title>a</title></svg>#</title', '<svg fill=\'#f00\'><title>a</title></svg>#</title', ''],
        ]) {
            let src = await conv(`<img src="data:image/svg+xml,${body}">`)
            assert.equal(src.endsWith(tail), true, src)
            assert.deepEqual(decode(src.slice(0, src.length - tail.length)), ['data:image/svg+xml;base64', want])
        }
        let src = await conv('<img src="data:image/svg+xml,<title>%FF%00</title>">') //非UTF-8之位元組照原值
        assert.equal(Buffer.from(src.split(',')[1], 'base64').toString('latin1'), '<title>\u00ff\u0000</title>')
    })

    it('其餘網址: 只有<與>改為百分比編碼', async function() {
        for (let [url, want] of [
            ['https://x.com/a.png?t=</title>&b=c d', 'https://x.com/a.png?t=%3C/title%3E&b=c d'],
            ['//x.com/a-->b]>.png#<', '//x.com/a--%3Eb]%3E.png#%3C'],
            ['data:image/svg+xml;base64,PHN2Zy8+</style>', 'data:image/svg+xml;base64,PHN2Zy8+%3C/style%3E'],
            ['data:image/svg+xml; base64 ,PHN2Zy8+</style>', 'data:image/svg+xml; base64 ,PHN2Zy8+%3C/style%3E'],
            ['data:image/svg+xmlx,<title></title>', 'data:image/svg+xmlx,%3Ctitle%3E%3C/title%3E'],
            ['data:image/svg+xml;a=<b>,<title></title>', 'data:image/svg+xml;a=%3Cb%3E,%3Ctitle%3E%3C/title%3E'],
        ]) {
            assert.equal(await conv(`<img src="${url.replaceAll('&', '&amp;')}">`), want)
        }
    })

    it('清洗器原本即收者一字不改', async function() {
        for (let url of [`data:image/svg+xml;utf8,<svg ${ns}><rect fill='#f00'/></svg>`, 'https://x.com/a.png?t=<b>', 'data:image/svg+xml;base64,PHN2Zy8+', 'data:image/svg+xml,%3Csvg%3E%3Ctitle%3Ea%3C/title%3E%3C/svg%3E']) {
            assert.equal(await conv(`<img src="${url}">`), url)
        }
    })

    it('危險協定等其他原因照舊移除src; 其他元素與其他屬性不改寫', async function() {
        for (let url of ['javascript:alert(\'</title>\')', 'file:///c:/</title>.png', 'DATA:text/html,</title>', 'ab:</title>']) {
            assert.equal(await conv(`<img src="${url}">`), null, url)
        }
        let { html } = await md2html('<video src="https://x.com/</title>" poster="https://x.com/</title>"></video>\n<img alt="</title>" src="https://x.com/a.png">')
        let doc = new JSDOM(html).window.document
        assert.deepEqual([doc.querySelector('video').getAttributeNames(), doc.querySelector('img').getAttributeNames()], [[], ['src']])
    })

    it('SVG內之指令碼不執行: 輸出中只存在於<img>之網址內, 不成為元素', async function() {
        let html = await convFile(`<img src="data:image/svg+xml;utf8,${svgs[3]}">\n\n前 <img src="data:image/svg+xml;utf8,<svg ${ns} onload='top.x=1'><title>t</title><script>top.x=1</script></svg>"> 後`)
        let { window } = new JSDOM(html, { runScripts: 'dangerously' })
        assert.equal(window.x, undefined)
        assert.equal(window.document.querySelectorAll('img[src^="data:image/svg+xml;base64,"]').length, 2)
        assert.equal(window.document.querySelectorAll('script, svg, [onload]').length, 0)
        assert.equal(/<script|onload/i.test(html), false)
    })

    it('內容2百萬字之SVG: 耗時隨長度約成正比(5秒內)', async function() {
        let svg = `<svg ${ns}><title>#%</title>${'<g a=\'#%23%\'/>'.repeat(150000)}</svg>`
        let t = performance.now()
        let { html } = await md2html(`<img src="data:image/svg+xml,${svg}">`)
        let ms = performance.now() - t
        let src = /src="([^"]*)"/.exec(html)[1]
        assert.equal(Buffer.from(src.split(',')[1], 'base64').toString('utf8') === svg.replaceAll('%23', '#'), true)
        assert.equal(ms < 5000, true, `${ms}ms`)
    })

    it('瀏覽器環境(與頁面共用同一清洗器): 只於轉換期間作用, 其後頁面自行清洗之結果不變', function() {
        let code = `
            import { JSDOM } from 'jsdom'
            let { window } = new JSDOM('')
            globalThis.window = window
            globalThis.document = window.document
            let { default: DOMPurify } = await import('dompurify')
            let { default: md2html } = await import('./src/md2html.mjs')
            let tag = '<img src="https://x.com/</title>">'
            let r = [DOMPurify.isSupported, DOMPurify.sanitize(tag), (await md2html(tag)).html.includes('%3C/title%3E'), DOMPurify.sanitize(tag)]
            let sanitize = DOMPurify.sanitize
            DOMPurify.sanitize = () => {
                throw new Error('stop')
            }
            r.push(await md2html(tag).catch((err) => err.message))
            DOMPurify.sanitize = sanitize
            r.push(DOMPurify.sanitize(tag))
            console.log(JSON.stringify(r))
        `
        let r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', windowsHide: true, timeout: 60000 })
        assert.equal(r.status, 0, r.stderr)
        assert.deepEqual(JSON.parse(r.stdout), [true, '<img>', true, '<img>', 'stop', '<img>'])
    })

})
