# Adivina quién

Juego web para dos personas, con tablero en 3D y chat.

Para jugar: https://cmas-udd.github.io/adivinaquien/

## Cómo se juega

1. Cada jugador abre la página, pone su nombre y toca "Iniciar juego".
2. Cuando están los dos, la partida empieza sola y a cada uno le toca un personaje al azar.
3. Se hacen preguntas de sí o no por el chat y se bajan las fichas que no calzan.
4. Para arriesgarse, se toca "Adivinar", se elige a la persona y se confirma.

En la sala juegan dos personas a la vez. Para que otra pareja juegue al mismo tiempo, los dos agregan el mismo nombre de sala a la dirección, por ejemplo `?sala=equipo2`.

## Archivos

- `index.html`: el juego
- `online.js`: la conexión entre los dos jugadores, por servidores públicos de mensajes (MQTT)
- `mqtt.min.js`: biblioteca MQTT.js 5.10.1, licencia MIT
- `personajes.json`: nombres y fotos. Para cambiar a alguien, se edita aquí
- `fotos/`: una foto por personaje, de 440 x 521 píxeles
- `camilo-gana2.webp`: la imagen que aparece al ganar
- `piezas.json`: las piezas del tablero, sacadas del modelo para imprimir en 3D

## Probar en el computador

```
python3 -m http.server 8000
```

Luego abrir http://localhost:8000 en dos pestañas.

## Privacidad

El chat y los nombres de los jugadores pasan por servidores públicos, así que no hay que escribir nada privado.

Las fotos son de personas reales que aceptaron aparecer. Si alguien quiere salir, se borra su foto y su línea en `personajes.json`.
