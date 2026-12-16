package com.octoai.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Contents
import kotlinx.coroutines.runBlocking
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Local LiteRT-LM inference in the Capacitor Android host.
 * No API keys, HTTP endpoints, or network calls are made by this plugin.
 * Users import a compatible .litertlm model with the Android document picker.
 */
@CapacitorPlugin(name = "OctoOffline")
class OctoOfflinePlugin : Plugin() {
    private val worker = Executors.newSingleThreadExecutor()
    private val busy = AtomicBoolean(false)
    private val modelFile: File get() = File(context.filesDir, "octo-offline-model.litertlm")
    private var engine: Engine? = null
    private var conversation: com.google.ai.edge.litertlm.Conversation? = null
    @Volatile private var activeBackend = "not loaded"
    private val maxModelBytes = 3L * 1024 * 1024 * 1024
    private val conversationConfig = ConversationConfig(
        systemInstruction = Contents.of("You are OCTO, an offline assistant. Reply briefly to greetings (one sentence). Answer questions clearly, in the requested language. Avoid unnecessary introductions and repetition."),
        maxOutputToken = 256
    )

    @PluginMethod
    fun status(call: PluginCall) {
        val present = modelFile.isFile && modelFile.length() > 0
        call.resolve(JSObject().put("available", true).put("installed", present)
            .put("modelBytes", if (present) modelFile.length() else 0)
            .put("busy", busy.get())
            .put("backend", activeBackend)
            .put("chip", if (android.os.Build.VERSION.SDK_INT >= 31) android.os.Build.SOC_MODEL else android.os.Build.HARDWARE))
    }

    @PluginMethod
    fun selectModel(call: PluginCall) {
        if (!busy.compareAndSet(false, true)) {
            call.reject("Offline AI is busy. Try again after the current operation.")
            return
        }
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/octet-stream"
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        bridge.executeOnMainThread {
            try { startActivityForResult(call, intent, "onModelPicked") }
            catch (_: RuntimeException) {
                busy.set(false)
                call.reject("Unable to open Android model picker.")
            }
        }
    }

    @ActivityCallback
    private fun onModelPicked(call: PluginCall?, result: ActivityResult) {
        if (call == null) {
            busy.set(false)
            return
        }
        val uri: Uri? = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            busy.set(false)
            call.resolve(JSObject().put("installed", false).put("cancelled", true))
            return
        }
        worker.execute {
            var staging: File? = null
            try {
                val name = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
                    if (it.moveToFirst()) it.getString(0) else null
                } ?: ""
                if (!name.lowercase().endsWith(".litertlm")) {
                    call.reject("Select a compatible .litertlm language model.")
                    return@execute
                }
                val free = context.filesDir.usableSpace
                if (free < 256L * 1024 * 1024) {
                    call.reject("Insufficient free storage for a local language model.")
                    return@execute
                }
                staging = File.createTempFile("octo-model-", ".tmp", context.filesDir)
                var total = 0L
                context.contentResolver.openInputStream(uri)?.use { input ->
                    FileOutputStream(staging).use { out ->
                        val buffer = ByteArray(64 * 1024)
                        while (true) {
                            val n = input.read(buffer)
                            if (n < 0) break
                            total += n
                            if (total > maxModelBytes || total > free - 128L * 1024 * 1024) {
                                throw IllegalStateException("Model exceeds the 3 GB limit or available storage.")
                            }
                            out.write(buffer, 0, n)
                        }
                    }
                } ?: throw IllegalStateException("Cannot read the selected model.")
                if (total < 1024L * 1024L) throw IllegalStateException("Model is too small or incomplete.")
                closeModel()
                if (modelFile.exists() && !modelFile.delete()) throw IllegalStateException("Cannot replace existing model.")
                if (!staging.renameTo(modelFile)) throw IllegalStateException("Cannot store the imported model.")
                staging = null
                call.resolve(JSObject().put("installed", true).put("modelBytes", total))
            } catch (error: Exception) {
                call.reject(error.message ?: "Model import failed.")
            } finally {
                staging?.delete()
                busy.set(false)
            }
        }
    }

    @PluginMethod
    fun chat(call: PluginCall) {
        val message = call.getString("message")?.trim() ?: ""
        if (message.isEmpty() || message.length > 4000) {
            call.reject("Enter a message of 1–4000 characters.")
            return
        }
        if (!modelFile.isFile) {
            call.reject("Install a compatible .litertlm model in Offline AI first.")
            return
        }
        if (!busy.compareAndSet(false, true)) {
            call.reject("Offline AI is processing another request.")
            return
        }
        worker.execute {
            try {
                val startedNs = System.nanoTime()
                var modelLoadMs = 0L
                var generationMs = 0L
                val reply: String = runBlocking {
                    val initStartNs = System.nanoTime()
                    if (engine == null) {
                        // Prefer GPU where available; a working CPU fallback is mandatory.
                        // NPU requires vendor-specific libraries and compatible model artifacts.
                        try {
                            val accelerated = Engine(EngineConfig(
                                modelPath = modelFile.absolutePath,
                                backend = Backend.GPU(),
                                cacheDir = context.cacheDir.absolutePath
                            ))
                            try {
                                accelerated.initialize()
                                conversation = accelerated.createConversation(conversationConfig)
                                engine = accelerated
                                activeBackend = "GPU"
                            } catch (gpuFailure: Exception) {
                                accelerated.close()
                                throw gpuFailure
                            }
                        } catch (_: Exception) {
                            val fallback = Engine(EngineConfig(
                                modelPath = modelFile.absolutePath,
                                backend = Backend.CPU(),
                                cacheDir = context.cacheDir.absolutePath
                            ))
                            try {
                                fallback.initialize()
                                conversation = fallback.createConversation(conversationConfig)
                                engine = fallback
                                activeBackend = "CPU"
                            } catch (cpuFailure: Exception) {
                                fallback.close()
                                throw cpuFailure
                            }
                        }
                    }
                    modelLoadMs = (System.nanoTime() - initStartNs) / 1_000_000
                    val generationStartNs = System.nanoTime()
                    val response = conversation!!.sendMessage(message).toString()
                    generationMs = (System.nanoTime() - generationStartNs) / 1_000_000
                    response
                }
                if (reply.isBlank()) throw IllegalStateException("Local model returned an empty reply.")
                call.resolve(JSObject().put("reply", reply.take(16000)).put("backend", activeBackend)
                    .put("loadMs", modelLoadMs).put("generationMs", generationMs)
                    .put("totalMs", (System.nanoTime() - startedNs) / 1_000_000))
            } catch (_: Exception) {
                closeModel()
                call.reject("Local inference failed. Check model compatibility and available RAM.")
            } finally {
                busy.set(false)
            }
        }
    }

    @PluginMethod
    fun clearChat(call: PluginCall) {
        if (!busy.compareAndSet(false, true)) {
            call.reject("Offline AI is busy.")
            return
        }
        worker.execute {
            try {
                closeModel()
                call.resolve()
            } catch (_: Exception) {
                call.reject("Unable to reset local conversation.")
            } finally { busy.set(false) }
        }
    }

    private fun closeModel() {
        try { conversation?.close() } catch (_: Exception) {}
        conversation = null
        try { engine?.close() } catch (_: Exception) {}
        engine = null
        activeBackend = "not loaded"
    }

    override fun handleOnDestroy() {
        worker.execute { closeModel() }
        worker.shutdown()
        super.handleOnDestroy()
    }
}
