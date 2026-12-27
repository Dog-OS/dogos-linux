// Botón pequeño: un icono, y su nombre al pasar el ratón o llegar con el tabulador
import QtQuick

Item {
    id: boton
    property alias filas: icono.filas
    property string nombre
    property color normal
    property color vivo
    property font letra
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
        id: icono
        anchors.centerIn: parent
        color: boton.elegido ? boton.vivo : boton.normal
    }
    Text {
        anchors { right: parent.right; rightMargin: 11; top: icono.bottom; topMargin: 10 }
        text: boton.nombre
        font: boton.letra
        color: boton.vivo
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
