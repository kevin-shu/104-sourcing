// 連接已開啟的瀏覽器，執行單一動作後截圖回報
// 用法：node act.mjs <action>
// action 範例：
//   screenshot
//   click:selector
//   fill:selector|value
//   goto:url
//   press:key
import { chromium } from 'playwright';

const action = process.argv[2] || 'screenshot';

// 連接已執行的 Chrome（remote debugging）
const browser = await chromium.connectOverCDP('http://localhost:9222');
const context = browser.contexts()[0];

// 取得目前最前景的分頁
const pages = context.pages();
const page = pages[pages.length - 1];

try {
  if (action.startsWith('click:')) {
    const selector = action.slice(6);
    await page.locator(selector).first().click();
    await page.waitForLoadState('domcontentloaded', { timeout: 5000 }).catch(() => {});
  } else if (action.startsWith('fill:')) {
    const [selector, value] = action.slice(5).split('|');
    await page.locator(selector).first().fill(value);
  } else if (action.startsWith('goto:')) {
    await page.goto(action.slice(5), { waitUntil: 'domcontentloaded' });
  } else if (action.startsWith('press:')) {
    await page.keyboard.press(action.slice(6));
  }
} catch (e) {
  console.error('Action error:', e.message);
}

// 截圖並印出目前 URL
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/page_current.png' });
console.log('URL:', page.url());

await browser.close();
