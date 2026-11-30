# OCTO AI — Python-Backed Connected Assistant (V1 Development)

## Purpose

The OCTO mobile UI already offers **Local** writing tools and **Connected AI**. The existing Connected AI backend uses a Node API, account authentication, and a server-side model provider key. It may appear to wait when the provider is unavailable or the server is starting.

This change adds an **opt-in Python implementation** for the model request, while preserving the existing Node backend, Android/desktop UI, authentication, rate limiting, and OpenAI provider as the default. It is **not** a local/offline large language model and does **not** provide free or unlimited model access.

## What actually works in this development branch

- Python 3 standard library worker `ai-octopus-v2/python/assistant_service.py` validates the bounded incoming message, optional draft, and last 10 messages; calls the configured provider's chat-completions endpoint; validates the answer and returns structured errors.
- Authenticated Node `/api/assistant` remains the **only public endpoint**. The Node process starts a private Python subprocess when `ASSISTANT_ENGINE=python` and passes the model key via the server environment, not to the browser, APK, logs or command-line arguments.
- Supports message context, multi-turn history, summarizing, drafting, outlines, technical explanations and document help within the provider model's capabilities.
- Node still rate-limits to 8 requests per minute per client and requires valid account credentials. Python worker also has a time limit and response-size boundaries.
- Missing keys, invalid replies, rate limits, worker failures and network issues return bounded, readable errors rather than pretending a model answered.
- Android interface now asks the user to sign in before sending a Connected AI request, **without discarding the typed message**, and shows a clearer waiting status.
- Existing local mode remains available without an API model provider.

## Configuration (only after review and approval)

Production remains unchanged unless the operator explicitly sets these **private backend environment variables**:

```text
ASSISTANT_ENGINE=python
OPENAI_MODEL=<a model supported by your provider account>
OPENAI_API_KEY=<private server-side credential>
```

Do **not** put `OPENAI_API_KEY` in the APK, HTML, JavaScript, browser settings, GitHub source, or shared screenshots. Configure it only as a private environment variable on a trusted backend. The GitHub Actions CI does not require a live API key; it uses test doubles.

If `ASSISTANT_ENGINE` is unset, Node is the default engine, retaining existing production behavior. Docker includes Python 3 in the development branch but does not automatically opt in.

The public status endpoint returns `configured`, `requiresAccount`, and `engine`, but **never exposes credentials**.

## Verification steps

1. `cd ai-octopus-v2 && npm test`: includes `python-assistant.test.js` Node worker contract, error and missing-key tests.
2. `python3 -m unittest discover -s ai-octopus-v2/python -p 'test_*.py' -v`: Python input validation, model request, bounded response and provider-error mapping tests, **without sending a real model request**.
3. `cd ai-octopus-v2 && npm run web:check && npm run web:build`: canonical web and mirrors.
4. PR GitHub Actions: backend Docker build, PostgreSQL runtime contract; Android APK and Windows smoke checks.
5. On a staging backend with user-approved `OPENAI_API_KEY`, activate `ASSISTANT_ENGINE=python`, register/sign in with a test account, select **Connected AI**, send `Hii`, and verify an actual reply. Then test history, draft inclusion, provider failures, server cold start, timeouts and sign-out.
6. Check model usage/cost limits and data-retention/consent implications before enabling public accounts.

## Important limitations

- **No real provider response is claimed without a configured key and staging test.** Unit-test mock replies do not represent production connectivity.
- Python is a subprocess bridge, not an independent model. Python alone does not supply an LLM; requests still need a capable provider or a separately validated local-model deployment.
- This is not autonomous code execution, internet research, OCR or access to private documents without user-supplied context.
- This PR does not repair the separate PDF export bridge bug under PR #24.
- Existing published v5.0.0, release tags, production backend, database, account data, Android signing and deployment are unchanged.

**Draft PR only. No merging, production deployment, tag or release without explicit separate approval.**
