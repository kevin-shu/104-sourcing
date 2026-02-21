import { chromium } from 'playwright';
const browser = await chromium.connectOverCDP('http://localhost:9222');
const context = browser.contexts()[0];
const pages = context.pages();
const page = pages[pages.length - 1];

// 找到年齡欄位的 HTML
const ageInputs = await page.evaluate(() => {
  const labels = Array.from(document.querySelectorAll('label'));
  const target = labels.find(l => l.textContent.trim() === '年齡');
  if (!target) return 'not found';
  let el = target;
  while (el && !el.className?.includes('form-group')) {
    el = el.parentElement;
  }
  return el ? el.outerHTML.substring(0, 1000) : 'no parent';
});
console.log(ageInputs);
await browser.close();
