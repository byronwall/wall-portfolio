// The steps of a person, for `node tools/events.mjs snow-studies`.
const w = (p, n = 1000) => p.waitForTimeout(n);
export default async (page) => {
  const b = async (q, n) => { await page.locator(q).first().click({ timeout: 4000 }).catch(() => console.log("MISSING", q)); await w(page, n); };
  await page.mouse.click(860, 380); await w(page, 2500); // the ice: the offer opens
  await b(".offer button", 2500); await b('button[aria-label="Undo"]', 1500);
  await b(".lights .light:nth-child(3)"); await b(".look button:nth-child(2)");
  await b('button[aria-label="Save"]'); await b('button[aria-label="Download"]'); await b(".menu button:nth-child(3)", 2500); await b('button[aria-label="Copy link"]');
  await b("nav .go:nth-child(2)", 1500); await b(".start", 1500); await b('button[aria-label="Clear the drawing"]');
  await b("nav .real", 1500); await page.evaluate(() => history.back()); await w(page, 1500); await page.evaluate(() => history.forward()); await w(page, 1500);
};
