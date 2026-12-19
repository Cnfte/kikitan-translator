# 更新日志 (Changelog)

本项目基于 [YusufOzmen01/kikitan-translator](https://github.com/YusufOzmen01/kikitan-translator)（上游基线提交 `768eb89`，原版著作权归属 Copyright 2024 SergioMarquina，遵循 MIT 许可证）进行二次开发与工程重构。所有版本记录如下。

---

## v2.9.1 (2026-12-19)

### 修复：ChatGPT 订阅翻译无输出（SSE 空 Content-Type 解析修复）
- 修复 OpenAI `/backend-api/codex/responses` 返回流式 SSE 响应时省略 `Content-Type` 响应头且首行以 `event: response.created` 开头，导致此前解析逻辑误将其按单段 JSON 解析失败并返回空译文的问题。
- 补齐 `response.content_part.done`、`response.output_item.done`、`response.done` 多层文本提取兜底与 `response.failed` / `error` 显式错误日志；同时支持按已拉取的模型目录自动对齐不支持的思考档位（如对不支持 `none` 的模型免 400 往返直接回落至最低有效档位 `low`），并将重试上限提高至 3 次。

---

## v2.9.0 (2026-12-19)

### 新增：ChatGPT 订阅 OAuth 授权翻译引擎（免 API Key）
- **一键 OAuth 浏览器授权与本地 Codex 凭据导入**：
  - 在 **设置 -> API 密钥与服务商** 顶部新增 **ChatGPT 订阅授权** 卡片，支持通过官方 OAuth 2.0 PKCE 浏览器安全登录你的 ChatGPT Plus / Pro / Team 订阅账号（自动走程序内置代理，支持无感自动刷新令牌，并支持一键导入本地 `~/.codex/auth.json` 凭据）。
  - 授权后可直接将 **ChatGPT 订阅 (OAuth 授权)** 设为翻译引擎与 AI 语义修正引擎，共享上下文对话记忆、口吻风格预设与专有名词词典。
- **Codex 实时模型目录 + 仿 Codex 5 档推理强度星光滑块 + 剩余额度配速看板**：
  - 升级 Codex 客户端协议版本至 `client_version=0.179.0`（若本机 `~/.codex/models_cache.json` 版本更高则自动对齐），完整拉取 `GPT-6.3 Astra` / `GPT-6.2 Astra` / `GPT-6.2 Sol` / `GPT-6.1 Terra` / `GPT-6 Luna` / `GPT-5.6 Luna` 等全部可见模型，严格过滤 `visibility: hide` 隐藏模型（如 `codex-auto-review`），按官方 `priority` 排序并保留完整 `display_name` 与原生思考档位。
  - 全新独立组件 `CodexReasoningSlider`：28px 完全圆角胶囊轨道（`#363638` / `#0084FF`）+ 30px 纯白圆钮（拖拽放大 `1.06x`、5 档严格同区间 4px 刻度点磁吸对齐）、自定义 `16×16` 六顶点矢量小闪电（空心 `#8E8E93` / 实心 `#2B95FF` 柔光 + `0.3s` 弹性点击动效）、最高档 `0.35s` 平滑蓝青紫动态呼吸渐变 + 外围光晕 + 单次斜向扫光与圆钮回弹，开启闪电或高能态时静态刻度点淡出并在填充胶囊内裁剪呈现 16 颗纯白/冰蓝异步呼吸星尘微粒；点击居中模型名展开 Codex 风格紧凑浮动模型菜单（含「默认 / 推荐模型集」单勾选、搜索与自定义 ID）。
  - 工作台引擎胶囊同步显示当前订阅模型名称、电蓝 `2x` 小闪电与剩余额度百分比；设置页按 **剩余额度百分比** 展示 5 小时窗口与 7 天周期进度条，并叠加窗口剩余时间竖向配速刻度线与重置倒计时。

---

## v2.8.0 (2026-12-13)

### 界面排布重构、麦克风防过敏调优与日常免打扰默认策略
- **界面排布重构（单顶栏 + 三段式工作台 + 单侧栏设置）**：
  - 取消冗余的左侧 80px 导航栏与重复启停按钮，改为清爽的 **单行顶栏导航**（工作台 / 历史记录 / 设置），设置页告别双侧栏拥挤，窄窗自动切换顶部横向标签，画面利用率大幅提升。
  - 工作台重排为直觉化三段布局：顶部「主启停按钮 + 房间预设 + 当前识别/翻译引擎快捷直达入口」→ 中部「双栏实时原文/译文舞台 + 常用短语与手动输入栏」→ 底部「左侧麦克风选择 + 实时电平条 + 内联防误触噪声门限滑块 | 右侧 4 项实时输出路由一键开关（聊天框 / 闭麦暂停 / 桌面听译 / 外语声传，其中聊天框与闭麦暂停支持零重启即时切换）」。
- **彻底改善麦克风过于敏感的问题**：
  - 关闭会导致环境底噪与呼吸声被自动放大的 WebRTC `AGC1` 自动增益，改为开启 WebRTC `High` 级降噪（`nsEnabled: true`）+ 高通滤波（`hpfEnabled: true`），并将麦克风 Silero VAD 触发阈值由 `0.50` 提高至 `0.62`。
  - 噪声门限改用与 UI 电平条 1:1 对应的感知刻度并加入 `260ms` 平滑保持尾音（防截断尾字），默认开启 `22%` 噪声门限，可直接在工作台左下角边说话边实时拖动红线校准。
- **日常非外语交流免打扰默认策略（按需手动开启）**：
  - 打开软件默认进入 **安静待机** 状态，不再自动开启监听并向 VRChat 聊天框发送内容（新增「打开软件时自动开始监听翻译」开关，默认关闭）。
  - 默认开启「VRChat 静音时暂停发送」（闭麦和现实/Discord 聊天绝不误发到聊天框）；默认关闭「VR 后台语音待机唤醒」「VR 双击静音键」「SteamVR 手柄双击菜单键」与「关闭窗口最小化到托盘」，防止日常交流误触，需用时可一键按需开启。
- **VRChat OSC 实时连接诊断 + SteamVR 手柄原生双击菜单键免 OSC 兜底开关**：
  - 在 **设置 -> VRChat 与控制** 顶部新增「VRChat OSC 与 SteamVR 实时连接诊断」面板，实时显示 VRChat 运行状态、已接收 OSC 参数包数、静音状态/双击间隔与 SteamVR 状态；自动读取 VRChat 最新 `output_log_*.txt`，若检测到 `OSC enabled: False` 将高亮提示开启步骤。
  - 新增 **SteamVR 手柄原生双击菜单键开关**（通过 OpenVR 轮询左右手柄 `ApplicationMenu` 按键，0.55 秒内连按 2 次一键启停翻译，按需开启后即使 VRChat 未开 OSC 也可触发）。
- **全新 Material Design 3 搜索式模型选择器（`Md3ModelPicker`）与 UI 细节打磨**：
  - 彻底重构 **API 密钥与服务商** 中的模型选择交互，升级为带常用推荐模型快捷胶囊、实时关键词搜索、可用模型计数徽章、慢速推理模型标注与任意自定义模型 ID 回车确认的 MD3 展开式模型选择面板，并补全 Gemini Live 密钥直填入口。
  - 语音识别与翻译引擎下拉菜单新增密钥就绪状态绿点，统一 Windows 等宽字体栈（`Cascadia Code / Consolas`）。
- **Whisper / STT 静音幻听过滤、LLM 上下文记忆与口吻预设、悬浮窗升级与 TTS 防回声保护**：
  - 新增 Whisper / STT 静音幻听黑名单过滤；大模型翻译新增 `0–6` 轮对话上下文记忆（10 分钟过期）与 4 档译文口吻风格预设（`自然口语` / `礼貌敬语` / `简短直白` / `轻松可爱`）。
  - 悬浮窗新增 SteamVR 头显实时 4 维位置/大小滑块与一键复位、极简仅译文模式、桌面多语 `[EN]`/`[JA]`/`[KO]` 语种标签，以及 PC 鼠标悬停暂停自动隐藏保护。
  - 场景预设支持绑定独立 Edge-TTS 音色；新增 TTS 播报防回声自环保护（TTS 播报 + 350ms 尾音暂停桌面监听）与工作台译文耗时徽章（`ms`）。

---

## v2.7.1 (2026-12-11)

### 修复与新增
- **修复更新或重启后「场景语言预设」与快捷短语重复叠加的问题**：
  - 定位并修复 `AppConfig.Load()` 反序列化 `config.json` 时 `Newtonsoft.Json` 默认 `ObjectCreationHandling.Auto` 将已保存数组追加到默认列表末尾的缺陷，全面改为 `ObjectCreationHandling.Replace`。
  - 新增启动自愈去重（`DeduplicateConfigLists`），升级到 `v2.7.1` 后自动清理历史配置中已重复叠加的场景语言预设、快捷短语与专有名词词典条目并写回 `config.json`。
- **新增「桌面翻译自动分句截断翻译」（截断期间音频监听、识别与 TTS 持续运行不中断）**：
  - 针对流式语音引擎（如 Microsoft Bing）：在对方一口气连说长难句时，按句末/分句标点与字数上限自动实时切出已说完的分句，交由后台有序队列异步翻译上屏，同时保持流式识别与后续话语持续接收、绝不中断。
  - 针对分段式 VAD 语音引擎（Groq Whisper / OpenAI Transcribe / 硅基流动 / 智谱 GLM-ASR / 本地 Whisper）：对方连续说话达到设定上限（默认 `6 秒`，支持 `3–15 秒` 自定义）或达到 70% 时长并遇到自然低音量换气点时，保留 `0.25 秒` 音频重叠并滚动截断送检，音频采集与后续识别全程无缝继续且严格按说话顺序输出译文。
  - 在 **设置 -> 语音与翻译引擎** 新增「桌面翻译自动分句截断翻译」开关与「长句最大滚动截断时长」滑块（默认开启，即时生效无需重启）。

---

## v2.7.0 (2026-12-11)

### Material Design 3（Material You + Expressive）全界面重写
- **全新 Material Design 3 设计系统与 6 套 Material You 动态主题色**：
  - 彻底告别旧版 Liquid Glass / Win10 亚克力拖拽掉帧，全平台统一采用原生不透明硬件加速渲染，并遵循 Google Material Design 3 色彩色阶（`surface` / `surface-container-low..highest` / `primary-container` / `secondary-container` / `tertiary-container`）与 Roboto 字体体系重写全站界面。
  - 在「通用与外观」新增 **6 套 Material You 动态主题色**（紫藤 Material You、鼠尾草绿、赤陶暖橘、青瓷微光、樱绯玫瑰、极简石板）与暗色/浅色双模式，支持零重启实时平滑切换。
- **Material 3 Navigation Rail 导航栏 + 弹簧形变 FAB + 全套微交互动效**：
  - 引入左侧 `80px` 标准 Material 3 Navigation Rail，顶部配备 **可随时启停监听的 Expressive 形变 FAB**（待机 `16px` 方形圆角主色容器 ↔ 监听中弹簧形变为 `28px` 圆形错误色容器并附带呼吸波纹），在工作台、历史记录或设置页均可一键启停。
  - 全面接入 Framer Motion 弹簧物理动效与 Material Touch Ripple 水波纹反馈：导航栏胶囊指示器与分段按钮支持 `layoutId` 弹性滑动、页面切换支持 MD3 Shared-Axis 过渡、语音监听附带实时 4 柱律动波形、开关（Switch）按 MD3 规范实现旋钮尺寸形变与对勾动效、API 服务商列表支持丝滑高度展开与弹窗弹簧缩放。
- **WPF 图形安装向导（`KikitanTranslator-Setup`）同步升级至 Material Design 3**：
  - 安装器界面与主程序全面统一至 Material You 紫藤暗色色阶，替换传统灰色滚动条为极简圆角滚动条，升级为全胶囊触感缩放按钮与步骤胶囊导航，并新增 Shared-Axis 切页过渡、平滑动画进度条与完成页弹簧动效。
- **7 分区信息架构重组与全画布历史记录**：
  - 彻底拆分旧版 540 行巨无霸 VRChat 页与错位选项，按使用直觉重组为：**通用与外观**、**语音与翻译引擎**、**API 密钥与服务商（可折叠手风琴列表）**、**外语声传与混音**、**字幕悬浮窗（3×2 可视化屏幕方位网格）**、**VRChat 与控制**、**网络与高级**，支持 `Ctrl + ,` 呼出设置、`Esc` 返回工作台且切页不中断实时翻译。

---

## v2.6.3 (2026-11-29)

### 修复与优化
- **修复 VR 手柄「连按 2 次静音键」不触发开关的根本问题**：
  - 修正 `OscWatcher` 在 OSCQuery 注册端点的访问权限由 `ReadOnly` 改为 `WriteOnly`（符合 VRChat OSCQuery 接收方向规范，此前 `ReadOnly` 会导致 VRChat 拒绝向程序推送 `/avatar/parameters/MuteSelf`）。
  - 新增 **双端口并行监听**：在 OSCQuery 动态端口之外同步监听 VRChat 默认输出端口 `UDP 9001`（端口被占用时自动跳过），彻底规避代理/VPN/防火墙/启动顺序导致的 mDNS 发现失败；同步将双击判定窗口放宽至 `1.2 秒` 并修复首次按键需按 3 次的问题。
- **新增「未开启翻译时的免费语音待机唤醒」**：
  - 翻译暂停或开机托盘待机状态下，只要开启了「VR 语音口令控制」，后台自动运行零费用、零 LLM 消耗的轻量免费 Bing 语音待机监听（不翻译、不发 Chatbox、不触发 TTS）。
  - 未开翻译时直接说出 `开启翻译 / 打开翻译 / 恢复翻译 / 开始翻译`（兼容常见同音识别如 `开启翻页`）或 `切换日语房 / 切换英语房` 即可秒级唤醒并开启实时翻译，彻底实现全程免切桌面闭环操控。

---

## v2.6.2 (2026-11-29)

### 修复与优化
- **修复先开翻译器 / 开机后台常驻后再启动 SteamVR 时 VR 悬浮窗不显示的问题**：
  - 废除旧版仅在悬浮窗进程启动瞬间检测一次 `vrserver` 的静态逻辑，改为后台持续监听 SteamVR（`vrserver` + `vrcompositor`）生命周期的热挂载守护线程。
  - 无论翻译器是在开机托盘静默常驻、先于 SteamVR 打开，还是中途重启 SteamVR，均可自动热挂载 OpenVR 悬浮窗并立即同步当前字幕，同时写入独立诊断日志 `%APPDATA%\Kikitan Translator\logs\overlay.log`。

---

## v2.6.1 (2026-11-29)

### 修复与优化
- **彻底修复 VR 悬浮窗更新字幕时的闪烁与跳动问题**：
  - 废除旧版「写临时 PNG 磁盘文件 + `SetTextureFromFile` 异步重载」机制（该机制每次改字都会触发 SteamVR 销毁重建纹理，造成 1–3 帧黑屏闪烁），改为原生零依赖 **Direct3D 11 双缓冲离屏 GPU 纹理直传**（`D3D11OverlayPresenter`：自动绑定 VR 头显所在 DXGI 显卡，离屏写入后执行 `Flush` 再原子切换 `SetOverlayTexture`，并保留固定尺寸 `SetOverlayRaw` 兜底）。
  - VR 悬浮窗改用 **固定分辨率透明画布（`1472×736`）+ 底部居中锚定**：避免每次字数变化引起纹理尺寸重建与字体大小剧烈缩放跳动，对话气泡从底部居中平滑向上生长。
  - 修复先 `Show()` 后传图导致的空帧闪现，启用预乘 Alpha（`IsPremultiplied = true`）消除圆角边缘黑边，并新增重复事件去重、识别中帧率平滑节流（`120ms`，终稿/首句 `0ms` 即时上屏）与 VR 自动隐藏超时同步（与 28 秒会话保活一致，避免 12 秒中途突兀消失）。

---

## v2.6.0 (2026-11-29)

### 新增与优化
- **开机后台静默启动 + Win32 系统托盘常驻**：
  - 新增「开机自动在系统托盘后台静默启动」（`--minimized`）与「点击关闭按钮最小化到系统托盘」开关。
  - 后台常驻期间物理麦克风透传（`CABLE Input`）与 VR OSC 监听持续在线，进入 VRChat 无需先手动打开翻译器即可直接开口说话；左键托盘恢复主界面，右键托盘快捷切换实时翻译、外语 TTS、清空悬浮窗或完全退出。
- **VR 手柄「快速连按 2 次静音键」一键启停翻译**：
  - 通过 VRChat 官方 OSCQuery 监听 `/avatar/parameters/MuteSelf`，0.7 秒内快速连按 2 次手柄静音键即可在不改变开闭麦状态的前提下启停翻译（关闭后物理麦原声照常直通），零改模型、任意 Avatar 通用，并内置防自身 OSC 自动开麦误触保护。
  - 同时支持可选 Avatar 轮盘参数 `/avatar/parameters/KikitanToggle`、`/KikitanTts`、`/KikitanDesktop`、`/KikitanPreset`。
- **VR 语音口令控制与耳机状态提示音**：
  - 翻译开启状态下，说出 `关闭翻译 / 暂停翻译`、`关闭语音 / 开启语音`、`切换英语房 / 切换日语房 / 切换韩语房 / 切换多语混聊`、`清空字幕` 等短口令直接本地拦截执行，绝不误发到 VRChat Chatbox 或 TTS。
  - 新增柔和的本地耳机双音提示音（升调=开启、降调=关闭、单音=切换），仅输出到本地耳机，绝不流入虚拟麦克风。

---

## v2.5.1 (2026-11-29)

### 修复与优化
- **修复 Chatbox 超长句未触发分段与丢包问题**：
  - 将 144 字符上限统计基准修正为「**译文 + 原文合计长度**」（双语模式下即使单条译文未超过 144 字，只要译文与原文合计超过 144 字也会自动触发智能分段，不再静默截断原文）。
  - 实现双语智能断句对齐：优先按中英文句末标点将原文与译文成对对齐合并；单长句或不对称分句时按字长比例在自然标点/词边界同步切分，每段以 `(i/N) 译文片段 (原文片段)` 呈现且严格控制在 144 字符以内。
  - 首段立即同步发送，后续分段按安全间隔（`>= 2200ms`，规避 VRChat OSC 冷却丢包）顺序播报并在每段发出后刷新 `/chatbox/typing` 提示；同步延长 `Kikitan.QueueWorker` 排队等待时长，避免下一句过早出队打断正在播报的分段。

---

## v2.5.0 (2026-11-29)

### 新增与优化
- **内置物理麦克风透传混音器（免 VoiceMeeter）**：支持将真实物理麦克风与外语 TTS 合成语音统一输出至虚拟声卡（如 `CABLE Input`），提供「智能直通（平时透传原声，TTS 播报期间自动静音原声防串音）」与「始终混合」双模式及独立原声音量调节，内置防回环啸叫保护（自动拦截物理麦与输出指向同一虚拟声卡的错误配置）。
- **VRChat OSC 自动开麦联动（`/input/Voice`）**：TTS 播报外语瞬间自动通过 VRChat 官方 OSC 接口开麦、连续多句期间保持开麦、播完自动恢复闭麦；同时支持「切换开麦模式（适配 VRChat 默认按 V / VR 头显开麦）」与「按住说话模式」，全程合规不触碰反作弊。
- **WPF 安装向导集成虚拟声卡检测与一键安装**：在安装向导环境检测步骤中新增「VB-Audio Virtual Cable（推荐 · 可选）」检测项，支持一键下载并拉起官方驱动安装（可选组件，不阻塞主程序正常安装）。

---

## v2.4.1 (2026-11-29)

### 新增与优化
- **语音识别引擎扩展至 7 套方案**：
  - 新增 **OpenAI Whisper / GPT-4o Transcribe**（复用 OpenAI API Key 与自定义中转，可选 `gpt-4o-mini-transcribe`、`gpt-4o-transcribe`、`whisper-1`）。
  - 新增 **SiliconFlow 硅基流动（SenseVoiceSmall / TeleSpeechASR）**，国内直连免代理、极速低延迟，自动解析并剥离 SenseVoice 语种/情绪标签。
  - 新增 **智谱 GLM-ASR（BigModel）**，国内直连免代理，直接复用已有 GLM API Key。
  - 新增 **自定义 OpenAI 兼容 / 本地离线 Whisper 服务**，一键预设适配 `faster-whisper-server` / `Speaches`（`:8000`）与 `whisper.cpp`（`:8080`），支持免 Key 本地离线运行与任意云端中转接口。
  - **Groq Whisper** 新增极速模型 `whisper-large-v3-turbo` 与高精度 `whisper-large-v3` 自由切换。
- **桌面多语自动识别兼容升级**：除 Bing 外，其余 6 套识别方案均原生支持多语自动识别；当主识别器为 Bing 时，桌面通道可按优先级自动借用已配置的 Groq / 硅基流动 / OpenAI / 智谱引擎执行多语检测。

---

## v2.4.0 (2026-11-28)

### 新增与优化
- **场景语言预设一键切换**：内置「英语房」「日语房」「韩语房」「多语混聊」四个房间预设并支持在设置中自定义增删；主界面顶部提供紧凑预设切换条，点击一次性原子切换双向语种与多语自动识别，仅触发一次引擎重连。
- **全局快捷键与按键说话（Push-to-Talk）**：基于 Windows 低级键盘与鼠标侧键观察钩子，在不拦截游戏输入的前提下支持全局按住说话（含松开尾音缓冲与静音自动截断上屏）、一键启停监听、开关桌面音频翻译、清空悬浮窗、轮换语言预设及快捷短语 1–5 热键；设置页新增独立「全局快捷键与按键说话」面板与按键录制器。
- **外语 TTS 语音合成与虚拟麦克风路由**：内置免费免 Key 的 Microsoft Edge-TTS 神经语音与 OpenAI 兼容 TTS 双引擎，基于 `NAudio.Wasapi` 将译文直接输出至指定虚拟声卡（如 `CABLE Input`），支持自动按语种匹配音色、语速/音量调节、本地耳机耳返监听、一键试听与主界面快捷开关。
- **超长句自动分段发送 Chatbox**：当译文超过 VRChat 144 字符上限时，按句读标点智能拆分为 `(1/N)` 分段并按安全节奏（>=1.8 秒间隔）依次发送，段间保持输入中状态提示；新发言到达或停止监听时立即取消旧句剩余分段。
- **对方多语混聊自动识别**：桌面音频通道新增多语自动检测开关（支持 Groq Whisper 99 语种自动识别与 Gemini 多语理解；Bing 模式下若已填 Groq Key 则桌面通道自动启用 Groq Whisper），检测到对方说用户母语时智能跳过重复翻译。

---

## v2.3.1 (2026-11-28)

### 新增与优化
- **设置页手动检查更新**：在设置窗口左侧底部版本号下方以及「代理 / 高级设置」中新增「检查更新」按钮，点击后即时拉取云端 `gx.txt` 核对版本；发现新版本时立即弹出更新弹窗并支持一键自动下载安装，无更新或网络异常时给出明确状态提示。
- **工程版本统一管理与自动递增**：抽离全局唯一版本源 `Directory.Build.props`，消除代码中多处硬编码版本号，新增 `build-release.ps1` 构建脚本在每次 Release 打包时自动递增版本号并清理过时前端资源块。

---

## v2.3.0 (2026-11-28)

### 1. PC 单框聚合双语悬浮窗与自动滚动
- **单框时间线聚合**：将「对方」（桌面音频翻译）与「我」（麦克风与手动输入）的实时发言按时间顺序聚合在同一个无边框大圆角磨砂卡片中显示，每条按统一层级展示（对方：译文大字在上、原文小字在下；我：原文大字在上、译文小字在下）。
- **自适应尺寸与平滑自动滚动**：短句自动收缩为紧凑气泡，多轮对话超出高度上限后自动平滑滚动至最新一条，顶部带平滑 0% 透明渐隐遮罩与右侧极简滚动条指示。
- **实时控制与停止即隐藏**：支持 6 方位屏幕锚点定位（底部居中/左下/右下/顶部居中/左上/右上）、75%–150% 字号缩放、一键实时预览测试与清空字幕；点击停止监听后立即清空并隐藏悬浮窗。
- **高分屏矢量排版与环形管道**：启用 `PerMonitorV2` 高分屏适配与按字体/颜色合批绘制，修复中英混排字距；底层升级为 8 槽环形内存映射管道，避免双人同时说话互相覆盖。

### 2. VRChat 实用功能增强
- **快捷短语一键发送**：主界面输入栏左侧新增快捷短语抽屉，内置高频 VRChat 社交短语，点击即翻译并同步发送至 VRChat Chatbox 与桌面悬浮窗，支持自定义增删与持久化。
- **自定义翻译词典**：支持在设置中配置专有名词、好友昵称与 VRChat 常用术语固定映射，自动作用于 AI 翻译提示词与 Google 翻译引擎。
- **VRChat 144 字符上限智能保护**：自动适配 VRChat `/chatbox/input` 长度上限，超长句优先保留完整译文并平滑精简括号内原文，避免消息被截断或静默丢弃。
- **历史记录升级**：对话历史持久化至本地存储（最多保留 100 条），支持实时搜索过滤、单条复制、一键重发至 VRChat、导出 `.txt` 双语记录与清空。

### 3. 全新 WPF 交互式安装包与云端自动更新
- **全新 WPF 安装向导**：使用 WPF 重构自包含单文件安装程序（无需预先安装 .NET 运行库即可启动），自动检测并支持交互式一键安装缺失依赖（WebView2 Runtime、.NET 9.0 Windows Desktop Runtime、ASP.NET Core 9.0 Runtime、Visual C++ Redistributable x64）。
- **云端自动检测更新与日志弹窗**：启动时自动拉取云端 `gx.txt` 核对版本号，发现新版本后自动从指定地址下载并触发静默无缝覆盖更新（自动保留 `config.json`）；更新完成首次启动时自动拉取并展示云端 `CHANGELOG.md`，关闭后当前版本不再重复弹出。

---

## v2.2.3-mod (2026-11-20)

最新提交基线：`4786107`

### 1. 界面重构与 Windows 窗口框架修复
- **Apple Liquid Glass 界面体系与响应式布局**
  - 重构主界面、设置页、API 管理页、代理管理页与快速入门弹窗样式（`globals.css`、`page.tsx`、`Kikitan.tsx`、`Settings.tsx`）。
  - 支持深色/浅色主题及 `glass_opacity`（0–100）实时玻璃磨砂透度调节。
  - 优化 640px 至 1920px+ 宽度自适应，窄窗口下自动隐藏次要版本标签与分隔线并通过文本截断避免顶栏重叠溢出；补全 `cn` / `en` / `jp` / `kr` 四语种本地化键值。
- **无边框窗口与 Windows 11 DWM 合成修复**
  - 在 `Program.cs` 中启用 `.SetChromeless(true)`、`SetUseOsDefaultLocation(false)` 与 `SetUseOsDefaultSize(false)`，从窗口创建阶段使用 `WS_POPUP`。
  - 通过 `AttachBorderlessFrameSubclass` 将主窗口样式规范为 `WS_POPUP | WS_CLIPCHILDREN | WS_MINIMIZEBOX | WS_MAXIMIZEBOX`（`0x96030000`），剥离 `WS_CAPTION | WS_SYSMENU | WS_THICKFRAME` 并保留 `WS_EX_APPWINDOW`（`0x00040000`），彻底消除 Windows 11 原生标题栏三键叠加及顶部 `29px` 深色标题栏条。
  - 剥离 Photino 透明窗口默认附加的 `WS_EX_LAYERED` 扩展样式，解决窗口横向拉伸超过初始 `900px` 后右侧区域无法点击及出现垂直分界线的问题。
  - 拦截 `WM_ERASEBKGND` 并启用 `WS_CLIPCHILDREN`，消除拖拽缩放过程中的 GDI 背景闪烁。
  - 在 `WM_GETMINMAXINFO` 与 `WM_NCCALCSIZE` 中通过 `TryGetMonitorInfo` 按当前显示器工作区钳制尺寸与坐标，修复最大化时产生的边缘偏移与四周留缝问题。
- **前端通信与调试诊断工具**
  - 修复 `photino.ts` 在处理纯字符串 `window_state` 消息时直接调用 `JSON.parse` 触发的 `SyntaxError` 异常。
  - 在 `Program.cs`、`MessageHandler.cs`、`Connector.cs` 与 `UiDebugLog.cs` 中实现 Win32 / WebView2 联合几何遥测日志，运行时写入 `%APPDATA%\Kikitan Translator\logs\ui_debug.log`。

### 2. AI 语义修正与多服务商翻译引擎
- **语音识别后置 AI 语义修正（`AiSemanticCorrector.cs`）**
  - 在语音识别完成并进入翻译前增加语义纠错环节，自动修正同音错字、口吃重复及标点断句偏差。
  - 支持 `ai_semantic_correction_provider`（默认 `auto` 自动沿用当前 AI 翻译服务商，或单独指定内置/自定义服务商）与 `ai_semantic_correction_prompt` 自定义提示词。
- **多服务商原生接入（`ApiProviders.cs`、`HttpTranslatorBase.cs`）**
  - 新增 OpenAI、Claude（Anthropic Messages API）、DeepSeek、Kimi（Moonshot）及 GLM（智谱 BigModel）内置翻译服务商，与 Groq 共用统一 HTTP 重试与超时控制基类。
  - 全面支持自定义 Base URL 与基于 `FetchModels.cs` 的自动可用模型列表拉取（自动过滤 embedding / audio / image 等非对话模型）。
- **自定义中转服务商与低延迟推理抑制**
  - 新增 `CustomProviderConfig`，支持用户添加任意数量的兼容端点（`openai` / `claude` / `gemini` 协议），并在前端 `ApiSettings.tsx` 提供 **协议自动探测（Detect protocol）** 功能。
  - 新增 `disable_thinking` 开关（默认开启）：针对 DeepSeek、Kimi、GLM、Claude 下发关闭思维链参数，针对 OpenAI、Groq 下发 `reasoning_effort: "none"`；当遇到强制推理模型或不支持该参数的接口时自动移除该字段并缓存记录，保障翻译低延迟与可用性。

### 3. 网络代理、OSC 分发、桌面遮罩与安装向导
- **内置多代理隧道（`ProxyTunnel.cs`、`NetworkClientFactory.cs`、`ProxySettings.tsx`）**
  - 支持配置多组 HTTP、HTTPS、SOCKS5 及 SOCKS4/4a 代理（支持用户名/密码验证）与单选切换。
  - 新增 `TestProxy` 连通性与延迟测试；所有翻译、语音识别、模型列表及语义修正 HTTP 请求均统一通过当前激活代理路由。
- **VRChat OSC 双端口同步分发（`Chatbox.cs`）**
  - 新增 `osc_address` 自定义目标主机、`osc_secondary_port` 副端口及 `osc_enable_dual_dispatch` 双路分发选项，支持同时向 VRChat 与第三方辅助工具同步发送输入状态与消息包。
- **桌面遮罩与稳定性改进（`KikitanTranslator.Overlay`、`Manager.cs`）**
  - 优化桌面字幕遮罩（`Form1.cs`）：窗口收缩至屏幕工作区底部条带以避免遮挡任务栏及被录屏软件识别为全屏窗口，补充 `WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE` 防止抢夺焦点或出现在 Alt+Tab 列表中；调整 `Overlay/Program.cs` 守护轮询间隔以降低空闲 CPU 占用。
  - 新增 SkiaSharp `WrapText` 中文/日文/韩文等无空格语种字符级分词换行支持。
  - 启动前自动清理异常退出残留的 `KikitanTranslator.Overlay` 进程，并将 `OverlayWriter.cs` 的内存映射文件从 `CreateNew` 改为 `CreateOrOpen`；为 `Connector.cs` 增加窗口关闭周期状态守卫，防止关闭/初始化竞态导致崩溃。
  - 将 `Constants.UPDATE_FEED_URL` 置空以禁用上游自动更新覆盖。
- **Windows 安装与卸载向导（`KikitanTranslator.Installer`）**
  - 新增桌面端安装向导（`Installer-win64.exe`），支持环境自检（WebView2 Runtime 在线安装引导、.NET 9 桌面运行时检测、Windows DWM 合成状态检测、OSC 端口状态）、自定义安装路径、配置 `config.json` 迁移保留、快捷方式创建与标准控制面板卸载注册。

---

## 相关提交历史（自上游基线 `768eb89` 起）
- `4786107` — `fix(win32): use chromeless WS_POPUP style to eliminate 29px DWM titlebar band`
- `038c02d` — `fix(win32): strip native caption buttons and clamp maximized work area bounds`
- `04e9739` — `fix: strip WS_EX_LAYERED to prevent 900px DWM hit-test cutoff and split line on rightward resize`
- `2db96af` — `fix: prevent resize JSON parse errors, WS_CLIPCHILDREN/WM_ERASEBKGND flicker, and header overflow`
- `f62238c` — `feat: add live Win32 and WebUI resize debug telemetry logger (ui_debug.log)`
- `82c488c` — `fix: responsive narrow/wide UI alignment and flush borderless PostMessage resize`
- `b2d3d31` — `feat: Liquid Glass UI redesign, borderless resizable window, crash fix, and interactive installer`
