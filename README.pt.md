# IR Pilot / IR Studio — comando IR com ESP8266

[Polski](README.md) · [English](README.en.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Українська](README.uk.md) · [Español](README.es.md) · [Italiano](README.it.md)

Um comando infravermelho (IR) universal como aplicação web/PWA e
Android (Capacitor), a funcionar com um módulo **ESP8266** em modo de
ponto de acesso (AP). A aplicação inclui um configurador do módulo e um
gerador de firmware para ESP8266 — não é preciso escrever código.

## Funcionalidades

- Dois modos: um simples **IR Pilot** para o telemóvel e um completo
  **IR Studio** (configuração AP, gerador de firmware `.ino`, simulador)
- Controla a tua televisão, sistema de áudio, box e ar condicionado
  através de um ou vários módulos ESP8266 — cada divisão tem o seu
  próprio módulo e endereço
- Aprendizagem de códigos IR a partir do comando original (recetor
  TSOP4838 / VS1838B), descodificação Pronto HEX, gráfico de impulsos RAW
- Importação de comandos de bases de dados online (Flipper-IRDB /
  GitHub) e de ficheiros locais (JSON, `.ir` do Flipper Zero), cópia de
  segurança completa, comando offline (HTML)
- Macros, temporizador de desligar executado no ESP8266, favoritos,
  bloqueio de edição, atalhos de teclado, modo noturno, vibração,
  Wake Lock
- Atualização do firmware do módulo por OTA (`/update`)
- Idiomas da interface (8): polaco, inglês (EN), alemão (DE),
  francês (FR), ucraniano (UKR), espanhol (ES), português (PT)
  e italiano (IT) — detetados automaticamente, também podem ser
  escolhidos manualmente; os comentários, o painel AP e as mensagens
  do código Arduino gerado também estão traduzidos
- Verificação de atualizações da aplicação nas Definições — versão mais
  recente do GitHub Releases, registo de alterações e descarregamento
  do APK
- Comando web guardado no ESP8266: envia os comandos para o módulo
  como HTML completo (`/pilot.html`, placas com 4 MB de Flash como
  NodeMCU/D1 Mini) ou JSON leve (`/remotes.json`, ESP-01 com 1 MB de
  Flash), seleção de comandos, macros em HTML, pré-visualização da
  utilização do LittleFS, eliminação de ficheiros, ligações rápidas
  para `/pilot` e `/config`. Num módulo já existente, envia uma vez o
  firmware recém-gerado (`.ino`) para ativar o suporte ao envio
- Validação de endereços IP e nomes mDNS no configurador (avisos e
  bloqueio de valores inválidos)
- PWA (instalável no telemóvel, funciona offline) e versão Android
  (APK compilado com GitHub Actions)

Detalhes: **[Manual do utilizador (em polaco)](docs/instrukcja-obslugi.md)**

## Esquema de ligação

![Esquema de ligação: ESP8266 com emissor e recetor IR](docs/schemat-polaczen.svg)

- **Emissor:** D2 (GPIO4) → R1 220 Ω → base do transístor Q1 2N2222
  (NPN), emissor à massa, coletor através de um LED IR de 940 nm (D1,
  cátodo no coletor) e da resistência R2 de 22 Ω para +5 V. R2 limita a
  corrente do LED — escolhe-a para o teu LED (normalmente 10–47 Ω a
  +5 V); sem ela, o LED e o transístor podem ficar danificados.
- **Recetor:** TSOP4838 (38 kHz) — OUT para D5 (GPIO14), VCC para 3V3,
  GND à massa; condensador C1 de 100 nF entre VCC e GND junto ao recetor.
- O ESP8266, o emissor de Q1 e o recetor partilham uma massa comum. O
  esquema mostra os pinos predefinidos: TX = D2 (GPIO4), RX = D5
  (GPIO14) — no configurador (separador Modo AP, «Placa ESP8266 e
  mapeamento de pinos IR») podes escolher outros GPIO para o emissor e
  o recetor, p. ex. RX em D6 (GPIO12); nesse caso liga o recetor ao
  pino escolhido.

