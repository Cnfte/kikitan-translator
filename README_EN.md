# Kikitan Translator (Enhanced Mod)

<div align="center">

[简体中文](README.md) | [繁體中文](README_ZH.md) | **English** | [日本語](README_JP.md)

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

> **Copyright & Upstream Attribution**
>
> This project is a modified fork of [YusufOzmen01/kikitan-translator](https://github.com/YusufOzmen01/kikitan-translator) (upstream base commit `768eb89`, current version: `v2.7.1`).  
> Original copyright belongs to **SergioMarquina** (`Copyright 2024 SergioMarquina`) and the upstream contributors under the MIT License — see [LICENSE.md](LICENSE.md). Please support the original author via the Booth / Buy Me a Coffee links above.

---

## Downloads (GitHub Releases)

- **Latest Release**: [https://github.com/Cnfte/kikitan-translator/releases/latest](https://github.com/Cnfte/kikitan-translator/releases/latest)
- **All Releases**: [https://github.com/Cnfte/kikitan-translator/releases](https://github.com/Cnfte/kikitan-translator/releases)

| Package | Description |
| --- | --- |
| `KikitanTranslator-Setup-vX.Y.Z.exe` | **Recommended**: Standalone WPF installer with upgrade-in-place, runtime dependency checks, and optional one-click VB-Audio Virtual Cable setup |
| `KikitanTranslator-win-Portable.zip` | Portable ZIP archive; extract and run (requires .NET 9 Desktop Runtime) |

> If you find this project helpful, please consider clicking **Star** in the top-right corner to support ongoing updates!

---

## Contact & Feedback

Have questions, bug reports, or feature suggestions for this modified build? Feel free to reach out:

- **QQ**: `3893262114`
- **Telegram**: [@cnfte2323](https://t.me/cnfte2323)
- **GitHub Issues**: [https://github.com/Cnfte/kikitan-translator/issues](https://github.com/Cnfte/kikitan-translator/issues)

Don't forget to give this repository a **Star** if you enjoy using it!

---

## Overview

Kikitan Translator is a real-time speech recognition (STT), translation, foreign-language voice output (TTS), and OSC Chatbox sync tool built for VRChat and multilingual voice chat. It supports dozens of languages, speech-to-text-only mode, unified desktop & zero-flicker SteamVR overlays, built-in physical microphone passthrough mixing, hands-free VR controls, and VRChat OSC automatic microphone gating.

---

## Key Features (Beyond Upstream)

See [CHANGELOG.md](CHANGELOG.md) for the complete version-by-version technical changelog.

### 1. Material Design 3 UI & Zero-Flicker PC / VR Bilingual Overlays
- **Material Design 3 (Material You + Expressive)**: Built on MD3 tonal surface elevation, 6 switchable Material You dynamic color palettes (Violet / Sage / Terracotta / Teal / Rose / Neutral Slate), Dark & Light modes, an 80px Navigation Rail with a spring-morphing listening FAB, Material touch ripples, Framer Motion spring transitions, and a 7-pane Settings center — rendered via lag-free native opaque hardware acceleration on both Windows 10 and Windows 11.
- **Unified Chronological Desktop Overlay**: Combines both incoming desktop audio ("Other") and outgoing microphone/manual input ("Me") into a single borderless flat high-contrast card with auto-sizing, smooth scrolling, top-edge alpha feathering, and a minimal scrollbar.
- **Zero-Flicker Direct3D 11 SteamVR Overlay**: Uses a zero-dependency Direct3D 11 double-buffered GPU texture pipeline (`SetOverlayTexture` + `Flush()`) on a fixed `1472x736` transparent canvas anchored at bottom-center — completely eliminating disk PNG reload flicker and font-size jumping, with premultiplied alpha anti-aliasing and synchronized 28-second session auto-hide.
- **Full Overlay Customization**: Visual 3x2 screen anchor grid, 75%–150% scale, subtitle card background opacity control, live preview, instant clear, `PerMonitorV2` high-DPI layout, and an 8-slot lock-free memory-mapped ring buffer.

### 2. 7 Speech Recognition (STT) Engines & Multilingual Auto-Detect
Choose your STT engine in **Settings -> Translation Service**:

| STT Engine | Highlights & Use Cases | Auto Language Detect |
| --- | --- | --- |
| **Microsoft Bing (Default)** | Free, no API key required, low-latency streaming | Automatically borrows any configured cloud STT key for desktop audio |
| **Groq Whisper** | Free API key; supports `whisper-large-v3-turbo` (ultra-fast) and `whisper-large-v3` (high accuracy) | Native (99 languages) |
| **Gemini Live** | Free API key; unified speech recognition & translation | Native multilingual |
| **OpenAI Whisper / GPT-4o Transcribe** | Reuses OpenAI API key & custom Base URL; supports `gpt-4o-mini-transcribe`, `gpt-4o-transcribe`, `whisper-1` | Native (99 languages) |
| **SiliconFlow** | Low-latency direct access; supports `FunAudioLLM/SenseVoiceSmall` and `TeleAI/TeleSpeechASR` | Native auto-detect |
| **Zhipu GLM-ASR** | Direct access reusing your GLM API key (`glm-asr`) | Native auto-detect |
| **Custom OpenAI-Compatible / Local Offline Whisper** | One-click presets for `faster-whisper-server` / `Speaches` (`:8000`) and `whisper.cpp` (`:8080`); supports keyless local offline inference | Native auto-detect |

- **Desktop Multilingual Auto-Detect**: Automatically detects whatever language other players speak and translates it into your native language, intelligently skipping redundant translation when someone already speaks your native language.
- **Post-STT AI Semantic Correction**: Optionally refines homophones, stutters, and sentence boundaries via an LLM before translating.

### 3. Foreign-Language TTS, Built-In Mic Passthrough Mixer & VRChat OSC Auto-Mic
- **Dual TTS Engines**: Built-in keyless **Microsoft Edge-TTS** neural voices (with `Sec-MS-GEC` v2 DRM & clock-skew calibration) and **OpenAI-Compatible TTS**, with per-language voice matching, rate/volume control, local headphone monitor, and one-click preview.
- **Built-In Physical Mic Passthrough Mixer (No VoiceMeeter Needed)**: Uses `NAudio.Wasapi` to route both your real headset mic and translated TTS into a virtual cable (`CABLE Input`):
  - **Smart Passthrough**: Passes your real voice normally and automatically mutes your raw voice while TTS speaks to prevent bilingual bleed.
  - **Always Mix**: Mixes your raw voice and TTS simultaneously.
  - Includes feedback-loop protection to block misconfigured virtual-to-virtual loops.
- **VRChat OSC Auto-Mic (`/input/Voice`)**: Automatically opens your VRChat mic when TTS starts speaking, holds it across back-to-back sentences, and closes it cleanly 250ms after playback ends. Supports both Toggle mode (default V key / VR toggle) and Hold mode, 100% EAC-compliant.

### 4. VRChat Social Tools, Global Hotkeys & Hands-Free VR Controls
- **One-Click Room Language Presets**: Built-in presets (English / Japanese / Korean / Multilingual rooms) plus custom preset CRUD; switches source/target/auto-detect atomically with a single engine reconnect.
- **Global Hotkeys, Push-to-Talk (PTT) & Hands-Free VR Control**:
  - Observer-only low-level keyboard & side-mouse (`Mouse4`/`Mouse5`) hooks that never block game input; supports PTT with release tail buffer, toggle listening, toggle desktop translation, clear overlay, cycle presets, and quick-phrase hotkeys 1–5.
  - **VR Controller Double-Tap Mute Toggle**: Monitors VRChat's official OSCQuery `/avatar/parameters/MuteSelf`; double-tapping your VR mute button within 0.7s toggles translation on/off without leaving VR or modifying your avatar (raw mic passthrough stays active when translation is off). Also supports custom avatar OSC parameters (`KikitanToggle`, `KikitanTts`, `KikitanDesktop`, `KikitanPreset`).
  - **VR Voice Commands & Local Headphone Chimes**: Speak short commands (e.g. `stop translation`, `clear overlay`, room switches) to trigger local actions without leaking to VRChat Chatbox or TTS, accompanied by soft dual-tone chimes routed strictly to local headphones.
  - **Silent Startup & System Tray Residency**: Launch silently minimized (`--minimized`) with Windows and minimize to tray on close, keeping physical mic passthrough and VR OSC monitoring alive so you can jump straight into VRChat without opening the translator window first.
- **Bilingual 144-Char Smart Chatbox Splitting**: Measures combined original + translation length against VRChat's 144-character limit, aligns bilingual sentence segments into `(i/N)` chunks, sends chunk 1 immediately, and dispatches remaining chunks at safe `>= 2200ms` intervals while refreshing `/chatbox/typing`.
- **Quick Phrases, Custom Glossary & Persistent History**: Built-in quick-phrase drawer, custom term/nickname glossary, and persistent 100-entry history with live search, copy, resend, and `.txt` export.

### 5. Multi-Provider LLM Translation, Global Proxy & Dual OSC
- Supports **Google Translate**, **Groq**, **Gemini**, **OpenAI**, **Claude**, **DeepSeek**, **Kimi**, **GLM**, and custom OpenAI/Anthropic-compatible relays with automatic model discovery and low-latency thinking suppression.
- Built-in HTTP / HTTPS / SOCKS5 / SOCKS4 proxy manager with latency test.
- Dual-port OSC forwarding (including one-click SlimeVR `9002` preset).

### 6. Standalone WPF Installer & Cloud Updater
- **Self-Contained WPF Installer (`KikitanTranslator.Installer`)**: Runs without pre-installed .NET; detects and installs **WebView2 Runtime**, **.NET 9.0 Windows Desktop Runtime**, **ASP.NET Core 9.0 Runtime**, **VC++ 2015–2022 Redistributable (x64)**, and optional **VB-Audio Virtual Cable** while preserving existing `config.json`.
- **Auto & Manual Update Check**: Checks cloud releases on startup or via **Settings -> Check for Updates** and upgrades in place.

---

## Recommended VRChat Voice Translation Setup

1. Install **VB-Audio Virtual Cable** (via the installer wizard or manually).
2. In **VRChat Audio Settings**, set your microphone to `CABLE Output (VB-Audio Virtual Cable)`.
3. In **Kikitan Main Window**, select your real physical headset microphone.
4. In **Settings -> VRChat Settings -> Foreign-Language TTS**:
   - Enable TTS and set Primary Output to `CABLE Input (VB-Audio Virtual Cable)`.
   - Set Built-in Mic Passthrough Mixer to **Smart Passthrough**.
   - Enable **VRChat OSC Auto-Mic** (default Toggle mode works for both Desktop & VR).
5. (Optional) Enable **Launch silently in system tray on Windows startup** and **VR Mute Double-Tap Toggle** under **Global Hotkeys & Push-to-Talk**.

---

## Config & Log Paths

- **Config**: `%APPDATA%\Kikitan Translator\config.json`
- **Logs**: `%APPDATA%\Kikitan Translator\logs\`
  - Core & service log: `YYYY-MM-DDTHH-MM-SS.log`
  - UI layout debug log: `ui_debug.log`

---

## Building from Source (.NET 9 + React / Vite)

Architecture: **.NET 9 + Photino.NET + React / Vite + WPF**, with unified versioning in [Directory.Build.props](Directory.Build.props).

### Prerequisites
- [.NET SDK 9.0](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js](https://nodejs.org/) (v20+ recommended)
- Windows runtime: Microsoft Edge WebView2 Runtime

### One-Command Release Build

```powershell
# 1. Clone and install frontend dependencies
git clone https://github.com/Cnfte/kikitan-translator.git
cd kikitan-translator
cd KikitanTranslator.Photino/UserInterface
npm install
cd ../..

# 2. Auto-bump patch version, build UI/Photino/Overlay, and package Setup EXE + Portable ZIP
.\build-release.ps1

# Optional version controls:
.\build-release.ps1 -Bump minor
.\build-release.ps1 -Bump none
.\build-release.ps1 -SetVersion 2.6.1
```

---

## License

This project remains licensed under the upstream MIT License — see [LICENSE.md](LICENSE.md) (`Copyright 2024 SergioMarquina`).
