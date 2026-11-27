# Leitor premium: fundações e página de leitura

Data: 26/11/2026
Estado: implementado no ramo `redesign/leitor`, aguardando teste em aparelho real
Ramo: `redesign/leitor`

## 1. Objetivo

Levar a página de leitura a um padrão de acabamento alto no computador e, sobretudo, no celular. A direção escolhida é a **Edição**: o site se comporta como um livro bem composto, com tipografia cuidada, poucos controles e movimento discreto.

Prioridade, em caso de conflito: experiência no celular, depois no computador, depois aparência.

Referência de design de interação e movimento: os princípios de [emilkowalski/skills](https://github.com/emilkowalski/skills).

## 2. Escopo

### Dentro deste ciclo

- Fundações visuais: fontes, cores, espaço, forma e movimento.
- Um único leitor para as páginas de capítulo em português e em inglês.
- Experiência de leitura no celular e no computador.
- Aviso nos versículos omitidos pela tradução.
- Rodapé em inglês nas páginas em inglês.
- Correção de dois defeitos do app offline (seção 11).

### Fora deste ciclo

- Página offline (`public/offline.html`). É o próximo ciclo recomendado.
- Mudança de layout na home, nos índices, nas páginas de livro, na concordância e na 404. Elas herdam as cores e as fontes novas.
- Busca rápida da home.
- Licenciamento dos textos NVI e NIV (seção 15).
- Atualização do Astro ou do Node.

### Restrições

- Continuam o Astro estático, os endereços atuais e as transições do `ClientRouter`.
- Nenhuma biblioteca nova é enviada ao navegador. Entram apenas os pacotes de fontes (usados na compilação) e o Playwright (só em desenvolvimento).
- Títulos, descrições, canônicos, `hreflang`, JSON-LD, texto do `h1` e links internos das páginas de capítulo não podem regredir.
- As preferências salvas (`onlinebiblia-theme` e `onlinebiblia-font-size`) continuam valendo.

## 3. Fundações

### 3.1 Tipografia

| Uso | Fonte | Medida |
|---|---|---|
| Texto bíblico | Literata | 20px por padrão, ajustável de 16 a 32px; entrelinha 1,7; coluna de no máximo 33em |
| Nome do livro | Literata | 32px no celular até 48px no computador |
| Numeral do capítulo | Literata | `clamp(88px, 18vw, 152px)`, entrelinha 0,9 |
| Controles e rótulos | Inter | 12, 14 e 16px |

- Escala do restante do site: 12, 14, 16, 18, 24, 32 e 48px. Nenhum texto abaixo de 12px. Neste ciclo a escala se aplica ao leitor, ao cabeçalho e ao rodapé; as demais páginas adotam nos seus ciclos.
- `font-optical-sizing: auto` na Literata. Títulos com `letter-spacing: -0.02em`. Algarismos tabulares nos números de versículo e capítulo da interface.
- Fontes servidas pelo próprio site: `literata-latin-opsz-normal.woff2` e `inter-latin-wght-normal.woff2`, dos pacotes `@fontsource-variable/literata` e `@fontsource-variable/inter`, cerca de 155 KB ao todo. O recorte latino cobre todos os caracteres dos textos NVI e NIV. `font-display: swap`, com `preload` das duas.
- Saem os links para o Google Fonts. A página offline continua como está.

### 3.2 Cor

| Variável | Escuro (padrão) | Claro |
|---|---|---|
| `--page` | `#12100D` | `#F8F4EB` |
| `--surface` | `#1B1814` | `#FFFCF6` |
| `--surface-soft` | `#221E18` | `#F1EBDF` |
| `--surface-tint` | `#241E14` | `#F3EAD6` |
| `--ink` | `#DED7C9` | `#2B2620` |
| `--ink-strong` | `#F5EFE3` | `#17130E` |
| `--muted` | `#A29A8B` | `#6A6255` |
| `--line` | `rgba(240,230,210,.10)` | `#E5DDCC` |
| `--accent` e `--gold` | `#D6B273` | `#7D5A17` |
| `--accent-strong` | `#E8C98F` | `#5F430F` |
| `--accent-soft` e `--gold-soft` | `rgba(214,178,115,.14)` | `#F0E4C8` |
| `--on-accent` (texto sobre botão preenchido) | `#12100D` | `#FFFCF6` |

- Os nomes de variáveis existentes são mantidos, para que as outras páginas herdem a paleta.
- As cores verdes escritas direto no CSS são trocadas por variáveis.
- Todo botão preenchido usa `--on-accent`, o que corrige o "Começar Leitura" ilegível.
- Os pares de texto e fundo acima passam do AA (o menor é 4,77:1).
- O dourado marca ação ou posição. Não é decoração.
- Uma única meta `theme-color`, atualizada junto com o tema.

### 3.3 Espaço e forma

- Espaçamentos: 4, 8, 12, 16, 24, 32, 48, 64 e 96px.
- Raios: 8px (controles), 16px (folhas e janelas) e pílula.
- Sombra apenas em elementos flutuantes. Sem cartões no leitor.

### 3.4 Movimento

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
--dur-press: 120ms;
--dur-ui: 180ms;
--dur-sheet: 320ms;
```

| Momento | Comportamento |
|---|---|
| Abrir uma página | Texto na hora, sem entrada animada |
| Trocar de capítulo por toque ou clique | 180ms: o conteúdo desloca 12px na direção da leitura, com transição de opacidade; as barras ficam paradas |
| Qualquer ação iniciada pelo teclado (trocar de capítulo, abrir ou fechar) | Instantâneo |
| Folhas no celular | 320ms com `--ease-drawer`; seguem o dedo e podem ser interrompidas; a saída é mais rápida que a entrada |
| Janela, painel **Aa** e barras | 180ms; o painel nasce do botão que o abriu, a janela do centro |
| Pressionar um botão | `scale(0.97)` em 120ms |
| Destacar um versículo | Cor em 120ms |

Regras: animar só `transform`, `opacity` e cor; nunca `transition: all`, `ease-in` ou `scale(0)`; efeitos de `hover` só com `(hover: hover) and (pointer: fine)`; com `prefers-reduced-motion`, sem deslocamento, ficando as transições de opacidade.

## 4. Estrutura da página de leitura

Ordem do conteúdo:

1. **Barra de leitura:** ícone (leva ao início), `‹ Livro Capítulo ›`, botão da versão (NVI ou NIV, abre o mesmo capítulo no outro idioma) e botão **Aa**.
2. **Abertura:** linha com testamento e grupo, nome do livro e numeral. Nome e numeral abrem o seletor (o nome na lista de livros, o numeral nos capítulos).
3. **Versículos.**
4. **Fim do capítulo:** convite grande "A seguir" com o próximo capítulo, link discreto para o anterior, "Todos os capítulos de *Livro*" recolhido em `<details>` (com todos os links no HTML e um link para a página do livro) e o caminho de navegação.
5. **Rodapé**, no idioma da página, com os links de navegação do site que antes ficavam no cabeçalho.

Um corte único em **760px**:

| | Abaixo de 760px | A partir de 760px |
|---|---|---|
| Barra | Em cima: ícone, versão e **Aa**. Embaixo: `‹ Livro Capítulo ›` | Uma barra superior com tudo |
| Número do versículo | Elevado, dentro da linha | Pendurado na margem, alinhado à direita |
| Seletor | Folha vinda de baixo | Janela central |
| Painel **Aa** | Folha vinda de baixo | Painel junto ao botão |

No primeiro e no último capítulo da Bíblia, a seta sem destino fica desativada. Nos demais, anterior e próximo atravessam os livros, como hoje.

**Removidos das páginas de leitura:** cabeçalho do site, barra de ferramentas, faixa de navegação sob o título, painel flutuante, Modo Foco (com a chave `onlinebiblia-focus-mode`), contagem de versículos na abertura e botão "voltar ao topo". As outras páginas mantêm o cabeçalho e o botão.

## 5. Barras

- Somem ao rolar para baixo (depois de 96px do topo) e voltam ao rolar para cima. Um limiar de 8px evita tremor.
- Ficam visíveis no topo, quando o fim do capítulo aparece, quando o foco do teclado está nelas e quando há folha, janela ou painel aberto.
- No computador, também voltam quando o ponteiro chega a 80px do topo.
- Respeitam o recorte da tela e a barra de gestos (`env(safe-area-inset-*)`).
- Nunca cobrem o primeiro nem o último conteúdo da página.

## 6. Versículos

- Um bloco por versículo. Números em `--muted`; dourados quando selecionados.
- Tocar em qualquer ponto do versículo alterna a seleção. Não acontece se houver texto sendo selecionado pelo sistema.
- O número continua sendo um botão (com `aria-pressed`), para teclado e leitores de tela.
- `Shift` + clique seleciona o intervalo desde o último versículo escolhido.
- Limite de 10, como hoje, com aviso. Um intervalo maior é cortado no limite.
- Com seleção ativa, a **barra de seleção** mostra a referência, Copiar, Compartilhar e fechar. No celular ocupa o lugar da barra inferior; no computador flutua embaixo, ao centro.
- O endereço guarda o primeiro selecionado (`#verse-N`). Quem chega por esse link vê o versículo destacado, a 40% da altura da tela.
- Versículo sem texto aparece com "Versículo não incluído nesta tradução" ou "Verse not included in this translation", sem seleção e fora das cópias. Hoje são 16, todos na NIV.

### Copiar e compartilhar

- Um versículo: `"texto"`, referência com versão e o link. Vários: linhas numeradas, referência em intervalos e o link. O formato atual é mantido.
- Capítulo inteiro (no painel **Aa**): título com versão e linhas numeradas.
- Compartilhar usa o recurso do aparelho; sem ele, abre o WhatsApp; se nem isso abrir, copia. O link vai uma única vez.
- Se a cópia falhar, aparece uma mensagem de erro.

## 7. Seletor de livro e capítulo

- Duas etapas, livros e capítulos, com filtro Todos, Antigo e Novo, como hoje. Abre no livro atual.
- Campo de busca que filtra livros sem exigir acentos.
- Ao digitar uma referência, aparece no topo "Ir para João 3:16". `Enter` ou toque leva ao versículo.
- Formatos aceitos: `joão 3`, `jo 3 16`, `jo 3:16`, `1 jo 2.3`, `cânticos dos cânticos 2`, e os equivalentes em inglês nas páginas em inglês.
- A comparação tenta primeiro com acento e depois sem: `jó` é Jó e `jo` é João.
- Capítulo ou versículo inexistente mostra o limite (por exemplo, "João tem 21 capítulos").
- No celular, o teclado só aparece se a pessoa tocar no campo. No computador, o campo já abre ativo.
- No celular, a folha fecha arrastando pela alça ou pelo cabeçalho (mais de 40% da altura, ou pelo menos 24px a mais de 0,11px/ms), tocando fora ou no botão de fechar.
- Usa `<dialog>`, com foco preso e devolvido ao botão de origem. A página atrás não rola.

## 8. Painel Aa

- Tamanho do texto: menos, mais e restaurar, com efeito imediato.
- Tema: escuro ou claro. O padrão continua escuro.
- Copiar capítulo.
- Só no computador: ligar e desligar os atalhos `←`, `→` e `/` (`onlinebiblia-shortcuts`, ligados por padrão), o que atende à regra de acessibilidade para atalhos de uma tecla.

Tema e tamanho são aplicados antes da primeira pintura e reaplicados a cada troca de página, sem piscar.

## 9. Gestos e teclado

### Deslizar entre capítulos (telas de toque)

- Deslizar para a esquerda vai ao próximo; para a direita, ao anterior.
- A página acompanha o dedo depois de 10px, se o movimento horizontal for 1,5 vez o vertical.
- Confirma com mais de 30% da largura, ou com pelo menos 40px a mais de 0,4px/ms. Caso contrário, volta.
- Não dispara a menos de 24px das bordas, com dois dedos, com texto sendo selecionado, com folha aberta ou sobre as barras.
- Sem capítulo vizinho, oferece resistência e volta.
- Com movimento reduzido, a página não acompanha o dedo; a troca continua funcionando.
- O zoom com dois dedos e a rolagem vertical continuam nativos (`touch-action: pan-y pinch-zoom`).

### Atalhos

| Tecla | Ação |
|---|---|
| `←` `→` | Capítulo anterior ou próximo |
| `/` ou `Ctrl+K` / `⌘K` | Abre o seletor com a busca ativa |
| `Ctrl+C` / `⌘C` | Com versículos selecionados e sem texto marcado, copia com a referência |
| `Esc` | Fecha o que estiver aberto; depois limpa a seleção |

Setas e `/` são ignorados dentro de campos, com janela aberta ou com teclas modificadoras (`Alt` + seta continua sendo "voltar" do navegador).

## 10. Celular

- Alvos de toque de pelo menos 44×44px nos controles.
- Sem realce cinza no toque, `touch-action: manipulation` nos controles, `user-select: none` só neles.
- Alturas com `dvh`. Campos com 16px, para o iOS não aproximar a tela.
- `overscroll-behavior: contain` nas folhas.
- Capítulos vizinhos carregados com antecedência (`data-astro-prefetch="load"` nos links de anterior e próximo).

## 11. Offline

Duas correções em `public/sw.js`:

1. **Não confundir resposta com falta de rede.** Redirecionamentos e erros vindos do servidor são entregues como vieram. A página offline aparece só quando a busca falha. Se passar de 3,5s e houver cópia em cache, usa a cópia; sem cópia, continua esperando a rede.
2. **Estilos, scripts e fontes disponíveis sem conexão.** Na compilação, uma integração do Astro grava em `dist/sw.js` a lista de arquivos CSS, JS e fontes de `/_astro/`, que são guardados na instalação. A versão do cache muda para que os antigos sejam descartados.

## 12. Organização do código

```text
src/
  components/reader/
    Reader.astro            página montada a partir dos dados
    ReaderBar.astro         barras superior e inferior
    ChapterEnd.astro        fim do capítulo
    SelectionBar.astro      barra de seleção
    BookPicker.astro        seletor
    ReadingOptions.astro    painel Aa
  lib/
    reader-strings.js       textos em pt e en
    reference.js            interpreta referências (função pura)
    quote.js                intervalos e textos de cópia (funções puras)
  scripts/reader/
    index.js                liga e desliga o leitor a cada página
    chrome.js               comportamento das barras
    selection.js
    picker.js
    sheet.js                folhas, janelas e arraste
    gestures.js
    keyboard.js
    preferences.js
  styles/
    tokens.css              variáveis dos dois temas
    fonts.css
    reader.css
    global.css              demais páginas, sem as regras do leitor
```

- As duas páginas de capítulo passam a conter só `getStaticPaths`, os dados, o SEO e `<Reader>`.
- `Reader` recebe um modelo único (idioma, livro, capítulo, versículos, anterior, próximo, versão, endereço equivalente e lista de livros). Componentes não leem os dados brutos.
- Cada módulo de script recebe um `AbortSignal`. Todos os ouvintes são encerrados em `astro:before-swap`, e nenhum idioma ou livro fica guardado de uma página para outra. Isso corrige os defeitos em que, depois de alternar entre os idiomas, a página em inglês copia como NVI e o seletor leva a uma página inexistente.
- Sem JavaScript, o texto é legível e os links de anterior, próximo e capítulos funcionam.
- Armazenamento local indisponível não pode quebrar a página.
- Removidos: `BookChapterPickerModal.astro` e `src/scripts/reader.js` (sem uso).

## 13. Testes

| Comando | O que faz |
|---|---|
| `npm test` | `node --test` para `reference.js` e `quote.js` |
| `npm run test:e2e` | Playwright no Chromium e no WebKit, contra a compilação |
| `npm run test:seo` | Compara os campos de SEO de todas as páginas com uma referência gerada antes das mudanças |

Os testes de navegador cobrem: seleção, cópia, seletor e busca, gestos, atalhos, barras, preferências, alternância repetida entre os idiomas, offline e largura de 320px.

O WebKit do Playwright pode exigir bibliotecas do sistema. Se não rodar nesta máquina, isso será informado, e não contado como aprovado.

O Playwright não substitui um aparelho real. A entrega inclui um roteiro curto para testar no celular: deslizar, folhas, recorte da tela, barra de gestos, compartilhar e uso instalado.

## 14. Critérios de aceite

| Critério | Meta |
|---|---|
| Compilação | Termina sem erros, com o mesmo número de páginas |
| Primeiro versículo, fonte padrão | Até 400px do topo em 1440×900 e 340px em 390×844 |
| Tela estreita | Sem rolagem lateral a 320px, inclusive com texto a 32px |
| Toque | Controles com pelo menos 44×44px |
| SEO | Mesmos título, descrição, canônico, `hreflang`, JSON-LD, texto do `h1` e destinos dos links de capítulo nas 2.378 páginas de capítulo |
| Acessibilidade | Contraste AA, uso completo pelo teclado, movimento reduzido respeitado |
| Defeitos | Alternância de idiomas, resposta tratada como offline, offline sem estilo e versículo omitido: cada um com teste que passa |
| Outras páginas | Capturas conferidas nos dois temas, sem texto ilegível nem layout quebrado |

## 15. Pontos em aberto, fora deste design

- **Direitos autorais:** NVI e NIV são protegidas (Biblica) e o texto completo está público no site. Vale confirmar a licença.
- A página offline continua em verde e com o defeito do livro errado em inglês até o próximo ciclo.
- Há vulnerabilidades apontadas pelo `npm audit` (resolver todas exige o Astro 7) e o Node 20 usado no Netlify está sem suporte.
