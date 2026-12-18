# Price Slider 發布規則

本包尚未發布。以下由使用者自行操作。保留原網址、舊資料與既有簽章。

## Android GitHub Release

1. 在正式 repo `slider60213/PriceSlider` 使用新的三段穩定 tag，例如 `v1.0.3`（也接受 `1.0.3`）。每次新版建立新 tag，不沿用 `PriceSlider_Android`。
2. 以正式 release 發布，不設 draft 或 prerelease。
3. **直接上傳 `PriceSlider-1.0.3-arm64.apk`**，等資產上傳完成。也可另放 `PriceSlider-1.0.3-arm64-APK.zip` 方便手機下載，但只有 ZIP 不會觸發 App 更新提示。
4. tag 與 APK 檔名中的版本必須相同。下一個修補版本可用 `v1.0.4` 和 `PriceSlider-1.0.4-arm64.apk`。新版仍使用原簽章並遞增 Android versionCode。本版為 59，下版至少 60。
5. 下載並核對上傳的 APK 雜湊、簽章與版本，再公告。App 的檢查只讀公開 metadata，不會下載驗證遠端 APK 內容或替使用者安裝。

偵測只接受正式 repo 的 HTTPS release 與 download 路徑、檔名精確符合版本的 ARM64 APK、資產 state=uploaded 且 size>0。不需要也不應放入 token。API 最多讀三頁、300 筆，若掃描不完整就顯示暫時無法確認，不會誤稱最新版。限流時稍後再試。

## 同一 repo 的 Android 與 PWA

可用同一個 `v1.0.3` 同時附 Android APK、手機 ZIP 與 PWA repo ZIP。也可只發 PWA。沒有符合規則的 Android APK 時，Android 會略過該 release，不把 PWA 版號當成 Android 更新。

## PWA 與 iPhone 主畫面版

GitHub Release 裡的 repo ZIP **不會自行部署 PWA**。解開完整 repo，將 `/docs` 的同一版本全部放到原 Pages 來源。沿用 `https://slider60213.github.io/PriceSlider/`、原 manifest 的 id/start_url/scope，以及原資料庫名稱與儲存鍵。

`docs/app.js` 的 pwaRelease、`docs/updates.js` 的 updateVersion、`docs/scanner.js` 的 scannerVersion 與 `docs/sw.js` 的 RELEASE 必須同版，並一起上傳 Truchas_Slider_A_Swipe_Left.wav、Truchas_Slider_A_Swipe_Right.wav、receipt-engine.js、zxing-reader.js、zxing_reader.wasm、zxing-license.txt、scanner.css、updates.css、feedback.js 及所有既有資產。Service Worker 會檢查主要程式與更新模組版本，不完整的新版本不應提供「立即更新」。保持完整 repo 同次部署，避免混合不同版本檔案。

0.8.15 使用者首次進入 1.0.3，可用既有「⋯ → 檢查更新 → 更新並重新開啟」。1.0.0 至 1.0.2 使用者可直接選「⋯ → 檢查更新 → 立即更新」。先儲存正在編輯的內容，正常情況直接在 App 內更新。iPhone 主畫面版備援方式為儲存、關閉、重開原圖示。不要刪除 App、清除網站資料或重新安裝來更新。

發布後仍需實體 Android／iPhone 確認覆蓋安裝、原生相簿、主畫面版 SW 更新及返回流程。此交付未執行真機或線上發布。
