# Los 8 Escalones

## Reglas completas del juego

## 1. Inicio de la partida

Participan las 3 clases configuradas:

- Karis
- Filadelfia
- El Remanente

Todas comienzan en el **Escalón 8**.

Antes de comenzar puede configurarse:

- **Preguntas por clase en cada ronda:** 1, 2 o 3.
- **Temporizador:** sin límite, 15, 20 o 30 segundos.
- **Modo interactivo:** el participante elige A, B, C o D.
- **Modo presentador oral:** el presentador marca manualmente si la respuesta fue Bien o Mal.

## 2. Desarrollo de una ronda

En cada escalón, cada clase responde la cantidad de preguntas seleccionada antes de comenzar.

- Las preguntas corresponden al escalón actual de la clase que responde.
- Cada respuesta correcta suma **5 puntos**.
- Cada respuesta incorrecta suma **0 puntos**.
- Las preguntas se eligen aleatoriamente dentro de la categoría asignada.

Al finalizar todas las respuestas de una ronda, se acumula el puntaje de ronda como **stepScore** y se evalúan los movimientos.

## 3. Resultados posibles después de una ronda

### Caso 1: acierta al menos una pregunta

La clase sube **1 escalón**, sin poder pasar del Escalón 1. Conserva los puntos obtenidos en la ronda.

| Escalón anterior | Escalón nuevo |
|---|---|
| 8 | 7 |
| 7 | 6 |
| 6 | 5 |
| 5 | 4 |
| 4 | 3 |
| 3 | 2 |
| 2 | 1 |
| 1 | 1 |

**Ejemplo:** una clase está en el Escalón 6 y acierta 2 preguntas: pasa al Escalón 5 y suma 10 puntos.

### Caso 2: no acierta ninguna pregunta

- Permanece en el mismo escalón, sin importar en cuál se encuentre.
- No gana puntos en esa ronda ni pierde puntos acumulados anteriormente.

## 4. Corte hacia la Final

Cuando el líder llega al **Escalón 2 o menos** y siguen habiendo más de 2 clases activas, se realiza el corte de finalistas.

Las clases se ordenan por:

1. Menor escalón.
2. Mayor cantidad de aciertos en esa ronda.
3. Mayor puntaje acumulado.

Solo las 2 mejores clases pasan al Escalón 1. Las demás quedan eliminadas y continúan en el marcador como participantes eliminados.

### Corte sin empate

Si las dos primeras están claramente separadas de la tercera clase, las 2 mejores clasifican directamente y no se usa una pregunta de aproximación.

**Ejemplo:** una clase está en Escalón 1 y otra en Escalón 2. Ambas clasifican, independientemente de su puntaje acumulado.

### Corte con empate

Existe empate cuando las posiciones que determinan clasificación tienen el mismo escalón y el mismo número de aciertos.

- Las clases en un escalón menor clasifican de forma automática.
- Las clases del mismo escalón con más aciertos que el grupo empatado clasifican automáticamente.
- Las restantes intervienen en una pregunta de aproximación por los cupos disponibles.

**Ejemplo:** hay 4 clases activas; 1 está en Escalón 1 y 3 están en Escalón 2 con 2 aciertos. La primera clasifica automáticamente y las 3 empatadas compiten por el último cupo.

## 5. Preguntas de aproximación

Se usa una pregunta cuyo resultado sea un número exacto.

**Ejemplo:** ¿Cuántos capítulos tiene el libro de Salmos?  
Respuesta exacta: 150.

Cada clase empatada escribe un número. Se calcula:

```text
diferencia = | número ingresado - respuesta exacta |
```

Clasifican las clases con la menor diferencia. Las que no reciben cupo quedan eliminadas.

- La respuesta se revela después de ingresar todos los valores.
- Las respuestas se ordenan de menor a mayor diferencia.
- Si hay varios cupos disponibles, se clasifican varias clases según ese orden.

Las preguntas se eligen aleatoriamente y no se repiten hasta agotar el banco de aproximaciones. Si se agotan, el sistema vuelve a habilitar todas.

**Empate exacto:** si dos respuestas tienen exactamente la misma diferencia, se mantiene el orden previo de las clases basado en escalón, aciertos y puntaje acumulado.

## 6. Gran Final

Solo participan las 2 clases finalistas.

- Ambas comienzan en el Escalón 1.
- Se realizan hasta 5 rondas de pregunta.
- Los turnos son alternados.
- Cada acierto suma 5 puntos y una luz verde.
- Cada error agrega una luz roja y no suma puntos.
- Las categorías se eligen aleatoriamente entre las categorías configuradas desde el Escalón 2 en adelante.

### Final anticipada

La final puede terminar antes de completar las 5 rondas si una clase supera matemáticamente al rival.

**Ejemplo:** una clase tiene 3 aciertos y la otra solo puede alcanzar como máximo 1; la primera gana.

### Al completar las 5 rondas

- Gana la clase con más luces verdes.
- Los puntos acumulados no reemplazan el resultado por luces verdes en la definición final.

Al finalizar la partida, el tablero también muestra el puntaje anual de cada clase: los puntos acumulados de trimestres anteriores (`puntAcumulado`) más los puntos obtenidos en la partida actual.

### Empate en la Final

Si ambas tienen la misma cantidad de luces verdes después de las 5 rondas, comienza **Muerte Súbita**:

- Cada clase recibe una pregunta por turno.
- Se vuelven a presentar pares de preguntas hasta que una clase tenga más aciertos.
- Quien obtenga mayor cantidad de luces verdes en ese desempate gana.

## 7. Temporizador y respuesta

Al mostrarse cada consigna de opción múltiple, las opciones permanecen ocultas durante 10 segundos. Durante ese tiempo se muestra una cuenta regresiva de 10 a 0 y el temporizador de respuesta todavía no corre. Al terminar la lectura, se revelan las opciones y comienza el tiempo configurado para responder.

### Si existe temporizador y llega a cero

- Se muestra la respuesta correcta.
- La respuesta no se marca automáticamente como correcta o incorrecta.
- El presentador debe decidir manualmente con los botones **Bien** o **Mal**.

### Sin límite de tiempo

- El presentador puede revelar la respuesta.
- Luego debe marcarla manualmente como correcta o incorrecta.

### Modo interactivo

El participante selecciona directamente una opción A, B, C o D. El sistema marca la respuesta como correcta o incorrecta.

### Modo presentador oral

Las opciones pueden resaltarse al seleccionarlas, pero el presentador confirma manualmente el resultado con los botones Bien o Mal.

## 8. Reinicio y repetición

- Al finalizar puede volver a jugar con las mismas clases.
- Puede volver a la configuración inicial para modificar participantes o ajustes.
- Una partida en curso puede resetearse mediante el botón de reinicio y su confirmación.
