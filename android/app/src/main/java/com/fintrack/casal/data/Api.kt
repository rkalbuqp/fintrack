package com.fintrack.casal.data

import java.io.IOException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.serializer
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody

/** Endereço do servidor público do Fintrack (dá para trocar em Ajustes). */
const val DEFAULT_API_URL = "https://fintrack-production-da268b38.up.railway.app"

/**
 * Endereço da API Node.js + SQLite e o token da sessão guardados no aparelho.
 * O token vem do login (e-mail e senha) e vale só para este celular.
 */
data class Connection(val url: String, val token: String, val email: String = "")

class ApiException(val status: Int, message: String) : Exception(message)

val AppJson = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
    coerceInputValues = true
    encodeDefaults = true
}

/** Cliente REST do Fintrack — os mesmos endpoints usados pelo site. */
class FintrackApi(private val connection: Connection) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private suspend fun <T> call(method: String, path: String, bodyJson: String?, out: KSerializer<T>): T = withContext(Dispatchers.IO) {
        val builder = Request.Builder()
            .url("${connection.url}/api$path")
            .header("Accept", "application/json")
        if (connection.token.isNotBlank()) builder.header("Authorization", "Bearer ${connection.token}")
        val body = bodyJson?.toRequestBody(jsonType) ?: if (method == "POST" || method == "PUT") "{}".toRequestBody(jsonType) else null
        builder.method(method, body)
        val response = try {
            client.newCall(builder.build()).execute()
        } catch (e: IOException) {
            throw ApiException(0, "Sem conexão com ${connection.url}. Confira o endereço e a internet.")
        }
        response.use { res ->
            val text = res.body?.string().orEmpty()
            if (!res.isSuccessful) {
                // O servidor responde em português ("E-mail ou senha não conferem", campos inválidos…).
                serverMessage(text)?.let { throw ApiException(res.code, it) }
                if (res.code == 401) throw ApiException(401, "A sessão expirou. Entre de novo.")
                throw ApiException(res.code, "Erro ${res.code}")
            }
            AppJson.decodeFromString(out, text.ifBlank { "{}" })
        }
    }

    /** Mensagem de erro que o servidor mandou (null quando não deu para ler a resposta). */
    private fun serverMessage(text: String): String? = try {
        val obj = AppJson.parseToJsonElement(text).jsonObject
        val error = obj["error"]?.jsonPrimitive?.contentOrNull
        val fields = (obj["fields"] as? JsonObject)?.entries?.joinToString("; ") { (k, v) -> "$k: ${v.jsonPrimitive.contentOrNull}" }
        when {
            error.isNullOrBlank() -> null
            fields.isNullOrBlank() -> error
            else -> "$error ($fields)"
        }
    } catch (_: Exception) {
        null
    }

    private suspend inline fun <reified T> get(path: String): T = call("GET", path, null, serializer<T>())
    private suspend inline fun <reified I, reified T> send(method: String, path: String, input: I): T =
        call(method, path, AppJson.encodeToString(serializer<I>(), input), serializer<T>())
    private suspend fun delete(path: String): JsonObject = call("DELETE", path, null, JsonObject.serializer())

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")
    private fun idPath(base: String, id: String?) = if (id == null) base else "$base/${enc(id)}"
    private fun verb(id: String?) = if (id == null) "POST" else "PUT"

    /** Entrada do app: devolve o token da sessão e quem entrou. */
    suspend fun login(email: String, password: String): LoginResponse = send("POST", "/auth/login", LoginRequest(email, password))
    suspend fun logout() = delete("/auth/logout")

    suspend fun dashboard(month: String, scope: String): Dashboard = get("/dashboard?month=$month&scope=$scope")
    suspend fun installments(expenseId: String): List<CardInstallment> = get("/card-expenses/${enc(expenseId)}/installments")

    suspend fun saveSettings(s: CoupleSettings): CoupleSettings = send("PUT", "/settings", s)

    suspend fun saveTransaction(input: TransactionInput, id: String? = null): JsonObject = send(verb(id), idPath("/transactions", id), input)
    suspend fun removeTransaction(id: String) = delete("/transactions/${enc(id)}")

    suspend fun saveIncome(input: IncomeInput, id: String? = null): JsonObject = send(verb(id), idPath("/incomes", id), input)
    suspend fun removeIncome(id: String, fromMonth: String) = delete("/incomes/${enc(id)}?fromMonth=$fromMonth")

    suspend fun saveFixed(input: FixedExpenseInput, id: String? = null): JsonObject = send(verb(id), idPath("/fixed-expenses", id), input)
    suspend fun setFixedPaid(id: String, month: String, paid: Boolean): JsonObject = send("PUT", "/fixed-expenses/${enc(id)}/payments/$month", PaidPatch(paid))
    suspend fun removeFixed(id: String, fromMonth: String) = delete("/fixed-expenses/${enc(id)}?fromMonth=$fromMonth")

    suspend fun saveCard(input: CardInput, id: String? = null): JsonObject = send(verb(id), idPath("/cards", id), input)
    suspend fun removeCard(id: String) = delete("/cards/${enc(id)}")

    suspend fun saveCardExpense(input: CardExpenseInput, id: String? = null): CardExpenseSaved = send(verb(id), idPath("/card-expenses", id), input)
    suspend fun removeCardExpense(id: String) = delete("/card-expenses/${enc(id)}")
    suspend fun updateInstallment(id: String, amount: Double): CardInstallment = send("PUT", "/card-installments/${enc(id)}", AmountPatch(amount))
    suspend fun removeInstallment(id: String): InstallmentRemoved = call("DELETE", "/card-installments/${enc(id)}", null, InstallmentRemoved.serializer())

    suspend fun saveWallet(input: WalletInput, id: String? = null): JsonObject = send(verb(id), idPath("/benefit-wallets", id), input)
    suspend fun removeWallet(id: String, fromMonth: String) = delete("/benefit-wallets/${enc(id)}?fromMonth=$fromMonth")
    suspend fun saveBenefitTx(input: BenefitTxInput, id: String? = null): JsonObject = send(verb(id), idPath("/benefit-transactions", id), input)
    suspend fun removeBenefitTx(id: String) = delete("/benefit-transactions/${enc(id)}")

    suspend fun savePayslip(input: PayslipInput, id: String? = null): JsonObject = send(verb(id), idPath("/payslips", id), input)
    suspend fun removePayslip(id: String) = delete("/payslips/${enc(id)}")
    suspend fun parsePayslip(text: String): ParsedPayslip = send("POST", "/payslips/parse", ParseRequest(text))

    suspend fun recordSettlement(input: SettlementInput): JsonObject = send("POST", "/settlements", input)
    suspend fun removeSettlement(month: String) = delete("/settlements/$month")
}
