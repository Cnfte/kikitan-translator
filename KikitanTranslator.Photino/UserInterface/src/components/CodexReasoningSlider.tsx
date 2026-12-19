import * as React from "react";
import { ButtonBase, CircularProgress, Popover, Tooltip } from "@mui/material";
import {
    Check as CheckIcon,
    ChevronRight as ChevronRightIcon,
    Refresh as RefreshIcon,
    Search as SearchIcon,
} from "@mui/icons-material";
import { chatgpt_sub_model_info } from "../util/constants";

export type ReasoningEffortValue =
    | "none"
    | "minimal"
    | "low"
    | "medium"
    | "high"
    | "xhigh"
    | "max";

export const EFFORT_ORDER: ReasoningEffortValue[] = [
    "none",
    "minimal",
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
];

export const EFFORT_META: Record<
    ReasoningEffortValue,
    { label: string; hint: string }
> = {
    none: { label: "关闭", hint: "跳过深度思考，延迟最低，最适合实时语音" },
    minimal: { label: "极轻", hint: "极轻度思考，几乎零额外等待" },
    low: { label: "轻度", hint: "轻度思考，兼顾实时语音速度与口语语境" },
    medium: { label: "中", hint: "标准思考深度，长难句和双关语更准确" },
    high: { label: "高", hint: "深度语境推理与润色，适合复杂对话" },
    xhigh: { label: "极高", hint: "超高思考深度，最大化翻译准确与自然度" },
    max: { label: "极限", hint: "极限推理档位，适合超长复杂文本" },
};

const DEFAULT_FIVE_LEVELS: ReasoningEffortValue[] = [
    "none",
    "low",
    "medium",
    "high",
    "xhigh",
];

// 16 delicate stardust micro-particles (1.5px ~ 3.0px), pure white & ice-blue, asynchronous breathing (0.2 ~ 1.0)
const STARDUST_PARTICLES: {
    left: number;
    top: number;
    size: number;
    dur: number;
    delay: number;
    ice: boolean;
}[] = [
    { left: 7, top: 34, size: 1.8, dur: 2.7, delay: -0.4, ice: false },
    { left: 13, top: 68, size: 2.4, dur: 3.3, delay: -1.6, ice: true },
    { left: 19, top: 26, size: 1.6, dur: 2.4, delay: -0.9, ice: false },
    { left: 24, top: 56, size: 2.9, dur: 3.6, delay: -2.1, ice: false },
    { left: 31, top: 74, size: 2.0, dur: 2.9, delay: -0.2, ice: true },
    { left: 36, top: 30, size: 2.3, dur: 3.1, delay: -1.3, ice: false },
    { left: 43, top: 62, size: 1.7, dur: 2.5, delay: -2.4, ice: true },
    { left: 49, top: 24, size: 2.6, dur: 3.4, delay: -0.7, ice: false },
    { left: 55, top: 52, size: 1.5, dur: 2.2, delay: -1.8, ice: false },
    { left: 61, top: 76, size: 2.8, dur: 3.8, delay: -0.5, ice: true },
    { left: 66, top: 32, size: 2.1, dur: 2.8, delay: -2.0, ice: false },
    { left: 72, top: 64, size: 1.9, dur: 3.2, delay: -1.1, ice: true },
    { left: 77, top: 26, size: 2.5, dur: 2.6, delay: -0.3, ice: false },
    { left: 82, top: 54, size: 1.6, dur: 3.5, delay: -1.5, ice: false },
    { left: 87, top: 72, size: 2.2, dur: 2.9, delay: -2.3, ice: true },
    { left: 91, top: 38, size: 2.0, dur: 3.1, delay: -0.8, ice: false },
];

/**
 * Resolves exactly 5 ordered discrete reasoning levels for the Codex 5-stop capsule slider.
 */
