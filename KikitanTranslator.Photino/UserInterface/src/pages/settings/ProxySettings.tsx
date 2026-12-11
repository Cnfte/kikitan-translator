import * as React from "react";
import { Button, IconButton, MenuItem, Radio, Select, TextField, Tooltip } from "@mui/material";
import { Add, DeleteOutline } from "@mui/icons-material";
import { app_state, proxy_config } from "../../util/constants";
import { localization } from "../../util/localization";
import { requestProxyTest, setConfig } from "../../util/photino";
import { SettingsSection } from "../../components/UiPrimitives";

const proxyTypes = ["http", "https", "socks5", "socks4"];

type test_result = {
    loading: boolean;
    ok: boolean;
    text: string;
};

const emptyForm: proxy_config = { id: "", label: "", type: "http", host: "", port: 1080, username: "", password: "" };

export default function ProxySettings({ state }: { state: app_state }) {
    const [form, setForm] = React.useState<proxy_config>(emptyForm);
    const [results, setResults] = React.useState<Record<string, test_result>>({});
    const [error, setError] = React.useState("");

    const language = state.config.language;
    const proxies = state.config.proxies ?? [];

    const addProxy = () => {
        if (form.host.trim().length === 0 || !form.port) {
            setError(localization.proxy_invalid[language]);
            return;
        }
        setError("");
        setConfig("proxies", [
            ...proxies,
            {
                ...form,
                id: `proxy-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
                host: form.host.trim(),
                label: form.label.trim(),
            },
        ]);
        setForm(emptyForm);
    };

    const removeProxy = (id: string) => {
        setConfig("proxies", proxies.filter((proxy) => proxy.id !== id));
        if (state.config.active_proxy === id) setConfig("active_proxy", "");
    };

    const testProxy = (proxy: proxy_config) => {
        setResults((prev) => ({
            ...prev,
            [proxy.id]: { loading: true, ok: false, text: localization.proxy_testing[language] },
        }));

        requestProxyTest(proxy, (response) => {
            setResults((prev) => ({
                ...prev,
                [proxy.id]: {
                    loading: false,
                    ok: response.ok,
                    text: response.ok
                        ? localization.proxy_test_ok[language].replace("{ms}", `${response.latency_ms ?? 0}`)
                        : localization.proxy_test_failed[language].replace(
                              "{error}",
                              response.message || response.error || "unknown error"
                          ),
                },
            }));
        });
    };

    return (
        <SettingsSection
            title={localization.proxy_settings[language]}
            description={localization.proxy_details[language]}
        >
            <div className="px-4 py-2.5 flex items-center gap-2">
                <Radio
                    size="small"
                    checked={!state.config.active_proxy}
                    sx={{ color: "var(--text-secondary)", "&.Mui-checked": { color: "var(--accent)" } }}
                    onChange={() => setConfig("active_proxy", "")}
                />
                <span className="text-[13px] font-medium text-p">{localization.proxy_direct[language]}</span>
            </div>

            {proxies.map((proxy) => {
                const result = results[proxy.id];
                const active = state.config.active_proxy === proxy.id;
                return (
                    <div key={proxy.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <Radio
                                size="small"
                                checked={active}
                                sx={{ color: "var(--text-secondary)", "&.Mui-checked": { color: "var(--accent)" } }}
                                onChange={() => setConfig("active_proxy", proxy.id)}
                            />
                            <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded status-pill-neutral">
                                {proxy.type}
                            </span>
                            <span className="text-xs font-mono font-semibold text-p">
                                {proxy.host}:{proxy.port}
                            </span>
                            {proxy.label && <span className="text-xs text-s">({proxy.label})</span>}
                            {active && (
                                <span className="text-[10px] px-2 py-0.5 rounded-md status-pill-green font-medium">
                                    {localization.proxy_in_use[language]}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5">
                            {result && (
                                <span
                                    className={`font-mono text-[10px] px-2 py-0.5 rounded-md ${
                                        result.loading
                                            ? "status-pill-neutral"
                                            : result.ok
                                                ? "status-pill-green"
                                                : "status-pill-red"
                                    }`}
                                >
                                    {result.text}
                                </span>
                            )}
                            <Button
                                size="small"
                                variant="outlined"
                                disabled={result?.loading ?? false}
                                onClick={() => testProxy(proxy)}
                                sx={{ borderColor: "var(--border-strong)", color: "var(--text-primary)", fontSize: "0.72rem", py: 0.4 }}
                            >
                                {localization.proxy_test[language]}
                            </Button>
                            <Tooltip title={localization.delete[language]}>
                                <IconButton
                                    size="small"
                                    sx={{ color: "var(--text-secondary)", "&:hover": { color: "var(--red)" } }}
                                    onClick={() => removeProxy(proxy.id)}
                                >
                                    <DeleteOutline fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        </div>
                    </div>
                );
            })}

            <div className="p-4 flex flex-col gap-2.5 bg-[var(--bg-well)]/40">
                <p className="text-xs font-semibold text-p">{localization.proxy_add[language]}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Select
                        size="small"
                        sx={{ height: 38 }}
                        value={form.type}
                        onChange={(e) => setForm({ ...form, type: e.target.value })}
                    >
                        {proxyTypes.map((type) => (
                            <MenuItem key={type} value={type}>
                                {type.toUpperCase()}
                            </MenuItem>
                        ))}
                    </Select>
                    <TextField
                        size="small"
                        label={localization.proxy_host[language]}
                        placeholder="127.0.0.1"
                        value={form.host}
                        onChange={(e) => setForm({ ...form, host: e.target.value })}
                    />
                    <TextField
                        size="small"
                        type="number"
                        label={localization.proxy_port[language]}
                        value={form.port}
                        onChange={(e) => setForm({ ...form, port: parseInt(e.target.value, 10) || 0 })}
                    />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <TextField
                        size="small"
                        label={localization.proxy_username[language]}
                        value={form.username}
                        onChange={(e) => setForm({ ...form, username: e.target.value })}
                    />
                    <TextField
                        size="small"
                        type="password"
                        label={localization.proxy_password[language]}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                    <TextField
                        size="small"
                        label={localization.proxy_label[language]}
                        value={form.label}
                        onChange={(e) => setForm({ ...form, label: e.target.value })}
                    />
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                    {error ? <span className="text-xs text-red-400">{error}</span> : <span />}
                    <Button
                        size="small"
                        variant="contained"
                        startIcon={<Add fontSize="small" />}
                        onClick={addProxy}
                        sx={{ bgcolor: "var(--accent)", "&:hover": { bgcolor: "var(--accent-hover)" }, color: "var(--accent-fg)", px: 2, fontSize: "0.75rem", fontWeight: 600 }}
                    >
                        {localization.proxy_add[language]}
                    </Button>
                </div>
            </div>
        </SettingsSection>
    );
}
