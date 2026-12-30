# DogOS Linux 🐕

**Un escritorio en pixel art para Arch Linux y Hyprland, con dos perros criollos que te acompañan todo el día.**

![El escritorio de DogOS al atardecer, en primavera, con Charlotte y Toby dormidos entre las flores](docs/img/escritorio.png)

DogOS convierte una instalación de Arch Linux en un escritorio completo: barra, menús, paneles, avisos, bloqueo, inicio de sesión, menú de arranque y una app de ajustes. Todo comparte los mismos dibujos y los mismos colores, y busca hacerte más fácil el día a día con un estilo poco común y sin perder lo práctico.

> **Estado:** camino de la versión 1.0.0. El escritorio está terminado y se usa a diario. **Falta el instalador automático**, así que hoy se instala [a mano](#instalación).

## Contenido

- [Qué trae](#qué-trae) · [El cielo de verdad](#el-cielo-de-verdad) · [La app de Ajustes](#la-app-de-ajustes) · [Atajos](#atajos)
- [Requisitos](#requisitos) · [Instalación](#instalación) · [Quitarlo](#quitarlo)
- [Cómo está hecho](#cómo-está-hecho) · [Órdenes](#órdenes) · [Personalizar](#personalizar) · [Privacidad](#privacidad)
- [Lo que falta](#lo-que-falta) · [Toby y Charlotte](#toby-y-charlotte) · [Créditos y licencia](#créditos-y-licencia)

## Qué trae

| | |
|---|---|
| **Paisajes** | Cuatro estaciones, cada una con amanecer, día, atardecer y noche. Fijos o animados, con Toby, con Charlotte, con los dos o sin perros |
| **Barra** | Tres tipos: calle, islas y minimalista. Cada escritorio es una caseta, y el perro está en la que usas |
| **Paneles** | Clima, música, wifi y avisos, con un clic en la barra |
| **Menú de programas** | Por temas y con buscador, a pantalla completa o desplegable |
| **Ventanas abiertas** | Todas a la vista con `Super Tab` |
| **Capturas** | Zona, ventana o pantalla; editor con pegatinas; vídeo sin sonido y GIF |
| **Bloqueo e inicio de sesión** | Los perros duermen y abren los ojos cuando escribes la contraseña |
| **Arranque** | Menú de GRUB con un paisaje por estación y logo animado |
| **Todo a juego** | Los programas GTK, Qt y KDE, los iconos de carpetas, el cursor, las terminales, Firefox y Chromium usan los colores de la estación |
| **Tres idiomas** | Español, inglés e italiano |

![Otoño: la terminal con el saludo de DogOS y el panel del clima](docs/img/clima.png)

## El cielo de verdad

El paisaje sigue al sol de tu ciudad. DogOS calcula a qué hora sale y se pone cada día, **sin internet**, y cambia solo:

![Las cuatro estaciones al amanecer, de día, al atardecer y de noche](docs/img/cielos.png)

- **Amanecer:** desde media hora antes de salir el sol hasta una hora después.
- **Atardecer:** desde una hora antes de ponerse hasta media hora después.
- **Luna:** nueva, creciente, llena o menguante, según la fecha.

Si prefieres quedarte siempre en el atardecer, también se puede.

## La app de Ajustes

Se abre con `Super A`. Está escrita en Rust con GTK 4 y reúne los 46 ajustes del escritorio en 13 apartados.

![La app de Ajustes, en el apartado de paisaje y perros](docs/img/ajustes.png)

- Eliges, lo ves en la vista previa y pulsas **Aplicar**. Con `Ctrl Z` vuelves atrás.
- Escribe en cualquier momento para buscar un ajuste.
- Cambia el paisaje, la barra, la letra, los bordes, el teclado, el trackpad, los gestos, los avisos, el bloqueo, el idioma, el clima y más.
- Puedes añadir **iconos tuyos** a la barra desde un PNG.

## Atajos

| Programas | | Ventanas | |
|---|---|---|---|
| `Super Intro` | Terminal | `Super Tab` | Ventanas abiertas |
| `Super E` | Archivos | `Super Q` | Cerrar |
| `Super D` | Buscar un programa | `Super F` | Pantalla completa |
| `Super A` | Ajustes | `Super V` | Soltarla o devolverla al mosaico |
| `Super M` | Música | `Super ←↑↓→` | Ir a otra ventana |
| `Super N` | Avisos | `Super Shift ←↑↓→` | Mover la ventana |
| `Super Espacio` | Idioma del teclado | `Super 1…0` | Ir a un escritorio |
| `Super S` | Capturar zona o ventana | `Super Shift 1…0` | Llevar la ventana a un escritorio |
| `Impr` | Capturar la pantalla | `Super G` | Crear o deshacer un grupo |
| `Super L` | Bloquear | `Super Shift E` | Apagar o cerrar sesión |

**Con tres dedos:** a los lados cambia de escritorio, hacia arriba enseña las ventanas y hacia abajo abre los programas. La lista completa está en Ajustes > Atajos.

![El menú de programas, a pantalla completa](docs/img/programas.png)

## Requisitos

**Para el escritorio**
- Arch Linux, con una cuenta que pueda usar `sudo`.
- Una tarjeta gráfica que funcione con Hyprland. DogOS se desarrolla y se prueba en un portátil con **gráfica Intel y 8 GB de memoria**; con AMD o NVIDIA no se ha probado.
- Los dibujos están pensados para una pantalla de 1920x1080. En otras se amplían o se recortan.

**Para el menú de arranque y el logo**, que son opcionales:
- Arranque UEFI con GRUB.
- Los núcleos `linux-zen` y `linux-lts` como imágenes unificadas (UKI), en `/boot/EFI/Linux`.

## Instalación

> ⚠️ **Todavía no hay instalador, y estos pasos no se han probado en un equipo recién instalado.** Haz antes una copia de tu configuración. Si no tienes soltura con Arch, espera a la versión 1.0.0.

**1. Descarga DogOS.** Déjalo en un sitio fijo: el escritorio se enlaza a esta carpeta y la usa siempre.

```bash
sudo pacman -Syu --needed git
git clone https://github.com/Dog-OS/dogos-linux.git ~/GitHub/dogos-linux
cd ~/GitHub/dogos-linux
```

**2. Instala los paquetes.** Mira antes `packages/base.txt`. La lista incluye paquetes para Intel (`intel-ucode`, `intel-media-driver`, `libva-intel-driver`, `vulkan-intel`, `libvpl`, `vpl-gpu-rt`): si tu equipo es otro, cámbialos por los suyos.

```bash
sudo pacman -S --needed - < packages/base.txt
```

**3. Enlaza la configuración.** Lo hace [GNU Stow](https://www.gnu.org/software/stow/), que no pisa nada: si ya tienes un archivo con el mismo nombre, avisa y se para. Aparta ese archivo y repite.

```bash
mkdir -p ~/.config/systemd/user ~/.local/{bin,share/icons,share/fonts,share/applications,state}
stow -n -v -d home -t ~ $(ls home)    # ensayo: solo dice lo que haría
stow -d home -t ~ $(ls home)
fc-cache -f
```

**4. Prepara los idiomas, los colores y la app.** La primera compilación tarda unos minutos.

```bash
~/.local/bin/dogos-idioma preparar
~/.local/bin/dogos-tema colores
apps/ajustes/instalar.sh
```

**5. Activa los servicios.**

```bash
systemctl --user daemon-reload
systemctl --user enable waybar mako hypridle hyprpolkitagent \
  dogos-fondo dogos-tema.service dogos-tema.timer dogos-toby dogos-ventanas dogos-encendido
sudo systemctl enable NetworkManager bluetooth sddm
chsh -s /usr/bin/zsh    # opcional: ZSH, sin marcos añadidos
```

**6. Pon el inicio de sesión** y reinicia. Elige la sesión **Hyprland (uwsm)**.

```bash
sudo system/sddm/instalar.sh
```

![El inicio de sesión, con los perros dormidos](docs/img/entrada.png)

### El menú de arranque y el logo, opcionales

Tocan el arranque del equipo. Ten a mano un USB de Arch y **prueba siempre antes de fijar**:

```bash
sudo system/respaldo.sh                # copia de seguridad del arranque
sudo system/grub/instalar.sh probar    # añade una línea de prueba a tu menú, que no cambia
sudo system/grub/instalar.sh fijar     # lo deja como principal
sudo system/logo/instalar.sh probar    # y luego fijar
```

![Los cuatro menús de arranque, uno por estación](docs/img/arranque.png)

## Quitarlo

```bash
sudo system/logo/instalar.sh quitar    # solo si los instalaste
sudo system/grub/instalar.sh quitar
sudo system/sddm/instalar.sh quitar
apps/ajustes/instalar.sh quitar
systemctl --user disable dogos-fondo dogos-tema.service dogos-tema.timer dogos-toby dogos-ventanas dogos-encendido
stow -D -d home -t ~ $(ls home)
```

Los paquetes y lo que elegiste (`~/.local/state/dogos`) se quedan.

## Cómo está hecho

```
ajustes/     qué se puede ajustar, y en qué apartado de la app sale
apps/        la app de Ajustes (Rust, GTK 4)
home/        la configuración de cada programa; Stow la enlaza en tu carpeta personal
idiomas/     las traducciones (gettext)
lib/         lo que comparten los programas: paneles, clima, música, wifi, cielo...
packages/    las listas de paquetes
system/      inicio de sesión, menú de arranque y logo: lo que necesita sudo
theme/       colores, plantillas, paisajes y los programas que los dibujan
```

| Pieza | Programa | Lenguaje de la configuración |
|---|---|---|
| Ventanas | Hyprland, con uwsm | Lua |
| Barra | Waybar | JSON y CSS |
| Avisos | mako | INI |
| Fondo | awww | — |
| Bloqueo | hyprlock e hypridle | Propio de Hyprland |
| Inicio de sesión | SDDM | QML |
| Terminales | foot y kitty, con ZSH | INI, propio y ZSH |
| Paneles y órdenes | Propios de DogOS | Python, con GTK 3 |
| Dibujos | Propios de DogOS | JavaScript |

**Una sola fuente para los colores.** Cada estación tiene siete colores de día y siete de noche en `theme/temas/`. `dogos-tema` rellena con ellos las plantillas de `theme/plantillas/` y avisa a cada programa.

**Los dibujos son código.** Los paisajes miden 384x216 y se amplían cinco veces, sin suavizar. Se pueden volver a dibujar con `node theme/estaciones/escenas.js CARPETA`.

## Órdenes

Todo lo que hace la app se puede hacer desde la terminal:

```bash
dogos-ajustes lista                  # todos los ajustes, con lo que hay puesto
dogos-ajustes aplicar barra=islas letra_barra=18
dogos-tema otono atardecer toby      # estación, momento y perro de una vez
dogos-tema momento auto              # que siga al sol
dogos-idioma it                      # el escritorio, en italiano
dogos                                # el saludo, con los datos del equipo
```

## Personalizar

- **Un ajuste nuevo:** `ajustes/LEEME.md`.
- **Un icono tuyo:** Ajustes > Barra y menú > «Añadir un icono tuyo». Medidas, en `theme/barra/MEDIDAS.md`.
- **Otro idioma:** `idiomas/NUEVO_IDIOMA.md`.
- **Algo solo para tu equipo:** `~/.config/hypr/local.lua` y `~/.config/zsh/local.zsh`. Git no los sube.

## Privacidad

DogOS no lleva cuentas ni estadísticas de uso. Solo se conecta para el clima:

- **[Open-Meteo](https://open-meteo.com):** recibe la ciudad, con un kilómetro de precisión, y lo que escribas en el buscador de ciudades.
- **[GeoJS](https://www.geojs.io):** solo si activas la ubicación por internet. Ve tu dirección IP y responde con una ciudad.

De fábrica, la ciudad sale de la zona horaria del equipo.

## Lo que falta

**Para la 1.0.0**
- [ ] Instalador, con ensayo previo, copia de lo que hubiera y paquetes según el equipo.
- [ ] Prueba completa en un Arch recién instalado.
- [ ] Una semana de uso con esa instalación.

**Más adelante**
- [ ] Una ISO para descargar.
- [ ] Más razas de perro.

**Límites conocidos**
- El menú de arranque y el logo necesitan la configuración indicada en los requisitos.
- El logo animado no pide la contraseña de los discos cifrados.
- El menú de arranque está solo en español.

## Toby y Charlotte

Los dibujos, los colores y el carácter de este escritorio salen de mis dos perros. **Toby** parece un schnauzer y **Charlotte** se da un aire a un pastor chiribaya, pero los dos son criollos: no hay otros iguales.

DogOS es un homenaje a ellos y a todos los perros criollos. Muchos siguen esperando una casa. **Si puedes, adopta; y si no puedes, ayuda a quienes los cuidan.**

## Créditos y licencia

El código y los dibujos propios de DogOS llevan licencia [MIT](LICENSE). Los paisajes se dibujan con el núcleo de [codixel](https://github.com/mankidev/codixel), de mankidev. Lo que viene de otras personas, con su licencia, está en [`assets/CREDITS.md`](assets/CREDITS.md).

- Los datos del clima son de Open-Meteo (CC BY 4.0). Su servicio gratuito es solo para uso no comercial.
- Arch Linux y Windows son marcas de sus dueños. DogOS es un proyecto personal, sin relación con ellos.
