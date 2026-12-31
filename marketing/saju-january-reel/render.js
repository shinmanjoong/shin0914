// 화면을 JPG로 뽑는다. 사용: node render.js <reel.html 절대 경로> <출력 폴더> all
const {chromium}=require('playwright');(async()=>{const [,,html,out,mode]=process.argv;const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});await p.goto('file://'+html);await p.evaluate(()=>document.fonts.ready);
const ts=mode=='all'?[...Array(750)].map((_,i)=>i/30):[1,5.2,7.6,10.5,15,19,23];
for(let i=0;i<ts.length;i++){await p.evaluate(t=>seek(t),ts[i]);await p.screenshot({path:`${out}/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:94})}
console.log(await p.evaluate(()=>[...document.querySelectorAll('.s')].map(s=>[s.scrollWidth-s.clientWidth,s.scrollHeight-s.clientHeight])));await b.close()})()
