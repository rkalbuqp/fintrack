package com.fintrack.casal.ui.sheets

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ContentPaste
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.Payslip
import com.fintrack.casal.data.PayslipInput
import com.fintrack.casal.data.PayslipItem
import com.fintrack.casal.data.addMonths
import com.fintrack.casal.data.daysInMonth
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.moneyInput
import com.fintrack.casal.data.monthLabel
import com.fintrack.casal.data.monthOf
import com.fintrack.casal.data.parseMoney
import com.fintrack.casal.data.round2
import com.fintrack.casal.data.today
import com.fintrack.casal.ui.components.AppTextField
import com.fintrack.casal.ui.components.Confirm
import com.fintrack.casal.ui.components.ConfirmDialog
import com.fintrack.casal.ui.components.DateField
import com.fintrack.casal.ui.components.Divider
import com.fintrack.casal.ui.components.FieldLabel
import com.fintrack.casal.ui.components.MoneyField
import com.fintrack.casal.ui.components.MonthStepper
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.Segmented
import com.fintrack.casal.ui.components.SoftButton
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.components.ToggleRow
import com.fintrack.casal.ui.components.ValueLine
import com.fintrack.casal.ui.theme.Pastel

private data class ItemRow(val key: Int, val code: String, val description: String, val type: String, val amount: String, val quantity: String)

private var seq = 0
private fun row(i: PayslipItem? = null) = ItemRow(
    ++seq,
    i?.code ?: "",
    i?.description ?: "",
    i?.type ?: "deduction",
    moneyInput(i?.amount),
    i?.quantity?.toString()?.replace('.', ',') ?: "",
)

