import * as React from "react";
import { ButtonBase } from "@mui/material";
import {
    Tune as GeneralIcon,
    Translate as EngineIcon,
    Key as KeyIcon,
    RecordVoiceOver as VoiceIcon,
    Subtitles as OverlayIcon,
    SportsEsports as VrIcon,
    Router as NetworkIcon,
} from "@mui/icons-material";
import { motion } from "framer-motion";

import { app_state } from "../util/constants";
import { localization } from "../util/localization";
import { Md3SeedId } from "../util/md3Theme";
import { MD3_EMPHASIZED_EASE, MD3_SPRING_SPATIAL } from "../components/UiPrimitives";
import GeneralSettings from "./settings/GeneralSettings";
import EngineSettings from "./settings/EngineSettings";
import ApiSettings from "./settings/ApiSettings";
import VoiceTtsSettings from "./settings/VoiceTtsSettings";
import OverlaySettings from "./settings/OverlaySettings";
import VrControlsSettings from "./settings/VrControlsSettings";
import NetworkAdvancedSettings from "./settings/NetworkAdvancedSettings";

export type SettingsPaneId = "general" | "engines" | "api" | "voice" | "overlays" | "vrchat" | "network";

type SettingsProps = {
    state: app_state;
    md3Seed: Md3SeedId;
    micLevel?: number;
    requestedPane?: { pane: SettingsPaneId; seq: number } | null;
    onChangeMd3Seed: (seed: Md3SeedId) => void;
    onOpenChangelogs?: () => void;
    onOpenGuide?: () => void;
    onUpdateFound?: (remoteVersion: string) => void;
};

const LAST_PANE_KEY = "kikitan_last_settings_pane_v2";
const VALID_PANES: SettingsPaneId[] = ["general", "engines", "api", "voice", "overlays", "vrchat", "network"];

