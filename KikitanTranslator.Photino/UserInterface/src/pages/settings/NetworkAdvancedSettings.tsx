import { Button } from "@mui/material";
import { HelpOutline as GuideIcon, FolderOpen as FolderIcon } from "@mui/icons-material";
import { app_state } from "../../util/constants";
import { localization } from "../../util/localization";
import { openURL, setConfig } from "../../util/photino";
import { SettingsRow, SettingsSection, SwitchControl } from "../../components/UiPrimitives";
import ProxySettings from "./ProxySettings";

type Props = {
    state: app_state;
    onOpenGuide?: () => void;
};

export default function NetworkAdvancedSettings({ state, onOpenGuide }: Props) {
    const lang = state.config.language;

    return (
        <div className="flex flex-col gap-6 max-w-2xl">
            <ProxySettings state={state} />

            <SettingsSection title={localization.advanced_settings[lang]}>
                <SettingsRow
                    label={localization.enable_user_data[lang]}
                    description="通过本地 UDP 7272 端口广播识别与翻译事件，供第三方插件订阅"
                    control={
                        <SwitchControl
                            checked={!!state.config.send_user_data}
                            onChange={(val) => setConfig("send_user_data", val)}
                        />
                    }
                />
                <SettingsRow
                    label="诊断日志与引导"
                    description="快速打开本地日志目录或重新查看新手配置引导"
                    control={
                        <div className="flex items-center gap-2">
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<FolderIcon sx={{ fontSize: 15 }} />}
                                onClick={() => openURL("LOGFILES")}
                                sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.75rem" }}
                            >
                                {localization.open_logs[lang]}
                            </Button>
                            {onOpenGuide && (
                                <Button
                                    size="small"
                                    variant="outlined"
                                    startIcon={<GuideIcon sx={{ fontSize: 15 }} />}
                                    onClick={onOpenGuide}
                                    sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.75rem" }}
                                >
                                    {localization.reopen_guide[lang]}
                                </Button>
                            )}
                        </div>
                    }
                />
            </SettingsSection>
        </div>
    );
}
