import * as React from "react";

import {
    IconButton,
    TextField,
    Select,
    MenuItem,
    Button,
} from "@mui/material";

import {
    Close as CloseIcon,
    History as HistoryIcon,
    Palette as PaletteIcon,
    Translate as TranslateIcon,
    SportsEsports as VrIcon,
    Key as KeyIcon,
    Router as ProxyIcon,
    DarkMode as DarkModeIcon,
    LightMode as LightModeIcon,
    Refresh as RefreshIcon,
    Keyboard as KeyboardIcon,
    VolumeUp as VolumeUpIcon,
    Stop as StopIcon,
} from '@mui/icons-material';

import {localization} from "../util/localization";
import {openURL, overlayAction, requestCheckUpdate, requestTtsAction, setConfig} from "../util/photino.ts";
import {app_state, edgeTtsVoices, langSource, langTo} from "../util/constants.ts";
import ApiSettings from "./settings/ApiSettings";
import ProxySettings from "./settings/ProxySettings";
import HotkeySettings from "./settings/HotkeySettings";

type SettingsProps = {
    closeCallback: () => void;
    state: app_state;
    onUpdateFound?: (remoteVersion: string) => void;
};

function AppleSwitch({ checked, onChange }: { checked: boolean; onChange: (val: boolean) => void }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            data-checked={checked ? "true" : "false"}
            onClick={() => onChange(!checked)}
            className="apple-switch"
        >
            <span className="apple-switch-thumb" />
        </button>
    );
}

