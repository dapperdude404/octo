# OCTO AI V6 workstation

Status: **experimental preview on this branch**. The live product at `app/` is unchanged.

## What this is

- **Document desk** at `v6/desk/`. One local report for a PDF, DOCX, or TXT: pattern score, grammar notes, clarity pass, optional reference overlap, and optional OCR for scanned PDFs. OCR downloads an engine on first use and is limited to 8 pages.
- **Document pattern report** at `v6/detector/`. Same rule-based engine as `ai-octopus-v2/web/core.js`. Not a validated AI-authorship detector.
- **Local similarity review** at `v6/plagiarism/`. Compare a submission against up to 20 reference files you provide. Not Turnitin and not a web scan.
- Writing desk with the same pattern, clarity, and grammar checks.
- Neural Vault stored only in this browser. Exact search, not embeddings.
- Model Hub that reports what this device can hold. It does not download a model.

## What this is not

- Not a web plagiarism database.
- Not Turnitin.
- Not a validated AI-authorship detector.
- Not a local LLM runtime.
- Not a replacement for the live document studio.

Open `v6/index.html` or `v6/desk/index.html` from this branch.
