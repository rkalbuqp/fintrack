package com.fintrack.casal.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CreditCard
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.CreditCard
import com.fintrack.casal.data.FixedOccurrence
import com.fintrack.casal.data.dayMonth
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.monthLabel
import com.fintrack.casal.data.personName
import com.fintrack.casal.ui.components.Badge
import com.fintrack.casal.ui.components.CardVisual
import com.fintrack.casal.ui.components.Confirm
import com.fintrack.casal.ui.components.ConfirmDialog
import com.fintrack.casal.ui.components.EmptyState
import com.fintrack.casal.ui.components.ListRow
import com.fintrack.casal.ui.components.MoneyText
import com.fintrack.casal.ui.components.MonthBar
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.SectionTitle
import com.fintrack.casal.ui.components.SoftButton
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.components.Tone
import com.fintrack.casal.ui.sheets.CardSheet
import com.fintrack.casal.ui.sheets.EntryKind
import com.fintrack.casal.ui.sheets.InstallmentsSheet
import com.fintrack.casal.ui.theme.Pastel

private val INVOICE_STATUS = mapOf("open" to "aberta", "closed" to "fechada", "paid" to "paga", "future" to "futura")

@Composable
fun CardsScreen(vm: AppViewModel, padding: PaddingValues, openEntry: (EntryKind) -> Unit) {
    val d = vm.dashboard ?: return
    var cardOpen by remember { mutableStateOf(false) }
    var card by remember { mutableStateOf<CreditCard?>(null) }
    var series by remember { mutableStateOf<String?>(null) }
    var confirm by remember { mutableStateOf<Confirm?>(null) }
    val who = { p: String -> personName(p, d.settings) }
    val pending = d.fixed.filter { it.status == "pending" }.sumOf { it.amount }

    fun togglePaid(f: FixedOccurrence) {
        val paid = f.status != "paid"
        vm.mutate(if (paid) "${f.name}: paga ✓" else "${f.name}: pendente de novo") { it.setFixedPaid(f.id, vm.month, paid) }
    }

    TabScreen(vm, "Cartões & Fixas", "Faturas, parcelas e contas do mês", padding) {
        MonthBar(vm.month, vm::changeMonth)
        Spacer(Modifier.height(8.dp))
        ScopeSelector(vm, d)

        SectionTitle("Cartões") { TextButton(onClick = { card = null; cardOpen = true }) { Text("+ Cartão") } }
        if (d.cards.isEmpty()) {
            EmptyState("Nenhum cartão", "Cadastre o cartão com dia de fechamento e vencimento: as compras parceladas caem sozinhas nas faturas certas.") {
                PrimaryButton("Cadastrar cartão", { card = null; cardOpen = true }, icon = Icons.Rounded.CreditCard)
            }
        } else {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                d.cards.forEach { c -> CardVisual(c, who(c.owner)) { card = c; cardOpen = true } }
            }
        }

        if (d.invoices.isNotEmpty()) SectionTitle("Faturas de ${monthLabel(vm.month)}")
        d.invoices.forEach { inv ->
            SoftCard(Modifier.padding(bottom = 10.dp), tint = Pastel.Lavender) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("${inv.card.name} •${inv.card.last4Digits}", fontWeight = FontWeight.Bold, color = Pastel.Ink)
                        Text("fecha ${dayMonth(inv.closingDate)} · vence ${dayMonth(inv.dueDate)}", fontSize = 12.sp, color = Pastel.Muted)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        MoneyText(inv.total, color = Pastel.Card, fontSize = 17.sp, weight = FontWeight.Bold)
                        Badge(INVOICE_STATUS[inv.status] ?: inv.status, if (inv.status == "open") Tone.Peach else if (inv.status == "paid") Tone.Mint else Tone.Slate)
                    }
                }
                if (inv.items.isEmpty()) Text("Sem compras nesta fatura.", Modifier.padding(top = 8.dp), fontSize = 13.sp, color = Pastel.Muted)
                inv.items.forEach { item ->
                    Surface(Modifier.fillMaxWidth().padding(top = 8.dp), shape = RoundedCornerShape(16.dp), color = Color.White) {
                        Column(Modifier.padding(horizontal = 10.dp)) {
                            ListRow(
                                category = item.expense.category,
                                title = item.expense.description,
                                detail = (if (item.expense.installmentsCount > 1) "parcela ${item.installmentNumber}/${item.expense.installmentsCount}" else "à vista") +
                                    " · compra ${dayMonth(item.expense.purchaseDate)}" + (if (item.expense.shared) " · casal" else ""),
                                amount = item.amount,
                                onClick = { series = item.expense.id },
                            )
                        }
                    }
                }
            }
        }
        if (d.cards.isNotEmpty()) SoftButton("Lançar compra no cartão", { openEntry(EntryKind.Card) }, Modifier.fillMaxWidth())

        SectionTitle("Contas fixas") { TextButton(onClick = { openEntry(EntryKind.Fixed) }) { Text("+ Fixa") } }
        if (d.fixed.isEmpty()) {
            EmptyState("Nenhuma conta fixa", "Aluguel, luz, internet, academia… cadastre uma vez e marque como paga a cada mês.")
        } else {
            SoftCard {
                Text("${d.fixed.count { it.status == "paid" }}/${d.fixed.size} pagas · falta ${formatBRL(pending)}", fontSize = 12.sp, color = Pastel.Muted)
                d.fixed.forEach { f ->
                    val paid = f.status == "paid"
                    ListRow(
                        category = f.category,
                        title = f.name,
                        strike = paid,
                        detail = buildList {
                            add("dia ${f.dueDay}")
                            if (!paid && f.alert == "overdue") add("vencida")
                            if (!paid && f.alert == "due-soon") add(if (f.daysUntilDue == 0) "vence hoje" else "em ${f.daysUntilDue}d")
                            add(who(f.paidBy))
                            if (f.shared) add("casal")
                        }.joinToString(" · "),
                        amount = f.amount,
                        dim = paid,
                        trailing = {
                            Switch(
                                checked = paid,
                                onCheckedChange = { togglePaid(f) },
                                modifier = Modifier.padding(start = 6.dp),
                                colors = SwitchDefaults.colors(checkedTrackColor = Pastel.IncomeSoft, checkedThumbColor = Pastel.Income),
                            )
                            IconButton(onClick = {
                                confirm = Confirm("Encerrar conta fixa?", "${f.name} deixa de aparecer a partir de ${monthLabel(vm.month)} (o histórico pago fica).", "Encerrar") {
                                    vm.mutate("Conta fixa encerrada") { api -> api.removeFixed(f.id, vm.month) }
                                }
                            }) { Icon(Icons.Rounded.DeleteOutline, "Encerrar ${f.name}", tint = Pastel.Muted) }
                        },
                    )
                }
            }
        }
    }

    CardSheet(vm, cardOpen, card) { cardOpen = false }
    InstallmentsSheet(vm, series) { series = null }
    ConfirmDialog(confirm) { confirm = null }
}