export default function SettingsPage({ closeCallback, state, onUpdateFound }: SettingsProps) {
    const [page, setPage] = React.useState(0);
    const [glossarySrc, setGlossarySrc] = React.useState("");
    const [glossaryTgt, setGlossaryTgt] = React.useState("");
    const [checkingUpdate, setCheckingUpdate] = React.useState(false);
    const [updateCheckMsg, setUpdateCheckMsg] = React.useState<string | null>(null);
    const [updateCheckTone, setUpdateCheckTone] = React.useState<"neutral" | "success" | "error">("neutral");
    const [presetName, setPresetName] = React.useState("");
    const [presetSrc, setPresetSrc] = React.useState("zh");
    const [presetTgt, setPresetTgt] = React.useState("en");
    const [presetAutoDetect, setPresetAutoDetect] = React.useState(false);
    const [ttsTesting, setTtsTesting] = React.useState(false);
    const [ttsStatusMsg, setTtsStatusMsg] = React.useState<string | null>(null);
    const lang = state.config.language;
    const customGlossary = state.config.custom_glossary ?? [];
    const languagePresets = state.config.language_presets ?? [];
    const outputDevices = state.output_devices ?? [];

    const handleAddPreset = () => {
        const name = presetName.trim();
        if (!name) return;
        const id = `preset-${Date.now().toString(36)}`;
        setConfig("language_presets", [
            ...languagePresets,
            {
                id,
                name,
                source_language: presetSrc,
                target_language: presetTgt,
                desktop_auto_detect: presetAutoDetect,
                tts_voice: "auto",
            },
        ]);
        setPresetName("");
    };

    const handleRemovePreset = (id: string) => {
        setConfig("language_presets", languagePresets.filter(p => p.id !== id));
    };

    const handleTestTts = () => {
        if (ttsTesting) return;
        setTtsTesting(true);
        setTtsStatusMsg(null);
        requestTtsAction("test", (res) => {
            setTtsTesting(false);
            if (!res.ok) {
                setTtsStatusMsg(res.error || "TTS 播放测试失败");
            } else {
                setTtsStatusMsg("语音测试播放完成");
            }
        });
    };

    const handleCheckUpdate = () => {
        if (checkingUpdate) return;
        setCheckingUpdate(true);
        setUpdateCheckMsg(null);
        setUpdateCheckTone("neutral");
        requestCheckUpdate((res) => {
            setCheckingUpdate(false);
            if (!res.ok) {
                setUpdateCheckTone("error");
                setUpdateCheckMsg(
                    localization.update_check_failed[lang].replace("{error}", res.error || "Unknown error")
                );
                return;
            }
            if (res.has_update && res.remote_version) {
                setUpdateCheckTone("success");
                setUpdateCheckMsg(
                    localization.update_found_short[lang].replace("{version}", res.remote_version)
                );
                onUpdateFound?.(res.remote_version);
                return;
            }
            setUpdateCheckTone("success");
            setUpdateCheckMsg(
                localization.already_up_to_date[lang].replace("{version}", res.current_version || state.app_version)
            );
        });
    };

    const handleAddGlossary = () => {
        const s = glossarySrc.trim();
        const t = glossaryTgt.trim();
        if (!s || !t) return;
        const filtered = customGlossary.filter(item => item.source.toLowerCase() !== s.toLowerCase());
        setConfig("custom_glossary", [...filtered, { source: s, target: t }]);
        setGlossarySrc("");
        setGlossaryTgt("");
    };

    const handleRemoveGlossary = (source: string) => {
        setConfig("custom_glossary", customGlossary.filter(item => item.source !== source));
    };
    const currentOpacity = state.config.glass_opacity ?? 55;

    const handleOpacitySlider = (val: number) => {
        const clamped = Math.max(0, Math.min(100, val));
        const op = clamped / 100;
        const root = document.documentElement;
        root.style.setProperty("--glass-canvas-alpha", (0.03 + op * 0.82).toFixed(3));
        root.style.setProperty("--glass-surface-alpha", (0.14 + op * 0.78).toFixed(3));
        root.style.setProperty("--glass-elevated-alpha", (0.24 + op * 0.72).toFixed(3));
        root.style.setProperty("--glass-well-alpha", (0.08 + op * 0.45).toFixed(3));
        root.style.setProperty("--glass-blur", `${Math.round(12 + op * 28)}px`);
        setConfig("glass_opacity", clamped);
    };

    const navItems = [
        {
            index: 0,
            icon: <PaletteIcon sx={{ fontSize: 17 }} />,
            label: localization.appearance_and_glass?.[lang] ?? "外观与磨砂材质",
        },
        {
            index: 1,
            icon: <TranslateIcon sx={{ fontSize: 17 }} />,
            label: localization.translation_service_settings[lang],
        },
        {
            index: 2,
            icon: <VrIcon sx={{ fontSize: 17 }} />,
            label: localization.vrchat_settings[lang],
        },
        {
            index: 3,
            icon: <KeyIcon sx={{ fontSize: 17 }} />,
            label: localization.translation_api_settings[lang],
        },
        {
            index: 4,
            icon: <ProxyIcon sx={{ fontSize: 17 }} />,
            label: `${localization.proxy_settings[lang]} / ${localization.advanced_settings[lang]}`,
        },
        {
            index: 5,
            icon: <KeyboardIcon sx={{ fontSize: 17 }} />,
            label: localization.hotkeys_and_ptt[lang],
        },
    ];

    return (
        <div className="flex h-full w-full font-sans select-none overflow-hidden">
            
            {/* Left Sidebar: macOS System Settings Navigation */}
            <aside className="w-44 md:w-56 shrink-0 border-r apple-divider p-3 md:p-4 flex flex-col justify-between bg-black/[0.06]">
                <div className="flex flex-col gap-1">
                    <div className="px-3 py-2 mb-1">
                        <h2 className="text-sm font-semibold tracking-tight apple-text-primary">
                            {localization.settings[lang]}
                        </h2>
                        <p className="text-[11px] apple-text-tertiary">
                            Kikitan System Preferences
                        </p>
                    </div>

                    {navItems.map((item) => {
                        const active = page === item.index;
                        return (
                            <button
                                key={item.index}
                                onClick={() => setPage(item.index)}
                                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-left transition-all ${
                                    active
                                        ? "bg-[var(--accent-blue)] text-white font-semibold shadow-sm"
                                        : "apple-text-secondary hover:apple-text-primary hover:bg-white/[0.06]"
                                }`}
                            >
                                {item.icon}
                                <span className="truncate">{item.label}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="px-2 pt-3 border-t apple-divider flex flex-col gap-2">
                    <div className="flex items-center justify-between text-[11px] apple-text-tertiary">
                        <span>Kikitan</span>
                        <span className="font-mono">v{state.app_version}</span>
                    </div>
                    <button
                        type="button"
                        disabled={checkingUpdate}
                        onClick={handleCheckUpdate}
                        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium liquid-glass-clear apple-text-primary hover:bg-white/[0.12] disabled:opacity-50 transition-all cursor-pointer"
                    >
                        <RefreshIcon sx={{ fontSize: 14 }} className={checkingUpdate ? "animate-spin" : ""} />
                        <span>
                            {checkingUpdate
                                ? localization.checking_update[lang]
                                : localization.check_for_updates[lang]}
                        </span>
                    </button>
                    {updateCheckMsg && (
                        <p className={`text-[10px] leading-snug text-center break-words ${
                            updateCheckTone === "error"
                                ? "text-red-400"
                                : updateCheckTone === "success"
                                    ? "text-emerald-400"
                                    : "apple-text-secondary"
                        }`}>
                            {updateCheckMsg}
                        </p>
                    )}
                </div>
            </aside>

            {/* Right Content Area */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                
                {/* Top Sheet Bar */}
                <div className="px-5 md:px-6 py-3.5 border-b apple-divider flex items-center justify-between shrink-0">
                    <h3 className="text-sm font-semibold apple-text-primary truncate">
                        {navItems[page]?.label}
                    </h3>

                    <IconButton
                        onClick={closeCallback}
                        size="small"
                        sx={{
                            color: "var(--text-primary)",
                            border: "1px solid var(--border-glass)",
                            bgcolor: "rgba(var(--glass-clear-rgb), 0.06)",
                            borderRadius: "9999px",
                            p: 0.7,
                        }}
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </div>

                {/* Scrollable Grouped Settings Content */}
                <div className="flex-1 overflow-y-auto p-4 md:p-6">
                    
                    {/* Page 0: Appearance & Frosted Glass (0-100) */}
                    {page === 0 && (
                        <div className="flex flex-col gap-5 max-w-2xl">
                            
                            {/* Theme Material Selection */}
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-4">
                                <div>
                                    <p className="text-xs font-semibold apple-text-primary">
                                        {localization.theme_mode_label?.[lang] ?? "全局磨砂主题材质"}
                                    </p>
                                    <p className="text-[11px] apple-text-secondary mt-0.5">
                                        切换深邃暗色磨砂或冰晶浅色磨砂，全界面与 Windows DWM 亚克力实时同步
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <button
                                        onClick={() => setConfig("light_mode", false)}
                                        className={`p-3.5 md:p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                                            !state.config.light_mode
                                                ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/15"
                                                : "border-[var(--border-glass)] liquid-glass-well hover:border-[var(--border-glass-strong)]"
                                        }`}
                                    >
                                        <div className="w-9 h-9 rounded-full bg-[#12141c] text-white border border-white/20 flex items-center justify-center shrink-0">
                                            <DarkModeIcon sx={{ fontSize: 18 }} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold apple-text-primary">
                                                {localization.theme_dark_glass?.[lang] ?? "深邃暗色磨砂"}
                                            </p>
                                            <p className="text-[10px] apple-text-tertiary">Obsidian Dark Glass</p>
                                        </div>
                                    </button>

                                    <button
                                        onClick={() => setConfig("light_mode", true)}
                                        className={`p-3.5 md:p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                                            state.config.light_mode
                                                ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/15"
                                                : "border-[var(--border-glass)] liquid-glass-well hover:border-[var(--border-glass-strong)]"
                                        }`}
                                    >
                                        <div className="w-9 h-9 rounded-full bg-[#f4f6fb] text-[#1d1d1f] border border-black/15 flex items-center justify-center shrink-0">
                                            <LightModeIcon sx={{ fontSize: 18 }} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold apple-text-primary">
                                                {localization.theme_light_glass?.[lang] ?? "冰晶浅色磨砂"}
                                            </p>
                                            <p className="text-[10px] apple-text-tertiary">Crystal Light Glass</p>
                                        </div>
                                    </button>
                                </div>
                            </div>

                            {/* 0 - 100 Frosted Glass Opacity Slider */}
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-4">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.glass_opacity_label?.[lang] ?? "磨砂背景透度调节 (0 - 100)"}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5">
                                            {localization.glass_opacity_desc?.[lang] ?? "实时调节全主题背景与面板的液态玻璃磨砂浓度"}
                                        </p>
                                    </div>
                                    <span className="px-3 py-1 rounded-full text-xs font-mono font-semibold bg-[var(--accent-blue)] text-white shrink-0">
                                        {currentOpacity}%
                                    </span>
                                </div>

                                <div className="px-1 pt-1">
                                    <input
                                        type="range"
                                        min={0}
                                        max={100}
                                        value={currentOpacity}
                                        onChange={(e) => handleOpacitySlider(parseInt(e.target.value, 10))}
                                        className="apple-slider"
                                    />
                                    <div className="hidden md:flex justify-between text-[10px] font-mono apple-text-tertiary mt-1.5">
                                        <span>0% (全透视桌面)</span>
                                        <span>25% (轻盈磨砂)</span>
                                        <span>55% (标准均衡)</span>
                                        <span>80% (深邃磨砂)</span>
                                        <span>100% (实心高对比)</span>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-1">
                                    {[
                                        { val: 0, text: "0% 极透" },
                                        { val: 25, text: "25% 轻透" },
                                        { val: 55, text: "55% 标准" },
                                        { val: 80, text: "80% 浓厚" },
                                        { val: 100, text: "100% 实心" },
                                    ].map((preset) => (
                                        <button
                                            key={preset.val}
                                            onClick={() => handleOpacitySlider(preset.val)}
                                            className={`flex-1 min-w-[72px] py-1.5 px-2 rounded-xl text-[11px] sm:text-xs font-mono whitespace-nowrap transition-all ${
                                                currentOpacity === preset.val
                                                    ? "bg-[var(--accent-blue)] text-white font-semibold"
                                                    : "liquid-glass-clear apple-text-secondary hover:apple-text-primary"
                                            }`}
                                        >
                                            {preset.text}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Interface Language */}
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold apple-text-primary">
                                        {localization.language_settings[lang]}
                                    </p>
                                    <p className="text-[11px] apple-text-secondary mt-0.5">
                                        Display language across all menus and controls
                                    </p>
                                </div>

                                <Select
                                    size="small"
                                    sx={{ minWidth: { xs: 130, sm: 150 }, fontSize: "0.82rem" }}
                                    value={state.config.language}
                                    onChange={(e) => setConfig("language", e.target.value)}
                                >
                                    <MenuItem value="cn">简体中文</MenuItem>
                                    <MenuItem value="en">English</MenuItem>
                                    <MenuItem value="jp">日本語</MenuItem>
                                    <MenuItem value="kr">한국어</MenuItem>
                                </Select>
                            </div>

                            {/* Startup & System Tray */}
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-4">
                                <p className="text-xs font-semibold apple-text-primary">
                                    {localization.startup_and_tray_title[lang]}
                                </p>

                                <div className="flex items-center justify-between gap-4">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium apple-text-primary">
                                            {localization.launch_on_startup[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                                            {localization.launch_on_startup_desc[lang]}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={!!state.config.launch_on_startup}
                                        onChange={(val) => setConfig("launch_on_startup", val)}
                                    />
                                </div>

                                <div className="border-t apple-divider pt-3.5 flex items-center justify-between gap-4">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium apple-text-primary">
                                            {localization.minimize_to_tray[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                                            {localization.minimize_to_tray_desc[lang]}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={state.config.minimize_to_tray_on_close ?? true}
                                        onChange={(val) => setConfig("minimize_to_tray_on_close", val)}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Page 1: Speech & Translation Service Settings */}
                    {page === 1 && (
                        <div className="flex flex-col gap-5 max-w-2xl">
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-4">
                                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.translation_service[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5">
                                            选择用于将原文本翻译为目标语言的引擎
                                        </p>
                                    </div>
                                    <Select
                                        size="small"
                                        sx={{ minWidth: { xs: 150, sm: 220 }, maxWidth: "100%", fontSize: "0.82rem" }}
                                        value={state.config.translator}
                                        onChange={(e) => {
                                            const value = e.target.value as number;
                                            setConfig("translator", value);
                                            if (value >= 1000) {
                                                const custom = (state.config.custom_providers ?? [])[value - 1000];
                                                if (custom != undefined) setConfig("custom_provider_id", custom.id);
                                            }
                                        }}
                                    >
                                        <MenuItem value={0}>Google Translate ({localization.default[lang]})</MenuItem>
                                        <MenuItem value={1}>Groq ({localization.requires_free_api_key[lang]})</MenuItem>
                                        <MenuItem value={2}>Gemini ({localization.requires_free_api_key[lang]})</MenuItem>
                                        <MenuItem value={3}>OpenAI ({localization.requires_paid_api_key[lang]})</MenuItem>
                                        <MenuItem value={4}>Claude ({localization.requires_paid_api_key[lang]})</MenuItem>
                                        <MenuItem value={5}>DeepSeek ({localization.requires_paid_api_key[lang]})</MenuItem>
                                        <MenuItem value={6}>Kimi ({localization.requires_paid_api_key[lang]})</MenuItem>
                                        <MenuItem value={7}>GLM ({localization.requires_paid_api_key[lang]})</MenuItem>
                                        {(state.config.custom_providers ?? []).map((provider, index) => (
                                            <MenuItem key={provider.id} value={1000 + index}>
                                                {provider.name.length > 0 ? provider.name : provider.base_url} ({localization.custom_provider_tag[lang]})
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </div>

                                <div className="border-t apple-divider pt-4 flex flex-col gap-3">
                                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold apple-text-primary">
                                                {localization.recognition_service[lang]}
                                            </p>
                                            <p className="text-[11px] apple-text-secondary mt-0.5">
                                                选择实时语音转文字识别引擎（支持免费云端、国内直连及本地离线 Whisper）
                                            </p>
                                        </div>
                                        <Select
                                            size="small"
                                            sx={{ minWidth: { xs: 160, sm: 250 }, maxWidth: "100%", fontSize: "0.8rem" }}
                                            value={state.config.recognizer}
                                            onChange={(e) => setConfig("recognizer", e.target.value)}
                                        >
                                            <MenuItem value={0}>Microsoft Bing ({localization.default[lang]})</MenuItem>
                                            <MenuItem value={1}>Groq Whisper ({localization.requires_free_api_key[lang]})</MenuItem>
                                            <MenuItem value={2}>Gemini Live ({localization.requires_free_api_key[lang]})</MenuItem>
                                            <MenuItem value={3}>{localization.stt_openai_label[lang]}</MenuItem>
                                            <MenuItem value={4}>{localization.stt_siliconflow_label[lang]}</MenuItem>
                                            <MenuItem value={5}>{localization.stt_glm_label[lang]}</MenuItem>
                                            <MenuItem value={6}>{localization.stt_custom_label[lang]}</MenuItem>
                                        </Select>
                                    </div>

                                    {/* Contextual STT Engine Options */}
                                    {state.config.recognizer === 1 && (
                                        <div className="p-3.5 liquid-glass-well rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                            <span className="text-xs apple-text-secondary">{localization.stt_model_label[lang]}</span>
                                            <Select
                                                size="small"
                                                sx={{ minWidth: 220, fontSize: "0.78rem" }}
                                                value={state.config.groq_stt_model || "whisper-large-v3-turbo"}
                                                onChange={(e) => setConfig("groq_stt_model", e.target.value)}
                                            >
                                                <MenuItem value="whisper-large-v3-turbo">whisper-large-v3-turbo (极速推荐)</MenuItem>
                                                <MenuItem value="whisper-large-v3">whisper-large-v3 (高精度)</MenuItem>
                                            </Select>
                                        </div>
                                    )}

                                    {state.config.recognizer === 3 && (
                                        <div className="p-3.5 liquid-glass-well rounded-xl flex flex-col gap-2.5">
                                            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                                <span className="text-xs apple-text-secondary">{localization.stt_model_label[lang]}</span>
                                                <Select
                                                    size="small"
                                                    sx={{ minWidth: 220, fontSize: "0.78rem" }}
                                                    value={state.config.openai_stt_model || "gpt-4o-mini-transcribe"}
                                                    onChange={(e) => setConfig("openai_stt_model", e.target.value)}
                                                >
                                                    <MenuItem value="gpt-4o-mini-transcribe">gpt-4o-mini-transcribe (推荐)</MenuItem>
                                                    <MenuItem value="gpt-4o-transcribe">gpt-4o-transcribe (最高精度)</MenuItem>
                                                    <MenuItem value="whisper-1">whisper-1 (兼容所有中转站)</MenuItem>
                                                </Select>
                                            </div>
                                            <p className="text-[11px] apple-text-tertiary">
                                                复用「翻译 API → OpenAI」中的 API Key 与 Base URL。
                                            </p>
                                        </div>
                                    )}

                                    {state.config.recognizer === 4 && (
                                        <div className="p-3.5 liquid-glass-well rounded-xl flex flex-col gap-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-medium apple-text-primary">SiliconFlow 硅基流动配置</span>
                                                <button
                                                    type="button"
                                                    onClick={() => openURL("https://cloud.siliconflow.cn/account/ak")}
                                                    className="text-[11px] text-[var(--accent-blue)] hover:underline cursor-pointer"
                                                >
                                                    {localization.get_api_key[lang]}
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                <TextField
                                                    size="small"
                                                    type="password"
                                                    label="SiliconFlow API Key"
                                                    value={state.config.siliconflow_api_key || ""}
                                                    onChange={(e) => setConfig("siliconflow_api_key", e.target.value)}
                                                />
                                                <Select
                                                    size="small"
                                                    sx={{ fontSize: "0.78rem" }}
                                                    value={state.config.siliconflow_stt_model || "FunAudioLLM/SenseVoiceSmall"}
                                                    onChange={(e) => setConfig("siliconflow_stt_model", e.target.value)}
                                                >
                                                    <MenuItem value="FunAudioLLM/SenseVoiceSmall">FunAudioLLM/SenseVoiceSmall (推荐)</MenuItem>
                                                    <MenuItem value="TeleAI/TeleSpeechASR">TeleAI/TeleSpeechASR</MenuItem>
                                                </Select>
                                            </div>
                                            <TextField
                                                size="small"
                                                label="Base URL"
                                                value={state.config.siliconflow_base_url || "https://api.siliconflow.cn/v1"}
                                                onChange={(e) => setConfig("siliconflow_base_url", e.target.value)}
                                            />
                                        </div>
                                    )}

                                    {state.config.recognizer === 5 && (
                                        <div className="p-3.5 liquid-glass-well rounded-xl flex flex-col gap-2.5">
                                            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                                <span className="text-xs apple-text-secondary">{localization.stt_model_label[lang]}</span>
                                                <TextField
                                                    size="small"
                                                    sx={{ width: 220 }}
                                                    value={state.config.glm_stt_model || "glm-asr"}
                                                    onChange={(e) => setConfig("glm_stt_model", e.target.value)}
                                                />
                                            </div>
                                            <p className="text-[11px] apple-text-tertiary">
                                                复用「翻译 API → GLM (智谱)」中的 API Key 与 Base URL，国内直连无需代理。
                                            </p>
                                        </div>
                                    )}

                                    {state.config.recognizer === 6 && (
                                        <div className="p-3.5 liquid-glass-well rounded-xl flex flex-col gap-2.5">
                                            <p className="text-[11px] apple-text-secondary leading-relaxed">
                                                {localization.stt_custom_url_hint[lang]}
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    onClick={() => {
                                                        setConfig("custom_stt_base_url", "http://127.0.0.1:8000/v1");
                                                        setConfig("custom_stt_model", "Systran/faster-whisper-small");
                                                    }}
                                                    sx={{ color: "var(--text-primary)", borderColor: "var(--border-glass-strong)", fontSize: "0.7rem", borderRadius: "8px", textTransform: "none" }}
                                                >
                                                    本地 Faster-Whisper / Speaches (:8000)
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    onClick={() => {
                                                        setConfig("custom_stt_base_url", "http://127.0.0.1:8080/inference");
                                                        setConfig("custom_stt_model", "whisper-1");
                                                    }}
                                                    sx={{ color: "var(--text-primary)", borderColor: "var(--border-glass-strong)", fontSize: "0.7rem", borderRadius: "8px", textTransform: "none" }}
                                                >
                                                    本地 Whisper.cpp (:8080)
                                                </Button>
                                            </div>
                                            <TextField
                                                size="small"
                                                label="Base URL (自动补全 /audio/transcriptions)"
                                                placeholder="http://127.0.0.1:8000/v1"
                                                value={state.config.custom_stt_base_url || ""}
                                                onChange={(e) => setConfig("custom_stt_base_url", e.target.value)}
                                            />
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                <TextField
                                                    size="small"
                                                    label={localization.stt_model_label[lang]}
                                                    placeholder="whisper-1"
                                                    value={state.config.custom_stt_model || "whisper-1"}
                                                    onChange={(e) => setConfig("custom_stt_model", e.target.value)}
                                                />
                                                <TextField
                                                    size="small"
                                                    type="password"
                                                    label="API Key (本地服务可留空)"
                                                    value={state.config.custom_stt_api_key || ""}
                                                    onChange={(e) => setConfig("custom_stt_api_key", e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* AI Semantic Correction */}
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-4">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.ai_semantic_correction?.[lang] ?? "AI 语义修正"}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5">
                                            {localization.ai_semantic_correction_desc?.[lang] ?? "在语音识别后，先由AI修正同音错字与识别偏差，再进行翻译"}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={!!state.config.ai_semantic_correction}
                                        onChange={(val) => setConfig("ai_semantic_correction", val)}
                                    />
                                </div>

                                <div className="border-t apple-divider pt-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                    <span className="text-xs apple-text-secondary">
                                        {localization.ai_corrector_provider?.[lang] ?? "语义修正 AI 提供商"}
                                    </span>
                                    <Select
                                        size="small"
                                        sx={{ minWidth: { xs: 150, sm: 220 }, maxWidth: "100%", fontSize: "0.82rem" }}
                                        value={state.config.ai_semantic_correction_provider || "auto"}
                                        onChange={(e) => setConfig("ai_semantic_correction_provider", e.target.value)}
                                    >
                                        <MenuItem value="auto">{localization.auto_follow_active_or_first?.[lang] ?? "自动 (跟随当前AI翻译或首个可用API)"}</MenuItem>
                                        <MenuItem value="deepseek">DeepSeek</MenuItem>
                                        <MenuItem value="groq">Groq</MenuItem>
                                        <MenuItem value="openai">OpenAI</MenuItem>
                                        <MenuItem value="claude">Claude</MenuItem>
                                        <MenuItem value="kimi">Kimi</MenuItem>
                                        <MenuItem value="glm">GLM</MenuItem>
                                        {(state.config.custom_providers ?? []).map((provider) => (
                                            <MenuItem key={provider.id} value={`custom:${provider.id}`}>
                                                {provider.name || provider.base_url} (Custom)
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </div>
                            </div>

                            {/* Custom VRChat Glossary / Name & Slang Replacements */}
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-3.5">
                                <div>
                                    <p className="text-xs font-semibold apple-text-primary">
                                        {localization.custom_glossary[lang]}
                                    </p>
                                    <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                                        {localization.custom_glossary_desc[lang]}
                                    </p>
                                </div>

                                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                    <TextField
                                        size="small"
                                        fullWidth
                                        placeholder={localization.glossary_source[lang]}
                                        value={glossarySrc}
                                        onChange={(e) => setGlossarySrc(e.target.value)}
                                    />
                                    <span className="text-xs apple-text-tertiary shrink-0">→</span>
                                    <TextField
                                        size="small"
                                        fullWidth
                                        placeholder={localization.glossary_target[lang]}
                                        value={glossaryTgt}
                                        onChange={(e) => setGlossaryTgt(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === "Enter") handleAddGlossary(); }}
                                    />
                                    <Button
                                        size="small"
                                        variant="contained"
                                        disabled={!glossarySrc.trim() || !glossaryTgt.trim()}
                                        onClick={handleAddGlossary}
                                        className="!bg-[var(--accent-blue)] !text-white !font-semibold !rounded-xl !px-4 !h-9 !shrink-0"
                                    >
                                        {localization.glossary_add[lang]}
                                    </Button>
                                </div>

                                {customGlossary.length === 0 ? (
                                    <p className="text-[11px] apple-text-tertiary">
                                        {localization.glossary_empty[lang]}
                                    </p>
                                ) : (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {customGlossary.map((entry) => (
                                            <div
                                                key={entry.source}
                                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full liquid-glass-well border border-[var(--border-glass)] text-xs"
                                            >
                                                <span className="apple-text-secondary">{entry.source}</span>
                                                <span className="apple-text-tertiary">→</span>
                                                <span className="font-semibold apple-text-primary">{entry.target}</span>
                                                <button
                                                    onClick={() => handleRemoveGlossary(entry.source)}
                                                    className="ml-0.5 apple-text-tertiary hover:text-red-400 text-xs font-bold leading-none"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Feature #10: Desktop Multilingual Auto-Detect */}
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-3">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.desktop_auto_detect[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                                            {localization.desktop_auto_detect_desc[lang]}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={!!state.config.desktop_auto_detect}
                                        onChange={(val) => setConfig("desktop_auto_detect", val)}
                                    />
                                </div>
                                {state.config.desktop_auto_detect && state.config.recognizer === 0 && !state.config.groq_api_key && !state.config.siliconflow_api_key && !state.config.openai_api_key && !state.config.glm_api_key && (
                                    <p className="text-[11px] text-amber-400 leading-relaxed">
                                        当前识别引擎为 Microsoft Bing 且未配置任何支持多语识别的 API Key；如需桌面多语自动检测，请配置 Groq / 硅基流动 / OpenAI / 智谱 Key 或切换至 Gemini / 本地 Whisper。
                                    </p>
                                )}
                            </div>

                            {/* Feature #2: Room Language Presets Manager */}
                            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-3.5">
                                <div>
                                    <p className="text-xs font-semibold apple-text-primary">
                                        {localization.language_presets[lang]}
                                    </p>
                                    <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                                        {localization.language_presets_desc[lang]}
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <TextField
                                        size="small"
                                        placeholder={localization.preset_name_placeholder[lang]}
                                        value={presetName}
                                        onChange={(e) => setPresetName(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === "Enter") handleAddPreset(); }}
                                        sx={{ flex: "1 1 130px" }}
                                    />
                                    <Select
                                        size="small"
                                        value={presetSrc}
                                        onChange={(e) => setPresetSrc(e.target.value)}
                                        sx={{ minWidth: 92, fontSize: "0.78rem" }}
                                    >
                                        {langSource.map((item) => (
                                            <MenuItem key={item.code} value={item.code}>{item.name[lang]}</MenuItem>
                                        ))}
                                    </Select>
                                    <span className="text-xs apple-text-tertiary">→</span>
                                    <Select
                                        size="small"
                                        value={presetTgt}
                                        onChange={(e) => setPresetTgt(e.target.value)}
                                        sx={{ minWidth: 92, fontSize: "0.78rem" }}
                                    >
                                        {langTo.map((item) => (
                                            <MenuItem key={item.code} value={item.code}>{item.name[lang]}</MenuItem>
                                        ))}
                                    </Select>
                                    <button
                                        type="button"
                                        onClick={() => setPresetAutoDetect(v => !v)}
                                        className={`h-9 px-2.5 rounded-xl text-[11px] font-medium border transition-all cursor-pointer ${
                                            presetAutoDetect
                                                ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/20 text-[var(--accent-blue)]"
                                                : "border-[var(--border-glass)] liquid-glass-well apple-text-secondary"
                                        }`}
                                    >
                                        {localization.desktop_auto_badge[lang]}
                                    </button>
                                    <Button
                                        size="small"
                                        variant="contained"
                                        disabled={!presetName.trim()}
                                        onClick={handleAddPreset}
                                        className="!bg-[var(--accent-blue)] !text-white !font-semibold !rounded-xl !px-3.5 !h-9"
                                    >
                                        {localization.glossary_add[lang]}
                                    </Button>
                                </div>

                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {languagePresets.map((preset) => (
                                        <div
                                            key={preset.id}
                                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full liquid-glass-well border border-[var(--border-glass)] text-xs"
                                        >
                                            <span className="font-semibold apple-text-primary">{preset.name}</span>
                                            <span className="font-mono text-[10px] apple-text-tertiary">
                                                {preset.source_language}→{preset.target_language}
                                                {preset.desktop_auto_detect ? " / Auto" : ""}
                                            </span>
                                            <button
                                                onClick={() => handleRemovePreset(preset.id)}
                                                className="ml-0.5 apple-text-tertiary hover:text-red-400 text-xs font-bold leading-none"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Page 2: VRChat & OSC Settings */}
                    {page === 2 && (
                        <div className="flex flex-col gap-5 max-w-2xl">
                            <div className="liquid-glass-regular rounded-2xl p-5 flex flex-col gap-4">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.only_send_translation[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5">
                                            {localization.do_not_send_original_tooltip[lang]}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={!!state.config.translation_only}
                                        onChange={(val) => setConfig("translation_only", val)}
                                    />
                                </div>

                                <div className="border-t apple-divider pt-4 flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.disable_kikitan_when_muted[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5">
                                            {localization.disable_kikitan_when_muted_tooltip[lang]}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={!!state.config.disable_when_muted}
                                        onChange={(val) => setConfig("disable_when_muted", val)}
                                    />
                                </div>

                                <div className="border-t apple-divider pt-4 flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.send_to_chatbox_without_waiting[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5">
                                            {localization.send_to_chatbox_without_waiting_tooltip[lang]}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={!!state.config.send_without_waiting_for_finish}
                                        onChange={(val) => setConfig("send_without_waiting_for_finish", val)}
                                    />
                                </div>

                                {/* Feature #8: Chatbox Auto-Split */}
                                <div className="border-t apple-divider pt-4 flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.chatbox_auto_split[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                                            {localization.chatbox_auto_split_desc[lang]}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={state.config.chatbox_auto_split ?? true}
                                        onChange={(val) => setConfig("chatbox_auto_split", val)}
                                    />
                                </div>

                                <div className="border-t apple-divider pt-4 flex flex-col gap-3.5">
                                    <div className="flex items-center justify-between gap-4">
                                        <div>
                                            <p className="text-xs font-semibold apple-text-primary">
                                                {localization.desktop_overlay_enabled[lang]}
                                            </p>
                                            <p className="text-[11px] apple-text-secondary mt-0.5">
                                                {localization.desktop_overlay_enabled_desc[lang]}
                                            </p>
                                        </div>
                                        <AppleSwitch
                                            checked={state.config.desktop_overlay_enabled ?? true}
                                            onChange={(val) => setConfig("desktop_overlay_enabled", val)}
                                        />
                                    </div>

                                    {(state.config.desktop_overlay_enabled ?? true) && (
                                        <div className="p-3.5 liquid-glass-well rounded-xl flex flex-col gap-3">
                                            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                                <span className="text-xs apple-text-secondary">
                                                    {localization.overlay_position[lang]}
                                                </span>
                                                <Select
                                                    size="small"
                                                    sx={{ minWidth: 160, fontSize: "0.82rem" }}
                                                    value={state.config.overlay_position ?? 0}
                                                    onChange={(e) => setConfig("overlay_position", Number(e.target.value))}
                                                >
                                                    <MenuItem value={0}>{localization.overlay_pos_bottom_center[lang]}</MenuItem>
                                                    <MenuItem value={1}>{localization.overlay_pos_bottom_left[lang]}</MenuItem>
                                                    <MenuItem value={2}>{localization.overlay_pos_bottom_right[lang]}</MenuItem>
                                                    <MenuItem value={3}>{localization.overlay_pos_top_center[lang]}</MenuItem>
                                                    <MenuItem value={4}>{localization.overlay_pos_top_left[lang]}</MenuItem>
                                                    <MenuItem value={5}>{localization.overlay_pos_top_right[lang]}</MenuItem>
                                                </Select>
                                            </div>

                                            <div className="flex items-center justify-between gap-4">
                                                <span className="text-xs apple-text-secondary shrink-0">
                                                    {localization.overlay_scale[lang]}
                                                </span>
                                                <div className="flex items-center gap-3 flex-1 max-w-[240px]">
                                                    <input
                                                        type="range"
                                                        min={75}
                                                        max={150}
                                                        step={5}
                                                        value={state.config.overlay_scale ?? 100}
                                                        onChange={(e) => setConfig("overlay_scale", Number(e.target.value))}
                                                        className="flex-1 accent-[var(--accent-blue)] cursor-pointer"
                                                    />
                                                    <span className="font-mono text-xs font-semibold apple-text-primary w-10 text-right">
                                                        {state.config.overlay_scale ?? 100}%
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 pt-0.5">
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    onClick={() => overlayAction("preview")}
                                                    className="!bg-[var(--accent-blue)] !text-white !font-semibold !rounded-lg !text-xs !px-3.5"
                                                >
                                                    {localization.overlay_preview[lang]}
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    onClick={() => overlayAction("clear")}
                                                    sx={{ color: "var(--text-primary)", borderColor: "var(--border-glass-strong)", fontSize: "0.75rem", borderRadius: "8px", textTransform: "none" }}
                                                >
                                                    {localization.overlay_clear[lang]}
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="border-t apple-divider pt-4 flex items-center justify-between gap-4">
                                    <span className="text-xs font-semibold apple-text-primary">
                                        {localization.chatbox_update_speed[lang]}
                                    </span>
                                    <Select
                                        size="small"
                                        sx={{ minWidth: 150, fontSize: "0.82rem" }}
                                        value={state.config.chatbox_wait_per_char_ms}
                                        onChange={(e) => setConfig("chatbox_wait_per_char_ms", e.target.value)}
                                    >
                                        <MenuItem value={60}>{localization.slow[lang]}</MenuItem>
                                        <MenuItem value={30}>{localization.medium[lang]}</MenuItem>
                                        <MenuItem value={15}>{localization.fast[lang]}</MenuItem>
                                    </Select>
                                </div>
                            </div>

                            {/* OSC Endpoints & SlimeVR Dual Dispatch */}
                            <div className="liquid-glass-regular rounded-2xl p-5 flex flex-col gap-4">
                                <p className="text-xs font-semibold apple-text-primary">
                                    {localization.osc_address[lang]} / {localization.osc_port[lang]}
                                </p>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[11px] apple-text-secondary mb-1 block">
                                            {localization.osc_address[lang]}
                                        </label>
                                        <div className="flex items-center gap-1.5">
                                            <TextField
                                                size="small"
                                                fullWidth
                                                value={state.config.osc_address || "127.0.0.1"}
                                                onChange={(e) => setConfig("osc_address", e.target.value)}
                                            />
                                            <IconButton
                                                disabled={!state.config.osc_address || state.config.osc_address === "127.0.0.1"}
                                                onClick={() => setConfig("osc_address", "127.0.0.1")}
                                                size="small"
                                                sx={{ color: "var(--text-primary)", border: "1px solid var(--border-glass)", borderRadius: "10px", p: 0.8 }}
                                            >
                                                <HistoryIcon fontSize="small" />
                                            </IconButton>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[11px] apple-text-secondary mb-1 block">
                                            {localization.osc_port[lang]}
                                        </label>
                                        <div className="flex items-center gap-1.5">
                                            <TextField
                                                size="small"
                                                type="number"
                                                fullWidth
                                                value={state.config.osc_port || 9000}
                                                onChange={(e) => setConfig("osc_port", parseInt(e.target.value) || 9000)}
                                            />
                                            <IconButton
                                                disabled={state.config.osc_port === 9000}
                                                onClick={() => setConfig("osc_port", 9000)}
                                                size="small"
                                                sx={{ color: "var(--text-primary)", border: "1px solid var(--border-glass)", borderRadius: "10px", p: 0.8 }}
                                            >
                                                <HistoryIcon fontSize="small" />
                                            </IconButton>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4 liquid-glass-well rounded-xl flex flex-col gap-3">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <p className="text-xs font-semibold apple-text-primary">
                                                {localization.osc_secondary_port[lang]}
                                            </p>
                                            <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                                                {localization.osc_slimevr_tip[lang]}
                                            </p>
                                        </div>
                                        <AppleSwitch
                                            checked={!!state.config.osc_enable_dual_dispatch}
                                            onChange={(val) => setConfig("osc_enable_dual_dispatch", val)}
                                        />
                                    </div>

                                    <div className="flex items-center gap-2.5 pt-1">
                                        <TextField
                                            size="small"
                                            type="number"
                                            placeholder="9002"
                                            value={state.config.osc_secondary_port || ""}
                                            onChange={(e) => setConfig("osc_secondary_port", parseInt(e.target.value) || 0)}
                                            sx={{ width: 120 }}
                                        />
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            onClick={() => {
                                                setConfig("osc_secondary_port", 9002);
                                                setConfig("osc_enable_dual_dispatch", true);
                                            }}
                                            sx={{
                                                color: "var(--text-primary)",
                                                borderColor: "var(--border-glass-strong)",
                                                fontSize: "0.75rem",
                                                py: 0.6,
                                                px: 2,
                                            }}
                                        >
                                            SlimeVR 9002 一键配置
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Feature #5: Foreign Language TTS -> Virtual Mic & Local Monitor */}
                            <div className="liquid-glass-regular rounded-2xl p-5 flex flex-col gap-4">
                                <div className="flex items-center justify-between gap-4">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold apple-text-primary">
                                            {localization.tts_section_title[lang]}
                                        </p>
                                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                                            {localization.tts_section_desc[lang]}
                                        </p>
                                    </div>
                                    <AppleSwitch
                                        checked={!!state.config.tts_enabled}
                                        onChange={(val) => setConfig("tts_enabled", val)}
                                    />
                                </div>

                                <div className="border-t apple-divider pt-4 flex flex-col gap-3.5">
                                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                        <span className="text-xs apple-text-secondary">{localization.tts_provider_label[lang]}</span>
                                        <Select
                                            size="small"
                                            sx={{ minWidth: 210, fontSize: "0.8rem" }}
                                            value={state.config.tts_provider || "edge"}
                                            onChange={(e) => setConfig("tts_provider", e.target.value)}
                                        >
                                            <MenuItem value="edge">Microsoft Edge-TTS (免费免 Key)</MenuItem>
                                            <MenuItem value="openai">OpenAI 兼容 TTS (/audio/speech)</MenuItem>
                                        </Select>
                                    </div>

                                    {(state.config.tts_provider || "edge") === "edge" ? (
                                        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                            <span className="text-xs apple-text-secondary">{localization.tts_voice_label[lang]}</span>
                                            <Select
                                                size="small"
                                                sx={{ minWidth: 240, maxWidth: "100%", fontSize: "0.78rem" }}
                                                value={state.config.tts_voice || "auto"}
                                                onChange={(e) => setConfig("tts_voice", e.target.value)}
                                            >
                                                {edgeTtsVoices.map((v) => (
                                                    <MenuItem key={v.value} value={v.value} sx={{ fontSize: "0.78rem" }}>
                                                        {v.label}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-[11px] apple-text-secondary mb-1 block">OpenAI TTS Model</label>
                                                <TextField
                                                    size="small"
                                                    fullWidth
                                                    value={state.config.tts_openai_model || "tts-1"}
                                                    onChange={(e) => setConfig("tts_openai_model", e.target.value)}
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[11px] apple-text-secondary mb-1 block">OpenAI Voice</label>
                                                <Select
                                                    size="small"
                                                    fullWidth
                                                    sx={{ fontSize: "0.8rem" }}
                                                    value={state.config.tts_openai_voice || "nova"}
                                                    onChange={(e) => setConfig("tts_openai_voice", e.target.value)}
                                                >
                                                    {["alloy", "nova", "shimmer", "echo", "onyx", "fable"].map((v) => (
                                                        <MenuItem key={v} value={v}>{v}</MenuItem>
                                                    ))}
                                                </Select>
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                        <span className="text-xs apple-text-secondary">{localization.tts_output_device[lang]}</span>
                                        <div className="flex items-center gap-2 min-w-0">
                                            <Select
                                                size="small"
                                                sx={{ minWidth: 210, maxWidth: 280, fontSize: "0.78rem" }}
                                                value={state.config.tts_output_device || ""}
                                                onChange={(e) => setConfig("tts_output_device", e.target.value)}
                                            >
                                                <MenuItem value="">{localization.tts_system_default[lang]}</MenuItem>
                                                {outputDevices.map((dev) => (
                                                    <MenuItem key={dev.name} value={dev.name} sx={{ fontSize: "0.78rem" }}>
                                                        {dev.is_virtual ? `[${localization.tts_virtual_tag[lang]}] ` : ""}
                                                        {dev.name}
                                                        {dev.default ? ` (${localization.default[lang]})` : ""}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                onClick={() => requestTtsAction("refresh_devices")}
                                                sx={{ color: "var(--text-primary)", borderColor: "var(--border-glass-strong)", fontSize: "0.72rem", borderRadius: "10px", textTransform: "none", minWidth: 0, px: 1.5 }}
                                            >
                                                {localization.tts_refresh_devices[lang]}
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                                        <div className="flex flex-col gap-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="apple-text-secondary">{localization.tts_rate_label[lang]}</span>
                                                <span className="font-mono apple-text-primary">
                                                    {(state.config.tts_rate ?? 0) >= 0 ? `+${state.config.tts_rate ?? 0}%` : `${state.config.tts_rate ?? 0}%`}
                                                </span>
                                            </div>
                                            <input
                                                type="range"
                                                min={-50}
                                                max={50}
                                                step={5}
                                                value={state.config.tts_rate ?? 0}
                                                onChange={(e) => setConfig("tts_rate", parseInt(e.target.value, 10))}
                                                className="apple-slider"
                                            />
                                        </div>

                                        <div className="flex flex-col gap-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="apple-text-secondary">{localization.tts_volume_label[lang]}</span>
                                                <span className="font-mono apple-text-primary">{state.config.tts_volume ?? 100}%</span>
                                            </div>
                                            <input
                                                type="range"
                                                min={0}
                                                max={150}
                                                step={5}
                                                value={state.config.tts_volume ?? 100}
                                                onChange={(e) => setConfig("tts_volume", parseInt(e.target.value, 10))}
                                                className="apple-slider"
                                            />
                                        </div>
                                    </div>

                                    {/* Built-in Mic Passthrough Mixer (No VoiceMeeter) */}
                                    <div className="p-3.5 liquid-glass-well rounded-xl flex flex-col gap-3">
                                        <div>
                                            <p className="text-xs font-medium apple-text-primary">{localization.tts_passthrough_title[lang]}</p>
                                            <p className="text-[11px] apple-text-tertiary mt-0.5 leading-relaxed">{localization.tts_passthrough_desc[lang]}</p>
                                        </div>
                                        <Select
                                            size="small"
                                            fullWidth
                                            sx={{ fontSize: "0.78rem" }}
                                            value={state.config.tts_passthrough_mode ?? 0}
                                            onChange={(e) => setConfig("tts_passthrough_mode", Number(e.target.value))}
                                        >
                                            <MenuItem value={0} sx={{ fontSize: "0.78rem" }}>{localization.tts_passthrough_off[lang]}</MenuItem>
                                            <MenuItem value={1} sx={{ fontSize: "0.78rem" }}>{localization.tts_passthrough_duck[lang]}</MenuItem>
                                            <MenuItem value={2} sx={{ fontSize: "0.78rem" }}>{localization.tts_passthrough_mix[lang]}</MenuItem>
                                        </Select>
                                        {(state.config.tts_passthrough_mode ?? 0) > 0 && (
                                            <div className="flex items-center justify-between gap-3 pt-0.5">
                                                <span className="text-xs apple-text-secondary">{localization.tts_passthrough_volume[lang]}</span>
                                                <div className="flex items-center gap-2 w-48">
                                                    <input
                                                        type="range"
                                                        min={0}
                                                        max={150}
                                                        step={5}
                                                        value={state.config.tts_passthrough_volume ?? 100}
                                                        onChange={(e) => setConfig("tts_passthrough_volume", parseInt(e.target.value, 10))}
                                                        className="apple-slider flex-1"
                                                    />
                                                    <span className="text-xs font-mono apple-text-primary w-10 text-right">
                                                        {state.config.tts_passthrough_volume ?? 100}%
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* VRChat OSC Auto-Open Mic (/input/Voice) */}
                                    <div className="p-3.5 liquid-glass-well rounded-xl flex flex-col gap-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <p className="text-xs font-medium apple-text-primary">{localization.tts_auto_open_mic_title[lang]}</p>
                                                <p className="text-[11px] apple-text-tertiary mt-0.5 leading-relaxed">{localization.tts_auto_open_mic_desc[lang]}</p>
                                            </div>
                                            <AppleSwitch
                                                checked={!!state.config.tts_auto_open_mic}
                                                onChange={(val) => setConfig("tts_auto_open_mic", val)}
                                            />
                                        </div>
                                        {state.config.tts_auto_open_mic && (
                                            <Select
                                                size="small"
                                                fullWidth
                                                sx={{ fontSize: "0.78rem" }}
                                                value={state.config.tts_osc_voice_mode || "toggle"}
                                                onChange={(e) => setConfig("tts_osc_voice_mode", e.target.value)}
                                            >
                                                <MenuItem value="toggle" sx={{ fontSize: "0.78rem" }}>{localization.tts_osc_mode_toggle[lang]}</MenuItem>
                                                <MenuItem value="hold" sx={{ fontSize: "0.78rem" }}>{localization.tts_osc_mode_hold[lang]}</MenuItem>
                                            </Select>
                                        )}
                                    </div>

                                    {/* Local Monitor Sub-Box */}
                                    <div className="p-3.5 liquid-glass-well rounded-xl flex flex-col gap-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <p className="text-xs font-medium apple-text-primary">{localization.tts_monitor_label[lang]}</p>
                                                <p className="text-[11px] apple-text-tertiary mt-0.5">{localization.tts_monitor_desc[lang]}</p>
                                            </div>
                                            <AppleSwitch
                                                checked={!!state.config.tts_monitor_enabled}
                                                onChange={(val) => setConfig("tts_monitor_enabled", val)}
                                            />
                                        </div>

                                        {state.config.tts_monitor_enabled && (
                                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                                <Select
                                                    size="small"
                                                    sx={{ minWidth: 200, maxWidth: 260, fontSize: "0.78rem" }}
                                                    value={state.config.tts_monitor_device || ""}
                                                    onChange={(e) => setConfig("tts_monitor_device", e.target.value)}
                                                >
                                                    <MenuItem value="">{localization.tts_system_default[lang]}</MenuItem>
                                                    {outputDevices.map((dev) => (
                                                        <MenuItem key={dev.name} value={dev.name} sx={{ fontSize: "0.78rem" }}>
                                                            {dev.name}
                                                            {dev.default ? ` (${localization.default[lang]})` : ""}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                                <div className="flex items-center gap-2 w-40">
                                                    <input
                                                        type="range"
                                                        min={0}
                                                        max={150}
                                                        step={5}
                                                        value={state.config.tts_monitor_volume ?? 65}
                                                        onChange={(e) => setConfig("tts_monitor_volume", parseInt(e.target.value, 10))}
                                                        className="apple-slider flex-1"
                                                    />
                                                    <span className="text-xs font-mono apple-text-primary w-10 text-right">
                                                        {state.config.tts_monitor_volume ?? 65}%
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <Button
                                            size="small"
                                            variant="contained"
                                            disabled={ttsTesting}
                                            onClick={handleTestTts}
                                            startIcon={<VolumeUpIcon sx={{ fontSize: 15 }} />}
                                            className="!bg-[var(--accent-blue)] !text-white !font-semibold !rounded-lg !text-xs !px-3.5"
                                        >
                                            {ttsTesting ? "..." : localization.tts_test_btn[lang]}
                                        </Button>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            onClick={() => requestTtsAction("stop")}
                                            startIcon={<StopIcon sx={{ fontSize: 15 }} />}
                                            sx={{ color: "var(--text-primary)", borderColor: "var(--border-glass-strong)", fontSize: "0.75rem", borderRadius: "8px", textTransform: "none" }}
                                        >
                                            {localization.tts_stop_btn[lang]}
                                        </Button>
                                        {ttsStatusMsg && (
                                            <span className="text-[11px] apple-text-secondary ml-1">{ttsStatusMsg}</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Page 3: Translation API */}
                    {page === 3 && <ApiSettings state={state} />}

                    {/* Page 4: Proxy & Advanced Diagnostics */}
                    {page === 4 && (
                        <div className="flex flex-col gap-5 max-w-3xl">
                            <ProxySettings state={state} />

                            <div className="liquid-glass-regular rounded-2xl p-5 flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-semibold apple-text-primary">
                                        {localization.enable_user_data[lang]}
                                    </p>
                                    <p className="text-[11px] apple-text-secondary mt-0.5">
                                        Broadcast recognition & translation telemetry over UDP port 7272
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Button
                                        variant="outlined"
                                        size="small"
                                        sx={{
                                            color: "var(--text-primary)",
                                            borderColor: "var(--border-glass-strong)",
                                            fontSize: "0.75rem",
                                        }}
                                        onClick={() => openURL("LOGFILES")}
                                    >
                                        {localization.open_logs[lang]}
                                    </Button>
                                    <AppleSwitch
                                        checked={!!state.config.send_user_data}
                                        onChange={(val) => setConfig("send_user_data", val)}
                                    />
                                </div>
                            </div>
                            <div className="liquid-glass-regular rounded-2xl p-5 flex items-center justify-between gap-4">
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold apple-text-primary">
                                        {localization.software_update[lang]}
                                    </p>
                                    <p className="text-[11px] apple-text-secondary mt-0.5">
                                        {localization.current_version_label[lang].replace("{version}", state.app_version)}
                                    </p>
                                    {updateCheckMsg && (
                                        <p className={`text-[11px] mt-1 break-words ${
                                            updateCheckTone === "error"
                                                ? "text-red-400"
                                                : updateCheckTone === "success"
                                                    ? "text-emerald-400"
                                                    : "apple-text-secondary"
                                        }`}>
                                            {updateCheckMsg}
                                        </p>
                                    )}
                                </div>
                                <Button
                                    variant="contained"
                                    size="small"
                                    disabled={checkingUpdate}
                                    onClick={handleCheckUpdate}
                                    className="!bg-[var(--accent-blue)] !text-white !font-semibold !rounded-lg !text-xs !px-3.5 shrink-0"
                                    startIcon={<RefreshIcon sx={{ fontSize: 15 }} className={checkingUpdate ? "animate-spin" : ""} />}
                                >
                                    {checkingUpdate
                                        ? localization.checking_update[lang]
                                        : localization.check_for_updates[lang]}
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Page 5: Global Hotkeys & Push-to-Talk */}
                    {page === 5 && <HotkeySettings state={state} />}
                </div>
            </div>
        </div>
    );
}