## Segurança — muda as palavras-passe para as tuas

> **Importante:** a palavra-passe predefinida da rede AP do módulo é
> `pilot1234` e é conhecida a partir do código-fonte. Muda-a para a tua
> antes de usares o módulo.

- **Os nomes de rede e as palavras-passe são definidos no
  configurador** (separador Modo AP): o nome da rede AP (SSID) e a sua
  palavra-passe (WPA2, pelo menos 8 caracteres) e — no modo AP + Router
  (STA) — o nome e a palavra-passe do teu Wi-Fi doméstico. Podes
  mudá-los para os teus **antes de gerar o código `.ino`** ou antes de
  enviar a configuração para o módulo com o botão «Enviar configuração
  para o ESP8266»; os valores introduzidos no configurador vão para o
  firmware. Os valores iniciais (`ESP-IR-Pilot` / `pilot1234`) são
  apenas um ponto de partida — não os deixes por mudar.
- As palavras-passe introduzidas no configurador são guardadas na
  memória do módulo (LittleFS) e no ficheiro `.ino` gerado. Não faças
  commit de código gerado com as tuas próprias palavras-passe para um
  repositório, sobretudo público.
- **A atualização OTA (`/update`) e as alterações de configuração**
  atualmente não exigem palavra-passe — qualquer pessoa ao alcance da
  rede AP / rede local pode usá-las. Por isso, define uma palavra-passe
  AP forte, não partilhes o módulo fora de uma rede local de confiança
  e não o exponhas à internet (sem reencaminhamento de portas no teu
  router).

## Capturas de ecrã

| Comando Pioneer CU-XR056 | Ar condicionado |
| --- | --- |
| ![Comando Pioneer CU-XR056](docs/screenshots/pilot-pioneer.jpg) | ![Ar condicionado](docs/screenshots/klimatyzacja.jpg) |
| **Macros** | **Aprendizagem de códigos IR** |
| ![Macros](docs/screenshots/makra.jpg) | ![Aprendizagem de códigos IR](docs/screenshots/uczenie-ir.jpg) |

## Descarregar a aplicação Android

Obtém o APK pronto no separador **[Releases](../../releases)** —
descarrega a versão mais recente (`IR-Pilot-vX.Y.Z.apk`) e instala-a no
teu telemóvel. As versões de lançamento são assinadas com a chave de
publicação do autor; os artefactos das compilações normais (`dev-...`)
são versões de depuração para testes.

## Execução local

É necessário Node.js 22.

```bash
npm install
npm run dev
```

A aplicação de desenvolvimento corre na porta 3000. Compilação de
produção:

```bash
npm run build
npm run preview
```

## Configuração

Copia `.env.example` para `.env` e preenche os valores (incluindo
`GEMINI_API_KEY` e `APP_URL`). Não faças commit do `.env` — está no
`.gitignore`.

## Android (APK)

O workflow **Build Android APK**
(`.github/workflows/build-android-apk.yml`) compila o APK com
Capacitor ao fazer push para `main`/`master` (exceto alterações só de
documentação) ou manualmente (workflow_dispatch) e disponibiliza-o
como artefacto do Actions durante 30 dias. Depois de criares uma tag de
versão, p. ex. `v0.1.0`, o mesmo workflow publica o APK no
**GitHub Releases**. A aplicação permite ligações HTTP (sem encriptação)
ao ESP8266 na rede local.

## Estrutura do projeto

| Caminho | Conteúdo |
|---|---|
| `src/components/` | Vistas: comando, aprendizagem, firmware, configuração AP, simulador, divisões |
| `src/utils/` | Cliente ESP8266, gerador de firmware, formatos IR, importação/exportação |
| `src/data/presets.ts` | Predefinições de dispositivos |
| `src/types/ir.ts` | Tipos de dados IR |
| `public/` | Ícones PWA e recursos estáticos |
| `.github/workflows/` | Compilação do APK Android |

## Estado

Versão de teste, em desenvolvimento ativo.

## Licença

[MIT](LICENSE)
