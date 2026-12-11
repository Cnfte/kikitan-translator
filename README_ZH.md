# Kikitan Translator (Enhanced Mod)

<div align="center">

[简体中文](README.md) | **繁體中文** | [English](README_EN.md) | [日本語](README_JP.md)

<br>

<a href="https://sergiomarquina.booth.pm/items/6073050">
<img src="https://media.buyee.jp/guide/addtobuyee/assets/img/store-logo-booth.png" alt="Booth Store" width="150" align="center">
</a>
<a href="https://buymeacoffee.com/sergiomarquina">
<img src="https://i.imgur.com/l7NBjqk.png" alt="Buy Me a Coffee" width="150" height="45" align="center">
</a>
<br><br>
<img width="500" src="https://raw.githubusercontent.com/Cnfte/kikitan-translator/refs/heads/main/%7BC331A962-49C6-4779-8EB2-8B53CC763344%7D.png" />
</div>

> **著作權與上游聲明 / Copyright & Attribution**
>
> 本專案為基於開源專案 [YusufOzmen01/kikitan-translator](https://github.com/YusufOzmen01/kikitan-translator)（上游提交基線 `768eb89`）的二次修改版（目前版本：`v2.7.1`）。  
> 原專案著作權歸 **SergioMarquina**（`Copyright 2024 SergioMarquina`）及原儲存庫貢獻者所有，完整授權條款保留於根目錄 [LICENSE.md](LICENSE.md)（MIT License）。請優先透過上方原版作者主頁支持原作者。

---

## 下載位址（GitHub Releases）

- **最新版直達**：[https://github.com/Cnfte/kikitan-translator/releases/latest](https://github.com/Cnfte/kikitan-translator/releases/latest)
- **全部歷史版本**：[https://github.com/Cnfte/kikitan-translator/releases](https://github.com/Cnfte/kikitan-translator/releases)

| 發布套件 | 說明 |
| --- | --- |
| `KikitanTranslator-Setup-vX.Y.Z.exe` | **推薦**：獨立 WPF 圖形安裝精靈，支援覆蓋升級、環境偵測與選用 VB-Audio 虛擬音效卡一鍵安裝 |
| `KikitanTranslator-win-Portable.zip` | 綠色免安裝可攜式壓縮檔，解壓即用（需系統已安裝 .NET 9 Desktop Runtime） |

> 如果這個專案對你有幫助，歡迎點擊頁面右上角的 **Star** 支持持續維護與更新！

---

## 聯絡方式與問題回饋

使用過程中若遇到問題、有新功能建議或想交流設定經驗，歡迎透過以下方式聯絡修改版維護者：

- **QQ**：`3893262114`
- **Telegram**：[@cnfte2323](https://t.me/cnfte2323)
- **GitHub Issues**：[https://github.com/Cnfte/kikitan-translator/issues](https://github.com/Cnfte/kikitan-translator/issues)

喜歡本專案的話，別忘了點一下右上角的 **Star**！

---

## 專案簡介

Kikitan Translator 是一款專為 VRChat 與跨語言語音社交打造的即時語音辨識、翻譯、外語語音合成（TTS）與 OSC Chatbox 同步工具。支援繁簡中文、英語、日語、韓語、法語、德語、俄語、西班牙語等數十種語言即時互譯，提供純語音轉文字模式、PC 與 SteamVR 雙端懸浮字幕、實體麥克風原聲透傳混音、VR 免切桌面操控及 VRChat OSC 自動開麥聯動。

---

## 核心特色（相較於上游原版）

完整按版本排列的技術變更記錄請參閱 [CHANGELOG.md](CHANGELOG.md)。

### 1. Material Design 3 動態主題介面與 PC / VR 零閃爍雙語懸浮窗
- **Material Design 3（Material You + Expressive）全介面**：完整遵循 MD3 色調表面層次與彈簧物理微動效，內建 6 套 Material You 動態主題色（紫藤 / 鼠尾草 / 赤陶 / 青瓷 / 櫻緋 / 石板）與暗色/淺色雙模式；配備左側 80px Navigation Rail、可跨頁一鍵啟停監聽的彈簧形變 FAB、Material 水波紋回饋與 7 分區設定中心，於 Windows 10 與 Windows 11 均以原生不透明硬體加速流暢運行零掉幀。
- **PC 單框時間軸聚合與自動捲動**：將「對方」（桌面音訊翻譯）與「我」（麥克風與手動輸入）依時間順序整合在同一個無邊框純平高對比字幕卡片中顯示；短句自適應緊湊尺寸，多輪對話自動平滑捲動並搭配頂部漸隱遮罩與右側極簡捲動條。
- **VR Direct3D 11 雙緩衝零閃爍懸浮窗**：SteamVR 懸浮字幕採用原生零依賴 Direct3D 11 雙緩衝離屏 GPU 紋理直傳與固定 `1472×736` 透明畫布底部置中錨定，徹底消除舊版磁碟檔案重載引發的黑屏閃爍與字號跳動，支援預乘 Alpha 抗鋸齒並同步 28 秒對話週期。
- **全功能懸浮窗自訂**：PC 端支援 3×2 視覺化螢幕方位錨點選擇（底部置中/左下/右下/頂部置中/左上/右上）、75%–150% 字號縮放、懸浮字幕背景濃度調整、一鍵即時預覽與清空；停止監聽後立即清空並隱藏懸浮窗。

### 2. 7 套語音辨識（STT）方案與對方多語混聊自動辨識
支援於 **設定 -> 翻譯服務設定** 中自由選擇語音辨識引擎：

| 辨識方案 | 特點與適用情境 | 多語自動偵測 |
| --- | --- | --- |
| **Microsoft Bing（預設）** | 免費免 Key，串流低延遲 | 若已填寫任一雲端 STT Key，桌面通道可自動借用 |
| **Groq Whisper** | 免費 API Key，支援 `whisper-large-v3-turbo`（極速）與 `whisper-large-v3`（高精度） | 原生 99 語種 |
| **Gemini Live** | 免費 API Key，語音辨識與翻譯一體 | 原生多語 |
| **OpenAI Whisper / GPT-4o Transcribe** | 共用 OpenAI API Key 與 Base URL（支援中轉站），可選 `gpt-4o-mini-transcribe` / `gpt-4o-transcribe` / `whisper-1` | 原生 99 語種 |
| **SiliconFlow 矽基流動** | 免代理高速直連、極低延遲，支援 `FunAudioLLM/SenseVoiceSmall` 與 `TeleAI/TeleSpeechASR` | 原生自動偵測 |
| **智譜 GLM-ASR** | 免代理高速直連，直接共用現有 GLM API Key（`glm-asr`） | 原生自動偵測 |
| **自訂 OpenAI 相容 / 本機離線 Whisper** | 一鍵預設 `faster-whisper-server` / `Speaches`（`:8000`）與 `whisper.cpp`（`:8080`），支援免 Key 本機離線運行與任意雲端中轉 | 原生自動偵測 |

- **對方多語混聊自動辨識**：桌面音訊通道開啟後可自動偵測對方語種（英/日/韓等）並直譯為您的母語；偵測到對方說的正是使用者母語時智慧略過重複翻譯。
- **AI 語音辨識後置語意修正**：語音辨識出文字後，可先由指定大模型修正同音錯字、口吃與斷句偏差再送入翻譯。

### 3. 外語 TTS 語音合成、內建透傳混音與 VRChat OSC 自動開麥
- **雙引擎外語發聲**：內建免費免 Key 的 **Microsoft Edge-TTS**（神經語音，整合 `Sec-MS-GEC` v2 簽章與自動時鐘校準）與 **OpenAI 相容 TTS**，支援依目標語種自動配對音色、語速/音量調節、本機耳機監聽與一鍵試聽。
- **內建實體麥克風透傳混音器（免 VoiceMeeter）**：透過 `NAudio.Wasapi` 將真實實體麥克風與外語 TTS 統一輸出至虛擬音效卡（如 `CABLE Input`），支援：
  - **智慧直通**：平時正常透傳原聲進 VRChat，TTS 播報外語期間自動靜音原聲防止雙語串音。
  - **始終混合**：原聲與外語 TTS 同時混音輸出。
  - 內建防回環嘯叫保護，自動攔截實體麥與輸出裝置指向同一虛擬音效卡的錯誤設定。
- **VRChat OSC 自動開麥聯動（`/input/Voice`）**：TTS 播報外語瞬間自動透過 VRChat 官方 OSC 介面開麥、連續多句期間保持開麥、播完補 250ms 尾音後自動恢復閉麥；支援「切換開麥模式（相容預設按 V / VR 頭顯開麥）」與「按住說話模式」，全程合規不觸碰反作弊（EAC）。

### 4. VRChat 社交效率工具、全域快捷鍵與 VR 免切桌面操控
- **情境語言預設一鍵切換**：內建「英語房」「日語房」「韓語房」「多語混聊」預設並支援自訂增刪，主介面頂部一鍵原子切換雙向語種與多語自動辨識。
- **全域快捷鍵、按鍵說話（PTT）與 VR 免切桌面控制**：
  - 桌面端基於 Windows 低階鍵盤與滑鼠側鍵（`Mouse4` / `Mouse5`）觀察鉤子，不攔截遊戲輸入；支援按住說話（含放開尾音緩衝與靜音自動截斷上屏）、一鍵啟停監聽、開關桌面音訊翻譯、清空懸浮窗、輪換語言預設與快捷短語 1–5 熱鍵。
  - **VR 控制器快速連按 2 次靜音鍵**：透過 VRChat 官方 OSCQuery 監聽靜音狀態，0.7 秒內連按 2 次靜音鍵即可免切桌面一鍵啟停翻譯（免改模型、任意 Avatar 通用），並開放自訂 Avatar 輪盤參數聯動。
  - **VR 語音口令控制與本機耳機提示音**：說出「關閉翻譯 / 暫停翻譯 / 關閉語音 / 開啟語音 / 切換英語房 / 切換日語房 / 切換韓語房 / 切換多語混聊 / 清空字幕」於本機直接攔截執行（絕不誤發到 Chatbox 或 TTS），搭配僅輸出至本機耳機的柔和雙音提示音。
  - **開機背景靜默啟動 + 系統匣常駐**：支援隨 Windows 開機隱藏至系統匣自動執行（`--minimized`），關閉視窗自動最小化至系統匣，背景持續維持實體麥透傳與 VR OSC 監聽，進入遊戲無須手動開啟翻譯器即可直接開口說話。
- **超長句雙語智慧分段發送 Chatbox**：統計「譯文 + 原文合計長度」，超過 VRChat 144 字元上限時依中英文句讀對齊智慧拆分為 `(i/N)` 分段，首段立即發送，後續分段依安全間隔（`>= 2200ms`）依序播報並重新整理輸入狀態提示。
- **快捷短語、自訂翻譯詞典與歷史紀錄**：主介面內建快捷短語抽屜；支援專有名詞/好友暱稱/VRChat 術語固定譯法詞典；歷史紀錄本機持久化（最多 100 筆），支援即時搜尋、複製、一鍵重發與匯出 `.txt`。

### 5. 多模型翻譯服務商、代理與雙路 OSC
- 支援 **Google Translate**、**Groq**、**Gemini**、**OpenAI**、**Claude**、**DeepSeek**、**Kimi**、**GLM** 及任意自訂中轉服務商（自動拉取模型、協定自動探測、預設抑制深度思考以降低翻譯延遲）。
- 內建 HTTP / HTTPS / SOCKS5 / SOCKS4 代理管理與延遲測試，全域統一路由。
- 支援 OSC 雙連接埠同步分發（相容 SlimeVR 9002 一鍵設定）。

### 6. 獨立 WPF 安裝精靈與雲端自動更新
- **WPF 自包含單檔安裝精靈（`KikitanTranslator.Installer`）**：無須預先安裝 .NET 執行階段即可啟動，自動偵測並支援互動式一鍵安裝 **WebView2 Runtime**、**.NET 9.0 Windows Desktop Runtime**、**ASP.NET Core 9.0 Runtime**、**Visual C++ 2015–2022 Redistributable (x64)** 以及推薦選用的 **VB-Audio Virtual Cable 虛擬音效卡**；覆蓋安裝自動保留 `config.json`。
- **雲端自動偵測與手動檢查更新**：啟動時及於設定中點擊「檢查更新」皆可拉取雲端更新清單核對版本並自動下載覆蓋更新。

---

## VRChat 無感外語聲傳推薦設定

1. 於安裝精靈（或自行）安裝 **VB-Audio Virtual Cable**。
2. 於 **VRChat 音訊設定** 中將麥克風選為 `CABLE Output (VB-Audio Virtual Cable)`。
3. 於 **Kikitan 主介面** 將麥克風選為您的真實耳麥。
4. 於 **Kikitan 設定 -> VRChat 設定 -> 外語 TTS** 中：
   - 開啟外語 TTS，主輸出裝置選擇 `CABLE Input (VB-Audio Virtual Cable)`。
   - 內建實體麥克風透傳混音選擇 **「智慧直通」**。
   - 開啟 **「VRChat OSC 自動開麥聯動」**（預設切換開麥模式即可相容桌面與 VR）。
5. （選用）於 **全域快捷鍵與按鍵說話** 中開啟 **「開機自動在系統匣背景靜默啟動」** 與 **「VR 手柄快速連按 2 次靜音鍵啟停翻譯」**。

---

## 設定檔與日誌位置

- **設定檔**：`%APPDATA%\Kikitan Translator\config.json`
- **執行日誌**：`%APPDATA%\Kikitan Translator\logs\`
  - 主程式與後端服務日誌：`YYYY-MM-DDTHH-MM-SS.log`
  - 視窗與前端版面除錯日誌：`ui_debug.log`

---

## 建置說明（.NET 9 + React / Vite）

本專案採用 **.NET 9 + Photino.NET + React / Vite + WPF** 架構，版本號統一由根目錄 [Directory.Build.props](Directory.Build.props) 管理。

### 環境需求
- [.NET SDK 9.0](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js](https://nodejs.org/)（建議 v20 以上）
- Windows 平台執行環境：Microsoft Edge WebView2 Runtime

### 一鍵建置與自動遞增版本打包

```powershell
# 1. 複製儲存庫並安裝前端套件
git clone https://github.com/Cnfte/kikitan-translator.git
cd kikitan-translator
cd KikitanTranslator.Photino/UserInterface
npm install
cd ../..

# 2. 一鍵建置（自動遞增修訂號、編譯前端/主程式/懸浮窗，並打包 Setup EXE 與可攜版 ZIP）
.\build-release.ps1

# 如需遞增次版本號 / 指定版本 / 保持目前版本號：
.\build-release.ps1 -Bump minor
.\build-release.ps1 -Bump none
.\build-release.ps1 -SetVersion 2.6.1
```

---

## 開源授權

本專案遵循上游原有 MIT 開源授權條款，詳細內容請見 [LICENSE.md](LICENSE.md)（`Copyright 2024 SergioMarquina`）。
