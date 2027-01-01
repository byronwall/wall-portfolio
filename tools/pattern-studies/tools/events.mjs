// The steps of a person, for `node tools/events.mjs pattern-studies`.
const w=(p,n=900)=>p.waitForTimeout(n);
export default async (page) => {
 const c=async(t)=>{ await page.locator("button",{hasText:t}).first().click(); await w(page); };
 const drag=async(x,y,a,b)=>{ await page.mouse.move(x,y); await page.mouse.down(); for(let i=1;i<=8;i++){ await page.mouse.move(x+a*i/8,y+b*i/8); await w(page,i===4?900:30);} await page.mouse.up(); await w(page); };
 await drag(1100,300,120,0); // one slow drag, with a pause
 await page.mouse.click(1100,500); await w(page,1200);
 await page.mouse.move(1100,500); for(let i=0;i<5;i++){ await page.mouse.wheel(0,60); await w(page,60);} await w(page);
 await c("shuffle"); await c("undo");
 const l=page.locator(".line").first(); await l.click(); await w(page);
 await c("palettes"); await page.locator(".book button").nth(2).click(); await w(page,1200);
 await c("as it was");
 await page.keyboard.press("k"); await w(page); await page.locator(".keep li button").nth(1).click(); await w(page,2000);
 await page.keyboard.press("Escape"); await w(page); await c("new"); await w(page); await page.keyboard.press("Escape"); await w(page); await c("hide");
};
