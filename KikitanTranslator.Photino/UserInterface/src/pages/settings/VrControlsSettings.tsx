import * as React from "react";
import { Button, IconButton, MenuItem, Select, TextField } from "@mui/material";
import {
    DeleteOutline as ClearIcon,
    History as ResetIcon,
    Keyboard as KeyboardIcon,
} from "@mui/icons-material";
import { app_state, hotkey_bindings } from "../../util/constants";
import { localization } from "../../util/localization";
import { setConfig, setHotkeyRecording } from "../../util/photino";
import { Md3Slider, SettingsRow, SettingsSection, SwitchControl } from "../../components/UiPrimitives";

type HotkeyField =
    | "ptt_key"
    | "toggle_listening"
    | "toggle_desktop_translation"
    | "clear_overlay"
    | "cycle_preset"
    | "quick_phrase_1"
    | "quick_phrase_2"
    | "quick_phrase_3"
    | "quick_phrase_4"
    | "quick_phrase_5";

const DEFAULT_HOTKEYS: hotkey_bindings = {
    ptt_enabled: false,
    ptt_key: "V",
    ptt_release_delay_ms: 350,
    toggle_listening: "",
    toggle_desktop_translation: "",
    clear_overlay: "",
    cycle_preset: "",
    quick_phrase_1: "",
    quick_phrase_2: "",
    quick_phrase_3: "",
    quick_phrase_4: "",
    quick_phrase_5: "",
};

function mapBrowserKeyToToken(e: KeyboardEvent): string | null {
    if (e.key === "Escape") return null;
    if (e.code === "AltRight") return "RightAlt";
    if (e.code === "AltLeft") return "LeftAlt";
    if (e.code === "ControlRight") return "RightCtrl";
    if (e.code === "ControlLeft") return "LeftCtrl";
    if (e.code === "ShiftRight") return "RightShift";
    if (e.code === "ShiftLeft") return "LeftShift";
    if (/^Key([A-Z])$/.test(e.code)) return e.code.slice(3);
    if (/^Digit([0-9])$/.test(e.code)) return e.code.slice(5);
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.code)) return e.code;
    if (/^Numpad([0-9])$/.test(e.code)) return e.code;
    const codeMap: Record<string, string> = {
        Space: "Space", Tab: "Tab", CapsLock: "CapsLock", Backquote: "`",
        Insert: "Insert", Delete: "Delete", Home: "Home", End: "End",
        PageUp: "PageUp", PageDown: "PageDown", Pause: "Pause", ScrollLock: "ScrollLock",
        Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]",
        Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
    };
    return codeMap[e.code] ?? null;
}

function formatCombo(e: KeyboardEvent, allowBareModifier: boolean): string | null {
    const token = mapBrowserKeyToToken(e);
    if (!token) return null;
    const isBareMod =
        token === "RightAlt" || token === "LeftAlt" ||
        token === "RightCtrl" || token === "LeftCtrl" ||
        token === "RightShift" || token === "LeftShift";
    if (isBareMod) return allowBareModifier ? token : null;
    const parts: string[] = [];
    if (e.ctrlKey) parts.push("Ctrl");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");
    parts.push(token);
    return parts.join("+");
}

