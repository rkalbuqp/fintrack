package com.fintrack.casal.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Checkroom
import androidx.compose.material.icons.rounded.Commute
import androidx.compose.material.icons.rounded.ConfirmationNumber
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.ShoppingCart
import androidx.compose.material.icons.automirrored.rounded.ShowChart
import androidx.compose.material.icons.rounded.SportsEsports
import androidx.compose.material.icons.rounded.Subscriptions
import androidx.compose.material.icons.rounded.Work
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Categorias de shared/categories.ts (mesmos ids, nomes e cores). */
data class Category(val id: String, val label: String, val color: Color, val pastel: Color, val icon: ImageVector, val expense: Boolean, val income: Boolean)

object Categories {
    val all = listOf(
        Category("groceries", "Mercado", Color(0xFFE76624), Color(0xFFFDBA8C), Icons.Rounded.ShoppingCart, expense = true, income = false),
        Category("food", "Refeições", Color(0xFFD28E05), Color(0xFFFCD34D), Icons.Rounded.Restaurant, expense = true, income = false),
        Category("housing", "Moradia", Color(0xFF338CED), Color(0xFF93C5FD), Icons.Rounded.Home, expense = true, income = false),
        Category("transport", "Transporte", Color(0xFF00A888), Color(0xFF6EE7B7), Icons.Rounded.Commute, expense = true, income = false),
        Category("health", "Saúde", Color(0xFFEB6263), Color(0xFFFDA4AF), Icons.Rounded.Favorite, expense = true, income = false),
        Category("leisure", "Lazer", Color(0xFFE24D8B), Color(0xFFF9A8D4), Icons.Rounded.SportsEsports, expense = true, income = false),
        Category("education", "Educação", Color(0xFF9887EF), Color(0xFFC4B5FD), Icons.Rounded.School, expense = true, income = false),
        Category("shopping", "Compras", Color(0xFF0AAC23), Color(0xFF86EFAC), Icons.Rounded.Checkroom, expense = true, income = false),
        Category("subscriptions", "Assinaturas", Color(0xFF8B93A7), Color(0xFFCBD5E1), Icons.Rounded.Subscriptions, expense = true, income = false),
        Category("investments", "Investimentos", Color(0xFF8B93A7), Color(0xFFCBD5E1), Icons.AutoMirrored.Rounded.ShowChart, expense = true, income = true),
        Category("salary", "Salário (CLT)", Color(0xFF10B981), Color(0xFF6EE7B7), Icons.Rounded.Work, expense = false, income = true),
        Category("freelance", "PJ / NF", Color(0xFF10B981), Color(0xFF6EE7B7), Icons.Rounded.Description, expense = false, income = true),
        Category("benefits", "Benefícios", Color(0xFF10B981), Color(0xFF6EE7B7), Icons.Rounded.ConfirmationNumber, expense = false, income = true),
        Category("other", "Outros", Color(0xFF8B93A7), Color(0xFFCBD5E1), Icons.Rounded.MoreHoriz, expense = true, income = true),
    )
    private val byId = all.associateBy { it.id }
    fun of(id: String): Category = byId[id] ?: byId.getValue("other")
    val expense = all.filter { it.expense }
    val income = all.filter { it.income }

    /** Tom pastel para uma cor de categoria vinda do servidor ("#338CED"). */
    fun pastelFor(hex: String): Color = all.firstOrNull { colorHex(it.color).equals(hex, true) }?.pastel ?: parseHex(hex).copy(alpha = 0.55f)

    private fun colorHex(c: Color) = "#%06X".format(0xFFFFFF and c.toArgb())
    fun parseHex(hex: String): Color = runCatching { Color(0xFF000000 or hex.removePrefix("#").toLong(16)) }.getOrDefault(Color.Gray)
}

@Composable
fun CategoryIcon(id: String, size: Dp = 38.dp) {
    val c = Categories.of(id)
    Box(
        Modifier.size(size).background(c.color.copy(alpha = 0.12f), RoundedCornerShape(size / 3)),
        contentAlignment = Alignment.Center,
    ) {
        Icon(c.icon, contentDescription = c.label, tint = c.color, modifier = Modifier.size(size * 0.52f))
    }
}
