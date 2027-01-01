import fs from 'fs'
import path from 'path'
import WMd2html from '../../src/WMd2html.mjs'


//unit-latePath.test.mjs之子行程: 於甲夾呼叫WMd2html後立即切換至乙夾, 等轉換結束後以stdout最後一行輸出JSON結果
//  另起行程: process.chdir對整個行程有效, 不於mocha行程內切換
//引數: <甲夾絕對路徑> <乙夾絕對路徑> <案名>


let [fdA, fdB, kind] = process.argv.slice(2)

let recv = [] //funProcFpOut收到之fpOut

//各案: fpIn與fpOut為傳入之值, opt為選項
let cases = {
    'rel': () => ({ fpIn: './in.md', fpOut: './out.html' }),
    'rel-bare': () => ({ fpIn: 'in.md', fpOut: 'out.html' }),
    'rel-sub': () => ({ fpIn: 'in.md', fpOut: 'sub/../sub/out.html' }),
    'abs': () => ({ fpIn: path.join(fdA, 'in.md'), fpOut: path.join(fdA, 'out.html') }),
    'proc-same': () => ({
        fpIn: './in.md',
        fpOut: './out.html',
        opt: {
            funProcFpOut: (msg) => {
                recv.push(msg.fpOut)
                return msg.fpOut
            },
        },
    }),
    'proc-rel': () => ({
        fpIn: './in.md',
        fpOut: './unused.html',
        opt: {
            funProcFpOut: async (msg) => {
                recv.push(msg.fpOut)
                return './out.html'
            },
        },
    }),
    'proc-abs': () => ({
        fpIn: './in.md',
        fpOut: './unused.html',
        opt: {
            funProcFpOut: (msg) => {
                recv.push(msg.fpOut)
                return path.join(fdA, 'out.html')
            },
        },
    }),
    'img-rel': () => ({ fpIn: './img.md', fpOut: './out.html', opt: { imgConvertToBase64: false, imgFdLimit: './' } }),
}

async function main() {
    let c = cases[kind]()

    process.chdir(fdA)
    let pm = WMd2html(c.fpIn, c.fpOut, c.opt)
    process.chdir(fdB)

    let r = {}
    try {
        r.ret = await pm
    }
    catch (err) {
        r.err = String(err && err.message)
    }
    r.recv = recv
    r.cwd = fs.realpathSync.native(process.cwd())
    console.log(JSON.stringify(r))
}

main()
