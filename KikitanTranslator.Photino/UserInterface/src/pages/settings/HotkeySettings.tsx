import * as React from "react";
import { Button } from "@mui/material";
import { Keyboard as KeyboardIcon, DeleteOutline as ClearIcon } from "@mui/icons-material";
import { app_state, hotkey_bindings } from "../../util/constants";
import { localization } from "../../util/localization";
import { setConfig, setHotkeyRecording } from "../../util/photino";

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

    // Bare modifier allowed for PTT (e.g. RightAlt)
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
        Space: "Space",
        Tab: "Tab",
        CapsLock: "CapsLock",
        Backquote: "`",
        Insert: "Insert",
        Delete: "Delete",
        Home: "Home",
        End: "End",
        PageUp: "PageUp",
        PageDown: "PageDown",
        Pause: "Pause",
        ScrollLock: "ScrollLock",
        Minus: "-",
        Equal: "=",
        BracketLeft: "[",
        BracketRight: "]",
        Backslash: "\\",
        Semicolon: ";",
        Quote: "'",
        Comma: ",",
        Period: ".",
        Slash: "/",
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

    if (isBareMod) {
        return allowBareModifier ? token : null;
    }

    const parts: string[] = [];
    if (e.ctrlKey) parts.push("Ctrl");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");
    parts.push(token);
    return parts.join("+");
}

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

