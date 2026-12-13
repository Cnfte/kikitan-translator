import * as React from "react";
import { Button, ButtonBase, MenuItem, Select } from "@mui/material";
import {
    Check as CheckIcon,
    DarkMode as DarkModeIcon,
    LightMode as LightModeIcon,
    Refresh as RefreshIcon,
    DescriptionOutlined as ChangelogIcon,
    FolderOpen as FolderIcon,
} from "@mui/icons-material";
import { motion } from "framer-motion";
import { app_state } from "../../util/constants";
import { localization } from "../../util/localization";
import { openURL, requestCheckUpdate, setConfig } from "../../util/photino";
import { MD3_SEED_PRESETS, Md3SeedId } from "../../util/md3Theme";
import {
    MD3_SPRING_FAST,
    SectionNotice,
    SettingsRow,
    SettingsSection,
    SwitchControl,
} from "../../components/UiPrimitives";

type Props = {
    state: app_state;
    md3Seed: Md3SeedId;
    onChangeMd3Seed: (seed: Md3SeedId) => void;
    onOpenChangelogs?: () => void;
    onUpdateFound?: (remoteVersion: string) => void;
};

export default function GeneralSettings({
    state,
    md3Seed,
    onChangeMd3Seed,
    onOpenChangelogs,
    onUpdateFound,
}: Props) {
    const lang = state.config.language;
    const [checkingUpdate, setCheckingUpdate] = React.useState(false);
    const [updateCheckMsg, setUpdateCheckMsg] = React.useState<string | null>(null);
    const [updateCheckTone, setUpdateCheckTone] = React.useState<"neutral" | "success" | "error">("neutral");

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

    return (
        <div className="flex flex-col gap-6 max-w-2xl">
            {/* 1. Material You Dynamic Theme & Dark/Light Mode */}
            <SettingsSection
                title="Material You 主题与动态配色"
                description="遵循 Material Design 3 色彩阶梯体系，支持实时切换动态主题色与深浅模式"
            >
                <SettingsRow
                    label="动态主题色（Material You Seed）"
                    description="一键切换整套界面的主色、容器色与表面色调层次，无需重启"
                    vertical
                    control={
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                            {MD3_SEED_PRESETS.map((preset) => {
                                const selected = md3Seed === preset.id;
                                return (
                                    <ButtonBase
                                        key={preset.id}
                                        onClick={() => onChangeMd3Seed(preset.id)}
                                        sx={{
                                            p: 1.25,
                                            borderRadius: "16px",
                                            flexDirection: "column",
                                            gap: 0.9,
                                            border: "1.5px solid",
                                            borderColor: selected
                                                ? "var(--md-sys-color-primary)"
                                                : "var(--md-sys-color-outline-variant)",
                                            backgroundColor: selected
                                                ? "var(--md-sys-color-secondary-container)"
                                                : "var(--md-sys-color-surface-container-high)",
                                            transition: "all 200ms cubic-bezier(0.2, 0, 0, 1)",
                                        }}
                                    >
                                        <div
                                            className="relative w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0"
                                            style={{
                                                background: `linear-gradient(135deg, ${preset.swatch} 50%, ${preset.swatchSecondary} 50%)`,
                                            }}
                                        >
                                            {selected && (
                                                <motion.span
                                                    initial={{ scale: 0 }}
                                                    animate={{ scale: 1 }}
                                                    transition={MD3_SPRING_FAST}
                                                    className="w-6 h-6 rounded-full flex items-center justify-center"
                                                    style={{
                                                        backgroundColor: "var(--md-sys-color-primary)",
                                                        color: "var(--md-sys-color-on-primary)",
                                                    }}
                                                >
                                                    <CheckIcon sx={{ fontSize: 15 }} />
                                                </motion.span>
                                            )}
                                        </div>
                                        <span
                                            className="text-[11px] font-medium truncate max-w-full"
                                            style={{
                                                color: selected
                                                    ? "var(--md-sys-color-on-secondary-container)"
                                                    : "var(--md-sys-color-on-surface)",
                                            }}
                                        >
                                            {preset.name.split(" ")[0]}
                                        </span>
                                    </ButtonBase>
                                );
                            })}
                        </div>
                    }
                />

                <SettingsRow
                    label="深浅外观模式"
                    description="桌面端与悬浮字幕窗配色实时同步"
                    vertical
                    control={
                        <div className="grid grid-cols-2 gap-3">
                            <ButtonBase
                                onClick={() => setConfig("light_mode", false)}
                                sx={{
                                    p: 1.5,
                                    borderRadius: "16px",
                                    justifyContent: "flex-start",
                                    textAlign: "left",
                                    gap: 1.5,
                                    border: "1.5px solid",
                                    borderColor: !state.config.light_mode
                                        ? "var(--md-sys-color-primary)"
                                        : "var(--md-sys-color-outline-variant)",
                                    backgroundColor: !state.config.light_mode
                                        ? "var(--md-sys-color-primary-container)"
                                        : "var(--md-sys-color-surface-container-high)",
                                    color: !state.config.light_mode
                                        ? "var(--md-sys-color-on-primary-container)"
                                        : "var(--md-sys-color-on-surface)",
                                    transition: "all 200ms cubic-bezier(0.2, 0, 0, 1)",
                                }}
                            >
                                <div className="w-9 h-9 rounded-full bg-[#141218] text-[#D0BCFF] border border-white/15 flex items-center justify-center shrink-0">
                                    <DarkModeIcon sx={{ fontSize: 18 }} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[13px] font-semibold leading-tight">
                                        {localization.theme_dark_clean[lang]}
                                    </p>
                                    <p className="text-[11px] opacity-75 mt-0.5">Material Dark</p>
                                </div>
                                {!state.config.light_mode && <CheckIcon sx={{ fontSize: 18 }} />}
                            </ButtonBase>

                            <ButtonBase
                                onClick={() => setConfig("light_mode", true)}
                                sx={{
                                    p: 1.5,
                                    borderRadius: "16px",
                                    justifyContent: "flex-start",
                                    textAlign: "left",
                                    gap: 1.5,
                                    border: "1.5px solid",
                                    borderColor: state.config.light_mode
                                        ? "var(--md-sys-color-primary)"
                                        : "var(--md-sys-color-outline-variant)",
                                    backgroundColor: state.config.light_mode
                                        ? "var(--md-sys-color-primary-container)"
                                        : "var(--md-sys-color-surface-container-high)",
                                    color: state.config.light_mode
                                        ? "var(--md-sys-color-on-primary-container)"
                                        : "var(--md-sys-color-on-surface)",
                                    transition: "all 200ms cubic-bezier(0.2, 0, 0, 1)",
                                }}
                            >
                                <div className="w-9 h-9 rounded-full bg-[#FEF7FF] text-[#6750A4] border border-black/15 flex items-center justify-center shrink-0">
                                    <LightModeIcon sx={{ fontSize: 18 }} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-[13px] font-semibold leading-tight">
                                        {localization.theme_light_clean[lang]}
                                    </p>
                                    <p className="text-[11px] opacity-75 mt-0.5">Material Light</p>
                                </div>
                                {state.config.light_mode && <CheckIcon sx={{ fontSize: 18 }} />}
                            </ButtonBase>
                        </div>
                    }
                />

                <SettingsRow
                    label={localization.language_settings[lang]}
                    description="主界面菜单与提示文案的显示语言"
                    control={
                        <Select
                            size="small"
                            sx={{ minWidth: 150, height: 36 }}
                            value={lang}
                            onChange={(e) => setConfig("language", e.target.value)}
                        >
                            <MenuItem value="cn">简体中文</MenuItem>
                            <MenuItem value="en">English</MenuItem>
                            <MenuItem value="jp">日本語</MenuItem>
                            <MenuItem value="kr">한국어</MenuItem>
                        </Select>
                    }
                />
            </SettingsSection>

            {/* 2. Startup & System Tray */}
            <SettingsSection title={localization.startup_and_tray_title[lang]}>
                <SettingsRow
                    label={localization.auto_start_listening[lang]}
                    description={localization.auto_start_listening_desc[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.auto_start_listening}
                            onChange={(val) => setConfig("auto_start_listening", val)}
                        />
                    }
                />
                <SettingsRow
                    label={localization.launch_on_startup[lang]}
                    description={localization.launch_on_startup_desc[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.launch_on_startup}
                            onChange={(val) => setConfig("launch_on_startup", val)}
                        />
                    }
                />
                <SettingsRow
                    label={localization.minimize_to_tray[lang]}
                    description={localization.minimize_to_tray_desc[lang]}
                    control={
                        <SwitchControl
                            checked={!!state.config.minimize_to_tray_on_close}
                            onChange={(val) => setConfig("minimize_to_tray_on_close", val)}
                        />
                    }
                />
            </SettingsSection>

            {/* 3. About & Software Update */}
            <SettingsSection title={localization.software_update[lang]}>
                <SettingsRow
                    label={`Kikitan Translator v${state.app_version}`}
                    description={
                        updateCheckMsg ??
                        localization.current_version_label[lang].replace("{version}", state.app_version)
                    }
                    control={
                        <div className="flex items-center gap-2 flex-wrap">
                            {onOpenChangelogs && (
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<ChangelogIcon sx={{ fontSize: 15 }} />}
                                    onClick={onOpenChangelogs}
                                    sx={{ borderColor: "var(--md-sys-color-outline)", color: "var(--md-sys-color-on-surface)", fontSize: "0.75rem" }}
                                >
                                    {localization.view_changelogs[lang]}
                                </Button>
                            )}
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<FolderIcon sx={{ fontSize: 15 }} />}
                                onClick={() => openURL("LOGFILES")}
                                sx={{ borderColor: "var(--md-sys-color-outline)", color: "var(--md-sys-color-on-surface)", fontSize: "0.75rem" }}
                            >
                                {localization.open_logs[lang]}
                            </Button>
                            <Button
                                size="small"
                                variant="contained"
                                disabled={checkingUpdate}
                                onClick={handleCheckUpdate}
                                startIcon={<RefreshIcon sx={{ fontSize: 15 }} className={checkingUpdate ? "animate-spin" : ""} />}
                                sx={{
                                    bgcolor: "var(--md-sys-color-primary)",
                                    color: "var(--md-sys-color-on-primary)",
                                    "&:hover": { bgcolor: "var(--md-sys-color-primary)", opacity: 0.92 },
                                    fontSize: "0.75rem",
                                    fontWeight: 600,
                                }}
                            >
                                {checkingUpdate
                                    ? localization.checking_update[lang]
                                    : localization.check_for_updates[lang]}
                            </Button>
                        </div>
                    }
                />
                {updateCheckMsg && updateCheckTone !== "neutral" && (
                    <div className="px-4 py-3">
                        <SectionNotice tone={updateCheckTone === "error" ? "error" : "success"}>
                            {updateCheckMsg}
                        </SectionNotice>
                    </div>
                )}
            </SettingsSection>
        </div>
    );
}
