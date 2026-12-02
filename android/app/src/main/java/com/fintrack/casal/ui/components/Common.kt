package com.fintrack.casal.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.data.addMonths
import com.fintrack.casal.data.currentMonth
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.longDate
import com.fintrack.casal.data.monthLabel
import com.fintrack.casal.data.parseMoney
import com.fintrack.casal.ui.theme.Pastel
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.math.abs

/* ----------------------------- Superfícies ----------------------------- */

@Composable
fun SoftCard(modifier: Modifier = Modifier, tint: Color = Color.White, onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(28.dp)
    Surface(
        modifier = modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
        shape = shape,
        color = tint,
        border = BorderStroke(1.dp, Pastel.Line),
    ) {
        Column(Modifier.padding(18.dp), content = content)
    }
}

@Composable
fun SectionTitle(title: String, modifier: Modifier = Modifier, action: @Composable RowScope.() -> Unit = {}) {
    Row(
        modifier.fillMaxWidth().padding(top = 20.dp, bottom = 8.dp, start = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(title, style = MaterialTheme.typography.titleMedium, color = Pastel.Ink)
        Row(verticalAlignment = Alignment.CenterVertically, content = action)
    }
}

/** Valor em R$. sign: 1 = entrada (+), -1 = saída (−), 0 = neutro. */
@Composable
fun MoneyText(
    value: Double,
    modifier: Modifier = Modifier,
    sign: Int = 0,
    colored: Boolean = false,
    color: Color = Pastel.Ink,
    fontSize: TextUnit = 14.sp,
    weight: FontWeight = FontWeight.SemiBold,
    strike: Boolean = false,
) {
    val negative = sign < 0 || (sign == 0 && value < 0)
    val prefix = when {
        sign > 0 -> "+ "
        negative -> "− "
        else -> ""
    }
    val c = if (colored) (if (negative) Pastel.Expense else if (sign > 0 || value > 0) Pastel.Income else Pastel.Ink) else color
    Text(
        prefix + formatBRL(abs(value)),
        modifier = modifier,
        color = c,
        fontSize = fontSize,
        fontWeight = weight,
        style = MaterialTheme.typography.bodyMedium.copy(fontFeatureSettings = "tnum"),
        textDecoration = if (strike) TextDecoration.LineThrough else null,
        maxLines = 1,
    )
}

enum class Tone(val bg: Color, val fg: Color) {
    Mint(Pastel.Mint, Pastel.Income),
    Rose(Pastel.Blush, Pastel.Expense),
    Peach(Pastel.Peach, Pastel.Va),
    Lavender(Pastel.Lavender, Pastel.Card),
    Sky(Pastel.Sky, Pastel.Pix),
    Slate(Pastel.Soft, Pastel.Muted),
}

@Composable
fun Badge(label: String, tone: Tone = Tone.Slate) {
    Text(
        label,
        modifier = Modifier.background(tone.bg, RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 2.dp),
        color = tone.fg,
        fontSize = 11.sp,
        fontWeight = FontWeight.SemiBold,
        maxLines = 1,
    )
}

@Composable
fun EmptyState(title: String, description: String, action: (@Composable () -> Unit)? = null) {
    Column(
        Modifier.fillMaxWidth()
            .border(1.dp, Pastel.Line, RoundedCornerShape(24.dp))
            .background(Color.White.copy(alpha = 0.7f), RoundedCornerShape(24.dp))
            .padding(horizontal = 20.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(title, fontWeight = FontWeight.SemiBold, color = Pastel.Ink)
        Text(description, textAlign = TextAlign.Center, color = Pastel.Muted, style = MaterialTheme.typography.bodySmall)
        if (action != null) {
            Spacer(Modifier.height(6.dp))
            action()
        }
    }
}

@Composable
fun PrimaryButton(label: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, icon: ImageVector? = null) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.fillMaxWidth().heightIn(min = 50.dp),
        shape = RoundedCornerShape(22.dp),
        elevation = ButtonDefaults.buttonElevation(0.dp, 0.dp, 0.dp, 0.dp, 0.dp),
        colors = ButtonDefaults.buttonColors(containerColor = Pastel.Orange, contentColor = Pastel.OnAccent, disabledContainerColor = Pastel.Soft, disabledContentColor = Pastel.Muted),
    ) {
        if (icon != null) {
            Icon(icon, null, Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(label, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun SoftButton(label: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, danger: Boolean = false, enabled: Boolean = true) {
    FilledTonalButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.heightIn(min = 48.dp),
        shape = RoundedCornerShape(22.dp),
        colors = ButtonDefaults.filledTonalButtonColors(
            containerColor = if (danger) Pastel.Blush else Pastel.Lavender,
            contentColor = if (danger) Pastel.Expense else Pastel.Ink,
        ),
    ) {
        if (icon != null) {
            Icon(icon, null, Modifier.size(18.dp))
            Spacer(Modifier.width(6.dp))
        }
        Text(label, fontWeight = FontWeight.SemiBold)
    }
}

/* ----------------------------- Seletores ----------------------------- */

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T> Segmented(value: T, options: List<Pair<T, String>>, onChange: (T) -> Unit, modifier: Modifier = Modifier) {
    SingleChoiceSegmentedButtonRow(modifier.fillMaxWidth()) {
        options.forEachIndexed { i, (v, label) ->
            SegmentedButton(
                selected = v == value,
                onClick = { onChange(v) },
                shape = SegmentedButtonDefaults.itemShape(i, options.size),
                colors = SegmentedButtonDefaults.colors(
                    activeContainerColor = Pastel.Blush,
                    activeContentColor = Pastel.OnAccent,
                    activeBorderColor = Pastel.Orange,
                    inactiveContainerColor = Color.White,
                    inactiveContentColor = Pastel.Muted,
                    inactiveBorderColor = Pastel.Line,
                ),
                icon = {},
                label = { Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = 13.sp) },
            )
        }
    }
}

/** Escolha entre várias opções que podem não caber numa linha (quebra em várias). */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun <T> ChipChoice(value: T, options: List<Pair<T, String>>, onChange: (T) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        options.forEach { (v, label) ->
            FilterChip(
                selected = v == value,
                onClick = { onChange(v) },
                label = { Text(label) },
                shape = RoundedCornerShape(14.dp),
                colors = FilterChipDefaults.filterChipColors(containerColor = Color.White, labelColor = Pastel.Muted, selectedContainerColor = Pastel.Blush, selectedLabelColor = Pastel.OnAccent),
                border = FilterChipDefaults.filterChipBorder(enabled = true, selected = v == value, borderColor = Pastel.Line, selectedBorderColor = Pastel.Orange),
            )
        }
    }
}

@Composable
fun MonthBar(month: String, onChange: (String) -> Unit) {
    Surface(shape = RoundedCornerShape(22.dp), color = Color.White, border = BorderStroke(1.dp, Pastel.Line), modifier = Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            IconButton(onClick = { onChange(addMonths(month, -1)) }) {
                Icon(Icons.AutoMirrored.Rounded.KeyboardArrowLeft, "Mês anterior", tint = Pastel.OrangeDeep)
            }
            Column(
                Modifier.clickable { onChange(currentMonth()) }.padding(vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(monthLabel(month), fontWeight = FontWeight.Bold, color = Pastel.Ink)
                if (month != currentMonth()) Text("toque para voltar a hoje", fontSize = 11.sp, color = Pastel.Muted)
            }
            IconButton(onClick = { onChange(addMonths(month, 1)) }) {
                Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, "Próximo mês", tint = Pastel.OrangeDeep)
            }
        }
    }
}

@Composable
fun MonthStepper(label: String, month: String, onChange: (String) -> Unit) {
    FieldLabel(label)
    Row(Modifier.fillMaxWidth().padding(bottom = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        SoftButton("‹", { onChange(addMonths(month, -1)) })
        Text(monthLabel(month), Modifier.weight(1f), textAlign = TextAlign.Center, fontWeight = FontWeight.SemiBold, color = Pastel.Ink)
        SoftButton("›", { onChange(addMonths(month, 1)) })
    }
}

/* ----------------------------- Campos ----------------------------- */

@Composable
fun FieldLabel(text: String) {
    Text(text, color = Pastel.Muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(bottom = 6.dp))
}

@Composable
private fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedContainerColor = Color.White,
    unfocusedContainerColor = Color.White,
    focusedBorderColor = Pastel.OrangeDeep,
    unfocusedBorderColor = Pastel.Line,
    focusedLabelColor = Pastel.OrangeDeep,
    cursorColor = Pastel.OrangeDeep,
)

@Composable
fun AppTextField(
    label: String,
    value: String,
    onChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    error: String? = null,
    keyboard: KeyboardType = KeyboardType.Text,
    singleLine: Boolean = true,
    minLines: Int = 1,
    visualPassword: Boolean = false,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        label = { Text(label) },
        placeholder = { if (placeholder.isNotEmpty()) Text(placeholder, color = Pastel.Muted) },
        isError = error != null,
        supportingText = if (error != null) { { Text(error) } } else null,
        singleLine = singleLine,
        minLines = minLines,
        keyboardOptions = KeyboardOptions(keyboardType = keyboard),
        visualTransformation = if (visualPassword) androidx.compose.ui.text.input.PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
        shape = RoundedCornerShape(16.dp),
        colors = fieldColors(),
        modifier = modifier.fillMaxWidth().padding(bottom = 10.dp),
    )
}

