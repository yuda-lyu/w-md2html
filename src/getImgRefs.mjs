import path from 'path'
import uniq from 'lodash-es/uniq.js'
import isstr from 'wsemi/src/isstr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import cvMd from './_cvMd.mjs'
import { replaceTags, getAttr } from './_htmlScan.mjs'


/**
 * 列出Markdown內容實際引用之圖片
 *
 * 供轉檔前得知須備妥哪些圖檔(例如送往遠端轉檔時須夾帶者)。判讀與WMd2html轉檔時相同(同一段程式)：含md語法圖與原始<img>標籤之src，為圖表編號取代之後者；程式碼、註解、數學式、未被引用之註腳與清洗時移除之元素內之同形文字不算，src為空者亦不算。不讀取圖檔、不寫檔、不連網，圖檔不存在者照列；opt.imgFdLimit之限制不在本函數
 *
 * @param {String} md 輸入Markdown內容字串(不是檔案路徑)，非字串時reject 'invalid md: must be a string'
 * @param {Object} [opt={}] 輸入設定物件，預設{}。須為一般物件，給了而非一般物件(陣列、函數、原始值等)時reject 'invalid opt: must be a readable object'
 * @param {String} [opt.fdIn=process.cwd()] 輸入相對路徑之基準資料夾字串，即md檔所在資料夾，未給取目前工作目錄。給了須為非空且不含NUL字元之字串，否則reject 'invalid opt.fdIn: must be a non-empty string' 或 'invalid opt.fdIn: must not contain a NUL character'
 * @param {String} [opt.title=null] 輸入取代引用內{title}之字串，轉檔時為來源檔名(不含副檔名)，未給或非字串者{title}照原樣保留
 * @param {Boolean} [opt.debug=false] 輸入是否輸出警告布林值，須恰為true才生效，預設false。opt.title給了而非字串時警告(不含傳入之值)
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，格式為(msg, { fn, reason, key })=>{}，僅debug為true時使用，未給則用console.warn
 * @returns {Promise} 回傳Promise，resolve回傳陣列，依輸出html之出現順序，各項為{ ref, path }，同一ref只列一次：ref為md內所寫之引用(字元參照與百分比編碼不解碼，查詢字串與錨點不移除，{title}未取代)；path為本機圖之絕對路徑({title}已取代，解析規則同WMd2html)，非本機圖(https:、data:等通訊協定，協定相對//與錨點#)為空字串。reject回傳Error物件(說明在message)
 * @example
 *
 * import WMd2html from './src/WMd2html.mjs'
 * //import getImgRefs from 'w-md2html/src/getImgRefs.mjs'
 * //import WMd2html from 'w-md2html'
 *
 * async function test() {
 *
 *     let md = [
 *         '![甲](pics/a.png)',
 *         '',
 *         '<img src="{title}.png"> ![乙](https://example.com/b.png)',
 *         '',
 *         '`![丙](c.png)`',
 *     ].join('\n')
 *
 *     let r = await WMd2html.getImgRefs(md, { fdIn: '/docs', title: 'report' })
 *     console.log(r)
 *     // => [
 *     //   { ref: 'pics/a.png', path: '/docs/pics/a.png' },
 *     //   { ref: '{title}.png', path: '/docs/report.png' },
 *     //   { ref: 'https://example.com/b.png', path: '' }
 *     // ]
 *
 * }
 * test()
 *     .catch((err) => {
 *         console.log('catch', err)
 *     })
 *
 */
async function getImgRefs(md, opt = {}) {

    //check
    if (!isstr(md)) {
        throw new Error('invalid md: must be a string')
    }

    //rd
    let rd = getOptReader('w-md2html getImgRefs', opt, { keys: ['fdIn', 'title', 'debug', 'funLog'] })

    //fdIn, 路徑類: 給了而無效即拒, 不改用預設
    let fdIn = path.resolve(rd.strictPath('fdIn', ''))

    //title, 預設為{title}本身即照原樣保留
    let title = rd('title', '{title}', isstr, 'a string', 'none')

    //regImg, 各引用(不論是否為本機圖)皆登記, 編號為其於imgs之索引
    let imgs = []
    let ids = new Map()
    let regImg = ({ ref, fp }) => {
        if (ref === '') {
            return null
        }
        if (!ids.has(ref)) {
            ids.set(ref, imgs.push({ ref, path: fp }) - 1)
        }
        return ids.get(ref)
    }

    //cvMd
    let { html, phImg, attrOther } = await cvMd(md, { fdIn, nameIn: title, regImg, keepOther: true, texts: [title], optMd: {} })

    //原始<img>之非本機圖: 清洗後仍有src者改為佔位符之寫法, 使其與其餘引用同以src="佔位符"依序取出
    html = replaceTags(html, (m, name, attrs) => {
        let id = getAttr(attrs, attrOther)
        return id !== null && getAttr(attrs, 'src') !== null ? `src="${phImg}${id}"` : m
    })

    //依輸出之出現順序, md語法之非本機圖於佔位符前保留其協定
    let ms = html.matchAll(new RegExp(`src="(?:[A-Za-z][A-Za-z0-9+.-]+:|//|#)?${phImg}(\\d+)"`, 'g'))
    return uniq(Array.from(ms, (m) => imgs[m[1]]))
}


export default getImgRefs
