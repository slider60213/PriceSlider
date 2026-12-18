# Price Slider 發布規則

PWA 1.0.13 從 main 分支的 /docs 部署。保留原網址、舊資料與既有 Android 1.0.13 標籤。

## Android GitHub Release

1. 在正式 repo `slider60213/PriceSlider` 使用新的三段穩定 tag，例如 `v1.0.13`（也接受 `1.0.13`）。每次新版建立新 tag，不沿用 `PriceSlider_Android`。
2. 以正式 release 發布，不設 draft 或 prerelease。
3. **直接上傳 `PriceSlider-1.0.13-arm64.apk`**，等資產上傳完成。也可另放 `PriceSlider-1.0.13-arm64-APK.zip` 方便手機下載，但只有 ZIP 不會觸發 App 更新提示。
4. tag 與 APK 檔名中的版本必須相同。下一個修補版本可用 `v1.0.14` 和 `PriceSlider-1.0.14-arm64.apk`。新版仍使用原簽章並遞增 Android versionCode。本版為 69，下版至少 70。
5. 下載並核對上傳的 APK 雜湊、簽章與版本，再公告。App 的檢查只讀公開 metadata，不會下載驗證遠端 APK 內容或替使用者安裝。

偵測只接受正式 repo 的 HTTPS release 與 download 路徑、檔名精確符合版本的 ARM64 APK、資產 state=uploaded 且 size>0。不需要也不應放入 token。API 最多讀三頁、300 筆，若掃描不完整就顯示暫時無法確認，不會誤稱最新版。限流時稍後再試。

1.0.9 起，使用者點頂端帶箭頭的標誌，可直接將已核對的官方 APK 連結交給 Android 開啟。從 1.0.13 起，更新入口集中在頂端標誌。下載檔案後由使用者確認安裝，系統負責檢查套件和簽章。更新檢查本身不會下載 APK。PWA 只有在較新版本的 service worker 就緒後才會顯示箭頭。舊版請先透過原本的更新入口升級。

## 同一 repo 的 Android 與 PWA

可用同一個 `v1.0.13` 同時附 Android APK、手機 ZIP 與 PWA repo ZIP。也可只發 PWA。沒有符合規則的 Android APK 時，Android 會略過該 release，不把 PWA 版號當成 Android 更新。

## PWA 與 iPhone 主畫面版

GitHub Release 裡的 repo ZIP **不會自行部署 PWA**。解開完整 repo，將 `/docs` 的同一版本全部放到原 Pages 來源。沿用 `https://slider60213.github.io/PriceSlider/`、原 manifest 的 id/start_url/scope，以及原資料庫名稱與儲存鍵。

`docs/app.js` 的 pwaRelease、`docs/updates.js` 的 updateVersion、`docs/scanner.js` 的 scannerVersion 與 `docs/sw.js` 的 RELEASE 必須同版，並一起上傳 Truchas_Slider_A_Swipe_Left.wav、Truchas_Slider_A_Swipe_Right.wav、receipt-engine.js、zxing-reader.js、zxing_reader.wasm、zxing-license.txt、scanner.css、updates.css、feedback.js 及所有既有資產。Service Worker 會檢查主要程式與更新模組版本，不完整的新版本不應提供「立即更新」。保持完整 repo 同次部署，避免混合不同版本檔案。

0.8.15 使用者首次進入 1.0.13，可用既有「⋯ → 檢查更新 → 更新並重新開啟」。1.0.0 至 1.0.12 使用者可直接選「⋯ → 檢查更新 → 立即更新」。先儲存正在編輯的內容，正常情況直接在 App 內更新。iPhone 主畫面版備援方式為儲存、關閉、重開原圖示。不要刪除 App、清除網站資料或重新安裝來更新。

發布後仍需實體 Android／iPhone 確認覆蓋安裝、原生相簿、主畫面版 SW 更新及返回流程。


## 多視窗更新

等待啟用的 1.0.13 service worker 收到立即更新要求時，會檢查相同應用程式範圍的其他視窗。還有其他視窗時先不啟用。請先保留其他視窗的輸入，關閉其他視窗再重試。1.0.8 和 1.0.9 的更新介面遇到這種情況會在約 20 秒後顯示一般失敗訊息。從 1.0.10 更新至支援同樣檢查的後續版本，才會出現關閉其他分頁的專用提示。

舊版已開啟的頁面仍使用舊有寫入方式。此檢查無法阻止兩個舊版頁面寫入，也無法控制瀏覽器沒有列出的視窗。升級前請先保留未存輸入，避免從過時的分頁儲存。驗證內容見 [驗證紀錄](VERIFICATION.md)。

更新金幣從 1.0.11 起提供。網頁版只在使用者觸發更新後的同一分頁，以相符的新頁面與新 service worker 核對進度。舊版不會建立交接狀態，首次升級至 1.0.11 會直接顯示原標誌。
