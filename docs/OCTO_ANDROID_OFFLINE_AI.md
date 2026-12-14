# OCTO AI Android — Offline AI (native device inference)

This branch integrates a real **Offline AI (Android)** option directly into the existing **AI Assistant** screen, alongside Local assistant and Connected AI. It uses a Capacitor native plugin, Kotlin and Google **LiteRT-LM 0.18.0**. There is no Python interpreter running inside the APK: the prior desktop Python chatbot prototype is separate. The Android phone runs the local model with a native inference runtime.

## First-time model installation

1. Install the branch's isolated Android test APK (once CI builds successfully).
2. Download a **compatible, properly licensed instruct-chat model in `.litertlm` format** from a trusted source; model weights are *not* bundled or downloaded by OCTO. GGUF models from the Python desktop prototype **do not** work in this runtime.
3. Open **AI Assistant → Offline AI (Android) → Install offline model**.
4. Select the locally stored model file via Android's document picker. OCTO copies it into app-private storage. The importer enforces a 3 GB limit and requires sufficient free space.
5. Turn off Wi-Fi and mobile data. Send a short question. The inference is local; the native plugin does not make network calls or require an OpenAI key or sign-in.
6. Offline-model availability, memory use and speed depend on the Android device; CPU inference may be slow. Test RAM, thermal behavior, response speed and model-template compatibility before release.

## Boundaries and privacy

- The new mode is only available in a **native Android build** with the plugin; browser/website modes show an explicit unsupported notice.
- Messages in Offline AI are submitted to the local plugin, **not** to OCTO's `/api/assistant` server. Existing Connected AI and browser Local assistant are preserved.
- The model file and conversation are processed by the app runtime locally; the UI stores chat history using OCTO's existing browser storage. No model files are added to the repository or APK.
- The model must be independently obtained and licensed. Do not redistribute weights without permission.
- This implementation is a development candidate. Static tests and CI compilation **do not prove** correct generation, memory safety or physical-device operation.
- A failed or incompatible model is reported as an error, not a fake offline AI reply. Importing a model does not guarantee compatibility.
- Never merge or release without separate explicit approval and actual airplane-mode phone testing.

## Acceptance plan

- [ ] Android CI builds and signs an isolated debug APK.
- [ ] Native Kotlin/Gradle LiteRT-LM source compiles in GitHub Actions.
- [ ] Source tests and mirror checks pass.
- [ ] Model import works and app-private storage is used.
- [ ] A licensed `.litertlm` instruction model produces a useful reply with all networking disabled.
- [ ] Conversation reset, offline status, permission denial and import cancellation work.
- [ ] Backgrounding, low RAM, large inputs and battery/thermal load tested.
- [ ] No regression to online chat, file export, theme selector or existing tools.

## Developer notes

Native sources live in `ai-octopus-v2/native/android-src/OctoOfflinePlugin.kt`. Generated Capacitor Android projects copy it through `ai-octopus-v2/scripts/android-icon.js`, which also adds a pinned LiteRT-LM dependency and Kotlin build support. The model path is internal app storage, not an external shared file URL. Weights are intentionally omitted.

Official reference: https://developers.google.com/edge/litert-lm/android