export function resolveFiveReasoningLevels(
    model?: chatgpt_sub_model_info | null
): ReasoningEffortValue[] {
    const raw = (model?.supported_reasoning_levels ?? [])
        .map((v) => String(v || "").trim().toLowerCase())
        .filter((v): v is ReasoningEffortValue =>
            EFFORT_ORDER.includes(v as ReasoningEffortValue)
        );
    const unique = EFFORT_ORDER.filter((lv) => raw.includes(lv));
    if (unique.length === 5) return unique;
    if (unique.length > 5) {
        return [
            unique[0],
            unique[1],
            unique[Math.floor(unique.length / 2)],
            unique[unique.length - 2],
            unique[unique.length - 1],
        ];
    }
    const merged = new Set<ReasoningEffortValue>(unique);
    const fillOrder: ReasoningEffortValue[] = ["none", "low", "medium", "high", "xhigh", "minimal", "max"];
    for (const candidate of fillOrder) {
        if (merged.size >= 5) break;
        merged.add(candidate);
    }
    const ordered = EFFORT_ORDER.filter((lv) => merged.has(lv));
    return ordered.length === 5 ? ordered : DEFAULT_FIVE_LEVELS;
}

/**
 * Modern minimalist 16x16 6-vertex vector lightning bolt (20x20 viewBox for crisp hollow interior):
 * Slightly right-tilted (~13.4 deg), wide upper wing tapering to a sharp bottom point, rounded bevels.
 * - Inactive: crisp hollow 1.8px stroke in neutral gray #8E8E93 with wide open interior negative space
 * - Active: solid fill in vivid electric blue #2B95FF (or cyan-blue #32D0FF at max) with soft glow
 */
