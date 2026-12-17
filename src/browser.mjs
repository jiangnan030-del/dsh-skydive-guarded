import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
export async function createBrowser(origins, launchOptions={headless:false}) {
  const browser=await chromium.launch(launchOptions);
  const context=await browser.newContext({acceptDownloads:false});
  // Default-deny network requests outside the user-specified origins; this is not an OS sandbox.
  await context.route('**/*', async route => {
    try { const u=new URL(route.request().url()); if (origins.has(u.origin) && ['http:','https:'].includes(u.protocol)) return await route.continue(); } catch {}
    return route.abort();
  });
  const page=await context.newPage();
  const fingerprint=async()=>createHash('sha256').update(await page.evaluate(() => location.href+'\n'+document.documentElement.outerHTML+'\n'+JSON.stringify([...document.querySelectorAll('input,textarea,select')].map(e=>e.value)))).digest('hex');
  return {
    async observe() {
      return page.evaluate(() => ({url:location.href,title:document.title,text:(document.body?.innerText || '').slice(0,8000), elements:[...document.querySelectorAll('a,button,input,textarea,select')].slice(0,100).map(e=>({tag:e.tagName.toLowerCase(),role:e.getAttribute('role'),name:(e.getAttribute('aria-label') || e.innerText || e.getAttribute('placeholder') || '').slice(0,120),type:e.getAttribute('type')}))}));
    }, fingerprint,
    async act(a) {
      if(a.operation==='navigate') return page.goto(a.value, {waitUntil:'domcontentloaded',timeout:15000});
      if(a.operation==='scroll') return page.mouse.wheel(0,Number(a.value));
      const loc=page.locator(a.selector);
      if(await loc.count()!==1) throw new Error('Selector must match exactly one element');
      if(!await loc.isVisible()) throw new Error('Target must be visible');
      if(a.operation==='fill') {
        const safe=await loc.evaluate(e => ['INPUT','TEXTAREA'].includes(e.tagName) && !['password','hidden','file'].includes((e.getAttribute('type') || '').toLowerCase()));
        if(!safe) throw new Error('Only visible non-password text fields are supported');
        return loc.fill(a.value,{timeout:5000});
      }
      return loc.click({timeout:5000});
    },
    async close(){ await context.close(); await browser.close(); }
  };
}
