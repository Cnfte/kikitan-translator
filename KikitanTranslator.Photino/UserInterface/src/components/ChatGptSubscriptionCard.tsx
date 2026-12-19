import * as React from "react";
import { Button, ButtonBase, CircularProgress, Tooltip } from "@mui/material";
import {
    Check as CheckIcon,
    DownloadDone as ImportIcon,
    Login as LoginIcon,
    Logout as LogoutIcon,
    Refresh as RefreshIcon,
    VerifiedUser as VerifiedIcon,
} from "@mui/icons-material";
import {
    app_state,
    chatgpt_sub_model_info,
    chatgpt_sub_usage,
} from "../util/constants";
import { localization } from "../util/localization";
import { requestChatGptSubAction, setConfig } from "../util/photino";
import { SectionNotice, SettingsSection } from "./UiPrimitives";
import CodexReasoningSlider, {
    CodexBoltIcon,
    EFFORT_ORDER,
    ReasoningEffortValue,
    resolveFiveReasoningLevels,
} from "./CodexReasoningSlider";

export const FALLBACK_MODEL_CATALOG: chatgpt_sub_model_info[] = [
    {
        slug: "gpt-6.3-astra",
        display_name: "GPT-6.3 Astra",
        default_reasoning_level: "medium",
        supported_reasoning_levels: ["low", "medium", "high", "xhigh"],
        priority: 0,
    },
    {
        slug: "gpt-6.2-astra",
        display_name: "GPT-6.2 Astra",
        default_reasoning_level: "medium",
        supported_reasoning_levels: ["low", "medium", "high", "xhigh"],
        priority: 1,
    },
    {
        slug: "gpt-6.2-sol",
        display_name: "GPT-6.2 Sol",
        default_reasoning_level: "medium",
        supported_reasoning_levels: ["low", "medium", "high", "xhigh"],
        priority: 2,
    },
    {
        slug: "gpt-6.1-terra",
        display_name: "GPT-6.1 Terra",
        default_reasoning_level: "low",
        supported_reasoning_levels: ["low", "medium", "high"],
        priority: 3,
    },
    {
        slug: "gpt-6.1-sol",
        display_name: "GPT-6.1 Sol",
        default_reasoning_level: "medium",
        supported_reasoning_levels: ["low", "medium", "high"],
        priority: 4,
    },
    {
        slug: "gpt-6-astra",
        display_name: "GPT-6 Astra",
        default_reasoning_level: "medium",
        supported_reasoning_levels: ["low", "medium", "high", "xhigh"],
        priority: 5,
    },
    {
        slug: "gpt-6-sol",
        display_name: "GPT-6 Sol",
        default_reasoning_level: "medium",
        supported_reasoning_levels: ["low", "medium", "high"],
        priority: 6,
    },
    {
        slug: "gpt-6-luna",
        display_name: "GPT-6 Luna",
        default_reasoning_level: "low",
        supported_reasoning_levels: ["none", "low", "medium", "high"],
        priority: 7,
    },
    {
        slug: "gpt-5.6-luna",
        display_name: "GPT-5.6 Luna",
        default_reasoning_level: "low",
        supported_reasoning_levels: ["none", "low", "medium", "high"],
        priority: 8,
    },
];

export function formatModelDisplayName(slug: string): string {
    const clean = (slug || "").trim();
    if (!clean) return "GPT-6.3 Astra";
    const match = FALLBACK_MODEL_CATALOG.find(
        (m) => m.slug.toLowerCase() === clean.toLowerCase()
    );
    if (match) return match.display_name;

    const parts = clean.split("-").filter(Boolean);
    if (parts.length === 0) return clean;
    const out: string[] = [];
    for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (i === 0 && p.toLowerCase() === "gpt") {
            if (i + 1 < parts.length && /^\d/.test(parts[i + 1])) {
                out.push(`GPT-${parts[++i]}`);
            } else {
                out.push("GPT");
            }
        } else {
            out.push(p.charAt(0).toUpperCase() + p.slice(1));
        }
    }
    return out.join(" ");
}

