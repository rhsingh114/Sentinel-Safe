package com.example.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.ui.theme.SentinelColors
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Zero-jank, cached HSE blueprint & safety-radar ambient backdrop.
 * Dynamically adapts to the active EhsThemePreset so every launch greets the user with fresh EHS colors.
 */
@Composable
fun HseAmbientBackground(
    modifier: Modifier = Modifier,
    darkVariant: Boolean = false,
    content: @Composable BoxScope.() -> Unit
) {
    val colors = SentinelColors.current
    val bgBrush = remember(
        darkVariant,
        colors.ambientTop,
        colors.ambientMid,
        colors.ambientBottom,
        colors.darkAmbientTop,
        colors.darkAmbientMid,
        colors.darkAmbientBottom
    ) {
        Brush.verticalGradient(
            if (darkVariant) {
                listOf(colors.darkAmbientTop, colors.darkAmbientMid, colors.darkAmbientBottom)
            } else {
                listOf(colors.ambientTop, colors.ambientMid, colors.ambientBottom)
            }
        )
    }

    val themePrimary = colors.emeraldHeader
    val themeAccent = colors.emeraldAccent
    val themeSecondary = colors.safetyOrange
    val darkGlow = colors.darkGlowAccent

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(bgBrush)
            .drawWithCache {
                val w = size.width
                val h = size.height
                val gridStep = 44.dp.toPx()
                val gridStroke = 1.dp.toPx()
                val gridColor = if (darkVariant) {
                    darkGlow.copy(alpha = 0.08f)
                } else {
                    themePrimary.copy(alpha = 0.06f)
                }
                val radarCenter = Offset(w * 0.5f, h * 0.24f)
                val maxRadius = minOf(w, h) * 0.52f
                val ringBaseColor = if (darkVariant) darkGlow else themeAccent
                val ringStroke = Stroke(width = 2.dp.toPx())

                val secondaryGlow = themeSecondary.copy(alpha = if (darkVariant) 0.16f else 0.09f)
                val secondaryCenter = Offset(w * 0.88f, h * 0.82f)
                val secondaryRadius = (w * 0.42f).coerceAtLeast(1f)
                val secondaryBrush = Brush.radialGradient(
                    colors = listOf(secondaryGlow, Color.Transparent),
                    center = secondaryCenter,
                    radius = secondaryRadius
                )

                val chevronColor = if (darkVariant) {
                    darkGlow.copy(alpha = 0.16f)
                } else {
                    themePrimary.copy(alpha = 0.09f)
                }
                val chevronBaseX = w * 0.14f
                val chevronBaseY = h * 0.78f
                val chSize = 26.dp.toPx()
                val chevronPath = Path().apply {
                    for (step in 0..2) {
                        val dy = step * 14.dp.toPx()
                        moveTo(chevronBaseX - chSize * 0.5f, chevronBaseY + dy)
                        lineTo(chevronBaseX, chevronBaseY - chSize * 0.35f + dy)
                        lineTo(chevronBaseX + chSize * 0.5f, chevronBaseY + dy)
                    }
                }
                val chevronStroke = Stroke(width = 2.5.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)

                val hexCenter = Offset(w * 0.84f, h * 0.16f)
                val hexR = 28.dp.toPx()
                val hexPath = Path().apply {
                    for (i in 0..5) {
                        val angle = (PI / 3.0 * i - PI / 6.0)
                        val px = hexCenter.x + (hexR * cos(angle)).toFloat()
                        val py = hexCenter.y + (hexR * sin(angle)).toFloat()
                        if (i == 0) moveTo(px, py) else lineTo(px, py)
                    }
                    close()
                }
                val hexStroke = Stroke(width = 2.dp.toPx(), join = StrokeJoin.Round)

                onDrawBehind {
                    var x = 0f
                    while (x < w) {
                        drawLine(gridColor, Offset(x, 0f), Offset(x, h), strokeWidth = gridStroke)
                        x += gridStep
                    }
                    var y = 0f
                    while (y < h) {
                        drawLine(gridColor, Offset(0f, y), Offset(w, y), strokeWidth = gridStroke)
                        y += gridStep
                    }
                    for (i in 0..2) {
                        val localProgress = (0.2f + i / 3f) % 1f
                        val radius = maxRadius * (0.18f + 0.82f * localProgress)
                        val alpha = (1f - localProgress) * (if (darkVariant) 0.22f else 0.14f)
                        drawCircle(
                            color = ringBaseColor.copy(alpha = alpha),
                            radius = radius,
                            center = radarCenter,
                            style = ringStroke
                        )
                    }
                    drawCircle(brush = secondaryBrush, radius = secondaryRadius, center = secondaryCenter)
                    drawPath(path = chevronPath, color = chevronColor, style = chevronStroke)
                    drawPath(path = hexPath, color = chevronColor, style = hexStroke)
                }
            }
    ) {
        content()
    }
}

/**
 * Universal brand emblem for Sentinel Safe: precision vector safety shield
 * with industrial hard-hat silhouette and compliance checkmark, tinted by the active EHS theme.
 */
@Composable
fun SentinelBrandEmblem(
    size: Dp = 84.dp,
    modifier: Modifier = Modifier
) {
    val colors = SentinelColors.current
    val shieldLight = colors.emeraldAccent
    val shieldDark = colors.emeraldHeader
    val shieldRim = colors.darkGlowAccent

    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height

        val shieldPath = Path().apply {
            moveTo(w * 0.50f, h * 0.04f)
            lineTo(w * 0.88f, h * 0.17f)
            lineTo(w * 0.88f, h * 0.49f)
            cubicTo(w * 0.88f, h * 0.75f, w * 0.67f, h * 0.90f, w * 0.50f, h * 0.96f)
            cubicTo(w * 0.33f, h * 0.90f, w * 0.12f, h * 0.75f, w * 0.12f, h * 0.49f)
            lineTo(w * 0.12f, h * 0.17f)
            close()
        }

        drawPath(
            path = shieldPath,
            brush = Brush.linearGradient(
                colors = listOf(shieldLight, shieldDark),
                start = Offset(0f, 0f),
                end = Offset(w, h)
            )
        )

        drawPath(
            path = shieldPath,
            color = shieldRim.copy(alpha = 0.65f),
            style = Stroke(width = w * 0.03f, join = StrokeJoin.Round)
        )

        val hatPath = Path().apply {
            moveTo(w * 0.28f, h * 0.47f)
            cubicTo(w * 0.28f, h * 0.28f, w * 0.72f, h * 0.28f, w * 0.72f, h * 0.47f)
            close()
        }
        drawPath(path = hatPath, color = Color(0xFFF97316))

        drawRoundRect(
            color = Color(0xFFFFEDD5),
            topLeft = Offset(w * 0.46f, h * 0.29f),
            size = Size(w * 0.08f, h * 0.16f),
            cornerRadius = CornerRadius(w * 0.03f, w * 0.03f)
        )

        drawRoundRect(
            color = Color(0xFFFB923C),
            topLeft = Offset(w * 0.23f, h * 0.46f),
            size = Size(w * 0.54f, h * 0.065f),
            cornerRadius = CornerRadius(w * 0.035f, w * 0.035f)
        )

        val checkPath = Path().apply {
            moveTo(w * 0.34f, h * 0.66f)
            lineTo(w * 0.46f, h * 0.77f)
            lineTo(w * 0.68f, h * 0.57f)
        }
        drawPath(
            path = checkPath,
            color = Color.White,
            style = Stroke(
                width = w * 0.07f,
                cap = StrokeCap.Round,
                join = StrokeJoin.Round
            )
        )
    }
}
