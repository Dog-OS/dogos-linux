// Inicio de sesión de DogOS: igual que la pantalla de bloqueo (home/hypr/.config/hypr/hyprlock.conf).
// Los perros duermen y abren los ojos al escribir la contraseña.
import QtQuick
import "datos.js" as Datos

Rectangle {
    id: raiz

    // ---- Qué paisaje toca. Un valor raro en la configuración no puede dejar la pantalla en blanco
    readonly property string estacion: Datos.colores[config.estacion] ? config.estacion : "invierno"
    readonly property var momentos: ["amanecer", "dia", "atardecer", "noche"]
    readonly property var horas: {
        const dichas = String(config.horas).split(" ").map(Number);
        return dichas.length === 4 && dichas.every(h => h >= 0 && h < 1440) ? dichas : [390, 480, 1080, 1170];
    }
    readonly property string momento: {
        if (momentos.includes(config.momento))
            return config.momento;
        const minuto = ahora.getHours() * 60 + ahora.getMinutes();
        for (let i = 3; i >= 0; i--)
            if (minuto >= horas[i])
                return momentos[i];
        return "noche";
    }
    readonly property string escena: {
        const con = `${estacion}-${momento}-${config.perros}`;
        return Datos.ojos[con] ? con : `${estacion}-${momento}`;
    }
    readonly property var tono: Datos.colores[estacion][momento === "amanecer" || momento === "dia" ? "dia" : "noche"]
    readonly property color discreto: Qt.tint(tono.apagado, Qt.alpha(tono.texto, 0.4))
    readonly property string letra: config.letra || "Noto Sans"  // la del escritorio; la hora es dibujo y va siempre en píxeles
    property date ahora: new Date()

    // ---- El idioma del escritorio. Las frases se escriben en español; sus traducciones las trae datos.js (idiomas/*.po)
    readonly property string idioma: Datos.textos[config.idioma] ? config.idioma : "es"
    function tr(frase) { return Datos.textos[idioma][frase] || frase; }

    // ---- Medidas: todo está pensado a 1920x1080 y se amplía entero en otras pantallas
    readonly property real zoom: Math.min(width / 1920, height / 1080)
    // Ampliada a medias, la letra del sistema se emborrona; a tamaño justo es la única que respeta cada celda
    readonly property int trazo: zoom === 1 ? Text.NativeRendering : Text.QtRendering

    // ---- Quién entra y con qué sesión
    property int usuario: 0
    property int sesion: 0
    readonly property string cuenta: usuarios.count ? usuarios.objectAt(usuario).nombre : ""
    property string estado: ""  // "", "mirando" o "fallo"
    property string aviso: ""

    function entrar() {
        if (!clave.text || estado === "mirando")
            return;
        estado = "mirando";
        aviso = "";
        sddm.login(cuenta, clave.text, sesion);
    }

    width: 1920
    height: 1080
    color: tono.fondo

    Component.onCompleted: {
        usuario = Math.max(0, userModel.lastIndex);
        sesion = Math.max(0, sessionModel.lastIndex);
        if (!userModel.lastUser)  // primera vez: la sesión buena es la que lleva uwsm
            for (let i = 0; i < sesiones.count; i++)
                if (sesiones.objectAt(i).archivo.includes("uwsm"))
                    sesion = i;
        clave.forceActiveFocus();
    }
    // Se escriba donde se escriba, la contraseña va a su sitio
    Keys.onEscapePressed: clave.forceActiveFocus()
    Keys.onPressed: evento => {
        if (clave.activeFocus || !clave.enabled || evento.text < " " || evento.text === "\x7f")
            return;
        clave.forceActiveFocus();
        clave.insert(clave.length, evento.text);
        estado = "";
        evento.accepted = true;
    }

    FontLoader { id: jersey; source: "Jersey10.ttf" }
    FontLoader { id: huella; source: "DogOSHuella.ttf" }
    Timer { interval: 1000; running: true; repeat: true; onTriggered: raiz.ahora = new Date() }

    Instantiator {
        id: usuarios
        model: userModel
        delegate: QtObject {
            required property var model
            readonly property string nombre: model.name
            readonly property string visible: model.realName || model.name
        }
    }
    Instantiator {
        id: sesiones
        model: sessionModel
        delegate: QtObject {
            required property var model
            readonly property string nombre: model.name
            readonly property string archivo: model.file
        }
    }

    Connections {
        target: sddm
        function onLoginFailed() {
            raiz.estado = "fallo";
            clave.text = "";
            olvidar.restart();
        }
        function onLoginSucceeded() { telon.color = raiz.tono.fondo; telon.opacity = 1; }
        function onInformationMessage(message) {
            raiz.aviso = /locked/i.test(message) ? raiz.tr("Demasiados fallos: espera 10 min") : message;
        }
    }
    Timer { id: olvidar; interval: 2500; onTriggered: if (raiz.estado === "fallo") raiz.estado = "" }

    // ---- El paisaje. Los ojos van dentro, así caen en su sitio en cualquier pantalla
    Item {
        width: 1920
        height: 1080
        anchors.centerIn: parent
        scale: Math.max(raiz.width / 1920, raiz.height / 1080)
        Image {
            anchors.fill: parent
            source: `fondos/${raiz.escena}.png`
            smooth: false
        }
        Repeater {
            model: Datos.ojos[raiz.escena] || []
            Rectangle {
                required property var modelData
                x: modelData[0] * 10
                y: modelData[1] * 10
                width: modelData[2] * 10
                height: modelData[3] * 10
                color: modelData[4]
                visible: clave.text !== ""
            }
        }
    }

    // ---- Todo lo demás, solo en la pantalla principal
    Item {
        width: 1920
        height: 1080
        anchors.centerIn: parent
        scale: raiz.zoom
        visible: primaryScreen

        Text {
            x: Math.round((parent.width - width + 12) / 2)  // cada cifra lleva una celda de aire a su derecha
            y: 24
            text: Qt.formatTime(raiz.ahora, "HH:mm")
            font { family: jersey.name; pixelSize: 224; kerning: false }  // celdas de 12 píxeles justos
            renderType: raiz.trazo
            color: raiz.tono.texto
        }
        Rotulo {
            centrado: true
            y: 222
            tamano: 32
            // Los días y los meses los trae Qt: aquí no hace falta que el idioma esté generado en el sistema
            // Al traducir: «martes 29 de diciembre». dddd es el día, d el número y MMMM el mes; entre '' va lo que se lee tal cual
            text: Qt.locale(raiz.idioma).toString(raiz.ahora, raiz.tr("dddd d 'de' MMMM"))
            color: raiz.tono.acento
        }

        // La cuenta. Con varias, un clic o las flechas pasan a la siguiente
        Rotulo {
            centrado: true
            y: 274
            text: (usuarios.count > 1 ? "‹  " : "") + (usuarios.count ? usuarios.objectAt(raiz.usuario).visible : "") + (usuarios.count > 1 ? "  ›" : "")
            tamano: 40
            MouseArea {
                anchors.fill: parent
                enabled: usuarios.count > 1
                cursorShape: enabled ? Qt.PointingHandCursor : Qt.ArrowCursor
                onClicked: raiz.usuario = (raiz.usuario + 1) % usuarios.count
            }
        }

        Rectangle {
            id: campo
            anchors.horizontalCenter: parent.horizontalCenter
            y: 344
            width: 446
            height: 70
            radius: 8
            color: Qt.alpha(raiz.tono.fondo, 0.9)
            border.width: 3
            border.color: raiz.estado === "fallo" ? raiz.tono.alerta : raiz.estado === "mirando" ? raiz.tono.grupo
                          : clave.activeFocus ? raiz.tono.acento : raiz.tono.apagado  // el acento, solo donde está el foco

            Rotulo {
                centrado: true
                y: Math.round((parent.height - height) / 2)
                halo: false
                visible: !clave.text || raiz.estado === "mirando"
                text: raiz.estado === "fallo" ? raiz.tr("Esa no es") : raiz.estado === "mirando" ? raiz.tr("Un momento…") : raiz.tr("Contraseña")
                color: raiz.estado === "fallo" ? raiz.tono.alerta : raiz.discreto
            }
            Row {
                anchors.centerIn: parent
                spacing: 6
                visible: raiz.estado !== "mirando"
                Repeater {
                    model: Math.min(clave.text.length, 12)
                    Text {
                        text: "\ue000"
                        font.family: huella.name
                        font.pixelSize: 32
                        renderType: raiz.trazo
                        color: raiz.tono.texto
                    }
                }
            }
            TextInput {
                id: clave
                anchors.fill: parent
                opacity: 0  // se escribe aquí, pero se ven las huellas
                echoMode: TextInput.Password
                enabled: raiz.estado !== "mirando"
                activeFocusOnTab: true
                onTextEdited: if (raiz.estado === "fallo") raiz.estado = ""
                onEnabledChanged: if (enabled) forceActiveFocus()
                onAccepted: raiz.entrar()
                Keys.onEscapePressed: text = ""
                Keys.onUpPressed: if (usuarios.count > 1) raiz.usuario = (raiz.usuario + usuarios.count - 1) % usuarios.count
                Keys.onDownPressed: if (usuarios.count > 1) raiz.usuario = (raiz.usuario + 1) % usuarios.count
            }
        }
        Rectangle {  // con fondo propio: sobre las hojas de otoño, el rojo solo no se leía
            x: Math.round((parent.width - width) / 2)
            y: 426
            width: Math.max(campo.width, Math.ceil(textoAviso.width / 2) * 2 + 28)
            height: 46
            radius: 8
            color: Qt.alpha(raiz.tono.fondo, 0.9)
            visible: textoAviso.text !== ""
            Rotulo {
                id: textoAviso
                centrado: true
                y: Math.round((parent.height - height) / 2)
                halo: false
                text: raiz.aviso || (keyboard.capsLock ? raiz.tr("Mayúsculas activadas") : "")
                color: raiz.tono.alerta
            }
        }

        // ---- Arriba, donde el cielo es oscuro y se lee: la sesión a un lado; teclado y apagar al otro
        // Todo a 40 píxeles de los bordes, con el mismo grosor de trazo que la letra
        Texto {
            x: 40
            y: controles.y
            visible: sesiones.count > 1
            text: sesiones.count ? raiz.tr("Sesión: {sesion}").replace("{sesion}", sesiones.objectAt(raiz.sesion).nombre.replace("uwsm-managed", "uwsm")) : ""
            onPulsado: raiz.sesion = (raiz.sesion + 1) % sesiones.count
        }
        Row {
            id: controles
            x: parent.width - width - 30
            y: 30
            spacing: 12
            Texto {  // con otro idioma, la contraseña no entra
                readonly property var actual: keyboard.layouts[keyboard.currentLayout]
                // Cada uno en su propio idioma, como en el escritorio. En X11 el nombre corto llega vacío y el largo, en inglés
                readonly property var nombres: ({ it: "Italiano", Italian: "Italiano", es: "Español", Spanish: "Español", us: "English (US)" })
                rightPadding: 14
                vale: keyboard.layouts.length > 1
                text: actual ? raiz.tr("Teclado: {teclado}").replace("{teclado}", nombres[actual.shortName] || nombres[actual.longName] || actual.longName) : ""
                onPulsado: keyboard.currentLayout = (keyboard.currentLayout + 1) % keyboard.layouts.length
            }
            Boton {
                nombre: raiz.tr("Reiniciar")
                visible: sddm.canReboot
                onPulsado: sddm.reboot()
                filas: ["....#####...##", "..########..##", ".####...###.##", ".##.......####", "###......#####", "##......######", "##............",
                        "##............", "##..........##", "###........###", ".##........##.", ".####....####.", "..##########..", "....######...."]
            }
            Boton {
                nombre: raiz.tr("Apagar")
                visible: sddm.canPowerOff
                onPulsado: sddm.powerOff()
                filas: ["......##......", "......##......", "...##.##.##...", "..###.##.###..", ".###..##..###.", ".##...##...##.", "##....##....##",
                        "##....##....##", "##..........##", "###........###", ".##........##.", ".####....####.", "..##########..", "....######...."]
            }
        }
    }

    // Texto con un filo del color del fondo: se lee igual sobre flores, nieve u hojas
    component Rotulo: Text {
        property int tamano: 26
        property bool halo: true
        property bool centrado: false
        x: centrado && parent ? Math.round((parent.width - width) / 2) : 0
        font { family: raiz.letra; pixelSize: tamano; weight: Font.Medium }
        color: raiz.tono.texto
        renderType: raiz.trazo
        style: halo ? Text.Outline : Text.Normal
        styleColor: raiz.tono.fondo
    }

    // Texto que se puede pulsar; `vale` dice si hay algo que cambiar
    component Texto: Item {
        id: texto
        property alias text: dentro.text
        property int rightPadding: 0
        property bool vale: true
        signal pulsado
        width: dentro.width + rightPadding
        height: 48
        activeFocusOnTab: vale
        Accessible.role: vale ? Accessible.Button : Accessible.StaticText
        Accessible.name: text
        Keys.onReturnPressed: pulsado()
        Keys.onEnterPressed: pulsado()
        Keys.onSpacePressed: pulsado()
        Rotulo {
            id: dentro
            y: Math.round((parent.height - height) / 2)
            color: texto.vale && (dedo.containsMouse || texto.activeFocus) ? raiz.tono.acento : raiz.discreto
        }
        MouseArea {
            id: dedo
            anchors.fill: parent
            enabled: texto.vale
            hoverEnabled: true
            cursorShape: Qt.PointingHandCursor
            onClicked: texto.pulsado()
        }
    }

    // Botón pequeño: un icono, y su nombre debajo al pasar el ratón o llegar con el tabulador
    component Boton: Item {
        id: boton
        property var filas
        property string nombre
        readonly property bool elegido: raton.containsMouse || activeFocus
        signal pulsado
        width: 48
        height: 48
        activeFocusOnTab: true
        Accessible.role: Accessible.Button
        Accessible.name: nombre
        Keys.onReturnPressed: pulsado()
        Keys.onEnterPressed: pulsado()
        Keys.onSpacePressed: pulsado()

        Dibujo {
            anchors.centerIn: parent
            filas: boton.filas
            color: boton.elegido ? raiz.tono.acento : raiz.discreto
            filo: raiz.tono.fondo
        }
        Rotulo {
            x: parent.width - 10 - width
            y: 44
            text: boton.nombre
            color: raiz.tono.acento
            opacity: boton.elegido ? 1 : 0
            Behavior on opacity { NumberAnimation { duration: 120; easing.type: Easing.OutCubic } }
        }
        MouseArea {
            id: raton
            anchors.fill: parent
            hoverEnabled: true
            cursorShape: Qt.PointingHandCursor
            onClicked: boton.pulsado()
        }
    }

    // ---- Entra y sale con un fundido corto
    Rectangle {
        id: telon
        anchors.fill: parent
        color: "#141a26"  // el fondo del logo de arranque, que es lo que se veía justo antes
        opacity: 1
        Component.onCompleted: opacity = 0
        Behavior on opacity { NumberAnimation { duration: 300; easing.type: Easing.OutCubic } }
    }
}
