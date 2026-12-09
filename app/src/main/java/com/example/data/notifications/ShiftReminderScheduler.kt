package com.example.data.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.example.R
import com.example.ui.shortcuts.SentinelDeepLink
import java.util.Calendar
import java.util.concurrent.TimeUnit

private const val REMINDER_PREFS = "sentinel_shift_reminder_prefs"
private const val KEY_ENABLED = "shift_reminders_enabled"
private const val KEY_SHIFT_HOURS_ONLY = "shift_reminders_shift_only"
private const val KEY_ROTATION_INDEX = "shift_reminder_rotation_index"
private const val UNIQUE_WORK_NAME = "sentinel_ehs_3hr_shift_reminders"
private const val REMINDER_CHANNEL_ID = "sentinel_safe_shift_reminders"
private const val REMINDER_CHANNEL_NAME = "3-Hour EHS Shift Reminders"
private const val REMINDER_NOTIFICATION_ID = 4103

private data class ShiftReminderTemplate(
    val routeName: String,
    val targetTab: Int,
    val title: String,
    val body: String,
    val ctaLabel: String
)

private val SHIFT_REMINDER_ROTATION = listOf(
    ShiftReminderTemplate(
        routeName = "OBSERVATIONS",
        targetTab = -1,
        title = "3-Hour Safety Check · Log Observations",
        body = "Spotted any unsafe act or unsafe condition on site? Upload a quick photo and close open observations to keep Zero Harm.",
        ctaLabel = "Log Observation"
    ),
    ShiftReminderTemplate(
        routeName = "GOOD_PRACTICES",
        targetTab = -1,
        title = "3-Hour Safety Check · Share Good Practices",
        body = "Recognize great housekeeping, cleanroom discipline, or PPE compliance on site—upload a Good Practice photo now.",
        ctaLabel = "Add Good Practice"
    ),
    ShiftReminderTemplate(
        routeName = "PERMITS_TBT_CHECKLIST",
        targetTab = 1,
        title = "3-Hour Safety Check · Verify Work Permits",
        body = "Check active Hot Work, Height, and Electrical permits and update today's Toolbox Talk & inspection checklist records.",
        ctaLabel = "Open Permits"
    )
)

class ShiftReminderWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        if (!ShiftReminderManager.isEnabled(applicationContext)) {
            return Result.success()
        }
        if (ShiftReminderManager.isShiftHoursOnly(applicationContext)) {
            val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
            if (hour < 8 || hour >= 20) {
                return Result.success()
            }
        }
        ShiftReminderManager.postNextShiftReminder(applicationContext)
        return Result.success()
    }
}

object ShiftReminderManager {

    fun isEnabled(context: Context): Boolean {
        val prefs = context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE)
        return prefs.getBoolean(KEY_ENABLED, true)
    }

    fun setEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_ENABLED, enabled)
            .apply()
        if (enabled) {
            schedulePeriodicWork(context)
        } else {
            WorkManager.getInstance(context).cancelUniqueWork(UNIQUE_WORK_NAME)
        }
    }

    fun isShiftHoursOnly(context: Context): Boolean {
        val prefs = context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE)
        return prefs.getBoolean(KEY_SHIFT_HOURS_ONLY, true)
    }

    fun setShiftHoursOnly(context: Context, shiftOnly: Boolean) {
        context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_SHIFT_HOURS_ONLY, shiftOnly)
            .apply()
    }

    fun ensureScheduledIfEnabled(context: Context) {
        ensureReminderChannel(context)
        if (isEnabled(context)) {
            schedulePeriodicWork(context)
        }
    }

    private fun schedulePeriodicWork(context: Context) {
        val request = PeriodicWorkRequestBuilder<ShiftReminderWorker>(
            repeatInterval = 3,
            repeatIntervalTimeUnit = TimeUnit.HOURS
        )
            .setInitialDelay(3, TimeUnit.HOURS)
            .build()

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            UNIQUE_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            request
        )
    }

    fun ensureReminderChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                REMINDER_CHANNEL_ID,
                REMINDER_CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Every-3-hours field safety reminders to upload Observations, Good Practices, and Work Permits."
            }
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(channel)
        }
    }

    fun postNextShiftReminder(context: Context): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return false
        }
        ensureReminderChannel(context)

        val prefs = context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE)
        val idx = prefs.getInt(KEY_ROTATION_INDEX, 0) % SHIFT_REMINDER_ROTATION.size
        prefs.edit().putInt(KEY_ROTATION_INDEX, (idx + 1) % SHIFT_REMINDER_ROTATION.size).apply()

        val template = SHIFT_REMINDER_ROTATION[idx]

        val mainIntent = SentinelDeepLink.buildIntent(
            context = context,
            routeName = template.routeName,
            targetTab = template.targetTab,
            openCreateDialog = true
        )
        val contentPending = PendingIntent.getActivity(
            context,
            4100 + idx,
            mainIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val obsPending = PendingIntent.getActivity(
            context,
            4201,
            SentinelDeepLink.buildIntent(context, "OBSERVATIONS", openCreateDialog = true),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val gpPending = PendingIntent.getActivity(
            context,
            4202,
            SentinelDeepLink.buildIntent(context, "GOOD_PRACTICES", openCreateDialog = true),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val permitPending = PendingIntent.getActivity(
            context,
            4203,
            SentinelDeepLink.buildIntent(context, "PERMITS_TBT_CHECKLIST", targetTab = 1, openCreateDialog = true),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, REMINDER_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(template.title)
            .setContentText(template.body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(template.body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setContentIntent(contentPending)
            .setAutoCancel(true)
            .addAction(0, "Observation", obsPending)
            .addAction(0, "Good Practice", gpPending)
            .addAction(0, "Permits", permitPending)
            .build()

        return runCatching {
            NotificationManagerCompat.from(context).notify(REMINDER_NOTIFICATION_ID, notification)
            true
        }.getOrDefault(false)
    }
}
