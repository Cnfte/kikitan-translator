import * as React from "react";
import { Select, MenuItem, Tooltip, CircularProgress, ButtonBase } from "@mui/material";
import {
    PlayArrow as PlayArrowIcon,
    Stop as StopIcon,
    Close as CloseIcon,
    MicNone as MicIcon,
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
    Public as PublicIcon,
    Keyboard as KeyboardIcon,
    LayersClear as LayersClearIcon,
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
    SegmentedControl,
} from "../components/UiPrimitives";

const STT_NAMES: Record<number, string> = {
    0: "Microsoft Bing",
    1: "Groq Whisper",
    2: "Gemini Live",
    3: "OpenAI Transcribe",
    4: "SiliconFlow",
    5: "Zhipu GLM-ASR",
    6: "Custom / Local Whisper",
};

const TRANSLATOR_NAMES: Record<number, string> = {
    0: "Google Translate",
    1: "Groq",
    2: "Gemini",
    3: "OpenAI",
    4: "Claude",
    5: "DeepSeek",
    6: "Kimi",
    7: "GLM",
};

type WorkspaceProps = {
    state: app_state;
    detection: string;
    translation: string;
    detecting: boolean;
};

export default function Kikitan({ state, detection, translation, detecting }: WorkspaceProps) {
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

    const sttLabel = STT_NAMES[state.config.recognizer] ?? "STT";
    const translatorLabel = React.useMemo(() => {
        if (state.config.translator >= 1000) {
            const custom = (state.config.custom_providers ?? [])[state.config.translator - 1000];
            return custom?.name || custom?.base_url || "Custom API";
        }
        return TRANSLATOR_NAMES[state.config.translator] ?? "Translator";
    }, [state.config.translator, state.config.custom_providers]);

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
        height: 34,
        minWidth: 92,
        maxWidth: 170,
        fontSize: "0.82rem",
        fontWeight: 600,
        "& .MuiSelect-select": { py: "5px", px: "10px" },
    };

    return (
        <div className="flex flex-col flex-1 h-full min-h-0 w-full px-4 pb-3.5 pt-1 gap-3 select-none overflow-hidden">
            {/* 1. MD3 Filter Chip Bar: Room Presets + Segmented Mode Switch */}
            <div className="flex items-center justify-between gap-2.5 shrink-0 min-w-0">
                <div className="flex items-center gap-2 overflow-x-auto min-w-0 py-0.5">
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
                                    px: 1.5,
                                    borderRadius: "10px",
                                    fontSize: "0.78rem",
                                    fontWeight: isActive ? 600 : 500,
                                    whiteSpace: "nowrap",
                                    flexShrink: 0,
                                    gap: 0.75,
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
                                    transition: "all 200ms cubic-bezier(0.2, 0, 0, 1)",
                                }}
                            >
                                {isActive && (
                                    <motion.span
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        transition={MD3_SPRING_FAST}
                                        className="flex"
                                    >
                                        <CheckIcon sx={{ fontSize: 15 }} />
                                    </motion.span>
                                )}
                                <span>{preset.name}</span>
                            </ButtonBase>
                        );
                    })}

                    {state.config.desktop_auto_detect && (
                        <span className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] text-[12px] font-medium md3-chip-primary whitespace-nowrap shrink-0">
                            <PublicIcon sx={{ fontSize: 14 }} />
                            <span>{localization.desktop_auto_badge[lang]}</span>
                        </span>
                    )}

                    {pttEnabled && (
                        <span
                            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] text-[12px] font-medium whitespace-nowrap shrink-0 ${
                                state.ptt_active ? "md3-chip-green font-semibold" : "md3-chip-neutral"
                            }`}
                        >
                            <KeyboardIcon sx={{ fontSize: 14 }} />
                            <span>
                                {state.ptt_active
                                    ? localization.ptt_active_badge[lang]
                                    : `${localization.ptt_standby_badge[lang]} (${pttKey})`}
                            </span>
                        </span>
                    )}
                </div>

                <div className="shrink-0">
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

            {/* 2. Dual-Column Material 3 Tonal Cards Stage */}
            <div
                data-telemetry="stage-grid"
                className="grid grid-cols-[minmax(0,1fr),auto,minmax(0,1fr)] gap-2.5 items-stretch flex-1 min-h-0 min-w-0"
            >
                {/* Left MD3 Surface Card: Source Speech */}
                <section
                    className="md3-card-filled px-4 py-3.5 md:px-5 md:py-4 flex flex-col justify-between min-h-0 min-w-0 border transition-colors"
                    style={{
                        borderColor:
                            isRunning && detecting
                                ? "var(--md-sys-color-primary)"
                                : "var(--md-sys-color-outline-variant)",
                    }}
                >
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-hairline shrink-0 min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span
                                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                                style={{
                                    backgroundColor: isRunning
                                        ? "var(--md-sys-color-primary-container)"
                                        : "var(--md-sys-color-surface-container-highest)",
                                    color: isRunning
                                        ? "var(--md-sys-color-on-primary-container)"
                                        : "var(--md-sys-color-on-surface-variant)",
                                }}
                            >
                                <MicIcon sx={{ fontSize: 17 }} />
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
                                    height: 30,
                                    px: 1.5,
                                    borderRadius: "9999px",
                                    fontSize: "0.75rem",
                                    fontWeight: state.config.ai_semantic_correction ? 600 : 500,
                                    gap: 0.6,
                                    whiteSpace: "nowrap",
                                    flexShrink: 0,
                                    backgroundColor: state.config.ai_semantic_correction
                                        ? "var(--md-sys-color-tertiary-container)"
                                        : "var(--md-sys-color-surface-container-high)",
                                    color: state.config.ai_semantic_correction
                                        ? "var(--md-sys-color-on-tertiary-container)"
                                        : "var(--md-sys-color-on-surface-variant)",
                                    transition: "all 180ms cubic-bezier(0.2, 0, 0, 1)",
                                }}
                            >
                                <AutoAwesomeIcon sx={{ fontSize: 14 }} />
                                <span className="hidden lg:inline">{localization.ai_semantic_correction?.[lang] ?? "AI 修正"}</span>
                                <span className="lg:hidden">AI 修正</span>
                            </ButtonBase>
                        </Tooltip>
                    </div>

                    <div className="flex-1 min-h-0 min-w-0 flex flex-col justify-center py-4 overflow-y-auto">
                        {detection ? (
                            <motion.p
                                key={detection.slice(0, 24)}
                                initial={{ opacity: 0.65, y: 4 }}
                                animate={{ opacity: detecting ? 0.78 : 1, y: 0 }}
                                transition={{ duration: 0.22, ease: MD3_EMPHASIZED_EASE }}
                                className="w-full text-[20px] md:text-[23px] font-normal tracking-tight leading-relaxed text-p select-text break-words"
                            >
                                {detection}
                            </motion.p>
                        ) : (
                            <div className="flex flex-col items-center justify-center text-center gap-2.5 my-auto">
                                <motion.div
                                    animate={isRunning ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                                    transition={
                                        isRunning
                                            ? { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
                                            : { duration: 0.2 }
                                    }
                                    className="w-12 h-12 rounded-2xl flex items-center justify-center"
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
                                        <AudioWaveBars active={true} height={20} />
                                    ) : (
                                        <GraphicEqIcon sx={{ fontSize: 22 }} />
                                    )}
                                </motion.div>
                                <p className="text-[13px] font-medium text-p">
                                    {isRunning
                                        ? "正在实时监听语音输入..."
                                        : state.config.vr_voice_commands_enabled
                                            ? "语音唤醒待机中（说出「开启翻译」或点击开始）"
                                            : "当前处于待机状态"}
                                </p>
                                <p className="text-[12px] text-s">
                                    {localization.recognized_text?.[lang] ?? "语音识别原文将显示于此"}
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-s pt-2.5 border-t border-hairline shrink-0 min-w-0">
                        <span className="truncate font-medium">{sttLabel}</span>
                        <span
                            className="font-mono text-[10.5px] px-2 py-0.5 rounded-full shrink-0"
                            style={{
                                backgroundColor: "var(--md-sys-color-surface-container-high)",
                                color: "var(--md-sys-color-on-surface-variant)",
                            }}
                        >
                            {detection ? `${detection.length} chars` : "STT"}
                        </span>
                    </div>
                </section>

                {/* Center Animated Swap Tonal IconButton */}
                <div className="flex items-center justify-center shrink-0">
                    <Tooltip title={localization.swap_languages?.[lang] ?? "互换语言"}>
                        <motion.div
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.9 }}
                            transition={MD3_SPRING_FAST}
                        >
                            <ButtonBase
                                onClick={handleSwapLanguages}
                                sx={{
                                    width: 40,
                                    height: 40,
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
                                    <SwapHorizIcon sx={{ fontSize: 20 }} />
                                </motion.span>
                            </ButtonBase>
                        </motion.div>
                    </Tooltip>
                </div>

                {/* Right MD3 Surface Card: Target Translation */}
                <section
                    className="md3-card-filled px-4 py-3.5 md:px-5 md:py-4 flex flex-col justify-between min-h-0 min-w-0 border"
                    style={{ borderColor: "var(--md-sys-color-outline-variant)" }}
                >
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-hairline shrink-0 min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span
                                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                                style={{
                                    backgroundColor: "var(--md-sys-color-tertiary-container)",
                                    color: "var(--md-sys-color-on-tertiary-container)",
                                }}
                            >
                                <TranslateIcon sx={{ fontSize: 17 }} />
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

                        <ButtonBase
                            disabled={!translation}
                            onClick={() => handleCopy(translation)}
                            sx={{
                                height: 30,
                                px: 1.5,
                                borderRadius: "9999px",
                                fontSize: "0.75rem",
                                fontWeight: 500,
                                gap: 0.6,
                                opacity: translation ? 1 : 0.38,
                                backgroundColor: copied
                                    ? "var(--status-green-container)"
                                    : "var(--md-sys-color-surface-container-high)",
                                color: copied
                                    ? "var(--status-on-green-container)"
                                    : "var(--md-sys-color-on-surface-variant)",
                                transition: "all 180ms cubic-bezier(0.2, 0, 0, 1)",
                            }}
                        >
                            {copied ? (
                                <CheckIcon sx={{ fontSize: 14 }} />
                            ) : (
                                <ContentCopyIcon sx={{ fontSize: 14 }} />
                            )}
                            <span>{copied ? "已复制" : "复制"}</span>
                        </ButtonBase>
                    </div>

                    <div className="flex-1 min-h-0 min-w-0 flex flex-col justify-center py-4 overflow-y-auto">
                        {state.config.speech_to_text_only ? (
                            <div className="flex flex-col items-center justify-center text-center gap-1.5 my-auto max-w-xs mx-auto">
                                <p className="text-[13px] font-medium text-p">
                                    {localization.vr_mode_stt_only[lang] ?? "仅转文字模式"}
                                </p>
                                <p className="text-[12px] text-s leading-relaxed">
                                    {localization.translation_disabled[lang]}
                                </p>
                            </div>
                        ) : translation ? (
                            <motion.p
                                key={translation.slice(0, 24)}
                                initial={{ opacity: 0.65, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.24, ease: MD3_EMPHASIZED_EASE }}
                                className="w-full text-[20px] md:text-[23px] font-medium tracking-tight leading-relaxed text-p select-text break-words"
                            >
                                {translation}
                            </motion.p>
                        ) : (
                            <div className="flex flex-col items-center justify-center text-center gap-2.5 my-auto">
                                <div
                                    className="w-12 h-12 rounded-2xl flex items-center justify-center"
                                    style={{
                                        backgroundColor: "var(--md-sys-color-surface-container-high)",
                                        color: "var(--md-sys-color-on-surface-variant)",
                                    }}
                                >
                                    <TranslateIcon sx={{ fontSize: 22 }} />
                                </div>
                                <p className="text-[13px] font-medium text-p">等待译文输出</p>
                                <p className="text-[12px] text-s">
                                    译文将自动通过 OSC 同步至 VRChat 聊天框
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-s pt-2.5 border-t border-hairline shrink-0 min-w-0">
                        <span className="truncate font-medium">{translatorLabel}</span>
                        <span
                            className="font-mono text-[10.5px] px-2 py-0.5 rounded-full shrink-0"
                            style={{
                                backgroundColor: state.config.send_to_chatbox
                                    ? "var(--md-sys-color-secondary-container)"
                                    : "var(--md-sys-color-surface-container-high)",
                                color: state.config.send_to_chatbox
                                    ? "var(--md-sys-color-on-secondary-container)"
                                    : "var(--md-sys-color-on-surface-variant)",
                            }}
                        >
                            {state.config.send_to_chatbox
                                ? `OSC ${state.config.osc_port || 9000}${
                                      state.config.osc_enable_dual_dispatch && state.config.osc_secondary_port
                                          ? `+${state.config.osc_secondary_port}`
                                          : ""
                                  }`
                                : "OSC PAUSED"}
                        </span>
                    </div>
                </section>
            </div>

            {/* 3. MD3 Expressive Two-Row Bottom Command Dock */}
            <div
                data-telemetry="control-dock"
                className="md3-card-filled border border-hairline flex flex-col shrink-0"
            >
                {/* Upper Row: Quick Phrases + MD3 Pill Compose Bar */}
                <div className="relative px-3.5 py-2.5 flex items-center gap-2.5">
                    <AnimatePresence>
                        {showQuickPhrases && (
                            <motion.div
                                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                                transition={MD3_SPRING_SPATIAL}
                                className="absolute bottom-14 left-3 right-3 z-40 md3-dialog p-4 flex flex-col gap-3"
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

                    <Tooltip title={localization.quick_phrases[lang]}>
                        <ButtonBase
                            onClick={() => setShowQuickPhrases((v) => !v)}
                            sx={{
                                height: 36,
                                px: 1.75,
                                borderRadius: "9999px",
                                fontSize: "0.78rem",
                                fontWeight: 500,
                                gap: 0.75,
                                flexShrink: 0,
                                backgroundColor: showQuickPhrases
                                    ? "var(--md-sys-color-primary-container)"
                                    : "var(--md-sys-color-surface-container-high)",
                                color: showQuickPhrases
                                    ? "var(--md-sys-color-on-primary-container)"
                                    : "var(--md-sys-color-on-surface-variant)",
                                transition: "all 180ms cubic-bezier(0.2, 0, 0, 1)",
                            }}
                        >
                            <BoltIcon sx={{ fontSize: 16 }} />
                            <span className="hidden sm:inline">{localization.quick_phrases[lang]}</span>
                        </ButtonBase>
                    </Tooltip>

                    <div
                        className="flex-1 flex items-center h-9 rounded-full px-3.5 gap-2 min-w-0 border transition-colors focus-within:border-[var(--md-sys-color-primary)]"
                        style={{
                            backgroundColor: "var(--md-sys-color-surface-container-highest)",
                            borderColor: "var(--md-sys-color-outline-variant)",
                        }}
                    >
                        <input
                            type="text"
                            placeholder={
                                localization.type_message_placeholder?.[lang] ??
                                "输入内容并按 Enter 翻译发送至 VRChat..."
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
                                    : "var(--md-sys-color-surface-container-low)",
                                color: textInputValue.trim()
                                    ? "var(--md-sys-color-on-primary)"
                                    : "var(--md-sys-color-on-surface-variant)",
                                transition: "all 180ms cubic-bezier(0.2, 0, 0, 1)",
                            }}
                        >
                            <SendIcon sx={{ fontSize: 16 }} />
                        </ButtonBase>
                    </div>
                </div>

                {/* Lower Row: Morphing Extended Pill Action + Mic + Tonal Audio Chips */}
                <div className="px-3.5 py-2.5 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <motion.div
                            animate={{ borderRadius: isRunning ? 14 : 9999 }}
                            whileTap={isBusy ? undefined : { scale: 0.96 }}
                            transition={MD3_SPRING_SPATIAL}
                            style={{
                                overflow: "hidden",
                                flexShrink: 0,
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
                                    height: 36,
                                    px: 2.25,
                                    fontSize: "0.8rem",
                                    fontWeight: 600,
                                    gap: 0.85,
                                    whiteSpace: "nowrap",
                                }}
                            >
                                {isBusy ? (
                                    <CircularProgress size={14} sx={{ color: "currentColor" }} />
                                ) : isRunning ? (
                                    <>
                                        <StopIcon sx={{ fontSize: 17 }} />
                                        <span>{localization.stop_listening?.[lang] ?? "停止监听"}</span>
                                    </>
                                ) : (
                                    <>
                                        <PlayArrowIcon sx={{ fontSize: 18 }} />
                                        <span>{localization.start_listening?.[lang] ?? "开始监听"}</span>
                                    </>
                                )}
                            </ButtonBase>
                        </motion.div>

                        <Select
                            size="small"
                            sx={{
                                height: 36,
                                minWidth: 160,
                                maxWidth: 260,
                                flex: "0 1 240px",
                                fontSize: "0.78rem",
                                "& .MuiSelect-select": { py: "5px", px: "12px" },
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
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <Tooltip title={localization.enable_desktop_capture[lang]}>
                            <ButtonBase
                                disabled={state.is_linux}
                                onClick={() =>
                                    setConfig("desktop_translation", !state.config.desktop_translation)
                                }
                                sx={{
                                    height: 34,
                                    px: 1.6,
                                    borderRadius: "10px",
                                    fontSize: "0.76rem",
                                    fontWeight: state.config.desktop_translation ? 600 : 500,
                                    gap: 0.75,
                                    whiteSpace: "nowrap",
                                    border: "1px solid",
                                    borderColor: state.config.desktop_translation
                                        ? "transparent"
                                        : "var(--md-sys-color-outline-variant)",
                                    backgroundColor: state.config.desktop_translation
                                        ? "var(--md-sys-color-secondary-container)"
                                        : "var(--md-sys-color-surface-container-high)",
                                    color: state.config.desktop_translation
                                        ? "var(--md-sys-color-on-secondary-container)"
                                        : "var(--md-sys-color-on-surface-variant)",
                                    transition: "all 180ms cubic-bezier(0.2, 0, 0, 1)",
                                }}
                            >
                                <HeadphonesIcon sx={{ fontSize: 15 }} />
                                <span>{localization.desktop_audio?.[lang] ?? "桌面音频"}</span>
                            </ButtonBase>
                        </Tooltip>

                        <Tooltip title={localization.tts_section_title[lang]}>
                            <ButtonBase
                                disabled={state.is_linux}
                                onClick={() => setConfig("tts_enabled", !state.config.tts_enabled)}
                                sx={{
                                    height: 34,
                                    px: 1.6,
                                    borderRadius: "10px",
                                    fontSize: "0.76rem",
                                    fontWeight: state.config.tts_enabled ? 600 : 500,
                                    gap: 0.75,
                                    whiteSpace: "nowrap",
                                    border: "1px solid",
                                    borderColor: state.config.tts_enabled
                                        ? "transparent"
                                        : "var(--md-sys-color-outline-variant)",
                                    backgroundColor: state.config.tts_enabled
                                        ? "var(--status-green-container)"
                                        : "var(--md-sys-color-surface-container-high)",
                                    color: state.config.tts_enabled
                                        ? "var(--status-on-green-container)"
                                        : "var(--md-sys-color-on-surface-variant)",
                                    transition: "all 180ms cubic-bezier(0.2, 0, 0, 1)",
                                }}
                            >
                                <VolumeUpIcon sx={{ fontSize: 16 }} />
                                <span>{localization.tts_short[lang]}</span>
                            </ButtonBase>
                        </Tooltip>

                        <Tooltip title={localization.overlay_clear[lang]}>
                            <ButtonBase
                                onClick={() => overlayAction("clear")}
                                sx={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: "9999px",
                                    border: "1px solid var(--md-sys-color-outline-variant)",
                                    backgroundColor: "var(--md-sys-color-surface-container-high)",
                                    color: "var(--md-sys-color-on-surface-variant)",
                                }}
                            >
                                <LayersClearIcon sx={{ fontSize: 16 }} />
                            </ButtonBase>
                        </Tooltip>
                    </div>
                </div>
            </div>
        </div>
    );
}
