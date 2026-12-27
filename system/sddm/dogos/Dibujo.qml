// Un icono de píxeles escrito con texto: "#" pinta una celda. Lleva alrededor un filo de una celda, para leerse sobre cualquier paisaje
import QtQuick

Item {
    id: dibujo
    property var filas: []
    property int celda: 2
    property color color: "white"
    property color filo: "transparent"
    readonly property int columnas: filas.length ? filas[0].length : 0
    function llena(x, y) { return y >= 0 && y < filas.length && filas[y][x] === "#"; }
    // [columna, fila, es filo]
    readonly property var celdas: {
        const c = [];
        for (let y = -1; y <= filas.length; y++)
            for (let x = -1; x <= columnas; x++)
                if (llena(x, y))
                    c.push([x, y, false]);
                else if ([-1, 0, 1].some(i => [-1, 0, 1].some(j => llena(x + i, y + j))))
                    c.push([x, y, true]);
        return c;
    }
    width: columnas * celda
    height: filas.length * celda

    Repeater {
        model: dibujo.celdas
        Rectangle {
            required property var modelData
            x: modelData[0] * dibujo.celda
            y: modelData[1] * dibujo.celda
            width: dibujo.celda
            height: dibujo.celda
            color: modelData[2] ? dibujo.filo : dibujo.color
        }
    }
}
