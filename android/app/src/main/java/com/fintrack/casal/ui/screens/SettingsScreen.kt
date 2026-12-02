package com.fintrack.casal.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Power
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.data.CoupleSettings
import com.fintrack.casal.ui.components.AppTextField
import com.fintrack.casal.ui.components.ChipChoice
import com.fintrack.casal.ui.components.FieldLabel
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.SectionTitle
import com.fintrack.casal.ui.components.Segmented
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.oliver.MOOD_LABEL
import com.fintrack.casal.ui.oliver.OUTFIT_LABEL
import com.fintrack.casal.ui.oliver.OliverAvatar
import com.fintrack.casal.ui.oliver.festiveRes
import com.fintrack.casal.ui.theme.Pastel
import kotlinx.coroutines.launch

/** Endereço da API + token. Usado no primeiro acesso e em Ajustes. */
@Composable
fun ConnectionForm(vm: AppViewModel, onMessage: (String) -> Unit, onConnected: () -> Unit = {}) {
    val scope = rememberCoroutineScope()
    var url by remember { mutableStateOf(vm.connection?.url ?: "") }
    var token by remember { mutableStateOf(vm.connection?.token ?: "") }
    var testing by remember { mutableStateOf(false) }
    AppTextField("Endereço da API", url, { url = it }, placeholder = "https://fintrack.seudominio.com", keyboard = KeyboardType.Uri)
    AppTextField("Token (API_TOKEN do .env)", token, { token = it }, keyboard = KeyboardType.Password, visualPassword = true)
    Text(
        "Use o mesmo endereço e token nos dois celulares: os dados ficam no servidor e os dois veem tudo igual. " +
            "No emulador, a API do seu computador fica em http://10.0.2.2:3333.",
        Modifier.padding(bottom = 12.dp), fontSize = 12.sp, color = Pastel.Muted,
    )
    PrimaryButton(if (testing) "Testando…" else "Testar e salvar", {
        val clean = url.trim().trimEnd('/')
        if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
            onMessage("Use um endereço que comece com http:// ou https://")
            return@PrimaryButton
        }
        testing = true
        scope.launch {
            vm.testAndSave(clean, token).fold(
                onSuccess = {
                    onMessage("Conectado ✓ (banco v${it.schemaVersion}${if (it.authRequired) ", com token" else ""})")
                    onConnected()
                },
                onFailure = { onMessage("Não conectou: ${it.message}") },
            )
            testing = false
        }
    }, enabled = !testing, icon = Icons.Rounded.Power)
}

