// site/js/tables.js를 만드는 스크립트. 범위를 늘릴 때만 다시 돌린다.
// 준비(저장소 밖 빈 폴더): npm i lunar-javascript korean-lunar-calendar 뒤 이 파일을 복사해 node make-tables.cjs
const {Solar,Lunar}=require('lunar-javascript');const KLC=require('korean-lunar-calendar');const fs=require('fs');
// 절입 시각(UTC 분)
const M0=Date.UTC(1919,0,1)/6e4;const set=new Map();
const want={'小寒':0,'立春':1,'惊蛰':2,'清明':3,'立夏':4,'芒种':5,'小暑':6,'立秋':7,'白露':8,'寒露':9,'立冬':10,'大雪':11,'XIAO_HAN':0,'LI_CHUN':1,'JING_ZHE':2,'DA_XUE':11};
for(let y=1918;y<=2052;y++){const t=Solar.fromYmd(y,6,15).getLunar().getJieQiTable();for(const k in t){if(!(k in want))continue;const s=t[k];const u=Date.UTC(s.getYear(),s.getMonth()-1,s.getDay(),s.getHour(),s.getMinute(),s.getSecond())/6e4-480;const Y=s.getYear();set.set((Y-1919)*12+want[k],Math.round(u))}}
const N=(2051-1919)*12;let str='';const arr=[];
for(let i=0;i<N;i++){const u=set.get(i);if(u==null)throw i;arr.push(u);const d=u-M0-Math.round(i*43829.07)+5000;if(d<0||d>46655)throw 'range'+d;str+=d.toString(36).padStart(3,'0')}
// 음력
const C=KLC.default||KLC;const c=()=>new C();const jd=(y,m,d)=>Date.UTC(y,m-1,d)/864e5;
const sol=(y,m,d,l)=>{const k=c();if(!k.setLunarDate(y,m,d,l))return null;const s=k.getSolarCalendar();return jd(s.year,s.month,s.day)};
const Y=[];const start=sol(1919,1,1,false);let cur=start;
for(let y=1919;y<=2049;y++){let leap=0;for(let m=1;m<=12;m++){const k=c();if(k.setLunarDate(y,m,1,true)&&k.getLunarCalendar().intercalation)leap=m}
 const months=[];for(let m=1;m<=12;m++){months.push([m,false]);if(m===leap)months.push([m,true])}
 let bits=0;months.forEach(([m,l],i)=>{const a=sol(y,m,1,l);if(a!==cur)throw `gap ${y} ${m} ${l} ${a-cur}`;const big=!!sol(y,m,30,l);if(big)bits|=1<<i;cur+=big?30:29});
 Y.push((bits*16+leap).toString(36).padStart(4,'0'))}
// 한국 표준시
const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const off=u=>{const p=Object.fromEntries(f.formatToParts(new Date(u*6e4)).map(x=>[x.type,+x.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)/6e4-u};
const tr=[];let po=off(M0);tr.push([M0,po]);for(let u=M0;u<Date.UTC(1990,0,1)/6e4;u+=30){const o=off(u);if(o!==po){tr.push([u,o]);po=o}}
console.error(tr.map(([u,o])=>new Date(u*6e4).toISOString()+' '+o).join('\n'),process.versions.tz);
fs.writeFileSync('tables.js',`// 만세력 계산용 표. saju-web/README.md의 "계산 근거" 참고. 직접 고치지 않는다.\n// 1919~2050년 열두 절기가 드는 시각(UTC, 분). 평균 간격과의 차이를 세 글자씩 적었다.\nexport const TERM_START = ${M0};\nexport const TERMS = "${str}";\n// 음력 1919~2049년. 네 글자마다 한 해(큰달 표시 × 16 + 윤달).\nexport const LUNAR_START = ${start};\nexport const LUNAR = "${Y.join('')}";\n// 한국 표준시와 서머타임이 바뀐 때 [UTC 분, UTC와의 차이(분)]\nexport const ZONES = ${JSON.stringify(tr)};\n`);
for(const y of [2024,2025,2026,2027])console.error(y,'입춘',new Date((arr[(y-1919)*12+1]+540)*6e4).toISOString());
