# OCTO AI V6 workstation

Status: **experimental preview on this branch**. The live product at `app/` is unchanged.

## What this is

- **Document pattern report** at `v6/detector/`. Drop a PDF, DOCX, or TXT. Text is read on the device. The score uses the same rule-based engine as `ai-octopus-v2/web/core.js`. It is not a validated AI-authorship detector.
- **Local similarity review** at `v6/plagiarism/`. Compare a submission against up to 20 reference files you provide. Exact sentence matches and 5-word window overlap. Based on `server/src/research/similarity.js`. Not Turnitin and not a web scan.
- Writing desk with the same pattern, clarity, and grammar checks.
- Neural Vault stored only in this browser. Exact search, not embeddings.
- Model Hub that reports what this device can hold. It does not download a model.

## What this is not

- Not a web plagiarism database.
- Not Turnitin.
- Not a validated AI-authorship detector.
- Not a local LLM runtime.
- Not a replacement for the live document studio.

Open `v6/index.html`, `v6/detector/index.html`, or `v6/plagiarism/index.html` from this branch.