export default function SettingsPage({
    state,
    md3Seed,
    micLevel = 0,
    requestedPane,
    onChangeMd3Seed,
    onOpenChangelogs,
    onOpenGuide,
    onUpdateFound,
}: SettingsProps) {
    const lang = state.config.language;
    const [pane, setPane] = React.useState<SettingsPaneId>(() => {
        if (requestedPane && VALID_PANES.includes(requestedPane.pane)) {
            return requestedPane.pane;
        }
        const saved = localStorage.getItem(LAST_PANE_KEY) as SettingsPaneId | null;
        if (saved && VALID_PANES.includes(saved)) {
            return saved;
        }
        return "general";
    });

    React.useEffect(() => {
        if (requestedPane && VALID_PANES.includes(requestedPane.pane)) {
            setPane(requestedPane.pane);
            localStorage.setItem(LAST_PANE_KEY, requestedPane.pane);
        }
    }, [requestedPane]);

    const selectPane = (next: SettingsPaneId) => {
        setPane(next);
        localStorage.setItem(LAST_PANE_KEY, next);
    };

    const navGroups: { group: string; items: { id: SettingsPaneId; icon: React.ReactNode; label: string }[] }[] = [
        {
            group: "基础与引擎",
            items: [
                { id: "general", icon: <GeneralIcon sx={{ fontSize: 18 }} />, label: localization.settings_pane_general[lang] },
                { id: "engines", icon: <EngineIcon sx={{ fontSize: 18 }} />, label: localization.settings_pane_engines[lang] },
                { id: "api", icon: <KeyIcon sx={{ fontSize: 18 }} />, label: localization.settings_pane_api[lang] },
            ],
        },
        {
            group: "音频与 VRChat",
            items: [
                { id: "voice", icon: <VoiceIcon sx={{ fontSize: 18 }} />, label: localization.settings_pane_voice[lang] },
                { id: "overlays", icon: <OverlayIcon sx={{ fontSize: 18 }} />, label: localization.settings_pane_overlays[lang] },
                { id: "vrchat", icon: <VrIcon sx={{ fontSize: 18 }} />, label: localization.settings_pane_vrchat[lang] },
            ],
        },
        {
            group: "网络",
            items: [
                { id: "network", icon: <NetworkIcon sx={{ fontSize: 18 }} />, label: localization.settings_pane_network[lang] },
            ],
        },
    ];

    const allItems = navGroups.flatMap((g) => g.items);
    const currentItem = allItems.find((i) => i.id === pane) ?? allItems[0];

    return (
        <div className="flex flex-col md:flex-row h-full w-full overflow-hidden select-none">
            {/* Compact Horizontal Tab Strip on Narrow Windows (<768px) */}
            <div
                className="flex md:hidden items-center gap-1.5 px-3 py-2 border-b border-hairline overflow-x-auto shrink-0"
                style={{ backgroundColor: "var(--md-sys-color-surface-container-low)" }}
            >
                {allItems.map((item) => {
                    const active = pane === item.id;
                    return (
                        <ButtonBase
                            key={item.id}
                            onClick={() => selectPane(item.id)}
                            sx={{
                                height: 32,
                                px: 1.5,
                                borderRadius: "9999px",
                                gap: 0.7,
                                fontSize: "0.76rem",
                                fontWeight: active ? 600 : 500,
                                whiteSpace: "nowrap",
                                flexShrink: 0,
                                backgroundColor: active
                                    ? "var(--md-sys-color-secondary-container)"
                                    : "transparent",
                                color: active
                                    ? "var(--md-sys-color-on-secondary-container)"
                                    : "var(--md-sys-color-on-surface-variant)",
                            }}
                        >
                            {item.icon}
                            <span>{item.label}</span>
                        </ButtonBase>
                    );
                })}
            </div>

            {/* Single Clean MD3 Navigation Sidebar on Desktop (>=768px) */}
            <aside
                className="hidden md:flex w-48 lg:w-52 shrink-0 border-r border-hairline px-3 py-3.5 flex-col justify-between overflow-y-auto"
                style={{ backgroundColor: "var(--md-sys-color-surface-container-low)" }}
            >
                <div className="flex flex-col gap-4">
                    {navGroups.map((group) => (
                        <div key={group.group} className="flex flex-col gap-1">
                            <p
                                className="px-3 pb-1 text-[11px] font-semibold tracking-wider"
                                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                            >
                                {group.group}
                            </p>
                            {group.items.map((item) => {
                                const active = pane === item.id;
                                return (
                                    <div key={item.id} className="relative">
                                        {active && (
                                            <motion.span
                                                layoutId="md3-settings-drawer-pill"
                                                transition={MD3_SPRING_SPATIAL}
                                                className="absolute inset-0 rounded-full"
                                                style={{
                                                    backgroundColor: "var(--md-sys-color-secondary-container)",
                                                }}
                                            />
                                        )}
                                        <ButtonBase
                                            onClick={() => selectPane(item.id)}
                                            sx={{
                                                width: "100%",
                                                justifyContent: "flex-start",
                                                gap: 1.4,
                                                px: 1.6,
                                                py: 1.05,
                                                borderRadius: "9999px",
                                                position: "relative",
                                                zIndex: 1,
                                                fontSize: "0.81rem",
                                                fontWeight: active ? 600 : 500,
                                                color: active
                                                    ? "var(--md-sys-color-on-secondary-container)"
                                                    : "var(--md-sys-color-on-surface-variant)",
                                                "&:hover": {
                                                    backgroundColor: active ? "transparent" : "var(--md-state-hover)",
                                                    color: active
                                                        ? "var(--md-sys-color-on-secondary-container)"
                                                        : "var(--md-sys-color-on-surface)",
                                                },
                                            }}
                                        >
                                            {item.icon}
                                            <span className="truncate flex-1 text-left">{item.label}</span>
                                            {item.id === "vrchat" &&
                                                state.osc_vrchat_running &&
                                                state.osc_vrchat_osc_disabled && (
                                                    <span
                                                        className="w-2 h-2 rounded-full shrink-0"
                                                        style={{ backgroundColor: "var(--status-amber)" }}
                                                    />
                                                )}
                                        </ButtonBase>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>

                <div className="pt-3 mt-4 border-t border-hairline px-3 flex items-center justify-between text-[11px] text-t">
                    <span>Material 3</span>
                    <span className="font-mono">v{state.app_version}</span>
                </div>
            </aside>

            {/* Right Detail Pane */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                <div className="px-6 py-3 border-b border-hairline shrink-0 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 text-p">
                        <span
                            className="w-7 h-7 rounded-full flex items-center justify-center"
                            style={{
                                backgroundColor: "var(--md-sys-color-primary-container)",
                                color: "var(--md-sys-color-on-primary-container)",
                            }}
                        >
                            {currentItem.icon}
                        </span>
                        <h3 className="text-[15.5px] font-semibold tracking-tight">{currentItem.label}</h3>
                    </div>
                    <span
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full hidden sm:inline"
                        style={{
                            backgroundColor: "var(--md-sys-color-surface-container-high)",
                            color: "var(--md-sys-color-on-surface-variant)",
                        }}
                    >
                        修改即时自动保存
                    </span>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5">
                    <motion.div
                        key={pane}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: MD3_EMPHASIZED_EASE }}
                    >
                        {pane === "general" && (
                            <GeneralSettings
                                state={state}
                                md3Seed={md3Seed}
                                onChangeMd3Seed={onChangeMd3Seed}
                                onOpenChangelogs={onOpenChangelogs}
                                onUpdateFound={onUpdateFound}
                            />
                        )}
                        {pane === "engines" && (
                            <EngineSettings
                                state={state}
                                micLevel={micLevel}
                                onJumpToApi={() => selectPane("api")}
                            />
                        )}
                        {pane === "api" && <ApiSettings state={state} />}
                        {pane === "voice" && <VoiceTtsSettings state={state} />}
                        {pane === "overlays" && <OverlaySettings state={state} />}
                        {pane === "vrchat" && <VrControlsSettings state={state} />}
                        {pane === "network" && (
                            <NetworkAdvancedSettings state={state} onOpenGuide={onOpenGuide} />
                        )}
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
