# Afterbuild

**You build it. We film it.** · V0.6.0

把能操作的軟體做成宣傳短片。從專案目錄或本機錄影開始，依受眾和產品規劃分鏡，讓瀏覽器操作示範、剪輯、合成音效、產生字幕和審片各自有可檢查的輸出。所有成片留在本機。

## 快速試拍

本機已安裝指令時，選一個新的空目錄執行。兩個範例各自啟動只提供範例頁面的本機伺服器，拍完自動結束。

```bash
afterbuild demo orbit /tmp/film-orbit --draft
afterbuild demo tide /tmp/film-tide
afterbuild styles
```

| 案例 | 要讓觀眾看見的結果 | 風格 | 內容 |
| --- | --- | --- | --- |
| [Orbit](examples/orbit/brief.json) | 按一次，把冷色系切成夕陽配色 | Startup | 英文 8 秒，實際點擊與離線文字辨識 |
| [Tide](examples/tide/brief.json) | 疊上兩個測站的潮位曲線 | Research | 繁中 9 秒，示意資料與可選字幕 |
| [VCTR](examples/vctr/film.json) | 從賽道導覽、煞車提示到圈速比較 | Racing 或 Cinematic | 24 秒、11 鏡的進階分鏡參考，需另備 VCTR 本機示範素材 |

## 替自己的作品開案

在 Codex 用 `$afterbuild` 說明作品位置、對象、想拍的結果與語氣。可以這樣說。

> 用 $afterbuild 幫這個給研究生用的筆記工具拍 24 秒繁中短片。先拍搜尋，再拍引用跳回原文。保留墨綠品牌色，畫面安靜一點，先出預覽，不上傳。

Skill 會先讀產品、檢查可操作的介面，再寫出相對應的文案和操作。若直接使用 CLI，請提供簡介或調整自動產生的初稿。

```bash
afterbuild init ./my-film --name 拾頁 --category 筆記 --audience 研究生 --tone 清爽 --accent '#417F62' --url http://127.0.0.1:8080
# 檢查 capture.json 的示範步驟與 film.json 的文案，應用程式須已啟動
afterbuild create ./my-film --recapture --draft
# RUN 改成上一個指令印出的目錄，可沿用錄影而不再操作產品
afterbuild create "$RUN" --style minimal
```

已有螢幕錄影時，可以直接匯入固定幀率的本機 MP4，包含原生桌面軟體的錄影。先確認來源夠長。

```bash
afterbuild init ./clip-film --name Atlas --input ./screen.mp4 --seconds 15 --tone cinematic
afterbuild create ./clip-film
```

`init` 需要空資料夾，預設 24 秒橫式。可用 `--brief` 讀 JSON，格式見 [Skill 專案說明](skills/afterbuild/references/project.md)。`direction.json` 保留選風格理由，`film.json` 是可修改的分鏡。內建選擇規則依序採用手動指定、語氣、類型、受眾、說明中的關鍵字，沒有線索時選 Minimal。這份初稿需要配合產品修改，較長作品可自行增加鏡頭。

## 兩個版本的能力

**V0.4 審片與修正**。`create` 先核對節拍、鏡頭長度、開場、字級與游標幾何位置。可從片頭或片尾挪拍、調整過小的指定字級或隱藏會蓋住焦點的游標。實際輸出後逐鏡抽三幀，檢查畫面對比與指定的動態或文字，另以 FFmpeg 完整解碼、檢查幀數、聲道、音量、黑畫面與靜音。英文辨識使用本機 Tesseract LSTM。中文、故事是否吸引人、示範有沒有誤導與隱私問題仍須看畫面確認。

如果預期結果沒有出現，先嘗試將該鏡頭的來源時間往後移 0.4 秒。只有明確使用 `--recapture` 且拍攝設定為 `replaySafe: true` 的可重播示範，才會在等待逾時或素材不夠長時自動重拍。初次操作本身也會真的點擊，請先用隔離的測試資料。預設重試一次，`--retries 0` 停用，最多兩次。失敗會傳回非零狀態並保留報告。警告供人工判斷。

**V0.5 七種風格與品牌設定**。同組素材可切換字體、版型、動態、過場和本機合成配樂。品牌色用 `brand`，另選配樂用 `musicStyle`，也可提供已取得使用權的音檔。`afterbuild gallery "$RUN"` 會用一鏡片頭與一鏡功能畫面產生七段比較，寫在 `output/gallery/`。重新產生比較片會覆寫該資料夾同名檔。

