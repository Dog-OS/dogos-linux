# Para la línea de órdenes: colores del tema, y la orden que repinta una terminal ya abierta
typeset -gA dogos=(
    acento  '#@acento@'
    grupo   '#@grupo@'
    alerta  '#@alerta@'
    apagado '#@apagado@'
)
# OSC 4: los 16 colores. 10, 11 y 12: texto, fondo (con su 90 %) y cursor. 17 y 19: selección
dogos_repintar=$'\e]4;0;#@superficie@\e\\\e]4;1;#@alerta*0.8+texto*0.2@\e\\\e]4;2;#@#86cf8b*0.85+texto*0.15@\e\\\e]4;3;#@#efc76b*0.8+acento*0.2@\e\\\e]4;4;#@#86b4f2*0.85+texto*0.15@\e\\\e]4;5;#@#d9a2e6*0.85+texto*0.15@\e\\\e]4;6;#@#74d2d8*0.8+grupo*0.2@\e\\\e]4;7;#@texto*0.8+apagado*0.2@\e\\\e]4;8;#@apagado*0.75+texto*0.25@\e\\\e]4;9;#@alerta*0.6+texto*0.4@\e\\\e]4;10;#@#86cf8b*0.6+texto*0.4@\e\\\e]4;11;#@#efc76b*0.6+texto*0.4@\e\\\e]4;12;#@#86b4f2*0.6+texto*0.4@\e\\\e]4;13;#@#d9a2e6*0.6+texto*0.4@\e\\\e]4;14;#@#74d2d8*0.6+texto*0.4@\e\\\e]4;15;#@texto@\e\\\e]10;#@texto@\e\\\e]11;[90]#@fondo@\e\\\e]12;#@acento@\e\\\e]17;#@superficie@\e\\\e]19;#@texto@\e\\'
