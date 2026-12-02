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
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.Status
import com.fintrack.casal.ui.components.SoftCard
import com.fintrack.casal.ui.oliver.OliverAvatar
import com.fintrack.casal.ui.theme.Pastel

/** Primeiro uso ou servidor fora do ar: o Oliver pede o endereço da API. */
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
    Column(
        Modifier.fillMaxSize().background(Pastel.Cream).verticalScroll(rememberScrollState()).statusBarsPadding().imePadding().padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        OliverAvatar("curious", "none", size = 170.dp)
        Text("Oi! Eu sou o Oliver", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(top = 8.dp))
        Text(
            if (vm.status == Status.Error) "Não consegui falar com o servidor: ${vm.error}"
            else "Para começar, me diga onde está a API do Fintrack. Os dados ficam no banco do servidor, compartilhados entre os dois celulares.",
            Modifier.padding(top = 6.dp, bottom = 18.dp),
            textAlign = TextAlign.Center, fontSize = 14.sp, color = Pastel.Muted,
        )
        SoftCard { ConnectionForm(vm, onMessage) }
        if (vm.status == Status.Error) TextButton(onClick = vm::retry) { Text("Tentar de novo") }
    }
}
