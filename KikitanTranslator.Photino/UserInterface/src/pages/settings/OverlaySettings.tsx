import { Button, ButtonBase } from "@mui/material";
import { Check as CheckIcon, FolderOpen as FolderIcon } from "@mui/icons-material";
import { motion } from "framer-motion";
import { app_state } from "../../util/constants";
import { localization } from "../../util/localization";
import { openURL, overlayAction, setConfig } from "../../util/photino";
import {
    MD3_SPRING_FAST,
    Md3Slider,
    SectionNotice,
    SettingsRow,
    SettingsSection,
    SwitchControl,
} from "../../components/UiPrimitives";

export default function OverlaySettings({ state }: { state: app_state }) {
    const lang = state.config.language;
    const currentPos = state.config.overlay_position ?? 0;
    const currentOpacity = state.config.glass_opacity ?? 55;
    const currentScale = state.config.overlay_scale ?? 100;
    const vrDistance = state.config.vr_overlay_distance ?? 150;
    const vrVertical = state.config.vr_overlay_vertical ?? -42;
    const vrHorizontal = state.config.vr_overlay_horizontal ?? 0;
    const vrWidth = state.config.vr_overlay_width ?? 68;

    // 3x2 visual screen anchor grid matching OverlayServer position indices (0..5)
    const positionGrid = [
        { value: 4, label: localization.overlay_pos_top_left[lang] },
        { value: 3, label: localization.overlay_pos_top_center[lang] },
        { value: 5, label: localization.overlay_pos_top_right[lang] },
        { value: 1, label: localization.overlay_pos_bottom_left[lang] },
        { value: 0, label: localization.overlay_pos_bottom_center[lang] },
        { value: 2, label: localization.overlay_pos_bottom_right[lang] },
    ];

    return (
        <div className="flex flex-col gap-6 max-w-2xl">
            {/* 1. PC Desktop Subtitle Window */}
            <SettingsSection
                title={localization.desktop_overlay_enabled[lang]}
                description={localization.desktop_overlay_enabled_desc[lang]}
            >
                <SettingsRow
                    label="启用 PC 桌面聚合字幕窗"
                    description="关闭后仅隐藏电脑屏幕上的悬浮窗，不影响 SteamVR 头显内字幕"
                    control={
                        <SwitchControl
                            checked={state.config.desktop_overlay_enabled ?? true}
                            onChange={(val) => setConfig("desktop_overlay_enabled", val)}
                        />
                    }
                />

                {(state.config.desktop_overlay_enabled ?? true) && (
                    <>
                        <SettingsRow
                            label={localization.overlay_position[lang]}
                            description="点击下方屏幕方位图，直观选择桌面字幕锚点"
                            vertical
                            control={
                                <div
                                    className="p-3 rounded-2xl grid grid-cols-3 gap-2.5 w-full border"
                                    style={{
                                        backgroundColor: "var(--md-sys-color-surface-container-highest)",
                                        borderColor: "var(--md-sys-color-outline-variant)",
                                    }}
                                >
                                    {positionGrid.map((cell) => {
                                        const active = currentPos === cell.value;
                                        return (
                                            <ButtonBase
                                                key={cell.value}
                                                onClick={() => setConfig("overlay_position", cell.value)}
                                                sx={{
                                                    height: 46,
                                                    borderRadius: "14px",
                                                    fontSize: "0.8rem",
                                                    fontWeight: active ? 600 : 500,
                                                    gap: 0.75,
                                                    border: "1.5px solid",
                                                    borderColor: active
                                                        ? "var(--md-sys-color-primary)"
                                                        : "var(--md-sys-color-outline-variant)",
                                                    backgroundColor: active
                                                        ? "var(--md-sys-color-primary-container)"
                                                        : "var(--md-sys-color-surface-container-low)",
                                                    color: active
                                                        ? "var(--md-sys-color-on-primary-container)"
                                                        : "var(--md-sys-color-on-surface-variant)",
                                                    transition: "all 200ms cubic-bezier(0.2, 0, 0, 1)",
                                                }}
                                            >
                                                {active && (
                                                    <motion.span
                                                        initial={{ scale: 0 }}
                                                        animate={{ scale: 1 }}
                                                        transition={MD3_SPRING_FAST}
                                                        className="flex"
                                                    >
                                                        <CheckIcon sx={{ fontSize: 16 }} />
                                                    </motion.span>
                                                )}
                                                <span>{cell.label}</span>
                                            </ButtonBase>
                                        );
                                    })}
                                </div>
                            }
                        />

                        <SettingsRow
                            label={localization.overlay_scale[lang]}
                            control={
                                <div className="flex items-center gap-3 w-56">
                                    <Md3Slider
                                        min={75}
                                        max={150}
                                        step={5}
                                        value={currentScale}
                                        onChange={(val) => setConfig("overlay_scale", val)}
                                    />
                                    <span className="font-mono text-xs font-semibold text-p w-11 text-right">
                                        {currentScale}%
                                    </span>
                                </div>
                            }
                        />
                    </>
                )}

                <SettingsRow
                    label={localization.overlay_translation_only[lang]}
                    description={localization.overlay_translation_only_desc[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.overlay_translation_only}
                            onChange={(val) => setConfig("overlay_translation_only", val)}
                        />
                    }
                />

                <SettingsRow
                    label={localization.overlay_show_lang_tag[lang]}
                    description={localization.overlay_show_lang_tag_desc[lang]}
                    control={
                        <SwitchControl
                            checked={state.config.overlay_show_lang_tag ?? true}
                            onChange={(val) => setConfig("overlay_show_lang_tag", val)}
                        />
                    }
                />

                <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5">
                        <Button
                            size="small"
                            variant="contained"
                            onClick={() => overlayAction("preview")}
                            sx={{
                                bgcolor: "var(--md-sys-color-primary)",
                                color: "var(--md-sys-color-on-primary)",
                                "&:hover": { bgcolor: "var(--md-sys-color-primary)", opacity: 0.92 },
                                fontSize: "0.78rem",
                                fontWeight: 600,
                            }}
                        >
                            {localization.overlay_preview[lang]}
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            onClick={() => overlayAction("clear")}
                            sx={{
                                borderColor: "var(--md-sys-color-outline)",
                                color: "var(--md-sys-color-on-surface)",
                                fontSize: "0.78rem",
                            }}
                        >
                            {localization.overlay_clear[lang]}
                        </Button>
                    </div>
                    <span className="text-[11px] text-s">
                        鼠标悬停在桌面字幕上时自动暂停隐藏倒计时
                    </span>
                </div>
            </SettingsSection>

            {/* 2. Shared Subtitle Card Opacity (PC + VR) */}
            <SettingsSection
                title={localization.overlay_opacity_label[lang]}
                description={localization.overlay_opacity_desc[lang]}
            >
                <div className="px-4 py-4 flex flex-col gap-3.5">
                    <div className="flex items-center justify-between gap-3">
                        <Md3Slider
                            min={0}
                            max={100}
                            step={5}
                            value={currentOpacity}
                            onChange={(val) => setConfig("glass_opacity", val)}
                        />
                        <span className="font-mono text-xs font-semibold text-p w-12 text-right">
                            {currentOpacity}%
                        </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        {[
                            { val: 15, label: "15% 轻透" },
                            { val: 40, label: "40% 柔和" },
                            { val: 65, label: "65% 均衡" },
                            { val: 85, label: "85% 高对比" },
                            { val: 100, label: "100% 浓厚" },
                        ].map((preset) => {
                            const active = currentOpacity === preset.val;
                            return (
                                <ButtonBase
                                    key={preset.val}
                                    onClick={() => setConfig("glass_opacity", preset.val)}
                                    sx={{
                                        height: 30,
                                        px: 1.5,
                                        borderRadius: "9999px",
                                        fontSize: "0.74rem",
                                        fontWeight: active ? 600 : 500,
                                        gap: 0.5,
                                        border: "1px solid",
                                        borderColor: active
                                            ? "transparent"
                                            : "var(--md-sys-color-outline-variant)",
                                        backgroundColor: active
                                            ? "var(--md-sys-color-secondary-container)"
                                            : "var(--md-sys-color-surface-container-high)",
                                        color: active
                                            ? "var(--md-sys-color-on-secondary-container)"
                                            : "var(--md-sys-color-on-surface-variant)",
                                    }}
                                >
                                    {active && <CheckIcon sx={{ fontSize: 13 }} />}
                                    <span>{preset.label}</span>
                                </ButtonBase>
                            );
                        })}
                    </div>
                </div>
            </SettingsSection>

            {/* 3. SteamVR Headset Overlay Live Layout & Diagnostics */}
            <SettingsSection
                title={localization.vr_overlay_layout_title[lang]}
                description={localization.vr_overlay_layout_desc[lang]}
                action={
                    <button
                        type="button"
                        onClick={() => {
                            setConfig("vr_overlay_distance", 150);
                            setConfig("vr_overlay_vertical", -42);
                            setConfig("vr_overlay_horizontal", 0);
                            setConfig("vr_overlay_width", 68);
                        }}
                        className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                        恢复默认位置
                    </button>
                }
            >
                <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-s">眼前距离 (Depth)</span>
                            <span className="font-mono font-semibold text-p">{(vrDistance / 100).toFixed(2)} m</span>
                        </div>
                        <Md3Slider
                            min={80}
                            max={250}
                            step={5}
                            value={vrDistance}
                            onChange={(val) => setConfig("vr_overlay_distance", val)}
                            className="w-full"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-s">上下高度 (Vertical)</span>
                            <span className="font-mono font-semibold text-p">
                                {vrVertical >= 0 ? `+${(vrVertical / 100).toFixed(2)}` : (vrVertical / 100).toFixed(2)} m
                            </span>
                        </div>
                        <Md3Slider
                            min={-80}
                            max={60}
                            step={2}
                            value={vrVertical}
                            onChange={(val) => setConfig("vr_overlay_vertical", val)}
                            className="w-full"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-s">左右偏移 (Horizontal)</span>
                            <span className="font-mono font-semibold text-p">
                                {vrHorizontal >= 0 ? `+${(vrHorizontal / 100).toFixed(2)}` : (vrHorizontal / 100).toFixed(2)} m
                            </span>
                        </div>
                        <Md3Slider
                            min={-60}
                            max={60}
                            step={2}
                            value={vrHorizontal}
                            onChange={(val) => setConfig("vr_overlay_horizontal", val)}
                            className="w-full"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-s">字幕面板宽度 (Width)</span>
                            <span className="font-mono font-semibold text-p">{(vrWidth / 100).toFixed(2)} m</span>
                        </div>
                        <Md3Slider
                            min={35}
                            max={120}
                            step={2}
                            value={vrWidth}
                            onChange={(val) => setConfig("vr_overlay_width", val)}
                            className="w-full"
                        />
                    </div>
                </div>

                <div className="px-4 py-4 flex flex-col gap-3">
                    <SectionNotice tone="success">
                        {localization.vr_overlay_status_desc[lang]}
                    </SectionNotice>
                    <div>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<FolderIcon sx={{ fontSize: 15 }} />}
                            onClick={() => openURL("LOGFILES")}
                            sx={{
                                borderColor: "var(--md-sys-color-outline)",
                                color: "var(--md-sys-color-on-surface)",
                                fontSize: "0.78rem",
                            }}
                        >
                            打开悬浮窗诊断日志目录 (overlay.log)
                        </Button>
                    </div>
                </div>
            </SettingsSection>
        </div>
    );
}
