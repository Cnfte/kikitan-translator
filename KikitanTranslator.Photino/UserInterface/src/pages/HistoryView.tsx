import * as React from "react";
import { ButtonBase } from "@mui/material";
import {
    ContentCopy as ContentCopyIcon,
    Check as CheckIcon,
    DeleteOutline as DeleteIcon,
    Download as DownloadIcon,
    History as HistoryIcon,
    Replay as ReplayIcon,
    Search as SearchIcon,
} from "@mui/icons-material";
import { motion } from "framer-motion";
import { app_state, history_item } from "../util/constants";
import { localization } from "../util/localization";
import { manualTranslate } from "../util/photino";
import { MD3_EMPHASIZED_EASE } from "../components/UiPrimitives";

type HistoryViewProps = {
    state: app_state;
    items: history_item[];
    onClear: () => void;
    onResent?: () => void;
};

export default function HistoryView({ state, items, onClear, onResent }: HistoryViewProps) {
    const lang = state.config.language;
    const [query, setQuery] = React.useState("");
    const [copiedIdx, setCopiedIdx] = React.useState<number | null>(null);

    const filtered = React.useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return items;
        return items.filter(
            (item) =>
                item.source.toLowerCase().includes(q) ||
                item.translation.toLowerCase().includes(q)
        );
    }, [items, query]);

    const formatTime = (ts: number) =>
        new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    const handleCopy = (text: string, idx: number) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedIdx(idx);
        window.setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1600);
    };

    const handleExport = () => {
        if (items.length === 0) return;
        const lines = [...items]
            .reverse()
            .map(
                (item) =>
                    `[${new Date(item.timestamp).toLocaleString()}]\n原文: ${item.source}\n译文: ${item.translation}\n`
            );
        const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `kikitan-history-${new Date().toISOString().slice(0, 10)}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="flex flex-col h-full w-full overflow-hidden">
            {/* MD3 Search & Actions Toolbar */}
            <div className="px-5 py-3 border-b border-hairline flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                    <HistoryIcon sx={{ fontSize: 20, color: "var(--md-sys-color-primary)" }} />
                    <h2 className="text-[15px] font-semibold text-p tracking-tight">
                        {localization.message_history[lang]}
                    </h2>
                    <span
                        className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                        style={{
                            backgroundColor: "var(--md-sys-color-secondary-container)",
                            color: "var(--md-sys-color-on-secondary-container)",
                        }}
                    >
                        {filtered.length} / {items.length}
                    </span>
                </div>

                <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end min-w-0">
                    <div
                        className="flex items-center h-9 rounded-full px-3.5 gap-2 w-full sm:w-64 max-w-xs border focus-within:border-[var(--md-sys-color-primary)]"
                        style={{
                            backgroundColor: "var(--md-sys-color-surface-container-highest)",
                            borderColor: "var(--md-sys-color-outline-variant)",
                        }}
                    >
                        <SearchIcon sx={{ fontSize: 17, color: "var(--md-sys-color-on-surface-variant)" }} />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={localization.history_search[lang]}
                            className="flex-1 bg-transparent border-none outline-none text-xs text-p placeholder:text-[var(--md-sys-color-outline)] min-w-0"
                        />
                    </div>

                    <ButtonBase
                        disabled={items.length === 0}
                        onClick={handleExport}
                        sx={{
                            height: 36,
                            px: 2,
                            borderRadius: "9999px",
                            fontSize: "0.78rem",
                            fontWeight: 500,
                            gap: 0.75,
                            opacity: items.length === 0 ? 0.4 : 1,
                            backgroundColor: "var(--md-sys-color-secondary-container)",
                            color: "var(--md-sys-color-on-secondary-container)",
                        }}
                    >
                        <DownloadIcon sx={{ fontSize: 16 }} />
                        <span className="hidden sm:inline">{localization.history_export[lang]}</span>
                    </ButtonBase>

                    <ButtonBase
                        disabled={items.length === 0}
                        onClick={onClear}
                        sx={{
                            height: 36,
                            px: 2,
                            borderRadius: "9999px",
                            fontSize: "0.78rem",
                            fontWeight: 500,
                            gap: 0.75,
                            opacity: items.length === 0 ? 0.4 : 1,
                            backgroundColor: "var(--md-sys-color-error-container)",
                            color: "var(--md-sys-color-on-error-container)",
                        }}
                    >
                        <DeleteIcon sx={{ fontSize: 16 }} />
                        <span className="hidden sm:inline">{localization.history_clear[lang]}</span>
                    </ButtonBase>
                </div>
            </div>

            {/* Transcript Cards */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
                {filtered.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center gap-3">
                        <div
                            className="w-14 h-14 rounded-2xl flex items-center justify-center"
                            style={{
                                backgroundColor: "var(--md-sys-color-surface-container-high)",
                                color: "var(--md-sys-color-on-surface-variant)",
                            }}
                        >
                            <HistoryIcon sx={{ fontSize: 26 }} />
                        </div>
                        <p className="text-[13px] text-s">{localization.no_history[lang]}</p>
                    </div>
                ) : (
                    <div className="max-w-4xl mx-auto flex flex-col gap-3">
                        {filtered.map((item, idx) => (
                            <motion.article
                                key={`${item.timestamp}-${idx}`}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                    duration: 0.22,
                                    delay: Math.min(idx * 0.03, 0.24),
                                    ease: MD3_EMPHASIZED_EASE,
                                }}
                                className="md3-card px-4 py-3.5 flex flex-col gap-2"
                            >
                                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-t">
                                    <span>
                                        #{filtered.length - idx} · {formatTime(item.timestamp)}
                                    </span>
                                    <div className="flex items-center gap-1.5 font-sans">
                                        <ButtonBase
                                            onClick={() => handleCopy(item.translation || item.source, idx)}
                                            sx={{
                                                height: 28,
                                                px: 1.5,
                                                borderRadius: "9999px",
                                                fontSize: "0.72rem",
                                                fontWeight: 500,
                                                gap: 0.5,
                                                backgroundColor:
                                                    copiedIdx === idx
                                                        ? "var(--status-green-container)"
                                                        : "var(--md-sys-color-surface-container-high)",
                                                color:
                                                    copiedIdx === idx
                                                        ? "var(--status-on-green-container)"
                                                        : "var(--md-sys-color-on-surface-variant)",
                                            }}
                                        >
                                            {copiedIdx === idx ? (
                                                <CheckIcon sx={{ fontSize: 13 }} />
                                            ) : (
                                                <ContentCopyIcon sx={{ fontSize: 13 }} />
                                            )}
                                            <span>{copiedIdx === idx ? "已复制" : "复制"}</span>
                                        </ButtonBase>
                                        <ButtonBase
                                            onClick={() => {
                                                manualTranslate(item.source);
                                                onResent?.();
                                            }}
                                            sx={{
                                                height: 28,
                                                px: 1.5,
                                                borderRadius: "9999px",
                                                fontSize: "0.72rem",
                                                fontWeight: 600,
                                                gap: 0.5,
                                                backgroundColor: "var(--md-sys-color-primary-container)",
                                                color: "var(--md-sys-color-on-primary-container)",
                                            }}
                                        >
                                            <ReplayIcon sx={{ fontSize: 13 }} />
                                            <span>{localization.history_resend[lang]}</span>
                                        </ButtonBase>
                                    </div>
                                </div>

                                <p className="text-[13px] text-s leading-relaxed select-text break-words">
                                    {item.source}
                                </p>
                                {item.translation && (
                                    <p className="text-[14.5px] font-medium text-p pt-2 border-t border-hairline leading-relaxed select-text break-words">
                                        {item.translation}
                                    </p>
                                )}
                            </motion.article>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