@Composable
fun SettingsScreen(vm: AppViewModel, onBack: () -> Unit, onMessage: (String) -> Unit) {
    val current = vm.dashboard?.settings ?: CoupleSettings()
    var userName by remember { mutableStateOf(current.userName) }
    var spouseName by remember { mutableStateOf(current.spouseName) }
    var share by remember { mutableStateOf(current.userSharePercent.toString()) }
    var datingDay by remember { mutableStateOf(current.datingDay.toString()) }
    var weddingDay by remember { mutableStateOf(current.weddingDay.toString()) }
    var weddingMonth by remember { mutableStateOf(current.weddingMonth.toString()) }
    var weddingYear by remember { mutableStateOf(current.weddingYear?.toString() ?: "") }
    var mood by remember { mutableStateOf("joy") }
    var outfit by remember { mutableStateOf("christmas") }
    LaunchedEffect(current) {
        userName = current.userName
        spouseName = current.spouseName
    }
    val digits = { s: String, max: Int -> s.filter { it.isDigit() }.take(max) }

    Column(
        Modifier.fillMaxSize().background(Pastel.Cream).verticalScroll(rememberScrollState())
            .statusBarsPadding().navigationBarsPadding().padding(horizontal = 16.dp, vertical = 8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Voltar", tint = Pastel.Ink) }
            Text("Ajustes", style = MaterialTheme.typography.headlineMedium)
        }

        SectionTitle("Quem usa este celular")
        SoftCard {
            Segmented(vm.me, listOf("USER" to current.userName, "SPOUSE" to current.spouseName), vm::changeMe)
            Text("Define quem paga por padrão nos lançamentos feitos aqui.", Modifier.padding(top = 8.dp), fontSize = 12.sp, color = Pastel.Muted)
        }

        SectionTitle("Servidor")
        SoftCard { ConnectionForm(vm, onMessage) }

        SectionTitle("O casal")
        SoftCard {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                AppTextField("Você", userName, { userName = it.take(40) }, Modifier.weight(1f))
                AppTextField("Cônjuge", spouseName, { spouseName = it.take(40) }, Modifier.weight(1f))
            }
            val pct = share.toIntOrNull() ?: 0
            AppTextField("Parte de ${userName.ifBlank { "você" }} na sobra (%) — ${spouseName.ifBlank { "cônjuge" }} fica com ${100 - pct}%", share, { share = digits(it, 3) }, keyboard = KeyboardType.Number)
            AppTextField("Dia do mesversário de namoro", datingDay, { datingDay = digits(it, 2) }, keyboard = KeyboardType.Number)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                AppTextField("Casamento: dia", weddingDay, { weddingDay = digits(it, 2) }, Modifier.weight(1f), keyboard = KeyboardType.Number)
                AppTextField("mês", weddingMonth, { weddingMonth = digits(it, 2) }, Modifier.weight(1f), keyboard = KeyboardType.Number)
                AppTextField("ano", weddingYear, { weddingYear = digits(it, 4) }, Modifier.weight(1f), placeholder = "opcional", keyboard = KeyboardType.Number)
            }
            Text(
                "O Oliver comemora todo dia ${datingDay.ifBlank { "16" }} (namoro), todo dia ${weddingDay.ifBlank { "29" }} (casamento; em fevereiro sem dia 29, no dia 28) " +
                    "e faz festa grande em ${weddingDay.ifBlank { "29" }}/${weddingMonth.ifBlank { "7" }.padStart(2, '0')}.",
                Modifier.padding(bottom = 12.dp), fontSize = 12.sp, color = Pastel.Muted,
            )
            PrimaryButton("Salvar", {
                val p = share.toIntOrNull()
                val dd = datingDay.toIntOrNull()
                val wd = weddingDay.toIntOrNull()
                val wm = weddingMonth.toIntOrNull()
                val wy = weddingYear.toIntOrNull()
                if (userName.isBlank() || spouseName.isBlank() || p == null || p !in 0..100 || dd == null || dd !in 1..31 ||
                    wd == null || wd !in 1..31 || wm == null || wm !in 1..12 || (weddingYear.isNotBlank() && (wy == null || wy !in 1950..2100))
                ) {
                    onMessage("Confira: nomes, divisão de 0 a 100%, dias de 1 a 31, mês de 1 a 12")
                    return@PrimaryButton
                }
                vm.mutate("Ajustes salvos") { it.saveSettings(CoupleSettings(userName.trim(), spouseName.trim(), p, dd, wd, wm, wy)) }
            })
        }

        SectionTitle("Oliver — prévia das roupas")
        SoftCard(tint = Pastel.Peach) {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { OliverAvatar(mood, outfit, size = 200.dp) }
            FieldLabel("Humor")
            ChipChoice(mood, MOOD_LABEL.toList(), { mood = it })
            Spacer(Modifier.height(10.dp))
            FieldLabel("Época")
            ChipChoice(outfit, OUTFIT_LABEL.toList(), { outfit = it })
            festiveRes(outfit)?.let { res ->
                Row(
                    Modifier.padding(top = 12.dp).fillMaxWidth().background(androidx.compose.ui.graphics.Color.White.copy(alpha = 0.7f), RoundedCornerShape(16.dp)).padding(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Image(painterResource(res), null, Modifier.size(72.dp))
                    Text("Adesivo da época, usado nas datas especiais.", Modifier.padding(start = 10.dp), fontSize = 12.sp, color = Pastel.Muted)
                }
            }
        }
        Spacer(Modifier.height(32.dp))
    }
}
