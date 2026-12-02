package com.fintrack.casal.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.Dashboard
import com.fintrack.casal.data.StatementEntry
import com.fintrack.casal.data.dayMonth
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.formatPercent
import com.fintrack.casal.data.personName
import com.fintrack.casal.ui.components.Badge
import com.fintrack.casal.ui.components.Confirm
import com.fintrack.casal.ui.components.ConfirmDialog
import com.fintrack.casal.ui.components.Donut
import com.fintrack.casal.ui.components.EmptyState
import com.fintrack.casal.ui.components.FlowBars
import com.fintrack.casal.ui.components.Kpi
import com.fintrack.casal.ui.components.ListRow
import com.fintrack.casal.ui.components.MonthBar
import com.fintrack.casal.ui.components.MoneyText
import com.fintrack.casal.ui.components.OliverHero
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.Segmented
import com.fintrack.casal.ui.components.SectionTitle
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.components.Tone
import com.fintrack.casal.ui.sheets.EntryKind
import com.fintrack.casal.ui.sheets.InstallmentsSheet
import com.fintrack.casal.ui.theme.Pastel

@Composable
fun ScopeSelector(vm: AppViewModel, d: Dashboard) {
    Segmented(
        vm.scope,
        listOf("COUPLE" to "Casal", "USER" to d.settings.userName, "SPOUSE" to d.settings.spouseName),
        vm::changeScope,
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HomeScreen(
    vm: AppViewModel,
    padding: PaddingValues,
    openEntry: (EntryKind) -> Unit,
    openSettings: () -> Unit,
    openCards: () -> Unit,
    openPayslip: (String) -> Unit,
) {
    val d = vm.dashboard ?: return
    val s = d.summary
    var series by remember { mutableStateOf<String?>(null) }
    var showAll by remember { mutableStateOf(false) }
    var confirm by remember { mutableStateOf<Confirm?>(null) }
    val expenses = s.fixedTotal + s.cardsTotal + s.variableExpenses
    val alerts = d.fixed.filter { it.status == "pending" && (it.alert == "overdue" || it.alert == "due-soon") }
    val empty = d.statement.isEmpty() && d.payslips.isEmpty()

    fun onEntry(e: StatementEntry) {
        val id = e.ref.id
        when (e.ref.type) {
            "cardExpense" -> series = id
            "payslip" -> if (id != null) openPayslip(id)
            "fixed" -> openCards()
            "transaction" -> if (id != null) confirm = Confirm("Excluir lançamento?", "${e.description} — ${formatBRL(e.amount)}", "Excluir") {
                vm.mutate("Lançamento excluído") { it.removeTransaction(id) }
            }
            "benefit" -> if (id != null) confirm = Confirm("Excluir lançamento do vale?", "${e.description} — ${formatBRL(e.amount)}", "Excluir") {
                vm.mutate("Lançamento excluído") { it.removeBenefitTx(id) }
            }
            "income" -> if (id != null) confirm = Confirm(
                "Excluir receita?",
                if (e.ref.recurring == true) "${e.description} é mensal: deixa de entrar a partir deste mês." else e.description,
                "Excluir",
            ) { vm.mutate("Receita removida") { it.removeIncome(id, vm.month) } }
        }
    }

    TabScreen(vm, "Oi, ${if (vm.me == "SPOUSE") d.settings.spouseName else d.settings.userName}! 🌷", "Fintrack de ${d.settings.userName} & ${d.settings.spouseName}", padding, actions = {
        FilledIconButton(
            onClick = openSettings,
            shape = CircleShape,
            colors = IconButtonDefaults.filledIconButtonColors(containerColor = Color.White, contentColor = Pastel.Ink),
        ) { Icon(Icons.Rounded.Settings, "Ajustes") }
    }) {
        OliverHero(d.oliver)
        Spacer(Modifier.height(14.dp))
        MonthBar(vm.month, vm::changeMonth)
        Spacer(Modifier.height(8.dp))
        ScopeSelector(vm, d)

        Spacer(Modifier.height(14.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Kpi("Entradas", Pastel.Mint, if (s.incomeReceived < s.incomeExpected) "${formatBRL(s.incomeReceived)} já caiu" else "tudo recebido", Modifier.weight(1f), value = s.incomeExpected)
            Kpi("Saídas", Pastel.Blush, "fixas ${formatBRL(s.fixedTotal)} · cartões ${formatBRL(s.cardsTotal)}", Modifier.weight(1f), value = expenses)
        }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Kpi("Saldo livre", Pastel.Peach, "hoje: ${formatBRL(s.freeBalance)}", Modifier.weight(1f), value = s.projectedBalance, signed = true)
            Kpi("Comprometido", Pastel.Lavender, if (s.commitmentRate > 0.7) "acima de 70% — atenção" else "da renda do mês", Modifier.weight(1f), text = formatPercent(s.commitmentRate))
        }

        if (s.benefits.isNotEmpty()) {
            FlowRow(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                s.benefits.forEach { b ->
                    SoftCard(Modifier.fillMaxWidth(0.48f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Badge(b.wallet.kind, Tone.Peach)
                            Text("  saldo ", fontSize = 12.sp, color = Pastel.Muted)
                            MoneyText(b.balance, fontSize = 13.sp)
                        }
                    }
                }
            }
        }

        if (alerts.isNotEmpty()) {
            SectionTitle("Contas para pagar")
            SoftCard(tint = Pastel.Blush) {
                alerts.forEach { a ->
                    Row(Modifier.padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("${a.name} · ${if (a.alert == "overdue") "venceu" else "vence"} ${dayMonth(a.dueDate)}", Modifier.weight(1f), fontSize = 14.sp, color = Pastel.Ink)
                        MoneyText(a.amount, color = Pastel.Expense)
                    }
                }
                TextButton(onClick = openCards) { Text("Ver contas fixas") }
            }
        }

        if (empty) {
            Spacer(Modifier.height(18.dp))
            EmptyState(
                "Tudo zerado por aqui",
                "Comece pelo holerite em Folha & Rendas, cadastre as contas fixas e os cartões, e lance os gastos do mês pelo botão +.",
            ) { PrimaryButton("Novo lançamento", { openEntry(EntryKind.Expense) }) }
        } else {
            SectionTitle("Para onde foi o dinheiro")
            SoftCard {
                if (d.categories.isEmpty()) Text("Sem despesas neste mês.", color = Pastel.Muted, fontSize = 13.sp) else Donut(d.categories)
            }
            SectionTitle("Fluxo do mês")
            SoftCard { FlowBars(d.dailyFlow) }

            SectionTitle("Extrato") {
                if (d.statement.size > 8) TextButton(onClick = { showAll = !showAll }) { Text(if (showAll) "Menos" else "Ver todos (${d.statement.size})") }
            }
            SoftCard {
                if (d.statement.isEmpty()) Text("Nada lançado neste mês.", color = Pastel.Muted, fontSize = 13.sp)
                (if (showAll) d.statement else d.statement.take(8)).forEach { e ->
                    val who = personName(e.person, d.settings)
                    ListRow(
                        category = e.category,
                        title = e.description,
                        detail = buildString {
                            append(dayMonth(e.date)).append(" · ").append(who)
                            if (e.detail.isNotBlank()) append(" · ").append(e.detail)
                            if (e.pending) append(" · pendente")
                        },
                        amount = e.amount,
                        sign = e.sign,
                        colored = true,
                        onClick = { onEntry(e) },
                    )
                }
                Text("Toque num item para ver parcelas, abrir o holerite ou excluir.", Modifier.padding(top = 6.dp), fontSize = 11.sp, color = Pastel.Muted)
            }
        }
    }

    InstallmentsSheet(vm, series) { series = null }
    ConfirmDialog(confirm) { confirm = null }
}
