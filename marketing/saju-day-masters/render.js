// 사용: node render.js <출력 폴더> <번호 0-9> [test]  → 화면을 ffmpeg로 바로 넘겨 소리 없는 MP4를 만든다
const {chromium}=require('playwright'),{spawn}=require('child_process'),path=require('path');
(async()=>{const [,,out,d,test]=process.argv,b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+path.join(__dirname,'reel.html')+'?d='+d);await p.evaluate(()=>document.fonts.ready);
const shot=async(t,f)=>{await p.evaluate(t=>seek(t),t);return p.screenshot({type:'jpeg',quality:94,...(f&&{path:f})})};
if(test){for(const [i,t] of [1.5,5,8,11.5,14.5,18.5].entries())await shot(t,`${out}/t${d}_${i}.jpg`);
 const over=await p.evaluate(()=>[...document.querySelectorAll('.s')].map((s,i)=>s.scrollHeight>s.clientHeight||s.scrollWidth>s.clientWidth?i:-1).filter(i=>i>=0));console.log(d,over.length?'넘침 '+over:'ok')}
else{const f=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-vf','scale=in_range=pc:out_range=tv','-color_range','tv','-c:v','libx264','-crf','17','-pix_fmt','yuv420p',`${out}/v${d}.mp4`],{stdio:['pipe','inherit','inherit']});
 for(let i=0;i<600;i++){const j=await shot(i/30);if(i==0)require('fs').writeFileSync(`${out}/cover-${+d+1}.jpg`,j);if(!f.stdin.write(j))await new Promise(r=>f.stdin.once('drain',r))}
 f.stdin.end();await new Promise(r=>f.on('close',r))}
await b.close()})();
