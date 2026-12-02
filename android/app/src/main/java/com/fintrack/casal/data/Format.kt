package com.fintrack.casal.data

import java.math.BigDecimal
import java.math.RoundingMode
import java.text.NumberFormat
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

val PtBR: Locale = Locale.forLanguageTag("pt-BR")
private val brl: NumberFormat = NumberFormat.getCurrencyInstance(PtBR)

/** R$ 1.234,56 */
fun formatBRL(value: Double): String = brl.format(value).replace(' ', ' ')

fun formatSigned(value: Double, sign: Int = if (value < 0) -1 else 1): String =
    (if (sign < 0) "− " else "+ ") + formatBRL(abs(value))

fun formatPercent(ratio: Double): String = "${(ratio * 100).roundToLong()}%"

/** "1.234,56" → 1234.56 (aceita também "1234.56"). NaN se inválido. */
fun parseMoney(raw: String): Double {
    val t = raw.trim().replace("R$", "").replace(" ", "")
    if (t.isEmpty()) return Double.NaN
    val normalized = if (t.contains(',')) t.replace(".", "").replace(',', '.') else t
    return normalized.toBigDecimalOrNull()?.setScale(2, RoundingMode.HALF_UP)?.toDouble() ?: Double.NaN
}

/** 1234.5 → "1234,50" para preencher campos. */
fun moneyInput(value: Double?): String =
    if (value == null || value == 0.0) "" else BigDecimal(value).setScale(2, RoundingMode.HALF_UP).toPlainString().replace('.', ',')

fun round2(v: Double): Double = BigDecimal(v).setScale(2, RoundingMode.HALF_UP).toDouble()

/* ----------------------------- Datas e meses ----------------------------- */

fun today(): LocalDate = LocalDate.now()
fun currentMonth(): String = YearMonth.now().toString()
fun monthOf(iso: String): String = iso.take(7)
fun addMonths(month: String, n: Long): String = YearMonth.parse(month).plusMonths(n).toString()
fun parseDate(iso: String): LocalDate = LocalDate.parse(iso)

/** "Dezembro 2026" */
fun monthLabel(month: String): String {
    val ym = YearMonth.parse(month)
    val name = ym.month.getDisplayName(TextStyle.FULL, PtBR).replaceFirstChar { it.titlecase(PtBR) }
    return "$name ${ym.year}"
}

/** "02/12" */
fun dayMonth(iso: String): String = parseDate(iso).format(DateTimeFormatter.ofPattern("dd/MM"))

/** "qua., 02 de dez. de 2026" */
fun longDate(iso: String): String = parseDate(iso).format(DateTimeFormatter.ofPattern("EEE, dd 'de' MMM 'de' yyyy", PtBR))

fun personName(person: String, settings: CoupleSettings): String = when (person) {
    "USER" -> settings.userName
    "SPOUSE" -> settings.spouseName
    else -> "Conjunta"
}

fun otherPerson(person: String) = if (person == "USER") "SPOUSE" else "USER"

fun daysInMonth(month: String): Int = java.time.YearMonth.parse(month).lengthOfMonth()
