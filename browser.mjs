// 啟動瀏覽器並開啟 remote debugging，讓其他腳本可以連入控制
import { chromium } from 'playwright';
import fs from 'fs';

const browser = await chromium.launch({
  headless: false,
  args: ['--remote-debugging-port=9222'],
});

const context = fs.existsSync('./session.json')
  ? await browser.newContext({ storageState: './session.json' })
  : await browser.newContext();

const page = await context.newPage();
await page.goto('https://bsignin.104.com.tw/product', { waitUntil: 'domcontentloaded' });

console.log('瀏覽器已啟動，remote debugging port: 9222');
console.log('按 Ctrl+C 關閉');

// 保持執行
await new Promise(() => {});
