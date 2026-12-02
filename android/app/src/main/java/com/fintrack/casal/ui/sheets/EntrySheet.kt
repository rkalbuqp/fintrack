package com.fintrack.casal.ui.sheets

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.BenefitTxInput
import com.fintrack.casal.data.CardExpenseInput
import com.fintrack.casal.data.FixedExpenseInput
import com.fintrack.casal.data.IncomeInput
import com.fintrack.casal.data.TransactionInput
import com.fintrack.casal.data.addMonths
import com.fintrack.casal.data.currentMonth
import com.fintrack.casal.data.daysInMonth
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.monthLabel
import com.fintrack.casal.data.monthOf
import com.fintrack.casal.data.parseMoney
import com.fintrack.casal.data.personName
import com.fintrack.casal.data.today
import com.fintrack.casal.ui.components.AppTextField
import com.fintrack.casal.ui.components.Categories
import com.fintrack.casal.ui.components.CategoryPicker
import com.fintrack.casal.ui.components.ChipChoice
import com.fintrack.casal.ui.components.DateField
import com.fintrack.casal.ui.components.FieldLabel
import com.fintrack.casal.ui.components.MoneyField
import com.fintrack.casal.ui.components.MonthStepper
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.Segmented
import com.fintrack.casal.ui.components.ToggleRow
import com.fintrack.casal.ui.theme.Pastel
import java.math.BigDecimal
import java.math.RoundingMode

enum class EntryKind(val label: String) { Expense("Despesa"), Income("Receita"), Fixed("Fixa"), Card("Cartão"), Benefit("VA/VR") }

/** Mês da fatura da 1ª parcela — mesma regra de shared/finance.ts (firstDueMonth). */
fun firstDueMonth(closingDay: Int, dueDay: Int, purchaseDate: String): String {
    val purchaseMonth = monthOf(purchaseDate)
    val day = purchaseDate.substring(8, 10).toInt()
    val closing = minOf(closingDay, daysInMonth(purchaseMonth))
    var invoiceMonth = if (day < closing) purchaseMonth else addMonths(purchaseMonth, 1)
    if (dueDay <= closingDay) invoiceMonth = addMonths(invoiceMonth, 1)
    return invoiceMonth
}

