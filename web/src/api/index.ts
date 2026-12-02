import type { FinanceBackend } from './backend';
import { httpBackend } from './httpBackend';

/** Backend ativo do app (API HTTP). */
export const backend: FinanceBackend = httpBackend;

/** A versão HTTP permite trocar endereço/token da API pela tela de Configurações. */
export const supportsConnectionSettings = true;

export { ApiError } from './backend';
export type { BackendInfo, FinanceBackend } from './backend';
export { getApiConnection, saveApiConnection, testApiConnection, type ApiConnection } from './httpBackend';
