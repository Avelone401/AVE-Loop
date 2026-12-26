const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
const url=pathToFileURL(path.join(process.argv[2],'AVE-Loop.html')).href;
(async()=>{
 const br=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true});
 try{
 const p=await br.newPage({viewport:{width:1120,height:910},offline:true});p.setDefaultTimeout(2800);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',e=>errors.push(e.url()));
 await p.goto(url)
 const f=p.frameLocator('iframe').first(),l=s=>f.locator(s),click=async s=>l(s).first().click();
 const saved=()=>l('.a-status[data-state=ok]').waitFor()
 await l('#ave-grid').waitFor();
 assert.equal(await l('.a-step').count(),64);assert.equal(await l('.a-step.hit').count(),3)
 await l('.a-pad').nth(13).click();assert.equal(await l('.a-step.hit').count(),2)
 await click('#ave-new');assert.equal(await l('.a-step.hit,.a-step.other').count(),0)
 await click('#ave-rec');
 await l('.a-pads').evaluate(g=>{g.children[1].click();g.children[4].click()})
 await click('#ave-play');await saved();
 assert.equal(await l('.a-step.hit.multi').count(),1)
 await l('.a-pad').nth(1).click();assert.equal(await l('.a-step.hit.multi').count(),1)
 await click('#ave-wave');await saved();assert.equal(await l('.a-steps').count(),0);assert.equal(await l('.a-lane i').count(),32)
 await p.reload();await saved();assert.equal(await l('#ave-wave').getAttribute('aria-pressed'),'true')
 await click('#ave-grid');await saved();assert.equal(await l('.a-step.hit.multi').count(),1)
 await click('#ave-undo');await saved();assert.equal(await l('.a-step.other,.a-step.hit').count(),0)
 console.log('PASS 4 by 16 grid, pad emphasis, simultaneous entries, view switch and restoration, undo')
 const key=await p.evaluate(()=>Object.keys(localStorage).find(x=>x.includes('visualization-widget-state')&&!x.endsWith('size-v1')))
 const current=async()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
 const seed=async obj=>{await p.evaluate(([k,o])=>localStorage.setItem(k,JSON.stringify(o)),[key,obj]);await p.reload();await saved()}
 const old=await current();old.privateContent.version=2;delete old.privateContent.grid
 for(const d of old.privateContent.docs){for(const k of ['rack','bypass','events','snap'])delete d[k]}
 old.privateContent.docs[1].data[0]=[24,7,4,5,18,6,13,4,24,8,9,3,19,6,12,3]
 await seed(old);await click('#ave-copy');await saved();assert.deepEqual((await current()).privateContent.docs[2].data[0],old.privateContent.docs[1].data[0])
 console.log('PASS old session retained')
 const full=await current(),a=full.privateContent.docs[0]
 full.privateContent.version=3
 for(const k of ['rack','bypass','events','snap'])delete a[k]
 full.privateContent.docs=Array.from({length:24},(_,j)=>({...a,name:'Kayıt '+j,step:8,data:[0,1,2,3].map(()=>Array(16).fill(65567)),last:{i:0,old:Array(16).fill(65567),mute:false}}))
 full.privateContent.docs.forEach(d=>{d.data=d.data.map(r=>r.map(x=>x.toString(36).padStart(4,'0')).join(''));d.last.old=d.data[0]})
 full.privateContent.packed=true
 await seed(full);await click('#ave-inc');await saved()
 assert.equal((await current()).privateContent.packed,true)
 await p.reload();await saved();assert.equal(await l('.a-doc').count(),24);assert.equal(await l('.a-step.hit,.a-step.other').count(),64)
 console.log('PASS all 24 workspaces full, compact storage after reload')
 assert.deepEqual(errors,[])
 }finally{await br.close()}
})()