export function resolveModelCatalog(
    liveCatalog?: chatgpt_sub_model_info[] | null,
    currentSlug?: string
): chatgpt_sub_model_info[] {
    const base =
        Array.isArray(liveCatalog) && liveCatalog.length > 0
            ? liveCatalog
            : FALLBACK_MODEL_CATALOG;

    const normalized: chatgpt_sub_model_info[] = [];
    const seen = new Set<string>();

    for (const item of base) {
        const slug = (item?.slug || "").trim();
        if (!slug) continue;
        const key = slug.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        const rawLevels = Array.isArray(item.supported_reasoning_levels)
            ? item.supported_reasoning_levels
                  .map((v) => String(v || "").trim().toLowerCase())
                  .filter((v): v is ReasoningEffortValue =>
                      EFFORT_ORDER.includes(v as ReasoningEffortValue)
                  )
            : [];

        const sortedLevels =
            rawLevels.length > 0
                ? EFFORT_ORDER.filter((lv) => rawLevels.includes(lv))
                : (["low", "medium", "high", "xhigh"] as ReasoningEffortValue[]);

        normalized.push({
            slug,
            display_name: item.display_name?.trim() || formatModelDisplayName(slug),
            description: item.description || "",
            default_reasoning_level:
                item.default_reasoning_level || sortedLevels[0] || "medium",
            supported_reasoning_levels: sortedLevels,
            priority: item.priority,
        });
    }

    const activeClean = (currentSlug || "").trim();
    if (activeClean && !seen.has(activeClean.toLowerCase())) {
        normalized.push({
            slug: activeClean,
            display_name: formatModelDisplayName(activeClean),
            default_reasoning_level: "medium",
            supported_reasoning_levels: ["none", "low", "medium", "high", "xhigh"],
        });
    }

    return normalized;
}

