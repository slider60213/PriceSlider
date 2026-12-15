# Price Slider 0.6.1

以 iPhone 為主的比價與記帳 PWA。網站第一次開啟會顯示「加入主畫面」圖解。網站內容全部在 `docs` 資料夾，可直接部署至 GitHub Pages。

## 發布網站

1. 解壓縮。使用 [GitHub 建立儲存庫](https://github.com/new)，例如 `PriceSlider`。若使用 GitHub Free 個人帳號，請選 Public，並確認可以公開此網站和程式碼。
2. 在 repo 的 Code 頁面選擇 Upload files。若是空白 repo，點 uploading an existing file。將整個 `docs` 資料夾拖入並提交到 `main`。確認 GitHub 上的檔案路徑為 `docs/index.html`。這份 README 可留在本機。
3. 進入 Settings → Pages，在 Build and deployment 下選擇 Deploy from a branch，指定 `main` 與 `/docs`，再按 Save。
4. 等待部署完成，按 Visit site。請分享 Pages 網址，別分享 repo 或 ZIP 網址。若有自訂網域，請啟用 HTTPS。

## 在 iPhone 使用

用 Safari 開啟已發布的網址，選擇「分享」→「加入主畫面」。若有「打開為網頁 App」，請保持開啟，最後點「加入」。請從主畫面啟動後再記帳。網頁中可從右上「⋯」重開教學。

## 帳本和隱私

- 這個版本以空白帳本開始，保留 LOGO 選單的 LinkedIn 與 GitHub 公開連結。桌面 QR Code 由瀏覽器根據網站網址產生。
- 不要將個人帳本 JSON、商品照片、金鑰或 Android APK 上傳到這個 repo。從其他版本轉移時，先在原裝置匯出 JSON，再從主畫面啟動新版，選「⋯ → 從備份還原」。還原會取代現有帳本。
- 帳本保存在當前裝置的瀏覽器或主畫面 App，不自動跨裝置同步。更換網址、清除網站資料或換機前請備份。請只在可信任的帳號下部署，同一個網域的其他網站可能共用瀏覽器儲存空間。
- 首次載入需連網。待「⋯」顯示「可離線記帳」後可離線操作。查詢新匯率時會向 Frankfurter 傳送幣別和日期區間，也可手動輸入匯率。

[GitHub Pages 部署說明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
