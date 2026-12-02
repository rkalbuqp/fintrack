package com.fintrack.casal.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first

private val Context.dataStore by preferencesDataStore(name = "fintrack")

/** Guarda o endereço da API e a sessão do login; os dados financeiros ficam no servidor (compartilhados pelo casal). */
class ConnectionStore(private val context: Context) {
    private val urlKey = stringPreferencesKey("api_url")
    private val tokenKey = stringPreferencesKey("api_token")
    private val emailKey = stringPreferencesKey("email")
    private val personKey = stringPreferencesKey("me")

    /** Sessão salva, ou null quando ninguém entrou ainda neste celular. */
    suspend fun load(): Connection? {
        val prefs = context.dataStore.data.first()
        val url = prefs[urlKey] ?: return null
        val token = prefs[tokenKey].orEmpty()
        if (token.isBlank()) return null
        return Connection(url, token, prefs[emailKey].orEmpty())
    }

    /** Último endereço usado, para pré-preencher a tela de entrada. */
    suspend fun loadUrl(): String = context.dataStore.data.first()[urlKey].orEmpty()

    suspend fun save(connection: Connection) {
        context.dataStore.edit {
            it[urlKey] = connection.url
            it[tokenKey] = connection.token
            it[emailKey] = connection.email
        }
    }

    /** Sai da conta sem esquecer o endereço do servidor. */
    suspend fun clearSession() {
        context.dataStore.edit {
            it.remove(tokenKey)
            it.remove(emailKey)
        }
    }

    /** Quem está usando este celular ("USER" ou "SPOUSE") — define a visão inicial e quem paga por padrão. */
    suspend fun loadPerson(): String = context.dataStore.data.first()[personKey] ?: "USER"

    suspend fun savePerson(person: String) {
        context.dataStore.edit { it[personKey] = person }
    }
}
