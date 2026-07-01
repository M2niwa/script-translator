"""
多供应商 LLM 抽象层
支持: OpenAI / DeepSeek / 智谱 / 通义千问 / Moonshot / 硅基流动 / Anthropic / Gemini / Ollama / 自定义
"""

import asyncio
from dataclasses import dataclass, field
from typing import Optional
from openai import AsyncOpenAI


# ─── 供应商预设 ────────────────────────────────────────────────

@dataclass
class ProviderPreset:
    key: str
    label: str
    base_url: str
    models: list = field(default_factory=list)
    provider_type: str = "openai_compatible"
    help_text: str = ""


PROVIDER_PRESETS: dict[str, ProviderPreset] = {
    "openai": ProviderPreset(
        key="openai",
        label="OpenAI",
        base_url="https://api.openai.com/v1",
        models=["gpt-4.1", "gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
        provider_type="openai_compatible",
        help_text="OpenAI 官方 API",
    ),
    "deepseek": ProviderPreset(
        key="deepseek",
        label="DeepSeek",
        base_url="https://api.deepseek.com/v1",
        models=["deepseek-chat", "deepseek-reasoner", "deepseek-v4-pro", "deepseek-v4-flash"],
        provider_type="openai_compatible",
        help_text="DeepSeek 官方 API。可直接输入任意最新模型名，以官网为准",
    ),
    "zhipu": ProviderPreset(
        key="zhipu",
        label="智谱 GLM",
        base_url="https://open.bigmodel.cn/api/paas/v4",
        models=["glm-4-plus", "glm-4-flash", "glm-4-air"],
        provider_type="openai_compatible",
        help_text="智谱 AI 开放平台，GLM 系列模型",
    ),
    "qwen": ProviderPreset(
        key="qwen",
        label="通义千问",
        base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
        models=["qwen3-235b-a22b", "qwen-plus", "qwen-max", "qwen-turbo"],
        provider_type="openai_compatible",
        help_text="阿里云百炼平台，通义千问系列",
    ),
    "moonshot": ProviderPreset(
        key="moonshot",
        label="Moonshot (Kimi)",
        base_url="https://api.moonshot.cn/v1",
        models=["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k"],
        provider_type="openai_compatible",
        help_text="月之暗面 Moonshot API",
    ),
    "siliconflow": ProviderPreset(
        key="siliconflow",
        label="硅基流动",
        base_url="https://api.siliconflow.cn/v1",
        models=["deepseek-ai/DeepSeek-V3", "Qwen/Qwen2.5-72B-Instruct"],
        provider_type="openai_compatible",
        help_text="硅基流动 API，聚合多模型",
    ),
    "ollama": ProviderPreset(
        key="ollama",
        label="Ollama (本地)",
        base_url="http://localhost:11434/v1",
        models=["llama3", "qwen2.5", "mistral", "gemma2"],
        provider_type="openai_compatible",
        help_text="本地 Ollama 部署模型，无需联网，隐私安全",
    ),
    "anthropic": ProviderPreset(
        key="anthropic",
        label="Anthropic Claude",
        base_url="",
        models=["claude-3-5-sonnet-20241022", "claude-3-haiku-20240307", "claude-3-opus-20240229"],
        provider_type="anthropic",
        help_text="Anthropic 官方 Claude API",
    ),
    "gemini": ProviderPreset(
        key="gemini",
        label="Google Gemini",
        base_url="",
        models=["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"],
        provider_type="gemini",
        help_text="Google Gemini API",
    ),
    "custom": ProviderPreset(
        key="custom",
        label="自定义 (OpenAI 兼容)",
        base_url="",
        models=[],
        provider_type="openai_compatible",
        help_text="填入任意 OpenAI 兼容接口地址和模型名",
    ),
}


# ─── 统一下游端封装 ────────────────────────────────────────────

class LLMClient:
    """统一的 LLM 客户端，屏蔽不同供应商差异"""

    def __init__(self, provider: str, base_url: str, api_key: str, model: str, temperature: float = 0.3):
        self.provider = provider
        self.base_url = base_url
        self.api_key = api_key
        self.model = model
        self.temperature = temperature
        self._client = None

    def _ensure_client(self):
        if self._client is not None:
            return
        preset = PROVIDER_PRESETS.get(self.provider)
        ptype = preset.provider_type if preset else "openai_compatible"

        if ptype in ("openai_compatible",):
            self._client = AsyncOpenAI(base_url=self.base_url, api_key=self.api_key)
            self._call_fn = self._call_openai_compatible
        elif ptype == "anthropic":
            self._call_fn = self._call_anthropic
        elif ptype == "gemini":
            self._call_fn = self._call_gemini
        else:
            self._client = AsyncOpenAI(base_url=self.base_url, api_key=self.api_key)
            self._call_fn = self._call_openai_compatible

    async def _call_openai_compatible(self, system_prompt: str, user_prompt: str) -> str:
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": user_prompt})
        resp = await self._client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=self.temperature,
            max_tokens=500,
        )
        return resp.choices[0].message.content.strip()

    async def _call_anthropic(self, system_prompt: str, user_prompt: str) -> str:
        try:
            import anthropic
            client = anthropic.AsyncAnthropic(api_key=self.api_key)
            kwargs = {
                "model": self.model,
                "max_tokens": 500,
                "temperature": self.temperature,
                "messages": [{"role": "user", "content": user_prompt}],
            }
            if system_prompt:
                kwargs["system"] = system_prompt
            resp = await client.messages.create(**kwargs)
            return resp.content[0].text.strip()
        except ImportError:
            raise RuntimeError("请安装 anthropic 包: pip install anthropic")

    async def _call_gemini(self, system_prompt: str, user_prompt: str) -> str:
        try:
            import google.generativeai as genai
            genai.configure(api_key=self.api_key)
            gen_config = {"temperature": self.temperature, "max_output_tokens": 500}
            kwargs = {
                "model_name": self.model,
                "generation_config": gen_config,
            }
            if system_prompt:
                kwargs["system_instruction"] = system_prompt
            model = genai.GenerativeModel(**kwargs)
            resp = await asyncio.to_thread(model.generate_content, user_prompt)
            return resp.text.strip()
        except ImportError:
            raise RuntimeError("请安装 google-generativeai 包: pip install google-generativeai")

    async def translate(self, system_prompt: str, user_prompt: str) -> str:
        self._ensure_client()
        try:
            return await self._call_fn(system_prompt, user_prompt)
        except Exception as e:
            raise RuntimeError(f"[{self.provider}] 翻译失败: {str(e)}")

    async def test_connection(self) -> dict:
        """快速测试连接"""
        self._ensure_client()
        try:
            preset = PROVIDER_PRESETS.get(self.provider)
            ptype = preset.provider_type if preset else "openai_compatible"

            if ptype == "openai_compatible":
                resp = await asyncio.wait_for(
                    self._client.chat.completions.create(
                        model=self.model,
                        messages=[{"role": "user", "content": "Hi"}],
                        max_tokens=5,
                    ),
                    timeout=15,
                )
                return {"status": "ok", "model": resp.model or self.model}
            elif ptype == "anthropic":
                import anthropic
                client = anthropic.AsyncAnthropic(api_key=self.api_key)
                resp = await asyncio.wait_for(
                    client.messages.create(
                        model=self.model,
                        max_tokens=5,
                        messages=[{"role": "user", "content": "Hi"}],
                    ),
                    timeout=15,
                )
                return {"status": "ok", "model": resp.model}
            elif ptype == "gemini":
                import google.generativeai as genai
                genai.configure(api_key=self.api_key)
                model = genai.GenerativeModel(model_name=self.model)
                resp = await asyncio.wait_for(
                    asyncio.to_thread(model.generate_content, "Hi"),
                    timeout=15,
                )
                return {"status": "ok", "model": self.model}
        except asyncio.TimeoutError:
            return {"status": "error", "message": "连接超时，请检查 API 地址和网络"}
        except Exception as e:
            return {"status": "error", "message": str(e)}


def get_presets_list() -> list[dict]:
    """返回所有预设列表（供前端使用）"""
    return [
        {
            "key": p.key,
            "label": p.label,
            "base_url": p.base_url,
            "models": p.models,
            "provider_type": p.provider_type,
            "help_text": p.help_text,
        }
        for p in PROVIDER_PRESETS.values()
    ]
