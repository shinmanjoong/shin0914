const {chromium}=require('playwright');const fs=require('fs');
const img='data:image/png;base64,'+fs.readFileSync(process.argv[2]+'/jan-1.png').toString('base64');
const html=`<html><body style="margin:0;width:1000px;height:1500px;background:#1C2640;font-family:'Liberation Serif',serif;color:#FAF5EA;position:relative;overflow:hidden">
<svg style="position:absolute;left:80px;top:70px" width="70" height="70" viewBox="0 0 64 64"><path d="M40 14a18 18 0 1 0 10 30A20 20 0 0 1 40 14z" fill="#F2C14E"/></svg>
<div style="position:absolute;left:170px;top:88px;font-size:38px;letter-spacing:1px">Moon &amp; Calm</div>
<div style="position:absolute;left:80px;right:80px;top:180px;font-size:74px;line-height:1.05;font-weight:bold">A free large print puzzle page, every month</div>
<div style="position:absolute;left:80px;right:80px;top:360px;font-family:'Liberation Sans',sans-serif;font-size:36px;color:#F2C14E">By email · Print at home · Answers included</div>
<img src="${img}" style="position:absolute;left:190px;top:450px;width:620px;transform:rotate(-3deg);box-shadow:0 18px 40px rgba(0,0,0,.45);border-radius:4px">
<div style="position:absolute;left:0;right:0;bottom:0;height:200px;background:#F2C14E;color:#1C2640;text-align:center;font-family:'Liberation Sans',sans-serif">
<div style="padding-top:42px;font-size:46px;font-weight:bold">Sign up free</div>
<div style="font-size:36px;margin-top:12px">moonandcalm.beehiiv.com</div></div>
</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1000,height:1500}});await p.setContent(html);await p.screenshot({path:process.argv[3]});await b.close();})();
