# Manual do utilizador — IR Pilot / IR Studio

A aplicação serve para controlar dispositivos por infravermelhos (TV, áudio,
descodificador, ar condicionado) através de um ou vários módulos ESP8266.

## 1. Dois modos de trabalho

- **IR Pilot** (vista simples para o telemóvel) — separadores: Comando,
  Aprendizagem IR, Definições.
- **IR Studio** (vista completa) — além disso Modo AP, Código ESP8266
  (gerador `.ino`) e Simulador PWA.

O interruptor entre modos está em **Definições / Modo AP** (Mudar vista:
Só comando / Abrir modo avançado). O ícone de lua/sol na barra superior
alterna o modo noturno.

## 2. Primeiro arranque e ligação ao ESP8266

1. No separador **Código ESP8266** (no modo Studio) configura os pinos
   e gera o ficheiro `.ino` pronto e depois carrega-o no módulo ESP8266.
2. Clica no botão **Ligar ao ESP** (canto superior direito).
3. Escolhe o modo:
   - **Pré-visualização / simulador** — testar o esquema sem hardware.
   - **Hardware** — indica o endereço predefinido do ESP8266
     (p. ex. `http://192.168.4.1`, `http://ir-pilot.local` ou o endereço
     do router doméstico `http://192.168.x.x`), testa-o e guarda-o.

A atualização do firmware da placa sem cabo USB faz-se através do endereço
`/update` na rede local (OTA).

> **Importante:** um navegador aberto através de `https://` pode bloquear
> as ligações a endereços locais `http://192.168.x.x`. Para o controlo
> real usa a aplicação APK ou um endereço HTTP local.

## 3. Divisões (vários módulos ESP8266)

Cada divisão tem o seu próprio módulo ESP8266 e um endereço IP comum para
todos os comandos dessa divisão (p. ex. a TV, o descodificador e o cinema
em casa da Sala usam o mesmo ESP8266).

- **Onde gerir:** clica em **Divisões / Divisões / ESP** sobre a lista de
  comandos ou vai a **Definições / Modo AP → Divisões e módulos ESP8266**.
- **Editar uma divisão** (ícone de lápis): podes mudar o nome (atualiza-se
  automaticamente em todos os comandos dessa divisão) e indicar o teu
  próprio endereço IP / mDNS. O campo vazio significa usar o endereço
  predefinido.
- **Botão Testar:** envia um pedido HTTP real ao ESP8266 dessa divisão
  (não funciona no simulador sem uma placa ligada).
- **Adicionar / remover:** abaixo da lista adicionas uma divisão nova;
  remover a entrada de uma divisão não remove os comandos em si.

## 4. Gestão de comandos e edição do esquema

- **Mover um comando para outra divisão:** escolhe o comando → **Editar**
  → **Nome e descrição** → muda o campo **Divisão** (p. ex. de Importar
  para Quarto 2) → **Guardar** → **Concluído**.
- **Comando novo:** botão **Adicionar / Adicionar novo** (escolha de modelo
  de TV, áudio, descodificador, ar condicionado ou vazio).
- **Editar botões:** clica em **Editar** na caixa do comando — podes mudar
  nomes, cores, tamanhos, ordem, protocolos/códigos IR, adicionar e remover
  botões, duplicar o comando ou repor o esquema predefinido.
- **Ordem dos comandos:** setas junto ao botão de edição / na lista de
  comandos no Studio.
- **Bloqueio de edição (modo familiar):** nas Definições ativa **Bloqueio
  de edição** para ocultar os botões Editar/Aprendizagem IR. No comando
  aparecerá um botão **Bloq.** com o qual se pode desbloquear a edição
  temporariamente.
- **Favoritos (barra de acesso rápido):** no modo de edição marca os
  botões importantes com uma estrela — aparecerão na barra superior
  independentemente do comando selecionado.
- **Atalhos de teclado (no computador):**

  | Tecla | Ação |
  |---|---|
  | Setas | Navegação |
  | Enter / Espaço | OK / Play |
  | `+` / `-` | Volume |
  | `M` | Silenciar |
  | Esc / Backspace | Voltar |
  | `P` | Power |

## 5. Aprender códigos IR do comando original

Funciona de duas maneiras (no modo hardware com recetor TSOP4838 / VS1838B
no ESP8266):

- **Diretamente no comando:** clica em **Aprendizagem IR** na caixa do
  comando → aponta o comando original ao recetor do ESP8266 e prime um
  botão → depois de receber o código, clica no botão no ecrã para
  substituir o seu sinal.
