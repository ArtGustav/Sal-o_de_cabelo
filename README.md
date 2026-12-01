# Salão — IA Secretária

Aplicativo inicial em React Native + Expo. Instale as dependências com `npm install` e inicie com `npm start`.

Os dados de demonstração são carregados na primeira execução e persistidos localmente com AsyncStorage. Configure a URL da IA na aba **Configurações** ou, como valor inicial, copie `.env.example` para `.env` e ajuste `EXPO_PUBLIC_AI_API_URL`. Não coloque chaves privadas no aplicativo.

A API recebe `POST` JSON `{ "message": "...", "context": { "clients": [], "appointments": [] } }` e deve responder `{ "reply": "..." }`. Opcionalmente, `action` aceita:

- `CREATE_APPOINTMENT`: `clientId` ou `clientName`, `service`, `date` (ISO 8601) e opcionalmente `notes`.
- `UPDATE_APPOINTMENT`: `appointmentId` e ao menos um campo válido entre `service`, `date` e `status`.
- `DELETE_APPOINTMENT`: `appointmentId`.

As alterações retornadas são validadas e salvas no AsyncStorage.
