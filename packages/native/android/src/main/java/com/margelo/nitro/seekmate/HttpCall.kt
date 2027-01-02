package com.margelo.nitro.seekmate

import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import android.webkit.WebSettings
import androidx.annotation.Keep
import com.margelo.nitro.NitroModules
import okhttp3.Call
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.Response
import okio.BufferedSink
import java.io.IOException
import java.io.InterruptedIOException
import java.nio.ByteBuffer
import java.security.SecureRandom
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

// One OkHttp Call (including all redirects) shares a single deadline.
private val client by lazy {
    OkHttpClient.Builder()
        .callTimeout(30, TimeUnit.SECONDS)
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .retryOnConnectionFailure(false)
        .followRedirects(false)
        .addInterceptor(::withWebViewCookies)
        .build()
}

// Disabling connection retries alone still permits HTTP follow-ups (e.g. 503 Retry-After: 0).
private class WriteBody(private val bytes: ByteArray) : RequestBody() {
    override fun contentType() = "application/json".toMediaType()
    override fun contentLength() = bytes.size.toLong()
    override fun isOneShot() = true
    override fun writeTo(sink: BufferedSink) { sink.write(bytes) }
}

private val random by lazy { SecureRandom() }
private const val TOKEN_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

private val userAgent by lazy {
    WebSettings.getDefaultUserAgent(checkNotNull(NitroModules.applicationContext))
}

// CookieManager writes are synchronous here. Wait out a write that won the race with cancel().
private val cookieLock = Any()
private var pendingClear: CompletableFuture<Unit>? = null

private fun withWebViewCookies(chain: Interceptor.Chain): Response {
    val original = chain.request()
    val cookies = CookieManager.getInstance()
    var url = original.url
    for (hop in 0..5) {
        val address = url.toString()
        val request = original.newBuilder().url(url)
        val sentCookie = synchronized(cookieLock) {
            if (chain.call().isCanceled()) throw IOException()
            cookies.getCookie(address)
        }
        sentCookie?.let { request.header("Cookie", it) }
        val response = chain.proceed(request.build())
        try {
            if (response.isRedirect && original.cacheControl.noCache) throw IOException()
            synchronized(cookieLock) {
                if (chain.call().isCanceled()) throw IOException()
                // Do not overwrite credentials a WebView changed while this request was in flight.
                val updates = response.headers("Set-Cookie")
                if (updates.isNotEmpty() && cookies.getCookie(address) == sentCookie) {
                    for (cookie in updates) cookies.setCookie(address, cookie)
                }
            }
            if (!response.isRedirect || original.method == "POST") return response
            val next = response.header("Location")?.let(url::resolve)
            if (next == null || next.scheme != original.url.scheme || next.host != original.url.host ||
                next.port != original.url.port || next.username.isNotEmpty() || next.password.isNotEmpty()
            ) throw IOException()
            url = next
        } catch (error: Throwable) {
            response.close()
            throw error
        }
        response.close()
    }
    throw IOException()
}

@Keep
internal class HttpCall {
    @Volatile private var cancelled = false
    @Volatile private var call: Call? = null
    private var response: Response? = null

    fun cancel() {
        cancelled = true
        call?.cancel()
    }

    fun close() {
        response?.close()
        response = null
        call = null
    }

    // Never pass OkHttp exception messages (which may contain URLs or headers) to JS.
    private inline fun <T> network(block: () -> T): T {
        try {
            check(!cancelled) { "Cancelled" }
            return block()
        } catch (error: Exception) {
            throw IOException(when {
                cancelled -> "Cancelled"
                error is InterruptedIOException -> "Timeout"
                else -> "Network error"
            })
        }
    }

    fun clearCookies() {
        synchronized(cookieLock) {
            val cookies = CookieManager.getInstance()
            // A timed-out callback must finish before a retry can admit a new login.
            val done = pendingClear ?: CompletableFuture<Unit>().also { future ->
                check(Handler(Looper.getMainLooper()).post {
                    try {
                        cookies.removeAllCookies { future.complete(Unit) }
                    } catch (error: Exception) {
                        future.completeExceptionally(error)
                    }
                })
                pendingClear = future
            }
            try {
                done.get(30, TimeUnit.SECONDS)
            } finally {
                if (done.isDone) pendingClear = null
            }
            cookies.flush()
            // The callback's false also means the jar was already empty.
            check(!cookies.hasCookies())
        }
    }

    fun open(url: String, verify: Boolean, payload: ByteArray?, csrf: Boolean): Int {
        val result = network {
            val request = Request.Builder().url(url).header("User-Agent", userAgent)
            if (verify) request.header("Cache-Control", "no-cache, no-store")
            if (payload != null) {
                val origin = url.substringBefore("/api/")
                request.post(WriteBody(payload))
                    .header("Origin", origin)
                    .header("Referer", "$origin/board")
                if (csrf) request.header("csrf-token", buildString {
                    repeat(16) { append(TOKEN_CHARS[random.nextInt(TOKEN_CHARS.length)]) }
                })
            }
            val task = client.newCall(request.build())
            call = task
            if (cancelled) task.cancel()
            task.execute()
        }
        response = result
        if (result.header("cf-mitigated") == "challenge") error("Site verification: HTTP ${result.code}")
        return result.code
    }

    fun read(buffer: ByteBuffer): Int = network {
        val source = checkNotNull(response?.body).source()
        buffer.clear()
        // Coalesce small network reads; the C++ caller reuses this direct buffer.
        while (buffer.hasRemaining() && source.read(buffer) > 0) {
            check(!cancelled) { "Cancelled" }
        }
        buffer.position()
    }
}
