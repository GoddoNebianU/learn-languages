// learn-ai 的 env.ts 在 import 时 fail-fast 解析 process.env——测试进程没有
// .env，这里提供合成值（??= 保留真实环境变量）。LLM_MAX_TOKENS 用非默认值
// 777，以证明 env → capability → 请求体 的 max_tokens 链路真实接线。
process.env.DATABASE_URL ??= "postgresql://lernu:lernu@localhost:5432/lernu";
process.env.AI_SERVICE_SECRET ??= "test-ai-service-secret";
process.env.LLM_API_KEY ??= "test-llm-key";
process.env.LLM_API_URL ??= "http://llm.test/v1/chat/completions";
process.env.LLM_MODEL_NAME ??= "test-model";
process.env.LLM_MAX_TOKENS ??= "777";
process.env.TTS_API_KEY ??= "test-tts-key";
