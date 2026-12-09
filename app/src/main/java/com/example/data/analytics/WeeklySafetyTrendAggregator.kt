package com.example.data.analytics

import com.example.data.dailyops.DailyManpowerRow
import com.example.data.dailyops.DailyPermitLog
import com.example.data.incidents.CapaRecord
import com.example.data.incidents.FirstAidRecord
import com.example.data.incidents.NearMissRecord
import com.example.data.model.EhsObservation
import com.example.data.model.ObservationStatus
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import kotlin.math.roundToLong

enum class TrendKpiTab(val label: String) {
    OBSERVATIONS("Obs"),
    MAN_HOURS("Man-Hours"),
    INCIDENTS("Incidents"),
    PERMITS("Permits")
}

data class WeeklyKpiBucket(
    val weekStartIso: String,
    val axisLabel: String,
    val rangeLabel: String,
    val obsLogged: Int = 0,
    val obsClosed: Int = 0,
    val manHours: Long = 0L,
    val nearMissCount: Int = 0,
    val capaCount: Int = 0,
    val firstAidCount: Int = 0,
    val dailyPermitsCount: Int = 0,
    val tbtChecklistCount: Int = 0
) {
    val totalIncidents: Int get() = nearMissCount + capaCount + firstAidCount
    val totalPermitActivity: Int get() = dailyPermitsCount + tbtChecklistCount
}

data class WeeklyTrendSourceData(
    val observations: List<EhsObservation> = emptyList(),
    val manpowerRows: List<DailyManpowerRow> = emptyList(),
    val dailyPermitLogs: List<DailyPermitLog> = emptyList(),
    val permitRecordDates: List<String> = emptyList(),
    val tbtAndChecklistDates: List<String> = emptyList(),
    val nearMisses: List<NearMissRecord> = emptyList(),
    val capas: List<CapaRecord> = emptyList(),
    val firstAids: List<FirstAidRecord> = emptyList()
)

object WeeklySafetyTrendAggregator {

    private val utcTz: TimeZone = TimeZone.getTimeZone("UTC")

