package com.fintrack.casal.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Power
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.Status
import com.fintrack.casal.data.DEFAULT_API_URL
import com.fintrack.casal.ui.components.AppTextField
import com.fintrack.casal.ui.components.PrimaryButton
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.oliver.OliverAvatar
import com.fintrack.casal.ui.theme.Pastel
import kotlinx.coroutines.launch

/** Primeiro uso ou sessão caída: o Oliver pede e-mail e senha. */
@Composable
fun GateScreen(vm: AppViewModel, onMessage: (String) -> Unit) {
    if (vm.status == Status.Booting || vm.status == Status.Loading) {
        Column(Modifier.fillMaxSize().background(Pastel.Cream), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            OliverAvatar("calm_proud", "none", size = 160.dp)
            Spacer(Modifier.height(16.dp))
            CircularProgressIndicator(color = Pastel.OrangeDeep, trackColor = Pastel.Blush)
        }
        return
    }
    // Já entrou antes, mas o servidor não respondeu: só oferece tentar de novo.
    val offline = vm.status == Status.Error && vm.connection != null
    Column(
        Modifier.fillMaxSize().background(Pastel.Cream).verticalScroll(rememberScrollState()).statusBarsPadding().imePadding().padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        OliverAvatar("curious", "none", size = 170.dp)
        Text("Oi! Eu sou o Oliver", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(top = 8.dp))
        Text(
            if (offline) "Não consegui falar com o servidor: ${vm.error}"
            else "Entre com o seu e-mail e a sua senha. Cada um usa a sua conta no seu celular e vê as mesmas contas do casal.",
            Modifier.padding(top = 6.dp, bottom = 18.dp),
            textAlign = TextAlign.Center, fontSize = 14.sp, color = Pastel.Muted,
        )
        if (offline) {
            PrimaryButton("Tentar de novo", vm::retry, icon = Icons.Rounded.Power)
        } else {
            SoftCard { LoginForm(vm, onMessage) }
        }
    }
}

/** E-mail, senha e, se precisar, o endereço do servidor. */
@Composable
private fun LoginForm(vm: AppViewModel, onMessage: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var url by remember { mutableStateOf(vm.serverUrl) }
    var showUrl by remember { mutableStateOf(false) }
    var entering by remember { mutableStateOf(false) }

    AppTextField("E-mail", email, { email = it.trim() }, placeholder = "voce@exemplo.com", keyboard = KeyboardType.Email)
    AppTextField("Senha", password, { password = it }, keyboard = KeyboardType.Password, visualPassword = true)
    if (showUrl) {
        AppTextField("Endereço do servidor", url, { url = it }, placeholder = DEFAULT_API_URL, keyboard = KeyboardType.Uri)
    } else {
        TextButton({ showUrl = true }, Modifier.padding(top = 4.dp)) { Text("Mudar o endereço do servidor", fontSize = 13.sp) }
    }
    Text(
        "Seus lançamentos ficam no servidor e aparecem igual nos dois celulares.",
        Modifier.padding(top = 8.dp, bottom = 12.dp), fontSize = 12.sp, color = Pastel.Muted,
    )
    PrimaryButton(if (entering) "Entrando…" else "Entrar", {
        if (email.isBlank() || password.isBlank()) {
            onMessage("Preencha o e-mail e a senha")
            return@PrimaryButton
        }
        if (!url.trim().startsWith("http://") && !url.trim().startsWith("https://")) {
            onMessage("O endereço do servidor precisa começar com http:// ou https://")
            return@PrimaryButton
        }
        entering = true
        scope.launch {
            vm.login(url, email, password).fold(
                onSuccess = { onMessage("Oi, ${it.name.ifBlank { it.email }}! 🌷") },
                onFailure = { onMessage(it.message ?: "Não consegui entrar") },
            )
            entering = false
        }
    }, enabled = !entering, icon = Icons.Rounded.Power)
}
