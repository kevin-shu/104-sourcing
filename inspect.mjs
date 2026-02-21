// 用於檢查登入頁面結構的腳本
import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('https://bsignin.104.com.tw/login', { waitUntil: 'networkidle' });
  await page.screenshot({ path: '/tmp/inspect_page.png', fullPage: true });

  // 印出所有 input 元素的資訊
  const inputs = await page.$$eval('input', els => els.map(el => ({
    type: el.type,
    name: el.name,
    id: el.id,
    placeholder: el.placeholder,
    class: el.className,
  })));
  console.log('Inputs:', JSON.stringify(inputs, null, 2));

  // 印出所有 button 的資訊
  const buttons = await page.$$eval('button', els => els.map(el => ({
    type: el.type,
    text: el.textContent?.trim(),
    id: el.id,
    class: el.className,
  })));
  console.log('Buttons:', JSON.stringify(buttons, null, 2));

  await browser.close();
})();