/** Campo de valor em R$ (aceita "1.200,50"). */
@Composable
fun MoneyField(label: String, value: String, onChange: (String) -> Unit, error: String? = null, modifier: Modifier = Modifier) {
    val parsed = parseMoney(value)
    OutlinedTextField(
        value = value,
        onValueChange = { t -> onChange(t.filter { it.isDigit() || it == ',' || it == '.' }) },
        label = { Text(label) },
        prefix = { Text("R$ ", color = Pastel.Muted) },
        placeholder = { Text("0,00", color = Pastel.Muted) },
        isError = error != null,
        supportingText = {
            when {
                error != null -> Text(error)
                !parsed.isNaN() && parsed > 0 -> Text(formatBRL(parsed))
            }
        },
        singleLine = true,
        textStyle = MaterialTheme.typography.titleMedium,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        shape = RoundedCornerShape(16.dp),
        colors = fieldColors(),
        modifier = modifier.fillMaxWidth().padding(bottom = 4.dp),
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateField(label: String, iso: String, onChange: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    FieldLabel(label)
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = Color.White,
        border = BorderStroke(1.dp, Pastel.Line),
        modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp).clickable { open = true },
    ) {
        Row(Modifier.padding(horizontal = 16.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.CalendarMonth, null, tint = Pastel.Muted, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(10.dp))
            Text(longDate(iso), color = Pastel.Ink)
        }
    }
    if (open) {
        val state = rememberDatePickerState(initialSelectedDateMillis = LocalDate.parse(iso).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli())
        DatePickerDialog(
            onDismissRequest = { open = false },
            confirmButton = {
                TextButton(onClick = {
                    state.selectedDateMillis?.let { onChange(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString()) }
                    open = false
                }) { Text("OK") }
            },
            dismissButton = { TextButton(onClick = { open = false }) { Text("Cancelar") } },
        ) {
            DatePicker(state = state)
        }
    }
}

