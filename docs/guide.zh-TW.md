# Afterbuild 使用手冊

[English](../README.md) · [安裝](#從原始碼安裝) · [開啟 Studio](#開啟-afterbuild-studio) · [快速試拍](#快速試拍) · [匯出](#找到輸出)

用 Afterbuild 錄製本機網頁的操作，或匯入 MP4 螢幕錄影。你可以在瀏覽器裡逐鏡修改標題、時長與轉場，加入配樂和字幕，再把成片存到自己的電腦。

![Studio 正在編輯 Tide 範例的第三鏡。左側可調整標題和時長，下方是四鏡分鏡與音訊波形。](images/studio-tide.png)

## 在瀏覽器接手 Skill 做的影片

執行 `afterbuild studio`，開啟 [Studio](http://127.0.0.1:4173/)。左上選單會顯示已登錄的影片，網址可直接回到同一部片的指定鏡頭。

選擇分鏡，在畫面上拖曳文字或照片，或用左側欄調整位置、尺寸與強調色。選取圖片層可以換圖。按「預覽這一鏡」檢查目前時間點的單格構圖，按播放鍵仍會播放上一次輸出的影片。可以一次改幾個鏡頭，再按「另存新版」。原片保留。草稿暫存在這個分頁，請在重新整理前另存。新圖上傳至本機後請在一小時內儲存。

自訂版面使用原始配樂。只改字幕時沿用原始影音串流，改動總片長時會依原始音軌調速。Studio 允許總長為原本的 50% 至 200%。匯出可選 MP4、SRT，或帶有合成影像與一條混音的 Resolve OTIOZ。AI 導演可對這些專案提單鏡建議。全片重排、重做配樂及旁白限一般專案。

自訂版面需要對應的原始素材、分鏡資料和本機程式。將這些項目依[圖層格式](../skills/afterbuild/references/layers.md)準備好，檢查過程式碼後執行 `afterbuild register "$RUN" --trust-renderer`。只有 MP4 時仍能當錄影素材匯入，影片內已合成的字無法獨立拖曳。

### 在 Codex 裡使用外掛

在專案根目錄執行 `bash plugins/afterbuild/bin/install.sh`。Studio 開啟時可用 `python3 plugins/afterbuild/bin/verify.py` 檢查。新對話選取 `Afterbuild`，例如「開啟 24 秒版的第二鏡，讓我看有哪些文字能改」。[外掛說明](../plugins/afterbuild/README.md)列出可用的操作。原有的 `$afterbuild` Skill 仍可負責開案、拍攝與製作專屬版面。

### 讓錄影決定開場

新片會優先採用你提供的操作和結果。沒有指定片尾時，影片可以停在最後一個動作。想直接從錄影開始，在簡介裡寫「不要片頭」。不要讓剪輯指示和畫面文字混在一起，重要的原句請放進對應欄位。AI 改寫若變動了數字會被擋下，明確提供的新數字則照你的文字套用。

## 先試本機 AI 導演

已安裝模型時，在右上角按「AI 導演」。已有影片可以選「修改單鏡」、「重排全片」或「審片與修正」。使用「新增影片 → AI 規劃分鏡」可從一段錄影開始。詳見 [模型包與安裝方式](../MODEL-PACK.md) 和下方[本機 AI 引擎](#本機-ai-引擎)的操作說明。

## 開啟 Afterbuild Studio

Ubuntu 也可以直接執行 `bash scripts/launch-studio.sh`。支援 systemd 的環境會在本次登入期間執行，沒有設為開機啟動。要停止時使用 `systemctl --user stop afterbuild-studio`。

已有本機指令可直接用 `afterbuild studio`，或在專案內執行 `pnpm studio`。用瀏覽器開啟終端機印出的本機網址，預設為 [127.0.0.1:4173](http://127.0.0.1:4173)。服務只接受本機連線，工作期間保留該終端機。Ctrl+C 可關閉。需要更換連接埠時加 `--port 4174`。

1. 點「新增影片」匯入本機固定幀率 MP4，檔案上限 512 MB。填寫作品名稱、秒數與簡介，再輸入開場、操作、結果和結尾文案。新片預設 12 秒，可調整，CLI 開案預設 24 秒。
2. 若已有完整輸出，執行 `afterbuild studio "$RUN" --add "$OTHER_RUN"`。每個路徑都須是有 output/timeline.json 和成片的那一層。原始 app 的路徑、單一影片檔與版本更新的父資料夾不適用。先用 CLI 實拍，或從介面匯入錄影。
3. 點選分鏡跳到畫面，點波形或刻度可定位。可修改標題、字幕、旁白、時長、轉場、風格和音樂。單鏡修改會重算該段和切點附近的畫面，沿用前後片段並重新編碼與混音。變更整片風格或從預覽升到正式版會重繪全部畫面。完成後用左上選單比較版本。
4. 底部輸入框選「AI 提案」可將描述帶入導演視窗。使用一般生成時支援限格式的本機指令，例如「第三幕縮短一秒，換一個更有速度感的轉場」、「第二鏡延長半秒」或「第四幕字幕改成『試試新的配色』」。設定文案時可用「」、『』或雙引號。其他創作需求可直接交給 Codex。調整單鏡秒數會改變總片長。
5. 右上「匯出」可下載 MP4、SRT 和 DaVinci Resolve 的 OTIOZ。工作檔與版本清單在 `dist/studio/`。重啟後用同一份安裝可載入，移動來源檔案時請重新指定 RUN。

此版本是本機瀏覽器 App，沒有雲端登入。音樂和配音使用本機模型，一般文字指令使用規則解析，AI 提案使用所選的本機引擎或離線規則。畫面中的動態標題會合成在影片中，字幕可另外替換。

## 快速試拍

[觀看 Orbit 的 8 秒成片（GIF）](images/orbit.gif)

本機已安裝指令時，選一個新的空目錄執行。兩個範例各自啟動只提供範例頁面的本機伺服器，拍完自動結束。

```bash
afterbuild demo orbit /tmp/film-orbit --draft
afterbuild demo tide /tmp/film-tide
afterbuild styles
```

| 案例 | 要讓觀眾看見的結果 | 風格 | 內容 |
| --- | --- | --- | --- |
| [Orbit](../examples/orbit/brief.json) | 按一次，把冷色系切成夕陽配色 | Startup | 英文 8 秒，實際點擊與離線文字辨識 |
| [Tide](../examples/tide/brief.json) | 疊上兩個測站的潮位曲線 | Research | 繁中 9 秒，示意資料與可選字幕 |
| [VCTR](../examples/vctr/film.json) | 從賽道導覽、煞車提示到圈速比較 | Racing 或 Cinematic | 24 秒、11 鏡的進階分鏡參考，需另備 VCTR 本機示範素材 |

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

`init` 需要空資料夾，預設 24 秒橫式。可用 `--brief` 讀 JSON，格式見 [Skill 專案說明](../skills/afterbuild/references/project.md)。`direction.json` 保留選風格理由，`film.json` 是可修改的分鏡。內建選擇規則依序採用手動指定、語氣、類型、受眾、說明中的關鍵字，沒有線索時選 Minimal。這份初稿需要配合產品修改，較長作品可自行增加鏡頭。

## 審片與視覺風格

**審片與修正**。`create` 先核對節拍、鏡頭長度、開場、字級與游標幾何位置。可從片頭或片尾挪拍、調整過小的指定字級或隱藏會蓋住焦點的游標。實際輸出後逐鏡抽三幀，檢查畫面對比與指定的動態或文字，另以 FFmpeg 完整解碼、檢查幀數、聲道、音量、黑畫面與靜音。英文辨識使用本機 Tesseract LSTM。中文、故事是否吸引人、示範有沒有誤導與隱私問題仍須看畫面確認。

如果預期結果沒有出現，先嘗試將該鏡頭的來源時間往後移 0.4 秒。只有明確使用 `--recapture` 且拍攝設定為 `replaySafe: true` 的可重播示範，才會在等待逾時或素材不夠長時自動重拍。初次操作本身也會真的點擊，請先用隔離的測試資料。預設重試一次，`--retries 0` 停用，最多兩次。失敗會傳回非零狀態並保留報告。警告供人工判斷。

**七種風格與品牌設定**。同組素材可切換字體、版型、動態、過場和本機合成配樂。品牌色用 `brand`，另選配樂用 `musicStyle`，也可提供已取得使用權的音檔。`afterbuild gallery "$RUN"` 會用一鏡片頭與一鏡功能畫面產生七段比較，寫在 `output/gallery/`。重新產生比較片會覆寫該資料夾同名檔。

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

每次 `create` 都在 `PROJECT/output/STYLE/run-…` 開新目錄。`review.json` 記錄修正與各次檢查。`media/` 保留拍攝來源，`output/` 有分鏡圖、時間軸、分軌 WAV、SRT、成片與逐鏡檢查。預覽為 960×540，正式版為 1920×1080，使用 H.264 與立體聲 AAC。選用含片名與秒數的 MP4 取得內嵌字幕。`afterbuild review "$RUN" 片名-24s` 可單獨再審。

`capture`、`plan`、`score`、`preview`、`render`、`export` 和 `all` 是低階指令，直接使用指定目錄，會覆寫同名中間檔。日常使用 `create`。原生桌面自動操作尚未支援。若需精修可另取錄影、字幕、配樂與音效。

## 從原始碼安裝

建議 Node 24、pnpm 11、Python 3.13、Chrome 或 Chromium、FFmpeg 與 ffprobe。中文環境需要 Noto Sans CJK TC 或相容字型。初次取得套件需要網路。已安裝的專案渲染與辨識可離線執行，沒有付費 API、雲端上傳或金鑰需求。商業或團隊使用前請確認 Remotion 和素材的適用授權。

```bash
pnpm install --frozen-lockfile --ignore-scripts
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
node scripts/afterbuild.mjs --help
pnpm test
```

Linux 可執行 `bash scripts/install-local.sh` 建立本機命令及 Codex Skill 的符號連結，保留其他同名安裝。若舊版指令出現 `/usr/bin/env: ‘node’: No such file or directory`，在同一份專案重跑安裝腳本即可更新啟動器。`afterbuild` 和 `bash scripts/launch-studio.sh` 會先用 PATH 內的 Node.js，找不到時再找本機 Codex 或 ChatGPT 隨附的 Node.js。這只影響 Afterbuild。

環境變數 `AFTERBUILD_CHROME`、`AFTERBUILD_PYTHON` 和 `AFTERBUILD_JOBS` 分別指定瀏覽器、Python 與並行數。工作站須讓 `~/.local/bin` 位於 PATH。重新開啟 Codex 工作階段可更新 Skill 列表。

## 驗證

`pnpm test` 核對圖層編輯、外掛指令、分鏡文案、七種風格、片長、配色、字級、游標與重試限制。`node tests/replay.mjs dist/replay-test` 以新的空目錄實測瀏覽器逾時、一次重拍、正式輸出和英文 OCR。範例不需要 VCTR、遠端服務或帳號。原始碼包排除私人工作目錄、素材、錄影、環境和 node_modules。

## 音樂與旁白

安裝 requirements.txt 後以虛擬環境執行一次 `python scripts/install-voices.py`。下載的語音和模型卡存放在 .models/，不進 Git。執行製作時不需連網。中文為普通話超文，英文為 Kathleen。請先聽過產品名稱及多音字。可在各鏡頭指定 narration，空字串代表保持無聲。中英混雜時可用中文發音代替英文名稱，或將不同語言分在不同鏡頭。

- `afterbuild analyze music.wav` 以頻譜變化、週期與八拍特徵比對估計 BPM、高潮和副歌候選，最多分析前五分鐘。環境音與變速歌曲可能需要人工定拍。
- `afterbuild create PROJECT --soundtrack song.wav --credit "自有錄音" --sync` 使用 media/ 內的音樂，保留原本總片長和畫面操作範圍，將剪點靠向強拍並寫出 beats.json。請確認有使用權。
- `afterbuild create PROJECT --composer neural --voice auto` 讓本機小型神經網路用內建自寫練習樂句學習下一個音，按節拍產生旋律，搭配七種合成編曲。seed 控制變化。使用自備配樂時請改用預設 synth。
- `afterbuild remix RUN --voice zh --composer neural` 沿用已有的正式畫面重混。保留原始輸出，新資料夾附 voice、music、sfx、mix 四個 WAV 與 audio.json。預設說話時將音樂降低最多 12 dB，duckDb 可設為 0 到 30。超長旁白會要求縮短文案，以免切字。

## DaVinci Resolve

- `afterbuild resolve RUN` 從正式輸出產生一個新資料夾。用 Resolve 的 File → Import → Timeline 開啟 Afterbuild.otioz。此檔內含 DNxHR SQ 影像與 48 kHz PCM 音軌。另將 captions.srt 放到時間軸起點，需要字幕時可直接修改。單獨的 .otio 則指向本機檔案。參考 [Blackmagic OTIO 說明](https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_18.5_New_Features_Guide.pdf#page=10)。
- 成片版有分鏡剪點和標記，畫面內的標題、運鏡和轉場已合成。`--clean` 改為各段未合成的操作畫面，保留片頭片尾，視素材長度增加最多 0.4 秒修剪餘量。此版本可能露出原先裁掉的介面，分享前請複查。配樂、音效和選用的旁白各自獨立。支援 24、25、30、48、50、60 fps。`afterbuild resolve-check PATH.otioz` 可驗證結構及檔案。
- `afterbuild batch RUN --formats hd,web,vertical,square,gif` 匯出 1080p、720p、直版、方形和 640px 無聲 GIF。直版和方形用模糊背景保留完整操作畫面。SRT 另外提供。
- `afterbuild resolve-status` 偵測本機腳本環境。免費流程使用交換檔。[Blackmagic 功能表](https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_Studio_21_Features.pdf#page=4)將腳本控制列為 Studio 功能。已有相容版本時可在開啟的空白測試專案中使用 `afterbuild resolve-import BUNDLE_DIR --project 專案名稱`。程式核對專案名稱與影格率，僅嘗試新增時間軸，不會存檔、刪除時間軸或開始算圖。直接控制需在自己的 Resolve 驗證。
- 如需 MCP，設定本機 stdio 客戶端的 command 為 afterbuild，args 為 ["mcp","RUN 的絕對路徑"]。只提供狀態、列出和產生交換檔。另加 ["--project","指定名稱"] 才開放匯入。每個服務只面向啟動時指定的影片，不開網路連接埠。

## 版本更新影片

在本機已複製的 GitHub 專案執行 `afterbuild changes ./update --repo ../my-app --from v1.0 --to v1.1`。若未指定 --to 則採用 HEAD。僅讀取已提交的歷史與差異，產生 changes.json，列出提交、檔案、行數、新增的函式與介面名稱。這些是線索，尚未驗證功能。

再選一個空目錄，以 --recipe 指定本機示範流程。可參考 [VCTR 兩版比較](../examples/vctr/update.json)。before 和 after 各需要一個來源及可見結果斷言。show 標記指定影片切入點。長度以 120 BPM 的 beats 決定。

- static 指定每一版 Git 裡的靜態站目錄，例如 "."。自動啟動隔離的本機伺服器，無需切換工作目錄。
- url 指向已備妥的隔離示範站，請自行核對對應的版本。需要啟動本機測試程式時，可換成 command 陣列，第一項為相對流程檔的可執行檔名，其餘為參數。程式第一行應印出本機 URL。手動審過內容才加 --launch，絕不自動執行下載的建置指令。
- 正式輸出會比較結尾畫面、影片審片，並產生 whats-new.mp4、whats-new.gif 和 README-snippet.md。--draft 只製作預覽。不會改原專案、建立 Release 或發布。請先確認差異和操作確實相關。


## 完整測試

在已安裝套件的環境執行以下測試。最後一項需要已有完整輸出的 RUN，會用它測試新片匯入及下載。

~~~bash
node --test --test-isolation=none tests/*.test.mjs plugins/afterbuild/tests/*.test.mjs
.venv/bin/python tests/audio_test.py
.venv/bin/python tests/resolve_test.py
node tests/studio-smoke.mjs "$RUN"
~~~

本機配音使用 [Piper 超文](https://huggingface.co/rhasspy/piper-voices/blob/main/zh/zh_CN/chaowen/medium/MODEL_CARD)與 [Kathleen](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/kathleen/medium/MODEL_CARD)。語音模型與依賴套件分開下載。使用者自備的配樂與錄影仍須有相應使用權。

## 本機 AI 引擎

在「AI 導演 → 修改單鏡」選擇本機模型、輸入指令、核對提案，再另存新版本。例如「讓這一鏡多一點呼吸空間，過場也柔和一些」。明確指定的秒數、引號內文案與轉場優先。底部原有的「生成」仍能使用離線規則。模型只回傳受限的剪輯資料，無法執行程式、指定檔案或開啟網址。複雜拍攝可另用 Codex 的 Afterbuild Skill。

選用本機模型時，使用 Python 3.13 安裝一次。下載約 950 MB 的 [Qwen3.5 0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) Q8 與視覺模組，兩個檔案均檢查 SHA-256。若只處理文字，可在第一行加 --text-only。若有離線模型包，將內容解壓至專案根目錄，第一行改加 --verify。已有相容的 llama-server 可用 AFTERBUILD_LLAMA 指定絕對路徑，省略第二行。

~~~bash
python scripts/install-director.py
python scripts/install-runtime.py
~~~

第二行下載固定版本的 [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13642)。Windows、Linux 的 x64 電腦有可用的 Vulkan 驅動時可加 --vulkan。預設下載 CPU 版，另提供 Windows/Linux ARM64 和 Apple Silicon 原廠套件。Linux x64 經實測，其他平台尚未實測。模型可跨平台複製，執行檔依平台另裝。自行編譯或缺少相容硬體時仍可用規則模式。請預留至少 2 GB 工作空間及算圖所需容量。

推理程序只在提出需求時啟動，使用隨機的本機連接埠和一次性憑證，結束即釋放。自動模式若無法啟動，嘗試 CPU。選配 Ollama 限同機 11434 已安裝的本機 GGUF 模型，啟動 Ollama 時設 OLLAMA_NO_CLOUD=1，在啟動 Studio 前指定 AFTERBUILD_OLLAMA_MODEL。僅支援文字和結構化輸出。沒有自動下載模型、付費 API 或雲端備援。請使用自己信任的本機服務。小模型可能誤解語意或捏造文字，請先看提案。

## 分鏡與剪輯

在「新增影片」選取本機錄影、填寫名稱與簡介，點「AI 規劃分鏡」。模型會依簡介選擇風格、配樂、畫面配置和要停留較久的動作。一般錄影可依簡介分成一到六段操作。明確填入的開場、操作、結果、結尾優先。新片依影片長度和節奏切分，分鏡提案階段不會解讀整段錄影，請手動核對操作時間。

一般專案已有成片時可使用「AI 導演 → 重排全片」。例如「給新手看的電影感煞車教學，放慢節奏，做精華版，讓觀眾能看清楚煞車提示」。依標題、字幕和簡介找主鏡頭，可按原順序選取主鏡頭附近的操作，保留首尾和有明確驗證要求的畫面。精華版會縮短總片長。保留全片時，會保留總長與各段實錄的來源範圍。已配音的鏡頭保留說話時間，自備音軌優先。

先核對主鏡頭、配樂和各段標題，確定後才按「套用並另存新版本」。提案只在目前服務保留最近 12 筆，每筆只可套用一次，成片保留 direction.json 和審片報告。目前以七個視覺主題作基礎，模型沒有權限動態執行新程式或操作外部網站。

## 看圖審片與另存修正版

用「AI 導演 → 審片與修正」先看提案。每鏡抽三幀做對比量測，其中一幀送進本機視覺模型，估計內容類型和文字可讀性。選離線規則時略過模型。每次支援 1 至 24 鏡。

- 檢查字級、閱讀時間、短鏡頭閃光、游標和操作區域尺寸。依據模型及畫面幾何條件，可以放大介面、將標題分行或延長鏡頭。低對比或旁白不能讓出時間時，標為需人工核對。
- 「套用並另存新版本」只執行一輪修正，保留原片、總幀數和實錄來源區間。新版要通過原有解碼、聲音、剪點與畫面檢查。再用相同方法抽查新版，於該版本的 visual-review.json 比較前後。未通過技術檢查不會列為成功。若技術檢查通過但視覺複檢失敗，會另行標明。
- 抽樣不代表看過每一幀。小模型會誤認文字、深色介面與圖表。請核對文案、操作時機、隱私和敘事。建議項目歸零只代表本次檢查沒有其他可自動修正的問題。

~~~bash
afterbuild critique "$RUN"
afterbuild critique "$RUN" --provider cpu
afterbuild critique "$RUN" --provider template
afterbuild critique "$RUN" --fix
~~~

前三行只讀取並提出建議。最後一行會自動修正、算圖及複檢一次，若沒有可修正項目便保留原版。模型包可用 python scripts/pack-director.py 製作，與程式碼分開傳遞。

完整測試之外，模型與 Chrome 已就緒時可在專案根目錄執行以下實際算圖測試。請使用至少含一個操作鏡頭的完整輸出。審片測試須選用有待修正項目的短片。

~~~bash
node tests/director-smoke.mjs "$RUN" film '電影感精華版，放慢節奏'
node tests/director-smoke.mjs "$RUN" review
~~~
