<p align="center">
  <img src="./assets/images/bytea-logo.png" alt="Logo do Bytea Texts" width="84" />
</p>

<h1 align="center">Bytea Texts</h1>

<p align="center">
  Aplicativo Android para escrita, anotações e organização da sua biblioteca de textos — desenvolvido pela <strong>Bytea TechLab</strong>.
</p>

<p align="center">
  <a href="https://github.com/Bytea-TechLab/bytea-texts/releases/tag/v2.5.1"><img src="https://img.shields.io/badge/Vers%C3%A3o-2.5.1-3D7BFF?style=flat-square" alt="Versão 2.5.1" /></a>
  <img src="https://img.shields.io/badge/Android-7.0%2B-32D583?style=flat-square" alt="Android 7.0+" />
  <img src="https://img.shields.io/badge/Armazenamento-Local%20(SQLite)-111827?style=flat-square" alt="Armazenamento Local SQLite" />
</p>

---

## Sobre o Bytea Texts

O **Bytea Texts** é um aplicativo móvel focado em **organização de textos**, **anotações** e escrita criativa, criado pela **Bytea TechLab** para oferecer uma **biblioteca de textos** limpa, rápida e acessível offline no seu celular.

Manter rascunhos, poemas, histórias, contos e ideias espalhados em mensagens ou aplicativos genéricos dificulta a continuidade da escrita e a **produtividade**. O Bytea Texts resolve esse problema concentrando seus textos em um ambiente dedicado, sem distrações, com categorias literárias, controle de progresso, formatação rica e armazenamento local no próprio aparelho.

**Para quem é indicado:**
- Escritores, poetas e autores de contos e histórias que desejam acompanhar cada obra do rascunho à conclusão.
- Pessoas que buscam um aplicativo de anotações e textos organizado, leve e que funciona sem depender de internet ou cadastro em conta.

---

## Funcionalidades

### Disponíveis na versão atual (v2.5.1)

- **Biblioteca organizada**: visualize seus documentos por categoria (**Anotações**, **Poemas**, **Histórias**, **Contos**, **Outros**) ou por estado (**Todos**, **Favoritos**, **Arquivados** e **Lixeira**).
- **Busca rápida e inteligente**: pesquise por título, conteúdo ou tags, sem sensibilidade a acentos e sem interferência de marcações internas.
- **Editor com formatação rica (Rich Text)**: aplique negrito, itálico, sublinhado, tachado, títulos (`H1`, `H2`), listas com marcadores, listas numeradas, alinhamento e continuação automática de listas.
- **Salvamento automático confiável**: suas alterações são salvas automaticamente enquanto você escreve, com indicador visual de alterações pendentes e confirmação de salvamento.
- **Modo leitura e tela cheia**: alterne entre edição e leitura sem distrações ocultando barras superiores.
- **Gestão de progresso e etiquetas**: classifique cada texto como *Rascunho*, *Em andamento* ou *Concluído*, marque favoritos e adicione tags personalizadas.
- **Lixeira com restauração**: textos removidos vão primeiro para a lixeira e podem ser recuperados antes da exclusão definitiva.
- **Exportação em PDF e envio de texto**: gere um documento PDF do seu texto ou compartilhe o conteúdo em texto puro pelo menu do Android.
- **Backup e restauração em JSON**: exporte toda a sua biblioteca em um arquivo `.json` e restaure com validação de integridade quando precisar.
- **Tema claro e tema escuro**: alterne a aparência do aplicativo conforme sua preferência.
- **Bloqueio biométrico opcional**: proteja a abertura da biblioteca utilizando a biometria ou senha já configurada no seu aparelho.

### Planejadas para futuras versões

- Versão Web responsiva para navegadores em computador e celular.
- Download direto de textos individuais em formatos `.txt`, `.md` e `.html` pelo navegador.
- Validação e distribuição oficial para iOS e iPadOS.

---

## Download para Android

A distribuição oficial atual do **Bytea Texts** é feita via arquivo **APK** diretamente pelo GitHub Releases.

