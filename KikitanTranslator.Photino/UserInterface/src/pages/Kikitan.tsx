import * as React from "react";
import { Select, MenuItem, Tooltip, CircularProgress, ButtonBase } from "@mui/material";
import {
    PlayArrow as PlayArrowIcon,
    Stop as StopIcon,
    Close as CloseIcon,
    MicNone as MicIcon,
    MicOff as MicOffIcon,
    Translate as TranslateIcon,
    SwapHoriz as SwapHorizIcon,
    AutoAwesome as AutoAwesomeIcon,
    Headphones as HeadphonesIcon,
    ArrowUpward as SendIcon,
    ContentCopy as ContentCopyIcon,
    Check as CheckIcon,
    GraphicEq as GraphicEqIcon,
    Bolt as BoltIcon,
    Add as AddIcon,
    VolumeUp as VolumeUpIcon,
    ForumOutlined as ChatboxIcon,
    Keyboard as KeyboardIcon,
    LayersClear as LayersClearIcon,
    Tune as TuneIcon,
} from "@mui/icons-material";
import { AnimatePresence, motion } from "framer-motion";

import { app_state, langSource, langTo } from "../util/constants";
import { localization } from "../util/localization";
import {
    applyPreset,
    controlKikitan,
    manualTranslate,
    overlayAction,
    setConfig,
} from "../util/photino.ts";
import {
    AudioWaveBars,
    MD3_EMPHASIZED_EASE,
    MD3_SPRING_FAST,
    MD3_SPRING_SPATIAL,
    Md3Slider,
    MicLevelBar,
    SegmentedControl,
} from "../components/UiPrimitives";
import type { SettingsPaneId } from "./Settings";
import { formatModelDisplayName } from "../components/ChatGptSubscriptionCard";
import { CodexBoltIcon } from "../components/CodexReasoningSlider";

const STT_NAMES: Record<number, string> = {
    0: "Bing",
    1: "Groq Whisper",
    2: "Gemini Live",
    3: "OpenAI STT",
    4: "SiliconFlow",
    5: "GLM-ASR",
    6: "Custom STT",
};

const TRANSLATOR_NAMES: Record<number, string> = {
    0: "Google",
    1: "Groq",
    2: "Gemini",
    3: "OpenAI",
    4: "Claude",
    5: "DeepSeek",
    6: "Kimi",
    7: "GLM",
    8: "ChatGPT 订阅",
};

type WorkspaceProps = {
    state: app_state;
    detection: string;
    translation: string;
    detecting: boolean;
    micLevel?: number;
    latencyMs?: number;
    onOpenSettingsPane?: (pane: SettingsPaneId) => void;
};

