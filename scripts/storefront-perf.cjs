// Local production lab sample, not field Core Web Vitals certification.
const {chromium}=require('@playwright/test');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch();const results=[];
 try {
  for(const route of ['/','/products','/products/everyday-crew']) {
   const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
   const page=await context.newPage();const cdp=await context.newCDPSession(page);
   await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1600000/8,uploadThroughput:750000/8});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
   await page.addInitScript(()=>{window.lab={lcp:0,cls:0};new PerformanceObserver(list=>{for(const e of list.getEntries())window.lab.lcp=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.lab.cls+=e.value;}).observe({type:'layout-shift',buffered:true});});
   await page.goto((process.env.PERF_ORIGIN||'http://localhost:3003')+route,{waitUntil:'networkidle',timeout:60000});
   await page.evaluate(()=>document.fonts.ready);
   const metrics=await page.evaluate(()=>({lcp_ms:Math.round(window.lab.lcp),cls:window.lab.cls,resource_bytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,0),script_bytes:performance.getEntriesByType('resource').filter(e=>e.initiatorType==='script').reduce((n,e)=>n+e.transferSize,0)}));
   results.push({route,...metrics});await context.close();
  }
  fs.mkdirSync('tmp',{recursive:true});fs.writeFileSync('tmp/storefront-performance.json',JSON.stringify({conditions:'Local production containers, Chromium, 390x844, cold browser context, 150 ms latency, 1.6 Mbps down, 750 Kbps up, 4x CPU slowdown; one sample per route. INP not measured.',results},null,2));
  console.log(JSON.stringify(results));
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exit(1);});
