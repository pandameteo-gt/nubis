# NUBIS · ¡Juega con Nubis!

Juguete 3D interactivo con Nubis, la nube del INSIVUMEH. Estira su cara (como en la pantalla de inicio de los clásicos de plataformas en 3D), gíralo 360°, fija deformaciones y escúchalo hablar.

**Jugar:** https://pandameteo-gt.github.io/nubis/

## Controles
- **Un dedo sobre Nubis:** estira esa parte. **Dos dedos:** dos partes a la vez.
- **Arrastrar el fondo:** girar 360°. **Pellizcar el fondo:** zoom.
- **FIJAR** (mantener) y soltar: la deformación se queda. **SOLTAR** libera todo. **REINICIAR** lo deja como nuevo.
- **Menú de vistas:** frontal, ¾, laterales, posterior, superior, inferior y rotación automática.
- **Atuendo:** botón arriba a la derecha: suéter clásico o de Navidad (con gorro). En diciembre arranca en Navidad.
- **Botones amarillos:** Bingo, Misión Meteorológica, Enlaces de interés, Calendario de Adviento (abre el día de hoy) y Nubis Bot.
- **Computadora:** guante con el mouse · Shift/F fijar · S soltar · 0 reiniciar · flechas girar · rueda zoom · M sonido · 1–8 vistas. También funciona con control de juego.

## Archivos
| Archivo | Qué es |
|---|---|
| `index.html` | La página |
| `app.js` | El juego (Three.js r187 incluido, minificado) |
| `model.js` | Modelo 3D de Nubis (cuerpo, suéter y bufanda navideña) |
| `rig.json` | Ajuste de los lentes y del estampado |
| `logo.webp` | Logotipo oficial del INSIVUMEH (estampado en la bufanda) |
| `nubis_base.webp`, `nubis.webp` | Arte original de Nubis |
| `voz/*.mp3` | Voces de Nubis (Azure). Si falta un archivo, se usa la voz del sistema |
| `src/` | Código fuente legible |
| `music/` | Nubis Música: página oficial del proyecto musical (sencillo Soy Nubis) |

## Cambiar o agregar una voz
Reemplaza el MP3 en `voz/` con el mismo nombre y vuelve a ejecutar `publicar_nubis.bat`.
