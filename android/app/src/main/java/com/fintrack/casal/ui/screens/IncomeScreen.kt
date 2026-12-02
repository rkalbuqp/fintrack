package com.fintrack.casal.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.BenefitWallet
import com.fintrack.casal.data.dayMonth
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.monthLabel
import com.fintrack.casal.data.personName
import com.fintrack.casal.ui.components.Badge
import com.fintrack.casal.ui.components.Confirm
import com.fintrack.casal.ui.components.ConfirmDialog
import com.fintrack.casal.ui.components.Divider
import com.fintrack.casal.ui.components.EmptyState
import com.fintrack.casal.ui.components.ListRow
import com.fintrack.casal.ui.components.MoneyText
import com.fintrack.casal.ui.components.MonthBar
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.SectionTitle
import com.fintrack.casal.ui.components.SoftButton
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.components.Tone
import com.fintrack.casal.ui.sheets.EntryKind
import com.fintrack.casal.ui.sheets.WalletSheet
import com.fintrack.casal.ui.theme.Pastel

private val KIND_LABEL = mapOf("CLT" to "CLT", "PJ_NF" to "PJ / NF", "OTHER" to "Outra")

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun IncomeScreen(vm: AppViewModel, padding: PaddingValues, openEntry: (EntryKind) -> Unit, openPayslip: (String?) -> Unit) {
    val d = vm.dashboard ?: return
    var expanded by remember { mutableStateOf<String?>(null) }
    var wallet by remember { mutableStateOf<BenefitWallet?>(null) }
    var walletOpen by remember { mutableStateOf(false) }
    var confirm by remember { mutableStateOf<Confirm?>(null) }
    val who = { p: String -> personName(p, d.settings) }
    val total = d.incomes.sumOf { it.amount }
    val fromPayslips = d.incomes.filter { it.payslipId != null }
    val others = d.incomes.filter { it.payslipId == null }

    TabScreen(vm, "Folha & Rendas", "Holerite item a item, PJ/NF e vales", padding) {
        MonthBar(vm.month, vm::changeMonth)
        Spacer(Modifier.height(8.dp))
        ScopeSelector(vm, d)

        Spacer(Modifier.height(14.dp))
        SoftCard(tint = Pastel.Mint) {
            Text("Entradas de ${monthLabel(vm.month)}", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Pastel.Muted)
            MoneyText(total, color = Pastel.Income, fontSize = 24.sp, weight = FontWeight.Bold)
            fromPayslips.forEach {
                Text("${if (it.projected) "Folha prevista" else "Holerite"} · ${who(it.owner)}: ${formatBRL(it.amount)}", fontSize = 12.sp, color = Pastel.Muted)
            }
        }

        SectionTitle("Holerites") { TextButton(onClick = { openPayslip(null) }) { Text("+ Holerite") } }
        if (d.payslips.isEmpty()) {
            EmptyState("Nenhum holerite ainda", "Cole o texto do PDF da folha e o app separa salário, INSS, IRRF, coparticipações e o líquido.") {
                PrimaryButton("Adicionar holerite", { openPayslip(null) }, icon = Icons.Rounded.Description)
            }
        } else {
            d.payslips.forEach { p ->
                val open = expanded == p.id
                SoftCard(Modifier.padding(bottom = 8.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { expanded = if (open) null else p.id }, verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(44.dp).background(Pastel.Mint, RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
                            Icon(Icons.Rounded.Description, null, tint = Pastel.Income)
                        }
                        Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
                            Text(monthLabel(p.competence), fontWeight = FontWeight.SemiBold, color = Pastel.Ink)
                            Text(
                                "${who(p.owner)} · pago ${dayMonth(p.paymentDate)}${if (p.role.isNotBlank()) " · ${p.role}" else ""}",
                                fontSize = 12.sp, color = Pastel.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            MoneyText(p.totals.net, color = Pastel.Income, fontSize = 15.sp, weight = FontWeight.Bold)
                            Text("líquido", fontSize = 11.sp, color = Pastel.Muted)
                        }
                    }
                    if (open) {
                        Divider()
                        p.items.forEach { i ->
                            Row(Modifier.padding(vertical = 2.dp)) {
                                Text("${i.code}  ${i.description}", Modifier.weight(1f), fontSize = 12.sp, color = Pastel.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                MoneyText(i.amount, sign = if (i.type == "earning") 0 else -1, color = if (i.type == "earning") Pastel.Income else Pastel.Expense, fontSize = 12.sp, weight = FontWeight.Normal)
                            }
                        }
                        Divider()
                        Text("Proventos ${formatBRL(p.totals.earnings)} · Descontos ${formatBRL(p.totals.deductions)}", fontSize = 12.sp, color = Pastel.Muted)
                        Text("Base FGTS ${formatBRL(p.fgtsBase)} · FGTS mês ${formatBRL(p.fgtsMonth)} · Base IRRF ${formatBRL(p.irrfBase)}", fontSize = 11.sp, color = Pastel.Muted)
                        Spacer(Modifier.height(8.dp))
                        SoftButton("Editar holerite", { openPayslip(p.id) }, Modifier.fillMaxWidth())
                    }
                }
            }
        }

        SectionTitle("Outras receitas do mês") { TextButton(onClick = { openEntry(EntryKind.Income) }) { Text("+ Receita") } }
        SoftCard {
            if (others.isEmpty()) Text("Notas fiscais (PJ), 13º, bônus e outras entradas aparecem aqui.", fontSize = 13.sp, color = Pastel.Muted)
            others.forEach { i ->
                ListRow(
                    category = i.category,
                    title = i.description,
                    detail = listOfNotNull(
                        KIND_LABEL[i.kind],
                        i.nfNumber?.let { "NF $it" },
                        who(i.owner),
                        if (i.isRecurring) "mensal" else null,
                        if (!i.received) "a receber" else null,
                    ).joinToString(" · "),
                    amount = i.amount,
                    sign = 1,
                    colored = true,
                    trailing = {
                        IconButton(onClick = {
                            confirm = Confirm(
                                "Excluir receita?",
                                if (i.isRecurring) "${i.description} é mensal: deixa de entrar a partir de ${monthLabel(vm.month)}." else i.description,
                                "Excluir",
                            ) { vm.mutate("Receita removida") { it.removeIncome(i.sourceId, vm.month) } }
                        }) { Icon(Icons.Rounded.Delete, "Excluir", tint = Pastel.Muted) }
                    },
                )
            }
        }

        SectionTitle("VA / VR") { TextButton(onClick = { wallet = null; walletOpen = true }) { Text("+ Carteira") } }
        if (d.wallets.isEmpty()) {
            EmptyState("Sem vales cadastrados", "Cadastre o VA e o VR com o crédito mensal; os gastos com vale ficam fora do acerto do casal.") {
                PrimaryButton("Cadastrar VA/VR", { wallet = null; walletOpen = true }, icon = Icons.Rounded.AccountBalanceWallet)
            }
        } else {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp), maxItemsInEachRow = 2) {
                d.wallets.forEach { w ->
                    SoftCard(Modifier.weight(1f), tint = Pastel.Peach, onClick = { wallet = w.wallet; walletOpen = true }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Badge(w.wallet.kind, Tone.Peach)
                            Text(who(w.wallet.owner), Modifier.weight(1f), fontSize = 11.sp, color = Pastel.Muted, textAlign = androidx.compose.ui.text.style.TextAlign.End)
                        }
                        Text(w.wallet.name.ifBlank { if (w.wallet.kind == "VA") "Vale-alimentação" else "Vale-refeição" }, Modifier.padding(top = 6.dp), fontSize = 12.sp, color = Pastel.Muted, maxLines = 1)
                        MoneyText(w.balance, fontSize = 20.sp, weight = FontWeight.Bold)
                        Text("+${formatBRL(w.credited)} · −${formatBRL(w.spent)} no mês", fontSize = 11.sp, color = Pastel.Muted)
                    }
                }
            }
            if (d.benefitTransactions.isNotEmpty()) {
                Spacer(Modifier.height(10.dp))
                SoftCard {
                    d.benefitTransactions.forEach { t ->
                        val w = d.wallets.firstOrNull { it.wallet.id == t.walletId }?.wallet
                        ListRow(
                            category = t.category,
                            title = t.description,
                            detail = "${dayMonth(t.date)} · ${w?.kind ?: "Vale"}",
                            amount = t.amount,
                            sign = if (t.kind == "credit") 1 else -1,
                            colored = true,
                            trailing = {
                                IconButton(onClick = {
                                    confirm = Confirm("Excluir lançamento do vale?", t.description, "Excluir") {
                                        vm.mutate("Lançamento removido") { it.removeBenefitTx(t.id) }
                                    }
                                }) { Icon(Icons.Rounded.Delete, "Excluir", tint = Pastel.Muted) }
                            },
                        )
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            SoftButton("Lançar gasto no VA/VR", { openEntry(EntryKind.Benefit) }, Modifier.fillMaxWidth(), icon = Icons.Rounded.Add)
        }
    }

    WalletSheet(vm, walletOpen, wallet) { walletOpen = false }
    ConfirmDialog(confirm) { confirm = null }
}
