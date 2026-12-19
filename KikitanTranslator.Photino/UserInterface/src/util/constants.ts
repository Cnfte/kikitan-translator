export type config = {
    update_waiting: boolean;
    language: "en" | "jp" | "cn" | "kr";
    source_language: string;
    target_language: string;
    light_mode: boolean;
    speech_to_text_only: boolean;
    microphone: string;
    translation_only: boolean;
    disable_when_muted: boolean;
    chatbox_wait_per_char_ms: number;
    osc_port: number;
    osc_address?: string;
    osc_secondary_port?: number;
    osc_enable_dual_dispatch?: boolean;
    send_to_chatbox: boolean;
    send_user_data: boolean;
    recognizer: number;
    translator: number;
    desktop_translation: boolean;
    quickstart_viewed: boolean;
    groq_api_key: string;
    gemini_api_key: string;
    groq_model: string;
    groq_base_url: string;
    openai_api_key: string;
    openai_model: string;
    openai_base_url: string;
    claude_api_key: string;
    claude_model: string;
    claude_base_url: string;
    deepseek_api_key: string;
    deepseek_model: string;
    deepseek_base_url: string;
    kimi_api_key: string;
    kimi_model: string;
    kimi_base_url: string;
    glm_api_key: string;
    glm_model: string;
    glm_base_url: string;
    disable_thinking: boolean;
    custom_providers: custom_provider[];
    custom_provider_id: string;
    proxies: proxy_config[];
    active_proxy: string;
    last_version: string;
    send_without_waiting_for_finish: boolean;
    ai_semantic_correction: boolean;
    ai_semantic_correction_provider: string;
    ai_semantic_correction_prompt: string;
    glass_opacity?: number;
    desktop_overlay_enabled?: boolean;
    overlay_position?: number;
    overlay_scale?: number;
    quick_phrases?: string[];
    custom_glossary?: glossary_entry[];
    language_presets?: language_preset[];
    active_preset_id?: string;
    hotkeys?: hotkey_bindings;
    tts_enabled?: boolean;
    tts_provider?: string;
    tts_voice?: string;
    tts_rate?: number;
    tts_volume?: number;
    tts_output_device?: string;
    tts_monitor_enabled?: boolean;
    tts_monitor_device?: string;
    tts_monitor_volume?: number;
    tts_openai_model?: string;
    tts_openai_voice?: string;
    tts_passthrough_mode?: number;
    tts_passthrough_volume?: number;
    tts_auto_open_mic?: boolean;
    tts_osc_voice_mode?: string;
    chatbox_auto_split?: boolean;
    desktop_auto_detect?: boolean;
    desktop_auto_chunk?: boolean;
    desktop_chunk_max_seconds?: number;
    groq_stt_model?: string;
    openai_stt_model?: string;
    siliconflow_api_key?: string;
    siliconflow_base_url?: string;
    siliconflow_stt_model?: string;
    glm_stt_model?: string;
    custom_stt_base_url?: string;
    custom_stt_api_key?: string;
    custom_stt_model?: string;
    launch_on_startup?: boolean;
    auto_start_listening?: boolean;
    minimize_to_tray_on_close?: boolean;
    vr_mute_double_tap_toggle?: boolean;
    vr_native_controller_toggle?: boolean;
    vr_voice_commands_enabled?: boolean;
    vr_feedback_chime_enabled?: boolean;
    window_backdrop?: "solid" | "mica" | "acrylic";
    overlay_translation_only?: boolean;
    overlay_show_lang_tag?: boolean;
    vr_overlay_distance?: number;
    vr_overlay_vertical?: number;
    vr_overlay_horizontal?: number;
    vr_overlay_width?: number;
    mic_noise_gate?: number;
    filter_stt_hallucinations?: boolean;
    translation_context_turns?: number;
    translation_tone?: "natural" | "polite" | "concise" | "cute";
    tts_echo_guard?: boolean;
    chatgpt_sub_access_token?: string;
    chatgpt_sub_refresh_token?: string;
    chatgpt_sub_account_id?: string;
    chatgpt_sub_email?: string;
    chatgpt_sub_plan_type?: string;
    chatgpt_sub_expires_at?: number;
    chatgpt_sub_model?: string;
    chatgpt_sub_reasoning_effort?: "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
    chatgpt_sub_fast_mode?: boolean;
}

