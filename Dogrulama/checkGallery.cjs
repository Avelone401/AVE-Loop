const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL,fileURLToPath}=require('node:url'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'))
const url=f=>pathToFileURL(path.join(root,f)).href;
(async()=>{
 const br=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true,args:['--mute-audio']})
 try{
  const p=await br.newPage({viewport:{width:1220,height:900},offline:true}),errors=[],links=new Set(),photos=new Set(),demos=new Set()
  p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url().slice(0,130)));p.setDefaultTimeout(4000)
  const collect=async()=>{for(const a of await p.locator('a').evaluateAll(ls=>ls.map(l=>l.href)))if(a.startsWith('file:'))links.add(a)}
  const fit=async()=>{for (const w of [1220,960,851,770,541,420,360,320]){
   await p.setViewportSize({width:w,height:900});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w)
  }await p.setViewportSize({width:1220,height:900})}
  const shot=async()=>{if(!process.env.SKIPIMG)console.log('PNG'+(await p.screenshot()).toString('base64'))}
  await p.goto(url('BASLA.html'));await p.locator('#photo').evaluate(n=>n.decode());await shot();await fit()
  const stages=p.locator('.versions button');assert.equal(await stages.count(),7)
  for(let i=0;i<7;i++){
   await stages.nth(i).click()
   demos.add(await p.locator('#open').evaluate(n=>n.href))
   const panels=p.locator('#panels button'),n=await panels.count()
   for(let k=0;k<Math.max(n,1);k++){
    if(n)await panels.nth(k).click()
    for(let t=0;t<2;t++){
     await p.locator('#looks button').nth(t).click()
     const photo=await p.locator('#photo').evaluate(async img=>{await img.decode();return img.src})
     assert.equal(photo,await p.locator('#zoom').evaluate(n=>n.href))
     assert(photo.endsWith(t?'-koyu.png':'-tetos.png'))
     photos.add(photo);await collect()
    }
   }
  }
  assert.equal(photos.size,20);assert.equal(demos.size,7)
  await p.locator('a[href="Notlar.html#gelisim"]').click()
  await p.locator('#gelisim').waitFor();await collect();await shot()
  const sections=await p.locator('nav a').evaluateAll(links=>links.map(l=>l.hash));assert.equal(sections.length,6)
  for(const hash of sections){
   await p.locator('nav a[href="'+hash+'"]').click()
   await p.locator(hash).waitFor()
   assert.equal(await p.locator('article:visible').count(),1)
   assert.equal(await p.locator(hash+' h1').count(),1)
   await fit()
  }
  for(const l of links){
   assert(fs.existsSync(fileURLToPath(l)),l)
   assert(!path.relative(root,fileURLToPath(l)).startsWith('..'),l)
   const fragment=new URL(l).hash
   if(fragment)assert(sections.includes(fragment),l)
  }
  assert.deepEqual(errors,[]);console.log('PASS offline, 320-1220 px, '+photos.size+' images, '+demos.size+' demos, '+sections.length+' guides and '+links.size+' internal links.')
 }finally{await br.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
