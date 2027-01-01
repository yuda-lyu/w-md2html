import assert from 'assert/strict'
import { spawnSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'


//相對路徑於呼叫當時定案, 規格:
//  ① fpIn、fpOut、opt.imgFdLimit給相對路徑者, 以呼叫當時之工作目錄為準; 呼叫後行程切換工作目錄不影響該次轉換
//  ② opt.funProcFpOut收到之fpOut為使用端所給之原字串; 其回傳之相對路徑亦以呼叫當時之工作目錄為準
//  ③ 給絕對路徑者與工作目錄無關
//  以子行程進行: 於甲夾呼叫後立即切換至放有同名項目之乙夾, 產物須在甲夾而乙夾逐位不變
describe('unit-latePath 相對路徑於呼叫當時定案', function() {

    let fdBase = path.resolve('./test/_tmp/unit-latePath')
    let fpChild = fileURLToPath(new URL('./tools/latePathChild.mjs', import.meta.url))
    let png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

    before(function() {
        fs.rmSync(fdBase, { recursive: true, force: true })
        fs.mkdirSync(fdBase, { recursive: true })
    })

    after(function() {
        fs.rmSync(fdBase, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    })

    //夾內全部檔案之內容(相對路徑 → base64)
    let snap = (fd) => {
        let r = {}
        for (let e of fs.readdirSync(fd, { withFileTypes: true, recursive: true })) {
            let p = path.join(e.parentPath, e.name)
            r[path.relative(fd, p).replaceAll('\\', '/')] = e.isDirectory() ? 'dir' : fs.readFileSync(p).toString('base64')
        }
        return r
    }

    //建甲乙兩夾(同名項目, 內容各異)並執行子行程
    let run = (kind) => {
        let fd = path.join(fdBase, kind)
        let fds = {}
        for (let k of ['a', 'b']) {
            fds[k] = path.join(fd, k)
            fs.mkdirSync(path.join(fds[k], 'sub'), { recursive: true })
            fs.writeFileSync(path.join(fds[k], 'in.md'), `本文-${k}\n`)
            fs.writeFileSync(path.join(fds[k], 'img.md'), `本文-${k}\n\n![p](p.png)\n`)
            fs.writeFileSync(path.join(fds[k], 'p.png'), png)
        }
        fs.writeFileSync(path.join(fds.b, 'out.html'), 'old-b')
        fs.writeFileSync(path.join(fds.b, 'sub', 'out.html'), 'old-b-sub')
        let b0 = snap(fds.b)
        let a0 = snap(fds.a)
        let s = spawnSync(process.execPath, [fpChild, fds.a, fds.b, kind], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
        assert.equal(s.status, 0, s.stderr)
        let r = JSON.parse(s.stdout.trim().split('\n').pop())
        //前提: 子行程確已切換至乙夾, 否則本案無鑑別力
        assert.equal(r.cwd, fs.realpathSync.native(fds.b))
        let a1 = snap(fds.a)
        return { r, fds, a1, addA: Object.keys(a1).filter((k) => !(k in a0)), b0, b1: snap(fds.b) }
    }

    //斷言: 轉換成功, 甲夾只多出fpRel且內容出自甲夾之來源檔, 乙夾逐位不變
    let chk = (t, fpRel) => {
        assert.equal(t.r.err, undefined)
        assert.equal(t.r.ret, 'ok')
        assert.deepEqual(t.addA, [fpRel])
        let h = Buffer.from(t.a1[fpRel], 'base64').toString('utf8')
        assert.equal(h.includes('本文-a'), true)
        assert.equal(h.includes('本文-b'), false)
        assert.deepEqual(t.b1, t.b0)
        return h
    }

    for (let [kind, fpRel] of [['rel', 'out.html'], ['rel-bare', 'out.html'], ['rel-sub', 'sub/out.html']]) {
        it(`① fpIn、fpOut為相對路徑(${kind}): 呼叫後切換工作目錄, 寫入呼叫當時之夾`, function() {
            chk(run(kind), fpRel)
        })
    }

    it('① imgFdLimit與圖片為相對路徑: 判定與改寫之圖片路徑皆依呼叫當時之夾', function() {
        let t = run('img-rel')
        let h = chk(t, 'out.html')
        assert.equal(h.includes(`src="${path.join(t.fds.a, 'p.png')}"`), true)
    })

    it('② funProcFpOut收到原字串; 原樣回傳者寫入呼叫當時之夾', function() {
        let t = run('proc-same')
        chk(t, 'out.html')
        assert.deepEqual(t.r.recv, ['./out.html'])
    })

    it('② funProcFpOut回傳另一相對路徑(非同步): 以呼叫當時之工作目錄為準', function() {
        let t = run('proc-rel')
        chk(t, 'out.html')
        assert.deepEqual(t.r.recv, ['./unused.html'])
    })

    it('③ 絕對路徑(fpOut與funProcFpOut之回傳): 與工作目錄無關', function() {
        chk(run('abs'), 'out.html')
        chk(run('proc-abs'), 'out.html')
    })

})
