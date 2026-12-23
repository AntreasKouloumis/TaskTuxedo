package com.antreaskouloumis.sleeperstate

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import java.util.Locale

/**
 * Listens while the finger is down. Only Android's recognizer on the phone itself is used, never the one that sends the
 * voice away. That one stops at a pause, so it is started again until the finger lifts.
 */
class Ear(private val context: Context, private val heard: (String, Boolean) -> Unit, private val failed: (String) -> Unit) : RecognitionListener {
    private val main = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var said = ""
    private var part = ""
    private var held = false
    var busy = false
        private set

    // The last words normally follow within a second of the finger lifting
    private val enough = Runnable { finish() }

    fun start() {
        if (busy) return
        if (Build.VERSION.SDK_INT < 31) return failed(context.getString(R.string.mic_old))
        if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(context)) return failed(context.getString(R.string.mic_none))
        busy = true
        held = true
        said = ""
        part = ""
        recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(context).also { it.setRecognitionListener(this) }
        listen()
    }

    /** The finger lifted. */
    fun stop() {
        if (!busy || !held) return
        held = false
        recognizer?.stopListening()
        main.postDelayed(enough, 3000)
    }

    fun close() {
        main.removeCallbacksAndMessages(null)
        recognizer?.destroy()
        recognizer = null
        busy = false
        held = false
    }

    private fun intent() = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, language())
        .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)

    /** The rules in speech.js know English only. */
    private fun language() = Locale.getDefault().let { if (it.language == "en" && it.country.isNotEmpty()) it.toLanguageTag() else "en-US" }

    private fun listen() { recognizer?.startListening(intent()) }

    private fun next() {
        if (part.isNotBlank()) said = "$said $part".trim()
        part = ""
        if (held) main.postDelayed({ if (held) listen() }, 40) else finish()
    }

    private fun finish() {
        if (!busy) return
        val all = "$said $part".trim()
        close()
        heard(all, true)
    }

    private fun words(bundle: Bundle?) = bundle?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()

    override fun onPartialResults(partialResults: Bundle?) {
        if (!busy) return
        words(partialResults).let { if (it.isNotBlank()) part = it }
        heard("$said $part".trim(), false)
    }

    override fun onResults(results: Bundle?) {
        if (!busy) return
        words(results).let { if (it.isNotBlank()) part = it }
        next()
    }

    override fun onError(error: Int) {
        if (!busy) return
        when (error) {
            SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> next()
            SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> if (held) main.postDelayed({ if (held) listen() }, 150) else finish()
            SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> {
                if (Build.VERSION.SDK_INT >= 33) recognizer?.triggerModelDownload(intent())
                // A moment for the request to reach the recognizer before it is closed
                held = false
                busy = false
                main.postDelayed({ close() }, 1000)
                failed(context.getString(R.string.mic_loading))
            }
            // What was understood so far is worth more than the error
            else -> if ("$said$part".isNotBlank()) finish() else { close(); failed(context.getString(R.string.mic_error, error)) }
        }
    }

    override fun onReadyForSpeech(params: Bundle?) {}
    override fun onBeginningOfSpeech() {}
    override fun onRmsChanged(rmsdB: Float) {}
    override fun onBufferReceived(buffer: ByteArray?) {}
    override fun onEndOfSpeech() {}
    override fun onEvent(eventType: Int, params: Bundle?) {}
}
