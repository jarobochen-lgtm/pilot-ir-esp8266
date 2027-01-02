# IR Pilot / IR Studio — mando IR con ESP8266

[Polski](README.md) · [English](README.en.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Українська](README.uk.md) · [Português](README.pt.md) · [Italiano](README.it.md)

Un mando a distancia infrarrojo (IR) universal como aplicación web/PWA y
Android (Capacitor), que funciona con un módulo **ESP8266** en modo de
punto de acceso (AP). La aplicación incluye un configurador del módulo y
un generador de firmware para ESP8266: no hace falta escribir código.

## Funciones

- Dos modos: un sencillo **IR Pilot** para el teléfono y un completo
  **IR Studio** (configuración AP, generador de firmware `.ino`, simulador)
- Controla tu televisor, equipo de audio, decodificador y aire
  acondicionado mediante uno o varios módulos ESP8266: cada habitación
  tiene su propio módulo y su dirección
- Aprendizaje de códigos IR desde el mando original (receptor
  TSOP4838 / VS1838B), decodificación Pronto HEX, gráfico de impulsos RAW
- Importación de mandos desde bases de datos en línea (Flipper-IRDB /
  GitHub) y archivos locales (JSON, `.ir` de Flipper Zero), copia de
  seguridad completa, mando sin conexión (HTML)
- Macros, temporizador de apagado ejecutado en el ESP8266, favoritos,
  bloqueo de edición, atajos de teclado, modo nocturno, vibración,
  Wake Lock
- Actualización del firmware del módulo por OTA (`/update`)
- Idiomas de la interfaz (8): polaco, inglés (EN), alemán (DE),
  francés (FR), ucraniano (UKR), español (ES), portugués (PT)
  e italiano (IT): se detectan automáticamente y también se pueden
  elegir manualmente; los comentarios, el panel AP y los mensajes del
  código Arduino generado también están traducidos
- Comprobación de actualizaciones de la aplicación en Ajustes: última
  versión desde GitHub Releases, registro de cambios y descarga del APK
- Mando web guardado en el ESP8266: sube los mandos al módulo como
  HTML completo (`/pilot.html`, placas con 4 MB de Flash como
  NodeMCU/D1 Mini) o JSON ligero (`/remotes.json`, ESP-01 con 1 MB de
  Flash), selección de mandos, macros en HTML, vista previa del uso de
  LittleFS, eliminación de archivos, enlaces rápidos a `/pilot` y
  `/config`. En un módulo ya existente, sube una vez el firmware recién
  generado (`.ino`) para habilitar la subida de archivos
- Validación de direcciones IP y nombres mDNS en el configurador
  (avisos y bloqueo de valores no válidos)
- PWA (instalable en el teléfono, funciona sin conexión) y versión
  Android (APK compilado con GitHub Actions)

Detalles: **[Manual de usuario (en polaco)](docs/instrukcja-obslugi.md)**

## Esquema de conexión

![Esquema de conexión: ESP8266 con emisor y receptor IR](docs/schemat-polaczen.svg)

- **Emisor:** D2 (GPIO4) → R1 220 Ω → base del transistor Q1 2N2222
  (NPN), emisor a masa, colector a través de un LED IR de 940 nm (D1,
  cátodo al colector) y la resistencia R2 de 22 Ω a +5 V. R2 limita la
  corriente del LED: elígela según tu LED (normalmente 10–47 Ω a +5 V);
  sin ella, el LED y el transistor pueden dañarse.
- **Receptor:** TSOP4838 (38 kHz): OUT a D5 (GPIO14), VCC a 3V3, GND a
  masa; condensador C1 de 100 nF entre VCC y GND junto al receptor.
- El ESP8266, el emisor de Q1 y el receptor comparten una masa común.
  El esquema muestra los pines predeterminados: TX = D2 (GPIO4),
  RX = D5 (GPIO14); en el configurador (pestaña Modo AP, «Placa ESP8266
  y asignación de pines IR») puedes elegir otros GPIO para el emisor y
  el receptor, p. ej. RX en D6 (GPIO12); en ese caso conecta el
  receptor al pin elegido.