/** O "+" do app: despesa, receita (PJ/NF, CLT avulso, outra), conta fixa, compra no cartão e VA/VR. */
@Composable
fun EntrySheet(vm: AppViewModel, initial: EntryKind, onDismiss: () -> Unit) {
    val d = vm.dashboard ?: return
    val names = d.settings
    var kind by remember { mutableStateOf(initial) }
    var description by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var date by remember { mutableStateOf(if (vm.month == currentMonth()) today().toString() else "${vm.month}-01") }
    var category by remember { mutableStateOf("groceries") }
    var person by remember { mutableStateOf(vm.me) }
    var owner by remember { mutableStateOf(vm.me) }
    var shared by remember { mutableStateOf(true) }
    var method by remember { mutableStateOf("pix") }
    var incomeKind by remember { mutableStateOf("PJ_NF") }
    var recurring by remember { mutableStateOf(false) }
    var nfNumber by remember { mutableStateOf("") }
    var dueDay by remember { mutableStateOf("10") }
    var autoRenew by remember { mutableStateOf(true) }
    var paidNow by remember { mutableStateOf(false) }
    var cardId by remember { mutableStateOf(d.cards.firstOrNull()?.id ?: "") }
    var count by remember { mutableStateOf("1") }
    var firstMonth by remember { mutableStateOf<String?>(null) }
    var walletId by remember { mutableStateOf(d.wallets.firstOrNull()?.wallet?.id ?: "") }
    var benefitKind by remember { mutableStateOf("debit") }
    var errors by remember { mutableStateOf(mapOf<String, String>()) }

    LaunchedEffect(kind, incomeKind) {
        category = when (kind) {
            EntryKind.Income -> when (incomeKind) { "PJ_NF" -> "freelance"; "CLT" -> "salary"; else -> "other" }
            EntryKind.Benefit -> "food"
            EntryKind.Fixed -> "housing"
            else -> "groceries"
        }
    }

    val card = d.cards.firstOrNull { it.id == cardId }
    val value = parseMoney(amount)
    val n = (count.toIntOrNull() ?: 1).coerceIn(1, 48)
    val autoFirst = card?.let { firstDueMonth(it.closingDay, it.dueDay, date) }
    val shownFirst = firstMonth ?: autoFirst
    val wallet = d.wallets.firstOrNull { it.wallet.id == walletId }?.wallet
    val people = listOf("USER" to names.userName, "SPOUSE" to names.spouseName)

    fun save() {
        val e = mutableMapOf<String, String>()
        if (description.isBlank() && kind != EntryKind.Benefit) e["description"] = "Informe uma descrição"
        if (value.isNaN() || value <= 0) e["amount"] = "Informe um valor maior que zero"
        val day = dueDay.toIntOrNull()
        if (kind == EntryKind.Fixed && (day == null || day !in 1..31)) e["dueDay"] = "Dia entre 1 e 31"
        if (kind == EntryKind.Card && card == null) e["card"] = "Cadastre um cartão primeiro"
        if (kind == EntryKind.Benefit && wallet == null) e["wallet"] = "Cadastre uma carteira de VA/VR primeiro"
        errors = e
        if (e.isNotEmpty()) return
        val desc = description.trim()
        val close = { ok: Boolean -> if (ok) onDismiss() }
        when (kind) {
            EntryKind.Expense -> vm.mutate("Despesa lançada", close) {
                it.saveTransaction(TransactionInput(desc, value, "expense", method, date, category, person, shared))
            }
            EntryKind.Income -> vm.mutate("Receita lançada", close) {
                it.saveIncome(
                    IncomeInput(
                        desc, value, incomeKind, owner, category, date, recurring,
                        nfNumber = nfNumber.trim().takeIf { s -> incomeKind == "PJ_NF" && s.isNotEmpty() },
                        issueDate = date.takeIf { incomeKind == "PJ_NF" },
                    ),
                )
            }
            EntryKind.Fixed -> vm.mutate("Conta fixa criada", close) {
                it.saveFixed(FixedExpenseInput(desc, value, day!!, category, autoRenew, person, shared, vm.month, paidNow))
            }
            EntryKind.Card -> vm.mutate(if (n > 1) "Compra em ${n}x lançada nas próximas faturas" else "Compra lançada", close) {
                it.saveCardExpense(CardExpenseInput(card!!.id, desc, value, n, 1, date, category, shared, firstMonth))
            }
            EntryKind.Benefit -> vm.mutate(if (benefitKind == "credit") "Crédito registrado" else "Gasto do vale registrado", close) {
                val w = wallet!!
                val fallback = if (benefitKind == "credit") "Crédito ${w.kind}" else if (w.kind == "VA") "Mercado" else "Refeição"
                it.saveBenefitTx(BenefitTxInput(w.id, benefitKind, value, date, desc.ifBlank { fallback }, if (benefitKind == "credit") "benefits" else category))
            }
        }
    }

    FormSheet("Novo lançamento", onDismiss, footer = {
        PrimaryButton(if (vm.busy) "Salvando…" else "Salvar", ::save, enabled = !vm.busy)
    }) {
        ChipChoice(kind, EntryKind.entries.map { it to it.label }, { kind = it; errors = emptyMap() })
        Spacer(Modifier.height(12.dp))

        if (kind == EntryKind.Income) {
            FieldLabel("Tipo de receita")
            Segmented(incomeKind, listOf("PJ_NF" to "PJ / NF", "CLT" to "CLT avulso", "OTHER" to "Outra"), { incomeKind = it })
            if (incomeKind == "CLT") Text("O salário do mês entra pelo holerite (Folha & Rendas). Use aqui para 13º, férias ou bônus.", Modifier.padding(top = 6.dp), fontSize = 12.sp, color = Pastel.Muted)
            Spacer(Modifier.height(12.dp))
        }
        if (kind == EntryKind.Benefit) {
            FieldLabel("Carteira")
            if (d.wallets.isEmpty()) {
                Text(errors["wallet"] ?: "Cadastre uma carteira de VA/VR em Folha & Rendas.", color = Pastel.Expense, fontSize = 13.sp)
            } else {
                ChipChoice(walletId, d.wallets.map { it.wallet.id to "${it.wallet.kind} · ${personName(it.wallet.owner, names)}" }, { walletId = it })
            }
            Spacer(Modifier.height(8.dp))
            Segmented(benefitKind, listOf("debit" to "Gastei", "credit" to "Recebi crédito"), { benefitKind = it })
            Spacer(Modifier.height(12.dp))
        }
        if (kind == EntryKind.Card) {
            FieldLabel("Cartão")
            if (d.cards.isEmpty()) {
                Text("Cadastre um cartão em Cartões & Fixas.", color = Pastel.Expense, fontSize = 13.sp)
            } else {
                ChipChoice(cardId, d.cards.map { it.id to "${it.name} •${it.last4Digits}" }, { cardId = it; firstMonth = null })
            }
            Spacer(Modifier.height(12.dp))
        }

        AppTextField(
            when (kind) { EntryKind.Fixed -> "Nome da conta"; EntryKind.Benefit -> "Descrição (opcional)"; else -> "Descrição" },
            description, { description = it },
            placeholder = when (kind) { EntryKind.Income -> "Ex.: NF 123 — cliente X"; EntryKind.Fixed -> "Ex.: Aluguel"; else -> "Ex.: Mercado do mês" },
            error = errors["description"],
        )
        MoneyField(
            when (kind) { EntryKind.Card -> "Valor total da compra"; EntryKind.Fixed -> "Valor mensal"; else -> "Valor" },
            amount, { amount = it }, errors["amount"],
        )

        if (kind == EntryKind.Card) {
            AppTextField("Parcelas", count, { count = it.filter(Char::isDigit).take(2); firstMonth = null }, keyboard = KeyboardType.Number)
            if (!value.isNaN() && value > 0 && n > 1) {
                val each = BigDecimal(value).divide(BigDecimal(n), 2, RoundingMode.DOWN).toDouble()
                Text("${n}x de ${formatBRL(each)} (a diferença de centavos vai na 1ª)", Modifier.padding(bottom = 10.dp), fontSize = 12.sp, color = Pastel.Muted)
            }
            if (shownFirst != null) {
                MonthStepper("1ª parcela na fatura de", shownFirst) { firstMonth = it }
                if (n > 1) Text("Última: ${monthLabel(addMonths(shownFirst, (n - 1).toLong()))}", fontSize = 12.sp, color = Pastel.Muted)
                if (firstMonth != null) TextButton(onClick = { firstMonth = null }) { Text("Usar o cálculo pelo fechamento") }
                Spacer(Modifier.height(8.dp))
            }
        }

        if (kind == EntryKind.Fixed) {
            AppTextField("Dia do vencimento", dueDay, { dueDay = it.filter(Char::isDigit).take(2) }, error = errors["dueDay"], keyboard = KeyboardType.Number)
        } else {
            DateField(
                when {
                    kind == EntryKind.Card -> "Data da compra"
                    kind == EntryKind.Income && incomeKind == "PJ_NF" -> "Data de emissão / recebimento"
                    else -> "Data"
                },
                date,
            ) { date = it; firstMonth = null }
        }

        if (kind == EntryKind.Expense) {
            FieldLabel("Forma de pagamento")
            Segmented(method, listOf("pix" to "Pix", "debit" to "Débito", "cash" to "Dinheiro"), { method = it })
            Text("Compras no crédito vão em “Cartão”; gastos de vale, em “VA/VR”.", Modifier.padding(top = 6.dp, bottom = 12.dp), fontSize = 12.sp, color = Pastel.Muted)
        }
        if (kind == EntryKind.Expense || kind == EntryKind.Fixed) {
            FieldLabel("Quem paga")
            Segmented(person, people, { person = it })
            Spacer(Modifier.height(12.dp))
        }
        if (kind == EntryKind.Income) {
            FieldLabel("De quem é")
            Segmented(owner, people + ("JOINT" to "Conjunta"), { owner = it })
            Spacer(Modifier.height(12.dp))
        }
        if (kind == EntryKind.Expense || kind == EntryKind.Fixed || kind == EntryKind.Card) {
            ToggleRow("Despesa do casal", shared, { shared = it }, "Entra no acerto de contas do mês")
        }
        if (kind == EntryKind.Income) {
            ToggleRow("Repete todo mês", recurring, { recurring = it })
            if (incomeKind == "PJ_NF") AppTextField("Número da NF (opcional)", nfNumber, { nfNumber = it })
        }
        if (kind == EntryKind.Fixed) {
            ToggleRow("Renova todo mês", autoRenew, { autoRenew = it })
            ToggleRow("Já paguei este mês", paidNow, { paidNow = it })
        }
        if (!(kind == EntryKind.Benefit && benefitKind == "credit")) {
            CategoryPicker(if (kind == EntryKind.Income) Categories.income else Categories.expense, category) { category = it }
        }
        if (kind == EntryKind.Benefit && wallet != null) {
            Row { Text("Gastos com vale não entram no acerto do casal.", fontSize = 12.sp, color = Pastel.Muted) }
        }
    }
}