- **Separador Aprendizagem IR:**
  1. Escolhe o dispositivo de destino (a escuta iniciar-se-á
     automaticamente no ESP8266 da divisão desse dispositivo).
  2. Clica em **Iniciar escuta** ou cola um código Pronto HEX pronto
     e clica em **Descodificar Pronto HEX**.
  3. Verás o protocolo, o código HEX, o gráfico de impulsos RAW
     e a avaliação de estabilidade da trama.
  4. Guarda o código como botão novo ou substitui um existente.

## 6. Macros e temporizador de desligar

Debaixo da caixa do comando encontrarás os botões:

- **Macros** — criar sequências de vários botões (mesmo de comandos
  diferentes) com atraso ajustável entre passos. Se todos os passos
  estiverem na mesma divisão, a macro executa-se com um só pedido no
  ESP8266. A macro pode ser fixada como botão no comando.
- **Temporizador de desligar** — conta o tempo no ESP8266 (funciona mesmo
  depois de fechar o telemóvel) e envia o sinal escolhido (p. ex. desligar
  a TV). Podes fixar no comando um botão pronto **Dormir X min**
  e **Cancelar dormir**.

## 7. Importação, exportação e bases de comandos online

- **Importar de uma base online (Flipper-IRDB / GitHub):** clica em
  **Base** junto ao botão de importar (ou **Descarregar da base online**
  nas Definições). Podes pesquisar comandos, filtrar categorias,
  pré-visualizar códigos IR concretos e escolher:
  - importar como comando novo, ou
  - adicionar os códigos selecionados ao comando atualmente escolhido.
- **Endereços próprios de bases:** em **Definições / Modo AP → Bases de
  comandos IR (online)** adicionas as tuas próprias ligações a
  repositórios do GitHub (incluindo subpastas concretas) ou a ficheiros
  diretos `.ir` / `.json`. O limite da API do GitHub sem sessão iniciada
  é de cerca de 60 pedidos/h; as listas de ficheiros são guardadas em
  memória durante 10 minutos.
- **Ficheiros locais e cópia de segurança:** nas Definições exportas/
  importas um comando individual (JSON ou Flipper Zero `.ir`), uma cópia
  de segurança completa (comandos, divisões, macros, favoritos, bases,
  definições) ou um ficheiro independente de comando offline (HTML).

## 8. Opções úteis nas Definições

- **Vibração (háptica)** — vibração ao enviar e receber um código IR
  (com botão Testar).
- **Modo noturno (Dark Mode)** — tema escuro.
- **Bloqueio de edição** — proteção contra alterações acidentais do
  esquema.
- **Manter o ecrã ligado (Wake Lock)** — o ecrã não se apaga enquanto usas
  o comando (quando o navegador o suporta).

- **Idiomas da interface (8)** — polaco, inglês (EN), alemão (DE), francês
  (FR), ucraniano (UKR), espanhol (ES), português (PT) e italiano (IT).
  O idioma é detetado automaticamente e também pode ser escolhido
  manualmente nas Definições. Os comentários, o painel AP e as mensagens
  do código Arduino gerado também estão traduzidos.
- **Atualizações da aplicação** — nas Definições, abaixo da escolha do
  idioma, o botão **Verificar atualizações** compara a versão da aplicação
  com a versão mais recente no GitHub Releases do repositório
  jarobochen-lgtm/pilot-ir-esp8266. Se houver uma versão mais recente,
  verás a descrição das alterações e os botões **Descarregar APK**
  e **Abrir no GitHub**.
- **Comando WWW na memória do ESP8266 (HTML / JSON)** — painel nas
  Definições para carregar comandos para a memória do módulo: formato
  **HTML completo** para `/pilot.html` (módulos de 4 MB Flash, p. ex.
  NodeMCU/D1 Mini) ou **JSON leve** para `/remotes.json` (ESP-01 1 MB
  Flash). Escolhes os comandos (todos ou os selecionados), em HTML podes
  incluir as macros; o painel mostra a pré-visualização do tamanho e da
  utilização do LittleFS, permite remover ficheiros do ESP e dá ligações
  rápidas para `/pilot` e `/config`. O comando carregado no módulo
  funciona também sem a aplicação. **Nota:** num módulo existente é
  preciso carregar uma vez o firmware acabado de gerar (`.ino`) para
  ativar o suporte de carregamento.
- **Validação e nome mDNS no configurador** — o configurador verifica os
  endereços IP e os nomes mDNS (sugestões e bloqueio de valores
  inválidos). Também podes definir o teu próprio nome mDNS / host OTA
  (campo sem `.local`, máx. 32 caracteres, com pré-visualização
  `http://<nome>.local`), útil com vários módulos, p. ex. um nome
  diferente para cada divisão.
