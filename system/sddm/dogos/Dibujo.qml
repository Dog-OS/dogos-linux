// Un icono de píxeles escrito con texto: "#" pinta una celda
import QtQuick

Item {
    id: dibujo
    property var filas: []
    property int celda: 2
    property color color: "white"
    width: filas.length ? filas[0].length * celda : 0
    height: filas.length * celda

    Repeater {
        model: dibujo.filas.length * (dibujo.filas.length ? dibujo.filas[0].length : 0)
        Rectangle {
            required property int index
            readonly property int fila: Math.floor(index / dibujo.filas[0].length)
            readonly property int columna: index % dibujo.filas[0].length
            visible: dibujo.filas[fila][columna] === "#"
            x: columna * dibujo.celda
            y: fila * dibujo.celda
            width: dibujo.celda
            height: dibujo.celda
            color: dibujo.color
        }
    }
}