/** Holerite rubrica por rubrica (layout da folha da Globo): proventos, descontos, bases e líquido. */
@Composable
fun PayslipSheet(vm: AppViewModel, payslipId: String?, onDismiss: () -> Unit) {
    val d = vm.dashboard ?: return
    val editing: Payslip? = payslipId?.let { id -> d.payslips.firstOrNull { it.id == id } }
    val last = d.payslips.firstOrNull()
    val clipboard = LocalClipboardManager.current

    // Novo holerite parte do último (mesmas rubricas e empresa), para só ajustar os valores.
    val base: Payslip = remember(payslipId) {
        editing ?: last?.let {
            val comp = addMonths(it.competence, 1)
            val day = minOf(it.paymentDate.substring(8, 10).toInt(), daysInMonth(comp))
            it.copy(id = "", competence = comp, paymentDate = "$comp-${day.toString().padStart(2, '0')}", notes = null)
        } ?: Payslip(
            owner = vm.me, competence = vm.month, paymentDate = today().toString(),
            items = listOf(PayslipItem("5", "SALARIO", "earning", 0.0)),
        )
    }
    var mode by remember(payslipId) { mutableStateOf(if (editing == null && last == null) "paste" else "edit") }
    var pasted by remember { mutableStateOf("") }
    var warnings by remember { mutableStateOf(listOf<String>()) }
    var owner by remember(base) { mutableStateOf(base.owner) }
    var employer by remember(base) { mutableStateOf(base.employer) }
    var role by remember(base) { mutableStateOf(base.role) }
    var competence by remember(base) { mutableStateOf(base.competence) }
    var paymentDate by remember(base) { mutableStateOf(base.paymentDate) }
    var baseSalary by remember(base) { mutableStateOf(moneyInput(base.baseSalary)) }
    var fgtsBase by remember(base) { mutableStateOf(moneyInput(base.fgtsBase)) }
    var fgtsMonth by remember(base) { mutableStateOf(moneyInput(base.fgtsMonth)) }
    var irrfBase by remember(base) { mutableStateOf(moneyInput(base.irrfBase)) }
    var projectForward by remember(base) { mutableStateOf(base.projectForward) }
    var notes by remember(base) { mutableStateOf(base.notes ?: "") }
    val items = remember(base) { mutableStateListOf<ItemRow>().apply { addAll(base.items.map { row(it) }) } }
    var confirm by remember { mutableStateOf<Confirm?>(null) }

    fun fill(p: Payslip) {
        owner = p.owner; employer = p.employer; role = p.role; competence = p.competence; paymentDate = p.paymentDate
        baseSalary = moneyInput(p.baseSalary); fgtsBase = moneyInput(p.fgtsBase); fgtsMonth = moneyInput(p.fgtsMonth); irrfBase = moneyInput(p.irrfBase)
        projectForward = p.projectForward; notes = p.notes ?: ""
        items.clear(); items.addAll(p.items.map { row(it) })
    }

    val money = { s: String -> parseMoney(s).let { if (it.isNaN()) 0.0 else it } }
    val parsedItems = items.filter { it.description.isNotBlank() || money(it.amount) > 0 }.map {
        PayslipItem(
            code = it.code.trim(),
            description = it.description.trim().uppercase(),
            type = it.type,
            amount = money(it.amount),
            quantity = it.quantity.replace(',', '.').toDoubleOrNull(),
        )
    }
    val earnings = round2(parsedItems.filter { it.type == "earning" }.sumOf { it.amount })
    val deductions = round2(parsedItems.filter { it.type == "deduction" }.sumOf { it.amount })
    val net = round2(earnings - deductions)

    fun readPaste(text: String) {
        if (text.trim().length < 20) {
            warnings = listOf("Cole o texto completo do holerite.")
            return
        }
        vm.query({ it.parsePayslip(text) }) { res ->
            fill(res.draft.copy(owner = owner))
            warnings = res.warnings
            mode = "edit"
        }
    }

    fun save() {
        if (parsedItems.isEmpty()) { warnings = listOf("Inclua ao menos o salário."); return }
        if (parsedItems.any { it.description.isBlank() }) { warnings = listOf("Toda rubrica precisa de descrição."); return }
        val input = PayslipInput(
            owner, employer.trim(), role.trim(), competence, paymentDate,
            money(baseSalary), money(fgtsBase), money(fgtsMonth), money(irrfBase),
            projectForward, notes.trim().ifBlank { null }, parsedItems,
        )
        vm.mutate(if (editing != null) "Holerite atualizado" else "Holerite de ${monthLabel(competence)} salvo", { if (it) onDismiss() }) {
            it.savePayslip(input, editing?.id)
        }
    }

    FormSheet(
        if (editing != null) "Holerite ${monthLabel(editing.competence)}" else "Novo holerite",
        onDismiss,
        footer = {
            if (mode == "edit") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (editing != null) SoftButton("Excluir", {
                        confirm = Confirm("Excluir holerite?", "${monthLabel(editing.competence)} — o líquido sai das receitas.", "Excluir") {
                            vm.mutate("Holerite excluído", { if (it) onDismiss() }) { api -> api.removePayslip(editing.id) }
                        }
                    }, danger = true, icon = Icons.Rounded.Delete)
                    PrimaryButton(if (vm.busy) "Salvando…" else "Salvar · líquido ${formatBRL(net)}", ::save, Modifier.weight(1f), enabled = !vm.busy)
                }
            } else {
                PrimaryButton("Ler holerite", { readPaste(pasted) }, enabled = pasted.isNotBlank(), icon = Icons.Rounded.ContentPaste)
            }
        },
    ) {
        Segmented(mode, listOf("edit" to "Rubricas", "paste" to "Colar do PDF"), { mode = it })
        Spacer(Modifier.height(12.dp))

        if (mode == "paste") {
            Text(
                "Abra o PDF da folha, selecione tudo e copie. O texto é lido no servidor só para montar as rubricas — CPF, matrícula e conta bancária são ignorados e não são guardados.",
                Modifier.padding(bottom = 12.dp), fontSize = 13.sp, color = Pastel.Muted,
            )
            SoftButton("Colar da área de transferência", {
                val t = clipboard.getText()?.text.orEmpty()
                pasted = t
                if (t.isNotBlank()) readPaste(t)
            }, Modifier.fillMaxWidth(), icon = Icons.Rounded.ContentPaste)
            Spacer(Modifier.height(10.dp))
            AppTextField("…ou cole aqui o texto do holerite", pasted, { pasted = it }, singleLine = false, minLines = 8)
            warnings.forEach { Text("• $it", fontSize = 12.sp, color = Pastel.Va) }
        } else {
            if (warnings.isNotEmpty()) {
                SoftCard(Modifier.padding(bottom = 12.dp), tint = Pastel.Peach) {
                    warnings.forEach { Text("• $it", fontSize = 12.sp, color = Pastel.Va) }
                }
            }
            FieldLabel("De quem é")
            Segmented(owner, listOf("USER" to d.settings.userName, "SPOUSE" to d.settings.spouseName), { owner = it })
            Spacer(Modifier.height(10.dp))
            AppTextField("Empresa", employer, { employer = it }, placeholder = "Ex.: GLOBO COMUNICACAO E PARTICIPACOES S/A")
            AppTextField("Cargo", role, { role = it }, placeholder = "Ex.: 8083-DESENVOLVEDOR I")
            MonthStepper("Competência", competence) { competence = it }
            DateField("Pagamento disponível em", paymentDate) { paymentDate = it }
            Text("O líquido entra como receita em ${monthLabel(monthOf(paymentDate))}.", Modifier.padding(bottom = 10.dp), fontSize = 12.sp, color = Pastel.Muted)

            Row(Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("Rubricas", Modifier.weight(1f), fontWeight = FontWeight.Bold, color = Pastel.Ink)
                SoftButton("Rubrica", { items.add(row()) }, icon = Icons.Rounded.Add)
            }
            items.forEachIndexed { index, r ->
                val earning = r.type == "earning"
                Surface(
                    Modifier.fillMaxWidth().padding(bottom = 8.dp),
                    shape = RoundedCornerShape(18.dp),
                    color = if (earning) Pastel.Mint else Pastel.Blush,
                    border = BorderStroke(1.dp, Pastel.Soft),
                ) {
                    Column(Modifier.padding(10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            SmallField(r.code, { items[index] = r.copy(code = it.filter(Char::isDigit).take(6)) }, "Cód.", Modifier.width(76.dp), KeyboardType.Number)
                            Spacer(Modifier.width(6.dp))
                            SmallField(r.description, { items[index] = r.copy(description = it) }, "Descrição", Modifier.weight(1f), caps = true)
                            IconButton(onClick = { items.removeAt(index) }) { Icon(Icons.Rounded.Delete, "Remover rubrica", tint = Pastel.Expense) }
                        }
                        Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Segmented(r.type, listOf("earning" to "Provento", "deduction" to "Desconto"), { items[index] = r.copy(type = it) }, Modifier.weight(1f))
                            Spacer(Modifier.width(6.dp))
                            SmallField(r.amount, { items[index] = r.copy(amount = it.filter { c -> c.isDigit() || c == ',' || c == '.' }) }, "0,00", Modifier.width(110.dp), KeyboardType.Decimal)
                        }
                    }
                }
            }

            SoftCard(Modifier.padding(vertical = 6.dp)) {
                ValueLine("Total de proventos", earnings)
                ValueLine("Total de descontos", -deductions)
                Divider()
                ValueLine("Líquido a receber", net, strong = true, valueColor = Pastel.Income)
            }

            Text("Bases (informativas)", Modifier.padding(top = 12.dp, bottom = 8.dp), fontWeight = FontWeight.Bold, color = Pastel.Ink)
            MoneyField("Salário base", baseSalary, { baseSalary = it })
            MoneyField("Base FGTS", fgtsBase, { fgtsBase = it })
            MoneyField("FGTS do mês (não desconta)", fgtsMonth, { fgtsMonth = it })
            MoneyField("Base cálculo IRRF", irrfBase, { irrfBase = it })
            ToggleRow("Prever nos próximos meses", projectForward, { projectForward = it }, "Repete este líquido como “Folha prevista” até cadastrar o próximo holerite")
            AppTextField("Observações", notes, { notes = it.take(300) }, singleLine = false, minLines = 2)
        }
    }
    ConfirmDialog(confirm) { confirm = null }
}

@Composable
private fun SmallField(
    value: String,
    onChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier,
    keyboard: KeyboardType = KeyboardType.Text,
    caps: Boolean = false,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        placeholder = { Text(placeholder, fontSize = 13.sp, color = Pastel.Muted) },
        singleLine = true,
        textStyle = androidx.compose.material3.MaterialTheme.typography.bodyMedium,
        keyboardOptions = KeyboardOptions(
            keyboardType = keyboard,
            capitalization = if (caps) KeyboardCapitalization.Characters else KeyboardCapitalization.None,
        ),
        shape = RoundedCornerShape(12.dp),
        colors = androidx.compose.material3.OutlinedTextFieldDefaults.colors(
            focusedContainerColor = androidx.compose.ui.graphics.Color.White,
            unfocusedContainerColor = androidx.compose.ui.graphics.Color.White,
            unfocusedBorderColor = Pastel.Line,
            focusedBorderColor = Pastel.OrangeDeep,
        ),
        modifier = modifier,
    )
}
