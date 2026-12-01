# Planejamento Técnico para o Agente (Copilot) — App Salão de Beleza + IA Secretária

## 1. Contexto e Objetivo do Projeto
Desenvolver um aplicativo mobile em **React Native + Expo** para gerenciar o salão de cabelo da minha mãe. O app une gestão de agendamentos, cadastro de clientes com histórico visual (foto de perfil + fotos de resultados das sessões) e uma **IA Secretária** integrada via API para auxiliar na criação, edição, exclusão e consulta de agendamentos e pedidos.

## 2. Requisitos Obrigatórios da Arquitetura
- **Estrutura de pastas:** Organizar todo o código dentro de `src/screens`, `src/components`, `src/data` e `src/services` (mantendo o `App.js` apenas como ponto de entrada/navegação).
- **Componentização:** Criar pelo menos **2 componentes reutilizáveis** com recebimento de `props` (ex.: `AppointmentCard`, `ClientCard`, `PhotoResultItem` ou `StatusBadge`).
- **Navegação Combinada:**
  - **Bottom Tabs Navigator** com ícones (`@expo/vector-icons`) para as abas principais: *Agenda*, *Clientes & Galeria* e *IA Secretária*.
  - **Stack Navigator** para abrir telas de detalhes (ex.: detalhes do cliente com histórico de fotos/serviços ou detalhes do agendamento) usando `route.params`.
- **Listagem Dinâmica:** Usar `FlatList` em todas as listas principais, incluindo tratamento visual para lista vazia com `ListEmptyComponent`.
- **Persistência Local:** Salvar e carregar agendamentos, clientes, serviços concluídos e histórico de fotos no `AsyncStorage` para manter os dados após fechar/recarregar o app.
- **Consumo de API (IA Secretária):** Implementar chamadas via `fetch` + `useEffect` (ou função assíncrona disparada por ação) com tratamento explícito de estados de `loading` e `error`.

---

## 3. Roadmap por Sprints (Objetivos do Agente)

### Objetivo 1 — Setup e Estrutura Base (Sprint 1: MVP até 03/12)
1. Configurar a estrutura de pastas (`src/screens`, `src/components`, `src/data`, `src/services`).
2. Criar dados iniciais mockados em `src/data/mockData.js` (clientes, agendamentos e serviços) para popular o app na primeira execução caso o `AsyncStorage` esteja vazio.
3. Configurar a navegação combinada (Bottom Tabs + Stack Navigator).
4. Criar os componentes reutilizáveis (`AppointmentCard`, `ClientCard`, `EmptyState`).

### Objetivo 2 — Fluxo Principal e Persistência (Sprint 1: MVP até 03/12)
1. **Tela de Agenda:** Listar agendamentos com `FlatList` (`ListEmptyComponent`), permitir filtrar por status/data e marcar serviço como concluído.
2. **Tela de Clientes & Galeria:** Listar clientes com foto de perfil; ao tocar, navegar via Stack (`route.params`) para a tela de detalhes do cliente exibindo as fotos dos resultados/sessões anteriores.
3. **Tela da IA Secretária (MVP):** Interface simples onde o usuário envia um comando (ex.: *"Agendar Maria amanhã às 14h para escova"*), a API de IA processa e retorna uma resposta estruturada (JSON ou ação clara) para criar/editar/excluir/consultar agendamentos salvos no `AsyncStorage`.

### Objetivo 3 — Evolução e Polimento (Sprint 2: Entrega Final até 08/12)
1. Refinar os prompts e ações da IA Secretária com confirmação visual antes de excluir ou alterar agendamentos.
2. Melhorar a galeria de resultados (adição/visualização de novas fotos de sessões por cliente).
3. Garantir tratamento robusto de erro/carregamento na API de IA (fallback caso a rede falhe na apresentação).

---

## 4. Regras de Execução para o Agente
- Manter o código limpo, modular e compatível com **Expo Go**.
- Sempre implementar estados de carregamento (`ActivityIndicator`) e mensagens de erro amigáveis nas chamadas de rede.
- Garantir que toda alteração em agendamentos ou clientes atualize o estado em memória e persista imediatamente no `AsyncStorage`.