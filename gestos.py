import math


def calcular_angulo(a, b, c):
    vector1 = (a.x - b.x, (a.y - b.y) * 9 / 16)
    vector2 = (c.x - b.x, (c.y - b.y) * 9 / 16)

    producto = vector1[0] * vector2[0] + vector1[1] * vector2[1]

    magnitud1 = math.hypot(*vector1)
    magnitud2 = math.hypot(*vector2)

    if magnitud1 * magnitud2 == 0:
        return 0

    coseno = producto / (magnitud1 * magnitud2)
    coseno = max(-1, min(1, coseno))

    return math.degrees(math.acos(coseno))


def detectar_gesto(mano):
    if mano is None:
        return "Sin mano"

    puntos = mano.landmark

    indice = calcular_angulo(puntos[5], puntos[6], puntos[8])
    medio = calcular_angulo(puntos[9], puntos[10], puntos[12])
    anular = calcular_angulo(puntos[13], puntos[14], puntos[16])
    menique = calcular_angulo(puntos[17], puntos[18], puntos[20])

    dedos = [indice, medio, anular, menique]

    if all(angulo > 150 for angulo in dedos):
        return "Mano abierta"

    if all(angulo < 120 for angulo in dedos):
        return "Puno cerrado"

    if indice > 150 and medio > 150:
        if anular < 120 and menique < 120:
            return "Dos dedos"

    return "Sin gesto"