# Ajustes de DogOS

Todo lo que se puede cambiar está en `catalogo.toml`. El menú (`dogos-ajustes`, `SUPER+A`) se construye leyéndolo, y
la app «DogOS Ajustes» hará lo mismo: ninguno de los dos sabe nada de estaciones, iconos ni minutos.

```
catalogo.toml          qué se puede cambiar
   ├── dogos-ajustes   lo enseña y pide el cambio (menú hoy, app mañana)
   └── dogos-tema, dogos-equipo, dogos-bloqueo...   lo aplican y dicen cómo está
```

## Campos de un ajuste
| Campo | Qué es |
|---|---|
| `grupo`, `titulo` | dónde sale y con qué nombre |
| `poner` | la orden que lo aplica; el valor elegido se añade al final |
| `opciones` | valor = nombre que se lee |
| `inicial` | el que sale si no se ha elegido nada, y al que se vuelve con los valores de fábrica |
| `ayuda` | una frase corta que lo explica, si el nombre no basta |
| `tipo` | `interruptor`: sus opciones son `si` y `no`, y no se escriben. `numero`: con `rango = [desde, hasta, paso]` y `unidad`; la app lo enseña como deslizador |
| `muestra` | imagen de cada opción; `{}` es el valor |
| `pieza` | es un icono de la barra; dice cuál de sus archivos sirve de muestra |
| `elegir` | en vez de `poner` y `opciones`: una orden con su propio menú |
| `traducir` | con `false`, sus opciones son nombres propios y se quedan igual en todos los idiomas |
| `familias` | solo en `letra`: cómo se llama cada una para el sistema (`fc-list : family`) y su tamaño en la barra |
| `necesita` | solo aparece si existe esa carpeta |

Con una sola opción no sale en el menú: no hay nada que elegir.

## Añadir una opción de icono
Crea una carpeta con los dibujos: `theme/plantillas/piezas/bateria/pila/`. Ya aparece. Para darle un nombre bonito,
añádelo a `opciones` en el catálogo y ejecuta `dogos-idioma preparar`, para traducirlo. Tamaños y archivos: `theme/barra/MEDIDAS.md`.

## Añadir una letra
Instala la fuente y apúntala en `opciones` y `familias` del ajuste `letra`. En la barra, «mié 28/12/26» tiene que caber en
112 píxeles: con las letras anchas, 15 en vez de 16. Si el nombre está mal, el sistema pone otra sin avisar. Llega a la barra, los menús, los avisos, los
paneles, las ventanas y los programas. No cambia dos cosas: los dibujos de píxeles (el número de las casetas, la hora
del bloqueo y la temperatura grande usan Jersey 10) y las terminales, que necesitan una letra de ancho fijo.

## Añadir un idioma
En `idiomas/NUEVO_IDIOMA.md`.

## Añadir un ajuste nuevo
1. El programa que lo aplica acepta el valor como última palabra.
2. Ese programa responde a `ver` con un JSON de `{"clave": "valor"}`.
3. Se apunta en el catálogo, en español, y `dogos-idioma preparar` añade sus nombres a `idiomas/*.po` para traducirlos.

## Para programas
`dogos-ajustes json` da todo lo anterior con el valor actual y la ruta de cada muestra. `dogos-ajustes CLAVE VALOR`
lo cambia y devuelve 0 si fue bien.

## La app

La ventana de `SUPER+A` está en `apps/ajustes` (Rust, GTK 4). Se instala con `apps/ajustes/instalar.sh`; si no está, sale el menú.

- `apartados.toml` reparte los ajustes en apartados, y tiene las acciones, las órdenes con contraseña y la lista de atajos.
- `apartados.py` lo junta con el catálogo y lo entrega traducido: `dogos-ajustes app`.
- Un ajuste nuevo se escribe en `catalogo.toml` y su clave se añade a un apartado. No hay que tocar Rust.
- Después de escribir textos nuevos: `dogos-idioma preparar`.
