package com.fintrack.casal.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.data.CreditCard
import com.fintrack.casal.data.OliverState
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.ui.oliver.MOOD_LABEL
import com.fintrack.casal.ui.oliver.OliverAvatar
import com.fintrack.casal.ui.theme.Pastel
import kotlin.math.abs

/** Topo do Início: Oliver + balão com a leitura do histórico e as datas do casal. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OliverHero(oliver: OliverState) {
    val annual = oliver.occasion?.id == "wedding_annual"
    val tint = when {
        annual -> Pastel.Blush
        oliver.mood == "sad" || oliver.mood == "angry" -> Pastel.Lavender
        else -> Pastel.Peach
    }
    SoftCard(tint = tint) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            OliverAvatar(oliver.mood, oliver.outfit, size = if (annual) 132.dp else 112.dp)
            Column(Modifier.padding(start = 10.dp).weight(1f)) {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Badge(MOOD_LABEL[oliver.mood] ?: oliver.mood, Tone.Peach)
                    oliver.season?.let { Badge(it.label, Tone.Lavender) }
                    oliver.occasion?.let { Badge(if (it.id == "dating_monthly") "💕 Namoro" else "💍 Casamento", Tone.Rose) }
                }
                Text(
                    oliver.headline,
                    Modifier.padding(top = 4.dp),
                    fontSize = if (annual) 20.sp else 17.sp,
                    fontWeight = FontWeight.Bold,
                    color = Pastel.Ink,
                )
                if (oliver.message.isNotBlank()) Text(oliver.message, Modifier.padding(top = 2.dp), fontSize = 13.sp, color = Pastel.Ink.copy(alpha = 0.8f))
                val m = oliver.metrics
                Text(
                    "${m.monthsWithData} ${if (m.monthsWithData == 1) "mês" else "meses"} · sobra acumulada ${formatBRL(m.cumulative)}",
                    Modifier.padding(top = 4.dp),
                    fontSize = 11.sp,
                    color = Pastel.Muted,
                )
            }
        }
    }
}

@Composable
fun Kpi(label: String, tint: Color, hint: String, modifier: Modifier = Modifier, value: Double? = null, text: String? = null, signed: Boolean = false) {
    Surface(modifier, shape = RoundedCornerShape(22.dp), color = tint, border = BorderStroke(1.dp, Pastel.Soft)) {
        Column(Modifier.padding(14.dp)) {
            Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Pastel.Muted)
            if (text != null) {
                Text(text, Modifier.padding(top = 2.dp), fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Pastel.Ink)
            } else {
                MoneyText(value ?: 0.0, Modifier.padding(top = 2.dp), colored = signed, fontSize = 20.sp, weight = FontWeight.Bold)
            }
            Text(hint, fontSize = 11.sp, color = Pastel.Muted, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** Os mesmos valores de colorGradient do site, com tons pastel. */
data class CardTheme(val value: String, val label: String, val from: Color, val to: Color)

val CARD_THEMES = listOf(
    CardTheme("from-violet-600 via-purple-700 to-indigo-900", "Violeta", Color(0xFFC4B5FD), Color(0xFFA5B4FC)),
    CardTheme("from-zinc-700 via-neutral-900 to-black", "Grafite", Color(0xFFCBD5E1), Color(0xFF94A3B8)),
    CardTheme("from-orange-500 via-orange-600 to-amber-800", "Laranja", Color(0xFFFDBA74), Color(0xFFFCD34D)),
    CardTheme("from-emerald-500 via-teal-700 to-slate-900", "Esmeralda", Color(0xFF6EE7B7), Color(0xFF99F6E4)),
    CardTheme("from-sky-500 via-blue-700 to-indigo-950", "Oceano", Color(0xFF7DD3FC), Color(0xFFA5B4FC)),
    CardTheme("from-rose-500 via-red-700 to-zinc-900", "Carmim", Color(0xFFFDA4AF), Color(0xFFF9A8D4)),
    CardTheme("from-amber-300 via-yellow-600 to-stone-800", "Dourado", Color(0xFFFDE68A), Color(0xFFFCD34D)),
)

private val BRAND = mapOf("visa" to "VISA", "mastercard" to "mastercard", "elo" to "elo", "amex" to "AMEX")

@Composable
fun CardVisual(card: CreditCard, ownerName: String, onClick: () -> Unit) {
    val theme = CARD_THEMES.firstOrNull { it.value == card.colorGradient } ?: CARD_THEMES[0]
    val used = (card.limitTotal - card.limitAvailable).coerceAtLeast(0.0)
    val pct = if (card.limitTotal > 0) (used / card.limitTotal).coerceIn(0.0, 1.0).toFloat() else 0f
    val over = card.limitAvailable < 0
    Box(
        Modifier.width(284.dp)
            .clip(RoundedCornerShape(24.dp))
            .background(Brush.linearGradient(listOf(theme.from, theme.to)))
            .clickable(onClick = onClick)
            .padding(16.dp),
    ) {
        Column {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(card.name, Modifier.weight(1f), fontWeight = FontWeight.Bold, color = Pastel.Ink, fontSize = 16.sp)
                Text(BRAND[card.brand] ?: card.brand, fontWeight = FontWeight.Bold, fontStyle = FontStyle.Italic, color = Pastel.Ink.copy(alpha = 0.7f))
            }
            Text("•••• ${card.last4Digits}", Modifier.padding(top = 18.dp), letterSpacing = 2.sp, color = Pastel.Ink.copy(alpha = 0.85f))
            Text("$ownerName · fecha dia ${card.closingDay} · vence dia ${card.dueDay}", fontSize = 12.sp, color = Pastel.Ink.copy(alpha = 0.7f))
            Box(Modifier.padding(top = 12.dp).fillMaxWidth().height(8.dp).clip(RoundedCornerShape(50)).background(Color.White.copy(alpha = 0.6f))) {
                Box(Modifier.fillMaxWidth(pct).height(8.dp).clip(RoundedCornerShape(50)).background(if (over) Pastel.Expense else Color.White))
            }
            Row(Modifier.padding(top = 6.dp)) {
                Text("usado ${formatBRL(used)}", Modifier.weight(1f), fontSize = 12.sp, color = Pastel.Ink.copy(alpha = 0.8f))
                Text(
                    (if (over) "estourado " else "livre ") + formatBRL(abs(card.limitAvailable)),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = if (over) Pastel.Expense else Pastel.Ink,
                )
            }
        }
    }
}

/** Linha de lista com ícone de categoria, título, detalhe e valor. */
@Composable
fun ListRow(
    category: String,
    title: String,
    detail: String,
    amount: Double,
    sign: Int = 0,
    colored: Boolean = false,
    dim: Boolean = false,
    strike: Boolean = false,
    onClick: (() -> Unit)? = null,
    trailing: @Composable () -> Unit = {},
) {
    Row(
        Modifier.fillMaxWidth()
            .heightIn(min = 56.dp)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CategoryIcon(category)
        Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
            Text(title, color = if (strike) Pastel.Muted else Pastel.Ink, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                textDecoration = if (strike) androidx.compose.ui.text.style.TextDecoration.LineThrough else null)
            if (detail.isNotBlank()) Text(detail, color = Pastel.Muted, fontSize = 11.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
        MoneyText(amount, sign = sign, colored = colored, modifier = Modifier.then(if (dim) Modifier.padding(0.dp) else Modifier), color = if (dim) Pastel.Muted else Pastel.Ink)
        trailing()
    }
}
