# Afterbuild for Codex

用 Codex 查看本機分鏡或修改一個鏡頭。開啟 Afterbuild Studio 1.4 後，在這個目錄執行一次安裝和檢查。

```sh
bash bin/install.sh
python3 bin/verify.py
```

需要支援外掛的 Codex CLI、Bash 與 Node.js 24。外掛會先找 PATH 再找 Codex 或 ChatGPT 附的 Node.js。檢查程式透過 Codex 登記的 MCP 啟動指令讀取影片清單與分鏡，不會送出修改。若目前對話沒有載入新工具，可另開 Codex 對話並選取 Afterbuild。

例如「列出影片，讓我開啟研究影片的第三鏡」或「把第二鏡的字幕改成指定文字，沿用原有圖層，另存一版」。

| 工具 | 用途 |
| --- | --- |
| `list_films` | 列出 Studio 的影片名稱、片長與版本 |
| `storyboard` | 讀取分鏡起點、標題、字幕和開放編輯的圖層 |
| `open_shot` | 取得直達指定鏡頭的本機網址 |
| `edit_shot` | 送出單鏡修改並另存新版本，支援圖層文字、位置、比例與重點色 |
| `render_status` | 查詢輸出進度，完成後取得新版網址 |

鏡頭從 1 開始計數。更換照片請在 Studio 選擇本機檔案。外掛只連到 `127.0.0.1:4173`，不提供檔案上傳或發布功能。工具回傳的文案和圖層資料會進入目前對話。使用前請確認這些內容適合在對話中查看。

執行 `node --test tests/plugin.test.mjs` 可在無影片的情況下測試編輯請求。移除時先執行 `codex plugin remove afterbuild@afterbuild-local`，若不再需要安裝來源，可再執行 `codex plugin marketplace remove afterbuild-local`。移除外掛會保留 Studio 的影片。
