# Afterbuild Mini · Qwen3.5 0.8B Q8

這份資料包可供多台電腦共用，包含文字模型、視覺投影模組和[授權文件](third-party/README.md)。兩個權重檔共約 950 MB。請保留授權文件。包內沒有影片、帳號、系統執行檔或完整 App。

1. 在另一台電腦先安裝 Afterbuild 1.3 的依賴套件，再將資料包解壓到專案根目錄。模型放在隱藏的 `.models/director/`，若已有同名檔請先驗證。
2. 在專案的 Python 3.13 環境執行 `python scripts/install-director.py --verify`，檢查兩個檔案。這個步驟不會下載模型。
3. 執行 `python scripts/install-runtime.py` 取得適合該系統的 llama.cpp。Windows 或 Linux x64 有 Vulkan 驅動可以在安裝時加 `--vulkan`。下載一次後就能離線推理。若已有相容的 llama-server，可直接設定 AFTERBUILD_LLAMA 指向它。
4. 執行 `pnpm studio`，打開終端機顯示的本機網址。點「AI 導演」，可用自動或 CPU 模式。若只需模板和精確剪輯指令，可跳過模型安裝。

已實測 Linux x64 的 CPU 和 NVIDIA Vulkan。Windows、Apple Silicon 和 Linux ARM64 提供安裝選項，尚未實機測試。記憶體、作業系統、編碼器及瀏覽器版本都會影響能否算圖。Apple Intel 等沒有對應預編譯版本的電腦可自行提供相容執行檔。
