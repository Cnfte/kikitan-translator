import * as React from "react";
import { Alert, Button, ButtonBase, Slide, Snackbar, Tooltip } from "@mui/material";
import {
    Settings as SettingsIcon,
    SettingsOutlined as SettingsOutlinedIcon,
    HelpOutline as HelpOutlineIcon,
    Favorite,
    DownloadOutlined,
    Clear,
    Translate as TranslateIcon,
    History as HistoryIcon,
    Remove as MinimizeIcon,
    CropSquare as MaximizeIcon,
    FilterNone as RestoreIcon,
    Close as CloseIcon,
    DarkMode as DarkModeIcon,
    LightMode as LightModeIcon,
} from "@mui/icons-material";
import { AnimatePresence, motion } from "framer-motion";

import Kikitan from "./pages/Kikitan";
import HistoryView from "./pages/HistoryView";
import Changelogs from "./pages/Changelogs";
import QuickstartMenu from "./components/Quickstart.tsx";
import SettingsPage, { SettingsPaneId } from "./pages/Settings.tsx";
import { AudioWaveBars, MD3_EMPHASIZED_EASE, MD3_SPRING_SPATIAL } from "./components/UiPrimitives";
import { localization } from "./util/localization";
import { providerLabel } from "./util/providers";
import { app_state, history_item } from "./util/constants.ts";
import { applyMd3Theme, getSavedMd3Seed, Md3SeedId, saveMd3Seed } from "./util/md3Theme.ts";
import {
    controlKikitan,
    openURL,
    registerLatencyCallback,
    registerMicLevelCallback,
    registerMicrophoneChangedCallback,
    registerNotificationCallback,
    registerRecognitionCallback,
    registerStateCallback,
    registerUpdateProgressCallback,
    registerWindowStateCallback,
    getWindowState,
    minimizeWindow,
    maximizeWindow,
    closeWindow,
    dragWindow,
    resizeWindow,
    sendAppState,
    sendUiDebugLog,
    setConfig,
    update,
} from "./util/photino.ts";

let updateViewed = false;

type MainView = "workspace" | "history" | "settings";

