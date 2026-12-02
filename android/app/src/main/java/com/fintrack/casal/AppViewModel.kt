package com.fintrack.casal

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.fintrack.casal.data.ApiException
import com.fintrack.casal.data.Connection
import com.fintrack.casal.data.ConnectionStore
import com.fintrack.casal.data.Dashboard
import com.fintrack.casal.data.FintrackApi
import com.fintrack.casal.data.ServerInfo
import com.fintrack.casal.data.currentMonth
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.launch

enum class Status { Booting, NeedsSetup, Loading, Ready, Error }

/** Estado do app: conexão, mês e visão escolhidos, e o painel do mês vindo de /api/dashboard. */
class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val store = ConnectionStore(app)
    private var api: FintrackApi? = null
    private var loadJob: Job? = null

    var status by mutableStateOf(Status.Booting); private set
    var error by mutableStateOf<String?>(null); private set
    var refreshing by mutableStateOf(false); private set
    var dashboard by mutableStateOf<Dashboard?>(null); private set
    var connection by mutableStateOf<Connection?>(null); private set
    var month by mutableStateOf(currentMonth()); private set
    var scope by mutableStateOf("COUPLE"); private set
    /** Quem usa este celular: "USER" ou "SPOUSE". */
    var me by mutableStateOf("USER"); private set
    var busy by mutableStateOf(false); private set

    private val messages = Channel<String>(Channel.BUFFERED)
    val messageFlow = messages.receiveAsFlow()

    init {
        viewModelScope.launch {
            me = store.loadPerson()
            val conn = store.load()
            if (conn == null) status = Status.NeedsSetup else connect(conn)
        }
    }

    private suspend fun connect(conn: Connection) {
        connection = conn
        api = FintrackApi(conn)
        status = Status.Loading
        try {
            dashboard = api!!.dashboard(month, scope)
            error = null
            status = Status.Ready
        } catch (e: Exception) {
            error = e.message
            status = Status.Error
        }
    }

    /** Testa a conexão e, se der certo, salva e carrega. */
    suspend fun testAndSave(url: String, token: String): Result<ServerInfo> {
        val conn = Connection(url.trim().trimEnd('/'), token.trim())
        return try {
            val info = FintrackApi(conn).info()
            store.save(conn)
            connect(conn)
            Result.success(info)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun retry() {
        val conn = connection ?: return
        viewModelScope.launch { connect(conn) }
    }

    fun changeMonth(m: String) {
        month = m
        reload()
    }

    fun changeScope(s: String) {
        scope = s
        reload()
    }

    fun changeMe(person: String) {
        me = person
        viewModelScope.launch { store.savePerson(person) }
    }

    private fun reload() {
        val client = api ?: return
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            try {
                dashboard = client.dashboard(month, scope)
            } catch (e: Exception) {
                if (e !is kotlinx.coroutines.CancellationException) messages.send(e.message ?: "Falha ao carregar")
            }
        }
    }

    /** Puxar para atualizar. */
    fun refresh() {
        val client = api ?: return
        viewModelScope.launch {
            refreshing = true
            try {
                dashboard = client.dashboard(month, scope)
                if (status != Status.Ready) status = Status.Ready
            } catch (e: Exception) {
                messages.send(e.message ?: "Falha ao atualizar")
            } finally {
                refreshing = false
            }
        }
    }

    /**
     * Executa uma gravação na API e recarrega o mês. [onDone] recebe true se deu certo.
     * Erros viram mensagem na tela (snackbar).
     */
    fun mutate(success: String? = null, onDone: (Boolean) -> Unit = {}, work: suspend (FintrackApi) -> Unit) {
        val client = api ?: return
        viewModelScope.launch {
            busy = true
            val ok = try {
                work(client)
                dashboard = client.dashboard(month, scope)
                success?.let { messages.send(it) }
                true
            } catch (e: ApiException) {
                messages.send(e.message ?: "Não deu certo")
                false
            } catch (e: Exception) {
                messages.send(e.message ?: "Não deu certo")
                false
            } finally {
                busy = false
            }
            onDone(ok)
        }
    }

    /** Chamada de leitura avulsa (ex.: série de parcelas, leitura do holerite colado). */
    fun <T> query(work: suspend (FintrackApi) -> T, onResult: (T) -> Unit) {
        val client = api ?: return
        viewModelScope.launch {
            try {
                onResult(work(client))
            } catch (e: Exception) {
                messages.send(e.message ?: "Não deu certo")
            }
        }
    }
}
