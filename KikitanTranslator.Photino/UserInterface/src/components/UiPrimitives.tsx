import * as React from "react";
import { ButtonBase } from "@mui/material";
import { Check as CheckIcon } from "@mui/icons-material";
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

