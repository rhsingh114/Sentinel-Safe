package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Immutable
data class EhsExtendedColors(
    val emeraldHeader: Color = ForestEmeraldDark,
    val emeraldAccent: Color = ForestEmerald,
    val emeraldSoft: Color = ForestEmeraldSoft,
    val safetyOrange: Color = SafetyOrange,
    val safetyOrangeSoft: Color = SafetyOrangeSoft,
    val cardBorder: Color = StoneBorder,
    val mutedSurface: Color = IvoryMuted,
    val closedGreen: Color = StatusGreen,
    val closedGreenSoft: Color = StatusGreenSoft,
    val wipAmber: Color = StatusAmber,
    val wipAmberSoft: Color = StatusAmberSoft,
    val openRed: Color = StatusRed,
    val openRedSoft: Color = StatusRedSoft,
    val infoBlue: Color = StatusBlue,
    val infoBlueSoft: Color = StatusBlueSoft
) {
    val danger: Color get() = openRed
    val dangerSoft: Color get() = openRedSoft
    val amberAccent: Color get() = wipAmber
    val amberSoft: Color get() = wipAmberSoft
}

val LocalEhsColors = staticCompositionLocalOf { EhsExtendedColors() }

private val SentinelLightColorScheme = lightColorScheme(
    primary = ForestEmeraldDark,
    onPrimary = Color.White,
    primaryContainer = ForestEmeraldSoft,
    onPrimaryContainer = ForestEmeraldDark,
    secondary = SafetyOrange,
    onSecondary = Color.White,
    secondaryContainer = SafetyOrangeSoft,
    onSecondaryContainer = SafetyOrangeDark,
    tertiary = ForestEmerald,
    onTertiary = Color.White,
    background = WarmIvory,
    onBackground = InkPrimary,
    surface = IvorySurface,
    onSurface = InkPrimary,
    surfaceVariant = IvoryMuted,
    onSurfaceVariant = InkSecondary,
    outline = StoneBorder,
    outlineVariant = Color(0xFFEDE8E0),
    error = StatusRed,
    onError = Color.White,
    errorContainer = StatusRedSoft,
    onErrorContainer = StatusRed
)

private val SentinelShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp)
)

@Composable
fun SentinelSafeTheme(content: @Composable () -> Unit) {
    CompositionLocalProvider(LocalEhsColors provides EhsExtendedColors()) {
        MaterialTheme(
            colorScheme = SentinelLightColorScheme,
            typography = Typography,
            shapes = SentinelShapes,
            content = content
        )
    }
}

object SentinelColors {
    val current: EhsExtendedColors
        @Composable
        get() = LocalEhsColors.current
}
