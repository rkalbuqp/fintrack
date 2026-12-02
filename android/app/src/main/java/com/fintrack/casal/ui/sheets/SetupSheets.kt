package com.fintrack.casal.ui.sheets

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.BenefitWallet
import com.fintrack.casal.data.CardInput
import com.fintrack.casal.data.CreditCard
import com.fintrack.casal.data.WalletInput
import com.fintrack.casal.data.moneyInput
import com.fintrack.casal.data.parseMoney
import com.fintrack.casal.ui.components.AppTextField
import com.fintrack.casal.ui.components.CARD_THEMES
import com.fintrack.casal.ui.components.Confirm
import com.fintrack.casal.ui.components.ConfirmDialog
import com.fintrack.casal.ui.components.FieldLabel
import com.fintrack.casal.ui.components.MoneyField
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.Segmented
import com.fintrack.casal.ui.components.SoftButton
import com.fintrack.casal.ui.theme.Pastel

private fun dayOrNull(s: String) = s.toIntOrNull()?.takeIf { it in 1..31 }

/** Cadastro / edição de cartão de crédito. */
@Composable
fun CardSheet(vm: AppViewModel, open: Boolean, card: CreditCard?, onDismiss: () -> Unit) {
    if (!open) return
    val d = vm.dashboard ?: return
    var name by remember(card) { mutableStateOf(card?.name ?: "") }
    var last4 by remember(card) { mutableStateOf(card?.last4Digits ?: "") }
    var brand by remember(card) { mutableStateOf(card?.brand ?: "mastercard") }
    var theme by remember(card) { mutableStateOf(card?.colorGradient ?: CARD_THEMES[0].value) }
    var limit by remember(card) { mutableStateOf(moneyInput(card?.limitTotal)) }
    var closing by remember(card) { mutableStateOf(card?.closingDay?.toString() ?: "") }
    var due by remember(card) { mutableStateOf(card?.dueDay?.toString() ?: "") }
    var owner by remember(card) { mutableStateOf(card?.owner ?: vm.me) }
    var error by remember { mutableStateOf<String?>(null) }
    var confirm by remember { mutableStateOf<Confirm?>(null) }

    fun save() {
        val l = parseMoney(limit)
        val c = dayOrNull(closing)
        val du = dayOrNull(due)
        if (name.isBlank() || !Regex("^\\d{4}$").matches(last4) || l.isNaN() || l <= 0 || c == null || du == null) {
            error = "Confira: nome, 4 últimos dígitos, limite e dias de fechamento/vencimento (1 a 31)."
            return
        }
        vm.mutate(if (card != null) "Cartão atualizado" else "Cartão cadastrado", { if (it) onDismiss() }) {
            it.saveCard(CardInput(name.trim(), last4, brand, theme, l, c, du, owner), card?.id)
        }
    }

    FormSheet(if (card != null) "Editar cartão" else "Novo cartão", onDismiss, footer = {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (card != null) SoftButton("Excluir", {
                confirm = Confirm("Excluir cartão?", "Só dá para excluir um cartão sem compras lançadas.", "Excluir") {
                    vm.mutate("Cartão excluído", { if (it) onDismiss() }) { api -> api.removeCard(card.id) }
                }
            }, danger = true, icon = Icons.Rounded.Delete)
            PrimaryButton(if (vm.busy) "Salvando…" else "Salvar", ::save, Modifier.weight(1f), enabled = !vm.busy)
        }
    }) {
        AppTextField("Nome", name, { name = it.take(40) }, placeholder = "Ex.: Nubank")
        AppTextField("4 últimos dígitos", last4, { last4 = it.filter(Char::isDigit).take(4) }, keyboard = KeyboardType.Number)
        MoneyField("Limite total", limit, { limit = it })
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            AppTextField("Fecha no dia", closing, { closing = it.filter(Char::isDigit).take(2) }, Modifier.weight(1f), keyboard = KeyboardType.Number)
            AppTextField("Vence no dia", due, { due = it.filter(Char::isDigit).take(2) }, Modifier.weight(1f), keyboard = KeyboardType.Number)
        }
        FieldLabel("Bandeira")
        Segmented(brand, listOf("mastercard" to "Master", "visa" to "Visa", "elo" to "Elo", "amex" to "Amex"), { brand = it })
        Spacer(Modifier.height(12.dp))
        FieldLabel("Titular")
        Segmented(owner, listOf("USER" to d.settings.userName, "SPOUSE" to d.settings.spouseName), { owner = it })
        Spacer(Modifier.height(12.dp))
        FieldLabel("Cor")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CARD_THEMES.forEach { t ->
                Box(
                    Modifier.size(40.dp)
                        .background(Brush.linearGradient(listOf(t.from, t.to)), RoundedCornerShape(12.dp))
                        .border(BorderStroke(2.dp, if (theme == t.value) Pastel.Ink else Color.Transparent), RoundedCornerShape(12.dp))
                        .clickable { theme = t.value },
                )
            }
        }
        error?.let { Text(it, Modifier.padding(top = 12.dp), color = Pastel.Expense, fontSize = 13.sp) }
    }
    ConfirmDialog(confirm) { confirm = null }
}