export function CodexBoltIcon({
    active,
    energizedMax = false,
    size = 16,
    className,
}: {
    active: boolean;
    energizedMax?: boolean;
    size?: number;
    className?: string;
}) {
    const activeColor = energizedMax ? "#32D0FF" : "#2B95FF";
    const glowClass = active
        ? energizedMax
            ? "codex-bolt-svg-active-max"
            : "codex-bolt-svg-active"
        : "";

    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className={`codex-bolt-svg ${glowClass} ${className ?? ""}`}
        >
            <path
                d="M11.6 1.8 L3.4 11.1 L9.2 11.1 L7.7 18.2 L16.6 8.9 L10.8 8.9 Z"
                fill={active ? activeColor : "none"}
                stroke={active ? activeColor : "#8E8E93"}
                strokeWidth={active ? 1.3 : 1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export interface CodexReasoningSliderProps {
    catalog: chatgpt_sub_model_info[];
    currentModel: string;
    currentEffort: string;
    fastMode: boolean;
    isAuthorized: boolean;
    modelsLoading: boolean;
    compact?: boolean;
    formatDisplayName: (slug: string) => string;
    onSelectModel: (model: chatgpt_sub_model_info) => void;
    onSelectEffort: (effort: ReasoningEffortValue) => void;
    onToggleFastMode: (enabled: boolean) => void;
    onRefreshModels?: () => void;
}

export default function CodexReasoningSlider({
    catalog,
    currentModel,
    currentEffort,
    fastMode,
    isAuthorized,
    modelsLoading,
    compact = false,
    formatDisplayName,
    onSelectModel,
    onSelectEffort,
    onToggleFastMode,
    onRefreshModels,
}: CodexReasoningSliderProps) {
    const [menuAnchor, setMenuAnchor] = React.useState<HTMLElement | null>(null);
    const menuOpen = Boolean(menuAnchor);
    const [searchQuery, setSearchQuery] = React.useState("");
    const [dragRatio, setDragRatio] = React.useState<number | null>(null);
    const [isDragging, setIsDragging] = React.useState(false);
    const [boltSpringSeq, setBoltSpringSeq] = React.useState(0);
    const [maxHitSeq, setMaxHitSeq] = React.useState(0);

    const trackRef = React.useRef<HTMLDivElement | null>(null);
    const draggingRef = React.useRef(false);

    const activeModelInfo = React.useMemo(() => {
        return (
            catalog.find((m) => m.slug.toLowerCase() === currentModel.toLowerCase()) ||
            catalog[0] || {
                slug: "gpt-6.3-astra",
                display_name: "GPT-6.3 Astra",
                default_reasoning_level: "medium",
                supported_reasoning_levels: DEFAULT_FIVE_LEVELS,
            }
        );
    }, [catalog, currentModel]);

    const levels = React.useMemo(
        () => resolveFiveReasoningLevels(activeModelInfo),
        [activeModelInfo]
    );

    const activeIdx = React.useMemo(() => {
        const exact = levels.indexOf(currentEffort as ReasoningEffortValue);
        if (exact >= 0) return exact;
        const targetRank = EFFORT_ORDER.indexOf(currentEffort as ReasoningEffortValue);
        if (targetRank < 0) return 2;
        let bestIdx = 0;
        let bestDist = 999;
        levels.forEach((lv, i) => {
            const dist = Math.abs(EFFORT_ORDER.indexOf(lv) - targetRank);
            if (dist < bestDist) {
                bestDist = dist;
                bestIdx = i;
            }
        });
        return bestIdx;
    }, [levels, currentEffort]);

    const maxIdx = levels.length - 1; // 4
    const snappedRatio = maxIdx > 0 ? activeIdx / maxIdx : 1;
    const effectiveRatio = dragRatio !== null ? dragRatio : snappedRatio;

    const previewIdx = Math.max(0, Math.min(maxIdx, Math.round(effectiveRatio * maxIdx)));
    const activeEffortValue = levels[previewIdx] ?? "medium";
    const activeEffortMeta = EFFORT_META[activeEffortValue] ?? EFFORT_META.medium;

    const isAtMax = previewIdx === maxIdx || effectiveRatio >= 0.96;
    const showStardust = fastMode || isAtMax;

    // Initialize from initial max state so bounce & sweep only fire on active transitions into max
    const wasAtMaxRef = React.useRef(isAtMax);
    React.useEffect(() => {
        if (isAtMax && !wasAtMaxRef.current) {
            setMaxHitSeq((s) => s + 1);
        }
        wasAtMaxRef.current = isAtMax;
    }, [isAtMax]);

    // Track geometry: 28px height -> 14px inset from both left & right ends
    const computeRatioFromClientX = React.useCallback((clientX: number) => {
        const el = trackRef.current;
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        const pad = 14;
        const usable = Math.max(1, rect.width - pad * 2);
        return Math.max(0, Math.min(1, (clientX - rect.left - pad) / usable));
    }, []);

    const commitRatio = React.useCallback(
        (ratio: number) => {
            const idx = Math.max(0, Math.min(maxIdx, Math.round(ratio * maxIdx)));
            const nextVal = levels[idx];
            if (nextVal && nextVal !== currentEffort) {
                onSelectEffort(nextVal);
            }
        },
        [levels, maxIdx, currentEffort, onSelectEffort]
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        draggingRef.current = true;
        setIsDragging(true);
        const r = computeRatioFromClientX(e.clientX);
        setDragRatio(r);
        commitRatio(r);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!draggingRef.current) return;
        const r = computeRatioFromClientX(e.clientX);
        setDragRatio(r);
        commitRatio(r);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        setIsDragging(false);
        try {
            e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {}
        const r = computeRatioFromClientX(e.clientX);
        commitRatio(r);
        setDragRatio(null);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            onSelectEffort(levels[Math.min(maxIdx, activeIdx + 1)]);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            onSelectEffort(levels[Math.max(0, activeIdx - 1)]);
        }
    };

    const handleBoltClick = () => {
        setBoltSpringSeq((s) => s + 1);
        onToggleFastMode(!fastMode);
    };

    const filteredModels = React.useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return catalog;
        return catalog.filter(
            (m) =>
                m.display_name.toLowerCase().includes(q) ||
                m.slug.toLowerCase().includes(q)
        );
    }, [catalog, searchQuery]);

    const defaultModel = catalog[0] ?? activeModelInfo;
    const isUsingDefault =
        activeModelInfo.slug.toLowerCase() === defaultModel.slug.toLowerCase();

    const handleCustomSlugSubmit = () => {
        const custom = searchQuery.trim();
        if (!custom) return;
        const exact = catalog.find(
            (m) =>
                m.slug.toLowerCase() === custom.toLowerCase() ||
                m.display_name.toLowerCase() === custom.toLowerCase()
        );
        if (exact) {
            onSelectModel(exact);
        } else {
            onSelectModel({
                slug: custom,
                display_name: formatDisplayName(custom),
                default_reasoning_level: "medium",
                supported_reasoning_levels: DEFAULT_FIVE_LEVELS,
            });
        }
        setSearchQuery("");
        setMenuAnchor(null);
    };

    return (
        <div className="flex flex-col gap-2.5">
            {/* Codex Control Pill Card */}
            <div
                className={`codex-slider-card rounded-[22px] ${
                    compact ? "px-3.5 py-3" : "px-4 py-3.5"
                } transition-all duration-200`}
            >
                {/* Top Row: Left 16x16 Custom Vector Lightning Bolt · Center "GPT-6.3 Astra 中 >" · Right 2x Pill */}
                <div className="grid grid-cols-[44px,minmax(0,1fr),44px] items-center gap-1 mb-3">
                    {/* Left: Custom 6-Vertex Lightning Bolt Toggle */}
                    <div className="flex items-center justify-start">
                        <Tooltip
                            title={
                                fastMode
                                    ? "2x 快速模式已开启（Priority，双倍额度）· 点击关闭"
                                    : "点击小闪电开启 2x 快速模式（Priority）并触发星尘动效"
                            }
                        >
                            <ButtonBase
                                type="button"
                                data-testid="codex-bolt-toggle"
                                aria-label="切换 2x 快速模式小闪电"
                                aria-pressed={fastMode}
                                onClick={handleBoltClick}
                                sx={{
                                    width: 32,
                                    height: 32,
                                    borderRadius: "9999px",
                                    backgroundColor: fastMode
                                        ? isAtMax
                                            ? "rgba(50, 208, 255, 0.14)"
                                            : "rgba(43, 149, 255, 0.14)"
                                        : "transparent",
                                    transition: "background-color 200ms ease",
                                    "&:hover": {
                                        backgroundColor: fastMode
                                            ? "rgba(43, 149, 255, 0.22)"
                                            : "var(--md-state-hover)",
                                    },
                                }}
                            >
                                <span
                                    key={boltSpringSeq}
                                    className={
                                        boltSpringSeq > 0
                                            ? "codex-bolt-spring inline-flex items-center justify-center"
                                            : "inline-flex items-center justify-center"
                                    }
                                >
                                    <CodexBoltIcon
                                        active={fastMode}
                                        energizedMax={isAtMax}
                                        size={16}
                                    />
                                </span>
                            </ButtonBase>
                        </Tooltip>
                    </div>

                    {/* Center: Model Display Name + Effort Label + Chevron */}
                    <div className="flex items-center justify-center min-w-0">
                        <ButtonBase
                            type="button"
                            data-testid="codex-model-trigger"
                            onClick={(e) =>
                                setMenuAnchor((prev) => (prev ? null : e.currentTarget))
                            }
                            sx={{
                                maxWidth: "100%",
                                px: 1.5,
                                py: 0.5,
                                borderRadius: "9999px",
                                gap: 0.75,
                                transition: "background-color 160ms ease",
                                backgroundColor: menuOpen
                                    ? "var(--md-state-hover)"
                                    : "transparent",
                                "&:hover": {
                                    backgroundColor: "var(--md-state-hover)",
                                },
                            }}
                        >
                            <span className="text-[15px] font-semibold text-p tracking-tight truncate">
                                {activeModelInfo.display_name}
                            </span>
                            <span className="text-[14.5px] font-medium text-s shrink-0">
                                {activeEffortMeta.label}
                            </span>
                            <ChevronRightIcon
                                sx={{
                                    fontSize: 18,
                                    color: "var(--md-sys-color-on-surface-variant)",
                                    transform: menuOpen ? "rotate(90deg)" : "rotate(0deg)",
                                    transition: "transform 180ms cubic-bezier(0.2, 0, 0, 1)",
                                    flexShrink: 0,
                                }}
                            />
                        </ButtonBase>
                    </div>

                    {/* Right: Compact 2x Pill (balances centered header) */}
                    <div className="flex items-center justify-end">
                        {fastMode && (
                            <span
                                className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-full select-none"
                                style={{
                                    backgroundColor: isAtMax
                                        ? "var(--codex-max-soft)"
                                        : "var(--codex-electric-soft)",
                                    color: isAtMax
                                        ? "var(--codex-max-accent)"
                                        : "var(--codex-electric)",
                                    border: `1px solid ${
                                        isAtMax
                                            ? "var(--codex-max-border)"
                                            : "var(--codex-electric-border)"
                                    }`,
                                }}
                            >
                                2x
                            </span>
                        )}
                    </div>
                </div>

                {/* Capsule Track Wrapper (allows 30px thumb to cleanly clear 28px track vertically with zero clipping) */}
                <div className="relative py-[1px]">
                    <div
                        ref={trackRef}
                        role="slider"
                        tabIndex={0}
                        data-testid="codex-effort-slider"
                        aria-label="推理强度滑块"
                        aria-valuemin={0}
                        aria-valuemax={maxIdx}
                        aria-valuenow={previewIdx}
                        aria-valuetext={`${activeModelInfo.display_name} ${activeEffortMeta.label}`}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        onKeyDown={handleKeyDown}
                        className={`codex-capsule-track ${
                            isAtMax ? "codex-capsule-track-max" : ""
                        } relative w-full h-[28px] rounded-full cursor-pointer select-none touch-none outline-none focus-visible:ring-2 focus-visible:ring-[#2B95FF]`}
                    >
                        {/* Layer 1: Filled Capsule Bar (left: 0 to outer right edge of thumb, strictly rounded-full & clipped) */}
                        <div
                            className="codex-capsule-fill-base absolute left-0 top-0 bottom-0 rounded-full overflow-hidden pointer-events-none"
                            style={{
                                width: `calc(28px + (100% - 28px) * ${effectiveRatio})`,
                                transition: isDragging
                                    ? "none"
                                    : "width 220ms cubic-bezier(0.2, 0, 0, 1)",
                            }}
                        >
                            {/* Smooth 0.35s Cross-Faded High-Energy Gradient + Slow Breathing Flow at Max Stop */}
                            <div
                                className={`codex-capsule-fill-max-overlay absolute inset-0 pointer-events-none ${
                                    isAtMax ? "opacity-100" : "opacity-0"
                                }`}
                            />

                            {/* One-shot Diagonal Sheen Sweep on Hitting Max Stop */}
                            {maxHitSeq > 0 && isAtMax && (
                                <div
                                    key={maxHitSeq}
                                    className="codex-max-sweep-once"
                                />
                            )}

                            {/* Stardust Micro-Particles (16 white / ice-blue breathing particles, strictly clipped inside filled capsule & behind thumb) */}
                            <div
                                data-testid="codex-stardust-layer"
                                className={`absolute inset-0 right-[16px] overflow-hidden pointer-events-none transition-opacity duration-300 ${
                                    showStardust ? "opacity-100" : "opacity-0"
                                }`}
                            >
                                {STARDUST_PARTICLES.map((p, idx) => (
                                    <span
                                        key={idx}
                                        className="codex-stardust-dot"
                                        style={{
                                            left: `${p.left}%`,
                                            top: `${p.top}%`,
                                            width: `${p.size}px`,
                                            height: `${p.size}px`,
                                            backgroundColor: p.ice ? "#C8F0FF" : "#FFFFFF",
                                            boxShadow: p.ice
                                                ? "0 0 4px rgba(178, 236, 255, 0.9)"
                                                : "0 0 4px rgba(255, 255, 255, 0.9)",
                                            animationDuration: `${p.dur}s`,
                                            animationDelay: `${p.delay}s`,
                                        }}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Layer 2: 5 Circular 4px Tick Dots sharing exact [14px .. 100%-14px] interval; smoothly fade out when stardust is active */}
                        <div
                            data-testid="codex-tick-layer"
                            className={`absolute inset-0 pointer-events-none transition-opacity duration-200 ${
                                showStardust ? "opacity-0" : "opacity-100"
                            }`}
                        >
                            {levels.map((lv, idx) => {
                                const stopRatio = idx / maxIdx;
                                const isFilled = stopRatio <= effectiveRatio + 0.001;
                                return (
                                    <span
                                        key={lv}
                                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[4px] h-[4px] rounded-full transition-colors duration-200 ${
                                            isFilled
                                                ? "codex-tick-dot-filled"
                                                : "codex-tick-dot-unfilled"
                                        }`}
                                        style={{
                                            left: `calc(14px + (100% - 28px) * ${stopRatio})`,
                                        }}
                                    />
                                );
                            })}
                        </div>

                        {/* Layer 3: 30px Pure White Circular Thumb centered dead-on over the active stop */}
                        <div
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none z-20"
                            style={{
                                left: `calc(14px + (100% - 28px) * ${effectiveRatio})`,
                                transition: isDragging
                                    ? "none"
                                    : "left 220ms cubic-bezier(0.2, 0, 0, 1)",
                            }}
                        >
                            <div
                                key={maxHitSeq > 0 && isAtMax ? `bounce-${maxHitSeq}` : "idle"}
                                className={`codex-thumb-disc ${
                                    isDragging ? "codex-thumb-dragging" : ""
                                } ${
                                    !isDragging && maxHitSeq > 0 && isAtMax
                                        ? "codex-thumb-bounce"
                                        : ""
                                }`}
                            />
                        </div>
                    </div>
                </div>

                {/* 5 Discrete Step Labels mathematically aligned to the exact same [14px .. 100%-14px] center interval */}
                <div className="relative h-5 mt-2 text-[11px]">
                    {levels.map((lv, idx) => {
                        const stopRatio = idx / maxIdx;
                        const active = idx === previewIdx;
                        const meta = EFFORT_META[lv] ?? { label: lv, hint: "" };
                        return (
                            <button
                                key={lv}
                                type="button"
                                onClick={() => onSelectEffort(lv)}
                                className="absolute top-0 -translate-x-1/2 whitespace-nowrap cursor-pointer transition-colors"
                                style={{
                                    left: `calc(14px + (100% - 28px) * ${stopRatio})`,
                                    fontWeight: active ? 700 : 500,
                                    color: active
                                        ? isAtMax
                                            ? "var(--codex-max-accent)"
                                            : "var(--codex-electric)"
                                        : "var(--md-sys-color-on-surface-variant)",
                                }}
                            >
                                {meta.label}
                            </button>
                        );
                    })}
                </div>

                {/* Concise Footer Line */}
                <div className="mt-2 pt-2 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-s leading-snug">{activeEffortMeta.hint}</span>
                    <button
                        type="button"
                        onClick={handleBoltClick}
                        className="inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors shrink-0"
                        style={{
                            color: fastMode
                                ? isAtMax
                                    ? "var(--codex-max-accent)"
                                    : "var(--codex-electric)"
                                : "var(--md-sys-color-on-surface-variant)",
                        }}
                    >
                        <CodexBoltIcon active={fastMode} energizedMax={isAtMax} size={13} />
                        <span>
                            {fastMode
                                ? "2x 快速模式已开启（双倍额度）"
                                : isAtMax
                                    ? "最高档高能态 · 点亮闪电开启 2x"
                                    : "点亮左上角闪电开启 2x 快速模式"}
                        </span>
                    </button>
                </div>
            </div>

            {/* Codex-Style Floating Model Selector Popover */}
            <Popover
                open={menuOpen}
                anchorEl={menuAnchor}
                onClose={() => setMenuAnchor(null)}
                transitionDuration={{ enter: 110, exit: 80 }}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
                transformOrigin={{ vertical: "top", horizontal: "center" }}
                marginThreshold={10}
                slotProps={{
                    paper: {
                        className: "codex-model-popover",
                        "data-testid": "codex-model-menu",
                    } as any,
                }}
            >
                <div className="flex flex-col">
                    {/* Top Search + Live Refresh Row */}
                    <div className="flex items-center gap-1.5 px-0.5 pb-1">
                        <div
                            className="flex-1 flex items-center gap-1.5 h-[26px] px-2 rounded-lg border"
                            style={{
                                backgroundColor: "var(--md-sys-color-surface-container-low)",
                                borderColor: "var(--md-sys-color-outline-variant)",
                            }}
                        >
                            <SearchIcon
                                sx={{
                                    fontSize: 13,
                                    color: "var(--md-sys-color-on-surface-variant)",
                                }}
                            />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleCustomSlugSubmit();
                                    }
                                }}
                                placeholder="搜索或输入模型 ID..."
                                className="flex-1 min-w-0 bg-transparent text-[11.5px] text-p outline-none placeholder:text-t"
                            />
                        </div>
                        {onRefreshModels && isAuthorized && (
                            <Tooltip title="从 OpenAI Codex 接口实时拉取最新可用模型目录">
                                <ButtonBase
                                    type="button"
                                    disabled={modelsLoading}
                                    onClick={onRefreshModels}
                                    sx={{
                                        width: 26,
                                        height: 26,
                                        borderRadius: "8px",
                                        border: "1px solid var(--md-sys-color-outline-variant)",
                                        backgroundColor: "var(--md-sys-color-surface-container-low)",
                                        color: "var(--md-sys-color-on-surface-variant)",
                                        flexShrink: 0,
                                    }}
                                >
                                    {modelsLoading ? (
                                        <CircularProgress size={11} />
                                    ) : (
                                        <RefreshIcon sx={{ fontSize: 14 }} />
                                    )}
                                </ButtonBase>
                            </Tooltip>
                        )}
                    </div>

                    {/* "默认 / 推荐模型集" Header Row (single checkmark when default is active) */}
                    {!searchQuery.trim() && (
                        <button
                            type="button"
                            onClick={() => {
                                onSelectModel(defaultModel);
                                setMenuAnchor(null);
                            }}
                            className="w-full text-left px-2.5 py-1 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer hover:bg-[var(--md-state-hover)] mb-0.5"
                            style={{
                                backgroundColor: isUsingDefault
                                    ? "var(--md-state-hover)"
                                    : "transparent",
                            }}
                        >
                            <div className="min-w-0">
                                <p className="text-[12.5px] font-semibold text-p leading-tight">
                                    默认
                                </p>
                                <p className="text-[10.5px] text-s leading-tight truncate">
                                    推荐模型集
                                </p>
                            </div>
                            {isUsingDefault && (
                                <CheckIcon
                                    sx={{
                                        fontSize: 15,
                                        color: "var(--md-sys-color-on-surface)",
                                        flexShrink: 0,
                                    }}
                                />
                            )}
                        </button>
                    )}

                    {/* Compact Scrollable Model List */}
                    <div className="max-h-[240px] overflow-y-auto flex flex-col">
                        {filteredModels.map((model) => {
                            const isExactSelected =
                                model.slug.toLowerCase() ===
                                activeModelInfo.slug.toLowerCase();
                            const showRowCheck =
                                isExactSelected &&
                                (!isUsingDefault || searchQuery.trim().length > 0);
                            return (
                                <button
                                    key={model.slug}
                                    type="button"
                                    onClick={() => {
                                        onSelectModel(model);
                                        setMenuAnchor(null);
                                    }}
                                    className="w-full text-left px-2.5 py-[3.5px] rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer hover:bg-[var(--md-state-hover)]"
                                    style={{
                                        backgroundColor: showRowCheck
                                            ? "var(--md-state-hover)"
                                            : undefined,
                                        color: "var(--md-sys-color-on-surface)",
                                    }}
                                >
                                    <div className="min-w-0 flex items-center gap-2">
                                        <span className="text-[12.5px] font-medium leading-[1.25] truncate">
                                            {model.display_name}
                                        </span>
                                        {searchQuery.trim().length > 0 && (
                                            <span className="font-mono text-[10px] opacity-65 truncate">
                                                {model.slug}
                                            </span>
                                        )}
                                    </div>
                                    {showRowCheck && (
                                        <CheckIcon sx={{ fontSize: 14.5, flexShrink: 0 }} />
                                    )}
                                </button>
                            );
                        })}

                        {filteredModels.length === 0 && searchQuery.trim() && (
                            <button
                                type="button"
                                onClick={handleCustomSlugSubmit}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] text-p hover:bg-[var(--md-state-hover)] cursor-pointer"
                            >
                                使用自定义模型 ID：
                                <span className="font-mono font-semibold ml-1">
                                    {searchQuery.trim()}
                                </span>
                            </button>
                        )}
                    </div>
                </div>
            </Popover>
        </div>
    );
}
