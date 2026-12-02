package com.fintrack.casal.ui.sheets

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.CardInstallment
import com.fintrack.casal.data.dayMonth
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.moneyInput
import com.fintrack.casal.data.monthLabel
import com.fintrack.casal.data.parseMoney
import com.fintrack.casal.ui.components.Badge
import com.fintrack.casal.ui.components.Confirm
import com.fintrack.casal.ui.components.ConfirmDialog
import com.fintrack.casal.ui.components.MoneyText
import com.fintrack.casal.ui.components.SoftButton
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.components.Tone
import com.fintrack.casal.ui.theme.Pastel
import kotlin.math.abs

/** Série de parcelas de uma compra: ver, editar o valor de uma parcela, excluir uma ou todas. */
@Composable
fun InstallmentsSheet(vm: AppViewModel, expenseId: String?, onDismiss: () -> Unit) {
    if (expenseId == null) return
    val d = vm.dashboard ?: return
    var series by remember(expenseId) { mutableStateOf<List<CardInstallment>?>(null) }
    var editing by remember { mutableStateOf<String?>(null) }
    var draft by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf<Confirm?>(null) }
    var version by remember { mutableStateOf(0) }

    LaunchedEffect(expenseId, version) {
        vm.query({ it.installments(expenseId) }) { series = it }
    }

    // A compra pode não estar no mês em tela; os dados dela vêm da fatura em que aparece ou só da série.
    val occurrence = d.invoices.flatMap { it.items }.firstOrNull { it.expense.id == expenseId }
    val expense = occurrence?.expense
    val card = expense?.let { e -> d.cards.firstOrNull { it.id == e.cardId } }
    val list = series.orEmpty()
    val total = list.sumOf { it.amount }
    val reload = { ok: Boolean -> if (ok) version++ }

    FormSheet(
        expense?.description ?: "Parcelas",
        onDismiss,
        footer = {
            SoftButton("Excluir a compra e todas as parcelas", {
                confirm = Confirm("Excluir a compra inteira?", "Todas as ${list.size} parcelas saem das faturas.", "Excluir tudo") {
                    vm.mutate("Compra excluída", { if (it) onDismiss() }) { api -> api.removeCardExpense(expenseId) }
                }
            }, Modifier.fillMaxWidth(), icon = Icons.Rounded.Delete, danger = true)
        },
    ) {
        SoftCard(Modifier.padding(bottom = 12.dp), tint = Pastel.Lavender) {
            if (expense != null) {
                Text(
                    "${card?.let { "${it.name} •${it.last4Digits}" } ?: "Cartão"} · compra em ${dayMonth(expense.purchaseDate)}${if (expense.shared) " · do casal" else ""}",
                    fontSize = 13.sp, color = Pastel.Muted,
                )
            }
            MoneyText(total, fontSize = 20.sp, weight = FontWeight.Bold)
            if (list.isNotEmpty()) {
                Text(
                    "${list.size}x · da fatura de ${monthLabel(list.first().dueMonth)}" + if (list.size > 1) " a ${monthLabel(list.last().dueMonth)}" else "",
                    fontSize = 12.sp, color = Pastel.Muted,
                )
            }
            if (expense != null && list.isNotEmpty() && abs(total - expense.amountTotal) > 0.004) {
                Text("A soma das parcelas difere do total original (${formatBRL(expense.amountTotal)}).", fontSize = 12.sp, color = Pastel.Va)
            }
        }
        if (series == null) Text("Carregando parcelas…", color = Pastel.Muted)
        list.forEach { i ->
            val current = i.dueMonth == vm.month
            Surface(
                Modifier.fillMaxWidth().padding(bottom = 8.dp),
                shape = RoundedCornerShape(18.dp),
                color = if (current) Pastel.Lavender else Color.White,
                border = BorderStroke(1.dp, Pastel.Line),
            ) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(42.dp).background(Pastel.Soft, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                        Text("${i.number}/${expense?.installmentsCount ?: list.size}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Pastel.Ink)
                    }
                    Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
                        Text("Fatura de ${monthLabel(i.dueMonth)}", fontSize = 14.sp, color = Pastel.Ink)
                        if (current) Badge("mês em tela", Tone.Lavender)
                    }
                    if (editing == i.id) {
                        OutlinedTextField(
                            value = draft,
                            onValueChange = { t -> draft = t.filter { it.isDigit() || it == ',' || it == '.' } },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            modifier = Modifier.width(110.dp),
                        )
                        IconButton(onClick = {
                            val v = parseMoney(draft)
                            if (v.isNaN() || v <= 0) return@IconButton
                            vm.mutate("Parcela atualizada", { ok -> if (ok) editing = null; reload(ok) }) { it.updateInstallment(i.id, v) }
                        }) { Icon(Icons.Rounded.Check, "Salvar valor", tint = Pastel.Income) }
                    } else {
                        MoneyText(i.amount)
                        IconButton(onClick = { editing = i.id; draft = moneyInput(i.amount) }) {
                            Icon(Icons.Rounded.Edit, "Editar parcela ${i.number}", tint = Pastel.Ink)
                        }
                        IconButton(onClick = {
                            confirm = Confirm("Excluir a parcela ${i.number}?", "As outras parcelas continuam nas faturas.", "Excluir") {
                                vm.query({ it.removeInstallment(i.id) }) { r ->
                                    if (r.expenseRemoved) onDismiss() else reload(true)
                                    vm.refresh()
                                }
                            }
                        }) { Icon(Icons.Rounded.Delete, "Excluir parcela ${i.number}", tint = Pastel.Expense) }
                    }
                }
            }
        }
    }
    ConfirmDialog(confirm) { confirm = null }
}