function App() {
    const [activeView, setActiveView] = React.useState<MainView>("workspace");
    const [settingsPaneRequest, setSettingsPaneRequest] = React.useState<{
        pane: SettingsPaneId;
        seq: number;
    } | null>(null);
    const [md3Seed, setMd3Seed] = React.useState<Md3SeedId>(() => getSavedMd3Seed());
    const [micLevel, setMicLevel] = React.useState<number>(0);
    const [latencyMs, setLatencyMs] = React.useState<number>(0);
    const [changelogsVisible, setChangelogsVisible] = React.useState(false);
    const [donateVisible, setDonateVisible] = React.useState(false);
    const [updaterVisible, setUpdaterVisible] = React.useState(false);
    const [updating, setUpdating] = React.useState(false);
    const [showProgress, setShowProgress] = React.useState(false);
    const [updatePercent, setUpdatePercent] = React.useState(0);
    const [updateError, setUpdateError] = React.useState<string | null>(null);
    const [autoCountdown, setAutoCountdown] = React.useState<number | null>(null);
    const [updaterText, setUpdaterText] = React.useState("");
    const [newVersion, setNewVersion] = React.useState("");
    const [appVersion, setAppVersion] = React.useState("");
    const [isMaximized, setIsMaximized] = React.useState(false);

    // Lifted live session state so switching views never interrupts live captions
    const [messageHistory, setMessageHistory] = React.useState<history_item[]>([]);
    const [detecting, setDetecting] = React.useState(false);
    const [detection, setDetection] = React.useState("");
    const [translation, setTranslation] = React.useState("");
    const [notification, setNotification] = React.useState<{
        open: boolean;
        message: string;
        severity: "success" | "error" | "warning" | "info";
    }>({ open: false, message: "", severity: "info" });

    const changelogDismissedRef = React.useRef(false);
    const hasNavigatedRef = React.useRef(false);
    const initialAutoStartHandledRef = React.useRef(false);
    const langRef = React.useRef<"en" | "jp" | "cn" | "kr">("cn");

    // @ts-ignore
    const [appState, setAppState] = React.useState<app_state>({});

    React.useEffect(() => {
        if (appState.config?.language) {
            langRef.current = appState.config.language;
        }
    }, [appState.config?.language]);

    const handleChangeSeed = React.useCallback((nextSeed: Md3SeedId) => {
        setMd3Seed(nextSeed);
        saveMd3Seed(nextSeed);
    }, []);

    const handleOpenSettingsPane = React.useCallback((pane: SettingsPaneId) => {
        hasNavigatedRef.current = true;
        setSettingsPaneRequest((prev) => ({ pane, seq: (prev?.seq ?? 0) + 1 }));
        setActiveView("settings");
    }, []);

    const showNotification = React.useCallback(
        (message: string, severity: "success" | "error" | "warning" | "info" = "info") => {
            const lang = langRef.current;
            switch (message) {
                case "GROQ_NO_API_KEY":
                    setNotification({ open: true, message: localization.no_api_key_configured_for_groq[lang], severity });
                    break;
                case "GROQ_INVALID_API_KEY":
                    setNotification({ open: true, message: localization.invalid_api_key_groq[lang], severity });
                    break;
                case "GEMINI_NO_API_KEY":
                    setNotification({ open: true, message: localization.no_api_key_configured_for_gemini[lang], severity });
                    break;
                case "GEMINI_INVALID_API_KEY":
                    setNotification({ open: true, message: localization.invalid_api_key_gemini[lang], severity });
                    break;
                case "SILICONFLOW_NO_API_KEY":
                    setNotification({ open: true, message: localization.stt_missing_siliconflow_key[lang], severity });
                    break;
                case "CUSTOM_STT_NO_URL":
                    setNotification({ open: true, message: localization.stt_missing_custom_url[lang], severity });
                    break;
                case "CHATGPT_SUB_NOT_AUTHORIZED":
                    setNotification({ open: true, message: localization.chatgpt_sub_not_authorized[lang], severity });
                    break;
                default: {
                    const apiKeyError = /^([A-Z0-9_]+)_(NO_API_KEY|INVALID_API_KEY)$/.exec(message);
                    if (apiKeyError != null) {
                        const text = apiKeyError[2] === "NO_API_KEY" ? localization.no_api_key_for : localization.invalid_api_key_for;
                        setNotification({
                            open: true,
                            message: text[lang].replace("{provider}", providerLabel(apiKeyError[1])),
                            severity,
                        });
                    } else {
                        setNotification({ open: true, message, severity });
                    }
                    break;
                }
            }
        },
        []
    );

    const startAutoUpdateNow = React.useCallback((lang?: "en" | "jp" | "cn" | "kr") => {
        setAutoCountdown(null);
        setUpdateError(null);
        setUpdating(true);
        setShowProgress(true);
        setUpdatePercent(2);
        setUpdaterText(localization.updating[lang ?? "cn"] ?? "正在下载并自动更新...");
        update();
    }, []);

    React.useEffect(() => {
        const saved = localStorage.getItem("kikitan_history_v1") ?? sessionStorage.getItem("history");
        if (saved != null) {
            try {
                setMessageHistory(JSON.parse(saved));
            } catch {}
        }

        sendAppState();
        registerStateCallback((state) => {
            setAppVersion(state.app_version);
            if (!updateViewed && state.server_version != null) {
                setUpdaterText(localization.new_update_available[state.config.language]);
                setNewVersion(state.server_version);
                setUpdaterVisible(true);
                setAutoCountdown((prev) => (prev === null ? 3 : prev));
            }

            if (!changelogDismissedRef.current) {
                setChangelogsVisible(state.config.last_version !== state.app_version);
            }
            if (typeof state.last_latency_ms === "number" && state.last_latency_ms > 0) {
                setLatencyMs(state.last_latency_ms);
            }

            // Quiet launch by default: only auto-start listening when the user explicitly opted in
            if (!initialAutoStartHandledRef.current && state.config) {
                initialAutoStartHandledRef.current = true;
                if (state.config.auto_start_listening && state.status === 0) {
                    controlKikitan(true);
                }
            }

            setAppState(state);
        });

        registerMicLevelCallback((level: number) => setMicLevel(level));
        registerLatencyCallback((ms: number) => setLatencyMs(ms));

        registerRecognitionCallback((r: string, t: string, f: boolean) => {
            if (r.length !== 0) setDetection(r);
            if (t.length !== 0) setTranslation(t);
            setDetecting(!f);

            if (f) {
                setMessageHistory((prev) => {
                    let copy = [...prev];
                    if (copy.length >= 100) copy = copy.slice(0, 99);
                    copy.unshift({ source: r, translation: t, timestamp: Date.now() });
                    localStorage.setItem("kikitan_history_v1", JSON.stringify(copy));
                    return copy;
                });
            }
        });

        registerMicrophoneChangedCallback(() =>
            showNotification(localization.microphone_updated[langRef.current], "warning")
        );
        registerNotificationCallback((msg: string, level: number) =>
            showNotification(msg, level === 1 ? "warning" : level === 2 ? "error" : level === 3 ? "success" : "info")
        );

        registerUpdateProgressCallback((p) => {
            if (p.error) {
                setUpdateError(p.error);
                setUpdating(false);
                setShowProgress(false);
                setAutoCountdown(null);
                return;
            }
            setUpdatePercent(p.percent);
            if (p.status) setUpdaterText(p.status);
        });

        registerWindowStateCallback((state) => {
            setIsMaximized(state === "maximized");
        });
        getWindowState();

        if (localStorage.getItem("last_donation") == null) {
            localStorage.setItem("last_donation", `${Date.now()}`);
        } else {
            const last = parseInt(localStorage.getItem("last_donation")!, 10);
            if (last + 60 * 60 * 24 * 1000 <= Date.now()) {
                setDonateVisible(true);
                localStorage.setItem("last_donation", `${Date.now()}`);
            }
        }
    }, [showNotification]);

    // Sync Material You dynamic color scheme (Dark/Light + Seed)
    React.useEffect(() => {
        if (!appState.config) return;
        applyMd3Theme(md3Seed, !!appState.config.light_mode);
    }, [md3Seed, appState.config?.light_mode]);

    // Keyboard shortcuts: Ctrl+, Settings; Esc back to Workspace; Ctrl+Shift+L Logs
    React.useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.key === ",") {
                e.preventDefault();
                hasNavigatedRef.current = true;
                setActiveView((v) => (v === "settings" ? "workspace" : "settings"));
                return;
            }
            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "l") {
                openURL("LOGFILES");
                return;
            }
            if (e.key === "Escape") {
                const tag = (document.activeElement?.tagName ?? "").toLowerCase();
                if (tag === "input" || tag === "textarea") return;
                if (changelogsVisible) {
                    changelogDismissedRef.current = true;
                    setConfig("last_version", appState.app_version);
                    setChangelogsVisible(false);
                    return;
                }
                setActiveView((v) => (v !== "workspace" ? "workspace" : v));
            }
        };
        const onError = (e: ErrorEvent) =>
            sendUiDebugLog(JSON.stringify({ reason: "window_error", msg: e.message, file: e.filename, line: e.lineno }));
        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("error", onError);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("error", onError);
        };
    }, [changelogsVisible, appState.app_version]);

    React.useEffect(() => {
        if (!updaterVisible || !appState.config?.quickstart_viewed || updating || updateError || autoCountdown === null)
            return;
        if (autoCountdown <= 0) {
            startAutoUpdateNow(appState.config.language);
            return;
        }
        const timer = window.setTimeout(() => setAutoCountdown((c) => (c !== null ? c - 1 : null)), 1000);
        return () => window.clearTimeout(timer);
    }, [updaterVisible, appState.config?.quickstart_viewed, appState.config?.language, updating, updateError, autoCountdown, startAutoUpdateNow]);

    const handleClearHistory = () => {
        setMessageHistory([]);
        localStorage.removeItem("kikitan_history_v1");
        sessionStorage.removeItem("history");
    };

    if (appState.config == undefined) return null;

    const lang = appState.config.language;
    const isRunning = appState.status === 2;
    const isVoiceStandby = !isRunning && !!appState.config.vr_voice_commands_enabled;
    const hasOscWarning = !!appState.osc_vrchat_running && !!appState.osc_vrchat_osc_disabled;

    const navTabs: {
        id: MainView;
        label: string;
        icon: React.ReactNode;
        activeIcon: React.ReactNode;
        badge?: number;
        warningDot?: boolean;
    }[] = [
        {
            id: "workspace",
            label: localization.nav_workspace[lang],
            icon: <TranslateIcon sx={{ fontSize: 17 }} />,
            activeIcon: <TranslateIcon sx={{ fontSize: 17 }} />,
        },
        {
            id: "history",
            label: localization.nav_history[lang],
            icon: <HistoryIcon sx={{ fontSize: 17 }} />,
            activeIcon: <HistoryIcon sx={{ fontSize: 17 }} />,
            badge: messageHistory.length > 0 ? messageHistory.length : undefined,
        },
        {
            id: "settings",
            label: localization.nav_settings[lang],
            icon: <SettingsOutlinedIcon sx={{ fontSize: 17 }} />,
            activeIcon: <SettingsIcon sx={{ fontSize: 17 }} />,
            warningDot: hasOscWarning,
        },
    ];

    return (
        <div
            className="relative h-screen w-screen overflow-hidden md3-canvas flex flex-col select-none"
            style={!isMaximized ? { border: "1px solid var(--md-sys-color-outline-variant)" } : undefined}
        >
            {/* Frameless Edge Resize Handles */}
            {!isMaximized && (
                <>
                    <div onMouseDown={(e) => { e.stopPropagation(); resizeWindow(12); }} className="fixed top-0 left-2 right-2 h-[4px] z-50 cursor-ns-resize" />
                    <div onMouseDown={(e) => { e.stopPropagation(); resizeWindow(15); }} className="fixed bottom-0 left-2 right-2 h-[4px] z-50 cursor-ns-resize" />
                    <div onMouseDown={(e) => { e.stopPropagation(); resizeWindow(10); }} className="fixed top-2 bottom-2 left-0 w-[4px] z-50 cursor-ew-resize" />
                    <div onMouseDown={(e) => { e.stopPropagation(); resizeWindow(11); }} className="fixed top-2 bottom-2 right-0 w-[4px] z-50 cursor-ew-resize" />
                    <div onMouseDown={(e) => { e.stopPropagation(); resizeWindow(13); }} className="fixed top-0 left-0 w-2.5 h-2.5 z-50 cursor-nwse-resize" />
                    <div onMouseDown={(e) => { e.stopPropagation(); resizeWindow(14); }} className="fixed top-0 right-0 w-2.5 h-2.5 z-50 cursor-nesw-resize" />
                    <div onMouseDown={(e) => { e.stopPropagation(); resizeWindow(16); }} className="fixed bottom-0 left-0 w-2.5 h-2.5 z-50 cursor-nesw-resize" />
                    <div onMouseDown={(e) => { e.stopPropagation(); resizeWindow(17); }} className="fixed bottom-0 right-0 w-2.5 h-2.5 z-50 cursor-nwse-resize" />
                </>
            )}

            {/* Modal Dialogs */}
            <AnimatePresence>
                {!appState.config.quickstart_viewed && appState.config.language != null && (
                    <motion.div
                        key="quickstart-modal"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.94, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 8 }}
                            transition={MD3_SPRING_SPATIAL}
                            className="w-full flex justify-center"
                        >
                            <QuickstartMenu state={appState} />
                        </motion.div>
                    </motion.div>
                )}

                {donateVisible && appState.config.quickstart_viewed && (
                    <motion.div
                        key="donate-modal"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 14 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 8 }}
                            transition={MD3_SPRING_SPATIAL}
                            className="flex flex-col justify-between w-[480px] max-w-[92vw] p-6 md3-dialog"
                        >
                            <p className="text-[13px] text-center leading-relaxed text-p">
                                {localization.donation_text[lang]}
                            </p>
                            <div className="flex justify-center mt-5 gap-2.5 flex-wrap">
                                <Button
                                    variant="outlined"
                                    sx={{ borderColor: "var(--md-sys-color-outline)", color: "var(--md-sys-color-on-surface)", fontSize: "0.78rem" }}
                                    onClick={() => openURL("https://buymeacoffee.com/sergiomarquina")}
                                >
                                    <Favorite className="mr-1.5" fontSize="small" />
                                    Buy Me a Coffee
                                </Button>
                                <Button
                                    variant="outlined"
                                    sx={{ borderColor: "var(--md-sys-color-outline)", color: "var(--md-sys-color-on-surface)", fontSize: "0.78rem" }}
                                    onClick={() => openURL("https://booth.pm/en/items/6073050")}
                                >
                                    Booth.pm
                                </Button>
                                <Button
                                    variant="contained"
                                    sx={{
                                        bgcolor: "var(--md-sys-color-primary)",
                                        color: "var(--md-sys-color-on-primary)",
                                        "&:hover": { bgcolor: "var(--md-sys-color-primary)", opacity: 0.92 },
                                        fontSize: "0.78rem",
                                    }}
                                    onClick={() => setDonateVisible(false)}
                                >
                                    {localization.close[lang]}
                                </Button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}

                {updaterVisible && appState.config.quickstart_viewed && (
                    <motion.div
                        key="updater-modal"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 14 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 8 }}
                            transition={MD3_SPRING_SPATIAL}
                            className="flex flex-col items-center w-[440px] max-w-[92vw] p-6 md3-dialog gap-4"
                        >
                            {(!appState.is_linux || appState.is_appimage) && (
                                <>
                                    <div className="flex flex-col items-center text-center">
                                        <p className="text-[15px] font-semibold text-p">{updaterText}</p>
                                        <p className="text-xs font-mono text-s mt-1">
                                            v{appVersion} → v{newVersion}
                                        </p>
                                        {autoCountdown !== null && !updating && !updateError && (
                                            <p className="text-[12px] text-t mt-1.5">
                                                将在 {autoCountdown} 秒后自动下载并更新...
                                            </p>
                                        )}
                                    </div>

                                    {showProgress && (
                                        <div className="w-full flex flex-col gap-1.5">
                                            <div
                                                className="w-full h-2.5 rounded-full overflow-hidden"
                                                style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
                                            >
                                                <motion.div
                                                    className="h-full rounded-full"
                                                    style={{ backgroundColor: "var(--md-sys-color-primary)" }}
                                                    animate={{ width: `${Math.max(4, updatePercent)}%` }}
                                                    transition={{ duration: 0.25, ease: MD3_EMPHASIZED_EASE }}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between text-[11px] font-mono text-s">
                                                <span>自动更新中</span>
                                                <span>{updatePercent}%</span>
                                            </div>
                                        </div>
                                    )}

                                    {updateError && (
                                        <p className="text-xs text-center leading-relaxed break-words" style={{ color: "var(--md-sys-color-error)" }}>
                                            {updateError}
                                        </p>
                                    )}

                                    <div className="flex gap-2.5 mt-1">
                                        {!updating && (
                                            <Button
                                                variant="contained"
                                                size="small"
                                                sx={{
                                                    bgcolor: "var(--md-sys-color-primary)",
                                                    color: "var(--md-sys-color-on-primary)",
                                                    "&:hover": { bgcolor: "var(--md-sys-color-primary)", opacity: 0.92 },
                                                    px: 2.5,
                                                    fontSize: "0.78rem",
                                                }}
                                                onClick={() => startAutoUpdateNow(lang)}
                                            >
                                                <DownloadOutlined fontSize="small" className="mr-1" />
                                                {updateError ? "重试更新" : localization.update[lang]}
                                            </Button>
                                        )}
                                        <Button
                                            variant="outlined"
                                            size="small"
                                            disabled={updating}
                                            sx={{ borderColor: "var(--md-sys-color-outline)", color: "var(--md-sys-color-on-surface)", px: 2, fontSize: "0.78rem" }}
                                            onClick={() => {
                                                updateViewed = true;
                                                setAutoCountdown(null);
                                                setUpdaterVisible(false);
                                            }}
                                        >
                                            <Clear fontSize="small" className="mr-1" />
                                            {localization.close[lang]}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </motion.div>
                    </motion.div>
                )}

                {appState.config.quickstart_viewed && changelogsVisible && (
                    <motion.div
                        key="changelogs-modal"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.94, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 8 }}
                            transition={MD3_SPRING_SPATIAL}
                            className="w-[90vw] max-w-[820px] h-[80vh]"
                        >
                            <Changelogs
                                state={appState}
                                closeCallback={() => {
                                    changelogDismissedRef.current = true;
                                    setConfig("last_version", appState.app_version);
                                    setChangelogsVisible(false);
                                }}
                            />
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ==============================================================
                Unified Single-Row MD3 Top Navigation Bar (Zero Double-Sidebar)
               ============================================================== */}
            <header
                onMouseDown={(e) => {
                    if ((e.target as HTMLElement).closest('button, a, input, select, [role="button"]')) return;
                    dragWindow();
                }}
                onDoubleClick={(e) => {
                    if ((e.target as HTMLElement).closest('button, a, input, select, [role="button"]')) return;
                    maximizeWindow();
                }}
                className="h-[52px] md3-appbar border-b border-hairline flex items-center justify-between pl-4 pr-0 shrink-0 z-20"
            >
                {/* Left: Brand + Single-Row Segmented Primary Navigation */}
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[15px] font-semibold tracking-tight text-p">
                            Kikitan
                        </span>
                        <span className="hidden md:inline-flex">
                            <ButtonBase
                                onClick={() => setChangelogsVisible(true)}
                                onMouseDown={(e) => e.stopPropagation()}
                                title={localization.view_changelogs[lang]}
                                sx={{
                                    px: 1.0,
                                    py: 0.25,
                                    borderRadius: "9999px",
                                    fontSize: "0.68rem",
                                    fontFamily: '"Cascadia Code", Consolas, "SFMono-Regular", Menlo, monospace',
                                    fontWeight: 600,
                                    backgroundColor: "var(--md-sys-color-surface-container-high)",
                                    color: "var(--md-sys-color-on-surface-variant)",
                                }}
                            >
                                v{appVersion}
                            </ButtonBase>
                        </span>
                    </div>

                    <nav
                        aria-label="Primary Navigation"
                        onMouseDown={(e) => e.stopPropagation()}
                        className="inline-flex items-center p-1 rounded-full border gap-0.5 shrink-0"
                        style={{
                            backgroundColor: "var(--md-sys-color-surface-container-high)",
                            borderColor: "var(--md-sys-color-outline-variant)",
                        }}
                    >
                        {navTabs.map((tab) => {
                            const active = activeView === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    data-nav-tab={tab.id}
                                    onClick={() => {
                                        hasNavigatedRef.current = true;
                                        setActiveView(tab.id);
                                    }}
                                    className="relative h-[30px] px-2.5 md:px-3 rounded-full inline-flex items-center gap-1.5 text-[12px] md:text-[12.5px] cursor-pointer focus:outline-none transition-colors"
                                    style={{
                                        fontWeight: active ? 600 : 500,
                                        color: active
                                            ? "var(--md-sys-color-on-secondary-container)"
                                            : "var(--md-sys-color-on-surface-variant)",
                                    }}
                                >
                                    {active && (
                                        <motion.span
                                            layoutId="md3-top-nav-pill"
                                            transition={MD3_SPRING_SPATIAL}
                                            className="absolute inset-0 rounded-full"
                                            style={{ backgroundColor: "var(--md-sys-color-secondary-container)" }}
                                        />
                                    )}
                                    <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
                                        {active ? tab.activeIcon : tab.icon}
                                        <span>{tab.label}</span>
                                        {tab.badge !== undefined && (
                                            <span
                                                className="font-mono text-[10px] px-1.5 py-0.2 rounded-full leading-tight"
                                                style={{
                                                    backgroundColor: active
                                                        ? "var(--md-sys-color-primary)"
                                                        : "var(--md-sys-color-surface-container-highest)",
                                                    color: active
                                                        ? "var(--md-sys-color-on-primary)"
                                                        : "var(--md-sys-color-on-surface-variant)",
                                                }}
                                            >
                                                {tab.badge > 99 ? "99+" : tab.badge}
                                            </span>
                                        )}
                                        {tab.warningDot && (
                                            <span
                                                className="w-2 h-2 rounded-full shrink-0"
                                                style={{ backgroundColor: "var(--status-amber)" }}
                                            />
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </nav>
                </div>

                {/* Right: Live Status Indicator + Quick Utilities + Flush Window Controls */}
                <div
                    className="flex items-center h-full shrink-0"
                    onMouseDown={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                >
                    <motion.div
                        layout
                        transition={MD3_SPRING_SPATIAL}
                        className={`hidden md:inline-flex items-center gap-1.5 px-2.5 h-7 mr-2 rounded-full text-[11.5px] font-medium shrink-0 ${
                            appState.is_muted
                                ? "md3-chip-amber"
                                : isRunning
                                    ? "md3-chip-green"
                                    : isVoiceStandby
                                        ? "md3-chip-primary"
                                        : "md3-chip-neutral"
                        }`}
                    >
                        {isRunning && !appState.is_muted ? (
                            <AudioWaveBars active={true} height={11} />
                        ) : (
                            <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{
                                    backgroundColor: appState.is_muted
                                        ? "var(--status-amber)"
                                        : isVoiceStandby
                                            ? "var(--md-sys-color-primary)"
                                            : "var(--md-sys-color-outline)",
                                }}
                            />
                        )}
                        <span className="whitespace-nowrap">
                            {appState.is_muted
                                ? ({ cn: "VRChat 已静音", en: "Muted", jp: "ミュート中", kr: "음소거" }[lang] ?? "Muted")
                                : isRunning
                                    ? ({ cn: "翻译运行中", en: "Listening", jp: "翻訳中", kr: "번역 중" }[lang] ?? "Listening")
                                    : isVoiceStandby
                                        ? localization.voice_standby_badge[lang]
                                        : ({ cn: "安静待机", en: "Standby", jp: "待機中", kr: "대기 중" }[lang] ?? "Standby")}
                        </span>
                    </motion.div>

                    <Tooltip
                        title={
                            appState.config.light_mode
                                ? localization.theme_dark_clean[lang]
                                : localization.theme_light_clean[lang]
                        }
                    >
                        <ButtonBase
                            onClick={() => setConfig("light_mode", !appState.config.light_mode)}
                            sx={{
                                width: 32,
                                height: 32,
                                mr: 0.5,
                                borderRadius: "9999px",
                                color: "var(--md-sys-color-on-surface-variant)",
                                "&:hover": {
                                    backgroundColor: "var(--md-state-hover)",
                                    color: "var(--md-sys-color-on-surface)",
                                },
                            }}
                        >
                            {appState.config.light_mode ? (
                                <DarkModeIcon sx={{ fontSize: 18 }} />
                            ) : (
                                <LightModeIcon sx={{ fontSize: 18 }} />
                            )}
                        </ButtonBase>
                    </Tooltip>

                    <Tooltip title={localization.reopen_guide[lang]}>
                        <ButtonBase
                            onClick={() => setConfig("quickstart_viewed", false)}
                            sx={{
                                width: 32,
                                height: 32,
                                mr: 1,
                                borderRadius: "9999px",
                                color: "var(--md-sys-color-on-surface-variant)",
                                "&:hover": {
                                    backgroundColor: "var(--md-state-hover)",
                                    color: "var(--md-sys-color-on-surface)",
                                },
                            }}
                        >
                            <HelpOutlineIcon sx={{ fontSize: 18 }} />
                        </ButtonBase>
                    </Tooltip>

                    <button
                        type="button"
                        onClick={() => minimizeWindow()}
                        title="Minimize"
                        className="w-11 h-full flex items-center justify-center text-s hover:text-p hover:bg-[var(--md-state-hover)] cursor-pointer transition-colors"
                    >
                        <MinimizeIcon sx={{ fontSize: 16 }} />
                    </button>
                    <button
                        type="button"
                        onClick={() => maximizeWindow()}
                        title={isMaximized ? "Restore" : "Maximize"}
                        className="w-11 h-full flex items-center justify-center text-s hover:text-p hover:bg-[var(--md-state-hover)] cursor-pointer transition-colors"
                    >
                        {isMaximized ? <RestoreIcon sx={{ fontSize: 14 }} /> : <MaximizeIcon sx={{ fontSize: 14 }} />}
                    </button>
                    <button
                        type="button"
                        onClick={() => closeWindow()}
                        title="Close"
                        className="w-11 h-full flex items-center justify-center text-s hover:bg-[#ba1a1a] hover:text-white cursor-pointer transition-colors"
                    >
                        <CloseIcon sx={{ fontSize: 16 }} />
                    </button>
                </div>
            </header>

            {/* ==============================================================
                Full-Width Animated Main View Stage
               ============================================================== */}
            <main className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
                <motion.div
                    key={activeView}
                    initial={hasNavigatedRef.current ? { opacity: 0, y: 6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: MD3_EMPHASIZED_EASE }}
                    className="flex-1 min-h-0 flex flex-col"
                >
                    {activeView === "workspace" && (
                        <Kikitan
                            state={appState}
                            detection={detection}
                            translation={translation}
                            detecting={detecting}
                            micLevel={micLevel}
                            latencyMs={latencyMs}
                            onOpenSettingsPane={handleOpenSettingsPane}
                        />
                    )}

                    {activeView === "history" && (
                        <HistoryView
                            state={appState}
                            items={messageHistory}
                            onClear={handleClearHistory}
                            onResent={() => setActiveView("workspace")}
                        />
                    )}

                    {activeView === "settings" && (
                        <SettingsPage
                            state={appState}
                            md3Seed={md3Seed}
                            micLevel={micLevel}
                            requestedPane={settingsPaneRequest}
                            onChangeMd3Seed={handleChangeSeed}
                            onOpenChangelogs={() => setChangelogsVisible(true)}
                            onOpenGuide={() => setConfig("quickstart_viewed", false)}
                            onUpdateFound={(remoteVersion: string) => {
                                updateViewed = false;
                                setUpdateError(null);
                                setUpdating(false);
                                setShowProgress(false);
                                setUpdatePercent(0);
                                setNewVersion(remoteVersion);
                                setUpdaterText(localization.new_update_available[lang]);
                                setAutoCountdown(3);
                                setUpdaterVisible(true);
                            }}
                        />
                    )}
                </motion.div>
            </main>

            {/* Global MD3 Snackbar */}
            <Snackbar
                open={notification.open}
                autoHideDuration={4500}
                onClose={() => setNotification((n) => ({ ...n, open: false }))}
                anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                TransitionComponent={Slide}
            >
                <Alert
                    onClose={() => setNotification((n) => ({ ...n, open: false }))}
                    severity={notification.severity}
                    variant="filled"
                    sx={{ fontSize: "0.8rem", borderRadius: "12px", py: 0.5, boxShadow: "var(--md-sys-elevation-3)" }}
                >
                    {notification.message}
                </Alert>
            </Snackbar>
        </div>
    );
}

export default App;
