package com.fintrack.casal.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.R

/**
 * Paleta "algodão-doce": fundos creme-rosados, cartões brancos com bordas suaves
 * e tons pastel para cada assunto. Textos num ameixa acinzentado (bom contraste sem ser duro).
 */
object Pastel {
    // Fundos e superfícies
    val Cream = Color(0xFFFFF8F5)
    val Peach = Color(0xFFFFEEE4)
    val Mint = Color(0xFFE5F6EE)
    val Lavender = Color(0xFFF0EBFF)
    val Blush = Color(0xFFFFEAF1)
    val Sky = Color(0xFFE6F4FB)
    val Butter = Color(0xFFFFF5D6)
    val Line = Color(0xFFF3E3EA)
    val Soft = Color(0xFFF8EEF2)

    // Textos
    val Ink = Color(0xFF5A4760)
    val Muted = Color(0xFF76657C)

    // Cores de significado (versões legíveis sobre fundo claro)
    val Income = Color(0xFF2E8566)
    val Expense = Color(0xFFBD4F77)
    val Card = Color(0xFF6B5CC7)
    val Pix = Color(0xFF2C82A3)
    val Va = Color(0xFFA0701F)

    // Destaque principal: rosa-algodão (botões, FAB, aba ativa)
    val Orange = Color(0xFFFFC4D3)
    val OrangeDeep = Color(0xFFAE4C77)
    val OnAccent = Color(0xFF6B3654)

    // Barras dos gráficos
    val IncomeSoft = Color(0xFFA8E3CB)
    val ExpenseSoft = Color(0xFFFFC2D2)
}

val Poppins = FontFamily(
    Font(R.font.poppins_regular, FontWeight.Normal),
    Font(R.font.poppins_medium, FontWeight.Medium),
    Font(R.font.poppins_medium, FontWeight.SemiBold),
    Font(R.font.poppins_bold, FontWeight.Bold),
    Font(R.font.poppins_bold, FontWeight.ExtraBold),
)

private val scheme = lightColorScheme(
    primary = Pastel.OrangeDeep,
    onPrimary = Color.White,
    primaryContainer = Pastel.Orange,
    onPrimaryContainer = Pastel.OnAccent,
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

private fun style(size: Int, weight: FontWeight = FontWeight.Normal, line: Int? = null) =
    TextStyle(fontFamily = Poppins, fontSize = size.sp, fontWeight = weight, lineHeight = (line ?: (size + 6)).sp)

private val type = Typography(
    displayLarge = style(48, FontWeight.Bold),
    displayMedium = style(40, FontWeight.Bold),
    displaySmall = style(32, FontWeight.Bold),
    headlineLarge = style(30, FontWeight.Bold),
    headlineMedium = style(25, FontWeight.Bold).copy(color = Pastel.Ink),
    headlineSmall = style(22, FontWeight.Bold),
    titleLarge = style(19, FontWeight.Bold),
    titleMedium = style(16, FontWeight.SemiBold),
    titleSmall = style(14, FontWeight.SemiBold),
    bodyLarge = style(15),
    bodyMedium = style(14),
    bodySmall = style(12, line = 17),
    labelLarge = style(14, FontWeight.SemiBold),
    labelMedium = style(12, FontWeight.Medium),
    labelSmall = style(11, FontWeight.Medium),
)

private val shapes = Shapes(
    extraSmall = RoundedCornerShape(10.dp),
    small = RoundedCornerShape(16.dp),
    medium = RoundedCornerShape(22.dp),
    large = RoundedCornerShape(28.dp),
    extraLarge = RoundedCornerShape(32.dp),
)

@Composable
fun FintrackTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = scheme, typography = type, shapes = shapes, content = content)
}
