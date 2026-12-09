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
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Zero-jank, cached HSE blueprint & safety-radar ambient backdrop.
 * Pre-computes architectural safety grid lines, emerald radar rings, and geometric shield accents
 * inside drawWithCache so Login & Biometric Lock screens render at 0% idle CPU.
 */
@Composable
fun HseAmbientBackground(
    modifier: Modifier = Modifier,
    darkVariant: Boolean = false,
    content: @Composable BoxScope.() -> Unit
) {
    val bgBrush = remember(darkVariant) {
        Brush.verticalGradient(
            if (darkVariant) {
                listOf(Color(0xFF062E22), Color(0xFF0B4A35), Color(0xFF07241B))
            } else {
                listOf(Color(0xFFEAF7F1), Color(0xFFF6FBF8), Color(0xFFE6F3EE))
            }
        )
    }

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
                    Color(0xFF34D399).copy(alpha = 0.08f)
                } else {
                    Color(0xFF0B5D41).copy(alpha = 0.06f)
                }
                val radarCenter = Offset(w * 0.5f, h * 0.24f)
                val maxRadius = minOf(w, h) * 0.52f
                val ringBaseColor = if (darkVariant) Color(0xFF34D399) else Color(0xFF0B6E4F)
                val ringStroke = Stroke(width = 2.dp.toPx())

                val amberColor = Color(0xFFEA580C).copy(alpha = if (darkVariant) 0.16f else 0.09f)
                val amberCenter = Offset(w * 0.88f, h * 0.82f)
                val amberRadius = (w * 0.42f).coerceAtLeast(1f)
                val amberBrush = Brush.radialGradient(
                    colors = listOf(amberColor, Color.Transparent),
                    center = amberCenter,
                    radius = amberRadius
                )

                val chevronColor = if (darkVariant) {
                    Color(0xFF6EE7B7).copy(alpha = 0.15f)
                } else {
                    Color(0xFF0B5D41).copy(alpha = 0.09f)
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
                    drawCircle(brush = amberBrush, radius = amberRadius, center = amberCenter)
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
 * with industrial hard-hat silhouette and emerald/amber compliance checkmark.
 * Contains zero tenant/company-specific details so it is 100% universal pre-login.
 */
@Composable
fun SentinelBrandEmblem(
    size: Dp = 84.dp,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height

        // Outer shield silhouette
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
                colors = listOf(Color(0xFF0A6847), Color(0xFF064E3B)),
                start = Offset(0f, 0f),
                end = Offset(w, h)
            )
        )

        drawPath(
            path = shieldPath,
            color = Color(0xFFA7F3D0).copy(alpha = 0.65f),
            style = Stroke(width = w * 0.03f, join = StrokeJoin.Round)
        )

        // Inner safety hard-hat dome
        val hatPath = Path().apply {
            moveTo(w * 0.28f, h * 0.47f)
            cubicTo(w * 0.28f, h * 0.28f, w * 0.72f, h * 0.28f, w * 0.72f, h * 0.47f)
            close()
        }
        drawPath(path = hatPath, color = Color(0xFFF97316))

        // Hard-hat central ridge
        drawRoundRect(
            color = Color(0xFFFFEDD5),
            topLeft = Offset(w * 0.46f, h * 0.29f),
            size = Size(w * 0.08f, h * 0.16f),
            cornerRadius = CornerRadius(w * 0.03f, w * 0.03f)
        )

        // Hard-hat brim
        drawRoundRect(
            color = Color(0xFFFB923C),
            topLeft = Offset(w * 0.23f, h * 0.46f),
            size = Size(w * 0.54f, h * 0.065f),
            cornerRadius = CornerRadius(w * 0.035f, w * 0.035f)
        )

        // Precision zero-harm checkmark below brim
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
