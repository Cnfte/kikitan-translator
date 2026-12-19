import * as React from "react";
import {
    Button,
    CircularProgress,
    IconButton,
    MenuItem,
    Select,
    TextField,
    Tooltip,
} from "@mui/material";
import {
    Add,
    DeleteOutline,
    ExpandMore as ExpandMoreIcon,
    Refresh as RefreshIcon,
    TravelExplore as DetectIcon,
    VpnKey as KeyIcon,
} from "@mui/icons-material";

import { AnimatePresence, motion } from "framer-motion";
import { app_state, custom_provider } from "../../util/constants";
import { apiProviders, keyOnlyProviders } from "../../util/providers";
import { localization } from "../../util/localization";
import { modelsResponse, openURL, requestModels, setConfig } from "../../util/photino";
import {
    MD3_EMPHASIZED_EASE,
    Md3ModelPicker,
    ModelOptionMeta,
    SettingsSection,
} from "../../components/UiPrimitives";
import ChatGptSubscriptionCard from "../../components/ChatGptSubscriptionCard";

const RECOMMENDED_MODELS: Record<string, ModelOptionMeta[]> = {
    deepseek: [
        { id: "deepseek-chat", badge: "极速推荐" },
        { id: "deepseek-reasoner", badge: "深度推理" },
    ],
    openai: [
        { id: "gpt-4o-mini", badge: "性价比" },
        { id: "gpt-4.1-mini", badge: "低延迟" },
        { id: "gpt-4o", badge: "高质量" },
    ],
    claude: [
        { id: "claude-sonnet-4-5", badge: "均衡推荐" },
        { id: "claude-3-5-haiku-latest", badge: "极速" },
    ],
    groq: [
        { id: "qwen/qwen3.8-27b", badge: "多语推荐" },
        { id: "llama-3.3-70b-versatile", badge: "通用" },
        { id: "llama-3.1-8b-instant", badge: "毫秒级" },
    ],
    kimi: [
        { id: "kimi-k2.6", badge: "推荐" },
        { id: "moonshot-v1-8k", badge: "快速" },
    ],
    glm: [
        { id: "glm-4-flash", badge: "免费极速" },
        { id: "glm-4.5-air", badge: "均衡" },
        { id: "glm-5.3", badge: "旗舰" },
    ],
};

type provider_status = {
    loading: boolean;
    models: string[];
    error: string;
    message: string;
    detected?: string;
};

const emptyStatus: provider_status = { loading: false, models: [], error: "", message: "" };
const protocolStyles = ["openai", "claude", "gemini"];
const emptyDraft: custom_provider = { id: "", name: "", protocol: "openai", base_url: "", api_key: "", model: "" };

type card_patch = {
    apiKey?: string;
    model?: string;
    baseUrl?: string;
    protocol?: string;
};

type provider_card = {
    key: string;
    name: string;
    apiKey: string;
    model: string;
    baseUrl: string;
    defaultBaseUrl: string;
    defaultModel: string;
    modelsHelpUrl: string;
    forcedThinking: string[];
    isCustom: boolean;
    protocol?: string;
    onPatch: (patch: card_patch) => void;
    onDelete?: () => void;
};

