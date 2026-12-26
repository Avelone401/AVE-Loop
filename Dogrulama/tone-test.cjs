const fs=require('fs'),{chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url');
const [root,source]=process.argv.slice(2);
const url=name=>pathToFileURL(path.join(root,name)).href;
(async()=>{
 const br=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true});
 try{
 const p=await br.newPage({viewport:{width:1024,height:830},offline:true}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url().slice(0,90)));p.setDefaultTimeout(2300);
 const screenshot=async loc=>{if(!process.env.SKIPIMG) console.log('PNG'+(await loc.screenshot()).toString('base64'))};
 const change=async(loc,hex)=>{await loc.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))},hex)};
 const color=loc=>loc.evaluate(el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).color]);
 await p.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>'+fs.readFileSync(source,'utf-8'));
 await screenshot(p.locator('#ave-loop-desk'));
 for(const w of [1024,812,736,676,540,420,355,320]){await p.setViewportSize({width:w,height:1400});assert.equal(await p.evaluate(()=>document.body.scrollWidth),w)}
 await p.setViewportSize({width:960,height:845});
 for(const app of [true,false]){
  await p.goto(url(app?'AVE-Loop.html':'Eklenti-katalogu.html'));
  const f=app?p.frameLocator('iframe').first():p;
  const theme=f.locator(app?'#ave-look':'#look'),tone=f.locator(app?'#ave-tone':'#tone'),reset=f.locator(app?'#ave-default-tone':'#reset-tone'),pick=f.locator(app?'.a-pad[aria-pressed=true]':'#filters button[aria-pressed=true]');
  console.log('Initial '+await theme.inputValue());await theme.selectOption({index:1});
  await tone.waitFor();await change(tone,'#ffbb55');assert.equal((await color(pick))[0],'rgb(255, 187, 85)');
  if(!app)await screenshot(p.locator('header'));
  await theme.selectOption({index:0});assert(!await tone.isVisible());assert.equal((await color(pick))[0],'rgb(186, 59, 82)');
  await theme.selectOption({index:1});assert.equal(await tone.inputValue(),'#ffbb55');
  await p.waitForTimeout(250);await p.reload();await tone.waitFor();assert.equal(await tone.inputValue(),'#ffbb55');
  for(const v of ['#000000','#ffffff','#0000ff','#777777','#ff0450','#ffbb55']){
   await change(tone,v);const colors=await color(pick);const [a,b]=colors.map(s=>s.match(/[0-9]+/g).map(x=>Number(x)/255).reduce((l,c,i)=>l+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),0));assert((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5)
  }
  await reset.click();assert.equal(await tone.inputValue(),'#63dfca');
  console.log('PASS '+(app?'AVE Loop':'Catalog')+' theme, reload, contrast, reset');
  if(app){
   await f.locator('#ave-wave').click();
   await f.locator('.a-banks button').nth(2).click();await f.locator('#ave-rec').click();await f.locator('.a-pad').nth(12).click();await f.locator('#ave-play').click();
   assert.equal(await f.locator('.a-lane').nth(2).locator('i').count(),32);await f.locator('#ave-undo').click();assert.equal(await f.locator('.a-lane').nth(2).textContent(),'Boş');
  }else{
   assert.equal(await f.locator('#rows .line').count(),54);
   await f.locator('#q').fill('yanki');assert.equal(await f.locator('#rows .line').count(),5);
   await f.locator('#rows button').first().click();await f.locator('#stars').click();assert.equal(await f.locator('#rows .line').count(),1);
   await f.locator('#clear').click();await p.setViewportSize({width:320,height:830});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
  }
 }
 assert.deepEqual(errors,[]);console.log('No offline errors')
 }finally{await br.close()}
})()
