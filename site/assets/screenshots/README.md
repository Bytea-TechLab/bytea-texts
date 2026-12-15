# Capturas de Tela do Bytea Texts (v2.5.1)

Adicione nesta pasta as capturas reais obtidas em um dispositivo Android executando o Bytea Texts v2.5.1:

1. `biblioteca.png` — Tela principal (Biblioteca) com busca, filtros e cards.
2. `editor.png` — Editor Rich Text em modo escrita com barra flutuante e status de salvamento.
3. `leitura-tela-cheia.png` — Modo leitura / tela cheia.
4. `menu-metadados.png` — Bottom Sheet de opções (favoritar, arquivar, PDF, status, classe, tags).
5. `configuracoes.png` — Tela de Configurações (tema escuro, biometria, backup JSON).

Para exibir cada imagem na página (`site/index.html`), substitua o bloco `<div class="slot-frame">...</div>` correspondente por:

```html
<img src="./assets/screenshots/biblioteca.png" alt="Tela Biblioteca do Bytea Texts" loading="lazy" />
```
