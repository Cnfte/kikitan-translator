import * as React from "react";
import { ButtonBase, CircularProgress } from "@mui/material";
import {
    AutoAwesome as AutoAwesomeIcon,
    Check as CheckIcon,
    Close as CloseIcon,
    ExpandMore as ExpandMoreIcon,
    Refresh as RefreshIcon,
    Search as SearchIcon,
} from "@mui/icons-material";
import { motion, AnimatePresence } from "framer-motion";

/** Official Material Design 3 Expressive Spring & Emphasized Curves */
export const MD3_SPRING_SPATIAL = {
    type: "spring" as const,
    stiffness: 480,
    damping: 32,
    mass: 0.9,
};

export const MD3_SPRING_FAST = {
    type: "spring" as const,
    stiffness: 580,
    damping: 36,
};

export const MD3_EMPHASIZED_EASE = [0.2, 0, 0, 1] as const;

/**
 * Material Design 3 Expressive Switch (52x32)
 * Thumb morphs from 16px (OFF) -> 24px (ON) with checkmark icon & spring physics.
 */
export function SwitchControl({
    checked,
    onChange,
    disabled,
    ariaLabel,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    ariaLabel?: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={ariaLabel}
            disabled={disabled}
            onClick={() => !disabled && onChange(!checked)}
            className={`relative inline-flex h-[30px] w-[50px] shrink-0 items-center rounded-full border-2 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] ${
                disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
            }`}
            style={{
                backgroundColor: checked
                    ? "var(--md-sys-color-primary)"
                    : "var(--md-sys-color-surface-container-highest)",
                borderColor: checked
                    ? "var(--md-sys-color-primary)"
                    : "var(--md-sys-color-outline)",
            }}
        >
            <motion.span
                layout
                transition={MD3_SPRING_FAST}
                animate={{
                    x: checked ? 21 : 3,
                    width: checked ? 22 : 16,
                    height: checked ? 22 : 16,
                }}
                whileTap={disabled ? undefined : { scale: 1.15 }}
                className="flex items-center justify-center rounded-full pointer-events-none"
                style={{
                    backgroundColor: checked
                        ? "var(--md-sys-color-on-primary)"
                        : "var(--md-sys-color-outline)",
                    color: checked
                        ? "var(--md-sys-color-primary)"
                        : "transparent",
                }}
            >
                <AnimatePresence initial={false}>
                    {checked && (
                        <motion.span
                            key="check"
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ duration: 0.14 }}
                            className="flex items-center justify-center"
                        >
                            <CheckIcon sx={{ fontSize: 14, strokeWidth: 2 }} />
                        </motion.span>
                    )}
                </AnimatePresence>
            </motion.span>
        </button>
    );
}

/**
 * Material Design 3 Surface Container Card Section
 */
export function SettingsSection({
    title,
    description,
    action,
    children,
}: {
    title: string;
    description?: string;
    action?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: MD3_EMPHASIZED_EASE }}
            className="flex flex-col gap-2"
        >
            <div className="flex items-end justify-between px-1.5 gap-2">
                <div>
                    <h4
                        className="text-[12px] font-semibold tracking-wide"
                        style={{ color: "var(--md-sys-color-primary)" }}
                    >
                        {title}
                    </h4>
                    {description && (
                        <p className="text-[12px] text-s mt-0.5 leading-relaxed">
                            {description}
                        </p>
                    )}
                </div>
                {action && <div className="shrink-0">{action}</div>}
            </div>
            <div className="md3-card divide-y divide-[var(--md-sys-color-outline-variant)] overflow-hidden">
                {children}
            </div>
        </motion.section>
    );
}

/**
 * Material Design 3 Two-Line List Item Row
 */