> **[Baixar Bytea Texts v2.5.1 (APK para Android)](https://github.com/Bytea-TechLab/bytea-texts/releases/download/v2.5.1/Bytea-Texts-v2.5.1.apk)**  
> Página da versão: [GitHub Release v2.5.1](https://github.com/Bytea-TechLab/bytea-texts/releases/tag/v2.5.1)

### Como instalar no celular Android

1. **Baixe o APK** tocando no link de download acima.
2. **Abra o arquivo** `Bytea-Texts-v2.5.1.apk` pela barra de notificações ou pelo aplicativo *Meus Arquivos / Downloads*.
3. **Autorize a fonte, se solicitado**: como o aplicativo é instalado fora da Play Store, o Android pode pedir permissão para instalar apps desconhecidos a partir do navegador ou gerenciador de arquivos utilizado.
4. **Conclua a instalação** tocando em **Instalar** e abra o Bytea Texts.

### Compatibilidade e verificação de integridade

- **Sistema compatível**: Android 7.0 ou superior (`minSdkVersion: 24`, `targetSdkVersion: 36`)
- **Identificador do pacote**: `com.byteatechlab.byteatexts`
- **Versão do APK**: `2.5.1` (`versionCode: 1`)
- **Arquiteturas suportadas**: `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`
- **Tamanho do arquivo**: `94,78 MB` (`99.387.176 bytes`)
- **SHA-256**: `02C1B72F147C457BC4C7683B54D144992495F25AFFE43440CE840C23D4E1B8A5`

*Nota: ainda não há versão Web ou build público validado para iOS/iPadOS.*

---

## Capturas de Tela

O repositório ainda não contém capturas de tela reais do aplicativo em execução. Para completar a apresentação visual do produto, as seguintes telas reais deverão ser capturadas e adicionadas em `assets/screenshots/`:

1. **Biblioteca de Textos** (tema claro e tema escuro, exibindo busca, filtros e cards com status/tags).
2. **Editor em modo de escrita** (título, formatação rica, barra flutuante e indicador de salvamento).
3. **Editor em modo leitura / tela cheia**.
4. **Menu de metadados (Bottom Sheet)** (favoritar, arquivar, gerar PDF, status, classe e tags).
5. **Tela de Configurações** (tema, bloqueio biométrico, backup/restauração JSON e seção Sobre).

---

## Privacidade e Armazenamento

O Bytea Texts foi construído com abordagem **local-first**:

- **Armazenamento no dispositivo**: todos os textos, metadados e tags são gravados localmente em um banco de dados **SQLite** (`bytea_textos.db`) no próprio aparelho.
- **Preferências locais**: a escolha de tema e o estado do bloqueio biométrico são armazenados localmente via `AsyncStorage`.
- **Sem servidores próprios ou conta obrigatória**: o aplicativo não exige login e não envia seus textos automaticamente para servidores externos ou serviços em nuvem.
- **Controle de cópias de segurança**: exportações (PDF ou backup JSON) ocorrem somente quando acionadas manualmente por você, utilizando o menu de compartilhamento do sistema operacional.
- **Limitações transparentes**: o banco SQLite local não possui criptografia adicional em nível de aplicativo, e não há sincronização automática em nuvem. Recomenda-se exportar backups JSON periodicamente para evitar perda de dados em caso de troca ou perda do aparelho.

---

## Principais Tecnologias

- **React Native** e **Expo (SDK 54)**
- **Expo Router** (navegação baseada em arquivos)
- **TypeScript** (tipagem estrita)
- **SQLite** (`expo-sqlite`) e **AsyncStorage**
- **Rich Text Editor** (`react-native-pell-rich-editor`)
- **React Native Reanimated** e **Lucide React Native**

Para detalhes de arquitetura, auditoria, plano de testes e execução em ambiente de desenvolvimento, consulte a [documentação técnica em `docs/`](./docs/README.md).

---

## Suporte e Links

- **Repositório oficial**: [github.com/Bytea-TechLab/bytea-texts](https://github.com/Bytea-TechLab/bytea-texts)
- **Downloads e versões (Releases)**: [github.com/Bytea-TechLab/bytea-texts/releases](https://github.com/Bytea-TechLab/bytea-texts/releases)
- **Relatar problemas ou sugerir melhorias (Issues)**: [github.com/Bytea-TechLab/bytea-texts/issues](https://github.com/Bytea-TechLab/bytea-texts/issues)
- **Documentação técnica**: [`docs/README.md`](./docs/README.md)
- **Histórico de alterações**: [`CHANGELOG.md`](./CHANGELOG.md)

---

## Licença e Créditos

Desenvolvido por **Bytea TechLab**.

**Licença**: pendente de definição — o repositório ainda não possui um arquivo `LICENSE` publicado. Até que uma licença formal seja adicionada, todos os direitos permanecem reservados à **Bytea TechLab**.