## Seguridad: cambia las contraseñas por las tuyas

> **Importante:** la contraseña predeterminada de la red AP del módulo
> es `pilot1234` y se conoce por el código fuente. Cámbiala por la tuya
> antes de usar el módulo.

- **Los nombres de red y las contraseñas se ajustan en el
  configurador** (pestaña Modo AP): el nombre de la red AP (SSID) y su
  contraseña (WPA2, al menos 8 caracteres) y, en modo AP + Router
  (STA), el nombre y la contraseña de tu Wi-Fi doméstico. Puedes
  cambiarlos por los tuyos **antes de generar el código `.ino`** o
  antes de enviar la configuración al módulo con el botón «Enviar
  configuración al ESP8266»; los valores introducidos en el
  configurador pasan al firmware. Los valores iniciales
  (`ESP-IR-Pilot` / `pilot1234`) son solo un punto de partida: no los
  dejes sin cambiar.
- Las contraseñas introducidas en el configurador se guardan en la
  memoria del módulo (LittleFS) y en el archivo `.ino` generado. No
  subas código generado con tus propias contraseñas a un repositorio,
  especialmente si es público.
- **La actualización OTA (`/update`) y los cambios de configuración**
  actualmente no requieren contraseña: cualquiera dentro del alcance de
  la red AP o de la red local puede usarlos. Por eso, pon una
  contraseña AP segura, no compartas el módulo fuera de una red local
  de confianza y no lo expongas a internet (sin redirección de puertos
  en tu router).

## Capturas de pantalla

| Mando Pioneer CU-XR056 | Aire acondicionado |
| --- | --- |
| ![Mando Pioneer CU-XR056](docs/screenshots/pilot-pioneer.jpg) | ![Aire acondicionado](docs/screenshots/klimatyzacja.jpg) |
| **Macros** | **Aprendizaje de códigos IR** |
| ![Macros](docs/screenshots/makra.jpg) | ![Aprendizaje de códigos IR](docs/screenshots/uczenie-ir.jpg) |

## Descargar la aplicación Android

Consigue el APK ya listo en la pestaña **[Releases](../../releases)**:
descarga la última versión (`IR-Pilot-vX.Y.Z.apk`) e instálala en tu
teléfono. Las versiones de lanzamiento están firmadas con la clave de
publicación del autor; los artefactos de las compilaciones normales
(`dev-...`) son versiones de depuración para pruebas.

## Ejecución local

Se requiere Node.js 22.

```bash
npm install
npm run dev
```

La aplicación de desarrollo se ejecuta en el puerto 3000. Compilación de
producción:

```bash
npm run build
npm run preview
```

## Configuración

Copia `.env.example` a `.env` y rellena los valores (incluidos
`GEMINI_API_KEY` y `APP_URL`). No subas `.env`: está en `.gitignore`.

## Android (APK)

El workflow **Build Android APK**
(`.github/workflows/build-android-apk.yml`) compila el APK con
Capacitor al hacer push a `main`/`master` (excepto cambios solo de
documentación) o manualmente (workflow_dispatch) y lo ofrece como
artefacto de Actions durante 30 días. Después de crear una etiqueta de
versión, p. ej. `v0.1.0`, el mismo workflow publica el APK en
**GitHub Releases**. La aplicación permite conexiones HTTP (sin cifrar)
al ESP8266 en la red local.

## Estructura del proyecto

| Ruta | Contenido |
|---|---|
| `src/components/` | Vistas: mando, aprendizaje, firmware, configuración AP, simulador, habitaciones |
| `src/utils/` | Cliente ESP8266, generador de firmware, formatos IR, importación/exportación |
| `src/data/presets.ts` | Ajustes predefinidos de dispositivos |
| `src/types/ir.ts` | Tipos de datos IR |
| `public/` | Iconos PWA y recursos estáticos |
| `.github/workflows/` | Compilación del APK de Android |

## Estado

Versión de prueba, en desarrollo activo.

## Licencia

[MIT](LICENSE)
