// Run the Vite app with VITE_SUPABASE_URL=https://cms-test.supabase.co and
// VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test before executing this test.
// Playwright intercepts all CMS and Instagram requests. No customer data or live writes.
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_EXECUTABLE || undefined, args:['--no-sandbox']});
  const month = '2027-01';
  const fakeReel = (id,title,category) => ({id,title,category,public_id:'sample/'+id,thumbnail_id:null,legacy_url:null,legacy_thumbnail:null,description:'Approved test content',event_date:month+'-01'});
  const weddings = fakeReel('reel-wedding','Wedding at Oak Hall','Weddings');
  const birthday = fakeReel('reel-birthday','January Birthday','Birthdays');
  let reels = [weddings,birthday];
  let badSettings = false;
  const page = await browser.newPage({...devices['iPhone 13'], timezoneId:'America/Los_Angeles',reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.addInitScript(()=>{window.bookingPopups=[];window.open=url=>{window.bookingPopups.push(url);return {opener:null};};});
    await page.clock.setFixedTime(new Date('2026-12-31T19:00:00Z')); // 1 January in India only
    await page.route('https://cms-test.supabase.co/rest/v1/**', async route => {
      const url = new URL(route.request().url());
      const table = url.pathname.split('/').at(-1);
      const headers = {'access-control-allow-origin':'*'};
      if (badSettings && table==='site_settings') return route.fulfill({status:500,headers,json:{message:'outage'}});
      const fixtures = {
        site_settings: [{key:'cms_enabled',value:true},{key:'whatsapp_number',value:'910000000000'},{key:'contact_number',value:'+91 0000000000'},{key:'announcement',value:'New year booking is open'}],
        homepage_reels: reels.map((media_library,id)=>({id,media_library})),
        packages: [{id:'pack-1',title:'Gold test coverage',category:'Wedding',price:22499,duration:'5 hours',reel_count:3,inclusions:['Three finished reels'],featured:true,available:true,image:'',badge:'New',booking_only:false}],
        reviews: [{id:'review-1',customer_name:'Test Client',event_type:'Wedding',rating:4,description:'Test review',photo_id:null,legacy_photo:null,legacy_video_url:null,city:'Kakinada',platform:''}],
        faqs: [{id:'faq-1',question:'What is the test delivery time?',answer:'Tomorrow',category:'Booking'}],
        service_locations: [{name:'Test City',booking_available:true}],
        offers: [{id:'offer-1',title:'First-month test offer',description:'Preview only',starts_at:null,ends_at:null}],
        monthly_albums: [{id:'jan',month:month+'-01',title:'January Highlights',description:''},{id:'dec',month:'2026-12-01',title:'December Highlights',description:''}],
        album_reels: (url.searchParams.get('album_id') === 'eq.dec' ? [weddings] : [weddings,birthday])
          .filter(r=>!url.searchParams.has('media_library.category')||url.searchParams.get('media_library.category').includes(r.category)).map((media_library,id)=>({id,media_library})),
        media_library: [birthday],
      };
      if (!(table in fixtures)) throw new Error('Unexpected test CMS request: '+url);
      return route.fulfill({headers,json:fixtures[table]});
    });
    await page.route('**/.netlify/functions/media-delivery?**', route => route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="9" height="16"/>'}));
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3218');
    const arc = page.locator('#gallery .arc-reel');
    await arc.first().waitFor();
    assert.equal(await arc.first().getAttribute('aria-label'),'Play Wedding at Oak Hall');
    assert.match(await arc.first().getAttribute('style'),/translate3d/);
    await page.getByText('New year booking is open').waitFor();
    await page.getByText('First-month test offer').waitFor();
    await page.getByText('What is the test delivery time?').waitFor();
    await page.getByText('Test Client').waitFor();
    assert.equal(await page.getByRole('link',{name:'Chat on WhatsApp'}).getAttribute('href'),'https://wa.me/910000000000');
    const plan=page.locator('#packages .plan').filter({hasText:'Gold test coverage'});
    await plan.getByText('₹22,499').waitFor();
    await plan.getByRole('button',{name:'Book this package'}).tap();
    const booking=page.getByRole('dialog',{name:'Book a reel shoot'});
    const coverage=booking.getByRole('button',{name:/Gold test coverage/});
    await coverage.waitFor();
    assert.equal(await coverage.isVisible(),true);
    assert.match(await coverage.innerText(),/₹22,499/);
    const next=booking.getByRole('button',{name:'Continue',exact:true});
    await next.tap();
    const eventDate=booking.getByLabel('Event date',{exact:true});
    await eventDate.fill(await eventDate.getAttribute('min'));
    await next.tap();
    await booking.getByLabel('Full name',{exact:true}).fill('QA Dummy');
    await booking.getByLabel('Mobile number',{exact:true}).fill('0000000000');
    await booking.getByRole('checkbox').check();
    await next.tap();
    await booking.getByLabel('Venue address',{exact:true}).fill('QA Hall, Test Street, Test City');
    await booking.getByRole('button',{name:'Use this address'}).tap();
    await next.tap();
    await booking.getByText('₹22,499').waitFor();
    await next.tap();
    await booking.getByText('Booking Request Prepared',{exact:false}).first().waitFor();
    const whatsapp = new URL(await page.evaluate(()=>window.bookingPopups.at(-1)));
    assert.equal(whatsapp.pathname,'/910000000000');
    const message = whatsapp.searchParams.get('text');
    assert.match(message,/Gold test coverage/);
    assert.match(message,/QA Hall, Test Street, Test City/);
    assert.match(message,/₹500 per hour after 4 hours/);
    assert.match(message,/only after full payment has been received/);
    assert.match(message,/Terms & Conditions Accepted: YES/);
    await booking.getByRole('button',{name:'Close booking'}).tap();
    reels = [birthday];
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(()=>document.querySelector('#gallery .arc-reel')?.getAttribute('aria-label')==='Play January Birthday');
    assert.equal(await arc.first().getAttribute('aria-label',{timeout:5000}),'Play January Birthday');
    assert.equal(await page.locator('#gallery .arc-reel[aria-label="Play Wedding at Oak Hall"]').count(),0);
    await page.locator('#portfolio').getByRole('button',{name:'Play January Birthday'}).waitFor();
    const nav = page.getByRole('navigation',{name:'Main navigation'});
    await nav.getByRole('link',{name:'Monthly Gallery'}).tap();
    await page.getByRole('heading',{name:'Moments of the Month.'}).waitFor();
    assert.equal(await page.getByLabel('Month',{exact:true}).inputValue(), month);
    assert.equal(await page.getByLabel('Year').inputValue(),'2027');
    await page.getByRole('button',{name:'Play January Birthday'}).waitFor();
    await page.getByLabel('Event category').selectOption('Weddings');
    const gallery = page.locator('#main .month-reels');
    await gallery.getByRole('button',{name:'Play Wedding at Oak Hall'}).tap();
    await page.getByRole('dialog').locator('video').waitFor();
    await page.getByRole('button',{name:'Close reel'}).tap();
    assert.equal(await gallery.getByRole('button',{name:'Play January Birthday'}).count(),0);
    await page.getByRole('button',{name:'December 2026'}).tap();
    await page.getByRole('heading',{name:'December Highlights'}).waitFor();
    assert.equal(await page.getByLabel('Year').inputValue(),'2026');
    await page.getByLabel('Month',{exact:true}).selectOption('2026-11');
    await page.getByText('No highlights have been published for this month yet.').waitFor();
    assert.equal(await page.evaluate(()=>document.body.scrollWidth > innerWidth),false);
    badSettings = true;
    await page.reload();
    await page.getByText('The gallery is temporarily unavailable.').waitFor();
    assert.equal(await page.locator('.month-reels').count(),0);
    await page.goto(process.env.TEST_URL || 'http://127.0.0.1:3218');
    await page.getByText('Reels are temporarily unavailable.').waitFor();
    assert.equal(await arc.count(),0);
    assert.equal(await page.locator('#packages .plan').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Passed: mobile CMS homepage, package booking parity, live refresh/unpublish, portfolio, India-month rollover, filters, playback modal, archive, empty state, and fail-closed behavior.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
