const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'))
const pages=[
 ['gelisim','Gelişim günlüğü','GELISIM.md'],
 ['eskiz','İlk eskizler','Tasarim-Arsivi/Ilk-fikirler.md'],
 ['kilavuz','Kullanım','README.md'],
 ['plan','Ürün planı','AVE-Loop-plan.md'],
 ['devam','Devam notları','DEVAM.md'],
 ['tema','Tasarım rehberi','Temalar/Tasarım rehberi.md']
]
async function run(){
const {marked}=await import(pathToFileURL(require.resolve('marked')).href)
const link=(file,id,label)=>'<a href="#'+id+'">'+label+'</a>'
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/^\uFEFF/,'')
const html=pages.map(([key,label,file])=>{
 let body=marked.parse(read(file),{gfm:true})
 body=body.replace(/href="([^"]+)"/g,(all,href)=>{
   if(/^(https?:|#)/.test(href))return all
   const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),decodeURIComponent(href)))
   if(target.startsWith('..')||!fs.existsSync(path.join(root,target)))throw Error('Eksik bağlantı '+target)
   const local=pages.find(p=>p[2]===target)
   return 'href="'+(local?'#'+local[0]:encodeURI(target))+'"'
 })
 if(key==='plan')body=body.replace('<h2>İlk dakikan</h2>','<blockquote><strong>Buradan sonrası ürün hedeflerini anlatıyor.</strong> Hazır ses setleri, tam proje yedeği ve WAV çıktısı henüz geliştirme aşamasına gelmedi.</blockquote><h2>İlk dakika için hedef</h2>')
 return '<article id="'+key+'">'+body.replaceAll('<table>','<div class="scroller"><table>').replaceAll('</table>','</table></div>')+'<footer><a href="BASLA.html">← Tasarım arşivine dön</a><a href="'+encodeURI(file)+'" download>Metni indir · '+path.basename(file)+'</a></footer></article>'
}).join('\n')
const content=`<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AVE Loop · Proje notları</title>
<style>
*{box-sizing:border-box}body{background:#191b1b;color:#e7ebea;font:16px/1.65 "Segoe UI",Tahoma,sans-serif;margin:0;overflow-wrap:anywhere}
header{background:#313433;border-top:1px solid #636665;border-bottom:1px solid #111}
header div,nav,article{width:min(900px,94%);margin:auto}
header div,footer,nav{display:flex;align-items:center;flex-wrap:wrap;gap:10px 20px}
header div,footer{padding:12px 0;justify-content:space-between;font-size:14px}header b{font-size:18px}
nav{gap:5px;margin:17px auto}nav a{border:1px solid;border-color:#5f6865 #111 #111 #5f6865;background:#303332;color:#eee;padding:6px 11px;text-decoration:none;font:14px/1.5 Tahoma,sans-serif}
a{color:#78e1d1;text-underline-offset:3px}a:hover{color:white}nav a[aria-current]{box-shadow:inset 0 -3px #60d8c2;background:#22403c;color:#9df9e8}
article{padding:clamp(15px,4vw,40px);margin-bottom:30px;background:#252827;border:1px solid #545857;box-shadow:0 2px 0 #080909}
h1,h2,h3{line-height:1.25;color:#fafafa}h1{font-size:clamp(23px,4vw,31px);margin:0 0 18px}
h2{margin:30px 0 14px;padding-top:15px;border-top:1px solid #505655;font-size:21px;color:#8be4d3}h3{font-size:17px}
ol,ul{padding-left:22px}li+li{margin-top:6px}p{margin:12px 0}
pre,.scroller{overflow:auto}code,pre{background:#181b1a;color:#e7fff9;font:14px/1.6 Consolas,monospace}pre{padding:14px}
blockquote{margin:18px 0;border-left:4px solid #6bdfc8;background:#1c3430;padding:10px 17px}
table{width:100%;border-collapse:collapse;font-size:15px}th,td{padding:8px 10px;border:1px solid #545b59;text-align:left;vertical-align:top}th{background:#354442}tr:nth-child(even){background:#2d302f}
footer{border-top:1px solid #535856;margin-top:24px;padding-bottom:0}
@media(max-width:600px){body{font-size:15px}nav a{font-size:13px;padding:6px 9px}td,th{font-size:13px;padding:6px}header div{gap:6px 10px}}
@media print{header,footer,nav{display:none}body,article{background:#fff;color:#111;border:0;box-shadow:none;width:auto}article *{color:#111!important;background:#fff!important}pre{white-space:pre-wrap}}
</style></head><body>
<header><div><b>AVE Loop</b><a href="BASLA.html">← Tasarım arşivi</a><a href="AVE-Loop.html">Stüdyoyu aç ↗</a></div></header>
<nav aria-label="Proje notları">${pages.map(([id,label,file])=>link(file,id,label)).join('')}</nav>
<main>${html}</main>
<script>
function show(){
 const page=[...document.querySelectorAll('article')].find(p=>'#'+p.id===location.hash)||document.querySelector('article')
 for(const p of document.querySelectorAll('article'))p.hidden=p!==page
 for(const a of document.querySelectorAll('nav a')){if(a.hash==='#'+page.id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 document.title='AVE Loop · '+page.querySelector('h1').textContent
 window.scrollTo(0,0)
}
addEventListener('hashchange',show);show();addEventListener('load',()=>window.scrollTo(0,0))
</script></body></html>`
fs.writeFileSync(path.join(root,'Notlar.html'),content)
console.log('Notlar.html',pages.length,content.length)
}
run().catch(e=>{console.error(e);process.exitCode=1})
