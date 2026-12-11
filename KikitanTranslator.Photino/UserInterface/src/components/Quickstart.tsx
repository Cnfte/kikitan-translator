import * as React from "react";
import { GitHub, Translate, Favorite } from "@mui/icons-material";
import { Button, MenuItem, Select } from "@mui/material";
import Scroll from "./Scroll";
import { localization } from "../util/localization";
import { openURL, setConfig } from "../util/photino.ts";
import { app_state } from "../util/constants.ts";

export default function QuickstartMenu({ state }: { state: app_state }) {
    const [quickstartPage, setQuickstartPage] = React.useState(0);
    const lang = state.config.language;

    return (
        <div className="flex flex-col justify-between w-11/12 max-w-[740px] h-[520px] max-h-[84vh] md3-dialog p-6 select-none font-sans overflow-hidden">
            <div className="relative flex-1 flex flex-col justify-center items-center">
                {/* Page 0: Language Select */}
                <div className={`absolute inset-0 transition-opacity duration-200 flex flex-col justify-center items-center ${quickstartPage === 0 ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                    {quickstartPage === 0 && !state.config.quickstart_viewed && (
                        <Scroll light_mode={!!state.config.light_mode} />
                    )}

                    <div className="flex items-center gap-3 mt-8">
                        <Translate sx={{ fontSize: 20 }} className="text-p" />
                        <Select
                            size="small"
                            sx={{ minWidth: 160 }}
                            value={lang}
                            onChange={(e) => setConfig("language", e.target.value)}
                        >
                            <MenuItem value="cn">简体中文</MenuItem>
                            <MenuItem value="en">English</MenuItem>
                            <MenuItem value="jp">日本語</MenuItem>
                            <MenuItem value="kr">한국어</MenuItem>
                        </Select>
                    </div>
                </div>

                {/* Page 1: OSC setup */}
                <div className={`absolute inset-0 transition-opacity duration-200 flex flex-col items-center justify-center ${quickstartPage === 1 ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                    <p className="text-base font-semibold text-p tracking-tight mb-3">
                        {localization.quickstart_osc[lang]}
                    </p>
                    {quickstartPage === 1 && (
                        <video className="w-full max-w-[420px] rounded-lg border border-hairline" autoPlay loop>
                            <source src="/OSC.mp4" type="video/mp4" />
                        </video>
                    )}
                </div>

                {/* Page 2: Mode Selection */}
                <div className={`absolute inset-0 transition-opacity duration-200 flex flex-col items-center justify-center ${quickstartPage === 2 ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                    <p className="text-base font-semibold text-p tracking-tight mb-2">
                        {localization.mode_selection[lang]}
                    </p>
                    <img
                        className="w-full max-w-[340px] rounded-lg border border-hairline"
                        src={{ en: "/images/en.png", jp: "/images/jp.png", cn: "/images/cn.png", kr: "/images/kr.png" }[lang]}
                        alt="mode"
                    />
                    <p className="text-xs text-s mt-3 text-center max-w-md leading-relaxed">
                        {localization.mode_selection_details[lang]}
                    </p>
                </div>

                {/* Page 3: Desktop Audio */}
                <div className={`absolute inset-0 transition-opacity duration-200 flex flex-col items-center justify-center ${quickstartPage === 3 ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                    <p className="text-base font-semibold text-p tracking-tight mb-2">
                        {localization.desktop_translation[lang]}
                    </p>
                    <img
                        className="w-full max-w-[340px] rounded-lg border border-hairline"
                        src={{ en: "/images/en2.png", jp: "/images/jp2.png", cn: "/images/cn2.png", kr: "/images/kr2.png" }[lang]}
                        alt="desktop"
                    />
                    <p className="text-xs text-s mt-3 text-center max-w-md leading-relaxed">
                        {localization.desktop_translation_details[lang]}
                    </p>
                </div>

                {/* Page 4: Settings Intro */}
                <div className={`absolute inset-0 transition-opacity duration-200 flex flex-col items-center justify-center ${quickstartPage === 4 ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                    <p className="text-base font-semibold text-p tracking-tight mb-2">
                        {localization.settings[lang]}
                    </p>
                    <img className="w-full max-w-[340px] rounded-lg border border-hairline" src="/images/settings.png" alt="settings" />
                    <p className="text-xs text-s mt-3 text-center max-w-md leading-relaxed">
                        {localization.settings_details[lang]}
                    </p>
                </div>

                {/* Page 5: Theme */}
                <div className={`absolute inset-0 transition-opacity duration-200 flex flex-col items-center justify-center ${quickstartPage === 5 ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                    <p className="text-base font-semibold text-p tracking-tight mb-2">
                        {localization.change_theme[lang]}
                    </p>
                    {quickstartPage === 5 && (
                        <video className="w-full max-w-[340px] rounded-lg border border-hairline" autoPlay loop>
                            <source src="/theme.mp4" type="video/mp4" />
                        </video>
                    )}
                    <p className="text-xs text-s mt-3 text-center max-w-md leading-relaxed">
                        {localization.change_theme_detail[lang]}
                    </p>
                </div>

                {/* Page 6: Finished */}
                <div className={`absolute inset-0 transition-opacity duration-200 flex flex-col items-center justify-center ${quickstartPage === 6 ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
                    <p className="text-lg font-bold text-p tracking-tight mb-2">{localization.thank_you[lang]}</p>
                    <p className="text-xs text-s text-center max-w-md mb-6 leading-relaxed">
                        {localization.thank_you_details[lang]}
                    </p>

                    <div className="flex gap-2.5 flex-wrap justify-center">
                        <Button
                            variant="outlined"
                            sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", px: 2, py: 0.9 }}
                            startIcon={<GitHub fontSize="small" />}
                            onClick={() => openURL("https://github.com/YusufOzmen01/kikitan-translator")}
                        >
                            <span className="text-xs font-semibold">{localization.open_repo[lang]}</span>
                        </Button>
                        <Button
                            variant="outlined"
                            sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", px: 2, py: 0.9 }}
                            startIcon={<Favorite fontSize="small" />}
                            onClick={() => openURL("https://buymeacoffee.com/sergiomarquina")}
                        >
                            <span className="text-xs font-semibold">Buy Me a Coffee</span>
                        </Button>
                        <Button
                            variant="outlined"
                            sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", px: 2, py: 0.9 }}
                            onClick={() => openURL("https://booth.pm/en/items/6073050")}
                        >
                            <span className="text-xs font-semibold">Booth.pm</span>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Pagination Footer */}
            <div className="pt-4 border-t border-hairline flex items-center justify-between">
                <Button
                    variant="outlined"
                    disabled={quickstartPage === 0}
                    sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", px: 2.2, fontSize: "0.75rem" }}
                    onClick={() => setQuickstartPage((p) => p - 1)}
                >
                    {localization.previous[lang]}
                </Button>

                <div className="flex items-center gap-1.5">
                    {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                        <span
                            key={i}
                            className={`h-1.5 rounded-full transition-all ${
                                quickstartPage === i ? "bg-[var(--accent)] w-4" : "bg-[var(--border-strong)] w-1.5"
                            }`}
                        />
                    ))}
                </div>

                <Button
                    variant="contained"
                    sx={{ bgcolor: "var(--accent)", "&:hover": { bgcolor: "var(--accent-hover)" }, color: "var(--accent-fg)", px: 3, fontSize: "0.75rem", fontWeight: 600 }}
                    onClick={() => {
                        if (quickstartPage >= 6) {
                            setConfig("quickstart_viewed", true);
                            setQuickstartPage(0);
                        } else {
                            setQuickstartPage((p) => p + 1);
                        }
                    }}
                >
                    {quickstartPage >= 6 ? localization.close[lang] : localization.next[lang]}
                </Button>
            </div>
        </div>
    );
}
