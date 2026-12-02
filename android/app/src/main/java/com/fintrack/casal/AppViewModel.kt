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
import com.fintrack.casal.data.DEFAULT_API_URL
import com.fintrack.casal.data.Dashboard
import com.fintrack.casal.data.FintrackApi
import com.fintrack.casal.data.SessionUser
import com.fintrack.casal.data.currentMonth
import kotlinx.coroutines.CancellationException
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
    /** Endereço do servidor, pré-preenchido na tela de entrada. */
    var serverUrl by mutableStateOf(DEFAULT_API_URL); private set
    var month by mutableStateOf(currentMonth()); private set
    var scope by mutableStateOf("COUPLE"); private set
    /** Quem está usando este celular: "USER" ou "SPOUSE" (vem da conta que entrou). */
    var me by mutableStateOf("USER"); private set
    var busy by mutableStateOf(false); private set

    private val messages = Channel<String>(Channel.BUFFERED)
    val messageFlow = messages.receiveAsFlow()

    init {
        viewModelScope.launch {
            me = store.loadPerson()
            store.loadUrl().takeIf { it.isNotBlank() }?.let { serverUrl = it }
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
        } catch (e: ApiException) {
            if (e.status == 401) {
                // Sessão expirada (ou senha trocada no servidor): volta para a tela de entrada.
                store.clearSession()
                api = null
                connection = null
                serverUrl = conn.url
                status = Status.NeedsSetup
                messages.send("Sua sessão expirou. Entre de novo.")
            } else {
                error = e.message
                status = Status.Error
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            error = e.message
            status = Status.Error
        }
    }

    /**
     * Entra com e-mail e senha. Dando certo, guarda a sessão no aparelho e carrega o mês.
     * A conta define a pessoa deste celular (USER ou SPOUSE), usada como padrão nos lançamentos.
     * Roda no viewModelScope para não ser cancelado quando a tela de login sair da composição.
     */
    fun login(url: String, email: String, password: String, onResult: (Result<SessionUser>) -> Unit) {
        viewModelScope.launch {
            val clean = url.trim().trimEnd('/')
            val result = try {
                val response = FintrackApi(Connection(clean, "")).login(email.trim(), password)
                val conn = Connection(clean, response.token, response.user.email.ifBlank { email.trim().lowercase() })
                store.save(conn)
                serverUrl = clean
                me = response.user.person.ifBlank { "USER" }
                store.savePerson(me)
                connect(conn)
                Result.success(response.user)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Result.failure(e)
            }
            onResult(result)
        }
    }

    /** Sai da conta neste celular (e encerra a sessão no servidor). */
    fun logout() {
        val client = api
        viewModelScope.launch {
            try {
                client?.logout()
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                // Sem internet ainda assim sai: o token deixa de ser usado aqui.
            }
            store.clearSession()
            loadJob?.cancel()
            api = null
            dashboard = null
            connection = null
            error = null
            status = Status.NeedsSetup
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
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                messages.send(e.message ?: "Falha ao atualizar")
            } finally {
                refreshing = false
            }
        }
    }

    /**
     * Executa uma gravação na API e recarrega o mês. [onDone] recebe true se a gravação deu certo
     * (o recarregamento pode falhar sem invalidar o salvamento).
     * Erros viram mensagem na tela (snackbar).
     */
    fun mutate(success: String? = null, onDone: (Boolean) -> Unit = {}, work: suspend (FintrackApi) -> Unit) {
        val client = api ?: return
        viewModelScope.launch {
            busy = true
            val saved = try {
                work(client)
                true
            } catch (e: CancellationException) {
                throw e
            } catch (e: ApiException) {
                messages.send(e.message ?: "Não deu certo")
                false
            } catch (e: Exception) {
                messages.send(e.message ?: "Não deu certo")
                false
            }
            if (saved) {
                // Recarrega o mês; se falhar, o dado já está salvo no servidor — só avisa.
                try {
                    dashboard = client.dashboard(month, scope)
                } catch (e: CancellationException) {
                    throw e
                } catch (_: Exception) {
                    // Ignora: o salvamento já aconteceu.
                }
                success?.let { messages.send(it) }
            }
            busy = false
            onDone(saved)
        }
    }

    /** Chamada de leitura avulsa (ex.: série de parcelas, leitura do holerite colado). */
    fun <T> query(work: suspend (FintrackApi) -> T, onResult: (T) -> Unit) {
        val client = api ?: return
        viewModelScope.launch {
            try {
                onResult(work(client))
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                messages.send(e.message ?: "Não deu certo")
            }
        }
    }
}
