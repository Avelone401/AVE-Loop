const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict')
const url=pathToFileURL(path.join(process.argv[2],'AVE-Loop.html')).href;
function fixture(){
 const n=16000,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(n*2+36,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(n,24);b.writeUInt32LE(n*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
 for(let i=0;i<n;i++)b.writeInt16LE(Math.floor((Math.random()-.5)*1800),44+2*i)
 return {name:'QA-ses-kontrol.wav',mimeType:'audio/wav',buffer:b}
}
(async()=>{const br=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true,args:['--mute-audio']});
try{
 const p=await br.newPage({viewport:{width:1120,height:1150},offline:true});p.setDefaultTimeout(3500);
 const errors=[];p.on('pageerror',e=>{console.log('error',e);errors.push(e.message)});p.on('requestfailed',e=>errors.push(e.url()))
 await p.addInitScript(()=>{
  window.notes=[];const original=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...params){window.notes.push(params);return original.apply(this,params)}
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(...a){
   if(a[0] instanceof AudioDestinationNode){
    window.analysis=this.context.createAnalyser();connect.call(this,window.analysis)
   }
   return connect.apply(this,a)
  }
 })
 await p.goto(url)
 const f=p.frameLocator('iframe').first(),l=s=>f.locator(s),click=s=>l(s).first().click(),txt=s=>l(s).innerText(),saved=()=>l('.a-status[data-state=ok]').waitFor();
 const notes=()=>l('#ave-clip').evaluate(()=>window.notes)
 assert.equal(await txt('#ave-ms'),'30 ms geç')
 await l('.a-modes button').nth(1).click();assert.equal(await txt('#ave-ms'),'30 → 15 ms geç')
 await l('.a-modes button').nth(2).click();assert.equal(await txt('#ave-ms'),'30 → 0 ms')
 await click('.a-modes button');assert.equal(await txt('#ave-ms'),'30 ms geç')
 console.log('PASS reversible timing demo')
 await click('#ave-new');await l('.a-pad').nth(12).click()
 await click('#ave-import');await l('#ave-file').setInputFiles(fixture());await l('#ave-listen:enabled').waitFor()
 await l('#ave-in').fill('0.85');await l('#ave-out').fill('0.50');await click('#ave-listen');assert.equal((await notes()).length,0)
 await l('#ave-in').fill('0.1');await l('#ave-out').fill('0.7')
 await click('#ave-listen');await p.waitForTimeout(160)
 assert.equal((await notes())[0][1],0.1);assert.equal((await notes())[0][2],0.6)
 const rms=()=>l('#ave-clip').evaluate(()=>{const a=window.analysis,b=new Float32Array(a.fftSize);a.getFloatTimeDomainData(b);return Math.sqrt(b.reduce((s,x)=>s+x*x,0)/b.length)})
 let raw=await rms();console.log('RMS',raw);assert(raw>0)
 await click('#ave-take');await l('.a-panel input').nth(2).fill('100')
 await l('.a-pad').nth(12).click();await p.waitForTimeout(300);let filt=await rms();console.log('filtered',filt);assert(filt<raw*.55)
 await click('#ave-bypass');await l('.a-pad').nth(12).click();await p.waitForTimeout(150);assert((await rms())>filt)
 await click('#ave-bypass');await l('#ave-add').selectOption('2');assert.equal(await l('.a-effect').count(),3)
 await l('.a-effect').nth(2).locator('button').nth(1).click()
 assert.equal(await l('.a-effect').nth(1).locator('input').getAttribute('aria-label'),'Tekrar')
 await l('.a-effect').nth(1).locator('button').first().click()
 await click('#ave-rec');await p.keyboard.press('z');await p.waitForTimeout(68);await p.keyboard.press('z')
 const n=(await notes()).length;console.log('registered input events',n,await txt('#ave-ms'))
 await p.waitForTimeout(2790);assert((await notes()).length>=n+2)
 await click('#ave-play');await saved()
 const v=await p.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.includes('widget-state')&&!k.endsWith('size-v1')))).privateContent)
 assert(!JSON.stringify(v).includes('QA-ses'));assert.equal(v.docs[v.current].events[0].length,8)
 const pos=parseInt(v.docs[v.current].events[0].slice(4),36);assert(pos>16&&pos<65536)
 console.log('PASS local audio, trim, effects order, bypass, substep capture, replay of same pad twice')
 await click('#ave-copy');await l('.a-pad').nth(12).click();assert((await notes()).length>=n+3)
 await click('#ave-import');await click('#ave-unlink');assert.equal(await l('.a-custom').count(),0);await l('.a-doc').nth(1).click();assert.equal(await l('.a-custom').count(),1)
 await saved();await p.reload();await saved();assert.equal(await l('.a-custom').count(),0);assert.equal(await l('.a-effect').count(),3);assert.equal(await l('.a-pin').count(),2)
 assert.deepEqual(errors,[]);console.log('PASS no file content persisted, reload preserved chain + timestamps')
}finally{await br.close()}})()