export type chatgpt_sub_model_info = {
    slug: string;
    display_name: string;
    description?: string;
    default_reasoning_level?: string;
    supported_reasoning_levels?: string[];
    priority?: number;
};

export type chatgpt_sub_usage = {
    ok: boolean;
    plan_type?: string;
    allowed?: boolean;
    limit_reached?: boolean;
    primary_used_percent?: number | null;
    primary_window_seconds?: number | null;
    primary_reset_at?: number | null;
    primary_reset_after_seconds?: number | null;
    secondary_used_percent?: number | null;
    secondary_window_seconds?: number | null;
    secondary_reset_at?: number | null;
    secondary_reset_after_seconds?: number | null;
    has_credits?: boolean;
    unlimited?: boolean;
    credit_balance?: string | null;
    updated_at?: number;
    error?: string | null;
};

export type language_preset = {
    id: string;
    name: string;
    source_language: string;
    target_language: string;
    desktop_auto_detect: boolean;
    tts_voice?: string;
}

export type hotkey_bindings = {
    ptt_enabled: boolean;
    ptt_key: string;
    ptt_release_delay_ms: number;
    toggle_listening: string;
    toggle_desktop_translation: string;
    clear_overlay: string;
    cycle_preset: string;
    quick_phrase_1: string;
    quick_phrase_2: string;
    quick_phrase_3: string;
    quick_phrase_4: string;
    quick_phrase_5: string;
}

export type output_audio_device = {
    name: string;
    default: boolean;
    is_virtual: boolean;
}

export const edgeTtsVoices = [
    { value: "auto", label: "自动按目标语种匹配 (Auto)" },
    { value: "en-US-JennyNeural", label: "English (US) - Jenny (Female)" },
    { value: "en-US-AriaNeural", label: "English (US) - Aria (Female)" },
    { value: "en-US-GuyNeural", label: "English (US) - Guy (Male)" },
    { value: "en-GB-SoniaNeural", label: "English (UK) - Sonia (Female)" },
    { value: "ja-JP-NanamiNeural", label: "日本語 - Nanami (Female)" },
    { value: "ja-JP-KeitaNeural", label: "日本語 - Keita (Male)" },
    { value: "ja-JP-AoiNeural", label: "日本語 - Aoi (Female)" },
    { value: "ko-KR-SunHiNeural", label: "한국어 - SunHi (Female)" },
    { value: "ko-KR-InJoonNeural", label: "한국어 - InJoon (Male)" },
    { value: "zh-CN-XiaoxiaoNeural", label: "中文 - Xiaoxiao (Female)" },
    { value: "zh-CN-YunxiNeural", label: "中文 - Yunxi (Male)" },
    { value: "fr-FR-DeniseNeural", label: "Français - Denise (Female)" },
    { value: "de-DE-KatjaNeural", label: "Deutsch - Katja (Female)" },
    { value: "es-ES-ElviraNeural", label: "Español - Elvira (Female)" },
    { value: "ru-RU-SvetlanaNeural", label: "Русский - Svetlana (Female)" },
] as const;

export type glossary_entry = {
    source: string;
    target: string;
}

export type custom_provider = {
    id: string;
    name: string;
    protocol: string;      // openai | claude | gemini
    base_url: string;
    api_key: string;
    model: string;
}

export type proxy_config = {
    id: string;
    label: string;
    type: string;
    host: string;
    port: number;
    username: string;
    password: string;
}

export type app_state = {
    microphones: { name: string, default: boolean }[];
    output_devices?: output_audio_device[];
    config: config;
    status: 0 | 1 | 2;
    app_version: string;
    server_version: string | null;
    changelog_file?: string;
    is_linux: boolean;
    is_appimage: boolean;
    is_muted: boolean;
    ptt_active?: boolean;
    supports_window_backdrop?: boolean;
    osc_packets_received?: number;
    osc_vrchat_running?: boolean;
    osc_vrchat_osc_disabled?: boolean;
    osc_last_mute_delta_ms?: number;
    osc_steamvr_running?: boolean;
    last_latency_ms?: number;
    chatgpt_sub_usage?: chatgpt_sub_usage | null;
    chatgpt_sub_models?: chatgpt_sub_model_info[] | null;
}