/** Cadastro / edição de carteira de VA ou VR com crédito mensal automático. */
@Composable
fun WalletSheet(vm: AppViewModel, open: Boolean, wallet: BenefitWallet?, onDismiss: () -> Unit) {
    if (!open) return
    val d = vm.dashboard ?: return
    var owner by remember(wallet) { mutableStateOf(wallet?.owner ?: vm.me) }
    var kind by remember(wallet) { mutableStateOf(wallet?.kind ?: "VA") }
    var name by remember(wallet) { mutableStateOf(wallet?.name ?: "") }
    var credit by remember(wallet) { mutableStateOf(moneyInput(wallet?.monthlyCredit)) }
    var creditDay by remember(wallet) { mutableStateOf(wallet?.creditDay?.toString() ?: "") }
    var error by remember { mutableStateOf<String?>(null) }
    var confirm by remember { mutableStateOf<Confirm?>(null) }

    fun save() {
        val v = parseMoney(credit).let { if (it.isNaN() && credit.isBlank()) 0.0 else it }
        val day = dayOrNull(creditDay)
        if (v.isNaN() || v < 0 || day == null) {
            error = "Confira: valor do crédito mensal (pode ser 0) e dia do crédito (1 a 31)."
            return
        }
        val label = name.trim().ifBlank { if (kind == "VA") "Vale-alimentação" else "Vale-refeição" }
        vm.mutate(if (wallet != null) "Carteira atualizada" else "Carteira criada", { if (it) onDismiss() }) {
            it.saveWallet(WalletInput(owner, kind, label, v, day, wallet?.startMonth ?: vm.month), wallet?.id)
        }
    }

    FormSheet(if (wallet != null) "Editar carteira" else "Nova carteira VA/VR", onDismiss, footer = {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (wallet != null) SoftButton("Encerrar", {
                confirm = Confirm("Encerrar carteira?", "O crédito mensal para a partir deste mês; o histórico fica.", "Encerrar") {
                    vm.mutate("Carteira encerrada", { if (it) onDismiss() }) { api -> api.removeWallet(wallet.id, vm.month) }
                }
            }, danger = true, icon = Icons.Rounded.Delete)
            PrimaryButton(if (vm.busy) "Salvando…" else "Salvar", ::save, Modifier.weight(1f), enabled = !vm.busy)
        }
    }) {
        FieldLabel("Tipo")
        Segmented(kind, listOf("VA" to "VA · alimentação", "VR" to "VR · refeição"), { kind = it })
        Spacer(Modifier.height(12.dp))
        FieldLabel("De quem é")
        Segmented(owner, listOf("USER" to d.settings.userName, "SPOUSE" to d.settings.spouseName), { owner = it })
        Spacer(Modifier.height(12.dp))
        AppTextField("Nome (opcional)", name, { name = it.take(40) }, placeholder = "Ex.: Flash, Alelo, Ticket…")
        MoneyField("Crédito mensal", credit, { credit = it })
        AppTextField("Dia do crédito", creditDay, { creditDay = it.filter(Char::isDigit).take(2) }, keyboard = KeyboardType.Number)
        Text("O crédito entra sozinho todo mês nesse dia. VA/VR não entra no acerto do casal.", fontSize = 12.sp, color = Pastel.Muted)
        error?.let { Text(it, Modifier.padding(top = 12.dp), color = Pastel.Expense, fontSize = 13.sp) }
    }
    ConfirmDialog(confirm) { confirm = null }
}
