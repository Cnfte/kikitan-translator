import {app_state, chatgpt_sub_model_info, chatgpt_sub_usage, proxy_config} from "./constants.ts";

const pendingRequests = new Map();
let recognitionCallback: ((r: string, t: string, f: boolean) => void) | null = null;
let stateCallback: ((state: app_state) => void) | null = null;
let microphoneChangedCallback: (() => void) | null = null;
let notificationCallback: ((msg: string, level: number) => void) | null = null;
let windowStateCallback: ((state: string) => void) | null = null;
let updateProgressCallback: ((data: { percent: number; status: string; error?: string | null }) => void) | null = null;
let micLevelCallback: ((level: number) => void) | null = null;
let latencyCallback: ((ms: number) => void) | null = null;
const requestCallbacks = new Map<string, (data: any) => void>();

export function init() {
    // @ts-ignore
    if (window.external.receiveMessage == undefined) {
        window.location.reload()

        return;
    }

    // @ts-ignore
    window.external.receiveMessage(message => {
        const response = JSON.parse(message);
        if (response.method == "mic_changed") {
            microphoneChangedCallback?.();

            return;
        } else if (response.method == "fetch_models" || response.method == "test_proxy" || response.method == "check_update" || response.method == "tts_action" || response.method == "chatgpt_sub_action") {
            const requestResponse = JSON.parse(response.data);
            const requestCallback = requestCallbacks.get(requestResponse.id);
            requestCallbacks.delete(requestResponse.id);
            requestCallback?.(requestResponse);

            return;
        } else if (response.method == "fetch") {
            const resolve = pendingRequests.get(response.method);
            resolve(response.data);
            pendingRequests.delete(response.method);

            return
        } else if (response.method == "window_state") {
            windowStateCallback?.(response.data);

            return;
        }

        const data = JSON.parse(response.data);
        if (response.method == "recognition") {
            recognitionCallback?.(data.transcription, data.translation, data.final);

            return;
        } else if (response.method == "state") {
            stateCallback?.(data);

            return;
        } else if (response.method == "notification") {
            notificationCallback?.(data.msg, data.level);

            return;
        } else if (response.method == "update_progress") {
            updateProgressCallback?.(data);

            return;
        } else if (response.method == "mic_level") {
            micLevelCallback?.(typeof data?.level === "number" ? data.level : 0);

            return;
        } else if (response.method == "latency") {
            latencyCallback?.(typeof data?.ms === "number" ? data.ms : 0);

            return;
        }

        const resolve = pendingRequests.get(response.method);
        resolve(JSON.parse(response.data));
        pendingRequests.delete(response.method);
    });
}

export function setConfig(field: string, value: any) {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "update_config",
        data: JSON.stringify({field, value})
    }));
}

export async function fetchURL(url: string): Promise<string> {
    return new Promise((resolve, _) => {
        // @ts-ignore
        window.external.sendMessage(JSON.stringify({
            method: "fetch",
            data: url
        }));

        pendingRequests.set("fetch", resolve)
    });
}

/**
 * Asks the backend for the models the given provider offers for the configured API key.
 */
export function requestModels(provider: string, protocol: string | undefined, callback: (response: modelsResponse) => void) {
    sendRequest("fetch_models", {provider, protocol}, callback as (data: any) => void);
}

/**
 * Sends a small request through the given proxy to check whether it works.
 */
export function requestProxyTest(proxy: proxy_config, callback: (response: proxyTestResponse) => void) {
    sendRequest("test_proxy", {proxy}, callback as (data: any) => void);
}

