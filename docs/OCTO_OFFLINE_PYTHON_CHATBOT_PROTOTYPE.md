# OCTO AI — Offline Python Chatbot Prototype

This development-only prototype runs a **locally stored GGUF language model** on a laptop or desktop using Python and `llama-cpp-python`. Chat messages are processed locally; no OpenAI key, Render server, Neon database or network connection is needed **during inference**.

**Important:** A Python script alone is not a trained AI model. Supply a legal, compatible instruct/chat GGUF model yourself, downloaded once while online. The model is not bundled in this repository, APK, Docker image, or release. Confirm the model's license, RAM use, and chat template before using it. For small machines, start with a quantized model around 0.5B–1.5B parameters, then benchmark quality and memory. Larger models require more RAM.

## Desktop setup (not Android)

```bash
# In a Python virtual environment on your own laptop/computer:
python -m pip install llama-cpp-python
python ai-octopus-v2/python/offline_chat.py --model /path/to/your-chat-model.gguf
```

For a single prompt:

```bash
python ai-octopus-v2/python/offline_chat.py --model /path/to/model.gguf --prompt "Explain machine learning in Hinglish"
```

Options: `--threads 4`, `--context 2048`, `--max-tokens 256`. Use `/clear` to reset history or `/exit` to quit.

**Offline verification:** Install dependencies and download the model once, disconnect Wi-Fi/Internet, run the chatbot and ask a question. The code has no HTTP calls. Note that `llama-cpp-python` is an optional third-party inference library and its dependencies/installation may require Internet access initially.

Run tests without a downloaded model:

```bash
python3 -m unittest discover -s ai-octopus-v2/python -p 'test_*.py' -v
```

The offline tests inject a fake model to validate the request/response contract; they do not establish real generation quality or hardware performance. No cloud credentials are involved.

## Scope and release boundaries

- This is a standalone **desktop Python proof of concept**, not yet connected to the main OCTO assistant UI.
- The existing OCTO `Local` browser assistant is a rule-based writing helper, not a general generative LLM.
- An **offline Android APK** requires separately integrating a mobile-native model runtime (e.g. llama.cpp JNI or LiteRT-LM) into the Capacitor host. Python running on Render cannot be called *offline* from an Android phone; that remains a later milestone.
- To support Android, test model licensing, quantization, memory, battery, thermal throttling, storage and model install UX on actual target phones. Do not bundle multi-GB weights in APK by default.
- No deployment, provider key, sign-in, file saving or production code is modified by this prototype.
- Never commit `.gguf` model weights to this repository.
- No merge or release without explicit approval and acceptance tests.
