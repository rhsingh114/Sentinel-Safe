package com.example.data.export

import android.content.Context
import android.content.Intent
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

data class ParsedFirebaseWebConfig(
    val apiKey: String,
    val authDomain: String,
    val projectId: String,
    val storageBucket: String? = null,
    val messagingSenderId: String? = null,
    val appId: String? = null,
    val measurementId: String? = null
) {
    fun toFirebaseConfigJs(): String {
        val json = JSONObject().apply {
            put("apiKey", apiKey)
            put("authDomain", authDomain)
            put("projectId", projectId)
            storageBucket?.takeIf { it.isNotBlank() }?.let { put("storageBucket", it) }
            messagingSenderId?.takeIf { it.isNotBlank() }?.let { put("messagingSenderId", it) }
            appId?.takeIf { it.isNotBlank() }?.let { put("appId", it) }
            measurementId?.takeIf { it.isNotBlank() }?.let { put("measurementId", it) }
        }
        return "// Sentinel Safe PC Web Portal — Pre-Configured for Netlify Drag & Drop\n" +
            "window.SENTINEL_FIREBASE_CONFIG = ${json.toString(2)};\n"
    }
}

object PcPortalZipExporter {
    const val MIME_ZIP = "application/zip"
    const val ASSET_ROOT = "web-portal"
    const val FIREBASE_PROJECT_ID = "gen-lang-client-0924256818"
    const val FIREBASE_SETTINGS_URL =
        "https://console.firebase.google.com/project/$FIREBASE_PROJECT_ID/settings/general"
    const val FIREBASE_AUTH_DOMAINS_URL =
        "https://console.firebase.google.com/project/$FIREBASE_PROJECT_ID/authentication/settings"
    const val NETLIFY_DROP_URL = "https://app.netlify.com/drop"

    private val ALLOWED_KEYS = listOf(
        "apiKey",
        "authDomain",
        "projectId",
        "storageBucket",
        "messagingSenderId",
        "appId",
        "measurementId"
    )
    private val PROJECT_ID_REGEX = Regex("^[A-Za-z0-9-]+$")
    private val NO_WHITESPACE_REGEX = Regex("^\\S+$")

    /**
     * Accepts either standard JSON or the raw JavaScript snippet copied straight
     * from Firebase Console (`const firebaseConfig = { apiKey: "...", ... };`).
     */
    fun parseFirebaseWebConfig(rawInput: String): Result<ParsedFirebaseWebConfig> {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) {
            return Result.failure(IllegalArgumentException("Paste your Firebase Web App config snippet first."))
        }

        val extracted = mutableMapOf<String, String>()
        val jsonAttempt = runCatching { JSONObject(trimmed) }.getOrNull()
        if (jsonAttempt != null) {
            for (key in ALLOWED_KEYS) {
                val value = jsonAttempt.optString(key, "").trim()
                if (value.isNotEmpty()) extracted[key] = value
            }
        } else {
            val openIdx = trimmed.indexOf('{')
            val closeIdx = trimmed.lastIndexOf('}')
            val body = if (openIdx >= 0 && closeIdx > openIdx) {
                trimmed.substring(openIdx + 1, closeIdx)
            } else {
                trimmed
            }
            for (key in ALLOWED_KEYS) {
                val pattern = Regex("""["']?$key["']?\s*:\s*["']([^"']+)["']""")
                val match = pattern.find(body)
                val value = match?.groupValues?.getOrNull(1)?.trim().orEmpty()
                if (value.isNotEmpty()) extracted[key] = value
            }
        }

        val apiKey = extracted["apiKey"].orEmpty()
        val projectId = extracted["projectId"].orEmpty()
        if (apiKey.isEmpty() || projectId.isEmpty()) {
            return Result.failure(
                IllegalArgumentException("Could not find apiKey and projectId. Copy the full firebaseConfig block from Firebase Console.")
            )
        }
        if (!NO_WHITESPACE_REGEX.matches(apiKey) || !PROJECT_ID_REGEX.matches(projectId)) {
            return Result.failure(
                IllegalArgumentException("Firebase config contains invalid characters in apiKey or projectId.")
            )
        }

