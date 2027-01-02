# Manual de usuario — IR Pilot / IR Studio

La aplicación sirve para controlar dispositivos por infrarrojos (TV, audio,
decodificador, aire acondicionado) mediante uno o varios módulos ESP8266.

## 1. Dos modos de trabajo

- **IR Pilot** (vista sencilla para el teléfono) — pestañas: Mando,
  Aprendizaje IR, Ajustes.
- **IR Studio** (vista completa) — además Modo AP, Código ESP8266
  (generador `.ino`) y Simulador PWA.

El interruptor entre modos está en **Ajustes / Modo AP** (Cambiar vista:
Solo mando / Abrir modo avanzado). El icono de luna/sol en la barra superior
activa el modo nocturno.

## 2. Primer inicio y conexión con el ESP8266

1. En la pestaña **Código ESP8266** (en modo Studio) configura los pines
   y genera el archivo `.ino` listo, y luego cárgalo en el módulo ESP8266.
2. Pulsa el botón **Conectar con ESP** (esquina superior derecha).
3. Elige el modo:
   - **Vista previa / simulador** — probar el diseño sin hardware.
   - **Hardware** — introduce la dirección predeterminada del ESP8266
     (p. ej. `http://192.168.4.1`, `http://ir-pilot.local` o la dirección
     del router doméstico `http://192.168.x.x`), pruébala y guárdala.

La actualización del firmware de la placa sin cable USB se hace mediante
la dirección `/update` en la red local (OTA).

> **Importante:** un navegador abierto mediante `https://` puede bloquear
> las conexiones a direcciones locales `http://192.168.x.x`. Para el control
> real usa la aplicación APK o una dirección HTTP local.

## 3. Habitaciones (varios módulos ESP8266)

Cada habitación tiene su propio módulo ESP8266 y una dirección IP común
para todos los mandos de esa habitación (p. ej. el TV, el decodificador
y el cine en casa del Salón usan el mismo ESP8266).

- **Dónde gestionarlas:** pulsa **Habitaciones / Habitaciones / ESP** sobre
  la lista de mandos o ve a **Ajustes / Modo AP → Habitaciones y módulos
  ESP8266**.
- **Editar una habitación** (icono de lápiz): puedes cambiar el nombre
  (se actualiza automáticamente en todos los mandos de esa habitación)
  e introducir tu propia dirección IP / mDNS. El campo vacío significa usar
  la dirección predeterminada.
- **Botón Probar:** envía una petición HTTP real al ESP8266 de esa
  habitación (no funciona en el simulador sin una placa conectada).
- **Añadir / eliminar:** debajo de la lista añades una habitación nueva;
  eliminar la entrada de una habitación no elimina los mandos en sí.

## 4. Gestión de mandos y edición del diseño

- **Mover un mando a otra habitación:** elige el mando → **Editar** →
  **Nombre y descripción** → cambia el campo **Habitación** (p. ej. de
  Importar a Dormitorio 2) → **Guardar** → **Listo**.
- **Mando nuevo:** botón **Añadir / Añadir nuevo** (elección de plantilla
  de TV, audio, decodificador, aire acondicionado o vacío).
- **Editar botones:** pulsa **Editar** en la carcasa del mando — puedes
  cambiar nombres, colores, tamaños, orden, protocolos/códigos IR, añadir
  y eliminar botones, duplicar el mando o restablecer el diseño
  predeterminado.
- **Orden de los mandos:** flechas junto al botón de edición / en la lista
  de mandos en Studio.
- **Bloqueo de edición (modo familiar):** en Ajustes activa **Bloqueo de
  edición** para ocultar los botones Editar/Aprendizaje IR. En el mando
  aparecerá un botón **Bloq.** con el que se puede desbloquear la edición
  temporalmente.
- **Favoritos (barra de acceso rápido):** en modo de edición marca los
  botones importantes con una estrella — aparecerán en la barra superior
  independientemente del mando seleccionado.
- **Atajos de teclado (en el ordenador):**

  | Tecla | Acción |
  |---|---|
  | Flechas | Navegación |
  | Enter / Espacio | OK / Play |
  | `+` / `-` | Volumen |
  | `M` | Silencio |
  | Esc / Retroceso | Atrás |
  | `P` | Power |

## 5. Aprender códigos IR del mando original

Funciona de dos maneras (en modo hardware con receptor TSOP4838 / VS1838B
en el ESP8266):

- **Directamente en el mando:** pulsa **Aprendizaje IR** en la carcasa del
  mando → apunta el mando original al receptor del ESP8266 y pulsa un
  botón → tras recibir el código, pulsa el botón en la pantalla para
  sobrescribir su señal.