export default function VrControlsSettings({ state }: { state: app_state }) {
    const lang = state.config.language;
    const hotkeys: hotkey_bindings = { ...DEFAULT_HOTKEYS, ...(state.config.hotkeys ?? {}) };
    const [recordingField, setRecordingField] = React.useState<HotkeyField | null>(null);

    const updateHotkeys = React.useCallback(
        (patch: Partial<hotkey_bindings>) => {
            setConfig("hotkeys", { ...hotkeys, ...patch });
        },
        [hotkeys]
    );

    React.useEffect(() => {
        setHotkeyRecording(recordingField !== null);
        return () => setHotkeyRecording(false);
    }, [recordingField]);

    React.useEffect(() => {
        if (!recordingField) return;
        const isPtt = recordingField === "ptt_key";
        const onKeyDown = (e: KeyboardEvent) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.key === "Escape") {
                setRecordingField(null);
                return;
            }
            if (e.key === "Backspace" && !isPtt) {
                updateHotkeys({ [recordingField]: "" });
                setRecordingField(null);
                return;
            }
            const combo = formatCombo(e, isPtt);
            if (!combo) return;
            updateHotkeys({ [recordingField]: combo });
            setRecordingField(null);
        };
        const onMouseDown = (e: MouseEvent) => {
            if (e.button === 3 || e.button === 4) {
                e.preventDefault();
                e.stopPropagation();
                const parts: string[] = [];
                if (e.ctrlKey) parts.push("Ctrl");
                if (e.altKey) parts.push("Alt");
                if (e.shiftKey) parts.push("Shift");
                parts.push(e.button === 3 ? "Mouse4" : "Mouse5");
                updateHotkeys({ [recordingField]: parts.join("+") });
                setRecordingField(null);
            }
        };
        window.addEventListener("keydown", onKeyDown, true);
        window.addEventListener("mousedown", onMouseDown, true);
        return () => {
            window.removeEventListener("keydown", onKeyDown, true);
            window.removeEventListener("mousedown", onMouseDown, true);
        };
    }, [recordingField, updateHotkeys]);

    const renderRecorder = (field: HotkeyField, allowClear: boolean) => {
        const active = recordingField === field;
        const val = hotkeys[field] as string;
        return (
            <div className="flex items-center gap-1.5 shrink-0">
                <button
                    type="button"
                    onClick={() => setRecordingField(active ? null : field)}
                    className={`min-w-[132px] h-8 px-2.5 rounded-lg text-xs font-mono flex items-center justify-center gap-1.5 border cursor-pointer transition-all ${
                        active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                            : "border-[var(--border-strong)] app-well text-p hover:border-[var(--accent)]"
                    }`}
                >
                    <KeyboardIcon sx={{ fontSize: 14 }} />
                    <span>{active ? localization.hk_press_any_key[lang] : val || localization.hk_unbound[lang]}</span>
                </button>
                {allowClear && val && (
                    <button
                        type="button"
                        onClick={() => updateHotkeys({ [field]: "" })}
                        title={localization.hk_clear[lang]}
                        className="w-8 h-8 rounded-lg status-pill-neutral hover:text-red-400 flex items-center justify-center cursor-pointer"
                    >
                        <ClearIcon sx={{ fontSize: 15 }} />
                    </button>
                )}
            </div>
        );
    };

    const actionRows: { field: HotkeyField; label: string; desc: string }[] = [
        { field: "toggle_listening", label: localization.hk_toggle_listening[lang], desc: localization.hk_toggle_listening_desc[lang] },
        { field: "toggle_desktop_translation", label: localization.hk_toggle_desktop[lang], desc: localization.hk_toggle_desktop_desc[lang] },
        { field: "clear_overlay", label: localization.hk_clear_overlay[lang], desc: localization.hk_clear_overlay_desc[lang] },
        { field: "cycle_preset", label: localization.hk_cycle_preset[lang], desc: localization.hk_cycle_preset_desc[lang] },
    ];

    const quickPhraseFields: HotkeyField[] = [
        "quick_phrase_1", "quick_phrase_2", "quick_phrase_3", "quick_phrase_4", "quick_phrase_5",
    ];

    return (
        <div className="flex flex-col gap-6 max-w-2xl">
            {/* 1. VR Headset Hands-Free Controls */}
            <SettingsSection title={localization.vr_handsfree_title[lang]}>
                <SettingsRow
                    label={localization.vr_mute_double_tap[lang]}
                    description={localization.vr_mute_double_tap_desc[lang]}
                    control={
                        <SwitchControl
                            checked={state.config.vr_mute_double_tap_toggle ?? true}
                            onChange={(val) => setConfig("vr_mute_double_tap_toggle", val)}
                        />
                    }
                />
                <SettingsRow
                    label={localization.vr_voice_commands[lang]}
                    description={localization.vr_voice_commands_desc[lang]}
                    control={
                        <SwitchControl
                            checked={state.config.vr_voice_commands_enabled ?? true}
                            onChange={(val) => setConfig("vr_voice_commands_enabled", val)}
                        />
                    }
                />
                <SettingsRow
                    label={localization.vr_feedback_chime[lang]}
                    description={localization.vr_feedback_chime_desc[lang]}
                    control={
                        <SwitchControl
                            checked={state.config.vr_feedback_chime_enabled ?? true}
                            onChange={(val) => setConfig("vr_feedback_chime_enabled", val)}
                        />
                    }
                />
            </SettingsSection>

            {/* 2. VRChat Chatbox Behavior */}
            <SettingsSection title="VRChat Chatbox 聊天框行为">
                <SettingsRow
                    label={localization.only_send_translation[lang]}
                    description={localization.do_not_send_original_tooltip[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.translation_only}
                            onChange={(val) => setConfig("translation_only", val)}
                        />
                    }
                />
                <SettingsRow
                    label={localization.disable_kikitan_when_muted[lang]}
                    description={localization.disable_kikitan_when_muted_tooltip[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.disable_when_muted}
                            onChange={(val) => setConfig("disable_when_muted", val)}
                        />
                    }
                />
                <SettingsRow
                    label={localization.send_to_chatbox_without_waiting[lang]}
                    description={localization.send_to_chatbox_without_waiting_tooltip[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.send_without_waiting_for_finish}
                            onChange={(val) => setConfig("send_without_waiting_for_finish", val)}
                        />
                    }
                />
                <SettingsRow
                    label={localization.chatbox_auto_split[lang]}
                    description={localization.chatbox_auto_split_desc[lang]}
                    control={
                        <SwitchControl
                            checked={state.config.chatbox_auto_split ?? true}
                            onChange={(val) => setConfig("chatbox_auto_split", val)}
                        />
                    }
                />
                <SettingsRow
                    label={localization.chatbox_update_speed[lang]}
                    control={
                        <Select
                            size="small"
                            sx={{ minWidth: 150, height: 34 }}
                            value={state.config.chatbox_wait_per_char_ms}
                            onChange={(e) => setConfig("chatbox_wait_per_char_ms", e.target.value)}
                        >
                            <MenuItem value={60}>{localization.slow[lang]}</MenuItem>
                            <MenuItem value={30}>{localization.medium[lang]}</MenuItem>
                            <MenuItem value={15}>{localization.fast[lang]}</MenuItem>
                        </Select>
                    }
                />
            </SettingsSection>

            {/* 3. Desktop Push-to-Talk & Global Hotkeys */}
            <SettingsSection title={localization.hotkeys_and_ptt[lang]}>
                <SettingsRow
                    label={localization.ptt_title[lang]}
                    description={localization.ptt_desc[lang]}
                    control={
                        <SwitchControl
                            checked={!!hotkeys.ptt_enabled}
                            onChange={(val) => updateHotkeys({ ptt_enabled: val })}
                        />
                    }
                />
                {hotkeys.ptt_enabled && (
                    <>
                        <SettingsRow
                            label={localization.ptt_key_label[lang]}
                            description={localization.ptt_key_hint[lang]}
                            control={
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {renderRecorder("ptt_key", false)}
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={() => updateHotkeys({ ptt_key: "Mouse4" })}
                                        sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.7rem", minWidth: 0, px: 1.2 }}
                                    >
                                        Mouse4
                                    </Button>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={() => updateHotkeys({ ptt_key: "Mouse5" })}
                                        sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.7rem", minWidth: 0, px: 1.2 }}
                                    >
                                        Mouse5
                                    </Button>
                                </div>
                            }
                        />
                        <SettingsRow
                            label={localization.ptt_release_delay[lang]}
                            control={
                                <div className="flex items-center gap-2.5 w-48">
                                    <Md3Slider
                                        min={100}
                                        max={800}
                                        step={50}
                                        value={hotkeys.ptt_release_delay_ms ?? 350}
                                        onChange={(val) => updateHotkeys({ ptt_release_delay_ms: val })}
                                    />
                                    <span className="text-xs font-mono text-p w-12 text-right">
                                        {hotkeys.ptt_release_delay_ms ?? 350}ms
                                    </span>
                                </div>
                            }
                        />
                    </>
                )}

                {actionRows.map((row) => (
                    <SettingsRow
                        key={row.field}
                        label={row.label}
                        description={row.desc}
                        control={renderRecorder(row.field, true)}
                    />
                ))}

                {quickPhraseFields.map((field, idx) => {
                    const preview = (state.config.quick_phrases ?? [])[idx];
                    return (
                        <SettingsRow
                            key={field}
                            label={`${localization.quick_phrases[lang]} #${idx + 1}`}
                            description={preview || localization.hk_phrase_empty[lang]}
                            control={renderRecorder(field, true)}
                        />
                    );
                })}
            </SettingsSection>

            {/* 4. OSC Ports & SlimeVR Dual Dispatch */}
            <SettingsSection title={`${localization.osc_address[lang]} / ${localization.osc_port[lang]}`}>
                <div className="px-4 py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="text-[11px] text-s mb-1 block">{localization.osc_address[lang]}</label>
                        <div className="flex items-center gap-1.5">
                            <TextField
                                size="small"
                                fullWidth
                                value={state.config.osc_address || "127.0.0.1"}
                                onChange={(e) => setConfig("osc_address", e.target.value)}
                            />
                            <IconButton
                                size="small"
                                disabled={!state.config.osc_address || state.config.osc_address === "127.0.0.1"}
                                onClick={() => setConfig("osc_address", "127.0.0.1")}
                                sx={{ color: "var(--text-secondary)", border: "1px solid var(--border-strong)", borderRadius: "8px" }}
                            >
                                <ResetIcon fontSize="small" />
                            </IconButton>
                        </div>
                    </div>
                    <div>
                        <label className="text-[11px] text-s mb-1 block">{localization.osc_port[lang]}</label>
                        <div className="flex items-center gap-1.5">
                            <TextField
                                size="small"
                                type="number"
                                fullWidth
                                value={state.config.osc_port || 9000}
                                onChange={(e) => setConfig("osc_port", parseInt(e.target.value, 10) || 9000)}
                            />
                            <IconButton
                                size="small"
                                disabled={state.config.osc_port === 9000}
                                onClick={() => setConfig("osc_port", 9000)}
                                sx={{ color: "var(--text-secondary)", border: "1px solid var(--border-strong)", borderRadius: "8px" }}
                            >
                                <ResetIcon fontSize="small" />
                            </IconButton>
                        </div>
                    </div>
                </div>

                <SettingsRow
                    label={localization.osc_secondary_port[lang]}
                    description={localization.osc_slimevr_tip[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.osc_enable_dual_dispatch}
                            onChange={(val) => setConfig("osc_enable_dual_dispatch", val)}
                        />
                    }
                />

                <div className="px-4 py-3 flex items-center gap-2.5 flex-wrap">
                    <TextField
                        size="small"
                        type="number"
                        placeholder="9002"
                        value={state.config.osc_secondary_port || ""}
                        onChange={(e) => setConfig("osc_secondary_port", parseInt(e.target.value, 10) || 0)}
                        sx={{ width: 120 }}
                    />
                    <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                            setConfig("osc_secondary_port", 9002);
                            setConfig("osc_enable_dual_dispatch", true);
                        }}
                        sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.75rem" }}
                    >
                        SlimeVR 9002 一键配置
                    </Button>
                </div>
            </SettingsSection>
        </div>
    );
}
