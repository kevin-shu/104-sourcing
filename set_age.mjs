import { chromium } from 'playwright';
const browser = await chromium.connectOverCDP('http://localhost:9222');
const context = browser.contexts()[0];
const pages = context.pages();
const page = pages[pages.length - 1];

// 捲動到年齡欄位並設定
await page.locator('[name="age"]').scrollIntoViewIfNeeded().catch(() => {});
await page.locator('input[name="agemax"]').scrollIntoViewIfNeeded();
await page.waitForTimeout(500);
await page.locator('input[name="agemax"]').fill('40');
await page.locator('input[name="agemax"]').press('Tab');
await page.waitForTimeout(1000);

// 捲動到年齡欄位截圖
await page.locator('input[name="agemax"]').scrollIntoViewIfNeeded();
await page.screenshot({ path: '/tmp/page_current.png' });
console.log('URL:', page.url());

// 確認符合人數
const count = await page.locator('[submit-button-label], .btn-floating').textContent().catch(() => '');
console.log('Count text:', count);
await browser.close();