export function SettingsRow({
    label,
    description,
    control,
    vertical,
}: {
    label: string;
    description?: string;
    control: React.ReactNode;
    vertical?: boolean;
}) {
    if (vertical) {
        return (
            <div className="px-4 py-3.5 flex flex-col gap-3">
                <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-p leading-snug">{label}</p>
                    {description && (
                        <p className="text-[12px] text-s mt-0.5 leading-relaxed">{description}</p>
                    )}
                </div>
                <div className="w-full">{control}</div>
            </div>
        );
    }

    return (
        <div className="px-4 py-3.5 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium text-p leading-snug">{label}</p>
                {description && (
                    <p className="text-[12px] text-s mt-0.5 leading-relaxed">{description}</p>
                )}
            </div>
            <div className="shrink-0 flex items-center">{control}</div>
        </div>
    );
}

/**
 * Material Design 3 Connected Segmented Button with spring layoutId pill & animated checkmark
 */
export function SegmentedControl<T extends string | number>({
    value,
    options,
    onChange,
    size = "md",
}: {
    value: T;
    options: { value: T; label: string; icon?: React.ReactNode }[];
    onChange: (value: T) => void;
    size?: "sm" | "md";
}) {
    const groupId = React.useId();

    return (
        <div
            className="inline-flex items-center p-1 rounded-full border gap-0.5"
            style={{
                backgroundColor: "var(--md-sys-color-surface-container-high)",
                borderColor: "var(--md-sys-color-outline-variant)",
            }}
        >
            {options.map((opt) => {
                const active = opt.value === value;
                return (
                    <ButtonBase
                        key={String(opt.value)}
                        onClick={() => onChange(opt.value)}
                        sx={{
                            borderRadius: "9999px",
                            position: "relative",
                            overflow: "hidden",
                            px: size === "sm" ? 1.5 : 2,
                            height: size === "sm" ? 28 : 34,
                            fontSize: size === "sm" ? "0.75rem" : "0.78rem",
                            fontWeight: active ? 600 : 500,
                            color: active
                                ? "var(--md-sys-color-on-secondary-container)"
                                : "var(--md-sys-color-on-surface-variant)",
                            transition: "color 180ms cubic-bezier(0.2, 0, 0, 1)",
                        }}
                    >
                        {active && (
                            <motion.span
                                layoutId={`md3-seg-${groupId}`}
                                transition={MD3_SPRING_SPATIAL}
                                className="absolute inset-0 rounded-full"
                                style={{ backgroundColor: "var(--md-sys-color-secondary-container)" }}
                            />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
                            {active ? (
                                <CheckIcon sx={{ fontSize: size === "sm" ? 13 : 15 }} />
                            ) : (
                                opt.icon
                            )}
                            <span>{opt.label}</span>
                        </span>
                    </ButtonBase>
                );
            })}
        </div>
    );
}

/**
 * Material Design 3 Tonal Notice Banner
 */
export function SectionNotice({
    tone = "info",
    children,
}: {
    tone?: "info" | "warning" | "success" | "error";
    children: React.ReactNode;
}) {
    const styleMap: Record<string, React.CSSProperties> = {
        info: {
            backgroundColor: "var(--md-sys-color-secondary-container)",
            color: "var(--md-sys-color-on-secondary-container)",
        },
        warning: {
            backgroundColor: "var(--status-amber-container)",
            color: "var(--status-on-amber-container)",
        },
        success: {
            backgroundColor: "var(--status-green-container)",
            color: "var(--status-on-green-container)",
        },
        error: {
            backgroundColor: "var(--md-sys-color-error-container)",
            color: "var(--md-sys-color-on-error-container)",
        },
    };
    return (
        <div
            className="rounded-2xl px-4 py-3 text-[12px] leading-relaxed font-medium"
            style={styleMap[tone]}
        >
            {children}
        </div>
    );
}

/**
 * Material 3 Expressive Live Audio Equalizer Waveform (4 spring-driven bars)
 */
export function AudioWaveBars({
    active,
    color = "currentColor",
    height = 14,
}: {
    active: boolean;
    color?: string;
    height?: number;
}) {
    const heights = [
        [0.25, 0.95, 0.4, 0.75, 0.25],
        [0.45, 0.3, 1.0, 0.5, 0.45],
        [0.3, 0.85, 0.35, 0.9, 0.3],
        [0.55, 0.4, 0.8, 0.3, 0.55],
    ];
    return (
        <span
            className="inline-flex items-center gap-[2.5px] shrink-0"
            style={{ height }}
            aria-hidden="true"
        >
            {heights.map((seq, idx) => (
                <motion.span
                    key={idx}
                    className="w-[2.5px] rounded-full"
                    style={{ backgroundColor: color }}
                    animate={
                        active
                            ? { height: seq.map((v) => Math.max(3, Math.round(v * height))) }
                            : { height: 4 }
                    }
                    transition={
                        active
                            ? {
                                  duration: 0.9 + idx * 0.14,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                              }
                            : { duration: 0.2 }
                    }
                />
            ))}
        </span>
    );
}

/**
 * Material Design 3 Expressive Slider with active primary-filled left track
 */
export function Md3Slider({
    min,
    max,
    step = 1,
    value,
    onChange,
    className = "flex-1",
}: {
    min: number;
    max: number;
    step?: number;
    value: number;
    onChange: (value: number) => void;
    className?: string;
}) {
    const clamped = Math.min(max, Math.max(min, value));
    const pct = max > min ? ((clamped - min) / (max - min)) * 100 : 0;

    return (
        <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={clamped}
            onChange={(e) => onChange(parseInt(e.target.value, 10))}
            className={`md3-slider ${className}`}
            style={{
                background: `linear-gradient(to right, var(--md-sys-color-primary) 0%, var(--md-sys-color-primary) ${pct}%, var(--md-sys-color-surface-container-highest) ${pct}%, var(--md-sys-color-surface-container-highest) 100%)`,
            }}
        />
    );
}

/**
 * Material Design 3 Live Audio VU Meter Bar with optional Noise-Gate Threshold Marker
 */
export function MicLevelBar({
    level,
    noiseGate = 0,
    active = true,
    compact = false,
}: {
    level: number;
    noiseGate?: number;
    active?: boolean;
    compact?: boolean;
}) {
    const safeLevel = Math.max(0, Math.min(100, Math.round(level)));
    const safeGate = Math.max(0, Math.min(100, Math.round(noiseGate)));
    const gated = safeGate > 0 && safeLevel < safeGate;
    const fillColor = !active
        ? "var(--md-sys-color-outline)"
        : gated
            ? "var(--md-sys-color-outline)"
            : safeLevel > 85
                ? "var(--status-amber)"
                : "var(--status-green)";

    return (
        <div
            className={`relative w-full rounded-full overflow-hidden ${compact ? "h-1.5" : "h-2"}`}
            style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
            aria-label={`Mic level ${safeLevel}%`}
        >
            <div
                className="h-full rounded-full"
                style={{
                    width: `${safeLevel}%`,
                    backgroundColor: fillColor,
                    transition: "width 70ms linear, background-color 140ms ease",
                }}
            />
            {safeGate > 0 && (
                <span
                    className="absolute top-0 bottom-0 w-[2px] pointer-events-none"
                    style={{
                        left: `${safeGate}%`,
                        backgroundColor: "var(--md-sys-color-error)",
                    }}
                />
            )}
        </div>
    );
}

export type ModelOptionMeta = {
    id: string;
    badge?: string;
    recommended?: boolean;
};

/**
 * Material Design 3 Searchable Model Picker Sheet
 * Replaces cramped raw MUI Autocomplete with curated quick-pick chips, live filter,
 * model count badge, custom model ID confirmation, and smooth spring transitions.
 */
export function Md3ModelPicker({
    label,
    value,
    defaultModel,
    models,
    recommended = [],
    forcedThinking = [],
    loading = false,
    onChange,
    onRefresh,
}: {
    label: string;
    value: string;
    defaultModel: string;
    models: string[];
    recommended?: ModelOptionMeta[];
    forcedThinking?: string[];
    loading?: boolean;
    onChange: (model: string) => void;
    onRefresh?: () => void;
}) {
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState("");

    const activeValue = (value || defaultModel || "").trim();
    const recMap = React.useMemo(() => {
        const m = new Map<string, ModelOptionMeta>();
        recommended.forEach((r) => m.set(r.id.toLowerCase(), r));
        return m;
    }, [recommended]);

    const allOptions = React.useMemo(() => {
        const seen = new Set<string>();
        const ordered: string[] = [];
        const add = (id: string) => {
            const clean = id.trim();
            if (!clean) return;
            const key = clean.toLowerCase();
            if (seen.has(key)) return;
            seen.add(key);
            ordered.push(clean);
        };
        if (activeValue) add(activeValue);
        recommended.forEach((r) => add(r.id));
        if (defaultModel) add(defaultModel);
        models.forEach((m) => add(m));
        return ordered;
    }, [activeValue, recommended, defaultModel, models]);

    const filtered = React.useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return allOptions;
        return allOptions.filter((id) => id.toLowerCase().includes(q));
    }, [allOptions, query]);

    const trimmedQuery = query.trim();
    const exactMatch =
        trimmedQuery.length > 0 &&
        allOptions.some((id) => id.toLowerCase() === trimmedQuery.toLowerCase());

    const handleSelect = (id: string) => {
        onChange(id);
        setQuery("");
        setOpen(false);
    };

    const isForcedThinking = (id: string) =>
        forcedThinking.some((tok) => id.toLowerCase().includes(tok.toLowerCase()));

    return (
        <div className="flex flex-col gap-2 w-full">
            {/* Active Model Selector Trigger */}
            <div
                className="flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 transition-colors"
                style={{
                    backgroundColor: "var(--md-sys-color-surface-container-low)",
                    borderColor: open
                        ? "var(--md-sys-color-primary)"
                        : "var(--md-sys-color-outline-variant)",
                }}
            >
                <button
                    type="button"
                    data-testid="md3-model-picker-trigger"
                    onClick={() => setOpen((v) => !v)}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer focus:outline-none"
                >
                    <div className="min-w-0 flex flex-col">
                        <span className="text-[10.5px] font-medium text-s leading-tight">
                            {label}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5 min-w-0">
                            <span className="font-mono text-[13px] font-semibold text-p truncate">
                                {activeValue || "未指定模型"}
                            </span>
                            {activeValue && activeValue === defaultModel && (
                                <span
                                    className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0"
                                    style={{
                                        backgroundColor: "var(--md-sys-color-secondary-container)",
                                        color: "var(--md-sys-color-on-secondary-container)",
                                    }}
                                >
                                    默认
                                </span>
                            )}
                            {recMap.get(activeValue.toLowerCase())?.badge &&
                                activeValue !== defaultModel && (
                                    <span
                                        className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0"
                                        style={{
                                            backgroundColor: "var(--md-sys-color-tertiary-container)",
                                            color: "var(--md-sys-color-on-tertiary-container)",
                                        }}
                                    >
                                        {recMap.get(activeValue.toLowerCase())?.badge}
                                    </span>
                                )}
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {models.length > 0 && (
                            <span
                                className="font-mono text-[10.5px] px-2 py-0.5 rounded-full"
                                style={{
                                    backgroundColor: "var(--md-sys-color-surface-container-highest)",
                                    color: "var(--md-sys-color-on-surface-variant)",
                                }}
                            >
                                {models.length}
                            </span>
                        )}
                        <ExpandMoreIcon
                            sx={{
                                fontSize: 19,
                                color: "var(--md-sys-color-on-surface-variant)",
                                transform: open ? "rotate(180deg)" : "rotate(0deg)",
                                transition: "transform 180ms cubic-bezier(0.2, 0, 0, 1)",
                            }}
                        />
                    </div>
                </button>

                {onRefresh && (
                    <ButtonBase
                        disabled={loading}
                        onClick={onRefresh}
                        title="拉取服务商可用模型列表"
                        sx={{
                            width: 32,
                            height: 32,
                            borderRadius: "9999px",
                            flexShrink: 0,
                            backgroundColor: "var(--md-sys-color-surface-container-high)",
                            color: "var(--md-sys-color-on-surface-variant)",
                        }}
                    >
                        {loading ? (
                            <CircularProgress size={14} sx={{ color: "var(--md-sys-color-primary)" }} />
                        ) : (
                            <RefreshIcon sx={{ fontSize: 16 }} />
                        )}
                    </ButtonBase>
                )}
            </div>

            {/* Expandable MD3 Searchable Model Sheet */}
            <AnimatePresence initial={false}>
                {open && (
                    <motion.div
                        key="model-sheet"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: MD3_EMPHASIZED_EASE }}
                        className="overflow-hidden"
                    >
                        <div
                            className="rounded-2xl border p-3 flex flex-col gap-2.5"
                            style={{
                                backgroundColor: "var(--md-sys-color-surface-container-low)",
                                borderColor: "var(--md-sys-color-outline-variant)",
                            }}
                        >
                            {/* Pill Search / Custom Model Input */}
                            <div
                                className="flex items-center gap-2 h-9 px-3 rounded-full border focus-within:border-[var(--md-sys-color-primary)] transition-colors"
                                style={{
                                    backgroundColor: "var(--md-sys-color-surface-container-highest)",
                                    borderColor: "var(--md-sys-color-outline-variant)",
                                }}
                            >
                                <SearchIcon
                                    sx={{ fontSize: 16, color: "var(--md-sys-color-on-surface-variant)" }}
                                />
                                <input
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && trimmedQuery) {
                                            e.preventDefault();
                                            handleSelect(trimmedQuery);
                                        }
                                    }}
                                    placeholder="搜索模型或输入自定义模型 ID 后按 Enter..."
                                    className="flex-1 bg-transparent border-none outline-none text-[12.5px] font-mono text-p placeholder:font-sans placeholder:text-[var(--md-sys-color-outline)] min-w-0"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => setQuery("")}
                                        className="text-s hover:text-p cursor-pointer flex"
                                    >
                                        <CloseIcon sx={{ fontSize: 15 }} />
                                    </button>
                                )}
                            </div>

                            {/* Curated Recommended Quick-Pick Chips */}
                            {recommended.length > 0 && !trimmedQuery && (
                                <div className="flex flex-col gap-1.5">
                                    <span className="text-[10.5px] font-semibold text-s flex items-center gap-1 px-0.5">
                                        <AutoAwesomeIcon
                                            sx={{ fontSize: 13, color: "var(--md-sys-color-primary)" }}
                                        />
                                        <span>常用推荐模型</span>
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                        {recommended.map((rec) => {
                                            const isSelected =
                                                rec.id.toLowerCase() === activeValue.toLowerCase();
                                            return (
                                                <ButtonBase
                                                    key={rec.id}
                                                    onClick={() => handleSelect(rec.id)}
                                                    sx={{
                                                        height: 28,
                                                        px: 1.4,
                                                        borderRadius: "10px",
                                                        fontSize: "0.72rem",
                                                        fontFamily:
                                                            '"Cascadia Code", Consolas, "SFMono-Regular", Menlo, monospace',
                                                        fontWeight: isSelected ? 600 : 500,
                                                        gap: 0.6,
                                                        border: "1px solid",
                                                        borderColor: isSelected
                                                            ? "transparent"
                                                            : "var(--md-sys-color-outline-variant)",
                                                        backgroundColor: isSelected
                                                            ? "var(--md-sys-color-primary-container)"
                                                            : "var(--md-sys-color-surface-container-high)",
                                                        color: isSelected
                                                            ? "var(--md-sys-color-on-primary-container)"
                                                            : "var(--md-sys-color-on-surface)",
                                                    }}
                                                >
                                                    {isSelected && <CheckIcon sx={{ fontSize: 13 }} />}
                                                    <span>{rec.id}</span>
                                                    {rec.badge && (
                                                        <span className="font-sans text-[10px] opacity-75">
                                                            · {rec.badge}
                                                        </span>
                                                    )}
                                                </ButtonBase>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Custom ID Confirmation Row */}
                            {trimmedQuery && !exactMatch && (
                                <ButtonBase
                                    onClick={() => handleSelect(trimmedQuery)}
                                    sx={{
                                        width: "100%",
                                        justifyContent: "space-between",
                                        px: 1.5,
                                        py: 1,
                                        borderRadius: "12px",
                                        backgroundColor: "var(--md-sys-color-primary-container)",
                                        color: "var(--md-sys-color-on-primary-container)",
                                        fontSize: "0.76rem",
                                        fontWeight: 600,
                                    }}
                                >
                                    <span className="truncate font-mono">
                                        使用自定义模型：{trimmedQuery}
                                    </span>
                                    <span className="text-[11px] shrink-0 ml-2">Enter 确认</span>
                                </ButtonBase>
                            )}

                            {/* Scrollable Available Models List */}
                            <div className="max-h-[196px] overflow-y-auto flex flex-col gap-0.5 pr-0.5">
                                {filtered.length === 0 ? (
                                    <p className="text-[11.5px] text-s text-center py-4">
                                        未匹配到预设模型，按 Enter 可直接使用「{trimmedQuery}」
                                    </p>
                                ) : (
                                    filtered.map((id) => {
                                        const isSelected =
                                            id.toLowerCase() === activeValue.toLowerCase();
                                        const recMeta = recMap.get(id.toLowerCase());
                                        const thinking = isForcedThinking(id);
                                        return (
                                            <ButtonBase
                                                key={id}
                                                onClick={() => handleSelect(id)}
                                                sx={{
                                                    width: "100%",
                                                    justifyContent: "space-between",
                                                    px: 1.5,
                                                    py: 0.85,
                                                    borderRadius: "10px",
                                                    backgroundColor: isSelected
                                                        ? "var(--md-sys-color-secondary-container)"
                                                        : "transparent",
                                                    color: isSelected
                                                        ? "var(--md-sys-color-on-secondary-container)"
                                                        : "var(--md-sys-color-on-surface)",
                                                    "&:hover": {
                                                        backgroundColor: isSelected
                                                            ? "var(--md-sys-color-secondary-container)"
                                                            : "var(--md-state-hover)",
                                                    },
                                                }}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="font-mono text-[12px] font-medium truncate">
                                                        {id}
                                                    </span>
                                                    {id === defaultModel && (
                                                        <span
                                                            className="text-[10px] px-1.5 py-0.2 rounded font-medium shrink-0"
                                                            style={{
                                                                backgroundColor:
                                                                    "var(--md-sys-color-surface-container-highest)",
                                                                color: "var(--md-sys-color-on-surface-variant)",
                                                            }}
                                                        >
                                                            默认
                                                        </span>
                                                    )}
                                                    {recMeta?.badge && (
                                                        <span
                                                            className="text-[10px] px-1.5 py-0.2 rounded font-medium shrink-0"
                                                            style={{
                                                                backgroundColor:
                                                                    "var(--md-sys-color-tertiary-container)",
                                                                color: "var(--md-sys-color-on-tertiary-container)",
                                                            }}
                                                        >
                                                            {recMeta.badge}
                                                        </span>
                                                    )}
                                                    {thinking && (
                                                        <span
                                                            className="text-[10px] px-1.5 py-0.2 rounded font-medium shrink-0"
                                                            style={{
                                                                backgroundColor: "var(--status-amber-container)",
                                                                color: "var(--status-on-amber-container)",
                                                            }}
                                                        >
                                                            慢速推理
                                                        </span>
                                                    )}
                                                </div>
                                                {isSelected && (
                                                    <CheckIcon sx={{ fontSize: 16, flexShrink: 0 }} />
                                                )}
                                            </ButtonBase>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

