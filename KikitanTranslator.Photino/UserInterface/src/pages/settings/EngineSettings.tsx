import * as React from "react";
import { Button, MenuItem, Select, TextField } from "@mui/material";
import { app_state, edgeTtsVoices, langSource, langTo } from "../../util/constants";
import { localization } from "../../util/localization";
import { openURL, setConfig } from "../../util/photino";
import {
    Md3Slider,
    MicLevelBar,
    SectionNotice,
    SegmentedControl,
    SettingsRow,
    SettingsSection,
    SwitchControl,
} from "../../components/UiPrimitives";
import ChatGptSubscriptionCard from "../../components/ChatGptSubscriptionCard";

type Props = {
    state: app_state;
    micLevel?: number;
    onJumpToApi?: () => void;
};

function StatusDot({ ready }: { ready: boolean }) {
    return (
        <span
            className="inline-block w-2 h-2 rounded-full mr-2 shrink-0"
            style={{
                backgroundColor: ready ? "var(--status-green)" : "var(--md-sys-color-outline)",
            }}
        />
    );
}

export default function EngineSettings({ state, micLevel = 0, onJumpToApi }: Props) {
    const lang = state.config.language;
    const [glossarySrc, setGlossarySrc] = React.useState("");
    const [glossaryTgt, setGlossaryTgt] = React.useState("");
    const [presetName, setPresetName] = React.useState("");
    const [presetSrc, setPresetSrc] = React.useState("zh");
    const [presetTgt, setPresetTgt] = React.useState("en");
    const [presetAutoDetect, setPresetAutoDetect] = React.useState(false);
    const [presetTtsVoice, setPresetTtsVoice] = React.useState("auto");

    const customGlossary = state.config.custom_glossary ?? [];
    const languagePresets = state.config.language_presets ?? [];

    const handleAddGlossary = () => {
        const s = glossarySrc.trim();
        const t = glossaryTgt.trim();
        if (!s || !t) return;
        const filtered = customGlossary.filter((item) => item.source.toLowerCase() !== s.toLowerCase());
        setConfig("custom_glossary", [...filtered, { source: s, target: t }]);
        setGlossarySrc("");
        setGlossaryTgt("");
    };

    const handleRemoveGlossary = (source: string) => {
        setConfig("custom_glossary", customGlossary.filter((item) => item.source !== source));
    };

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
                tts_voice: presetTtsVoice || "auto",
            },
        ]);
        setPresetName("");
        setPresetTtsVoice("auto");
    };

    const handleRemovePreset = (id: string) => {
        setConfig("language_presets", languagePresets.filter((p) => p.id !== id));
    };

    return (
        <div className="flex flex-col gap-6 max-w-2xl">
            {/* 1. Speech Recognition (STT) */}
            <SettingsSection
                title={localization.recognition_service[lang]}
                description="选择实时语音转文字引擎，支持免费流式、国内直连与本地离线 Whisper"
                action={
                    onJumpToApi && (
                        <button
                            type="button"
                            onClick={onJumpToApi}
                            className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                        >
                            前往管理 API 密钥 →
                        </button>
                    )
                }
            >
                <SettingsRow
                    label="识别引擎"
                    description="决定说话延迟、准确度与多语种自动检测能力"
                    control={
                        <Select
                            size="small"
                            sx={{ minWidth: 255, height: 34 }}
                            value={state.config.recognizer}
                            onChange={(e) => setConfig("recognizer", e.target.value)}
                        >
                            <MenuItem value={0}>
                                <StatusDot ready={true} />
                                Microsoft Bing ({localization.default[lang]})
                            </MenuItem>
                            <MenuItem value={1}>
                                <StatusDot ready={!!state.config.groq_api_key?.trim()} />
                                Groq Whisper ({localization.requires_free_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={2}>
                                <StatusDot ready={!!state.config.gemini_api_key?.trim()} />
                                Gemini Live ({localization.requires_free_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={3}>
                                <StatusDot ready={!!state.config.openai_api_key?.trim()} />
                                {localization.stt_openai_label[lang]}
                            </MenuItem>
                            <MenuItem value={4}>
                                <StatusDot ready={!!state.config.siliconflow_api_key?.trim()} />
                                {localization.stt_siliconflow_label[lang]}
                            </MenuItem>
                            <MenuItem value={5}>
                                <StatusDot ready={!!state.config.glm_api_key?.trim()} />
                                {localization.stt_glm_label[lang]}
                            </MenuItem>
                            <MenuItem value={6}>
                                <StatusDot ready={!!state.config.custom_stt_base_url?.trim()} />
                                {localization.stt_custom_label[lang]}
                            </MenuItem>
                        </Select>
                    }
                />

                {state.config.recognizer === 1 && (
                    <SettingsRow
                        label={localization.stt_model_label[lang]}
                        description="复用「API 密钥 → Groq」中的 API Key"
                        control={
                            <Select
                                size="small"
                                sx={{ minWidth: 220, height: 34 }}
                                value={state.config.groq_stt_model || "whisper-large-v3-turbo"}
                                onChange={(e) => setConfig("groq_stt_model", e.target.value)}
                            >
                                <MenuItem value="whisper-large-v3-turbo">whisper-large-v3-turbo (极速推荐)</MenuItem>
                                <MenuItem value="whisper-large-v3">whisper-large-v3 (高精度)</MenuItem>
                            </Select>
                        }
                    />
                )}

                {state.config.recognizer === 3 && (
                    <SettingsRow
                        label={localization.stt_model_label[lang]}
                        description="复用「API 密钥 → OpenAI」中的 API Key 与 Base URL"
                        control={
                            <Select
                                size="small"
                                sx={{ minWidth: 220, height: 34 }}
                                value={state.config.openai_stt_model || "gpt-4o-mini-transcribe"}
                                onChange={(e) => setConfig("openai_stt_model", e.target.value)}
                            >
                                <MenuItem value="gpt-4o-mini-transcribe">gpt-4o-mini-transcribe (推荐)</MenuItem>
                                <MenuItem value="gpt-4o-transcribe">gpt-4o-transcribe (最高精度)</MenuItem>
                                <MenuItem value="whisper-1">whisper-1 (通用兼容)</MenuItem>
                            </Select>
                        }
                    />
                )}

                {state.config.recognizer === 4 && (
                    <div className="px-4 py-3.5 flex flex-col gap-2.5 bg-[var(--bg-well)]/50">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-p">SiliconFlow 硅基流动</span>
                            <button
                                type="button"
                                onClick={() => openURL("https://cloud.siliconflow.cn/account/ak")}
                                className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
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
                                sx={{ height: 38 }}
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
                    <SettingsRow
                        label={localization.stt_model_label[lang]}
                        description="复用「API 密钥 → GLM (智谱)」中的 API Key，国内直连免代理"
                        control={
                            <TextField
                                size="small"
                                sx={{ width: 220 }}
                                value={state.config.glm_stt_model || "glm-asr"}
                                onChange={(e) => setConfig("glm_stt_model", e.target.value)}
                            />
                        }
                    />
                )}

                {state.config.recognizer === 6 && (
                    <div className="px-4 py-3.5 flex flex-col gap-2.5 bg-[var(--bg-well)]/50">
                        <p className="text-[11px] text-s leading-relaxed">
                            {localization.stt_custom_url_hint[lang]}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                size="small"
                                variant="outlined"
                                onClick={() => {
                                    setConfig("custom_stt_base_url", "http://127.0.0.1:8000/v1");
                                    setConfig("custom_stt_model", "Systran/faster-whisper-small");
                                }}
                                sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.72rem" }}
                            >
                                Faster-Whisper / Speaches (:8000)
                            </Button>
                            <Button
                                size="small"
                                variant="outlined"
                                onClick={() => {
                                    setConfig("custom_stt_base_url", "http://127.0.0.1:8080/inference");
                                    setConfig("custom_stt_model", "whisper-1");
                                }}
                                sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.72rem" }}
                            >
                                Whisper.cpp (:8080)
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
                                value={state.config.custom_stt_model || "whisper-1"}
                                onChange={(e) => setConfig("custom_stt_model", e.target.value)}
                            />
                            <TextField
                                size="small"
                                type="password"
                                label="API Key (本地离线可留空)"
                                value={state.config.custom_stt_api_key || ""}
                                onChange={(e) => setConfig("custom_stt_api_key", e.target.value)}
                            />
                        </div>
                    </div>
                )}

                <SettingsRow
                    label={localization.desktop_auto_detect[lang]}
                    description={localization.desktop_auto_detect_desc[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.desktop_auto_detect}
                            onChange={(val) => setConfig("desktop_auto_detect", val)}
                        />
                    }
                />

                <SettingsRow
                    label={localization.desktop_auto_chunk[lang]}
                    description={localization.desktop_auto_chunk_desc[lang]}
                    control={
                        <SwitchControl
                            checked={state.config.desktop_auto_chunk ?? true}
                            onChange={(val) => setConfig("desktop_auto_chunk", val)}
                        />
                    }
                />

                {(state.config.desktop_auto_chunk ?? true) && (
                    <SettingsRow
                        label={localization.desktop_chunk_max_seconds[lang]}
                        description={localization.desktop_chunk_max_seconds_desc[lang]}
                        control={
                            <div className="flex items-center gap-3 w-48">
                                <Md3Slider
                                    min={3}
                                    max={15}
                                    step={1}
                                    value={state.config.desktop_chunk_max_seconds ?? 6}
                                    onChange={(val) => setConfig("desktop_chunk_max_seconds", val)}
                                />
                                <span className="font-mono text-xs font-semibold text-p w-9 text-right">
                                    {state.config.desktop_chunk_max_seconds ?? 6}s
                                </span>
                            </div>
                        }
                    />
                )}

                <SettingsRow
                    label={localization.mic_noise_gate[lang]}
                    description={localization.mic_noise_gate_desc[lang]}
                    vertical
                    control={
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2.5">
                                <span className="text-[11px] text-s w-12 shrink-0">门限阈值</span>
                                <Md3Slider
                                    min={0}
                                    max={100}
                                    step={2}
                                    value={state.config.mic_noise_gate ?? 22}
                                    onChange={(val) => setConfig("mic_noise_gate", val)}
                                />
                                <span className="font-mono text-xs font-semibold text-p w-11 text-right shrink-0">
                                    {(state.config.mic_noise_gate ?? 22) === 0
                                        ? "关闭"
                                        : `${state.config.mic_noise_gate ?? 22}%`}
                                </span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <span className="text-[11px] text-s w-12 shrink-0">实时电平</span>
                                <div className="flex-1">
                                    <MicLevelBar
                                        level={micLevel}
                                        noiseGate={state.config.mic_noise_gate ?? 22}
                                        active={state.status === 2}
                                    />
                                </div>
                                <span className="font-mono text-[11px] text-s w-11 text-right shrink-0">
                                    {micLevel}%
                                </span>
                            </div>
                        </div>
                    }
                />

                <SettingsRow
                    label={localization.filter_stt_hallucinations[lang]}
                    description={localization.filter_stt_hallucinations_desc[lang]}
                    control={
                        <SwitchControl
                            checked={state.config.filter_stt_hallucinations ?? true}
                            onChange={(val) => setConfig("filter_stt_hallucinations", val)}
                        />
                    }
                />

                {state.config.desktop_auto_detect &&
                    state.config.recognizer === 0 &&
                    !state.config.groq_api_key &&
                    !state.config.siliconflow_api_key &&
                    !state.config.openai_api_key &&
                    !state.config.glm_api_key && (
                        <div className="px-4 py-2.5">
                            <SectionNotice tone="warning">
                                当前识别引擎为 Bing 且未配置任何多语 STT Key；请配置 Groq / 硅基流动 / OpenAI / 智谱 Key 或切换至 Gemini / 本地 Whisper。
                            </SectionNotice>
                        </div>
                    )}
            </SettingsSection>

            {/* 2. Translation Engine */}
            <SettingsSection title={localization.translation_service[lang]}>
                <SettingsRow
                    label="翻译服务商"
                    description="选择将识别文本翻译为目标语言的引擎"
                    control={
                        <Select
                            size="small"
                            sx={{ minWidth: 255, height: 34 }}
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
                            <MenuItem value={0}>
                                <StatusDot ready={true} />
                                Google Translate ({localization.default[lang]})
                            </MenuItem>
                            <MenuItem value={1}>
                                <StatusDot ready={!!state.config.groq_api_key?.trim()} />
                                Groq ({localization.requires_free_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={2}>
                                <StatusDot ready={!!state.config.gemini_api_key?.trim()} />
                                Gemini ({localization.requires_free_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={3}>
                                <StatusDot ready={!!state.config.openai_api_key?.trim()} />
                                OpenAI ({localization.requires_paid_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={4}>
                                <StatusDot ready={!!state.config.claude_api_key?.trim()} />
                                Claude ({localization.requires_paid_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={5}>
                                <StatusDot ready={!!state.config.deepseek_api_key?.trim()} />
                                DeepSeek ({localization.requires_paid_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={6}>
                                <StatusDot ready={!!state.config.kimi_api_key?.trim()} />
                                Kimi ({localization.requires_paid_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={7}>
                                <StatusDot ready={!!state.config.glm_api_key?.trim()} />
                                GLM ({localization.requires_paid_api_key[lang]})
                            </MenuItem>
                            <MenuItem value={8}>
                                <StatusDot
                                    ready={
                                        !!(
                                            state.config.chatgpt_sub_access_token?.trim() ||
                                            state.config.chatgpt_sub_refresh_token?.trim()
                                        )
                                    }
                                />
                                ChatGPT 订阅 (OAuth 授权 · 免 API Key)
                            </MenuItem>
                            {(state.config.custom_providers ?? []).map((provider, index) => (
                                <MenuItem key={provider.id} value={1000 + index}>
                                    <StatusDot ready={!!provider.api_key?.trim()} />
                                    {provider.name.length > 0 ? provider.name : provider.base_url} (
                                    {localization.custom_provider_tag[lang]})
                                </MenuItem>
                            ))}
                        </Select>
                    }
                />

                {state.config.translator === 8 && (
                    <ChatGptSubscriptionCard state={state} compact onJumpToApi={onJumpToApi} />
                )}

                {state.config.translator !== 8 && (
                    <SettingsRow
                        label={localization.disable_thinking[lang]}
                        description={localization.disable_thinking_details[lang]}
                        control={
                            <SwitchControl
                                checked={!!state.config.disable_thinking}
                                onChange={(val) => setConfig("disable_thinking", val)}
                            />
                        }
                    />
                )}

                <SettingsRow
                    label={localization.translation_context_turns[lang]}
                    description={localization.translation_context_turns_desc[lang]}
                    control={
                        <div className="flex items-center gap-3 w-48">
                            <Md3Slider
                                min={0}
                                max={6}
                                step={1}
                                value={state.config.translation_context_turns ?? 3}
                                onChange={(val) => setConfig("translation_context_turns", val)}
                            />
                            <span className="font-mono text-xs font-semibold text-p w-10 text-right">
                                {(state.config.translation_context_turns ?? 3) === 0
                                    ? "关闭"
                                    : `${state.config.translation_context_turns ?? 3} 轮`}
                            </span>
                        </div>
                    }
                />

                <SettingsRow
                    label={localization.translation_tone[lang]}
                    description={localization.translation_tone_desc[lang]}
                    vertical
                    control={
                        <SegmentedControl
                            value={state.config.translation_tone || "natural"}
                            onChange={(val) => setConfig("translation_tone", val)}
                            options={[
                                { value: "natural", label: "自然口语" },
                                { value: "polite", label: "礼貌敬语" },
                                { value: "concise", label: "简短直白" },
                                { value: "cute", label: "轻松可爱" },
                            ]}
                        />
                    }
                />
            </SettingsSection>

            {/* 3. Post-Processing: AI Semantic Correction & Glossary */}
            <SettingsSection title="语义修正与专有名词词典">
                <SettingsRow
                    label={localization.ai_semantic_correction?.[lang] ?? "AI 语义修正"}
                    description={localization.ai_semantic_correction_desc?.[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.ai_semantic_correction}
                            onChange={(val) => setConfig("ai_semantic_correction", val)}
                        />
                    }
                />

                {state.config.ai_semantic_correction && (
                    <SettingsRow
                        label={localization.ai_corrector_provider?.[lang] ?? "语义修正 AI 提供商"}
                        control={
                            <Select
                                size="small"
                                sx={{ minWidth: 220, height: 34 }}
                                value={state.config.ai_semantic_correction_provider || "auto"}
                                onChange={(e) => setConfig("ai_semantic_correction_provider", e.target.value)}
                            >
                                <MenuItem value="auto">
                                    {localization.auto_follow_active_or_first?.[lang] ?? "自动跟随当前可用 API"}
                                </MenuItem>
                                <MenuItem value="chatgpt_sub">ChatGPT 订阅 (OAuth)</MenuItem>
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
                        }
                    />
                )}

                <SettingsRow
                    label={localization.custom_glossary[lang]}
                    description={localization.custom_glossary_desc[lang]}
                    vertical
                    control={
                        <div className="flex flex-col gap-2.5">
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                <TextField
                                    size="small"
                                    fullWidth
                                    placeholder={localization.glossary_source[lang]}
                                    value={glossarySrc}
                                    onChange={(e) => setGlossarySrc(e.target.value)}
                                />
                                <span className="text-xs text-t shrink-0">→</span>
                                <TextField
                                    size="small"
                                    fullWidth
                                    placeholder={localization.glossary_target[lang]}
                                    value={glossaryTgt}
                                    onChange={(e) => setGlossaryTgt(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") handleAddGlossary();
                                    }}
                                />
                                <Button
                                    size="small"
                                    variant="contained"
                                    disabled={!glossarySrc.trim() || !glossaryTgt.trim()}
                                    onClick={handleAddGlossary}
                                    sx={{ bgcolor: "var(--accent)", "&:hover": { bgcolor: "var(--accent-hover)" }, color: "var(--accent-fg)", px: 2, height: 36, flexShrink: 0, fontSize: "0.75rem", fontWeight: 600 }}
                                >
                                    {localization.glossary_add[lang]}
                                </Button>
                            </div>
                            {customGlossary.length === 0 ? (
                                <p className="text-[11px] text-t">{localization.glossary_empty[lang]}</p>
                            ) : (
                                <div className="flex flex-wrap gap-1.5">
                                    {customGlossary.map((entry) => (
                                        <div
                                            key={entry.source}
                                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg app-well text-xs"
                                        >
                                            <span className="text-s">{entry.source}</span>
                                            <span className="text-t">→</span>
                                            <span className="font-semibold text-p">{entry.target}</span>
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveGlossary(entry.source)}
                                                className="ml-0.5 text-t hover:text-red-400 font-bold cursor-pointer"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    }
                />
            </SettingsSection>

            {/* 4. Room Language Presets */}
            <SettingsSection
                title={localization.language_presets[lang]}
                description={localization.language_presets_desc[lang]}
            >
                <div className="px-4 py-3.5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <TextField
                            size="small"
                            placeholder={localization.preset_name_placeholder[lang]}
                            value={presetName}
                            onChange={(e) => setPresetName(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") handleAddPreset();
                            }}
                            sx={{ flex: "1 1 130px" }}
                        />
                        <Select
                            size="small"
                            value={presetSrc}
                            onChange={(e) => setPresetSrc(e.target.value)}
                            sx={{ minWidth: 92, height: 36 }}
                        >
                            {langSource.map((item) => (
                                <MenuItem key={item.code} value={item.code}>
                                    {item.name[lang]}
                                </MenuItem>
                            ))}
                        </Select>
                        <span className="text-xs text-t">→</span>
                        <Select
                            size="small"
                            value={presetTgt}
                            onChange={(e) => setPresetTgt(e.target.value)}
                            sx={{ minWidth: 92, height: 36 }}
                        >
                            {langTo.map((item) => (
                                <MenuItem key={item.code} value={item.code}>
                                    {item.name[lang]}
                                </MenuItem>
                            ))}
                        </Select>
                        <Select
                            size="small"
                            value={presetTtsVoice}
                            onChange={(e) => setPresetTtsVoice(e.target.value)}
                            sx={{ minWidth: 145, maxWidth: 200, height: 36 }}
                        >
                            {edgeTtsVoices.map((v) => (
                                <MenuItem key={v.value} value={v.value}>
                                    {v.value === "auto" ? "TTS 音色：自动" : v.label}
                                </MenuItem>
                            ))}
                        </Select>
                        <button
                            type="button"
                            onClick={() => setPresetAutoDetect((v) => !v)}
                            className={`h-9 px-2.5 rounded-lg text-[11px] font-medium cursor-pointer ${
                                presetAutoDetect ? "status-pill-blue font-semibold" : "status-pill-neutral"
                            }`}
                        >
                            {localization.desktop_auto_badge[lang]}
                        </button>
                        <Button
                            size="small"
                            variant="contained"
                            disabled={!presetName.trim()}
                            onClick={handleAddPreset}
                            sx={{ bgcolor: "var(--accent)", "&:hover": { bgcolor: "var(--accent-hover)" }, color: "var(--accent-fg)", px: 2, height: 36, fontSize: "0.75rem", fontWeight: 600 }}
                        >
                            {localization.glossary_add[lang]}
                        </Button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        {languagePresets.map((preset) => (
                            <div
                                key={preset.id}
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg app-well text-xs"
                            >
                                <span className="font-semibold text-p">{preset.name}</span>
                                <span className="font-mono text-[10px] text-t">
                                    {preset.source_language}→{preset.target_language}
                                    {preset.desktop_auto_detect ? " · Auto" : ""}
                                    {preset.tts_voice && preset.tts_voice !== "auto"
                                        ? ` · ${preset.tts_voice.replace("Neural", "")}`
                                        : ""}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleRemovePreset(preset.id)}
                                    className="ml-0.5 text-t hover:text-red-400 font-bold cursor-pointer"
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            </SettingsSection>
        </div>
    );
}
