const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
const url=pathToFileURL(path.join(process.argv[2],'AVE-Loop.html')).href;
(async()=>{
 const br=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true});
 try{
  const context=await br.newContext({viewport:{width:1050,height:915},offline:true}),p=await context.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('requestfailed',r=>errs.push(r.url()));p.setDefaultTimeout(3100);
  const f=p.frameLocator('iframe').first(),l=s=>f.locator(s),click=async s=>l(s).first().click(),sel=async(s,v)=>l(s).selectOption(v);
  const saved=()=>l('.a-status[data-state=ok]').waitFor();
  const shot=async()=>{if(!process.env.SKIPIMG)console.log('PNG'+(await l('#ave-loop-desk').screenshot()).toString('base64'))}
  const name=async text=>{await click('.a-page .a-mini');await l('#ave-title').fill(text);await l('#ave-title').press('Enter')};
  const record=async n=>{await click('#ave-rec');await l('.a-pad').nth(n).click()};
  const goto=async n=>{await l('.a-doc').nth(n).click();await saved()};
  const state=async()=>{await saved();return p.evaluate(()=>{const k=Object.keys(localStorage).find(v=>v.includes('visualization-widget-state')&&!v.endsWith('size-v1'));return JSON.parse(localStorage.getItem(k)).privateContent})}
  const setFx=async (i,v)=>l('.a-panel input').nth(i).fill(String(v));
  await p.goto(url);
  await sel('#ave-look','dark');await name('Gece');await click('#ave-inc');await sel('#ave-kit',{index:2});await setFx(1,89);await click('.a-mute');
  await l('.a-banks button').nth(2).click();await record(6);await click('#ave-copy');await saved();
  assert.equal(await l('#ave-rec').getAttribute('aria-pressed'),'false');assert.equal(await l('#ave-play').getAttribute('aria-pressed'),'false');
  const pair=await state();assert.equal(pair.docs.length,2);const initial=pair.docs[0];
  assert.equal(initial.settings[0][1],89);assert(initial.muted[0]);assert.equal(initial.kit,2);assert.equal(initial.bpm,97);assert.equal(initial.data[2].length,16);assert(initial.last);
  assert.deepEqual({...initial,name:'Gece · Kopya',last:null},pair.docs[1]);
  await name('Hızlı versiyon');await click('#ave-dec');await click('#ave-dec');await sel('#ave-kit',{index:3});await setFx(2,91);await click('.a-mute');await l('.a-banks button').nth(3).click();await record(1);
  await click('#ave-new');await saved();const three=await state();assert.deepEqual(three.docs[0],initial);
  assert(three.docs[2].data.every(l=>l.length===0));assert.equal(three.docs[2].bpm,96);assert(three.docs[2].muted.every(m=>!m));assert.equal(three.docs[1].data[3].length,16);
  await name('Yeni fikir');await record(12);await click('#ave-play');await goto(0);
  assert.equal(await l('#ave-bpm').innerText(),'97 BPM');assert.equal(await l('#ave-kit').inputValue(),'808');assert.equal(await l('.a-track').first().getAttribute('data-muted'),'true');
  await shot();await goto(1);await click('.a-page .a-mini:last-child');await saved();
  const afterClose=await state();assert.equal(afterClose.docs[1].closed,true);
  await p.reload();await saved();assert.equal(await l('.a-doc').count(),2);
  assert.deepEqual((await state()).docs,afterClose.docs);await sel('#ave-closed','1');
  const reopened=await state();assert.equal(reopened.current,1);assert.deepEqual(reopened.docs[1],three.docs[1]);assert.equal(await l('#ave-bpm').innerText(),'95 BPM');
  await click('#ave-undo');let now=await state();assert.equal(now.docs[1].data[3].length,0);assert.deepEqual(now.docs[0],initial);assert(now.docs[2].last);
  await goto(0);await click('#ave-undo');now=await state();assert.equal(now.docs[0].data[2].length,0);assert.equal(now.docs[1].settings[2][2],91);assert(now.docs[2].last);
  console.log('PASS independent new, deep copy, name, transition while recording, per-draft undo, close, refresh and restore');
  await name('ŞĞÜçokuzunbirçalışmaadıı');await click('#ave-copy');
  for(const w of [1000,768,645,415,320]){
   await p.setViewportSize({width:w,height:1310});
   const ov=await l('#ave-loop-desk').evaluate(el=>[el,...el.querySelectorAll('button,div,select')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>n.className));
   assert.deepEqual(ov,[],'overflow '+w+' '+ov.join('/'));
  }
  await p.setViewportSize({width:1080,height:980});
  const p2=await context.newPage();p2.setDefaultTimeout(2600);await p2.goto(url);const f2=p2.frameLocator('iframe').first();await f2.locator('#ave-new').waitFor();
  await click('#ave-inc');const before=await state();await f2.locator('#ave-new').click();await f2.locator('.a-warning').waitFor();
  assert.deepEqual(await state(),before);await p2.close();console.log('PASS old browser window cannot overwrite more recent saves');
  for(let i=4;i<24;i++){await click('#ave-copy');await saved()}
  await click('#ave-new');assert.equal((await state()).docs.length,24);await p.reload();await saved();assert.equal(await l('.a-doc').count(),24);
  assert.deepEqual(errs,[]);console.log('PASS 24 drafts preserved with overflow protection and small screens');
 }finally{await br.close()}
})()
