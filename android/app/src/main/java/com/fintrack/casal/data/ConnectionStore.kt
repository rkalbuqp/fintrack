package com.fintrack.casal.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first

private val Context.dataStore by preferencesDataStore(name = "fintrack")

/** Guarda só o endereço da API e o token; os dados financeiros ficam no servidor (compartilhados pelo casal). */
class ConnectionStore(private val context: Context) {
    private val urlKey = stringPreferencesKey("api_url")
    private val tokenKey = stringPreferencesKey("api_token")
    private val personKey = stringPreferencesKey("me")

    suspend fun load(): Connection? {
        val prefs = context.dataStore.data.first()
        val url = prefs[urlKey] ?: return null
        return Connection(url, prefs[tokenKey].orEmpty())
    }

    suspend fun save(connection: Connection) {
        context.dataStore.edit {
            it[urlKey] = connection.url
            it[tokenKey] = connection.token
        }
    }

    /** Quem está usando este celular ("USER" ou "SPOUSE") — define a visão inicial e quem paga por padrão. */
    suspend fun loadPerson(): String = context.dataStore.data.first()[personKey] ?: "USER"

    suspend fun savePerson(person: String) {
        context.dataStore.edit { it[personKey] = person }
    }
}
