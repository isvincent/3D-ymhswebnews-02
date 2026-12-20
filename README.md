# 楊梅高中近 30 天最新消息｜3D 星際全息資訊觀測站

- **線上 3D 互動網站（GitHub Pages）**：https://isvincent.github.io/3D-ymhswebnews-02/
- **GitHub 專案儲存庫**：https://github.com/isvincent/3D-ymhswebnews-02

將 [桃園市立楊梅高級中等學校](https://www.ymhs.tyc.edu.tw/) 官方網站的「最近 30 天最新消息（含消息公佈欄與榮譽榜、完整內文及隨附檔案下載連結）」自動擷取並轉化為開放式 **3D 星際軌道全息觀測甲板（Orbital Holo-Deck）** 互動網站。上架 GitHub 後透過 **GitHub Actions** 每日定時自動更新最新資料並同步發佈至 **GitHub Pages**。

---

## 核心特色

1. **自動擷取最近 30 天最新消息與每日自動更新**
   - `scripts/fetch_news.py` 完全採用 Python 標準函式庫撰寫（零外部套件相依，高穩定度），自動探測楊梅高中首頁 `iSchool` 最新消息與榮譽榜模組 UID，正確處理置頂公告（`top=1`）與一般公告分頁邏輯。
   - 多執行緒同步擷取單篇公告詳細頁面（`show.php`）之完整內文、精確發佈時間與真實附件下載連結（PDF／公文檔案），並自動彙整每日發佈趨勢、各處室統計、類別佔比與點閱排行至 `data/news.json`。
   - `.github/workflows/daily-update.yml` 設定每日排程（台灣時間 `06:30` 與 `14:30`）自動執行爬蟲並推送最新 `data/news.json`，亦支援於 GitHub Actions 介面手動一鍵觸發（`workflow_dispatch`）。

2. **無建築拘束的開放式擬真 3D 互動場景**
   - **技術架構**：整合 **Three.js**（PBR 金屬與自發光材質、即時陰影、多點光源、高解析度動態 `CanvasTexture`）、**GSAP**（流暢曲線鏡頭飛行與升降微互動動畫）與 **Tone.js**（即時 Web Audio 合成環境太空和弦、全息點擊音效、鏡頭飛行推進音、角色專屬合成語音與機械伺服音效）。
   - **可運轉與互動的精密物件**：
     - **量子陀螺儀能量核心**：三軸反向旋轉陀螺環、底部散熱渦輪扇葉與磁浮八面體能量晶體（點擊可切換「超頻掃描模式」並釋放能量波紋）。
     - **雙關節精密工業機械手臂（×2）**：持續執行雷射掃描動作，點擊可觸發三段快速校準。
     - **四旋翼自主巡邏無人機（×3）**：螺旋槳高速運轉並投射探照光束掃描甲板，點擊可執行 360° 空中特技翻滾。
     - **雙軌磁浮資料列車（×6）** 與 **深空同步碟型通訊天線（×2）**：沿甲板磁浮軌道正反向穿梭，點擊列車可觸發渦輪加速。
   - **多維度 3D 空間儀表板與全息顯示幕**：
     - **中央巨型主全息投影幕**：即時投影當前聚焦公告的標題、處室、點閱熱度與內文摘要。
     - **4 座大型立體 3D 統計儀表台**：包含「30 日公告發佈趨勢波形儀」、「各處室發佈能量環狀矩陣」、「熱門點閱 TOP 6 觀測屏」與「系統自動同步暨類別頻譜監控台（含動態旋轉雷達指針）」。
     - **雙層環形 24 座可升降全息公告資訊艙** + **高空全量星鏈資料晶體環**：近景 24 座高解析度全息螢幕支援批次切換與篩選連動；高空雙螺旋軌道則將最近 30 天全部公告（300+ 則）逐一具象化為可懸停預覽、可點擊開啟的發光資料晶體。
   - **4 位可互動的多關節人物與機器人角色**：
     - **指揮官 艾莉絲**（中央主控台總覽簡報）、**工程師 凱伊**（於東側機械臂與儀表台間自然邁步行走巡檢）、**分析官 諾瓦**（操作全息星圖儀分析升學與營隊活動）、**助理機器人 嗶波 B1-BO**（沿環形步道滑行巡邏、自然眨眼，點擊會開心跳躍旋轉）。點擊任一角色皆會轉向鏡頭揮手互動，並根據最新真實公告數據進行對話與快捷導引。

3. **自動巡航與手動自由導覽雙模式**
   - **桌面操作**：滑鼠左鍵拖曳旋轉、滾輪縮放、右鍵平移；滑鼠懸停顯示準星資訊卡。
   - **行動裝置操作**：單指拖曳旋轉、雙指捏合縮放與平移。
   - **一鍵回到全景** 與 **自動巡航導覽**：點擊「自動導覽」即由 GSAP 帶領依序巡禮指揮官、3D 統計儀表板、重點公告終端與核心設備；途中任意拖曳畫面即可無縫接管為手動模式。

4. **RWD 響應式介面與 PWA 漸進式網頁應用**
   - 自適應桌面寬螢幕、平板與手機直向／橫向版面（手機版檢索面板自動轉為符合單手操作的底部上滑抽屜 Bottom Sheet，並支援 `safe-area-inset` 安全邊距）。
   - 內建 `manifest.json`、多尺寸應用程式圖示與 `sw.js` Service Worker（公告資料採用 Network-First 優先同步最新訊息、離線自動回退快取；核心程式碼採用 Stale-While-Revalidate 秒開策略），可安裝至電腦桌面與手機主畫面獨立執行。

---

## 完整專案檔案架構

```text
.
├── index.html                        # 網站首頁（3D 場景容器、RWD HUD 導覽介面、詳情視窗、ImportMap）
├── manifest.json                     # PWA 應用程式設定檔
├── sw.js                             # PWA Service Worker 離線快取與網路同步策略
├── README.md                         # 專案架構與 GitHub 部署教學說明文件
├── requirements.txt                  # Python 執行環境說明（標準函式庫零外部套件相依）
├── .nojekyll                         # 停用 GitHub Pages Jekyll 處理以完整提供靜態檔案
├── .gitignore                        # Git 忽略清單
├── .github/
│   └── workflows/
│       └── daily-update.yml          # GitHub Actions 每日定時自動更新最新消息工作流程
├── assets/
│   └── icons/
│       ├── icon.svg                  # 向量應用程式圖示
│       ├── icon-192.png              # PWA 192x192 圖示
│       ├── icon-512.png              # PWA 512x512 圖示
│       └── apple-touch-icon.png      # iOS 主畫面 180x180 圖示
├── css/
│   └── style.css                     # RWD 響應式科幻指揮艙介面樣式表
├── js/
│   ├── main.js                       # 主控制器（資料載入、篩選搜尋、OrbitControls、GSAP 導覽、角色對話、PWA）
│   ├── world.js                      # Three.js 開放式 3D 觀測甲板、幾何模型、光源陰影、人物與機械運轉動畫
│   ├── textures.js                   # 高解析度動態 2D Canvas 轉 3D CanvasTexture 全息螢幕與統計圖表渲染器
│   └── audio.js                      # Tone.js Web Audio 空間環境音與互動音效合成引擎
├── scripts/
│   ├── fetch_news.py                 # 楊梅高中最近 30 天最新消息自動擷取腳本
│   └── generate_icons.py             # PWA 圖示自動生成工具腳本
└── data/
    └── news.json                     # 最近 30 天最新消息結構化資料與多維度統計指標
```

---

## 本機端測試與更新方式

1. **手動更新最近 30 天最新消息資料**（需具備 Python 3.9 以上版本，無須額外 `pip install`）：
   ```bash
   python scripts/fetch_news.py
   ```
   執行完成後會自動更新 `data/news.json`。

2. **於本機啟動網頁伺服器預覽 3D 網站**（因 ES Modules 與 Service Worker 需透過 HTTP 協定載入，請勿直接雙擊 `file://` 開啟）：
   ```bash
   python -m http.server 8080
   ```
   接著開啟瀏覽器前往 `http://localhost:8080` 即可完整體驗。

---

## 上架 GitHub 與啟用每日自動更新步驟

1. **建立並推送至 GitHub 儲存庫**
   將本專案所有檔案提交並推送到您的 GitHub Repository（建議分支名稱為 `main`）：
   ```bash
   git add .
   git commit -m "feat: 建立楊梅高中近30天最新消息 3D 全息觀測站與每日自動更新流程"
   git branch -M main
   git remote add origin https://github.com/isvincent/3D-ymhswebnews-02.git
   git push -u origin main
   ```

2. **確認 GitHub Actions 寫入權限**
   - 進入 GitHub 儲存庫頁面的 **Settings** → **Actions** → **General**。
   - 在 **Workflow permissions** 區塊確認勾選 **Read and write permissions**（本專案 `.github/workflows/daily-update.yml` 亦已宣告 `permissions: contents: write`），按 **Save**。

3. **開啟 GitHub Pages 線上網站**
   - 進入 **Settings** → **Pages**。
   - 在 **Build and deployment** → **Source** 選擇 **Deploy from a branch**。
   - **Branch** 選擇 `main`、資料夾選擇 `/ (root)`，點擊 **Save**。
   - 等待約 1 分鐘後，即可透過 `https://isvincent.github.io/3D-ymhswebnews-02/` 瀏覽 3D 網站！

4. **立即測試自動更新流程（選用）**
   - 點選儲存庫上方的 **Actions** 頁籤 → 左側選擇 **「每日自動更新楊梅高中最新消息」** → 點擊右側 **Run workflow** 即可隨時手動觸發雲端擷取；此後系統將於每天台灣時間 **06:30** 與 **14:30** 自動擷取楊梅高中最近 30 天最新消息並更新線上 3D 網站。
