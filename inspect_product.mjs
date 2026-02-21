// 使用已存 session 檢查產品選擇頁的 DOM
import { chromium } from 'playwright';
import fs from 'fs';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ storageState: './session.json' });
  const page = await context.newPage();

  await page.goto('https://bsignin.104.com.tw/product', { waitUntil: 'networkidle' });
  await page.screenshot({ path: '/tmp/product_page.png', fullPage: true });

  // 印出所有可點擊元素
  const links = await page.$$eval('a, button, [role="button"], li', els => els.map(el => ({
    tag: el.tagName,
    text: el.textContent?.trim().slice(0, 50),
    href: el.href || '',
    class: el.className?.slice(0, 60),
  })));
  console.log(JSON.stringify(links, null, 2));

  await browser.close();
})();
