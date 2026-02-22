# agent-browser 指令參考

本文件摘錄 104-sourcing 用到或未來可能用到的 agent-browser 指令。
完整文件見 [agent-browser 官方文件](https://github.com/steel-dev/agent-browser)。

---

## 核心工作流程

每次自動化都遵循相同模式：

1. **開啟頁面**：`agent-browser open <url>`
2. **取得 Ref**：`agent-browser snapshot -i`（取得 `@e1`, `@e2` 等互動元素識別碼）
3. **操作元素**：用 ref 執行 click, fill, press
4. **重新 snapshot**：頁面變化後，ref 會失效，需重新取得

```bash
agent-browser open https://example.com
agent-browser snapshot -i
# 輸出：@e1 [input type="email"], @e2 [input type="password"], @e3 [button] "Submit"

agent-browser fill @e1 "user@example.com"
agent-browser fill @e2 "password"
agent-browser click @e3
agent-browser snapshot -i  # 頁面跳轉後重新取得 ref
```

---

## 常用旗標

| 旗標 | 說明 |
|------|------|
| `--session-name <name>` | 指定 session 名稱，自動儲存/復原 cookie 與 localStorage |
| `--headed` | 開啟視覺化瀏覽器視窗（預設 headless） |

```bash
# 每次指令都帶相同 session，確保 cookie 共用
agent-browser --headed --session-name 104-sourcing open https://example.com
agent-browser --session-name 104-sourcing snapshot -i
```

---

## 導覽與等待

```bash
agent-browser open <url>                    # 開啟頁面
agent-browser wait --load networkidle       # 等待網路請求完成（慢速頁面用）
agent-browser wait @e1                      # 等待特定元素出現
agent-browser wait --url "**/dashboard"     # 等待 URL 符合 pattern（redirect 後確認）
agent-browser wait 2000                     # 等待固定毫秒數（最後手段）
```

---

## 元素操作

```bash
agent-browser click @e1                     # 點擊元素
agent-browser fill @e2 "text"               # 清空並輸入文字
agent-browser type @e2 "text"               # 在現有文字後追加輸入
agent-browser select @e1 "option"           # 選擇下拉選單選項
agent-browser check @e1                     # 勾選 checkbox
agent-browser press Enter                   # 按下按鍵（Enter, Tab, Escape 等）
agent-browser scroll down 500              # 捲動頁面（px）
```

---

## 取得頁面資訊

```bash
agent-browser get text @e1                  # 取得元素文字
agent-browser get text body > page.txt      # 取得全頁文字
agent-browser get url                       # 取得目前 URL
agent-browser get title                     # 取得頁面標題
```

---

## Snapshot 進階用法

```bash
agent-browser snapshot -i                   # 只列互動元素（預設）
agent-browser snapshot -i -C               # 包含可點擊的 div（有 onclick 或 cursor:pointer）
agent-browser snapshot -s "#selector"       # 只擷取特定 CSS selector 範圍內的元素
agent-browser snapshot -i --json            # 輸出 JSON 格式（方便解析）
```

---

## 截圖

```bash
agent-browser screenshot                    # 截圖到暫存目錄
agent-browser screenshot --full             # 全頁截圖
agent-browser screenshot --annotate         # 截圖並標記互動元素編號（同時快取 ref）
```

`--annotate` 輸出範例：
```
[1] @e1 button "登入"
[2] @e2 textbox "帳號"
```
適合用在 snapshot 看不到元素時，改用視覺方式定位。

---

## JavaScript 執行（eval）

> **重要**：eval 只能用 **ES5 語法**，不可用 `const/let`、arrow function、template literal，否則報 SyntaxError。

```bash
# 簡單表達式：直接用單引號
agent-browser eval 'document.title'
agent-browser eval 'window._result'

# 複雜 JS：用 --stdin + heredoc（推薦，避免 shell 引號衝突）
agent-browser --session-name 104-sourcing eval --stdin <<'EVALEOF'
var data = window._candidates.map(function(c) {
  return { name: c.userName, age: c.age };
});
JSON.stringify(data)
EVALEOF

# 程式生成的 JS：用 base64 encoding
agent-browser eval -b "$(echo -n 'document.querySelectorAll("a").length' | base64)"
```

**選擇規則：**
- 單行、無巢狀引號 → 直接 `eval 'expression'`
- 多行、有 arrow function 或複雜引號 → `eval --stdin <<'EVALEOF'`
- 程式動態產生 → `eval -b` 搭配 base64

---

## 語義定位（Ref 失效時的備案）

當 snapshot 無法取得 ref 時，改用語義定位：

```bash
agent-browser find text "登入" click
agent-browser find label "帳號" fill "user@example.com"
agent-browser find role button click --name "送出"
agent-browser find placeholder "請輸入密碼" fill "password"
```

---

## Session 管理

```bash
agent-browser session list                  # 列出所有 active session
agent-browser --session-name 104-sourcing close  # 關閉特定 session，自動儲存狀態
agent-browser close                         # 關閉預設 session
```

Session 狀態（cookie, localStorage）會自動儲存於 `~/.agent-browser/sessions/`，
下次帶相同 `--session-name` 開啟時自動復原，不需重新登入。

---

## 指令串接

同一行可以用 `&&` 串接多個指令，效率較高：

```bash
# 開啟 + 等待 + 截圖，一次完成
agent-browser open https://example.com && agent-browser wait --load networkidle && agent-browser screenshot

# 多個輸入動作串接
agent-browser fill @e1 "account" && agent-browser fill @e2 "password" && agent-browser click @e3
```

**何時不要串接**：需要先讀取 snapshot 輸出才能知道下一步的 ref 時，需分開執行。

---

## Ref 生命週期（重要）

以下操作後 ref 會失效，**必須重新 snapshot**：

- 點擊導致頁面跳轉的連結或按鈕
- 表單送出
- 動態內容載入（下拉選單展開、Modal 開啟）

```bash
agent-browser click @e5              # 觸發頁面跳轉
agent-browser snapshot -i            # ← 必須重新 snapshot
agent-browser click @e1              # 用新的 ref 操作
```
