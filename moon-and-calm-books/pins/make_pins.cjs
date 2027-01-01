// Usage: node make_pins.cjs <folder with page PNGs>. Render those first: pdftoppm -r 150 -png -f 1 -l 1 public/free/<name>.pdf <folder>/<name>
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const src=process.argv[2],F=path.join(__dirname,'../../moon-and-calm/public/fonts');
const b64=f=>fs.readFileSync(f).toString('base64');
const PINS=[
 {out:'pin-psalm-23-word-search',img:'free-bible-word-search-psalm-23-1.png',h:'Psalm 23<br>word search',s:'Free large print page to print. Answer key included.',bg:'#24513F',fg:'#FFFDF8',strip:'#173629'},
 {out:'pin-easy-sudoku',img:'free-large-print-sudoku-1.png',h:'Easy sudoku<br>in giant print',s:'One free page to print. Answer key included.',bg:'#F2C14E',fg:'#1C2640',strip:'#1C2640'},
 {out:'pin-easy-maze',img:'free-large-print-maze-1.png',h:'An easy maze<br>with wide paths',s:'Free large print page to print. Answer key included.',bg:'#1C2640',fg:'#FFFDF8',strip:'#0F1629'},
 {out:'pin-winter-coloring',img:'free-winter-coloring-page-1.png',h:'Snow bunny<br>coloring page',s:'Bold, easy lines. Free to print.',bg:'#C6DCEB',fg:'#1C2640',strip:'#1C2640'}];
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:1000,height:1500}});
for(const x of PINS){await p.setContent(`<style>
@font-face{font-family:L;src:url(data:font/woff2;base64,${b64(F+'/literata-latin-500-normal.woff2')})}
@font-face{font-family:A;src:url(data:font/woff2;base64,${b64(F+'/atkinson-hyperlegible-latin-700-normal.woff2')})}
*{box-sizing:border-box;margin:0}body{width:1000px;height:1500px;background:${x.bg};color:${x.fg};position:relative;overflow:hidden}
h1{font:500 104px/1.04 L;letter-spacing:-.02em;padding:56px 90px 0}p{font:700 33px/1.3 A;padding:22px 90px 0}
img{position:absolute;left:90px;top:392px;width:820px;box-shadow:0 14px 40px rgba(0,0,0,.28)}
div{position:absolute;left:0;right:0;bottom:0;height:98px;background:${x.strip};color:#fff;font:700 32px/98px A;padding:0 90px;display:flex;justify-content:space-between}
</style><h1>${x.h}</h1><p>${x.s}</p><img src="data:image/png;base64,${b64(path.join(src,x.img))}"><div><span>Moon &amp; Calm</span><span>Free printables</span></div>`);
await p.evaluate(()=>document.fonts.ready);console.log(x.out,await p.evaluate(()=>Math.round(document.querySelector('p').getBoundingClientRect().bottom)));
await p.screenshot({path:path.join(__dirname,x.out+'.png')});}await br.close()})()