- **Pestaña Aprendizaje IR:**
  1. Elige el dispositivo de destino (la escucha se iniciará
     automáticamente en el ESP8266 de la habitación de ese dispositivo).
  2. Pulsa **Iniciar escucha** o pega un código Pronto HEX listo y pulsa
     **Decodificar Pronto HEX**.
  3. Verás el protocolo, el código HEX, el gráfico de impulsos RAW
     y la evaluación de estabilidad de la trama.
  4. Guarda el código como botón nuevo o sobrescribe uno existente.

## 6. Macros y temporizador de apagado

Debajo de la carcasa del mando encontrarás los botones:

- **Macros** — crear secuencias de varios botones (incluso de mandos
  distintos) con retardo ajustable entre pasos. Si todos los pasos están
  en la misma habitación, la macro se ejecuta con una sola petición en el
  ESP8266. La macro se puede fijar como botón en el mando.
- **Temporizador de apagado** — cuenta el tiempo en el ESP8266 (funciona
  incluso tras cerrar el teléfono) y envía la señal elegida (p. ej. apagar
  el TV). Puedes fijar en el mando un botón listo **Dormir X min**
  y **Cancelar dormir**.

## 7. Importación, exportación y bases de mandos online

- **Importar desde una base online (Flipper-IRDB / GitHub):** pulsa
  **Base** junto al botón de importar (o **Descargar de la base online**
  en Ajustes). Puedes buscar mandos, filtrar categorías, previsualizar
  códigos IR concretos y elegir:
  - importar como mando nuevo, o
  - añadir los códigos seleccionados al mando actualmente elegido.
- **Direcciones propias de bases:** en **Ajustes / Modo AP → Bases de
  mandos IR (online)** añades tus propios enlaces a repositorios de
  GitHub (incluidas subcarpetas concretas) o a archivos directos `.ir`
  / `.json`. El límite de la API de GitHub sin iniciar sesión es de unos
  60 consultas/h; las listas de archivos se guardan en memoria durante
  10 minutos.
- **Archivos locales y copia de seguridad:** en Ajustes exportas/importas
  un mando individual (JSON o Flipper Zero `.ir`), una copia de seguridad
  completa (mandos, habitaciones, macros, favoritos, bases, ajustes)
  o un archivo independiente de mando offline (HTML).

## 8. Opciones útiles en Ajustes

- **Vibración (háptica)** — vibración al enviar y recibir un código IR
  (con botón Probar).
- **Modo nocturno (Dark Mode)** — tema oscuro.
- **Bloqueo de edición** — protección contra cambios accidentales del
  diseño.
- **Mantener la pantalla encendida (Wake Lock)** — la pantalla no se apaga
  mientras usas el mando (cuando el navegador lo admite).

- **Idiomas de la interfaz (8)** — polaco, inglés (EN), alemán (DE),
  francés (FR), ucraniano (UKR), español (ES), portugués (PT) e italiano
  (IT). El idioma se detecta automáticamente y también se puede elegir
  manualmente en Ajustes. Los comentarios, el panel AP y los mensajes del
  código Arduino generado también están traducidos.
- **Actualizaciones de la aplicación** — en Ajustes, debajo de la selección
  de idioma, el botón **Buscar actualizaciones** compara la versión de la
  aplicación con la última versión publicada en GitHub Releases del
  repositorio jarobochen-lgtm/pilot-ir-esp8266. Si hay una versión más
  reciente, verás la descripción de los cambios y los botones
  **Descargar APK** y **Abrir en GitHub**.
- **Mando WWW en la memoria del ESP8266 (HTML / JSON)** — panel en Ajustes
  para subir mandos a la memoria del módulo: formato **HTML completo** a
  `/pilot.html` (módulos de 4 MB Flash, p. ej. NodeMCU/D1 Mini) o
  **JSON ligero** a `/remotes.json` (ESP-01 1 MB Flash). Eliges los mandos
  (todos o los seleccionados), en HTML puedes incluir las macros; el panel
  muestra una vista previa del tamaño y del uso de LittleFS, permite
  eliminar archivos del ESP y ofrece enlaces rápidos a `/pilot`
  y `/config`. El mando subido al módulo funciona también sin la
  aplicación. **Nota:** en un módulo existente hay que cargar una vez el
  firmware recién generado (`.ino`) para activar el soporte de subida.
- **Validación y nombre mDNS en el configurador** — el configurador
  comprueba las direcciones IP y los nombres mDNS (sugerencias y bloqueo de
  valores no válidos). También puedes establecer tu propio nombre mDNS /
  host OTA (campo sin `.local`, máx. 32 caracteres, con vista previa
  `http://<nombre>.local`), útil con varios módulos, p. ej. un nombre
  distinto para cada habitación.
