# OCTO AI V6 workstation

Status: **experimental preview on this branch**. The live product at `app/` is unchanged.

## What this is

A reworked workstation shell that keeps the existing document studio and adds the first honest V6 surfaces:

- **Document pattern report** at `v6/detector/`. Drop a PDF, DOCX, or TXT. Text is read on the device. The score uses the same rule-based engine as `ai-octopus-v2/web/core.js`.
- Writing desk with the same pattern, clarity, and grammar checks.
- Neural Vault stored only in this browser. Exact search, not embeddings.
- Model Hub that reports what this device can hold. It does not download a model.
- Local-only switch. Cloud links are blocked while it is on.

## What this is not

- Not a validated AI-authorship detector. A high score is not proof that AI wrote the file.
- Not a local LLM runtime.
- Not DeepSeek V4.1 Flash.
- Not an autonomous agent.
- Not a replacement for the live document studio.

Open `v6/index.html` or `v6/detector/index.html` from this branch. The existing studio stays at `app/`.
