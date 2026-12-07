const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.SNAP_TEST_URL || 'http://127.0.0.1:3215';
const tile=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+hM2kAAAAASUVORK5CYII=','base64');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try {
const results=await Promise.all([['pin',320,568],['pin',390,844],['pin',430,932],['pin',844,390],['denied',390,844],['no-tiles',390,844]].map(async([mode,width,height])=>{
 const p=await b.newPage({...devices['iPhone 13'],defaultBrowserType:undefined, viewport:{width,height},reducedMotion:'reduce'});
 p.setDefaultTimeout(12000);
 const errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(mode=>{
   window.testPopups=[];window.gpsRequests=0;
   window.open=url=>{window.testPopups.push(url);return {opener:null};};
   navigator.geolocation.getCurrentPosition=(ok,fail)=>{window.gpsRequests++;if(mode==='denied')fail({code:1});else ok({coords:{latitude:17.385,longitude:78.4867,accuracy:12}})};
 },mode);
 await p.route('https://tile.openstreetmap.org/**',route=>mode==='no-tiles'?route.abort():route.fulfill({status:200,contentType:'image/png',body:tile}));
 await p.goto(new URL('/',base).href,{waitUntil:'domcontentloaded'});
 await p.locator('#home').getByRole('button',{name:'Book now'}).tap();
 const d=p.getByRole('dialog',{name:'Book a reel shoot'}),next=d.getByRole('button',{name:'Continue',exact:true});
 await next.tap();const date=d.getByLabel('Event date',{exact:true});await date.fill(await date.getAttribute('min'));await next.tap();
 await d.getByLabel('Full name',{exact:true}).fill('QA Dummy');await d.getByLabel('Mobile number',{exact:true}).fill('0000000000');await d.getByRole('checkbox').check();await next.tap();
 assert.equal(await p.evaluate(()=>window.gpsRequests),0);
 assert.ok(await d.getByRole('button',{name:'Drop a pin'}).isVisible());
 await d.getByRole('button',{name:'Drop a pin'}).tap();
 const map=d.getByRole('region',{name:'Interactive venue map'});
 await map.waitFor();
 assert.equal(await p.evaluate(()=>window.gpsRequests),1);
 assert.ok(await next.isDisabled());
 async function checkFooter() {
  assert.ok(await next.evaluate(e=>{
   const b=e.getBoundingClientRect(), v=window.visualViewport;
   return b.top>=v.offsetTop && b.bottom<=v.offsetTop+v.height && b.height>=44 &&
    e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
  }));
 }
 await checkFooter();
 assert.equal(await map.locator('img[alt="Venue pin"]').count(),0);
 let confirmed;
 if(mode==='pin'){
   await d.getByText('Map centered near you.',{exact:false}).waitFor();
   await d.getByRole('button',{name:'Place pin at center'}).tap();
   await d.getByText('Selected pin: 17.385000, 78.486700',{exact:true}).waitFor();
   assert.ok(await next.isEnabled());
   await map.evaluate(el=>el.scrollIntoView({block:'center'}));
   const rect=await map.boundingBox();
   await map.tap({position:{x:Math.round(rect.width*.65),y:Math.round(rect.height*.55)}});
   const draft=d.getByText('Selected pin:',{exact:false});
   const first=(await draft.textContent()).replace('Selected pin: ','');
   assert.notEqual(first,'17.385000, 78.486700');
   const marker=map.locator('img[alt="Venue pin"]');
   await marker.waitFor();
   await marker.scrollIntoViewIfNeeded();
   const pin=await marker.boundingBox();
   const session=await p.context().newCDPSession(p);
   const x=Math.round(pin.x+12), y=Math.round(pin.y+16);
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let i=1;i<=6;i++) await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+i*4,y:y+i*3}]});
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await p.waitForTimeout(120);
   const moved=(await draft.textContent()).replace('Selected pin: ','');
   assert.notEqual(moved,first);
   assert.ok(await next.isEnabled());
   await checkFooter();
   assert.ok(await map.isVisible());
   await next.tap();
   const review=new URL(await d.getByRole('link',{name:'Open in Google Maps'}).getAttribute('href'));
   confirmed=review.searchParams.get('query');
   assert.notEqual(confirmed,'17.385,78.4867');
   assert.equal(confirmed.split(',').map(n=>Number(n).toFixed(6)).join(', '),moved);
 }else if(mode==='denied'){
   await d.getByText('GPS wasn’t available.',{exact:false}).waitFor();
   await d.getByRole('button',{name:'Place pin at center'}).tap();
   assert.ok(await next.isEnabled());
   await checkFooter();
   assert.ok(await map.isVisible());
   await next.tap();
   const link=new URL(await d.getByRole('link',{name:'Open in Google Maps'}).getAttribute('href'));
   confirmed=link.searchParams.get('query');assert.ok(confirmed);
 }else{
   await d.getByText('Map images couldn’t load.',{exact:false}).waitFor();
   await d.getByRole('button',{name:'Close map'}).tap();
   await d.getByLabel('Venue address',{exact:true}).fill('QA Hall, Test Street, Hyderabad');
   await d.getByRole('button',{name:'Use this address'}).tap();
   await next.tap();
   confirmed='QA Hall, Test Street, Hyderabad';
 }
 await d.getByText('Continue opens WhatsApp',{exact:false}).waitFor(); await next.tap();
 await d.getByText('Booking Request Prepared',{exact:false}).first().waitFor();
 const wa=new URL(await p.evaluate(()=>window.testPopups.at(-1)));
 assert.ok(wa.searchParams.get('text').includes(encodeURIComponent(confirmed))||wa.searchParams.get('text').includes(confirmed));
 assert.equal(wa.hostname,'wa.me');
 assert.ok(wa.searchParams.get('text').includes('Terms & Conditions Accepted: YES'));
 assert.ok(wa.searchParams.get('text').includes('Additional ₹500 per hour after 4 hours'));
 assert.ok(wa.searchParams.get('text').includes('only after full payment'));
 assert.deepEqual(errs,[]);
 await p.close();return {mode,width,height,passed:true};
}));
console.log(JSON.stringify(results,null,2));
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