export default function HotkeySettings({ state }: { state: app_state }) {
    const lang = state.config.language;
    const hotkeys: hotkey_bindings = { ...DEFAULT_HOTKEYS, ...(state.config.hotkeys ?? {}) };
    const [recordingField, setRecordingField] = React.useState<HotkeyField | null>(null);

    const updateHotkeys = React.useCallback((patch: Partial<hotkey_bindings>) => {
        setConfig("hotkeys", { ...hotkeys, ...patch });
    }, [hotkeys]);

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
            // Browser MouseEvent.button: 3 = XButton1 (Back / Mouse4), 4 = XButton2 (Forward / Mouse5)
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

    const actionRows: { field: HotkeyField; label: string; desc: string }[] = [
        {
            field: "toggle_listening",
            label: localization.hk_toggle_listening[lang],
            desc: localization.hk_toggle_listening_desc[lang],
        },
        {
            field: "toggle_desktop_translation",
            label: localization.hk_toggle_desktop[lang],
            desc: localization.hk_toggle_desktop_desc[lang],
        },
        {
            field: "clear_overlay",
            label: localization.hk_clear_overlay[lang],
            desc: localization.hk_clear_overlay_desc[lang],
        },
        {
            field: "cycle_preset",
            label: localization.hk_cycle_preset[lang],
            desc: localization.hk_cycle_preset_desc[lang],
        },
    ];

    const quickPhraseFields: HotkeyField[] = [
        "quick_phrase_1",
        "quick_phrase_2",
        "quick_phrase_3",
        "quick_phrase_4",
        "quick_phrase_5",
    ];

    const renderRecorder = (field: HotkeyField, allowClear: boolean) => {
        const active = recordingField === field;
        const val = hotkeys[field] as string;
        return (
            <div className="flex items-center gap-1.5 shrink-0">
                <button
                    type="button"
                    onClick={() => setRecordingField(active ? null : field)}
                    className={`min-w-[136px] h-8 px-3 rounded-xl text-xs font-mono flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                        active
                            ? "border-[var(--accent-blue)] bg-[var(--accent-blue)]/20 text-[var(--accent-blue)] font-semibold"
                            : "border-[var(--border-glass-strong)] liquid-glass-well apple-text-primary hover:border-[var(--accent-blue)]"
                    }`}
                >
                    <KeyboardIcon sx={{ fontSize: 14 }} />
                    <span>
                        {active
                            ? localization.hk_press_any_key[lang]
                            : (val || localization.hk_unbound[lang])}
                    </span>
                </button>
                {allowClear && val && (
                    <button
                        type="button"
                        onClick={() => updateHotkeys({ [field]: "" })}
                        title={localization.hk_clear[lang]}
                        className="w-8 h-8 rounded-xl liquid-glass-clear flex items-center justify-center apple-text-secondary hover:text-red-400 transition-all cursor-pointer"
                    >
                        <ClearIcon sx={{ fontSize: 15 }} />
                    </button>
                )}
            </div>
        );
    };

    return (
        <div className="flex flex-col gap-5 max-w-2xl">
            {/* VR Headset Hands-Free Controls (Double-Tap Mute + Voice Commands + Chime) */}
            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-4">
                <p className="text-xs font-semibold apple-text-primary">
                    {localization.vr_handsfree_title[lang]}
                </p>

                <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-xs font-medium apple-text-primary">
                            {localization.vr_mute_double_tap[lang]}
                        </p>
                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                            {localization.vr_mute_double_tap_desc[lang]}
                        </p>
                    </div>
                    <AppleSwitch
                        checked={state.config.vr_mute_double_tap_toggle ?? true}
                        onChange={(val) => setConfig("vr_mute_double_tap_toggle", val)}
                    />
                </div>

                <div className="border-t apple-divider pt-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-xs font-medium apple-text-primary">
                            {localization.vr_voice_commands[lang]}
                        </p>
                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                            {localization.vr_voice_commands_desc[lang]}
                        </p>
                    </div>
                    <AppleSwitch
                        checked={state.config.vr_voice_commands_enabled ?? true}
                        onChange={(val) => setConfig("vr_voice_commands_enabled", val)}
                    />
                </div>

                <div className="border-t apple-divider pt-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-xs font-medium apple-text-primary">
                            {localization.vr_feedback_chime[lang]}
                        </p>
                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                            {localization.vr_feedback_chime_desc[lang]}
                        </p>
                    </div>
                    <AppleSwitch
                        checked={state.config.vr_feedback_chime_enabled ?? true}
                        onChange={(val) => setConfig("vr_feedback_chime_enabled", val)}
                    />
                </div>
            </div>

            {/* Push-to-Talk Card */}
            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold apple-text-primary">
                            {localization.ptt_title[lang]}
                        </p>
                        <p className="text-[11px] apple-text-secondary mt-0.5 leading-relaxed">
                            {localization.ptt_desc[lang]}
                        </p>
                    </div>
                    <AppleSwitch
                        checked={!!hotkeys.ptt_enabled}
                        onChange={(val) => updateHotkeys({ ptt_enabled: val })}
                    />
                </div>

                {hotkeys.ptt_enabled && (
                    <div className="border-t apple-divider pt-4 flex flex-col gap-4">
                        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-medium apple-text-primary">
                                    {localization.ptt_key_label[lang]}
                                </p>
                                <p className="text-[11px] apple-text-tertiary mt-0.5">
                                    {localization.ptt_key_hint[lang]}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {renderRecorder("ptt_key", false)}
                                <Button
                                    size="small"
                                    variant="outlined"
                                    onClick={() => updateHotkeys({ ptt_key: "Mouse4" })}
                                    sx={{ color: "var(--text-primary)", borderColor: "var(--border-glass-strong)", fontSize: "0.7rem", borderRadius: "10px", textTransform: "none", minWidth: 0, px: 1.5 }}
                                >
                                    Mouse4
                                </Button>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    onClick={() => updateHotkeys({ ptt_key: "Mouse5" })}
                                    sx={{ color: "var(--text-primary)", borderColor: "var(--border-glass-strong)", fontSize: "0.7rem", borderRadius: "10px", textTransform: "none", minWidth: 0, px: 1.5 }}
                                >
                                    Mouse5
                                </Button>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                            <span className="text-xs apple-text-secondary">
                                {localization.ptt_release_delay[lang]}
                            </span>
                            <div className="flex items-center gap-2.5 w-48">
                                <input
                                    type="range"
                                    min={100}
                                    max={800}
                                    step={50}
                                    value={hotkeys.ptt_release_delay_ms ?? 350}
                                    onChange={(e) => updateHotkeys({ ptt_release_delay_ms: parseInt(e.target.value, 10) })}
                                    className="apple-slider flex-1"
                                />
                                <span className="text-xs font-mono apple-text-primary w-12 text-right">
                                    {hotkeys.ptt_release_delay_ms ?? 350}ms
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Global Control Hotkeys */}
            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-3.5">
                <div>
                    <p className="text-xs font-semibold apple-text-primary">
                        {localization.hk_global_actions[lang]}
                    </p>
                    <p className="text-[11px] apple-text-secondary mt-0.5">
                        {localization.hk_global_actions_desc[lang]}
                    </p>
                </div>

                <div className="flex flex-col divide-y divide-[var(--border-glass)]">
                    {actionRows.map((row) => (
                        <div key={row.field} className="py-2.5 first:pt-1 last:pb-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-xs font-medium apple-text-primary">{row.label}</p>
                                <p className="text-[11px] apple-text-tertiary">{row.desc}</p>
                            </div>
                            {renderRecorder(row.field, true)}
                        </div>
                    ))}
                </div>
            </div>

            {/* Quick Phrase Hotkeys 1-5 */}
            <div className="liquid-glass-regular rounded-2xl p-4 md:p-5 flex flex-col gap-3.5">
                <div>
                    <p className="text-xs font-semibold apple-text-primary">
                        {localization.hk_quick_phrases[lang]}
                    </p>
                    <p className="text-[11px] apple-text-secondary mt-0.5">
                        {localization.hk_quick_phrases_desc[lang]}
                    </p>
                </div>

                <div className="flex flex-col divide-y divide-[var(--border-glass)]">
                    {quickPhraseFields.map((field, idx) => {
                        const preview = (state.config.quick_phrases ?? [])[idx];
                        return (
                            <div key={field} className="py-2.5 first:pt-1 last:pb-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-medium apple-text-primary">
                                        {localization.quick_phrases[lang]} #{idx + 1}
                                    </p>
                                    <p className="text-[11px] apple-text-tertiary truncate max-w-[300px]">
                                        {preview || localization.hk_phrase_empty[lang]}
                                    </p>
                                </div>
                                {renderRecorder(field, true)}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
