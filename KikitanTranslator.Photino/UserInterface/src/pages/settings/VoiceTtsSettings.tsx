import * as React from "react";
import { Button, MenuItem, Select, TextField } from "@mui/material";
import { Stop as StopIcon, VolumeUp as VolumeUpIcon, Refresh as RefreshIcon } from "@mui/icons-material";
import { app_state, edgeTtsVoices } from "../../util/constants";
import { localization } from "../../util/localization";
import { requestTtsAction, setConfig } from "../../util/photino";
import {
    Md3Slider,
    SegmentedControl,
    SettingsRow,
    SettingsSection,
    SwitchControl,
} from "../../components/UiPrimitives";

export default function VoiceTtsSettings({ state }: { state: app_state }) {
    const lang = state.config.language;
    const outputDevices = state.output_devices ?? [];
    const [ttsTesting, setTtsTesting] = React.useState(false);
    const [ttsStatusMsg, setTtsStatusMsg] = React.useState<string | null>(null);

    const handleTestTts = () => {
        if (ttsTesting) return;
        setTtsTesting(true);
        setTtsStatusMsg(null);
        requestTtsAction("test", (res) => {
            setTtsTesting(false);
            setTtsStatusMsg(res.ok ? "语音测试播放完成" : res.error || "TTS 播放测试失败");
        });
    };

    const passthroughMode = state.config.tts_passthrough_mode ?? 0;

    return (
        <div className="flex flex-col gap-6 max-w-2xl">
            {/* 1. TTS Synthesis Engine */}
            <SettingsSection
                title={localization.tts_section_title[lang]}
                description={localization.tts_section_desc[lang]}
            >
                <SettingsRow
                    label="启用外语 TTS 语音合成"
                    description="将译文合成为自然人声并发送至指定虚拟麦克风"
                    control={
                        <SwitchControl
                            checked={!!state.config.tts_enabled}
                            onChange={(val) => setConfig("tts_enabled", val)}
                        />
                    }
                />

                <SettingsRow
                    label={localization.tts_echo_guard[lang]}
                    description={localization.tts_echo_guard_desc[lang]}
                    control={
                        <SwitchControl
                            checked={state.config.tts_echo_guard ?? true}
                            onChange={(val) => setConfig("tts_echo_guard", val)}
                        />
                    }
                />

                <SettingsRow
                    label={localization.tts_provider_label[lang]}
                    control={
                        <Select
                            size="small"
                            sx={{ minWidth: 220, height: 34 }}
                            value={state.config.tts_provider || "edge"}
                            onChange={(e) => setConfig("tts_provider", e.target.value)}
                        >
                            <MenuItem value="edge">Microsoft Edge-TTS (免费免 Key)</MenuItem>
                            <MenuItem value="openai">OpenAI 兼容 TTS (/audio/speech)</MenuItem>
                        </Select>
                    }
                />

                {(state.config.tts_provider || "edge") === "edge" ? (
                    <SettingsRow
                        label={localization.tts_voice_label[lang]}
                        control={
                            <Select
                                size="small"
                                sx={{ minWidth: 240, maxWidth: 320, height: 34 }}
                                value={state.config.tts_voice || "auto"}
                                onChange={(e) => setConfig("tts_voice", e.target.value)}
                            >
                                {edgeTtsVoices.map((v) => (
                                    <MenuItem key={v.value} value={v.value}>
                                        {v.label}
                                    </MenuItem>
                                ))}
                            </Select>
                        }
                    />
                ) : (
                    <div className="px-4 py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <TextField
                            size="small"
                            label="OpenAI TTS Model"
                            value={state.config.tts_openai_model || "tts-1"}
                            onChange={(e) => setConfig("tts_openai_model", e.target.value)}
                        />
                        <Select
                            size="small"
                            sx={{ height: 38 }}
                            value={state.config.tts_openai_voice || "nova"}
                            onChange={(e) => setConfig("tts_openai_voice", e.target.value)}
                        >
                            {["alloy", "nova", "shimmer", "echo", "onyx", "fable"].map((v) => (
                                <MenuItem key={v} value={v}>
                                    {v}
                                </MenuItem>
                            ))}
                        </Select>
                    </div>
                )}

                <div className="px-4 py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-s">{localization.tts_rate_label[lang]}</span>
                            <span className="font-mono text-p">
                                {(state.config.tts_rate ?? 0) >= 0
                                    ? `+${state.config.tts_rate ?? 0}%`
                                    : `${state.config.tts_rate ?? 0}%`}
                            </span>
                        </div>
                        <Md3Slider
                            min={-30}
                            max={40}
                            step={5}
                            value={state.config.tts_rate ?? 0}
                            onChange={(val) => setConfig("tts_rate", val)}
                            className="w-full"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-s">{localization.tts_volume_label[lang]}</span>
                            <span className="font-mono text-p">{state.config.tts_volume ?? 100}%</span>
                        </div>
                        <Md3Slider
                            min={10}
                            max={150}
                            step={5}
                            value={state.config.tts_volume ?? 100}
                            onChange={(val) => setConfig("tts_volume", val)}
                            className="w-full"
                        />
                    </div>
                </div>

                <div className="px-4 py-3 flex flex-wrap items-center gap-2">
                    <Button
                        size="small"
                        variant="contained"
                        disabled={ttsTesting}
                        onClick={handleTestTts}
                        startIcon={<VolumeUpIcon sx={{ fontSize: 15 }} />}
                        sx={{ bgcolor: "var(--accent)", "&:hover": { bgcolor: "var(--accent-hover)" }, color: "var(--accent-fg)", fontSize: "0.75rem", fontWeight: 600 }}
                    >
                        {ttsTesting ? "..." : localization.tts_test_btn[lang]}
                    </Button>
                    <Button
                        size="small"
                        variant="outlined"
                        onClick={() => requestTtsAction("stop")}
                        startIcon={<StopIcon sx={{ fontSize: 15 }} />}
                        sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.75rem" }}
                    >
                        {localization.tts_stop_btn[lang]}
                    </Button>
                    {ttsStatusMsg && <span className="text-[11px] text-s ml-1">{ttsStatusMsg}</span>}
                </div>
            </SettingsSection>

            {/* 2. Virtual Microphone & Built-in Passthrough Mixer */}
            <SettingsSection
                title="虚拟麦克风与内置原声透传"
                description="无需 VoiceMeeter：将物理麦与外语 TTS 统一送入虚拟声卡（如 CABLE Input），在 VRChat 中将麦克风设为 CABLE Output 即可"
            >
                <SettingsRow
                    label={localization.tts_output_device[lang]}
                    control={
                        <div className="flex items-center gap-2">
                            <Select
                                size="small"
                                sx={{ minWidth: 210, maxWidth: 280, height: 34 }}
                                value={state.config.tts_output_device || ""}
                                onChange={(e) => setConfig("tts_output_device", e.target.value)}
                            >
                                <MenuItem value="">{localization.tts_system_default[lang]}</MenuItem>
                                {outputDevices.map((dev) => (
                                    <MenuItem key={dev.name} value={dev.name}>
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
                                sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", minWidth: 34, px: 1 }}
                                title={localization.tts_refresh_devices[lang]}
                            >
                                <RefreshIcon sx={{ fontSize: 16 }} />
                            </Button>
                        </div>
                    }
                />

                <SettingsRow
                    label={localization.tts_passthrough_title[lang]}
                    description={localization.tts_passthrough_desc[lang]}
                    vertical
                    control={
                        <SegmentedControl
                            value={passthroughMode}
                            onChange={(val) => setConfig("tts_passthrough_mode", val)}
                            options={[
                                { value: 0, label: "关闭（仅 TTS）" },
                                { value: 1, label: "智能直通（推荐）" },
                                { value: 2, label: "始终混合" },
                            ]}
                        />
                    }
                />

                {passthroughMode > 0 && (
                    <SettingsRow
                        label={localization.tts_passthrough_volume[lang]}
                        control={
                            <div className="flex items-center gap-2.5 w-48">
                                <Md3Slider
                                    min={10}
                                    max={150}
                                    step={5}
                                    value={state.config.tts_passthrough_volume ?? 100}
                                    onChange={(val) => setConfig("tts_passthrough_volume", val)}
                                />
                                <span className="text-xs font-mono text-p w-10 text-right">
                                    {state.config.tts_passthrough_volume ?? 100}%
                                </span>
                            </div>
                        }
                    />
                )}
            </SettingsSection>

            {/* 3. VRChat OSC Auto-Open-Mic */}
            <SettingsSection title={localization.tts_auto_open_mic_title[lang]}>
                <SettingsRow
                    label="TTS 播报时自动触发 VRChat 开麦"
                    description={localization.tts_auto_open_mic_desc[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.tts_auto_open_mic}
                            onChange={(val) => setConfig("tts_auto_open_mic", val)}
                        />
                    }
                />

                {state.config.tts_auto_open_mic && (
                    <SettingsRow
                        label="OSC 开麦触发模式"
                        vertical
                        control={
                            <SegmentedControl
                                value={(state.config.tts_osc_voice_mode || "toggle") as string}
                                onChange={(val) => setConfig("tts_osc_voice_mode", val)}
                                options={[
                                    { value: "toggle", label: localization.tts_osc_mode_toggle[lang] },
                                    { value: "hold", label: localization.tts_osc_mode_hold[lang] },
                                ]}
                            />
                        }
                    />
                )}
            </SettingsSection>

            {/* 4. Local Headphone Monitor */}
            <SettingsSection title={localization.tts_monitor_label[lang]}>
                <SettingsRow
                    label="本地耳机耳返监听"
                    description="让你自己也能在耳机中听到已发出的外语 TTS 效果"
                    control={
                        <SwitchControl
                            checked={!!state.config.tts_monitor_enabled}
                            onChange={(val) => setConfig("tts_monitor_enabled", val)}
                        />
                    }
                />

                {state.config.tts_monitor_enabled && (
                    <>
                        <SettingsRow
                            label={localization.tts_monitor_device[lang]}
                            control={
                                <Select
                                    size="small"
                                    sx={{ minWidth: 220, maxWidth: 300, height: 34 }}
                                    value={state.config.tts_monitor_device || ""}
                                    onChange={(e) => setConfig("tts_monitor_device", e.target.value)}
                                >
                                    <MenuItem value="">{localization.tts_system_default[lang]}</MenuItem>
                                    {outputDevices
                                        .filter((dev) => !dev.is_virtual)
                                        .map((dev) => (
                                            <MenuItem key={dev.name} value={dev.name}>
                                                {dev.name}
                                                {dev.default ? ` (${localization.default[lang]})` : ""}
                                            </MenuItem>
                                        ))}
                                </Select>
                            }
                        />
                        <SettingsRow
                            label="耳返监听音量"
                            control={
                                <div className="flex items-center gap-2.5 w-48">
                                    <Md3Slider
                                        min={10}
                                        max={120}
                                        step={5}
                                        value={state.config.tts_monitor_volume ?? 65}
                                        onChange={(val) => setConfig("tts_monitor_volume", val)}
                                    />
                                    <span className="text-xs font-mono text-p w-10 text-right">
                                        {state.config.tts_monitor_volume ?? 65}%
                                    </span>
                                </div>
                            }
                        />
                    </>
                )}
            </SettingsSection>
        </div>
    );
}
