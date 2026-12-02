package com.fintrack.casal.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Paleta pastel do Fintrack (a mesma do site). */
object Pastel {
    val Cream = Color(0xFFFDFBF7)
    val Peach = Color(0xFFFFF7ED)
    val Mint = Color(0xFFECFDF5)
    val Lavender = Color(0xFFEEF2FF)
    val Blush = Color(0xFFFFF1F2)
    val Sky = Color(0xFFECFEFF)
    val Line = Color(0xFFE5E7EB)
    val Soft = Color(0xFFF1F5F9)
    val Ink = Color(0xFF334155)
    val Muted = Color(0xFF64748B)
    val Income = Color(0xFF059669)
    val Expense = Color(0xFFE11D48)
    val Card = Color(0xFF6366F1)
    val Pix = Color(0xFF0891B2)
    val Va = Color(0xFFD97706)
    val Orange = Color(0xFFFB923C)
    val OrangeDeep = Color(0xFFEA580C)
    val IncomeSoft = Color(0xFF6EE7B7)
    val ExpenseSoft = Color(0xFFFDA4AF)
}

private val scheme = lightColorScheme(
    primary = Pastel.Orange,
    onPrimary = Color.White,
    primaryContainer = Pastel.Peach,
    onPrimaryContainer = Pastel.Ink,
    secondary = Pastel.Card,
    secondaryContainer = Pastel.Lavender,
    onSecondaryContainer = Pastel.Ink,
    tertiary = Pastel.Pix,
    background = Pastel.Cream,
    onBackground = Pastel.Ink,
    surface = Pastel.Cream,
    onSurface = Pastel.Ink,
    surfaceVariant = Pastel.Soft,
    onSurfaceVariant = Pastel.Muted,
    surfaceContainer = Color.White,
    surfaceContainerLow = Color.White,
    surfaceContainerHigh = Pastel.Cream,
    surfaceContainerHighest = Pastel.Soft,
    outline = Pastel.Line,
    outlineVariant = Pastel.Soft,
    error = Pastel.Expense,
    errorContainer = Pastel.Blush,
)

private val type = Typography(
    headlineMedium = TextStyle(fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, color = Pastel.Ink),
    titleLarge = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold),
    titleMedium = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold),
    bodyLarge = TextStyle(fontSize = 15.sp),
    bodyMedium = TextStyle(fontSize = 14.sp),
    bodySmall = TextStyle(fontSize = 12.sp),
    labelLarge = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.SemiBold),
)

private val shapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun FintrackTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = scheme, typography = type, shapes = shapes, content = content)
}