    private fun isoFormat(): SimpleDateFormat = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
        timeZone = utcTz
        isLenient = false
    }

    private fun shortDayMonthFormat(): SimpleDateFormat = SimpleDateFormat("dd MMM", Locale.US).apply {
        timeZone = utcTz
    }

    private fun dayOnlyFormat(): SimpleDateFormat = SimpleDateFormat("dd", Locale.US).apply {
        timeZone = utcTz
    }

    private fun parseIsoToUtcDayStartMillis(iso: String?): Long? {
        if (iso.isNullOrBlank()) return null
        val trimmed = iso.trim().take(10)
        return runCatching { isoFormat().parse(trimmed)?.time }.getOrNull()
    }

    /**
     * Normalizes any UTC epoch millisecond timestamp to Monday 00:00:00.000 UTC of its ISO week.
     */
    fun mondayStartOfWeekUtc(epochMillis: Long): Long {
        val cal = Calendar.getInstance(utcTz, Locale.US).apply {
            timeInMillis = epochMillis
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val dow = cal.get(Calendar.DAY_OF_WEEK) // Sun=1, Mon=2, ..., Sat=7
        val daysSinceMonday = (dow + 5) % 7
        cal.add(Calendar.DAY_OF_MONTH, -daysSinceMonday)
        return cal.timeInMillis
    }

    private const val ONE_DAY_MS = 24L * 60L * 60L * 1000L
    private const val ONE_WEEK_MS = 7L * ONE_DAY_MS

    fun buildWeeklyBuckets(
        source: WeeklyTrendSourceData,
        weeksCount: Int = 8,
        referenceMillis: Long = System.currentTimeMillis()
    ): List<WeeklyKpiBucket> {
        val safeWeeks = weeksCount.coerceIn(4, 16)
        val currentMonday = mondayStartOfWeekUtc(referenceMillis)
        val firstMonday = currentMonday - (safeWeeks - 1).toLong() * ONE_WEEK_MS

        val isoFmt = isoFormat()
        val shortFmt = shortDayMonthFormat()
        val dayFmt = dayOnlyFormat()

        val obsLogged = IntArray(safeWeeks)
        val obsClosed = IntArray(safeWeeks)
        val manHours = DoubleArray(safeWeeks)
        val nearMiss = IntArray(safeWeeks)
        val capa = IntArray(safeWeeks)
        val firstAid = IntArray(safeWeeks)
        val dailyPermits = IntArray(safeWeeks)
        val tbtChecklists = IntArray(safeWeeks)

        fun weekIndexForIso(iso: String?): Int? {
            val ms = parseIsoToUtcDayStartMillis(iso) ?: return null
            val mon = mondayStartOfWeekUtc(ms)
            if (mon < firstMonday || mon > currentMonday) return null
            val idx = ((mon - firstMonday) / ONE_WEEK_MS).toInt()
            return idx.takeIf { it in 0 until safeWeeks }
        }

        source.observations.forEach { obs ->
            weekIndexForIso(obs.observationDate)?.let { obsLogged[it]++ }
            if (obs.statusEnum == ObservationStatus.CLOSED) {
                val closeIso = obs.complianceDate.ifBlank { obs.observationDate }
                weekIndexForIso(closeIso)?.let { obsClosed[it]++ }
            }
        }

        source.manpowerRows.forEach { row ->
            weekIndexForIso(row.log.dateIso)?.let { idx ->
                val hrs = if (row.log.totalManHoursPerDay > 0.0) {
                    row.log.totalManHoursPerDay
                } else {
                    row.log.dayManHours + row.log.nightManHours
                }
                manHours[idx] += hrs.coerceAtLeast(0.0)
            }
        }

        source.nearMisses.forEach { nm ->
            weekIndexForIso(nm.date)?.let { nearMiss[it]++ }
        }
        source.capas.forEach { cp ->
            weekIndexForIso(cp.dateRaised)?.let { capa[it]++ }
        }
        source.firstAids.forEach { fa ->
            weekIndexForIso(fa.date)?.let { firstAid[it]++ }
        }

        source.dailyPermitLogs.forEach { dp ->
            weekIndexForIso(dp.dateIso)?.let { idx ->
                val count = if (dp.grandTotal > 0) dp.grandTotal else (dp.totalDayPermits + dp.totalNightPermits)
                dailyPermits[idx] += count.coerceAtLeast(0)
            }
        }
        source.permitRecordDates.forEach { dateIso ->
            weekIndexForIso(dateIso)?.let { dailyPermits[it]++ }
        }
        source.tbtAndChecklistDates.forEach { dateIso ->
            weekIndexForIso(dateIso)?.let { tbtChecklists[it]++ }
        }

        return List(safeWeeks) { idx ->
            val startMs = firstMonday + idx.toLong() * ONE_WEEK_MS
            val endMs = startMs + 6L * ONE_DAY_MS
            val startDate = java.util.Date(startMs)
            val endDate = java.util.Date(endMs)
            val startLabel = shortFmt.format(startDate)
            val endLabel = shortFmt.format(endDate)
            val rangeLabel = if (startLabel.takeLast(3) == endLabel.takeLast(3)) {
                "${dayFmt.format(startDate)}–$endLabel"
            } else {
                "$startLabel–$endLabel"
            }
            WeeklyKpiBucket(
                weekStartIso = isoFmt.format(startDate),
                axisLabel = startLabel,
                rangeLabel = rangeLabel,
                obsLogged = obsLogged[idx],
                obsClosed = obsClosed[idx],
                manHours = manHours[idx].roundToLong(),
                nearMissCount = nearMiss[idx],
                capaCount = capa[idx],
                firstAidCount = firstAid[idx],
                dailyPermitsCount = dailyPermits[idx],
                tbtChecklistCount = tbtChecklists[idx]
            )
        }
    }
}
