// Inicio de sesión de DogOS: igual que la pantalla de bloqueo (home/hypr/.config/hypr/hyprlock.conf).
// Los perros duermen y abren los ojos al escribir la contraseña.
import QtQuick
import QtQuick.Window
import "datos.js" as Datos

Rectangle {
    id: raiz

    // ---- Qué paisaje toca. Un valor raro en la configuración no puede dejar la pantalla en blanco
    readonly property string estacion: Datos.colores[config.estacion] ? config.estacion : "invierno"
    readonly property string momento: ["dia", "noche"].includes(config.momento) ? config.momento
                                      : ahora.getHours() >= 7 && ahora.getHours() < 19 ? "dia" : "noche"
    readonly property string escena: {
        const con = `${estacion}-${momento}-${config.perros}`;
        return Datos.ojos[con] ? con : `${estacion}-${momento}`;
    }
    readonly property var tono: Datos.colores[estacion][momento]
    readonly property color discreto: Qt.tint(tono.apagado, Qt.alpha(tono.texto, 0.4))
    property date ahora: new Date()

    // ---- Medidas: todo está pensado a 1920x1080 y se amplía entero en otras pantallas
    readonly property real zoom: Math.min(width / 1920, height / 1080)
    // Jersey 10 se dibuja en celdas de 75 partes de 1400: así cada celda mide los píxeles pedidos, sin borrones
    function letra(pixelesPorCelda) {
        return Qt.font({ family: jersey.name, pointSize: pixelesPorCelda * 1400 / 75 * 72 / (Screen.logicalPixelDensity * 25.4) });
    }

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
        function onLoginSucceeded() { telon.opacity = 1; }
        function onInformationMessage(message) {
            raiz.aviso = /locked/i.test(message) ? "Demasiados fallos. Espera diez minutos" : message;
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
            id: hora
            anchors.horizontalCenter: parent.horizontalCenter
            y: 24
            text: Qt.formatTime(raiz.ahora, "HH:mm")
            font: raiz.letra(12)
            color: raiz.tono.texto
        }
        Text {
            id: fecha
            anchors.horizontalCenter: parent.horizontalCenter
            y: 214
            text: Qt.locale("es_ES").toString(raiz.ahora, "dddd d 'de' MMMM")
            font: raiz.letra(2.5)
            color: raiz.tono.acento
        }

        // La cuenta. Con varias, un clic o las flechas pasan a la siguiente
        Text {
            id: nombre
            anchors.horizontalCenter: parent.horizontalCenter
            y: 274
            text: (usuarios.count > 1 ? "‹  " : "") + (usuarios.count ? usuarios.objectAt(raiz.usuario).visible : "") + (usuarios.count > 1 ? "  ›" : "")
            font: raiz.letra(3)
            color: raiz.tono.texto
            MouseArea {
                anchors.fill: parent
                enabled: usuarios.count > 1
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
            border.color: raiz.estado === "fallo" ? raiz.tono.alerta : raiz.estado === "mirando" ? raiz.tono.grupo : raiz.tono.acento

            Text {
                anchors.centerIn: parent
                visible: !clave.text || raiz.estado === "mirando"
                text: raiz.estado === "fallo" ? "Esa no es" : raiz.estado === "mirando" ? "Un momento…" : "Contraseña"
                font: raiz.letra(2)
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
            anchors.horizontalCenter: parent.horizontalCenter
            y: 426
            width: textoAviso.width + 36
            height: 46
            radius: 8
            color: Qt.alpha(raiz.tono.fondo, 0.9)
            visible: textoAviso.text !== ""
            Text {
                id: textoAviso
                anchors.centerIn: parent
                text: raiz.aviso || (keyboard.capsLock ? "Mayúsculas activadas" : "")
                font: raiz.letra(2)
                color: raiz.tono.alerta
            }
        }

        // ---- Arriba, donde el cielo es oscuro y se lee: la sesión a un lado; teclado y apagar al otro
        Texto {
            x: 40
            anchors.verticalCenter: controles.verticalCenter
            visible: sesiones.count > 1
            text: sesiones.count ? "Sesión: " + sesiones.objectAt(raiz.sesion).nombre.replace("uwsm-managed", "uwsm") : ""
            onPulsado: raiz.sesion = (raiz.sesion + 1) % sesiones.count
        }
        Row {
            id: controles
            anchors { right: parent.right; top: parent.top; rightMargin: 28; topMargin: 28 }
            spacing: 12
            Texto {  // con otro idioma, la contraseña no entra
                readonly property var actual: keyboard.layouts[keyboard.currentLayout]
                readonly property var nombres: ({ it: "Italiano", es: "Español", us: "English" })
                anchors.verticalCenter: parent.verticalCenter
                rightPadding: 12
                text: actual ? "Teclado: " + (nombres[actual.shortName] || actual.longName) : ""
                onPulsado: keyboard.currentLayout = (keyboard.currentLayout + 1) % keyboard.layouts.length
            }
            Boton {
                nombre: "Reiniciar"
                visible: sddm.canReboot
                normal: raiz.discreto
                vivo: raiz.tono.acento
                letra: raiz.letra(2)
                onPulsado: sddm.reboot()
                filas: ["....#####..#.", "..###...####.", ".##......###.", ".#......####.", "##...........", "##...........", "##...........",
                        "##.........##", ".#.........#.", ".##.......##.", "..###...###..", "....#####....", "............."]
            }
            Boton {
                nombre: "Apagar"
                visible: sddm.canPowerOff
                normal: raiz.discreto
                vivo: raiz.tono.acento
                letra: raiz.letra(2)
                onPulsado: sddm.powerOff()
                filas: ["......#......", "......#......", "...##.#.##...", "..##..#..##..", ".##...#...##.", ".#....#....#.", "##....#....##",
                        "##.........##", "##.........##", ".#.........#.", ".##.......##.", "..###...###..", "....#####...."]
            }
        }
    }

    component Texto: Text {
        signal pulsado
        font: raiz.letra(2)
        color: raiz.discreto
        MouseArea { anchors.fill: parent; onClicked: parent.pulsado() }
    }

    // ---- Entra y sale con un fundido corto
    Rectangle {
        id: telon
        anchors.fill: parent
        color: raiz.tono.fondo
        opacity: 1
        Component.onCompleted: opacity = 0
        Behavior on opacity { NumberAnimation { duration: 300; easing.type: Easing.OutCubic } }
    }
}
