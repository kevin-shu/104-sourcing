// 104 自動登入腳本 - 互動式版本，支援 session 持久化
import { chromium } from 'playwright';
import fs from 'fs';

const STATUS_FILE = '/tmp/login_status.json';
const INPUT_FILE  = '/tmp/login_input.txt';
const SESSION_FILE = './session.json';  // 儲存登入 session

function writeStatus(data) {
  fs.writeFileSync(STATUS_FILE, JSON.stringify({ ...data, ts: Date.now() }));
}

function waitForInput() {
  return new Promise((resolve) => {
    const interval = setInterval(() => {
      if (fs.existsSync(INPUT_FILE)) {
        const content = fs.readFileSync(INPUT_FILE, 'utf-8').trim();
        fs.unlinkSync(INPUT_FILE);
        clearInterval(interval);
        resolve(content);
      }
    }, 1000);
  });
}

(async () => {
  writeStatus({ state: 'starting' });

  const browser = await chromium.launch({ headless: false });

  // 若有已存的 session，直接套用（跳過登入）
  const hasSession = fs.existsSync(SESSION_FILE);
  const context = await browser.newContext(
    hasSession ? { storageState: SESSION_FILE } : {}
  );
  const page = await context.newPage();

  if (hasSession) {
    // 有 session，直接前往目標頁面驗證是否仍有效
    console.log('使用已存 session...');
    writeStatus({ state: 'using_session' });
    await page.goto('https://bsignin.104.com.tw/product', { waitUntil: 'networkidle' });

    // 若被踢回登入頁，代表 session 失效
    if (page.url().includes('/login') || page.url().includes('/mfa')) {
      console.log('Session 失效，重新登入');
      fs.unlinkSync(SESSION_FILE);
      await page.goto('https://bsignin.104.com.tw/login', { waitUntil: 'networkidle' });
    } else {
      console.log('Session 有效，直接進入互動模式');
      await enterInteractiveMode(page, context);
      await browser.close();
      return;
    }
  } else {
    await page.goto('https://bsignin.104.com.tw/login', { waitUntil: 'networkidle' });
  }

  // === 登入流程 ===
  await page.fill('input[name="email"]', 'alvis.chen@orangeapple.co');
  await page.fill('input[name="password"]', 'openclaw1234');
  await page.click('button.btn-primary');
  writeStatus({ state: 'submitted' });
  await page.waitForTimeout(4000);

  // === MFA 處理 ===
  if (page.url().includes('/mfa')) {
    await page.screenshot({ path: '/tmp/mfa_page.png' });

    // Debug：印出 MFA 頁面所有 input 資訊
    const inputs = await page.$$eval('input', els => els.map(el => ({
      type: el.type, name: el.name, id: el.id,
      placeholder: el.placeholder, class: el.className,
      maxlength: el.maxLength, visible: el.offsetParent !== null
    })));
    console.log('MFA inputs:', JSON.stringify(inputs));

    writeStatus({ state: 'waiting_mfa' });
    console.log('MFA 頁面，等待驗證碼...');

    const code = await waitForInput();
    console.log(`收到驗證碼: ${code}`);

    // 嘗試 fill 整個 code 到第一個可見 input（OTP 元件通常會自動分配）
    const visibleInputs = page.locator('input:visible');
    const visibleCount = await visibleInputs.count();
    console.log(`可見 input 數量: ${visibleCount}`);

    if (visibleCount > 0) {
      await visibleInputs.first().click();
      // 先嘗試 fill（對 single-input OTP 有效）
      await visibleInputs.first().fill(code).catch(async () => {
        // fill 失敗則逐字鍵入
        for (const char of code) {
          await page.keyboard.type(char, { delay: 150 });
        }
      });
    }

    await page.waitForTimeout(1000);
    await page.screenshot({ path: '/tmp/mfa_after_input.png' });

    // 等待跳離 MFA 頁面
    await page.waitForURL(url => !url.includes('/mfa'), { timeout: 10000 }).catch(async () => {
      // 未自動跳轉，點擊驗證按鈕
      await page.locator('button').filter({ hasText: /^驗證$/ }).first().click().catch(() =>
        page.keyboard.press('Enter')
      );
    });

    await page.waitForLoadState('networkidle').catch(() => {});
  }

  // 登入成功，儲存 session
  await context.storageState({ path: SESSION_FILE });
  console.log(`Session 已儲存至 ${SESSION_FILE}`);

  await enterInteractiveMode(page, context);
  await browser.close();
})();

// 互動迴圈：截圖後等待使用者指令
async function enterInteractiveMode(initialPage, context) {
  let page = initialPage;
  console.log('進入互動模式，輸入 "close" 結束');

  while (true) {
    try {
      // 若當前 page 已關閉，切換到最新的可用分頁
      const pages = context.pages();
      if (!pages.includes(page)) {
        // 優先選 vip.104.com.tw，其次選最後一個
        page = pages.find(p => p.url().includes('vip.104.com.tw')) || pages[pages.length - 1];
      }

      // 最多等 3 秒讓頁面穩定
      await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
      const url = page.url();
      await page.screenshot({ path: '/tmp/page_current.png' }).catch(() => {});
      writeStatus({ state: 'waiting_command', url });
      console.log(`目前網址: ${url}，等待指令...`);
    } catch (e) {
      console.error('頁面狀態錯誤，等待 2 秒後重試:', e.message);
      writeStatus({ state: 'page_error', error: e.message });
      await new Promise(r => setTimeout(r, 2000));
      continue;
    }

    const command = await waitForInput();
    console.log(`收到指令: ${command}`);

    try {
      if (command === 'close') break;
      else if (command.startsWith('goto:')) {
        const targetUrl = command.slice(5).trim();
        // 直接導覽當前頁面（不開新分頁），讓 SSO 自然 redirect
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
      } else if (command.startsWith('click:')) {
        const selector = command.slice(6).trim();
        await page.locator(selector).first().click();
        // 若跳到 repeatLogin，自動登出並重新登入
        await page.waitForTimeout(1500);
        if (page.url().includes('repeatLogin')) {
          await page.locator('text=將目前帳號登出，立即登入').click();
          await page.waitForLoadState('domcontentloaded').catch(() => {});
        }
      } else if (command.startsWith('fill:')) {
        // 格式：fill:selector|value
        const [selector, value] = command.slice(5).split('|');
        await page.locator(selector.trim()).first().fill(value.trim());
      } else if (command.startsWith('press:')) {
        await page.keyboard.press(command.slice(6).trim());
      } else if (command === 'screenshot') { /* 只截圖，下一輪自動執行 */ }
      else writeStatus({ state: 'unknown_command', command, url });
    } catch (e) {
      console.error(`指令執行失敗 [${command}]:`, e.message);
      writeStatus({ state: 'command_error', error: e.message, command, url });
    }
  }
}