function sendRequest(method: string, payload: object, callback: (data: any) => void, timeoutMs: number = 90000) {
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 10)}`;
    requestCallbacks.set(id, callback);

    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method,
        data: JSON.stringify({...payload, id})
    }));

    // Don't hold on to the callback forever if the backend never answers
    setTimeout(() => requestCallbacks.delete(id), timeoutMs);
}

export type modelsResponse = {
    id: string;
    ok: boolean;
    models?: string[];
    status?: number;
    error?: string;
    message?: string;
}

export function requestCheckUpdate(callback: (response: checkUpdateResponse) => void) {
    sendRequest("check_update", {}, callback as (data: any) => void);
}

export type checkUpdateResponse = {
    id: string;
    ok: boolean;
    has_update: boolean;
    current_version: string;
    remote_version?: string | null;
    error?: string | null;
}

export type proxyTestResponse = {
    id: string;
    ok: boolean;
    status?: number;
    latency_ms?: number;
    error?: string;
    message?: string;
}

export function manualTranslate(data: string) {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "manual_translate",
        data
    }));
}

export type ttsActionResponse = {
    id: string;
    ok: boolean;
    error?: string | null;
}

export function requestTtsAction(action: "test" | "stop" | "refresh_devices", callback?: (response: ttsActionResponse) => void) {
    sendRequest("tts_action", { action }, (data: any) => callback?.(data));
}

export type chatGptSubActionResponse = {
    id: string;
    ok: boolean;
    email?: string | null;
    plan_type?: string | null;
    account_id?: string | null;
    models?: string[] | null;
    model_catalog?: chatgpt_sub_model_info[] | null;
    usage?: chatgpt_sub_usage | null;
    error?: string | null;
}

export function requestChatGptSubAction(
    action: "login" | "cancel_login" | "import_codex" | "logout" | "usage" | "models",
    callback?: (response: chatGptSubActionResponse) => void
) {
    sendRequest(
        "chatgpt_sub_action",
        { action },
        (data: any) => callback?.(data),
        action === "login" ? 200000 : 45000
    );
}

export function applyPreset(presetId: string) {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "apply_preset",
        data: presetId
    }));
}

export function setHotkeyRecording(recording: boolean) {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "hotkey_state",
        data: recording ? "recording" : "idle"
    }));
}

export function overlayAction(action: "preview" | "clear") {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "overlay_action",
        data: action
    }));
}

export function controlKikitan(status: boolean) {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "control",
        data: status ? "ON" : "OFF"
    }));
}

export function openURL(url: string) {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "open_url",
        data: url
    }));
}

export function sendAppState() {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "send_app_state",
        data: ""
    }));
}

export function quit() {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "quit",
        data: ""
    }));
}

export function update() {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "update",
        data: ""
    }));
}

export function registerRecognitionCallback(callback: (r: string, t: string, f: boolean) => void) {
    recognitionCallback = callback;
}

export function registerStateCallback(callback: (state: app_state) => void) {
    stateCallback = callback;
}

export function registerMicrophoneChangedCallback(callback: () => void) {
    microphoneChangedCallback = callback;
}

export function registerNotificationCallback(callback: (msg: string, level: number) => void) {
    notificationCallback = callback;
}
export function dragWindow() {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "window_drag",
        data: ""
    }));
}

export function resizeWindow(edge: number) {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "window_resize",
        data: `${edge}`
    }));
}

export function minimizeWindow() {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "window_minimize",
        data: ""
    }));
}

export function maximizeWindow() {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "window_maximize",
        data: ""
    }));
}

export function closeWindow() {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "window_close",
        data: ""
    }));
}

export function getWindowState() {
    // @ts-ignore
    window.external.sendMessage(JSON.stringify({
        method: "get_window_state",
        data: ""
    }));
}

export function registerWindowStateCallback(callback: (state: string) => void) {
    windowStateCallback = callback;
}

export function registerUpdateProgressCallback(callback: (data: { percent: number; status: string; error?: string | null }) => void) {
    updateProgressCallback = callback;
}

export function registerMicLevelCallback(callback: (level: number) => void) {
    micLevelCallback = callback;
}

export function registerLatencyCallback(callback: (ms: number) => void) {
    latencyCallback = callback;
}

export function sendUiDebugLog(data: string) {
    try {
        // @ts-ignore
        window.external?.sendMessage?.(JSON.stringify({
            method: "ui_debug_log",
            data
        }));
    } catch {
        // Ignore telemetry send errors outside Photino host
    }
}
