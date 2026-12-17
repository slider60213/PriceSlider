# Price Slider 0.8.15 — 回饋入口與照片取消修正

承接本機 0.8.14 與已批准的 Logo02，保留照片取消修正、既有功能、資料格式與原網站網址。新增或編輯商品時，取消相簿／相機不會清掉表單草稿；仍可重新選照及儲存。

首頁「⋯」彈窗右下角新增原配色的圓角矩形「意見回饋」按鈕，支援繁中、英文、簡中、日文與韓文。使用者點擊後，以獨立分頁外開固定的 [Google 表單](https://docs.google.com/forms/d/e/1FAIpQLScGX-sg4u6RPXH70NQZ4Wd7_CwoEoqnGviFSTk7ZS1rfHKxrQ/viewform)。主入口免 Google 登入；提供問題／建議文字欄及選填的圖片／影片連結欄，不收 Email、不要求上傳檔案。

App 不附加帳本、照片、帳號、位置、裝置 ID 或隱藏遙測。連結沒有預填參數，使用 noopener、noreferrer 與 no-referrer；原頁網址及未存草稿保持不變。表單只由使用者自行填寫。

## 版本與交付

- PWA 顯示版本與 Service Worker release 同步為 0.8.15。新增的 feedback.js 納入離線資產。
- 保留 manifest 的 id/start_url/scope、資料庫與儲存鍵、Logo02、README 封面、OCR 及所有既有功能。沒有資料移轉或清除程式。
- 完整 ZIP 包含 `/docs`、README、兩張封面及所有離線／OCR 資產；不包含私人原圖、回報影片、帳本、APK、金鑰或建置環境。
- 未發布、push 或改動線上設定。日後部署仍沿用原網址與 `/PriceSlider/` 路徑，使用原入口「⋯ → 檢查更新 → 更新並重新開啟」，不需移除主畫面圖示或清除網站資料。
- Android 0.5.46 在獨立專案同步處理照片取消及固定回饋入口，保留 0.5.45 小工具語言修正、Logo02、App ID 與原簽章；Android 不屬於原網頁 repo，因此另交付 ARM64 APK／ZIP。

## 驗證

28 項照片取消回歸、11 項 0.8.14 → 0.8.15 更新及離線回歸、兩平台 14 項 UI 檢查均通過。全新未登入瀏覽器可讀取正式表單的兩個欄位；沒有代填或送出回覆。Android 32 項回歸及新舊簽章比對通過。詳細範圍與真機限制見 [VERIFICATION.md](VERIFICATION.md)。

---

# Price Slider 0.8.14 — 取消選照片後保留編輯狀態

## 問題與修正

在新增或編輯商品紀錄中開啟相簿／相機，再取消選取時，檔案欄位會發出可往父元素傳遞的 `cancel` 事件。原本的表單處理器未核對事件來源，誤清除 `editing` 狀態；因此表單仍顯示已填內容，卻無法再選照片或儲存。

本版僅讓主表單處理自己的 `cancel` 事件。取消照片選取時保留品項、草稿與照片；真的關閉表單時仍正常清理。Safari 分頁與加入主畫面的 PWA 使用同一修正。

## 版本與資料相容性

- 以最新本機 Logo02 repo 為基礎。已核對目前線上 0.8.13：app.js 只有版本字串差異，style.css、model.js、index.html 與三張 App 圖示皆相同。
- PWA 顯示版本及 Service Worker release 同步為 0.8.14。
- 不修改版面、Logo02、帳本／照片格式、資料庫名稱與版本、儲存鍵、manifest 或原網站網址。
- 新版 ZIP 包含完整網頁 repo、原有封面及所有 OCR 資產；不包含私人回報影片、原始私人截圖、個人帳本、APK 或簽章。
- 本次未發布、push 或修改線上設定。部署後可從原入口「⋯ → 檢查更新 → 更新並重新開啟」，無須刪除主畫面圖示或清除網站資料。

## 驗證

見 [VERIFICATION.md](VERIFICATION.md)。測試包含兩個瀏覽器引擎及分頁／主畫面模式。實體 iPhone 原生相簿關閉以標準 `cancel` 事件模擬，尚未完成真機回測。

---

以下保留前版封面及 Android 獨立交付說明。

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
