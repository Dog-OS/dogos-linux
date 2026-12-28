# Ajustes de DogOS

Todo lo que se puede cambiar está en `catalogo.toml`. El menú (`dogos-ajustes`, `SUPER+A`) se construye leyéndolo, y
la app «DogOS Ajustes» hará lo mismo: ninguno de los dos sabe nada de estaciones, iconos ni minutos.

```
catalogo.toml          qué se puede cambiar
   ├── dogos-ajustes   lo enseña y pide el cambio (menú hoy, app mañana)
   └── dogos-tema, dogos-bloqueo, dogos-weather...   lo aplican y dicen cómo está
```

## Campos de un ajuste
| Campo | Qué es |
|---|---|
| `grupo`, `titulo` | dónde sale y con qué nombre |
| `poner` | la orden que lo aplica; el valor elegido se añade al final |
| `opciones` | valor = nombre que se lee |
| `inicial` | el que sale si no se ha elegido nada (solo los de `dogos-tema`) |
| `muestra` | imagen de cada opción; `{}` es el valor |
| `pieza` | es un icono de la barra; dice cuál de sus archivos sirve de muestra |
| `elegir` | en vez de `poner` y `opciones`: una orden con su propio menú |
| `necesita` | solo aparece si existe esa carpeta |

Con una sola opción no sale en el menú: no hay nada que elegir.

## Añadir una opción de icono
Crea una carpeta con los dibujos: `theme/plantillas/piezas/bateria/pila/`. Ya aparece. Para darle un nombre bonito,
añádelo a `opciones` en el catálogo. Tamaños y archivos: `theme/barra/MEDIDAS.md`.

## Añadir un ajuste nuevo
1. El programa que lo aplica acepta el valor como última palabra.
2. Ese programa responde a `ver` con un JSON de `{"clave": "valor"}`.
3. Se apunta en el catálogo.

## Para programas
`dogos-ajustes json` da todo lo anterior con el valor actual y la ruta de cada muestra. `dogos-ajustes CLAVE VALOR`
lo cambia y devuelve 0 si fue bien.