export default function ApiSettings({ state }: { state: app_state }) {
    const [statuses, setStatuses] = React.useState<Record<string, provider_status>>({});
    const [expandedKey, setExpandedKey] = React.useState<string | null>(() => {
        const firstConfigured = apiProviders.find((p) => ((state.config[p.keyField] as string) ?? "").trim().length > 0);
        return firstConfigured?.id ?? apiProviders[0]?.id ?? null;
    });
    const [draft, setDraft] = React.useState<custom_provider>(emptyDraft);
    const [draftError, setDraftError] = React.useState("");
    const lastFetchedKey = React.useRef<Record<string, string>>({});

    const language = state.config.language;
    const customProviders: custom_provider[] = state.config.custom_providers ?? [];

    const updateCustom = (index: number, patch: card_patch) => {
        const providers = [...customProviders];
        const current = providers[index];
        if (!current) return;
        providers[index] = {
            ...current,
            api_key: patch.apiKey !== undefined ? patch.apiKey : current.api_key,
            model: patch.model !== undefined ? patch.model : current.model,
            base_url: patch.baseUrl !== undefined ? patch.baseUrl : current.base_url,
            protocol: patch.protocol !== undefined ? patch.protocol : current.protocol,
        };
        setConfig("custom_providers", providers);
    };

    const removeCustomProvider = (provider: custom_provider) => {
        setConfig("custom_providers", customProviders.filter((entry) => entry.id !== provider.id));
        if (state.config.custom_provider_id === provider.id) setConfig("custom_provider_id", "");
    };

    const cards: provider_card[] = [
        ...apiProviders.map((info) => ({
            key: info.id,
            name: info.name,
            apiKey: (state.config[info.keyField] as string) ?? "",
            model: (state.config[info.modelField] as string) ?? info.defaultModel,
            baseUrl: (state.config[info.baseUrlField] as string) ?? info.defaultBaseUrl,
            defaultBaseUrl: info.defaultBaseUrl,
            defaultModel: info.defaultModel,
            modelsHelpUrl: info.keyUrl,
            forcedThinking: info.forcedThinking,
            isCustom: false,
            onPatch: (patch: card_patch) => {
                if (patch.apiKey !== undefined) setConfig(info.keyField, patch.apiKey);
                if (patch.model !== undefined) setConfig(info.modelField, patch.model);
                if (patch.baseUrl !== undefined) setConfig(info.baseUrlField, patch.baseUrl);
            },
        })),
        ...customProviders.map((provider, index) => ({
            key: provider.id,
            name: provider.name.length > 0 ? provider.name : provider.base_url,
            apiKey: provider.api_key,
            model: provider.model,
            baseUrl: provider.base_url,
            defaultBaseUrl: provider.base_url,
            defaultModel: provider.model,
            modelsHelpUrl: "",
            forcedThinking: [],
            isCustom: true,
            protocol: provider.protocol,
            onPatch: (patch: card_patch) => updateCustom(index, patch),
            onDelete: () => removeCustomProvider(provider),
        })),
    ];

    const setStatus = (key: string, patch: Partial<provider_status>) => {
        setStatuses((previous) => ({
            ...previous,
            [key]: { ...(previous[key] ?? emptyStatus), ...patch },
        }));
    };

    const loadModels = (card: provider_card, protocolOverride?: string) => {
        const apiKey = card.apiKey.trim();
        if (apiKey.length === 0) return;

        setStatus(card.key, { loading: true, error: "", message: "" });
        lastFetchedKey.current[card.key] = apiKey;

        requestModels(
            card.key,
            protocolOverride ?? (card.isCustom ? card.protocol : undefined),
            (response: modelsResponse) => {
                setStatus(card.key, {
                    loading: false,
                    models: response.models ?? [],
                    error: response.ok ? "" : response.error || "failed",
                    message: response.message ?? "",
                });
            }
        );
    };

    const detectProtocol = (card: provider_card) => {
        const apiKey = card.apiKey.trim();
        if (apiKey.length === 0) return;

        setStatus(card.key, { loading: true, error: "", message: "" });

        const attempt = (index: number) => {
            if (index >= protocolStyles.length) {
                setStatus(card.key, { loading: false, error: "detect_failed", message: "" });
                return;
            }
            const candidate = protocolStyles[index];
            requestModels(card.key, candidate, (response: modelsResponse) => {
                if (response.ok && (response.models?.length ?? 0) > 0) {
                    card.onPatch({ protocol: candidate });
                    setStatus(card.key, {
                        loading: false,
                        models: response.models,
                        error: "",
                        message: "",
                        detected: candidate,
                    });
                    return;
                }
                attempt(index + 1);
            });
        };
        attempt(0);
    };

    React.useEffect(() => {
        const timer = window.setTimeout(() => {
            cards.forEach((card) => {
                const apiKey = card.apiKey.trim();
                if (apiKey.length > 0 && lastFetchedKey.current[card.key] !== apiKey) {
                    loadModels(card, card.isCustom ? card.protocol : undefined);
                }
            });
        }, 800);
        return () => window.clearTimeout(timer);
    }, [state.config]);

    const addCustomProvider = () => {
        const baseUrl = draft.base_url.trim();
        if (!/^https?:\/\//i.test(baseUrl)) {
            setDraftError(localization.invalid_base_url[language]);
            return;
        }
        setDraftError("");
        const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
        setConfig("custom_providers", [
            ...customProviders,
            {
                ...draft,
                id,
                name: draft.name.trim(),
                base_url: baseUrl,
                api_key: draft.api_key.trim(),
                model: draft.model.trim(),
            },
        ]);
        setDraft(emptyDraft);
        setExpandedKey(id);
    };

    const errorText = (status: provider_status) => {
        switch (status.error) {
            case "no_api_key":
                return localization.models_need_key[language];
            case "http_401":
                return localization.models_unauthorized[language];
            case "http_403":
                return localization.models_forbidden[language];
            case "http_429":
                return localization.models_rate_limited[language];
            case "empty":
                return localization.models_empty[language];
            case "detect_failed":
                return localization.detect_failed[language];
            case "unknown_provider":
                return localization.custom_provider_missing[language];
            default:
                return localization.models_failed[language].replace(
                    "{code}",
                    status.error + (status.message.length > 0 ? `: ${status.message}` : "")
                );
        }
    };

    const renderProviderRow = (card: provider_card) => {
        const status = statuses[card.key];
        const hasKey = card.apiKey.trim().length > 0;
        const expanded = expandedKey === card.key;
        const options = Array.from(
            new Set([
                ...(status?.models ?? []),
                ...(card.model.length > 0 ? [card.model] : []),
                ...(card.defaultModel.length > 0 ? [card.defaultModel] : []),
            ])
        );

        return (
            <div key={card.key} data-testid={card.isCustom ? "custom-provider-card" : "provider-card"}>
                {/* Compact Header Row */}
                <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedKey(expanded ? null : card.key)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setExpandedKey(expanded ? null : card.key);
                        }
                    }}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                                status?.error
                                    ? "bg-red-400"
                                    : hasKey
                                        ? "bg-emerald-400"
                                        : "bg-zinc-500/40"
                            }`}
                        />
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-[13px] font-semibold text-p truncate">{card.name}</span>
                                {card.isCustom && (
                                    <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded status-pill-neutral">
                                        {card.protocol}
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] font-mono text-t truncate">
                                {card.model || card.defaultModel || "default"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {status?.loading ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] status-pill-neutral">
                                <CircularProgress size={10} />
                                <span>{localization.models_loading[language]}</span>
                            </span>
                        ) : status?.error ? (
                            <Tooltip title={status.message || errorText(status)}>
                                <span className="px-2 py-0.5 rounded-md text-[11px] status-pill-red max-w-[160px] truncate">
                                    {errorText(status)}
                                </span>
                            </Tooltip>
                        ) : hasKey ? (
                            <span className="px-2 py-0.5 rounded-md text-[11px] status-pill-green font-medium">
                                {status && status.models.length > 0
                                    ? localization.models_available[language].replace("{count}", `${status.models.length}`)
                                    : localization.configured[language]}
                            </span>
                        ) : (
                            <span className="px-2 py-0.5 rounded-md text-[11px] status-pill-neutral">
                                {localization.api_key_not_set[language]}
                            </span>
                        )}

                        <ExpandMoreIcon
                            sx={{
                                fontSize: 18,
                                color: "var(--text-tertiary)",
                                transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                                transition: "transform 160ms ease",
                            }}
                        />
                    </div>
                </div>

                {/* Animated MD3 Expanded Editor Panel */}
                <AnimatePresence initial={false}>
                {expanded && (
                    <motion.div
                        key="panel"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: MD3_EMPHASIZED_EASE }}
                        className="overflow-hidden"
                    >
                    <div
                        className="px-4 pb-4 pt-3.5 border-t border-hairline flex flex-col gap-3.5"
                        style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-s">
                                {card.isCustom ? "自定义中转服务配置" : `${card.name} 密钥与模型配置`}
                            </span>
                            <div className="flex items-center gap-1">
                                {card.modelsHelpUrl && (
                                    <Tooltip title={localization.get_api_key[language]}>
                                        <IconButton
                                            size="small"
                                            sx={{ color: "var(--text-secondary)", "&:hover": { color: "var(--accent)" } }}
                                            onClick={() => openURL(card.modelsHelpUrl)}
                                        >
                                            <KeyIcon sx={{ fontSize: 16 }} />
                                        </IconButton>
                                    </Tooltip>
                                )}
                                {card.isCustom && (
                                    <Tooltip title={localization.detect_protocol[language]}>
                                        <IconButton
                                            size="small"
                                            sx={{ color: "var(--text-secondary)", "&:hover": { color: "var(--accent)" } }}
                                            onClick={() => detectProtocol(card)}
                                        >
                                            <DetectIcon sx={{ fontSize: 16 }} />
                                        </IconButton>
                                    </Tooltip>
                                )}
                                <Tooltip title={localization.refresh_models[language]}>
                                    <IconButton
                                        size="small"
                                        sx={{ color: "var(--text-secondary)", "&:hover": { color: "var(--accent)" } }}
                                        onClick={() => loadModels(card, card.isCustom ? card.protocol : undefined)}
                                    >
                                        <RefreshIcon sx={{ fontSize: 16 }} />
                                    </IconButton>
                                </Tooltip>
                                {card.isCustom && card.onDelete && (
                                    <Tooltip title={localization.delete[language]}>
                                        <IconButton
                                            size="small"
                                            sx={{ color: "var(--text-secondary)", "&:hover": { color: "var(--red)" } }}
                                            onClick={card.onDelete}
                                        >
                                            <DeleteOutline sx={{ fontSize: 16 }} />
                                        </IconButton>
                                    </Tooltip>
                                )}
                            </div>
                        </div>

                        <TextField
                            size="small"
                            type="password"
                            fullWidth
                            label={localization.api_key[language]}
                            value={card.apiKey}
                            onChange={(e) => card.onPatch({ apiKey: e.target.value })}
                        />

                        <TextField
                            size="small"
                            type="text"
                            fullWidth
                            label={localization.base_url[language]}
                            placeholder={card.defaultBaseUrl}
                            value={card.baseUrl}
                            onChange={(e) => card.onPatch({ baseUrl: e.target.value })}
                        />

                        <div className="flex flex-col gap-2.5">
                            {card.isCustom && (
                                <Select
                                    size="small"
                                    sx={{ width: 160, height: 36 }}
                                    value={card.protocol ?? "openai"}
                                    onChange={(e) => card.onPatch({ protocol: e.target.value })}
                                >
                                    <MenuItem value="openai">OpenAI 兼容协议</MenuItem>
                                    <MenuItem value="claude">Claude (Anthropic)</MenuItem>
                                    <MenuItem value="gemini">Google Gemini</MenuItem>
                                </Select>
                            )}

                            <Md3ModelPicker
                                label={localization.model[language]}
                                value={card.model}
                                defaultModel={card.defaultModel}
                                models={options}
                                recommended={card.isCustom ? [] : (RECOMMENDED_MODELS[card.key] ?? [])}
                                forcedThinking={card.forcedThinking}
                                loading={!!status?.loading}
                                onChange={(model) => card.onPatch({ model })}
                                onRefresh={
                                    hasKey
                                        ? () => loadModels(card, card.isCustom ? card.protocol : undefined)
                                        : undefined
                                }
                            />
                        </div>
                    </div>
                    </motion.div>
                )}
                </AnimatePresence>
            </div>
        );
    };

    return (
        <div className="flex flex-col gap-6 max-w-2xl">
            <ChatGptSubscriptionCard state={state} />

            <SettingsSection
                title={localization.translator_settings[language]}
                description="点击任意服务商展开编辑 API Key、Base URL 与搜索式模型选择器（绿点表示已配置密钥）"
            >
                {cards.filter((c) => !c.isCustom).map(renderProviderRow)}
                {keyOnlyProviders.map((kp) => {
                    const val = (state.config[kp.keyField] as string) ?? "";
                    const hasKey = val.trim().length > 0;
                    const expanded = expandedKey === kp.id;
                    return (
                        <div key={kp.id}>
                            <div
                                role="button"
                                tabIndex={0}
                                onClick={() => setExpandedKey(expanded ? null : kp.id)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        setExpandedKey(expanded ? null : kp.id);
                                    }
                                }}
                                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                        className={`w-2 h-2 rounded-full shrink-0 ${
                                            hasKey ? "bg-emerald-400" : "bg-zinc-500/40"
                                        }`}
                                    />
                                    <div className="min-w-0">
                                        <span className="text-[13px] font-semibold text-p truncate block">
                                            {kp.name} Live
                                        </span>
                                        <p className="text-[11px] font-mono text-t truncate">{kp.fixedModel}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span
                                        className={`px-2 py-0.5 rounded-md text-[11px] ${
                                            hasKey ? "status-pill-green font-medium" : "status-pill-neutral"
                                        }`}
                                    >
                                        {hasKey ? localization.configured[language] : localization.api_key_not_set[language]}
                                    </span>
                                    <ExpandMoreIcon
                                        sx={{
                                            fontSize: 18,
                                            color: "var(--text-tertiary)",
                                            transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                                            transition: "transform 160ms ease",
                                        }}
                                    />
                                </div>
                            </div>
                            <AnimatePresence initial={false}>
                                {expanded && (
                                    <motion.div
                                        key="kp-panel"
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.22, ease: MD3_EMPHASIZED_EASE }}
                                        className="overflow-hidden"
                                    >
                                        <div
                                            className="px-4 pb-4 pt-3 border-t border-hairline flex flex-col gap-3"
                                            style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-[11px] text-s">
                                                    用于 Gemini Live 语音识别与内置同声传译
                                                </span>
                                                <Tooltip title={localization.get_api_key[language]}>
                                                    <IconButton
                                                        size="small"
                                                        sx={{ color: "var(--text-secondary)", "&:hover": { color: "var(--accent)" } }}
                                                        onClick={() => openURL(kp.keyUrl)}
                                                    >
                                                        <KeyIcon sx={{ fontSize: 16 }} />
                                                    </IconButton>
                                                </Tooltip>
                                            </div>
                                            <TextField
                                                size="small"
                                                type="password"
                                                fullWidth
                                                label={localization.api_key[language]}
                                                value={val}
                                                onChange={(e) => setConfig(kp.keyField, e.target.value)}
                                            />
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    );
                })}
            </SettingsSection>

            <SettingsSection
                title={localization.custom_providers[language]}
                description="支持任意 OpenAI / Claude / Gemini 兼容中转站与本地大模型服务"
            >
                {cards.filter((c) => c.isCustom).map(renderProviderRow)}

                <div className="p-4 flex flex-col gap-2.5">
                    <p className="text-xs font-semibold text-p">{localization.add_custom_provider[language]}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <TextField
                            size="small"
                            label={localization.provider_name[language]}
                            value={draft.name}
                            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        />
                        <Select
                            size="small"
                            sx={{ height: 38 }}
                            value={draft.protocol}
                            onChange={(e) => setDraft({ ...draft, protocol: e.target.value })}
                        >
                            <MenuItem value="openai">OpenAI</MenuItem>
                            <MenuItem value="claude">Claude</MenuItem>
                            <MenuItem value="gemini">Gemini</MenuItem>
                        </Select>
                        <TextField
                            size="small"
                            label={localization.model[language]}
                            value={draft.model}
                            onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                        />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <TextField
                            size="small"
                            label={localization.base_url[language]}
                            placeholder="https://api.example.com/v1"
                            value={draft.base_url}
                            onChange={(e) => setDraft({ ...draft, base_url: e.target.value })}
                        />
                        <TextField
                            size="small"
                            type="password"
                            label={localization.api_key[language]}
                            value={draft.api_key}
                            onChange={(e) => setDraft({ ...draft, api_key: e.target.value })}
                        />
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                        {draftError ? (
                            <span className="text-xs text-red-400">{draftError}</span>
                        ) : (
                            <span className="text-[11px] text-t">添加后可在列表中一键探测兼容协议与拉取模型</span>
                        )}
                        <Button
                            size="small"
                            variant="contained"
                            startIcon={<Add fontSize="small" />}
                            onClick={addCustomProvider}
                            sx={{ bgcolor: "var(--accent)", "&:hover": { bgcolor: "var(--accent-hover)" }, color: "var(--accent-fg)", px: 2, fontSize: "0.75rem", fontWeight: 600 }}
                        >
                            {localization.add_custom_provider[language]}
                        </Button>
                    </div>
                </div>
            </SettingsSection>
        </div>
    );
}
