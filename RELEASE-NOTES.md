# Price Slider 0.8.12 — README 封面更新包

## 內容

- 基於本機尚未發布的 0.8.11 完整來源，未採用公開網站的舊版。
- README 新封面及 1280 × 640 social preview，以本次提供的手機截圖合成並遮蔽個人資料；不包含未處理的原始截圖。
- PWA 顯示版本與 Service Worker release 同步為 0.8.12。
- 保留 0.8.11 的預算日期／錢袋控制、長條明細、雙指縮放、平移與重設，以及比價、發票、備份、照片和離線資產。
- `docs/model.js`、頁面版面、資料庫名稱與版本、儲存鍵、manifest 的 id/start_url/scope 均沿用 0.8.11；沒有資料移轉或清除程式。
- 未 push、發布或修改 GitHub Pages / social preview 線上設定。

## Android 獨立更新

Android 0.5.45（versionCode 54）已另行完成既有桌面小工具的語言同步修正；使用既有簽章並提供可覆蓋安裝 APK。原有 PriceSlider 網頁 repo 不含 Android 建置專案，本 ZIP 不加入私人建置環境、簽章、金鑰、帳本或 APK。

Android 自動回歸及模擬多個既有小工具更新已通過；未連接實體 Android 手機，尚未驗證實機覆蓋安裝與啟動器刷新。封面中的 Android 字樣代表產品平台，不表示此網頁 ZIP 內含 APK。

## 封面

採用本次 8 張原圖中的 3 張清楚中文介面（首頁、收支、比價），保留直式畫面比例。以內建 imagegen 合成，再等比例縮放為 1280 × 640。個人欄位以實色遮罩處理；未使用帶條碼的手機桌面畫面。兩份封面內容相同，分別供 README 與 social preview 使用。

製作提示摘要：奶油色背景、深綠文字、薄荷綠與黃色點綴；左側產品名稱及功能文字，右側三個直式介面；保留介面元素並遮蔽個人消費明細、金額、日期、時間、地址及照片，不加入條碼或私人桌布。

## 驗證

本次本機驗證紀錄見 [VERIFICATION.md](VERIFICATION.md)。實際 GitHub Pages 上線結果與 iPhone / Android 真機操作未在本次執行。