| 風格 | 畫面與聲音 |
| --- | --- |
| minimal | 留白、細線與環境琴音 |
| racing | 斜體、快速切換與電子鼓 |
| developer | 終端機、逐字輸入與低傳真節奏 |
| cinematic | 寬銀幕、暖光與合成弦樂 |
| startup | 明亮幾何圖形、彈跳動態與流行節奏 |
| cyberpunk | 霓虹、掃描線與合成器 |
| research | 單色圖線、圖號與輕柔琶音 |

## 找到輸出

每次 `create` 都在 `PROJECT/output/STYLE/run-…` 開新目錄。`review.json` 記錄修正與各次檢查。`media/` 保留拍攝來源，`output/` 有分鏡圖、時間軸、三個 WAV、SRT、成片與逐鏡檢查。預覽為 960×540，正式版為 1920×1080，使用 H.264 與立體聲 AAC。選用含片名與秒數的 MP4 取得內嵌字幕。`afterbuild review "$RUN" 片名-24s` 可單獨再審。

`capture`、`plan`、`score`、`preview`、`render`、`export` 和 `all` 是低階指令，直接使用指定目錄，會覆寫同名中間檔。日常使用 `create`。現階段沒有直接控制 DaVinci Resolve，也沒有原生桌面自動操作。若需精修可另取錄影、字幕、配樂與音效。

## 從原始碼安裝

建議 Node 24、pnpm 11、Python 3.11+、Chrome 或 Chromium、FFmpeg 與 ffprobe。中文環境需要 Noto Sans CJK TC 或相容字型。初次取得套件需要網路。已安裝的專案渲染與辨識可離線執行，沒有付費 API、雲端上傳或金鑰需求。商業或團隊使用前請確認 Remotion 和素材的適用授權。

```bash
pnpm install --frozen-lockfile --ignore-scripts
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
node scripts/afterbuild.mjs --help
pnpm test
```

Linux 可執行 `bash scripts/install-local.sh` 建立本機命令及 Codex Skill 的符號連結，保留既有同名安裝。環境變數 `AFTERBUILD_CHROME`、`AFTERBUILD_PYTHON` 和 `AFTERBUILD_JOBS` 分別指定瀏覽器、Python 與並行數。工作站須讓 `~/.local/bin` 位於 PATH。重新開啟 Codex 工作階段可更新 Skill 列表。

## 驗證

`pnpm test` 核對七種風格、片長、配色、字級、游標與重試限制。`node tests/replay.mjs dist/replay-test` 以新的空目錄實測瀏覽器逾時、一次重拍、正式輸出和英文 OCR。範例不需要 VCTR、遠端服務或帳號。原始碼包排除私人工作目錄、素材、錄影、環境和 node_modules。

## V0.6 音樂與旁白

安裝 requirements.txt 後以虛擬環境執行一次 `python scripts/install-voices.py`。下載的語音和模型卡存放在 .models/，不進 Git。執行製作時不需連網。中文為普通話超文，英文為 Kathleen。請先聽過產品名稱及多音字。可在各鏡頭指定 narration，空字串代表保持無聲。中英混雜時可用中文發音代替英文名稱，或將不同語言分在不同鏡頭。

- `afterbuild analyze music.wav` 以頻譜變化、週期與八拍特徵比對估計 BPM、高潮和副歌候選，最多分析前五分鐘。環境音與變速歌曲可能需要人工定拍。
- `afterbuild create PROJECT --soundtrack song.wav --credit "自有錄音" --sync` 使用 media/ 內的音樂，保留原本總片長和畫面操作範圍，將剪點靠向強拍並寫出 beats.json。請確認有使用權。
- `afterbuild create PROJECT --composer neural --voice auto` 讓本機小型神經網路用內建自寫練習樂句學習下一個音，按節拍產生旋律，搭配七種合成編曲。seed 控制變化。使用自備配樂時請改用預設 synth。
- `afterbuild remix RUN --voice zh --composer neural` 沿用已有的正式畫面重混。保留原始輸出，新資料夾附 voice、music、sfx、mix 四個 WAV 與 audio.json。預設說話時將音樂降低最多 12 dB，duckDb 可設為 0 到 30。超長旁白會要求縮短文案，以免切字。
