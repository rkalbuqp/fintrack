package com.fintrack.casal.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.data.CategorySlice
import com.fintrack.casal.data.DailyFlowPoint
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.formatPercent
import com.fintrack.casal.ui.theme.Pastel
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

/** Rosca pastel das despesas por categoria. Toque numa fatia ou na legenda para destacar. */
@Composable
fun Donut(data: List<CategorySlice>) {
    var active by remember(data) { mutableStateOf<Int?>(null) }
    val total = data.sumOf { it.value }
    val colors = data.map { Categories.pastelFor(it.color) }
    val shown = active?.let { data.getOrNull(it) }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(168.dp), contentAlignment = Alignment.Center) {
            Canvas(
                Modifier.size(168.dp).pointerInput(data) {
                    detectTapGestures { p ->
                        val c = Offset(size.width / 2f, size.height / 2f)
                        val dist = hypot(p.x - c.x, p.y - c.y)
                        if (dist < size.width * 0.28f || dist > size.width * 0.5f) {
                            active = null
                            return@detectTapGestures
                        }
                        // Ângulo a partir do topo, no sentido horário (0..360).
                        var deg = Math.toDegrees(atan2((p.x - c.x).toDouble(), (c.y - p.y).toDouble())).toFloat()
                        if (deg < 0) deg += 360f
                        var acc = 0f
                        val hit = data.indexOfFirst { s ->
                            acc += (s.value / total * 360).toFloat()
                            deg <= acc
                        }
                        active = if (hit == active) null else hit.takeIf { it >= 0 }
                    }
                },
            ) {
                val stroke = size.width * 0.17f
                val gap = if (data.size > 1) 1.6f else 0f
                var start = -90f
                data.forEachIndexed { i, s ->
                    val sweep = (s.value / total * 360).toFloat()
                    val w = if (active == i) stroke * 1.18f else stroke
                    val inset = stroke / 2 + (stroke * 0.09f)
                    drawArc(
                        color = colors[i],
                        startAngle = start + gap / 2,
                        sweepAngle = max(0.5f, sweep - gap),
                        useCenter = false,
                        topLeft = Offset(inset, inset),
                        size = Size(size.width - inset * 2, size.height - inset * 2),
                        style = Stroke(width = w),
                    )
                    start += sweep
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(shown?.name ?: "Total", fontSize = 11.sp, color = Pastel.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(formatBRL(shown?.value ?: total), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Pastel.Ink)
            }
        }
        Column(Modifier.padding(start = 14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            data.take(7).forEachIndexed { i, s ->
                Row(
                    Modifier.fillMaxWidth().clickable { active = if (active == i) null else i },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(12.dp).background(colors[i], RoundedCornerShape(3.dp)))
                    Text(
                        s.name,
                        Modifier.weight(1f).padding(start = 8.dp),
                        fontSize = 12.sp,
                        color = if (active == i) Pastel.Ink else Pastel.Muted,
                        fontWeight = if (active == i) FontWeight.SemiBold else FontWeight.Normal,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(formatPercent(s.share), fontSize = 12.sp, color = Pastel.Ink)
                }
            }
        }
    }
}

/** Barras do mês: entradas × saídas por dia. Toque num dia para ver os valores. */
@Composable
fun FlowBars(data: List<DailyFlowPoint>) {
    var selected by remember(data) { mutableStateOf<Int?>(null) }
    val maxValue = max(1.0, data.maxOfOrNull { max(it.income, it.expense) } ?: 1.0)
    Column {
        Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Legend(Pastel.IncomeSoft, "Entradas")
            Legend(Pastel.ExpenseSoft, "Saídas")
            Text("máx. ${formatBRL(maxValue)}", Modifier.weight(1f), fontSize = 11.sp, color = Pastel.Muted, textAlign = androidx.compose.ui.text.style.TextAlign.End)
        }
        Canvas(
            Modifier.fillMaxWidth().height(150.dp).pointerInput(data) {
                detectTapGestures { p ->
                    val band = size.width / max(1, data.size).toFloat()
                    val i = (p.x / band).toInt().coerceIn(0, data.size - 1)
                    selected = if (selected == i) null else i
                }
            },
        ) {
            val band = size.width / max(1, data.size)
            val bar = min(7.dp.toPx(), max(2f, band / 2 - 1))
            val h = size.height
            fun y(v: Double) = h - (v / maxValue).toFloat() * (h - 12f)
            drawLine(Pastel.Line, Offset(0f, h - 0.5f), Offset(size.width, h - 0.5f), strokeWidth = 1f)
            data.forEachIndexed { i, d ->
                val x = band * i + band / 2
                if (selected == i) drawRect(Color.Black.copy(alpha = 0.04f), Offset(band * i, 0f), Size(band, h))
                if (d.income > 0) {
                    val top = y(d.income)
                    drawRoundRect(Pastel.IncomeSoft, Offset(x - bar - 0.5f, top), Size(bar, h - top), CornerRadius(3f, 3f))
                }
                if (d.expense > 0) {
                    val top = y(d.expense)
                    drawRoundRect(Pastel.ExpenseSoft, Offset(x + 0.5f, top), Size(bar, h - top), CornerRadius(3f, 3f))
                }
            }
        }
        val s = selected?.let { data.getOrNull(it) }
        Text(
            if (s != null) "Dia ${s.label}: entradas ${formatBRL(s.income)} · saídas ${formatBRL(s.expense)}" else "Toque num dia para ver os valores.",
            Modifier.padding(top = 8.dp),
            fontSize = 12.sp,
            color = Pastel.Muted,
        )
    }
}

@Composable
private fun Legend(color: Color, label: String) {
    Row(Modifier.padding(end = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(10.dp).background(color, RoundedCornerShape(3.dp)))
        Text(label, Modifier.padding(start = 6.dp), fontSize = 12.sp, color = Pastel.Muted)
    }
}