export function formatResetCountdown(
    resetAfterSeconds?: number | null,
    resetAt?: number | null
): string {
    let sec = typeof resetAfterSeconds === "number" ? resetAfterSeconds : -1;
    if (sec < 0 && typeof resetAt === "number" && resetAt > 0) {
        sec = Math.max(0, Math.round(resetAt - Date.now() / 1000));
    }
    if (sec < 0) return "";
    if (sec < 60) return "即将重置";
    const days = Math.floor(sec / 86400);
    const hours = Math.floor((sec % 86400) / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    if (days > 0) return `${days}天${hours}小时后重置`;
    if (hours > 0) return `${hours}小时${mins}分后重置`;
    return `${mins}分钟后重置`;
}

export function formatWindowLabel(
    windowSeconds?: number | null,
    fallback = "周期窗口"
): string {
    if (!windowSeconds || windowSeconds <= 0) return fallback;
    const hours = Math.round(windowSeconds / 3600);
    if (hours >= 24) {
        const days = Math.round(hours / 24);
        return `${days} 天周期额度`;
    }
    return `${hours} 小时窗口额度`;
}

function computeRemainingTimePercent(
    windowSeconds?: number | null,
    resetAfterSeconds?: number | null,
    resetAt?: number | null
): number | null {
    if (!windowSeconds || windowSeconds <= 0) return null;
    let sec = typeof resetAfterSeconds === "number" ? resetAfterSeconds : -1;
    if (sec < 0 && typeof resetAt === "number" && resetAt > 0) {
        sec = Math.max(0, Math.round(resetAt - Date.now() / 1000));
    }
    if (sec < 0) return null;
    return Math.max(0, Math.min(100, (sec / windowSeconds) * 100));
}

export function UsageMeterRow({
    label,
    usedPercent,
    resetText,
    timeRemainingPercent,
}: {
    label: string;
    usedPercent: number;
    resetText?: string;
    timeRemainingPercent?: number | null;
}) {
    const used = Math.max(0, Math.min(100, Math.round(usedPercent)));
    const remaining = 100 - used;
    const barColor =
        remaining <= 10
            ? "var(--md-sys-color-error)"
            : remaining <= 30
                ? "var(--status-amber)"
                : "var(--codex-electric)";

    const showPaceTick =
        typeof timeRemainingPercent === "number" &&
        timeRemainingPercent > 1 &&
        timeRemainingPercent < 99;

    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
                <span className="font-medium text-p">{label}</span>
                <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-semibold text-p">
                        剩余 {remaining}%
                    </span>
                    <span className="font-mono text-[10.5px] text-t">
                        (已用 {used}%)
                    </span>
                    {resetText && <span className="text-[11px] text-s">{resetText}</span>}
                </div>
            </div>
            <div className="relative flex items-center h-3.5">
                <div
                    className="w-full h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
                >
                    <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${remaining}%`, backgroundColor: barColor }}
                    />
                </div>
                {showPaceTick && (
                    <Tooltip
                        title={`重置时间进度刻度（剩余 ${Math.round(timeRemainingPercent!)}% 时间）：剩余额度条在刻度右侧代表消耗节奏健康`}
                    >
                        <span
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[2px] h-3.5 rounded-full"
                            style={{
                                left: `${timeRemainingPercent}%`,
                                backgroundColor: "var(--md-sys-color-on-surface)",
                                opacity: 0.85,
                                boxShadow: "0 0 3px rgba(0, 0, 0, 0.45)",
                            }}
                        />
                    </Tooltip>
                )}
            </div>
        </div>
    );
}

export default function ChatGptSubscriptionCard({
    state,
    compact = false,
    onJumpToApi,
}: {
    state: app_state;
    compact?: boolean;
    onJumpToApi?: () => void;
}) {
    const lang = state.config.language;
    const isAuthorized = !!(
        state.config.chatgpt_sub_access_token?.trim() ||
        state.config.chatgpt_sub_refresh_token?.trim()
    );
    const isActiveTranslator = state.config.translator === 8;

    const [authBusy, setAuthBusy] = React.useState(false);
    const [importing, setImporting] = React.useState(false);
    const [usageLoading, setUsageLoading] = React.useState(false);
    const [modelsLoading, setModelsLoading] = React.useState(false);
    const [localCatalog, setLocalCatalog] = React.useState<
        chatgpt_sub_model_info[] | null
    >(null);
    const [statusMsg, setStatusMsg] = React.useState<{
        tone: "info" | "success" | "warning" | "error";
        text: string;
    } | null>(null);

    const usage: chatgpt_sub_usage | null = state.chatgpt_sub_usage ?? null;
    const currentModel = state.config.chatgpt_sub_model || "gpt-6.3-astra";
    const currentEffort = state.config.chatgpt_sub_reasoning_effort || "low";
    const fastMode = !!state.config.chatgpt_sub_fast_mode;
    const planLabel = (
        usage?.plan_type ||
        state.config.chatgpt_sub_plan_type ||
        ""
    ).toUpperCase();

    const catalog = React.useMemo(
        () =>
            resolveModelCatalog(
                localCatalog ?? state.chatgpt_sub_models,
                currentModel
            ),
        [localCatalog, state.chatgpt_sub_models, currentModel]
    );

    const activeModelInfo = React.useMemo(
        () =>
            catalog.find((m) => m.slug.toLowerCase() === currentModel.toLowerCase()) ??
            catalog[0],
        [catalog, currentModel]
    );

    const refreshModels = React.useCallback(() => {
        if (!isAuthorized) return;
        setModelsLoading(true);
        requestChatGptSubAction("models", (res) => {
            setModelsLoading(false);
            if (
                res.ok &&
                Array.isArray(res.model_catalog) &&
                res.model_catalog.length > 0
            ) {
                setLocalCatalog(res.model_catalog);
            } else if (res.ok && Array.isArray(res.models) && res.models.length > 0) {
                setLocalCatalog(
                    res.models.map((slug, idx) => ({
                        slug,
                        display_name: formatModelDisplayName(slug),
                        default_reasoning_level: "medium",
                        supported_reasoning_levels: ["low", "medium", "high", "xhigh"],
                        priority: idx,
                    }))
                );
            }
        });
    }, [isAuthorized]);

    const refreshUsage = React.useCallback(() => {
        if (!isAuthorized) return;
        setUsageLoading(true);
        requestChatGptSubAction("usage", (res) => {
            setUsageLoading(false);
            if (!res.ok && res.error) {
                setStatusMsg({ tone: "warning", text: res.error });
            } else if (res.ok) {
                setStatusMsg(null);
            }
        });
    }, [isAuthorized]);

    React.useEffect(() => {
        const hasServerCatalog =
            Array.isArray(state.chatgpt_sub_models) &&
            state.chatgpt_sub_models.length > 0;
        if (isAuthorized && !hasServerCatalog && !localCatalog && !compact) {
            refreshModels();
        }
    }, [
        isAuthorized,
        compact,
        state.chatgpt_sub_models,
        localCatalog,
        refreshModels,
    ]);

    const handleSelectModel = React.useCallback(
        (model: chatgpt_sub_model_info) => {
            setConfig("chatgpt_sub_model", model.slug);
            const five = resolveFiveReasoningLevels(model);
            if (!five.includes(currentEffort as ReasoningEffortValue)) {
                const fallbackEffort =
                    model.default_reasoning_level &&
                    five.includes(
                        model.default_reasoning_level.toLowerCase() as ReasoningEffortValue
                    )
                        ? model.default_reasoning_level.toLowerCase()
                        : five[2];
                setConfig("chatgpt_sub_reasoning_effort", fallbackEffort);
            }
        },
        [currentEffort]
    );

    const handleLogin = () => {
        if (authBusy) return;
        setAuthBusy(true);
        setStatusMsg({
            tone: "info",
            text: "已打开浏览器，请在页面中登录 ChatGPT 账号完成授权...",
        });
        requestChatGptSubAction("login", (res) => {
            setAuthBusy(false);
            if (res.ok) {
                if (
                    Array.isArray(res.model_catalog) &&
                    res.model_catalog.length > 0
                ) {
                    setLocalCatalog(res.model_catalog);
                }
                setStatusMsg({
                    tone: "success",
                    text: `授权成功${res.email ? `（${res.email}）` : ""}，已拉取最新 Codex 模型目录，现可直接用于实时翻译。`,
                });
            } else {
                setStatusMsg({
                    tone: "error",
                    text: res.error || "授权未完成，请重试。",
                });
            }
        });
    };

    const handleCancelLogin = () => {
        requestChatGptSubAction("cancel_login", () => {
            setAuthBusy(false);
            setStatusMsg(null);
        });
    };

    const handleImportCodex = () => {
        if (importing) return;
        setImporting(true);
        setStatusMsg(null);
        requestChatGptSubAction("import_codex", (res) => {
            setImporting(false);
            if (res.ok) {
                if (
                    Array.isArray(res.model_catalog) &&
                    res.model_catalog.length > 0
                ) {
                    setLocalCatalog(res.model_catalog);
                }
                setStatusMsg({
                    tone: "success",
                    text: `已导入本地 Codex 授权${res.email ? `（${res.email}）` : ""}并同步模型目录。`,
                });
            } else {
                setStatusMsg({
                    tone: "warning",
                    text: res.error || "导入本地 Codex 授权失败。",
                });
            }
        });
    };

    const handleLogout = () => {
        requestChatGptSubAction("logout", () => {
            setLocalCatalog(null);
            setStatusMsg({ tone: "info", text: "已退出 ChatGPT 订阅授权。" });
        });
    };

    // Compact inline view inside EngineSettings when translator === 8
    if (compact) {
        return (
            <div
                className="px-4 py-3.5 flex flex-col gap-3"
                style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                                backgroundColor: isAuthorized
                                    ? "var(--status-green)"
                                    : "var(--status-amber)",
                            }}
                        />
                        <span className="text-[12.5px] font-semibold text-p truncate">
                            {isAuthorized
                                ? state.config.chatgpt_sub_email || "ChatGPT 订阅已授权"
                                : "尚未授权 ChatGPT 订阅账号"}
                        </span>
                        {planLabel && (
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full md3-chip-primary">
                                {planLabel}
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {!isAuthorized ? (
                            <Button
                                size="small"
                                variant="contained"
                                disabled={authBusy}
                                startIcon={
                                    authBusy ? (
                                        <CircularProgress size={13} color="inherit" />
                                    ) : (
                                        <LoginIcon sx={{ fontSize: 15 }} />
                                    )
                                }
                                onClick={handleLogin}
                                sx={{
                                    bgcolor: "var(--md-sys-color-primary)",
                                    color: "var(--md-sys-color-on-primary)",
                                    fontSize: "0.74rem",
                                    fontWeight: 600,
                                }}
                            >
                                {authBusy ? "等待浏览器授权..." : "立即授权登录"}
                            </Button>
                        ) : (
                            onJumpToApi && (
                                <button
                                    type="button"
                                    onClick={onJumpToApi}
                                    className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                                >
                                    账号与完整额度 →
                                </button>
                            )
                        )}
                    </div>
                </div>

                {/* Unified Codex 5-Stop Capsule Slider + Custom Lightning + Floating Model Picker */}
                <CodexReasoningSlider
                    catalog={catalog}
                    currentModel={currentModel}
                    currentEffort={currentEffort}
                    fastMode={fastMode}
                    isAuthorized={isAuthorized}
                    modelsLoading={modelsLoading}
                    compact
                    formatDisplayName={formatModelDisplayName}
                    onSelectModel={handleSelectModel}
                    onSelectEffort={(lv) =>
                        setConfig("chatgpt_sub_reasoning_effort", lv)
                    }
                    onToggleFastMode={(val) => setConfig("chatgpt_sub_fast_mode", val)}
                    onRefreshModels={refreshModels}
                />

                {/* Compact Live Quota Strip */}
                {isAuthorized &&
                    usage?.ok &&
                    typeof usage.primary_used_percent === "number" && (
                        <div className="pt-2 border-t border-hairline flex flex-col gap-2">
                            <UsageMeterRow
                                label={formatWindowLabel(
                                    usage.primary_window_seconds,
                                    "5 小时窗口额度"
                                )}
                                usedPercent={usage.primary_used_percent}
                                resetText={formatResetCountdown(
                                    usage.primary_reset_after_seconds,
                                    usage.primary_reset_at
                                )}
                                timeRemainingPercent={computeRemainingTimePercent(
                                    usage.primary_window_seconds ?? 18000,
                                    usage.primary_reset_after_seconds,
                                    usage.primary_reset_at
                                )}
                            />
                        </div>
                    )}
            </div>
        );
    }

    // Full Flagship ChatGPT Subscription Section inside ApiSettings
    return (
        <SettingsSection
            title={localization.chatgpt_sub_title[lang]}
            description={localization.chatgpt_sub_desc[lang]}
            action={
                isAuthorized &&
                (isActiveTranslator ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold md3-chip-green">
                        <CheckIcon sx={{ fontSize: 13 }} />
                        <span>当前翻译引擎</span>
                    </span>
                ) : (
                    <ButtonBase
                        onClick={() => setConfig("translator", 8)}
                        sx={{
                            height: 26,
                            px: 1.4,
                            borderRadius: "9999px",
                            fontSize: "0.72rem",
                            fontWeight: 600,
                            backgroundColor: "var(--md-sys-color-primary-container)",
                            color: "var(--md-sys-color-on-primary-container)",
                        }}
                    >
                        设为当前翻译引擎
                    </ButtonBase>
                ))
            }
        >
            {/* 1. Authorization Status & Actions */}
            <div className="px-4 py-3.5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span
                            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                            style={{
                                backgroundColor: isAuthorized
                                    ? "var(--status-green-container)"
                                    : "var(--md-sys-color-surface-container-highest)",
                                color: isAuthorized
                                    ? "var(--status-on-green-container)"
                                    : "var(--md-sys-color-on-surface-variant)",
                            }}
                        >
                            <VerifiedIcon sx={{ fontSize: 19 }} />
                        </span>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[13.5px] font-semibold text-p truncate">
                                    {isAuthorized
                                        ? state.config.chatgpt_sub_email || "ChatGPT 已授权账号"
                                        : "未连接 ChatGPT 订阅账号"}
                                </span>
                                {isAuthorized && planLabel && (
                                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full md3-chip-primary">
                                        {planLabel}
                                    </span>
                                )}
                                {isAuthorized && fastMode && (
                                    <span
                                        className="inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.5 rounded-full"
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
                            </div>
                            <p className="text-[11.5px] text-s mt-0.5 truncate">
                                {isAuthorized
                                    ? `授权有效 · ${activeModelInfo.display_name}${
                                          state.config.chatgpt_sub_account_id
                                              ? ` · ID ${state.config.chatgpt_sub_account_id.slice(0, 8)}...`
                                              : ""
                                      }`
                                    : "通过官方 OAuth PKCE 浏览器安全授权，令牌仅保存在本地配置文件"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                        {authBusy ? (
                            <Button
                                size="small"
                                variant="outlined"
                                onClick={handleCancelLogin}
                                sx={{
                                    borderColor: "var(--md-sys-color-error)",
                                    color: "var(--md-sys-color-error)",
                                    fontSize: "0.75rem",
                                }}
                            >
                                取消等待授权
                            </Button>
                        ) : (
                            <Button
                                size="small"
                                variant="contained"
                                startIcon={<LoginIcon sx={{ fontSize: 15 }} />}
                                onClick={handleLogin}
                                sx={{
                                    bgcolor: "var(--md-sys-color-primary)",
                                    color: "var(--md-sys-color-on-primary)",
                                    "&:hover": {
                                        bgcolor: "var(--md-sys-color-primary)",
                                        opacity: 0.92,
                                    },
                                    fontSize: "0.76rem",
                                    fontWeight: 600,
                                }}
                            >
                                {isAuthorized ? "重新授权" : "授权登录 ChatGPT"}
                            </Button>
                        )}

                        {!isAuthorized && !authBusy && (
                            <Tooltip title="如果你电脑已登录 OpenAI Codex CLI，可直接读取 ~/.codex/auth.json 免重复登录">
                                <Button
                                    size="small"
                                    variant="outlined"
                                    disabled={importing}
                                    startIcon={
                                        importing ? (
                                            <CircularProgress size={13} />
                                        ) : (
                                            <ImportIcon sx={{ fontSize: 15 }} />
                                        )
                                    }
                                    onClick={handleImportCodex}
                                    sx={{
                                        borderColor: "var(--md-sys-color-outline)",
                                        color: "var(--md-sys-color-on-surface)",
                                        fontSize: "0.74rem",
                                    }}
                                >
                                    导入 Codex 授权
                                </Button>
                            </Tooltip>
                        )}

                        {isAuthorized && !authBusy && (
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<LogoutIcon sx={{ fontSize: 15 }} />}
                                onClick={handleLogout}
                                sx={{
                                    borderColor: "var(--md-sys-color-outline)",
                                    color: "var(--md-sys-color-on-surface-variant)",
                                    fontSize: "0.74rem",
                                }}
                            >
                                退出授权
                            </Button>
                        )}
                    </div>
                </div>

                {statusMsg && (
                    <SectionNotice tone={statusMsg.tone}>{statusMsg.text}</SectionNotice>
                )}
            </div>

            {/* 2. Unified Codex Model Picker + 5-Stop Reasoning Capsule Slider + Custom Lightning + Stardust */}
            <div className="px-4 py-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                    <div>
                        <p className="text-[13px] font-semibold text-p leading-snug">
                            模型、推理强度与 2x 快速模式
                        </p>
                        <p className="text-[11.5px] text-s mt-0.5">
                            点击模型名切换 Codex 模型，拖动胶囊滑块调节 5 档推理强度，点亮闪电开启 2x 加速
                        </p>
                    </div>
                    {isAuthorized && (
                        <Tooltip title="同步最新 OpenAI Codex 模型目录">
                            <ButtonBase
                                type="button"
                                disabled={modelsLoading}
                                onClick={refreshModels}
                                sx={{
                                    height: 28,
                                    px: 1.3,
                                    borderRadius: "9999px",
                                    fontSize: "0.72rem",
                                    fontWeight: 500,
                                    gap: 0.55,
                                    backgroundColor:
                                        "var(--md-sys-color-surface-container-high)",
                                    color: "var(--md-sys-color-on-surface-variant)",
                                    flexShrink: 0,
                                }}
                            >
                                {modelsLoading ? (
                                    <CircularProgress
                                        size={12}
                                        sx={{ color: "var(--md-sys-color-primary)" }}
                                    />
                                ) : (
                                    <RefreshIcon sx={{ fontSize: 14 }} />
                                )}
                                <span>同步模型 ({catalog.length})</span>
                            </ButtonBase>
                        </Tooltip>
                    )}
                </div>

                <CodexReasoningSlider
                    catalog={catalog}
                    currentModel={currentModel}
                    currentEffort={currentEffort}
                    fastMode={fastMode}
                    isAuthorized={isAuthorized}
                    modelsLoading={modelsLoading}
                    formatDisplayName={formatModelDisplayName}
                    onSelectModel={handleSelectModel}
                    onSelectEffort={(lv) =>
                        setConfig("chatgpt_sub_reasoning_effort", lv)
                    }
                    onToggleFastMode={(val) => setConfig("chatgpt_sub_fast_mode", val)}
                    onRefreshModels={refreshModels}
                />
            </div>

            {/* 3. Live Quota Usage Display (5h + 7d windows, filled by remaining% + time pace tick) */}
            <div className="px-4 py-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-p">订阅额度用量</span>
                        {usage?.ok && usage.unlimited && (
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold md3-chip-green">
                                Unlimited
                            </span>
                        )}
                        {usage?.ok && usage.has_credits && usage.credit_balance && (
                            <span className="font-mono px-2 py-0.5 rounded-full text-[10.5px] md3-chip-neutral">
                                Credits: {usage.credit_balance}
                            </span>
                        )}
                    </div>
                    <ButtonBase
                        disabled={!isAuthorized || usageLoading}
                        onClick={refreshUsage}
                        sx={{
                            height: 28,
                            px: 1.4,
                            borderRadius: "9999px",
                            fontSize: "0.73rem",
                            fontWeight: 500,
                            gap: 0.6,
                            opacity: isAuthorized ? 1 : 0.4,
                            backgroundColor: "var(--md-sys-color-surface-container-high)",
                            color: "var(--md-sys-color-on-surface-variant)",
                        }}
                    >
                        {usageLoading ? (
                            <CircularProgress
                                size={12}
                                sx={{ color: "var(--md-sys-color-primary)" }}
                            />
                        ) : (
                            <RefreshIcon sx={{ fontSize: 14 }} />
                        )}
                        <span>刷新额度</span>
                    </ButtonBase>
                </div>

                {!isAuthorized ? (
                    <p className="text-[12px] text-s">
                        完成上方 ChatGPT 授权登录后，此处将自动展示 5 小时窗口与 7 天周期的实时剩余额度及重置倒计时。
                    </p>
                ) : usage?.ok ? (
                    <div
                        className="rounded-2xl p-3.5 border flex flex-col gap-3"
                        style={{
                            backgroundColor: "var(--md-sys-color-surface-container-low)",
                            borderColor: "var(--md-sys-color-outline-variant)",
                        }}
                    >
                        {usage.limit_reached && (
                            <SectionNotice tone="error">
                                当前 ChatGPT 订阅窗口额度已达上限，请等待重置或临时切换其他翻译引擎。
                            </SectionNotice>
                        )}

                        {typeof usage.primary_used_percent === "number" && (
                            <UsageMeterRow
                                label={formatWindowLabel(
                                    usage.primary_window_seconds,
                                    "5 小时窗口额度"
                                )}
                                usedPercent={usage.primary_used_percent}
                                resetText={formatResetCountdown(
                                    usage.primary_reset_after_seconds,
                                    usage.primary_reset_at
                                )}
                                timeRemainingPercent={computeRemainingTimePercent(
                                    usage.primary_window_seconds ?? 18000,
                                    usage.primary_reset_after_seconds,
                                    usage.primary_reset_at
                                )}
                            />
                        )}

                        {typeof usage.secondary_used_percent === "number" && (
                            <UsageMeterRow
                                label={formatWindowLabel(
                                    usage.secondary_window_seconds,
                                    "7 天周期额度"
                                )}
                                usedPercent={usage.secondary_used_percent}
                                resetText={formatResetCountdown(
                                    usage.secondary_reset_after_seconds,
                                    usage.secondary_reset_at
                                )}
                                timeRemainingPercent={computeRemainingTimePercent(
                                    usage.secondary_window_seconds ?? 604800,
                                    usage.secondary_reset_after_seconds,
                                    usage.secondary_reset_at
                                )}
                            />
                        )}

                        {typeof usage.primary_used_percent !== "number" &&
                            typeof usage.secondary_used_percent !== "number" && (
                                <p className="text-[12px] text-s">
                                    已获取账号状态（套餐：{planLabel || "ChatGPT"}），当前账号未返回分窗口用量比例。
                                </p>
                            )}
                    </div>
                ) : (
                    <div className="flex items-center justify-between gap-2 text-[12px] text-s">
                        <span>{usage?.error || "点击右上角「刷新额度」拉取实时订阅配额。"}</span>
                    </div>
                )}
            </div>
        </SettingsSection>
    );
}
