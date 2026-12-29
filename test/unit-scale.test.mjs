import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import WMd2html from '../src/WMd2html.mjs'
import md2html from '../src/md2html.mjs'


//規模(R-SCAN-01、R-TABLE-01), 規格: 耗時不隨下列輸入之長度平方成長
//  掃描類: 現行耗時在0.3秒以內, 過去為7秒以上(平方或更快成長), 故以5秒為界, 兩側之餘裕皆供整機負載使用
//  表格類: 與同一張表無標記時之耗時相比(同一行程先後量測, 不受整機負載影響), 各取多次之最小值
describe('unit-scale 耗時隨輸入長度之成長', function() {

    this.timeout(180000)

    let fd = path.resolve('./test/_tmp/unit-scale')

    before(async function() {
        fs.rmSync(fd, { recursive: true, force: true })
        fs.mkdirSync(fd, { recursive: true })
        await md2html('| a |\n|---|\n| 1 |') //載入各依賴, 不計入量測
    })

    after(function() {
        fs.rmSync(fd, { recursive: true, force: true })
    })

    describe('掃描類(WMd2html)', function() {

        //轉換並回傳{html, msg, names}, 耗時逾5秒即失敗; names為未解析引用之警告所列者
        let run = async (md, opt = {}) => {
            let fpIn = path.join(fd, 'in.md')
            let fpOut = path.join(fd, 'out.html')
            fs.rmSync(fpOut, { force: true })
            fs.writeFileSync(fpIn, md, 'utf8')
            let names = []
            let msg = null
            let t = performance.now()
            try {
                await WMd2html(fpIn, fpOut, { funLog: (m, info) => names.push(...(info.names || [])), ...opt })
            }
            catch (err) {
                msg = err.message
            }
            let ms = performance.now() - t
            assert.equal(ms < 5000, true, `${ms.toFixed(0)}ms`)
            return { msg, names, html: msg === null ? fs.readFileSync(fpOut, 'utf8') : '' }
        }

        let img = '<img src="data:image/png;base64,AAAA">'

        it('未閉合之標籤', async function() {
            assert.equal((await run(`<div>\n${'<a '.repeat(80000)}`)).msg, null)
            assert.equal((await run(`<div>\n${'<a'.repeat(2600)}`)).msg, null)
        })

        it('圖題同行之註解: 圖表名與編號照常', async function() {
            let r = await run(`<div><a>${'<!---->'.repeat(31)}${img}圖n 甲</a></div>\n\n如{甲}所示`)
            assert.equal(r.msg, null)
            assert.equal(r.html.includes('如圖1所示'), true)
        })

        it('style之url()內之空白: 判定照常', async function() {
            let ws = ' '.repeat(130000)
            assert.equal((await run(`<p style="background:url(${ws}#a${ws})">t</p>`, { imgFdLimit: fd })).msg, null)
            assert.equal((await run(`<p style="background:url(${ws}x${ws})">t</p>`, { imgFdLimit: fd })).msg, '1 resource reference(s) are not allowed by opt.imgFdLimit')
        })

        it('srcset之連續逗號: 判定照常', async function() {
            let cs = ','.repeat(230000)
            assert.equal((await run(`<img srcset="#a${cs}">`, { imgFdLimit: fd })).msg, null)
            assert.equal((await run(`<img srcset="#a${cs}x,, x.png">`, { imgFdLimit: fd })).msg, '1 resource reference(s) are not allowed by opt.imgFdLimit')
        })

        it('未閉合之大括號: 警告照常', async function() {
            let r = await run(`{無此圖}\n\n{${'a'.repeat(160000)}\n`)
            assert.equal(r.msg, null)
            assert.deepEqual(r.names, ['{無此圖}'])
        })

    })

    describe('表格類(md2html)', function() {

        //各md轉換2次取最小耗時, 交錯量測; 首個為基準
        let msOf = async (mds) => {
            let mss = mds.map(() => Infinity)
            for (let i = 0; i < 2; i++) {
                for (let k = 0; k < mds.length; k++) {
                    let t = performance.now()
                    await md2html(mds[k], { mergeStyle: false })
                    mss[k] = Math.min(mss[k], performance.now() - t)
                }
            }
            return mss
        }
        let seq = (n, start = 0) => Array.from({ length: n }, (_, i) => i + start).join(',')
        let table = (r, c) => `<table><tbody>${`<tr>${Array.from({ length: c }, (_, j) => `<td>v${j}</td>`).join('')}</tr>`.repeat(r)}</tbody></table>`
        let mark = (attrs, tab) => `<div data-for="tab" ${attrs}></div>\n\n${tab}`

        it('欄索引清單很長: 清單外之項略過', async function() {
            let t = performance.now()
            let { html } = await md2html(mark(`data-merge-v="${seq(200000)}"`, '<table><tr><td>a</td></tr><tr><td>a</td></tr></table>'), { mergeStyle: false })
            let ms = performance.now() - t
            assert.equal(html.includes('<td rowspan="2">a</td>'), true)
            assert.equal(ms < 5000, true, `${ms.toFixed(0)}ms`)
        })

        it('上下合併: 欄數多且全部列為合併欄', async function() {
            let tab = table(6, 1500)
            let [t0, t1] = await msOf([tab, mark(`data-merge-v="${seq(1500)}"`, tab)])
            assert.equal(t1 < t0 * 6, true, `${t0.toFixed(0)}ms → ${t1.toFixed(0)}ms`)
        })

        it('左右合併: 欄索引清單很長而多在表外', async function() {
            let tab = table(20, 1000)
            let [t0, t1] = await msOf([tab, mark(`data-merge-h="${seq(300000, 5000)}"`, tab)])
            assert.equal(t1 < t0 * 5, true, `${t0.toFixed(0)}ms → ${t1.toFixed(0)}ms`)
        })

        it('逐欄樣式: 欄數多且各欄皆給', async function() {
            let attrs = Array.from({ length: 1500 }, (_, i) => `data-style-td-${i}="color:red"`).join(' ')
            let tab = table(6, 1500)
            let tabSpan = tab.replace('<td>v0', '<td rowspan="2">v0')
            let [t0, t1, t2] = await msOf([tab, mark(attrs, tab), mark(attrs, tabSpan)])
            assert.equal(t1 < t0 * 6, true, `${t0.toFixed(0)}ms → ${t1.toFixed(0)}ms`)
            assert.equal(t2 < t0 * 6, true, `有rowspan ${t0.toFixed(0)}ms → ${t2.toFixed(0)}ms`)
        })

        it('各格跨欄且跨至末列', async function() {
            let tab = `<table><tbody>${'<tr><td colspan="1000" rowspan="0">a</td></tr>'.repeat(200)}</tbody></table>`
            let [t0, t1] = await msOf([tab, mark('', tab)])
            assert.equal(t1 < t0 * 4, true, `${t0.toFixed(0)}ms → ${t1.toFixed(0)}ms`)
        })

    })

})