export default function Kikitan({
    state,
    detection,
    translation,
    detecting,
    micLevel = 0,
    latencyMs = 0,
    onOpenSettingsPane,
}: WorkspaceProps) {
    const [showQuickPhrases, setShowQuickPhrases] = React.useState(false);
    const [newPhrase, setNewPhrase] = React.useState("");
    const [textInputValue, setTextInputValue] = React.useState("");
    const [copied, setCopied] = React.useState(false);
    const [swapTurns, setSwapTurns] = React.useState(0);

    const lang = state.config.language;
    const isRunning = state.status === 2;
    const isBusy = state.status === 1;
    const quickPhrases = state.config.quick_phrases ?? [];
    const languagePresets = state.config.language_presets ?? [];
    const pttEnabled = !!state.config.hotkeys?.ptt_enabled;
    const pttKey = state.config.hotkeys?.ptt_key || "V";
    const noiseGate = state.config.mic_noise_gate ?? 22;

    const sttLabel = STT_NAMES[state.config.recognizer] ?? "STT";
    const translatorLabel = React.useMemo(() => {
        if (state.config.translator === 8) {
            const slug = state.config.chatgpt_sub_model || "gpt-6.3-astra";
            const liveMatch = (state.chatgpt_sub_models ?? []).find(
                (m) => m.slug.toLowerCase() === slug.toLowerCase()
            );
            return liveMatch?.display_name || formatModelDisplayName(slug);
        }
        if (state.config.translator >= 1000) {
            const custom = (state.config.custom_providers ?? [])[state.config.translator - 1000];
            return custom?.name || custom?.base_url || "Custom API";
        }
        return TRANSLATOR_NAMES[state.config.translator] ?? "Translator";
    }, [
        state.config.translator,
        state.config.custom_providers,
        state.config.chatgpt_sub_model,
        state.chatgpt_sub_models,
    ]);

    const handleSendManual = () => {
        if (!textInputValue.trim()) return;
        manualTranslate(textInputValue.trim());
        setTextInputValue("");
    };

    const handleCopy = (text: string) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
    };

    const handleAddQuickPhrase = () => {
        const clean = newPhrase.trim();
        if (!clean) return;
        if (!quickPhrases.includes(clean)) {
            setConfig("quick_phrases", [...quickPhrases, clean]);
        }
        setNewPhrase("");
    };

    const handleRemoveQuickPhrase = (phrase: string) => {
        setConfig("quick_phrases", quickPhrases.filter((p) => p !== phrase));
    };

    const handleSwapLanguages = () => {
        const prev = state.config.source_language;
        setSwapTurns((t) => t + 1);
        setConfig("source_language", state.config.target_language);
        setConfig("target_language", prev);
    };

    const compactSelectSx = {
        height: 32,
        minWidth: 90,
        maxWidth: 165,
        fontSize: "0.8rem",
        fontWeight: 600,
        "& .MuiSelect-select": { py: "4px", px: "10px" },
    };

    const routeToggles = [
        {
            key: "chatbox",
            label: "聊天框",
            title: "将译文通过 OSC 发送至 VRChat 头顶聊天框（即时切换，不中断监听）",
            active: !!state.config.send_to_chatbox,
            activeBg: "var(--md-sys-color-primary-container)",
            activeFg: "var(--md-sys-color-on-primary-container)",
            icon: <ChatboxIcon sx={{ fontSize: 15 }} />,
            onClick: () => setConfig("send_to_chatbox", !state.config.send_to_chatbox),
            disabled: false,
        },
        {
            key: "mute_guard",
            label: "闭麦暂停",
            title: "VRChat 内闭麦时暂停向聊天框/TTS 发送，防止日常对话泄露",
            active: state.config.disable_when_muted ?? true,
            activeBg: "var(--md-sys-color-secondary-container)",
            activeFg: "var(--md-sys-color-on-secondary-container)",
            icon: <MicOffIcon sx={{ fontSize: 15 }} />,
            onClick: () => setConfig("disable_when_muted", !(state.config.disable_when_muted ?? true)),
            disabled: false,
        },
        {
            key: "desktop",
            label: "桌面听译",
            title: localization.enable_desktop_capture[lang],
            active: !!state.config.desktop_translation,
            activeBg: "var(--md-sys-color-tertiary-container)",
            activeFg: "var(--md-sys-color-on-tertiary-container)",
            icon: <HeadphonesIcon sx={{ fontSize: 15 }} />,
            onClick: () => setConfig("desktop_translation", !state.config.desktop_translation),
            disabled: state.is_linux,
        },
        {
            key: "tts",
            label: "外语声传",
            title: localization.tts_section_title[lang],
            active: !!state.config.tts_enabled,
            activeBg: "var(--status-green-container)",
            activeFg: "var(--status-on-green-container)",
            icon: <VolumeUpIcon sx={{ fontSize: 15 }} />,
            onClick: () => setConfig("tts_enabled", !state.config.tts_enabled),
            disabled: state.is_linux,
        },
    ];

    return (
        <div className="flex flex-col flex-1 h-full min-h-0 w-full px-4 py-3 gap-3 select-none overflow-hidden">
            {/* ==============================================================
                ZONE 1: Session Master Control Strip (Start/Stop + Presets + Pipeline)
               ============================================================== */}
            <div className="flex items-center justify-between gap-2.5 shrink-0 min-w-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                    {/* Single Primary Master Start / Stop Pill */}
                    <motion.div
                        animate={{ borderRadius: isRunning ? 14 : 9999 }}
                        whileTap={isBusy ? undefined : { scale: 0.96 }}
                        transition={MD3_SPRING_SPATIAL}
                        style={{
                            overflow: "hidden",
                            flexShrink: 0,
                            boxShadow: "var(--md-sys-elevation-1)",
                            backgroundColor: isRunning
                                ? "var(--md-sys-color-error-container)"
                                : "var(--md-sys-color-primary)",
                            color: isRunning
                                ? "var(--md-sys-color-on-error-container)"
                                : "var(--md-sys-color-on-primary)",
                        }}
                    >
                        <ButtonBase
                            disabled={isBusy}
                            onClick={() => controlKikitan(state.status === 0)}
                            sx={{
                                height: 38,
                                px: 2.2,
                                fontSize: "0.82rem",
                                fontWeight: 600,
                                gap: 0.9,
                                whiteSpace: "nowrap",
                            }}
                        >
                            {isBusy ? (
                                <CircularProgress size={15} sx={{ color: "currentColor" }} />
                            ) : isRunning ? (
                                <>
                                    <StopIcon sx={{ fontSize: 18 }} />
                                    <span>{localization.stop_listening?.[lang] ?? "停止翻译"}</span>
                                </>
                            ) : (
                                <>
                                    <PlayArrowIcon sx={{ fontSize: 19 }} />
                                    <span>{localization.start_listening?.[lang] ?? "开始翻译"}</span>
                                </>
                            )}
                        </ButtonBase>
                    </motion.div>

                    <span
                        className="h-5 w-[1px] shrink-0 hidden sm:block"
                        style={{ backgroundColor: "var(--md-sys-color-outline-variant)" }}
                    />

                    {/* Room Language Presets */}
                    <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5">
                        {languagePresets.map((preset) => {
                            const isActive =
                                state.config.active_preset_id === preset.id &&
                                state.config.source_language === preset.source_language &&
                                state.config.target_language === preset.target_language &&
                                !!state.config.desktop_auto_detect === !!preset.desktop_auto_detect;
                            return (
                                <ButtonBase
                                    key={preset.id}
                                    onClick={() => applyPreset(preset.id)}
                                    sx={{
                                        height: 32,
                                        px: 1.4,
                                        borderRadius: "10px",
                                        fontSize: "0.76rem",
                                        fontWeight: isActive ? 600 : 500,
                                        whiteSpace: "nowrap",
                                        flexShrink: 0,
                                        gap: 0.6,
                                        border: "1px solid",
                                        borderColor: isActive
                                            ? "transparent"
                                            : "var(--md-sys-color-outline-variant)",
                                        backgroundColor: isActive
                                            ? "var(--md-sys-color-secondary-container)"
                                            : "var(--md-sys-color-surface-container-low)",
                                        color: isActive
                                            ? "var(--md-sys-color-on-secondary-container)"
                                            : "var(--md-sys-color-on-surface-variant)",
                                        transition: "all 180ms cubic-bezier(0.2, 0, 0, 1)",
                                    }}
                                >
                                    {isActive && <CheckIcon sx={{ fontSize: 14 }} />}
                                    <span>{preset.name}</span>
                                </ButtonBase>
                            );
                        })}

                        {pttEnabled && (
                            <span
                                className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-[10px] text-[11.5px] font-medium whitespace-nowrap shrink-0 ${
                                    state.ptt_active ? "md3-chip-green font-semibold" : "md3-chip-neutral"
                                }`}
                            >
                                <KeyboardIcon sx={{ fontSize: 14 }} />
                                <span>{state.ptt_active ? "PTT 开麦" : `PTT (${pttKey})`}</span>
                            </span>
                        )}
                    </div>
                </div>

                {/* Right: Active Pipeline Shortcut + Mode Switch */}
                <div className="flex items-center gap-2 shrink-0">
                    {onOpenSettingsPane && (
                        <span className="hidden min-[880px]:inline-flex">
                            <Tooltip
                                title={
                                    state.config.translator === 8
                                        ? "点击管理 ChatGPT 订阅模型、思考深度、2x 加速与额度用量"
                                        : "点击快速切换语音识别引擎或翻译大模型"
                                }
                            >
                                <ButtonBase
                                    onClick={() =>
                                        onOpenSettingsPane(state.config.translator === 8 ? "api" : "engines")
                                    }
                                    sx={{
                                        height: 32,
                                        px: 1.4,
                                        borderRadius: "9999px",
                                        fontSize: "0.74rem",
                                        fontWeight: 500,
                                        gap: 0.7,
                                        border: "1px solid var(--md-sys-color-outline-variant)",
                                        backgroundColor: "var(--md-sys-color-surface-container-low)",
                                        color: "var(--md-sys-color-on-surface-variant)",
                                        "&:hover": {
                                            borderColor: "var(--md-sys-color-primary)",
                                            color: "var(--md-sys-color-on-surface)",
                                        },
                                    }}
                                >
                                    <TuneIcon sx={{ fontSize: 14 }} />
                                    <span className="truncate max-w-[165px]">
                                        {sttLabel} → {translatorLabel}
                                    </span>
                                    {state.config.translator === 8 && state.config.chatgpt_sub_fast_mode && (
                                        <span
                                            className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full font-mono text-[10px] font-bold"
                                            style={{
                                                backgroundColor: "var(--codex-electric-soft)",
                                                color: "var(--codex-electric)",
                                                border: "1px solid var(--codex-electric-border)",
                                            }}
                                        >
                                            <CodexBoltIcon active size={11} />
                                            <span>2x</span>
                                        </span>
                                    )}
                                    {state.config.translator === 8 &&
                                        state.chatgpt_sub_usage?.ok &&
                                        typeof state.chatgpt_sub_usage.primary_used_percent === "number" && (
                                            <span
                                                className="font-mono text-[10px] font-semibold px-1.5 py-0.2 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        state.chatgpt_sub_usage.primary_used_percent >= 90
                                                            ? "var(--md-sys-color-error-container)"
                                                            : "var(--md-sys-color-secondary-container)",
                                                    color:
                                                        state.chatgpt_sub_usage.primary_used_percent >= 90
                                                            ? "var(--md-sys-color-on-error-container)"
                                                            : "var(--md-sys-color-on-secondary-container)",
                                                }}
                                            >
                                                剩{Math.max(0, 100 - Math.round(state.chatgpt_sub_usage.primary_used_percent))}%
                                            </span>
                                        )}
                                </ButtonBase>
                            </Tooltip>
                        </span>
                    )}

                    <SegmentedControl
                        size="sm"
                        value={state.config.speech_to_text_only ? "stt" : "translate"}
                        onChange={(val) => setConfig("speech_to_text_only", val === "stt")}
                        options={[
                            {
                                value: "translate",
                                label: localization.vr_mode_normal[lang] ?? "语音翻译",
                                icon: <TranslateIcon sx={{ fontSize: 14 }} />,
                            },
                            {
                                value: "stt",
                                label: localization.vr_mode_stt_only[lang] ?? "仅转文字",
                                icon: <GraphicEqIcon sx={{ fontSize: 14 }} />,
                            },
                        ]}
                    />
                </div>
            </div>

            {/* ==============================================================
                ZONE 2: Live Dual-Column Translation Stage + Inline Send Strip
               ============================================================== */}
            <div className="flex flex-col flex-1 min-h-0 gap-2.5">
                <div
                    data-telemetry="stage-grid"
                    className="grid grid-cols-[minmax(0,1fr),auto,minmax(0,1fr)] gap-2.5 items-stretch flex-1 min-h-0 min-w-0"
                >
                    {/* Left Card: Source Speech */}
                    <section
                        className="md3-card-filled px-4 py-3 flex flex-col justify-between min-h-0 min-w-0 border transition-colors"
                        style={{
                            borderColor:
                                isRunning && detecting
                                    ? "var(--md-sys-color-primary)"
                                    : "var(--md-sys-color-outline-variant)",
                        }}
                    >
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-hairline shrink-0 min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <span
                                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                                    style={{
                                        backgroundColor: isRunning
                                            ? "var(--md-sys-color-primary-container)"
                                            : "var(--md-sys-color-surface-container-highest)",
                                        color: isRunning
                                            ? "var(--md-sys-color-on-primary-container)"
                                            : "var(--md-sys-color-on-surface-variant)",
                                    }}
                                >
                                    <MicIcon sx={{ fontSize: 16 }} />
                                </span>
                                <Select
                                    size="small"
                                    sx={compactSelectSx}
                                    value={state.config.source_language}
                                    onChange={(e) => setConfig("source_language", e.target.value)}
                                >
                                    {langSource.map((element) => (
                                        <MenuItem key={element.code} value={element.code}>
                                            {element.name[lang]}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </div>

                            <Tooltip title={localization.ai_semantic_correction_desc?.[lang] ?? "语音识别后由 AI 修正错字再翻译"}>
                                <ButtonBase
                                    onClick={() => setConfig("ai_semantic_correction", !state.config.ai_semantic_correction)}
                                    sx={{
                                        height: 28,
                                        px: 1.3,
                                        borderRadius: "9999px",
                                        fontSize: "0.73rem",
                                        fontWeight: state.config.ai_semantic_correction ? 600 : 500,
                                        gap: 0.5,
                                        whiteSpace: "nowrap",
                                        flexShrink: 0,
                                        backgroundColor: state.config.ai_semantic_correction
                                            ? "var(--md-sys-color-tertiary-container)"
                                            : "var(--md-sys-color-surface-container-high)",
                                        color: state.config.ai_semantic_correction
                                            ? "var(--md-sys-color-on-tertiary-container)"
                                            : "var(--md-sys-color-on-surface-variant)",
                                    }}
                                >
                                    <AutoAwesomeIcon sx={{ fontSize: 13 }} />
                                    <span>AI 修正</span>
                                </ButtonBase>
                            </Tooltip>
                        </div>

                        <div className="flex-1 min-h-0 min-w-0 flex flex-col justify-center py-3 overflow-y-auto">
                            {detection ? (
                                <motion.p
                                    key={detection.slice(0, 24)}
                                    initial={{ opacity: 0.65, y: 4 }}
                                    animate={{ opacity: detecting ? 0.78 : 1, y: 0 }}
                                    transition={{ duration: 0.2, ease: MD3_EMPHASIZED_EASE }}
                                    className="w-full text-[19px] md:text-[22px] font-normal tracking-tight leading-relaxed text-p select-text break-words"
                                >
                                    {detection}
                                </motion.p>
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center gap-2 my-auto px-2">
                                    <div
                                        className="w-11 h-11 rounded-2xl flex items-center justify-center"
                                        style={{
                                            backgroundColor: isRunning
                                                ? "var(--md-sys-color-primary-container)"
                                                : "var(--md-sys-color-surface-container-high)",
                                            color: isRunning
                                                ? "var(--md-sys-color-on-primary-container)"
                                                : "var(--md-sys-color-on-surface-variant)",
                                        }}
                                    >
                                        {isRunning ? (
                                            <AudioWaveBars active={true} height={18} />
                                        ) : (
                                            <GraphicEqIcon sx={{ fontSize: 20 }} />
                                        )}
                                    </div>
                                    <p className="text-[13px] font-medium text-p">
                                        {isRunning ? "正在监听你的语音输入..." : "当前安静待机，不会打扰日常聊天"}
                                    </p>
                                    <p className="text-[11.5px] text-s max-w-[260px] leading-relaxed">
                                        {isRunning
                                            ? "音量需超过左下角噪声门限红线才会触发识别"
                                            : `需要跨语种交流时点击左上角「${localization.start_listening?.[lang] ?? "开始监听翻译"}」，或直接在下方输入文字`}
                                    </p>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Center Swap Button */}
                    <div className="flex items-center justify-center shrink-0">
                        <Tooltip title={localization.swap_languages?.[lang] ?? "互换语言"}>
                            <motion.div whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }} transition={MD3_SPRING_FAST}>
                                <ButtonBase
                                    onClick={handleSwapLanguages}
                                    sx={{
                                        width: 38,
                                        height: 38,
                                        borderRadius: "9999px",
                                        backgroundColor: "var(--md-sys-color-secondary-container)",
                                        color: "var(--md-sys-color-on-secondary-container)",
                                        boxShadow: "var(--md-sys-elevation-1)",
                                    }}
                                >
                                    <motion.span
                                        animate={{ rotate: swapTurns * 180 }}
                                        transition={MD3_SPRING_SPATIAL}
                                        className="flex"
                                    >
                                        <SwapHorizIcon sx={{ fontSize: 19 }} />
                                    </motion.span>
                                </ButtonBase>
                            </motion.div>
                        </Tooltip>
                    </div>

                    {/* Right Card: Target Translation */}
                    <section
                        className="md3-card-filled px-4 py-3 flex flex-col justify-between min-h-0 min-w-0 border"
                        style={{ borderColor: "var(--md-sys-color-outline-variant)" }}
                    >
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-hairline shrink-0 min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <span
                                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                                    style={{
                                        backgroundColor: "var(--md-sys-color-tertiary-container)",
                                        color: "var(--md-sys-color-on-tertiary-container)",
                                    }}
                                >
                                    <TranslateIcon sx={{ fontSize: 16 }} />
                                </span>
                                <Select
                                    size="small"
                                    sx={compactSelectSx}
                                    value={state.config.target_language}
                                    onChange={(e) => setConfig("target_language", e.target.value)}
                                >
                                    {langTo.map((element) => (
                                        <MenuItem key={element.code} value={element.code}>
                                            {element.name[lang]}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {latencyMs > 0 && (
                                    <span
                                        className="font-mono text-[10.5px] px-2 py-0.5 rounded-full"
                                        style={{
                                            backgroundColor:
                                                latencyMs < 650
                                                    ? "var(--status-green-container)"
                                                    : latencyMs < 1500
                                                        ? "var(--status-amber-container)"
                                                        : "var(--md-sys-color-error-container)",
                                            color:
                                                latencyMs < 650
                                                    ? "var(--status-on-green-container)"
                                                    : latencyMs < 1500
                                                        ? "var(--status-on-amber-container)"
                                                        : "var(--md-sys-color-on-error-container)",
                                        }}
                                        title="最近一次翻译往返耗时"
                                    >
                                        {latencyMs}ms
                                    </span>
                                )}
                                <ButtonBase
                                    disabled={!translation}
                                    onClick={() => handleCopy(translation)}
                                    sx={{
                                        height: 28,
                                        px: 1.3,
                                        borderRadius: "9999px",
                                        fontSize: "0.73rem",
                                        fontWeight: 500,
                                        gap: 0.5,
                                        opacity: translation ? 1 : 0.38,
                                        backgroundColor: copied
                                            ? "var(--status-green-container)"
                                            : "var(--md-sys-color-surface-container-high)",
                                        color: copied
                                            ? "var(--status-on-green-container)"
                                            : "var(--md-sys-color-on-surface-variant)",
                                    }}
                                >
                                    {copied ? <CheckIcon sx={{ fontSize: 13 }} /> : <ContentCopyIcon sx={{ fontSize: 13 }} />}
                                    <span>{copied ? "已复制" : "复制"}</span>
                                </ButtonBase>
                            </div>
                        </div>

                        <div className="flex-1 min-h-0 min-w-0 flex flex-col justify-center py-3 overflow-y-auto">
                            {state.config.speech_to_text_only ? (
                                <div className="flex flex-col items-center justify-center text-center gap-1.5 my-auto max-w-xs mx-auto">
                                    <p className="text-[13px] font-medium text-p">
                                        {localization.vr_mode_stt_only[lang] ?? "仅转文字模式"}
                                    </p>
                                    <p className="text-[11.5px] text-s leading-relaxed">
                                        {localization.translation_disabled[lang]}
                                    </p>
                                </div>
                            ) : translation ? (
                                <motion.p
                                    key={translation.slice(0, 24)}
                                    initial={{ opacity: 0.65, y: 5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.22, ease: MD3_EMPHASIZED_EASE }}
                                    className="w-full text-[19px] md:text-[22px] font-medium tracking-tight leading-relaxed text-p select-text break-words"
                                >
                                    {translation}
                                </motion.p>
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center gap-2 my-auto px-2">
                                    <div
                                        className="w-11 h-11 rounded-2xl flex items-center justify-center"
                                        style={{
                                            backgroundColor: "var(--md-sys-color-surface-container-high)",
                                            color: "var(--md-sys-color-on-surface-variant)",
                                        }}
                                    >
                                        <TranslateIcon sx={{ fontSize: 20 }} />
                                    </div>
                                    <p className="text-[13px] font-medium text-p">译文输出区</p>
                                    <p className="text-[11.5px] text-s max-w-[260px] leading-relaxed">
                                        {state.config.send_to_chatbox
                                            ? `已启用 Chatbox 发送（OSC ${state.config.osc_port || 9000}）`
                                            : "当前已关闭 Chatbox 发送，仅在本地显示译文"}
                                    </p>
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                {/* Inline Quick Phrases + Manual Text Send Bar */}
                <div className="relative flex items-center gap-2 shrink-0">
                    <AnimatePresence>
                        {showQuickPhrases && (
                            <motion.div
                                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                                transition={MD3_SPRING_SPATIAL}
                                className="absolute bottom-12 left-0 right-0 z-40 md3-dialog p-4 flex flex-col gap-3"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-[13px] font-semibold text-p flex items-center gap-1.5">
                                        <BoltIcon sx={{ fontSize: 17, color: "var(--md-sys-color-primary)" }} />
                                        {localization.quick_phrases[lang]}
                                    </span>
                                    <ButtonBase
                                        onClick={() => setShowQuickPhrases(false)}
                                        sx={{
                                            width: 28,
                                            height: 28,
                                            borderRadius: "9999px",
                                            color: "var(--md-sys-color-on-surface-variant)",
                                        }}
                                    >
                                        <CloseIcon sx={{ fontSize: 16 }} />
                                    </ButtonBase>
                                </div>
                                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                                    {quickPhrases.map((phrase, idx) => (
                                        <div
                                            key={`${phrase}-${idx}`}
                                            className="group flex items-center gap-1 rounded-full pl-3 pr-2 py-1 border"
                                            style={{
                                                backgroundColor: "var(--md-sys-color-surface-container-highest)",
                                                borderColor: "var(--md-sys-color-outline-variant)",
                                            }}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    manualTranslate(phrase);
                                                    setShowQuickPhrases(false);
                                                }}
                                                className="text-xs text-p hover:text-[var(--md-sys-color-primary)] text-left cursor-pointer"
                                            >
                                                {phrase}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveQuickPhrase(phrase)}
                                                className="opacity-60 group-hover:opacity-100 text-s hover:text-[var(--md-sys-color-error)] p-0.5 cursor-pointer"
                                            >
                                                <CloseIcon sx={{ fontSize: 13 }} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                                <div className="flex items-center gap-2 pt-2 border-t border-hairline">
                                    <input
                                        type="text"
                                        value={newPhrase}
                                        onChange={(e) => setNewPhrase(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") handleAddQuickPhrase();
                                        }}
                                        placeholder={localization.quick_phrase_placeholder[lang]}
                                        className="flex-1 rounded-full px-3.5 py-2 text-xs text-p placeholder:text-[var(--md-sys-color-outline)] outline-none border focus:border-[var(--md-sys-color-primary)]"
                                        style={{
                                            backgroundColor: "var(--md-sys-color-surface-container-lowest)",
                                            borderColor: "var(--md-sys-color-outline-variant)",
                                        }}
                                    />
                                    <ButtonBase
                                        onClick={handleAddQuickPhrase}
                                        disabled={!newPhrase.trim()}
                                        sx={{
                                            height: 34,
                                            px: 2,
                                            borderRadius: "9999px",
                                            fontSize: "0.75rem",
                                            fontWeight: 600,
                                            gap: 0.5,
                                            opacity: newPhrase.trim() ? 1 : 0.4,
                                            backgroundColor: "var(--md-sys-color-primary)",
                                            color: "var(--md-sys-color-on-primary)",
                                        }}
                                    >
                                        <AddIcon sx={{ fontSize: 15 }} />
                                        <span>{localization.glossary_add[lang]}</span>
                                    </ButtonBase>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <ButtonBase
                        onClick={() => setShowQuickPhrases((v) => !v)}
                        sx={{
                            height: 38,
                            px: 1.75,
                            borderRadius: "9999px",
                            fontSize: "0.76rem",
                            fontWeight: 500,
                            gap: 0.65,
                            flexShrink: 0,
                            border: "1px solid",
                            borderColor: showQuickPhrases
                                ? "transparent"
                                : "var(--md-sys-color-outline-variant)",
                            backgroundColor: showQuickPhrases
                                ? "var(--md-sys-color-primary-container)"
                                : "var(--md-sys-color-surface-container-low)",
                            color: showQuickPhrases
                                ? "var(--md-sys-color-on-primary-container)"
                                : "var(--md-sys-color-on-surface-variant)",
                        }}
                    >
                        <BoltIcon sx={{ fontSize: 16 }} />
                        <span>{localization.quick_phrases[lang]}</span>
                    </ButtonBase>

                    <div
                        className="flex-1 flex items-center h-[38px] rounded-full px-3.5 gap-2 min-w-0 border transition-colors focus-within:border-[var(--md-sys-color-primary)]"
                        style={{
                            backgroundColor: "var(--md-sys-color-surface-container-low)",
                            borderColor: "var(--md-sys-color-outline-variant)",
                        }}
                    >
                        <input
                            type="text"
                            placeholder={
                                localization.type_message_placeholder?.[lang] ??
                                "手动输入文字并按 Enter 直接翻译发送（无需开麦）..."
                            }
                            value={textInputValue}
                            onChange={(e) => setTextInputValue(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") handleSendManual();
                            }}
                            className="flex-1 bg-transparent border-none outline-none text-[13px] text-p placeholder:text-[var(--md-sys-color-outline)] min-w-0"
                        />
                        <ButtonBase
                            onClick={handleSendManual}
                            disabled={!textInputValue.trim()}
                            title={localization.send[lang]}
                            sx={{
                                width: 28,
                                height: 28,
                                borderRadius: "9999px",
                                flexShrink: 0,
                                backgroundColor: textInputValue.trim()
                                    ? "var(--md-sys-color-primary)"
                                    : "var(--md-sys-color-surface-container-highest)",
                                color: textInputValue.trim()
                                    ? "var(--md-sys-color-on-primary)"
                                    : "var(--md-sys-color-on-surface-variant)",
                            }}
                        >
                            <SendIcon sx={{ fontSize: 16 }} />
                        </ButtonBase>
                    </div>
                </div>
            </div>

            {/* ==============================================================
                ZONE 3: Bottom Audio Sensitivity & Output Routing Deck
               ============================================================== */}
            <div
                data-telemetry="control-dock"
                className="md3-card-filled border border-hairline px-4 py-3 grid grid-cols-1 md:grid-cols-[minmax(0,1.08fr),minmax(0,1fr)] gap-3.5 items-center shrink-0"
            >
                {/* Left Column: Microphone Selection + Live VU Meter + Inline Noise Gate Control */}
                <div className="flex flex-col gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <MicIcon sx={{ fontSize: 17, color: "var(--md-sys-color-primary)", flexShrink: 0 }} />
                        <Select
                            size="small"
                            sx={{
                                height: 32,
                                flex: 1,
                                minWidth: 0,
                                fontSize: "0.76rem",
                                "& .MuiSelect-select": { py: "4px", px: "10px" },
                            }}
                            value={state.config.microphone || ""}
                            onChange={(e) => setConfig("microphone", e.target.value)}
                        >
                            {state.microphones.map((mic) => (
                                <MenuItem key={mic.name} value={mic.name} sx={{ fontSize: "0.78rem" }}>
                                    {mic.name.includes("(") && mic.name.includes(")")
                                        ? mic.name.match(/\(([^)]+)\)/)?.[1]
                                        : mic.name}
                                    {mic.default ? ` (${localization.default[lang]})` : ""}
                                </MenuItem>
                            ))}
                        </Select>
                        <span className="font-mono text-[11px] text-s shrink-0 w-10 text-right">
                            {micLevel}%
                        </span>
                    </div>

                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[11px] text-s shrink-0">防误触门限</span>
                        <div className="flex-1 flex flex-col gap-1 min-w-[100px]">
                            <MicLevelBar level={micLevel} noiseGate={noiseGate} active={isRunning} compact />
                            <Md3Slider
                                min={0}
                                max={100}
                                step={2}
                                value={noiseGate}
                                onChange={(val) => setConfig("mic_noise_gate", val)}
                                className="w-full"
                            />
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-p shrink-0 w-10 text-right">
                            {noiseGate === 0 ? "关" : `${noiseGate}%`}
                        </span>
                    </div>
                </div>

                {/* Right Column: Instant Output Routing Toggles (Clear What's ON vs OFF) */}
                <div className="flex flex-col gap-2 min-w-0 md:border-l md:border-hairline md:pl-3.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-s">
                            输出路由（日常交流可随时一键关闭）
                        </span>
                        <ButtonBase
                            onClick={() => overlayAction("clear")}
                            sx={{
                                height: 24,
                                px: 1.1,
                                borderRadius: "9999px",
                                fontSize: "0.7rem",
                                fontWeight: 500,
                                gap: 0.45,
                                color: "var(--md-sys-color-on-surface-variant)",
                                backgroundColor: "var(--md-sys-color-surface-container-high)",
                                "&:hover": { color: "var(--md-sys-color-on-surface)" },
                            }}
                        >
                            <LayersClearIcon sx={{ fontSize: 13 }} />
                            <span>清字幕</span>
                        </ButtonBase>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {routeToggles.map((item) => (
                            <Tooltip key={item.key} title={item.title}>
                                <ButtonBase
                                    disabled={item.disabled}
                                    onClick={item.onClick}
                                    sx={{
                                        height: 34,
                                        px: 1.1,
                                        borderRadius: "10px",
                                        fontSize: "0.74rem",
                                        fontWeight: item.active ? 600 : 500,
                                        gap: 0.55,
                                        whiteSpace: "nowrap",
                                        border: "1px solid",
                                        borderColor: item.active
                                            ? "transparent"
                                            : "var(--md-sys-color-outline-variant)",
                                        backgroundColor: item.active
                                            ? item.activeBg
                                            : "var(--md-sys-color-surface-container-low)",
                                        color: item.active
                                            ? item.activeFg
                                            : "var(--md-sys-color-on-surface-variant)",
                                        transition: "all 160ms cubic-bezier(0.2, 0, 0, 1)",
                                    }}
                                >
                                    {item.active ? <CheckIcon sx={{ fontSize: 14 }} /> : item.icon}
                                    <span>{item.label}</span>
                                </ButtonBase>
                            </Tooltip>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
