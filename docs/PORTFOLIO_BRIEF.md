# Briefing para Portfólio Oficial (`PORTFOLIO_BRIEF.md`)

> [!IMPORTANT]
> Este documento contém exclusivamente fatos verificados no código-fonte atual do **Bytea Texts** e requisitos reais para sua apresentação oficial no portfólio da **Bytea TechLab**. Nenhuma métrica, benefício fictício ou funcionalidade inexistente foi inventada.

---

## 1. Identidade do Produto

- **Nome**: Bytea Texts
- **Desenvolvedor**: Bytea TechLab (referenciado no app como *Bytea Tech Lab*)
- **Categoria**: Aplicativo de escrita criativa, organização de textos e notas em texto rico (local-first)
- **Tecnologias Base**: React Native, Expo (SDK 54), Expo Router, TypeScript, SQLite (`expo-sqlite`), Design System BDL

## 2. Problema que o Produto Resolve

Escritores, poetas e criadores de conteúdo frequentemente precisam de um espaço focado, offline-first e organizado para redigir rascunhos, poemas, contos e histórias sem depender de conexão com a internet ou plataformas pesadas, mantendo controle sobre o estágio de cada texto e seus backups locais.

## 3. Proposta de Valor

- **Privacidade e Controle Local**: Todos os textos e tags são armazenados localmente no dispositivo em banco SQLite, sem envio automático para servidores externos.
- **Foco na Escrita**: Interface limpa com modo leitura, modo edição com barra de formatação rica, modo tela cheia e alternância entre tema claro e escuro.
- **Organização Literária**: Categorização por classe (`Anotação`, `Poema`, `História`, `Conto`, `Outro`), status de produção (`Rascunho`, `Em andamento`, `Concluído`), favoritos, tags personalizadas, arquivo e lixeira com restauração.

## 4. Público-Alvo

- Escritores independentes, poetas e autores de ficção curta (contos/histórias).
- Usuários que buscam um caderno de textos offline-first com organização por status e proteção biométrica no dispositivo.

## 5. Funcionalidades Reais que Podem ser Destacadas (Estado Atual)

1. **Biblioteca Organizada (`app/index.tsx`)**: Listagem com busca, filtros rápidos, badges de status, tags e indicador de favorito.
2. **Editor Rich Text com Listas Inteligentes (`app/editor/[id].tsx`)**: Formatação (negrito, itálico, sublinhado, tachado, H1, H2, listas, alinhamento), continuação automática de listas numeradas/alfabéticas e auto-save.
3. **Modo Leitura e Tela Cheia (`app/editor/[id].tsx`)**: Leitura sem distrações ocultando cabeçalho e barra de status.
4. **Lixeira com Soft Delete (`app/editor/[id].tsx`, `database/db.ts`)**: Recuperação de textos apagados ou exclusão definitiva com confirmação.
5. **Proteção Biométrica (`app/_layout.tsx`, `app/config.tsx`)**: Bloqueio de acesso na abertura via biometria/PIN do dispositivo (iOS/Android).
6. **Exportação em PDF e Backup JSON (`app/editor/[id].tsx`, `app/config.tsx`)**: Geração de PDF do texto e exportação/restauração da biblioteca em JSON (nativo).
7. **Tema Claro e Escuro (`context/ThemeContext.tsx`)**: Alternância persistida localmente.

## 6. Formatos e Operações Efetivamente Suportados Hoje

- **Armazenamento**: SQLite local (`bytea_textos.db`) + `AsyncStorage` (preferências).
- **Edição**: HTML estruturado via `react-native-pell-rich-editor`.
- **Exportação**: PDF (`expo-print` + `expo-sharing`), Texto Puro via Share Sheet nativo (`Share.share`), Backup completo em JSON (`expo-file-system` + `expo-sharing`).
- **Importação**: Restauração completa via arquivo JSON (`expo-document-picker`).

## 7. Limitações Reais Atuais (Transparência Técnica)

- **Versão Web / Navegadores Móveis**: Ainda **não está funcional** para uso público na Web devido à dependência de `expo-sqlite`, `react-native-webview` e `expo-file-system` sem adaptadores Web.
- **Download Direto no Navegador**: Ainda não implementado (atualmente depende de Share Sheet nativo).
- **Sincronização em Nuvem**: Não há sincronização automática com Google Drive ou nuvem (backups são manuais em JSON).

## 8. Telas Disponíveis para Capturas de Tela (Nativo iOS/Android)

1. **Tela Principal (Biblioteca)** — em tema claro e tema escuro.
2. **Editor em Modo Escrita + Barra Flutuante Rich Text**.
3. **Editor em Modo Tela Cheia (Leitura)**.
4. **Bottom Sheet de Metadados (Status, Classe, Tags, Ações)**.
5. **Tela de Configurações + Tela de Bloqueio Biométrico ("Bytea Security")**.

## 9. Pré-Requisitos Obrigatórios Antes de Publicação no Portfólio com Acesso ao App Real

1. Correção dos bugs críticos de persistência (campos iniciais em `criarTexto`, race condition de duplicação, transação em `importarDadosJSON`).
2. Sanitização HTML na geração de PDF.
3. Implementação do suporte Web real (persistência + editor Web) e do **Sistema de Downloads** testado em Chrome/Edge (Windows/Android) e Safari (iPhone/iPad).
4. Implementação dos links reais em Configurações (GitHub e Licenças) e correção do rótulo de backup.
5. Execução completa da matriz de testes (`docs/TEST_PLAN.md`).