        val authDomain = extracted["authDomain"]?.takeIf { it.isNotBlank() }
            ?: "$projectId.firebaseapp.com"

        return Result.success(
            ParsedFirebaseWebConfig(
                apiKey = apiKey,
                authDomain = authDomain,
                projectId = projectId,
                storageBucket = extracted["storageBucket"],
                messagingSenderId = extracted["messagingSenderId"],
                appId = extracted["appId"],
                measurementId = extracted["measurementId"]
            )
        )
    }

    /**
     * Packages the bundled PC Web Portal assets into a single Netlify-ready ZIP file
     * (injecting [parsedConfig] into firebase-config.js when provided) and opens the
     * Android Share Sheet via FileProvider (zero storage permissions required).
     */
    suspend fun exportAndShareWebsiteZip(
        context: Context,
        parsedConfig: ParsedFirebaseWebConfig?
    ): Result<String> {
        val zipResult = withContext(Dispatchers.IO) {
            runCatching {
                val outDir = File(context.cacheDir, "exports").apply { mkdirs() }
                val fileName = "SentinelSafe_PC_Website.zip"
                val destFile = File(outDir, fileName)
                if (destFile.exists()) destFile.delete()

                var fileCount = 0
                ZipOutputStream(BufferedOutputStream(FileOutputStream(destFile))).use { zos ->
                    fileCount = addAssetTreeToZip(
                        context = context,
                        assetPath = ASSET_ROOT,
                        zipPrefix = "",
                        zos = zos,
                        parsedConfig = parsedConfig
                    )
                }
                if (fileCount == 0) {
                    throw IllegalStateException("Bundled PC Web Portal files were not found in app assets.")
                }
                destFile
            }
        }

        val zipFile = zipResult.getOrElse { return Result.failure(it) }
        return runCatching {
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                zipFile
            )
            val configNote = if (parsedConfig != null) {
                "Pre-configured for Firebase project ${parsedConfig.projectId}. Drag and drop this ZIP onto https://app.netlify.com/drop for your instant live Sentinel Safe PC link!"
            } else {
                "Drag and drop this ZIP onto https://app.netlify.com/drop to launch Sentinel Safe on your PC browser."
            }
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = MIME_ZIP
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, "Sentinel Safe PC Website Package (Drag & Drop to Netlify)")
                putExtra(Intent.EXTRA_TEXT, configNote)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(sendIntent, "Send Sentinel Safe PC Website ZIP")
                .apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
            context.startActivity(chooser)
            zipFile.name
        }
    }

    private fun addAssetTreeToZip(
        context: Context,
        assetPath: String,
        zipPrefix: String,
        zos: ZipOutputStream,
        parsedConfig: ParsedFirebaseWebConfig?
    ): Int {
        val children = context.assets.list(assetPath) ?: emptyArray()
        var count = 0
        for (name in children) {
            val childAssetPath = "$assetPath/$name"
            val entryName = if (zipPrefix.isEmpty()) name else "$zipPrefix/$name"
            val subChildren = context.assets.list(childAssetPath)
            if (!subChildren.isNullOrEmpty()) {
                count += addAssetTreeToZip(
                    context = context,
                    assetPath = childAssetPath,
                    zipPrefix = entryName,
                    zos = zos,
                    parsedConfig = parsedConfig
                )
            } else {
                zos.putNextEntry(ZipEntry(entryName))
                if (entryName == "firebase-config.js" && parsedConfig != null) {
                    zos.write(parsedConfig.toFirebaseConfigJs().toByteArray(Charsets.UTF_8))
                } else {
                    context.assets.open(childAssetPath).use { input ->
                        input.copyTo(zos)
                    }
                }
                zos.closeEntry()
                count++
            }
        }
        return count
    }
}
