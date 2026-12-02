package com.fintrack.casal.ui

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CreditCard
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.VolunteerActivism
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.fintrack.casal.AppViewModel
import com.fintrack.casal.Status
import com.fintrack.casal.ui.screens.CardsScreen
import com.fintrack.casal.ui.screens.CoupleScreen
import com.fintrack.casal.ui.screens.GateScreen
import com.fintrack.casal.ui.screens.HomeScreen
import com.fintrack.casal.ui.screens.IncomeScreen
import com.fintrack.casal.ui.screens.SettingsScreen
import com.fintrack.casal.ui.sheets.EntryKind
import com.fintrack.casal.ui.sheets.EntrySheet
import com.fintrack.casal.ui.sheets.PayslipSheet
import com.fintrack.casal.ui.theme.Pastel
import kotlinx.coroutines.launch

private data class Tab(val route: String, val label: String, val icon: ImageVector, val fab: EntryKind)

private val TABS = listOf(
    Tab("home", "Início", Icons.Rounded.Home, EntryKind.Expense),
    Tab("income", "Folha & Rendas", Icons.AutoMirrored.Rounded.ReceiptLong, EntryKind.Income),
    Tab("cards", "Cartões & Fixas", Icons.Rounded.CreditCard, EntryKind.Card),
    Tab("couple", "Casal & Pix", Icons.Rounded.VolunteerActivism, EntryKind.Expense),
)

/** Sentinela para "novo holerite" no estado do bottom sheet. */
private const val NEW_PAYSLIP = "__novo__"

@Composable
fun AppRoot(vm: AppViewModel) {
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val show: (String) -> Unit = { msg -> scope.launch { snackbar.showSnackbar(msg) } }
    LaunchedEffect(Unit) { vm.messageFlow.collect { snackbar.showSnackbar(it) } }

    if (vm.status != Status.Ready || vm.dashboard == null) {
        Scaffold(snackbarHost = { SnackbarHost(snackbar) }, containerColor = Pastel.Cream, contentWindowInsets = WindowInsets(0)) { _ ->
            GateScreen(vm, show)
        }
        return
    }

    val nav = rememberNavController()
    val backStack by nav.currentBackStackEntryAsState()
    val route = backStack?.destination?.route ?: "home"
    val tab = TABS.firstOrNull { it.route == route }
    var entry by remember { mutableStateOf<EntryKind?>(null) }
    var payslip by remember { mutableStateOf<String?>(null) }

    fun go(r: String) = nav.navigate(r) {
        popUpTo(nav.graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }

    val openEntry: (EntryKind) -> Unit = { entry = it }
    val openPayslip: (String?) -> Unit = { payslip = it ?: NEW_PAYSLIP }

    Scaffold(
        containerColor = Pastel.Cream,
        contentWindowInsets = WindowInsets(0),
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            if (tab != null) {
                FloatingActionButton(onClick = { entry = tab.fab }, containerColor = Pastel.Orange, contentColor = Pastel.OnAccent, shape = androidx.compose.foundation.shape.RoundedCornerShape(24.dp), elevation = androidx.compose.material3.FloatingActionButtonDefaults.elevation(2.dp, 2.dp, 2.dp, 2.dp)) {
                    Icon(Icons.Rounded.Add, "Novo lançamento")
                }
            }
        },
        bottomBar = {
            if (tab != null) {
                NavigationBar(containerColor = Color.White, tonalElevation = 0.dp) {
                    TABS.forEach { t ->
                        NavigationBarItem(
                            selected = t.route == route,
                            onClick = { go(t.route) },
                            icon = { Icon(t.icon, null) },
                            label = { Text(t.label, fontSize = 11.sp, maxLines = 1) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = Pastel.OrangeDeep,
                                selectedTextColor = Pastel.OrangeDeep,
                                indicatorColor = Pastel.Blush,
                                unselectedIconColor = Pastel.Muted,
                                unselectedTextColor = Pastel.Muted,
                            ),
                        )
                    }
                }
            }
        },
    ) { padding ->
        NavHost(nav, startDestination = "home", modifier = Modifier.fillMaxSize()) {
            composable("home") {
                HomeScreen(vm, padding, openEntry, openSettings = { nav.navigate("settings") }, openCards = { go("cards") }, openPayslip = { payslip = it })
            }
            composable("income") { IncomeScreen(vm, padding, openEntry, openPayslip) }
            composable("cards") { CardsScreen(vm, padding, openEntry) }
            composable("couple") { CoupleScreen(vm, padding, show) }
            composable("settings") { SettingsScreen(vm, onBack = { nav.popBackStack() }, onMessage = show) }
        }
    }

    entry?.let { kind -> EntrySheet(vm, kind) { entry = null } }
    payslip?.let { id -> PayslipSheet(vm, id.takeIf { it != NEW_PAYSLIP }) { payslip = null } }
}
