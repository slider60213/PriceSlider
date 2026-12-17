# Price Slider 1.0.0 驗證紀錄

主機 DESKTOP-KCIIFGN。以已交付的 Android 0.5.46 / PWA 0.8.15 另存新版本，沿用原簽章、App ID、Logo02、資料格式、回饋連結與網站路徑。舊交付不覆寫，沒有 push、發布或上架。

## 實際入口與結果

| 範圍 | 已執行 |
| --- | --- |
| PWA 0.8.15 → 1.0.0 | 11 項通過：從原「⋯ → 從備份還原」載入含預算與兩張照片的虛構帳本，再按「檢查更新 → 更新並重新開啟」。帳本、照片、預算、靜音設定保留；匯出、搜尋、離線、OCR、圖表／預算回歸、封面及桌面載入正常。 |
| 新更新流程 | 21 項通過：從 1.0.0 的實際選單及背景重新連線事件，使用本機模擬的 1.0.1 / 1.0.2 發布。自動發現不打斷編輯、編輯結束才提示一次、未存預算阻止重載、「立即更新」啟用 SW 並受控重載、另一分頁草稿保留、儲存後再更新成功、離線可重試、不完整 bundle 不提供更新且補齊後可重試。兩平台五語指南、可搜尋 Manual 文字同步、Android 各種結果及桌面版面通過。 |
| Android 原生 | 45 項通過：AndroidChecks、WidgetLanguageChecks、FeedbackChecks、UpdatesChecks。包含既有照片結果與小工具語言、回饋固定 intent、新更新資產 WebView 載入、1.0.10 > 1.0.9、略過 PWA-only／草稿／預覽版／ZIP-only／錯誤架構／空或未完成 APK／非官方 URL／版本不符資產、限流狀態與零參數正式下載頁 intent。 |
| 照片取消 | 28 項通過：WebKit / Chromium，各測分頁及模擬主畫面模式；舊版對照、反覆取消相簿／相機、重新選照、多照片、多品項、編輯既有紀錄、真正關閉表單及重載。 |
| 回饋與原生照片前端 | 14 項通過：兩平台五語「⋯ → 意見回饋」、固定作答目的地、無附加資料、原網址／未存預算／帳本保留；Android 取消、重選、照片保留、多品項儲存及重載。沒有代填或送出表單。 |

手機 390 × 844 與桌面 1365 × 900 的更新選單已操作及人眼檢查。沿用原字體、配色、圖示與元件，指南在選單內容中排列，不遮住按鈕。兩平台繁中、英文、簡中、日文、韓文的更新說明與 Manual 搜尋使用同一份內容。

## 版本、來源與簽章

- Android versionName 1.0.0 / versionCode 56；`tw.slider.priceslider` 與權限不變。透過原 `release.ps1 → build.py` 使用既有簽章，不產生新金鑰。
- PWA 的 app.js、updates.js、sw.js、cache、選單、README 與封面版本標示為 1.0.0。manifest id/start_url/scope、資料庫名稱／版本與儲存鍵不變。
- Android model.js、history.js、QuickWidget.java、回饋常數及 Logo02；PWA model.js、manifest、三張圖示與兩張封面均與來源逐位元相同。封面圖沒有內嵌舊版號，README 封面標示 1.0.0。
- ARM64 APK 經 apksigner、zipalign 與 CRC 檢查，憑證與原 0.5.45 Logo02 ARM64 APK 一致（0.5.46 亦沿用同簽章），APK 資產與最終工作目錄相同。
- PWA repo ZIP 逐檔與工作目錄相同，README 相對連結存在，內附 CHECKSUMS.sha256。Android 專案、簽章、金鑰、真帳本、私人原圖、測試檔、快取與 build artifacts 未混入網頁 repo。

## 公開資料與發布規則

唯讀取得 GitHub 正式 repo Releases API（HTTP 200），當時只有 `PriceSlider_Android` 舊 tag，資產為 0.5.45／0.5.46 手機 ZIP。這不符合新版偵測規則，應顯示未找到相容的直接 APK。沒有為測試建立或發布假 release。

未來的符合／不符合情境用隔離 fixtures 測試。見 [PUBLISHING.md](PUBLISHING.md)：穩定 `v1.0.0` tag，加上直接 `PriceSlider-1.0.0-arm64.apk`，不可只上傳 ZIP；PWA-only release 不觸發 Android 更新。把 PWA ZIP 放到 Release 不等於部署 `/docs`。

## 尚未驗證

- 沒有連接實體 Android 或 iPhone，未完成真機覆蓋安裝、系統相簿／相機 UI、系統瀏覽器返回、啟動器刷新或 iPhone 主畫面 SW 更新。
- Android 原生用 Robolectric，前端 bridge 用隔離 fixtures。真實 SW 更新測試在 Chromium 執行，iPhone standalone 為模擬；WebKit 執行照片取消回歸，不代表真實 iOS 安裝及 SW 流程。
- 沒有實際發布新 Release／Pages，因此正式線上「找到 1.0.0 → 手機下載安裝」須發布後真機驗證。App 只核對公開 metadata，不下載檢查未來遠端 APK 的簽章或實際架構；發布者須核對上傳資產。
- 未更動 Google Form、寄信或新增後端。送出確認、使用者 email 回執、開發者通知及公開進度由表單協調者另驗證；App 不宣稱知道外部表單是否已提交。
