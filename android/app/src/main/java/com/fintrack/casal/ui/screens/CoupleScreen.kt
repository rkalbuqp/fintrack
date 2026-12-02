package com.fintrack.casal.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.VolunteerActivism
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.SettlementInput
import com.fintrack.casal.data.SettlementLine
import com.fintrack.casal.data.formatBRL
import com.fintrack.casal.data.monthLabel
import com.fintrack.casal.data.personName
import com.fintrack.casal.ui.components.Badge
import com.fintrack.casal.ui.components.Confirm
import com.fintrack.casal.ui.components.ConfirmDialog
import com.fintrack.casal.ui.components.Divider
import com.fintrack.casal.ui.components.MoneyText
import com.fintrack.casal.ui.components.MonthBar
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.SectionTitle
import com.fintrack.casal.ui.components.SoftButton
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.components.Tone
import com.fintrack.casal.ui.components.ValueLine
import com.fintrack.casal.ui.theme.Pastel
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter

@Composable
fun CoupleScreen(vm: AppViewModel, padding: PaddingValues, showMessage: (String) -> Unit) {
    val d = vm.dashboard ?: return
    val s = d.settlement
    val clipboard = LocalClipboardManager.current
    var confirm by remember { mutableStateOf<Confirm?>(null) }
    val name = { p: String -> personName(p, d.settings) }
    val share = d.settings.userSharePercent
    val done = s.recorded != null && !s.recordedOutdated

    TabScreen(vm, "Casal & Pix", "Quem manda quanto para quem no fim do mês", padding) {
        MonthBar(vm.month, vm::changeMonth)
        Spacer(Modifier.height(14.dp))

        SoftCard(tint = if (done) Pastel.Mint else Pastel.Peach) {
            val t = s.transfer
            if (t != null) {
                Text("Pix do acerto", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Pastel.Muted)
                Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(name(t.from), fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Pastel.Ink)
                    Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, Modifier.padding(horizontal = 8.dp), tint = Pastel.Ink)
                    Text(name(t.to), fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Pastel.Ink)
                }
                MoneyText(t.amount, color = Pastel.Pix, fontSize = 30.sp, weight = FontWeight.ExtraBold)
                s.recorded?.let { r ->
                    if (done) {
                        val date = runCatching { OffsetDateTime.parse(r.settledAt).format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) }.getOrDefault("")
                        Badge("Pix feito em $date", Tone.Mint)
                    } else {
                        Text(
                            "Registrado ${formatBRL(r.amount)}, mas os lançamentos mudaram depois. Confira e marque de novo.",
                            fontSize = 12.sp, color = Pastel.Va,
                        )
                    }
                }
                Spacer(Modifier.height(12.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (!done) {
                        PrimaryButton("Marcar Pix como feito", {
                            confirm = Confirm("Marcar Pix como feito?", "${name(t.from)} enviou ${formatBRL(t.amount)} para ${name(t.to)}.", "Marcar", danger = false) {
                                vm.mutate("Acerto registrado 💸") { it.recordSettlement(SettlementInput(vm.month, t.from, t.to, t.amount)) }
                            }
                        }, icon = Icons.Rounded.VolunteerActivism)
                    }
                    SoftButton("Copiar resumo", {
                        clipboard.setText(
                            AnnotatedString(
                                "Acerto Fintrack — ${monthLabel(vm.month)}\n${name(t.from)} → ${name(t.to)}: ${formatBRL(t.amount)}\n" +
                                    "Saldo Livre do casal: ${formatBRL(s.surplus)} ($share% / ${100 - share}%)",
                            ),
                        )
                        showMessage("Resumo copiado — é só colar na conversa ou na descrição do Pix")
                    }, Modifier.fillMaxWidth(), icon = Icons.Rounded.ContentCopy)
                    if (s.recorded != null) {
                        SoftButton("Desfazer registro", {
                            confirm = Confirm("Desfazer o registro?", "O acerto de ${monthLabel(vm.month)} volta a ficar em aberto.", "Desfazer") {
                                vm.mutate("Registro desfeito") { it.removeSettlement(vm.month) }
                            }
                        }, Modifier.fillMaxWidth(), icon = Icons.AutoMirrored.Rounded.Undo)
                    }
                }
            } else {
                Text("Tudo certo, ninguém deve nada 🤝", fontWeight = FontWeight.Bold, fontSize = 17.sp, color = Pastel.Ink)
                Text("Cada um já ficou com a parte combinada do Saldo Livre ($share% / ${100 - share}%).", fontSize = 13.sp, color = Pastel.Muted)
            }
        }

        SectionTitle("Como chegamos nesse valor")
        SoftCard {
            ValueLine("Entradas recebidas do casal", s.totalIncome)
            if (s.jointIncome > 0) ValueLine("das quais conjuntas", s.jointIncome, muted = true)
            ValueLine("Despesas pagas no mês", -s.totalShared)
            ValueLine("contas fixas", -s.sharedBreakdown.fixed, muted = true)
            ValueLine("cartões", -s.sharedBreakdown.cards, muted = true)
            ValueLine("pix, débito e dinheiro", -s.sharedBreakdown.variable, muted = true)
            Divider()
            ValueLine("Saldo Livre a dividir", s.surplus, strong = true)
            Text(
                "VA/VR não entram. Ninguém adianta dinheiro: o Pix só acerta quem ficou com mais do que a sua parte do Saldo Livre.",
                Modifier.padding(top = 8.dp), fontSize = 11.sp, color = Pastel.Muted,
            )
        }

        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            s.lines["USER"]?.let { PersonCard(it, name("USER"), share, Modifier.weight(1f)) }
            s.lines["SPOUSE"]?.let { PersonCard(it, name("SPOUSE"), 100 - share, Modifier.weight(1f)) }
        }

        if (d.settlements.isNotEmpty()) {
            SectionTitle("Acertos registrados")
            SoftCard {
                d.settlements.take(12).forEach { h ->
                    Row(Modifier.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("${monthLabel(h.month)} · ${name(h.fromPerson)} → ${name(h.toPerson)}", Modifier.weight(1f), fontSize = 13.sp, color = Pastel.Ink)
                        MoneyText(h.amount, color = Pastel.Pix, fontSize = 13.sp)
                    }
                }
            }
        }
    }
    ConfirmDialog(confirm) { confirm = null }
}

@Composable
private fun PersonCard(line: SettlementLine, name: String, pct: Int, modifier: Modifier) {
    SoftCard(modifier) {
        Text(name, fontWeight = FontWeight.Bold, color = Pastel.Ink)
        Text("$pct% do Saldo Livre", fontSize = 11.sp, color = Pastel.Muted)
        Small("entrou", line.income)
        Small("pagou no mês", line.sharedPaid)
        Small("ficou com", line.position)
        Small("parte combinada", line.target)
        val diff = line.difference
        Text(
            when {
                diff > 0.004 -> "envia ${formatBRL(diff)}"
                diff < -0.004 -> "recebe ${formatBRL(-diff)}"
                else -> "zerado"
            },
            Modifier.padding(top = 4.dp),
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = if (diff > 0.004) Pastel.Expense else if (diff < -0.004) Pastel.Income else Pastel.Muted,
        )
    }
}

@Composable
private fun Small(label: String, value: Double) {
    Row(Modifier.fillMaxWidth().padding(top = 3.dp)) {
        Text(label, Modifier.weight(1f), fontSize = 11.sp, color = Pastel.Muted)
        Text(formatBRL(value), fontSize = 11.sp, color = Pastel.Ink)
    }
}
