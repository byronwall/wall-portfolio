// The steps of a person, for `node tools/events.mjs color-studies`.
const w=(p,n=1000)=>p.waitForTimeout(n);
export default async (page) => {
 const b=async(t,n=1000)=>{ const l=page.locator("button",{hasText:t}).first(); try { await l.click({timeout:3000}); } catch { console.log("MISSING",t); } await w(page,n); };
 await page.locator(".card button").nth(4).click(); await w(page,1500);
 await page.locator('button[aria-label="Next study"]').first().click(); await w(page);
 await b("Draw again"); await b("Undo"); await page.locator(".chip").first().click({timeout:2000}).catch(()=>console.log("no chip")); await w(page);
 await b("Save image",2500); await b("Copy link"); await b("All studies");
 await b("Prints"); await page.locator(".pals button").nth(2).click(); await w(page); await page.locator(".card button").first().click(); await w(page,1500);
 await page.locator(".chips .chip").nth(2).click(); await w(page); await page.evaluate(()=>history.back()); await w(page); await page.evaluate(()=>history.forward()); await w(page);
};