export type history_item = {
    source: string;
    translation: string;
    timestamp: number;
};

export const langSource = [
    {
        name: {
            en: "English",
            jp: "英語",
            cn: "英语",
            kr: "영어",
            tr: "İngilizce",
        },
        code: "en",
    },
    {
        name: {
            en: "Japanese",
            jp: "日本語",
            cn: "日语",
            kr: "일본어",
            tr: "Japonca",
        },
        code: "ja",
    },
    {
        name: {
            en: "Arabic",
            jp: "アラビア語",
            cn: "阿拉伯语",
            kr: "아랍어",
            tr: "Arapça",
        },
        code: "ar",
    },
    {
        name: {
            en: "Chinese",
            jp: "中国語",
            cn: "中文",
            kr: "중국어",
            tr: "Çince",
        },
        code: "zh",
    },
    {
        name: {
            en: "Czech",
            jp: "チェコ語",
            cn: "捷克语",
            kr: "체코어",
            tr: "Çekçe",
        },
        code: "cs",
    },
    {
        name: {
            en: "Dutch",
            jp: "オランダ語",
            cn: "荷兰语",
            kr: "네덜란드어",
            tr: "Hollandaca",
        },
        code: "nl",
    },
    {
        name: {
            en: "Finnish",
            jp: "フィンランド語",
            cn: "芬兰语",
            kr: "핀란드어",
            tr: "Fince",
        },
        code: "fi",
    },
    {
        name: {
            en: "French",
            jp: "フランス語",
            cn: "法语",
            kr: "프랑스어",
            tr: "Fransızca",
        },
        code: "fr",
    },
    {
        name: {
            en: "German",
            jp: "ドイツ語",
            cn: "德语",
            kr: "독일어",
            tr: "Almanca",
        },
        code: "de",
    },
    {
        name: {
            en: "Hungarian",
            jp: "ハンガリー語",
            cn: "匈牙利语",
            kr: "헝가리어",
            tr: "Macarca",
        },
        code: "hu",
    },
    {
        name: {
            en: "Indonesian",
            jp: "インドネシア語",
            cn: "印尼语",
            kr: "인도네시아어",
            tr: "Endonezce",
        },
        code: "id",
    },
    {
        name: {
            en: "Italian",
            jp: "イタリア語",
            cn: "意大利语",
            kr: "이탈리아어",
            tr: "İtalyanca",
        },
        code: "it",
    },
    {
        name: {
            en: "Korean",
            jp: "韓国語",
            cn: "韩语",
            kr: "한국어",
            tr: "Korece",
        },
        code: "ko",
    },
    {
        name: {
            en: "Norwegian",
            jp: "ノルウェー語",
            cn: "挪威语",
            kr: "노르웨이어",
            tr: "Norveççe",
        },
        code: "no",
    },
    {
        name: {
            en: "Polish",
            jp: "ポーランド語",
            cn: "波兰语",
            kr: "폴란드어",
            tr: "Lehçe",
        },
        code: "pl",
    },
    {
        name: {
            en: "Portuguese",
            jp: "ポルトガル語",
            cn: "葡萄牙语",
            kr: "포르투갈어",
            tr: "Portekizce",
        },
        code: "pt",
    },
    {
        name: {
            en: "Romanian",
            jp: "ルーマニア語",
            cn: "罗马尼亚语",
            kr: "루마니아어",
            tr: "Rumence",
        },
        code: "ro",
    },
    {
        name: {
            en: "Russian",
            jp: "ロシア語",
            cn: "俄语",
            kr: "러시아어",
            tr: "Rusça",
        },
        code: "ru",
    },
    {
        name: {
            en: "Spanish (Argentina)",
            jp: "スペイン語 (アルゼンチン)",
            cn: "西班牙语 (阿根廷)",
            kr: "스페인어 (아르헨티나)",
            tr: "İspanyolca (Arjantin)",
        },
        code: "es-AR",
    },
    {
        name: {
            en: "Spanish (Chile)",
            jp: "スペイン語 (チリ)",
            cn: "西班牙语 (智利)",
            kr: "스페인어 (칠레)",
            tr: "İspanyolca (Şili)",
        },
        code: "es-CL",
    },
    {
        name: {
            en: "Spanish (Mexico)",
            jp: "スペイン語 (メキシコ)",
            cn: "西班牙语 (墨西哥)",
            kr: "스페인어 (멕시코)",
            tr: "İspanyolca (Meksika)",
        },
        code: "es-MX",
    },
    {
        name: {
            en: "Spanish (Peru)",
            jp: "スペイン語 (ペルー)",
            cn: "西班牙语 (秘鲁)",
            kr: "스페인어 (페루)",
            tr: "İspanyolca (Peru)",
        },
        code: "es-PE",
    },
    {
        name: {
            en: "Spanish (Spain)",
            jp: "スペイン語 (スペイン)",
            cn: "西班牙语 (西班牙)",
            kr: "스페인어 (스페인)",
            tr: "İspanyolca (İspanya)",
        },
        code: "es-ES",
    },
    {
        name: {
            en: "Spanish (US)",
            jp: "スペイン語 (アメリカ)",
            cn: "西班牙语 (美国)",
            kr: "스페인어 (미국)",
            tr: "İspanyolca (ABD)",
        },
        code: "es-US",
    },
    {
        name: {
            en: "Swedish",
            jp: "スウェーデン語",
            cn: "瑞典语",
            kr: "스웨덴어",
            tr: "İsveççe",
        },
        code: "sv",
    },
    {
        name: {
            en: "Turkish",
            jp: "トルコ語",
            cn: "土耳其语",
            kr: "터키어",
            tr: "Türkçe",
        },
        code: "tr",
    },
] as const;