@Composable
fun ToggleRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit, description: String? = null) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = Color.White,
        border = BorderStroke(1.dp, Pastel.Line),
        modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp).clickable { onChange(!checked) },
    ) {
        Row(Modifier.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(label, color = Pastel.Ink)
                if (description != null) Text(description, color = Pastel.Muted, fontSize = 12.sp)
            }
            Switch(
                checked = checked,
                onCheckedChange = onChange,
                colors = SwitchDefaults.colors(
                    checkedTrackColor = Pastel.Orange,
                    checkedThumbColor = Color.White,
                    checkedBorderColor = Pastel.Orange,
                    uncheckedTrackColor = Pastel.Soft,
                    uncheckedThumbColor = Pastel.Muted.copy(alpha = 0.55f),
                    uncheckedBorderColor = Pastel.Line,
                ),
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CategoryPicker(options: List<Category>, value: String, onChange: (String) -> Unit) {
    FieldLabel("Categoria")
    FlowRow(
        Modifier.padding(bottom = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        options.forEach { c ->
            FilterChip(
                selected = c.id == value,
                onClick = { onChange(c.id) },
                label = { Text(c.label) },
                leadingIcon = { Icon(c.icon, null, tint = c.color, modifier = Modifier.size(18.dp)) },
                shape = RoundedCornerShape(14.dp),
                colors = FilterChipDefaults.filterChipColors(containerColor = Color.White, labelColor = Pastel.Muted, selectedContainerColor = Pastel.Blush, selectedLabelColor = Pastel.OnAccent),
                border = FilterChipDefaults.filterChipBorder(enabled = true, selected = c.id == value, borderColor = Pastel.Line, selectedBorderColor = Pastel.Orange),
            )
        }
    }
}

/* ----------------------------- Diálogos ----------------------------- */

data class Confirm(val title: String, val text: String, val action: String, val danger: Boolean = true, val onConfirm: () -> Unit)

@Composable
fun ConfirmDialog(confirm: Confirm?, onDismiss: () -> Unit) {
    if (confirm == null) return
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(confirm.title) },
        text = { Text(confirm.text) },
        confirmButton = {
            TextButton(onClick = {
                confirm.onConfirm()
                onDismiss()
            }) { Text(confirm.action, color = if (confirm.danger) Pastel.Expense else Pastel.OrangeDeep, fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } },
        containerColor = Pastel.Cream,
    )
}

/** Linha "rótulo …… valor" usada em resumos. */
@Composable
fun ValueLine(label: String, value: Double, muted: Boolean = false, strong: Boolean = false, valueColor: Color = Pastel.Ink) {
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(
            label,
            Modifier.weight(1f).padding(start = if (muted) 8.dp else 0.dp),
            color = if (muted) Pastel.Muted else Pastel.Ink,
            fontWeight = if (strong) FontWeight.Bold else FontWeight.Normal,
            fontSize = 13.sp,
        )
        MoneyText(value, color = if (muted) Pastel.Muted else valueColor, fontSize = if (strong) 16.sp else 13.sp, weight = if (strong) FontWeight.Bold else FontWeight.Normal)
    }
}

@Composable
fun Divider() {
    Box(Modifier.fillMaxWidth().padding(vertical = 8.dp).height(1.dp).background(Pastel.Soft))
}
