package com.fintrack.casal.ui.oliver

import android.graphics.Paint
import android.graphics.Typeface
import androidx.annotation.DrawableRes
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.fintrack.casal.R
import kotlin.math.min

data class HeadAnchor(val cx: Float, val top: Float, val width: Float, val tilt: Float)

/** Formas vetoriais (as mesmas de shared/oliverArt.ts). Cores em ARGB. */
sealed class ArtShape {
    data class PathShape(val d: String, val fill: Long?, val stroke: Long?, val strokeWidth: Float?, val opacity: Float?) : ArtShape()
    data class CircleShape(val cx: Float, val cy: Float, val r: Float, val fill: Long?, val stroke: Long?, val strokeWidth: Float?) : ArtShape()
    data class EllipseShape(val cx: Float, val cy: Float, val rx: Float, val ry: Float, val fill: Long?, val stroke: Long?, val strokeWidth: Float?, val rotate: Float?) : ArtShape()
    data class RectShape(val x: Float, val y: Float, val width: Float, val height: Float, val rx: Float, val fill: Long?, val stroke: Long?, val strokeWidth: Float?) : ArtShape()
    data class TextShape(val x: Float, val y: Float, val text: String, val fill: Long?, val fontSize: Float, val bold: Boolean) : ArtShape()
}

val MOOD_LABEL = mapOf(
    "joy" to "Alegre",
    "calm_proud" to "Tranquilo",
    "curious" to "Curioso",
    "sad" to "Preocupado",
    "angry" to "Bravo",
    "celebrate" to "Comemorando",
)

val OUTFIT_LABEL = linkedMapOf(
    "none" to "Sem fantasia",
    "christmas" to "Natal",
    "newyear" to "Ano Novo",
    "carnival" to "Carnaval",
    "easter" to "Páscoa",
    "valentines" to "Dia dos Namorados",
    "saojoao" to "São João",
    "halloween" to "Halloween",
    "anniversary" to "Aniversário do casal",
)

@DrawableRes
fun stickerRes(id: String): Int = when (id) {
    "joy" -> R.drawable.oliver_joy
    "sad" -> R.drawable.oliver_sad
    "angry" -> R.drawable.oliver_angry
    "celebrate" -> R.drawable.oliver_celebrate
    else -> R.drawable.oliver_calm
}

/** Adesivo completo de cada festividade (galeria e banner das datas especiais). */
@DrawableRes
fun festiveRes(outfit: String): Int? = when (outfit) {
    "christmas" -> R.drawable.oliver_christmas
    "carnival" -> R.drawable.oliver_carnival
    "saojoao" -> R.drawable.oliver_saojoao
    "valentines", "anniversary" -> R.drawable.oliver_love
    "halloween" -> R.drawable.oliver_halloween
    "newyear" -> R.drawable.oliver_newyear
    "easter" -> R.drawable.oliver_easter
    else -> null
}

/** Mesma caixa de visualização do site: viewBox="-30 -90 572 602". */
private const val VB_X = -30f
private const val VB_Y = -90f
private const val VB_W = 572f
private const val VB_H = 602f

/**
 * Oliver: o adesivo da emoção e, por cima da cabeça, o acessório da época,
 * desenhado em vetor com as mesmas medidas do site.
 */
@Composable
fun OliverAvatar(mood: String, outfit: String, size: Dp = 120.dp, modifier: Modifier = Modifier) {
    val sticker = OliverArt.stickerForMood[mood] ?: "calm"
    val image = ImageBitmap.imageResource(stickerRes(sticker))
    val anchor = OliverArt.headAnchor[sticker] ?: HeadAnchor(240f, 60f, 260f, 0f)
    val shapes = if (outfit == "none") emptyList() else OliverArt.outfitShapes[outfit].orEmpty()
    val extra = OliverArt.moodExtra[mood].orEmpty()
    val paths = remember(outfit, mood) {
        (shapes + extra).filterIsInstance<ArtShape.PathShape>().associate { it.d to PathParser().parsePathString(it.d).toPath() }
    }
    Canvas(modifier.size(size).semantics { contentDescription = "Oliver ${MOOD_LABEL[mood] ?: ""}" }) {
        val s = min(this.size.width / VB_W, this.size.height / VB_H)
        withTransform({
            scale(s, s, pivot = Offset.Zero)
            translate(-VB_X, -VB_Y)
        }) {
            drawImage(image, dstOffset = IntOffset.Zero, dstSize = IntSize(512, 512), filterQuality = FilterQuality.High)
            withTransform({
                translate(anchor.cx, anchor.top)
                rotate(anchor.tilt, pivot = Offset.Zero)
                scale(anchor.width / 100f, anchor.width / 100f, pivot = Offset.Zero)
            }) {
                shapes.forEach { drawArt(it, paths) }
            }
            extra.forEach { drawArt(it, paths) }
        }
    }
}

private fun color(argb: Long?, alpha: Float = 1f): Color? = argb?.let { Color(it).copy(alpha = alpha) }

private fun DrawScope.drawArt(shape: ArtShape, paths: Map<String, Path>) {
    when (shape) {
        is ArtShape.PathShape -> {
            val path = paths[shape.d] ?: return
            val a = shape.opacity ?: 1f
            color(shape.fill, a)?.let { drawPath(path, it) }
            color(shape.stroke)?.let { drawPath(path, it, style = roundStroke(shape.strokeWidth)) }
        }
        is ArtShape.CircleShape -> {
            val c = Offset(shape.cx, shape.cy)
            color(shape.fill)?.let { drawCircle(it, shape.r, c) }
            color(shape.stroke)?.let { drawCircle(it, shape.r, c, style = roundStroke(shape.strokeWidth)) }
        }
        is ArtShape.EllipseShape -> withTransform({ rotate(shape.rotate ?: 0f, pivot = Offset(shape.cx, shape.cy)) }) {
            val tl = Offset(shape.cx - shape.rx, shape.cy - shape.ry)
            val sz = Size(shape.rx * 2, shape.ry * 2)
            color(shape.fill)?.let { drawOval(it, tl, sz) }
            color(shape.stroke)?.let { drawOval(it, tl, sz, style = roundStroke(shape.strokeWidth)) }
        }
        is ArtShape.RectShape -> {
            val tl = Offset(shape.x, shape.y)
            val sz = Size(shape.width, shape.height)
            val r = CornerRadius(shape.rx, shape.rx)
            color(shape.fill)?.let { drawRoundRect(it, tl, sz, r) }
            color(shape.stroke)?.let { drawRoundRect(it, tl, sz, r, style = roundStroke(shape.strokeWidth)) }
        }
        is ArtShape.TextShape -> {
            val paint = Paint().apply {
                isAntiAlias = true
                textAlign = Paint.Align.CENTER
                textSize = shape.fontSize
                typeface = if (shape.bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
                this.color = (shape.fill ?: 0xFF000000).toInt()
            }
            drawContext.canvas.nativeCanvas.drawText(shape.text, shape.x, shape.y, paint)
        }
    }
}

private fun roundStroke(width: Float?) = Stroke(width = width ?: 2f, cap = StrokeCap.Round, join = StrokeJoin.Round)
