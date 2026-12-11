# Kikitan Translator (Enhanced Mod)

<div align="center">

**简体中文** | [繁體中文](README_ZH.md) | [English](README_EN.md) | [日本語](README_JP.md)

<br>

<a href="https://sergiomarquina.booth.pm/items/6073050">
<img src="https://media.buyee.jp/guide/addtobuyee/assets/img/store-logo-booth.png" alt="Booth Store" width="150" align="center">
</a>
<a href="https://buymeacoffee.com/sergiomarquina">
<img src="https://i.imgur.com/l7NBjqk.png" alt="Buy Me a Coffee" width="150" height="45" align="center">
</a>
<br><br>
<img width="500" src="https://github.com/Cnfte/kikitan-translator/blob/d79c6864ca1239d37c26c89bd2287df76bc85030/%7B2413569B-5E0C-442B-8170-AF93A2A535A1%7D.png" />
</div>

> **著作权与上游声明 / Copyright & Attribution**
>
> 本项目为基于开源项目 [YusufOzmen01/kikitan-translator](https://github.com/YusufOzmen01/kikitan-translator)（上游提交基线 `768eb89`）的二次修改版（当前版本：`v2.7.0`）。  
> 原项目著作权归 **SergioMarquina**（`Copyright 2024 SergioMarquina`）及原仓库贡献者所有，完整授权条款保留于根目录 [LICENSE.md](LICENSE.md)（MIT License）。请优先通过上方原版作者主页支持原作者。
> (也可以给原作和我点个Star和朋友推荐一下感激不尽)

---

## 下载地址（GitHub Releases）

- **最新版直达**：[https://github.com/Cnfte/kikitan-translator/releases/latest](https://github.com/Cnfte/kikitan-translator/releases/latest)
- **全部历史版本**：[https://github.com/Cnfte/kikitan-translator/releases](https://github.com/Cnfte/kikitan-translator/releases)

| 发布包 | 说明 |
| --- | --- |
| `KikitanTranslator-Setup-vX.Y.Z.exe` | **推荐**：独立 WPF 图形安装向导，支持覆盖升级、环境检测与可选 VB-Audio 虚拟声卡一键安装 |
| `KikitanTranslator-win-Portable.zip` | 绿色免安装便携压缩包，解压即用（需系统已安装 .NET 9 Desktop Runtime） |

> 如果这个项目帮到了你，欢迎在页面右上角点一颗 **Star** 支持持续维护与更新！

---

## 联系方式与问题反馈

使用过程中遇到问题、有新功能建议或交流配置经验，欢迎通过以下方式联系修改版维护者：

- **QQ**：`3893262114`
- **Telegram**：[@cnfte2323](https://t.me/cnfte2323)
- **GitHub Issues**：[https://github.com/Cnfte/kikitan-translator/issues](https://github.com/Cnfte/kikitan-translator/issues)

喜欢本项目的话，别忘了点一下右上角的 **Star**！

---

## 项目简介

Kikitan Translator 是一款面向 VRChat 及跨语言语音社交的实时语音识别、翻译、外语声传（TTS）与 OSC Chatbox 同步工具。支持中文、英语、日语、韩语、法语、德语、俄语、西班牙语等数十种语言实时互译，提供纯语音转文字模式、PC 与 SteamVR 双端悬浮字幕、物理麦克风原声透传混音、VR 免切桌面操控及 VRChat OSC 自动开麦联动。

---

## 核心特性（相较于上游原版）

完整按版本排列的技术变更记录请参阅 [CHANGELOG.md](CHANGELOG.md)。

### 1. Material Design 3 动态主题界面与 PC / VR 零闪烁双语悬浮窗
- **Material Design 3（Material You + Expressive）全界面**：全面遵循 MD3 色调表面层次与弹簧物理微动效，内置 6 套 Material You 动态主题色（紫藤 / 鼠尾草 / 赤陶 / 青瓷 / 樱绯 / 石板）与暗色/浅色双模式；配备左侧 80px Navigation Rail、可跨页一键启停监听的弹簧形变 FAB、Material 水波纹触感反馈与 7 分区设置中心，在 Windows 10 与 Windows 11 上均以原生不透明硬件加速渲染流畅运行零掉帧。
- **PC 单框时间线聚合与自动滚动**：将「对方」（桌面音频翻译）与「我」（麦克风与手动输入）按时间顺序聚合在同一个无边框纯平高对比字幕卡片中显示；短句自适应紧凑尺寸，多轮对话自动平滑滚动并带有顶部渐隐遮罩与右侧极简滚动条。
- **VR Direct3D 11 双缓冲零闪烁悬浮窗**：SteamVR 悬浮字幕采用原生零依赖 Direct3D 11 双缓冲离屏 GPU 纹理直传与固定 `1472×736` 透明画布底部居中锚定，彻底消除旧版磁盘文件重载引发的黑屏闪烁与字号跳动，支持预乘 Alpha 抗锯齿与 28 秒会话周期同步。
- **全功能悬浮窗定制**：PC 端支持 3×2 可视化屏幕方位锚点选择（底部居中/左下/右下/顶部居中/左上/右上）、75%–150% 字号缩放、悬浮字幕背景浓度调节、一键实时预览与清空；点击停止监听后立即清空并隐藏悬浮窗。

### 2. 7 套语音识别（STT）方案与对方多语混聊自动识别
支持在 **设置 -> 翻译服务设置** 中自由选择语音识别引擎：

| 识别方案 | 特点与适用场景 | 多语自动检测 |
| --- | --- | --- |
| **Microsoft Bing（默认）** | 免费免 Key，流式低延迟 | 若填了任一云端 STT Key，桌面通道可自动借用 |
| **Groq Whisper** | 免费 API Key，支持 `whisper-large-v3-turbo`（极速）与 `whisper-large-v3`（高精度） | 原生 99 语种 |
| **Gemini Live** | 免费 API Key，语音识别与翻译一体 | 原生多语 |
| **OpenAI Whisper / GPT-4o Transcribe** | 复用 OpenAI API Key 与 Base URL（支持中转站），可选 `gpt-4o-mini-transcribe` / `gpt-4o-transcribe` / `whisper-1` | 原生 99 语种 |
| **SiliconFlow 硅基流动** | 国内直连免代理、超低延迟，支持 `FunAudioLLM/SenseVoiceSmall` 与 `TeleAI/TeleSpeechASR` | 原生自动检测 |
| **智谱 GLM-ASR** | 国内直连免代理，直接复用已有 GLM API Key（`glm-asr`） | 原生自动检测 |
| **自定义 OpenAI 兼容 / 本地离线 Whisper** | 一键预设 `faster-whisper-server` / `Speaches`（`:8000`）与 `whisper.cpp`（`:8080`），支持免 Key 本地离线运行与任意云端中转 | 原生自动检测 |

- **对方多语混聊自动识别**：桌面音频通道开启后可自动检测对方语种（英/日/韩等）并直译为你的母语；检测到对方说的正是用户母语时智能跳过重复翻译。
- **AI 语音识别后置语义修正**：语音识别出文本后，可先由指定大模型修正同音错字、口吃与断句偏差再送入翻译。

### 3. 外语 TTS 语音合成、内置透传混音与 VRChat OSC 自动开麦
- **双引擎外语发声**：内置免费免 Key 的 **Microsoft Edge-TTS**（神经语音，集成 `Sec-MS-GEC` v2 签名与自动时钟校准）与 **OpenAI 兼容 TTS**，支持按目标语种自动匹配音色、语速/音量调节、本地耳机耳返监听与一键试听。
- **内置物理麦克风透传混音器（免 VoiceMeeter）**：通过 `NAudio.Wasapi` 将真实物理麦克风与外语 TTS 统一输出至虚拟声卡（如 `CABLE Input`），支持：
  - **智能直通**：平时正常透传原声进 VRChat，TTS 播报外语期间自动静音原声防止中英/中日串音。
  - **始终混合**：原声与外语 TTS 同时混音输出。
  - 内置防回环啸叫保护，自动拦截物理麦与输出设备指向同一虚拟声卡的错误配置。
- **VRChat OSC 自动开麦联动（`/input/Voice`）**：TTS 播报外语瞬间自动通过 VRChat 官方 OSC 接口开麦、连续多句期间保持开麦、播完补 250ms 尾音后自动恢复闭麦；支持「切换开麦模式（适配默认按 V / VR 头显开麦）」与「按住说话模式」，全程合规不触碰反作弊（EAC）。

### 4. VRChat 社交效率工具、全局快捷键与 VR 免切桌面控制
- **场景语言预设一键切换**：内置「英语房」「日语房」「韩语房」「多语混聊」预设并支持自定义增删，主界面顶部一键原子切换双向语种与多语自动识别。
- **全局快捷键、按键说话（PTT）与 VR 免切桌面操控**：
  - 桌面端基于 Windows 低级键盘与鼠标侧键（`Mouse4` / `Mouse5`）观察钩子，不拦截游戏输入；支持按住说话（含松开尾音缓冲与静音自动截断上屏）、一键启停监听、开关桌面音频翻译、清空悬浮窗、轮换语言预设与快捷短语 1–5 热键。
  - **VR 手柄快速连按 2 次静音键**：通过 VRChat 官方 OSCQuery 监听静音状态，0.7 秒内连按 2 次静音键即可免切桌面一键启停翻译（零改模型、任意 Avatar 通用），并开放自定义 Avatar 轮盘参数联动。
  - **VR 语音口令控制与本地耳机提示音**：说出「关闭翻译 / 暂停翻译 / 关闭语音 / 开启语音 / 切换英语房 / 切换日语房 / 切换韩语房 / 切换多语混聊 / 清空字幕」本地直接拦截执行（绝不误发到 Chatbox 或 TTS），配合仅输出到本地耳机的柔和双音提示音。
  - **开机后台静默启动 + 系统托盘常驻**：支持随 Windows 开机隐藏至托盘自动运行（`--minimized`），关闭窗口自动最小化到托盘，后台持续维持物理麦透传与 VR OSC 监听，进游戏无需手动打开翻译器即可直接说话。
- **超长句双语智能分段发送 Chatbox**：统计「译文 + 原文合计长度」，超过 VRChat 144 字符上限时按中英文句读对齐智能拆分为 `(i/N)` 分段，首段立即发送，后续分段按安全间隔（`>= 2200ms`）依次播报并刷新输入提示。
- **快捷短语、自定义翻译词典与历史记录**：主界面内置快捷短语抽屉；支持专有名词/好友昵称/VRChat 黑话固定译法词典；历史记录本地持久化（最多 100 条），支持实时搜索、复制、一键重发与导出 `.txt`。

### 5. 多模型翻译服务商、代理与双路 OSC
- 支持 **Google Translate**、**Groq**、**Gemini**、**OpenAI**、**Claude**、**DeepSeek**、**Kimi**、**GLM** 及任意自定义中转服务商（自动拉取模型、协议自动探测、默认抑制深度思考降低翻译延迟）。
- 内置 HTTP / HTTPS / SOCKS5 / SOCKS4 代理管理与延迟测试，全局统一路由。
- 支持 OSC 双端口同步分发（适配 SlimeVR 9002 一键配置）。

### 6. 独立 WPF 安装向导与云端自动更新
- **WPF 自包含单文件安装向导（`KikitanTranslator.Installer`）**：无需预先安装 .NET 运行库即可启动，自动检测并支持交互式一键安装 **WebView2 Runtime**、**.NET 9.0 Windows Desktop Runtime**、**ASP.NET Core 9.0 Runtime**、**Visual C++ 2015–2022 Redistributable (x64)** 以及推荐可选的 **VB-Audio Virtual Cable 虚拟声卡**；覆盖安装自动保留 `config.json`。
- **云端自动检测与手动检查更新**：启动时及在设置中点击「检查更新」均可拉取云端更新清单核对版本并自动下载覆盖更新，更新完成后首次启动自动展示云端更新日志。

---

## VRChat 无感外语声传推荐配置

1. 在安装向导（或自行）安装 **VB-Audio Virtual Cable**。
2. 在 **VRChat 音频设置** 中将麦克风选择为 `CABLE Output (VB-Audio Virtual Cable)`。
3. 在 **Kikitan 主界面** 将麦克风选择为你的真实耳麦。
4. 在 **Kikitan 设置 -> VRChat 设置 -> 外语 TTS** 中：
   - 开启外语 TTS，主输出设备选择 `CABLE Input (VB-Audio Virtual Cable)`。
   - 内置物理麦克风透传混音选择 **「智能直通」**。
   - 开启 **「VRChat OSC 自动开麦联动」**（默认使用切换开麦模式即可适配桌面与 VR）。
5. （可选）在 **全局快捷键与按键说话** 中开启 **「开机自动在系统托盘后台静默启动」** 与 **「VR 手柄快速连按 2 次静音键启停翻译」**。

---

## 配置文件与日志位置

- **配置文件**：`%APPDATA%\Kikitan Translator\config.json`
- **运行日志**：`%APPDATA%\Kikitan Translator\logs\`
  - 主程序与后端服务日志：`YYYY-MM-DDTHH-MM-SS.log`
  - 窗口与前端布局调试日志：`ui_debug.log`

---

## 构建说明（.NET 9 + React / Vite）

本项目采用 **.NET 9 + Photino.NET + React / Vite + WPF** 架构，版本号统一由根目录 [Directory.Build.props](Directory.Build.props) 管理。

### 环境依赖
- [.NET SDK 9.0](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js](https://nodejs.org/)（建议 v20 及以上）
- Windows 平台运行环境：Microsoft Edge WebView2 Runtime

### 一键构建与自动递增版本打包

```powershell
# 1. 克隆仓库并安装前端依赖
git clone https://github.com/Cnfte/kikitan-translator.git
cd kikitan-translator
cd KikitanTranslator.Photino/UserInterface
npm install
cd ../..

# 2. 一键构建（自动递增修订号、编译前端/主程序/悬浮窗，并打包 Setup EXE 与便携版 ZIP）
.\build-release.ps1

# 如需递增次版本号 / 指定版本 / 保持当前版本号：
.\build-release.ps1 -Bump minor
.\build-release.ps1 -Bump none
.\build-release.ps1 -SetVersion 2.6.1
```

*注：开发调试前端 UI 时，可在 `KikitanTranslator.Photino/UserInterface` 目录运行 `npm run dev`，并使用 Debug 配置启动主程序加载本地 Vite 开发服务器（`http://localhost:1420`）。*

---

## 开源许可

本项目遵循上游原有 MIT 开源许可证条款，详细文本见 [LICENSE.md](LICENSE.md)（`Copyright 2024 SergioMarquina`）。
