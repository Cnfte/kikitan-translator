# Kikitan Translator (Enhanced Mod)

<div align="center">

[简体中文](README.md) | [繁體中文](README_ZH.md) | [English](README_EN.md) | **日本語**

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

> **著作権およびアップストリーム表記 / Copyright & Attribution**
>
> 本プロジェクトはオープンソースプロジェクト [YusufOzmen01/kikitan-translator](https://github.com/YusufOzmen01/kikitan-translator)（ベースコミット `768eb89`）を基にした機能拡張フォークです（現行バージョン：`v2.7.1`）。  
> オリジナル版の著作権は **SergioMarquina**（`Copyright 2024 SergioMarquina`）および原リポジトリの貢献者に帰属します（MIT License、詳細は [LICENSE.md](LICENSE.md) を参照）。ぜひ上記の Booth / Buy Me a Coffee より原作者をご支援ください。

---

## ダウンロード（GitHub Releases）

- **最新リリース**：[https://github.com/Cnfte/kikitan-translator/releases/latest](https://github.com/Cnfte/kikitan-translator/releases/latest)
- **全リリース一覧**：[https://github.com/Cnfte/kikitan-translator/releases](https://github.com/Cnfte/kikitan-translator/releases)

| 配布ファイル | 説明 |
| --- | --- |
| `KikitanTranslator-Setup-vX.Y.Z.exe` | **推奨**：スタンドアロン WPF インストーラー。上書き更新、必要ランタイム自動検出、任意の VB-Audio Virtual Cable ワンクリック導入に対応 |
| `KikitanTranslator-win-Portable.zip` | インストール不要のポータブル版 ZIP（.NET 9 Desktop Runtime が必要） |

> このプロジェクトが役に立ったら、ぜひ右上の **Star** をクリックして応援してください！

---

## 連絡先・フィードバック

不具合報告や機能要望、設定に関するご相談などは以下よりお気軽にご連絡ください：

- **QQ**：`3893262114`
- **Telegram**：[@cnfte2323](https://t.me/cnfte2323)
- **GitHub Issues**：[https://github.com/Cnfte/kikitan-translator/issues](https://github.com/Cnfte/kikitan-translator/issues)

気に入っていただけたら、リポジトリへの **Star** もよろしくお願いします！

---

## 概要

Kikitan Translator は、VRChat や多言語ボイスチャット向けのリアルタイム音声認識（STT）・翻訳・外国語音声合成（TTS）・OSC Chatbox 同期ツールです。日本語・中国語・英語・韓国語・フランス語・ドイツ語・ロシア語・スペイン語など数十言語のリアルタイム相互翻訳に対応し、文字起こし専用モード、PC / SteamVR オーバーレイ字幕、物理マイクパススルーミキサー、VR ハンズフリー操作、VRChat OSC 自動マイク連動を備えています。

---

## 主な特徴（オリジナル版からの拡張）

バージョンごとの詳細な変更履歴は [CHANGELOG.md](CHANGELOG.md) をご覧ください。

### 1. Material Design 3 UI & PC / VR ゼロフリッカー二言語オーバーレイ
- **Material Design 3（Material You + Expressive）全面刷新**：MD3 トーナルサーフェス階層とスプリング物理アニメーションを採用し、6 種類の Material You ダイナミックカラー（Violet / Sage / Terracotta / Teal / Rose / Slate）とダーク/ライト切替に対応。80px Navigation Rail、どの画面からでも翻訳をオン/オフできるモーフィング FAB、Material リップル、7 カテゴリ設定センターを備え、Windows 10 / 11 どちらでも軽快なネイティブ不透明描画で動作します。
- **PC 単一カード時系列オーバーレイ**：デスクトップ音声（「相手」）と自分のマイク・手動入力（「自分」）を 1 つの枠なしフラット高コントラストカードに時系列統合。短文ではコンパクト表示、長時間の会話ではスムーズスクロールと上部フェードアウトで視認性を確保します。
- **VR Direct3D 11 ダブルバッファ・ゼロフリッカー字幕**：SteamVR オーバーレイを外部依存なしの Direct3D 11 ダブルバッファ GPU テクスチャ直転送（`SetOverlayTexture` + `Flush()`）と固定 `1472×736` 透明キャンバス（下部中央アンカー）へ刷新。従来の PNG ファイル再読込による暗転ちらつきや文字サイズ変動を完全に解消しました。
- **柔軟なオーバーレイ設定**：3×2 ビジュアル画面アンカー配置、75%–150% スケール、字幕カード背景濃さ調整、リアルタイムプレビュー、ワンクリック消去、`PerMonitorV2` 高 DPI 描画に対応。

### 2. 7 種類の音声認識（STT）エンジンと相手の多言語自動判定
**設定 -> 翻訳サービス設定** から利用する音声認識エンジンを自由に選択できます：

| 音声認識エンジン | 特徴・用途 | 多言語自動判定 |
| --- | --- | --- |
| **Microsoft Bing（デフォルト）** | 無料・API Key 不要、低遅延ストリーミング | クラウド STT キーを設定済みの場合、デスクトップ側で自動借用 |
| **Groq Whisper** | 無料 API Key 利用可、`whisper-large-v3-turbo`（超高速）/`whisper-large-v3`（高精度）対応 | ネイティブ 99 言語 |
| **Gemini Live** | 無料 API Key 利用可、音声認識と翻訳を一体処理 | ネイティブ多言語 |
| **OpenAI Whisper / GPT-4o Transcribe** | OpenAI API Key / カスタム Base URL を共有、`gpt-4o-mini-transcribe` / `gpt-4o-transcribe` / `whisper-1` 対応 | ネイティブ 99 言語 |
| **SiliconFlow** | 超低遅延、`FunAudioLLM/SenseVoiceSmall` および `TeleAI/TeleSpeechASR` 対応 | ネイティブ自動判定 |
| **Zhipu GLM-ASR** | 既存 GLM API Key をそのまま利用可能（`glm-asr`） | ネイティブ自動判定 |
| **カスタム OpenAI 互換 / ローカルオフライン Whisper** | `faster-whisper-server` / `Speaches`（`:8000`）および `whisper.cpp`（`:8080`）プリセット内蔵、キー不要のローカル実行に対応 | ネイティブ自動判定 |

- **デスクトップ多言語自動判定**：相手の言語（英語・中国語・韓国語など）を自動認識して母国語へ翻訳し、相手がすでに自分の母国語を話している場合は重複翻訳を自動スキップします。
- **AI 認識後セマンティック補正**：翻訳前に LLM で同音異義語や言い淀みを整形するオプションを搭載。

### 3. 外国語 TTS 音声出力・内蔵マイクパススルーミキサー・VRChat OSC 自動開マイク
- **デュアル TTS エンジン**：無料・キー不要の **Microsoft Edge-TTS**（`Sec-MS-GEC` v2 署名および時刻補正対応）と **OpenAI 互換 TTS** を内蔵。ターゲット言語に応じた自動ボイス選択、話速・音量調整、ローカルヘッドホンモニター、試聴機能に対応。
- **内蔵物理マイクパススルーミキサー（VoiceMeeter 不要）**：`NAudio.Wasapi` により実マイク音声と外国語 TTS を仮想オーディオデバイス（`CABLE Input` など）へ統合出力：
  - **スマートパススルー**：通常時は自分の生声をそのまま VRChat へ通し、TTS 再生中のみ生声を自動ミュートして混線を防止。
  - **常時ミックス**：生声と外国語 TTS を同時にミックス出力。
  - 仮想デバイス同士のループバック誤設定によるハウリング防止保護を内蔵。
- **VRChat OSC 自動マイク連動（`/input/Voice`）**：TTS 再生開始と同時に VRChat 公式 OSC 経由でマイクを ON にし、連続発話中は ON を維持、再生終了 250ms 後に自動で OFF へ復帰。トグル方式・ホールド方式の両対応で EAC 規約にも完全準拠。

### 4. VRChat 向け効率化機能・グローバルホットキー・VR ハンズフリー操作
- **ルーム言語プリセット一括切替**：英語・日本語・韓国語・多言語混在ルーム用プリセットを標準搭載し、カスタム追加・削除も可能。ワンクリックで双方向言語設定を原子的に切替。
- **グローバルホットキー・Push-to-Talk（PTT）・VR デスクトップ切替不要操作**：
  - ゲーム入力を阻害しない観察専用フックでキーボードおよびマウスサイドボタン（`Mouse4` / `Mouse5`）に対応。PTT（離鍵バッファ付き）、翻訳 ON/OFF、デスクトップ翻訳切替、字幕消去、プリセット巡回、定型文 1–5 送信を割り当て可能。
  - **VR コントローラー「ミュートボタン 2 回早押し」トグル**：VRChat 公式 OSCQuery で `/avatar/parameters/MuteSelf` を監視し、0.7 秒以内の 2 回連打でデスクトップに戻らず翻訳を ON/OFF（アバター改変不要・全アバター対応）。カスタムアバター OSC パラメータ（`KikitanToggle` 等）にも対応。
  - **VR 音声コマンド & ローカル通知音**：翻訳中に短い音声コマンドを話すだけでローカル実行（Chatbox や TTS には誤送信しません）。ヘッドホン専用の柔らかな確認チャイム付き。
  - **Windows 起動時トレイ常駐**：`--minimized` によるバックグラウンド自動起動と閉じるボタンのトレイ最小化に対応。物理マイクパススルーと VR OSC 監視を常時維持し、VRChat 起動後すぐ話し始められます。
- **Chatbox 144 文字自動スマート分割送信**：原文＋訳文の合計文字数を基準に VRChat の 144 文字制限を判定し、句読点境界で `(i/N)` 形式に分割送信。1 段目を即時送信し、後続を `>= 2200ms` の安全間隔で送信しつつ入力中インジケーターを更新します。
- **定型文・カスタム用語辞書・履歴管理**：定型文ドロワー、フレンド名や専門用語の固定訳辞書、最大 100 件のローカル履歴（検索・コピー・再送信・`.txt` 書き出し）を搭載。

### 5. 多様な翻訳プロバイダー・プロキシ・デュアル OSC
- **Google Translate**、**Groq**、**Gemini**、**OpenAI**、**Claude**、**DeepSeek**、**Kimi**、**GLM** および任意のカスタム中継 API に対応（モデル一覧自動取得・低遅延化）。
- HTTP / HTTPS / SOCKS5 / SOCKS4 プロキシ設定と遅延テストを内蔵。
- OSC デュアルポート配信対応（SlimeVR 用ポート `9002` ワンクリック設定付き）。

### 6. スタンドアロン WPF インストーラー & 自動アップデート
- **自己完結型 WPF インストーラー（`KikitanTranslator.Installer`）**：.NET 未導入環境でも起動でき、**WebView2 Runtime**、**.NET 9.0 Windows Desktop Runtime**、**ASP.NET Core 9.0 Runtime**、**VC++ 2015–2022 Redistributable (x64)**、任意の **VB-Audio Virtual Cable** を一括チェック＆導入。既存 `config.json` は自動保持されます。
- **自動・手動アップデート確認**：起動時または設定画面の「アップデート確認」から最新版の取得・上書き更新が可能です。

---

## VRChat 外国語ボイス翻訳 推奨セットアップ

1. インストーラー（または手動）で **VB-Audio Virtual Cable** をインストールします。
2. **VRChat のオーディオ設定** でマイクを `CABLE Output (VB-Audio Virtual Cable)` に指定します。
3. **Kikitan メイン画面** で実際のヘッドセットマイクを選択します。
4. **設定 -> VRChat 設定 -> 外国語 TTS** で以下を設定します：
   - 外国語 TTS を有効化し、メイン出力先に `CABLE Input (VB-Audio Virtual Cable)` を選択。
   - 内蔵マイクパススルーを **「スマートパススルー」** に設定。
   - **「VRChat OSC 自動マイク連動」** を有効化（標準のトグル方式でデスクトップ・VR 両対応）。
5. （任意）**グローバルホットキー設定** で **「Windows 起動時にトレイへ静かに自動起動」** と **「VR ミュート 2 回早押しで翻訳切替」** を有効にします。

---

## 設定ファイル・ログ保存先

- **設定ファイル**：`%APPDATA%\Kikitan Translator\config.json`
- **ログフォルダー**：`%APPDATA%\Kikitan Translator\logs\`
  - 本体・サービスログ：`YYYY-MM-DDTHH-MM-SS.log`
  - UI レイアウトデバッグログ：`ui_debug.log`

---

## ビルド方法（.NET 9 + React / Vite）

アーキテクチャ：**.NET 9 + Photino.NET + React / Vite + WPF**（バージョン管理は [Directory.Build.props](Directory.Build.props) に一元化）。

### 必要な環境
- [.NET SDK 9.0](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js](https://nodejs.org/)（v20 以上推奨）
- Windows ランタイム：Microsoft Edge WebView2 Runtime

### ワンコマンドビルド

```powershell
# 1. リポジトリを取得しフロントエンド依存関係をインストール
git clone https://github.com/Cnfte/kikitan-translator.git
cd kikitan-translator
cd KikitanTranslator.Photino/UserInterface
npm install
cd ../..

# 2. リビジョン自動更新・全体ビルド・Setup EXE / ポータブル ZIP 生成
.\build-release.ps1

# バージョン指定オプション：
.\build-release.ps1 -Bump minor
.\build-release.ps1 -Bump none
.\build-release.ps1 -SetVersion 2.6.1
```

---

## ライセンス

本プロジェクトはオリジナル版と同じ MIT ライセンスの下で提供されます（`Copyright 2024 SergioMarquina`、詳細は [LICENSE.md](LICENSE.md) を参照）。