// The reason there are multiple englishes
// is to have the same length as langSource
export const langTo = [
    {
        name: {
            en: "English",
            jp: "英語",
            cn: "英语",
            kr: "영어",
            tr: "İngilizce",
        },
        code: "en",
    },
    {
        name: {
            en: "Japanese",
            jp: "日本語",
            cn: "日语",
            kr: "일본어",
            tr: "Japonca",
        },
        code: "ja",
    },
    {
        name: {
            en: "Arabic",
            jp: "アラビア語",
            cn: "阿拉伯语",
            kr: "아랍어",
            tr: "Arapça",
        },
        code: "ar",
    },
    {
        name: {
            en: "Armenian",
            jp: "アルメニア語",
            cn: "亚美尼亚语",
            kr: "아르메니아어",
            tr: "Ermenice",
        },
        code: "hy",
    },
    {
        name: {
            en: "Bengali",
            jp: "ベンガル語",
            cn: "孟加拉语",
            kr: "벵골어",
            tr: "Bengalce",
        },
        code: "bn",
    },
    {
        name: {
            en: "Bulgarian",
            jp: "ブルガリア語",
            cn: "保加利亚语",
            kr: "불가리아어",
            tr: "Bulgarca",
        },
        code: "bg",
    },
    {
        name: {
            en: "Catalan",
            jp: "カタルーニャ語",
            cn: "加泰罗尼亚语",
            kr: "카탈루냐어",
            tr: "Katalanca",
        },
        code: "ca",
    },
    {
        name: {
            en: "Chinese",
            jp: "中国語",
            cn: "中文",
            kr: "중국어",
            tr: "Çince",
        },
        code: "zh",
    },
    {
        name: {
            en: "Croatian",
            jp: "クロアチア語",
            cn: "克罗地亚语",
            kr: "크로아티아어",
            tr: "Hırvatça",
        },
        code: "hr",
    },
    {
        name: {
            en: "Czech",
            jp: "チェコ語",
            cn: "捷克语",
            kr: "체코어",
            tr: "Çekçe",
        },
        code: "cs",
    },
    {
        name: {
            en: "Danish",
            jp: "デンマーク語",
            cn: "丹麦语",
            kr: "덴마크어",
            tr: "Danca",
        },
        code: "da",
    },
    {
        name: {
            en: "Dutch",
            jp: "オランダ語",
            cn: "荷兰语",
            kr: "네덜란드어",
            tr: "Hollandaca",
        },
        code: "nl",
    },
    {
        name: {
            en: "Estonian",
            jp: "エストニア語",
            cn: "爱沙尼亚语",
            kr: "에스토니아어",
            tr: "Estonca",
        },
        code: "et",
    },
    {
        name: {
            en: "Finnish",
            jp: "フィンランド語",
            cn: "芬兰语",
            kr: "핀란드어",
            tr: "Fince",
        },
        code: "fi",
    },
    {
        name: {
            en: "French",
            jp: "フランス語",
            cn: "法语",
            kr: "프랑스어",
            tr: "Fransızca",
        },
        code: "fr",
    },
    {
        name: {
            en: "German",
            jp: "ドイツ語",
            cn: "德语",
            kr: "독일어",
            tr: "Almanca",
        },
        code: "de",
    },
    {
        name: {
            en: "Greek",
            jp: "ギリシャ語",
            cn: "希腊语",
            kr: "그리스어",
            tr: "Yunanca",
        },
        code: "el",
    },
    {
        name: {
            en: "Gujarati",
            jp: "グジャラート語",
            cn: "古吉拉特语",
            kr: "구자라트어",
            tr: "Gujaratece",
        },
        code: "gu",
    },
    {
        name: {
            en: "Hindi",
            jp: "ヒンディー語",
            cn: "印地语",
            kr: "힌디어",
            tr: "Hintçe",
        },
        code: "hi",
    },
    {
        name: {
            en: "Hungarian",
            jp: "ハンガリー語",
            cn: "匈牙利语",
            kr: "헝가리어",
            tr: "Macarca",
        },
        code: "hu",
    },
    {
        name: {
            en: "Icelandic",
            jp: "アイスランド語",
            cn: "冰岛语",
            kr: "아이슬란드어",
            tr: "İzlandaca",
        },
        code: "is",
    },
    {
        name: {
            en: "Indonesian",
            jp: "インドネシア語",
            cn: "印尼语",
            kr: "인도네시아어",
            tr: "Endonezyaca",
        },
        code: "id",
    },
    {
        name: {
            en: "Italian",
            jp: "イタリア語",
            cn: "意大利语",
            kr: "이탈리아어",
            tr: "İtalyanca",
        },
        code: "it",
    },
    {
        name: {
            en: "Kazakh",
            jp: "カザフ語",
            cn: "哈萨克语",
            kr: "카자흐어",
            tr: "Kazakça",
        },
        code: "kk",
    },
    {
        name: {
            en: "Khmer",
            jp: "クメール語",
            cn: "高棉语",
            kr: "크메르어",
            tr: "Kmerce",
        },
        code: "km",
    },
    {
        name: {
            en: "Korean",
            jp: "韓国語",
            cn: "韩语",
            kr: "한국어",
            tr: "Korece",
        },
        code: "ko",
    },
    {
        name: {
            en: "Lao",
            jp: "ラオ語",
            cn: "老挝语",
            kr: "라오어",
            tr: "Laosça",
        },
        code: "lo",
    },
    {
        name: {
            en: "Latvian",
            jp: "ラトビア語",
            cn: "拉脱维亚语",
            kr: "라트비아어",
            tr: "Letonca",
        },
        code: "lv",
    },
    {
        name: {
            en: "Lithuanian",
            jp: "リトアニア語",
            cn: "立陶宛语",
            kr: "리투아니아어",
            tr: "Litvanca",
        },
        code: "lt",
    },
    {
        name: {
            en: "Macedonian",
            jp: "マケドニア語",
            cn: "马其顿语",
            kr: "마케도니아어",
            tr: "Makedonca",
        },
        code: "mk",
    },
    {
        name: {
            en: "Marathi",
            jp: "マラーティー語",
            cn: "马拉地语",
            kr: "마라티어",
            tr: "Marathi",
        },
        code: "mr",
    },
    {
        name: {
            en: "Mongolian",
            jp: "モンゴル語",
            cn: "蒙古语",
            kr: "몽골어",
            tr: "Moğolca",
        },
        code: "mn",
    },
    {
        name: {
            en: "Nepali",
            jp: "ネパール語",
            cn: "尼泊尔语",
            kr: "네팔어",
            tr: "Nepalce",
        },
        code: "ne",
    },
    {
        name: {
            en: "Norwegian",
            jp: "ノルウェー語",
            cn: "挪威语",
            kr: "노르웨이어",
            tr: "Norveççe",
        },
        code: "no",
    },
    {
        name: {
            en: "Norwegian",
            jp: "ノルウェー語",
            cn: "挪威语",
            kr: "노르웨이어",
            tr: "Norveççe",
        },
        code: "no",
    },
    {
        name: {
            en: "Odia",
            jp: "オディア語",
            cn: "奥里亚语",
            kr: "오디아어",
            tr: "Odiya",
        },
        code: "or",
    },
    {
        name: {
            en: "Punjabi",
            jp: "パンジャブ語",
            cn: "旁遮普语",
            kr: "펀자비어",
            tr: "Pencapça",
        },
        code: "pa",
    },
    {
        name: {
            en: "Persian",
            jp: "ペルシャ語",
            cn: "波斯语",
            kr: "페르시아어",
            tr: "Farsça",
        },
        code: "fa",
    },
    {
        name: {
            en: "Polish",
            jp: "ポーランド語",
            cn: "波兰语",
            kr: "폴란드어",
            tr: "Lehçe",
        },
        code: "pl",
    },
    {
        name: {
            en: "Portuguese",
            jp: "ポルトガル語",
            cn: "葡萄牙语",
            kr: "포르투갈어",
            tr: "Portekizce",
        },
        code: "pt",
    },
    {
        name: {
            en: "Romanian",
            jp: "ルーマニア語",
            cn: "罗马尼亚语",
            kr: "루마니아어",
            tr: "Romence",
        },
        code: "ro",
    },
    {
        name: {
            en: "Russian",
            jp: "ロシア語",
            cn: "俄语",
            kr: "러시아어",
            tr: "Rusça",
        },
        code: "ru",
    },
    {
        name: {
            en: "Sinhala",
            jp: "シンハラ語",
            cn: "僧伽罗语",
            kr: "싱할라어",
            tr: "Singalaca",
        },
        code: "si",
    },
    {
        name: {
            en: "Slovak",
            jp: "スロバキア語",
            cn: "斯洛伐克语",
            kr: "슬로바키아어",
            tr: "Slovakça",
        },
        code: "sk",
    },
    {
        name: {
            en: "Slovenian",
            jp: "スロベニア語",
            cn: "斯洛文尼亚语",
            kr: "슬로베니아어",
            tr: "Slovence",
        },
        code: "sl",
    },
    {
        name: {
            en: "Spanish",
            jp: "スペイン語",
            cn: "西班牙语",
            kr: "스페인어",
            tr: "İspanyolca",
        },
        code: "es",
    },
    {
        name: {
            en: "Swedish",
            jp: "スウェーデン語",
            cn: "瑞典语",
            kr: "스웨덴어",
            tr: "İsveççe",
        },
        code: "sv",
    },
    {
        name: {
            en: "Tamil",
            jp: "タミル語",
            cn: "泰米尔语",
            kr: "타밀어",
            tr: "Tamilce",
        },
        code: "ta",
    },
    {
        name: {
            en: "Telugu",
            jp: "テルグ語",
            cn: "泰卢固语",
            kr: "텔루구어",
            tr: "Telugu",
        },
        code: "te",
    },
    {
        name: {
            en: "Thai",
            jp: "タイ語",
            cn: "泰语",
            kr: "태국어",
            tr: "Tayca",
        },
        code: "th",
    },
    {
        name: {
            en: "Turkish",
            jp: "トルコ語",
            cn: "土耳其语",
            kr: "터키어",
            tr: "Türkçe",
        },
        code: "tr",
    },
    {
        name: {
            en: "Ukrainian",
            jp: "ウクライナ語",
            cn: "乌克兰语",
            kr: "우크라이나어",
            tr: "Ukraynaca",
        },
        code: "uk",
    },
    {
        name: {
            en: "Urdu",
            jp: "ウルドゥー語",
            cn: "乌尔都语",
            kr: "우르두어",
            tr: "Urduca",
        },
        code: "ur",
    },
    {
        name: {
            en: "Uzbek",
            jp: "ウズベク語",
            cn: "乌兹别克语",
            kr: "우즈베크어",
            tr: "Özbekçe",
        },
        code: "uz",
    },
    {
        name: {
            en: "Vietnamese",
            jp: "ベトナム語",
            cn: "越南语",
            kr: "베트남어",
            tr: "Vietnamca",
        },
        code: "vi",
    },
] as const;

export type Lang = "en" | "jp" | "cn" | "kr" | "tr";