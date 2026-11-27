import cv2
import numpy as np
import math


class AvatarMedioCuerpo:

    def __init__(self):
        self.inclinacion = 0.0
        self.boca = 0.0
        self.ojos = [1.0, 1.0]    
        self.apertura_normal = [0.0, 0.0]
        self.muestras_ojos = []
        self.ojos_calibrados = False            
        self.angulos = [125.0, 90.0, 55.0, 90.0]

    def suavizar(self, anterior, nuevo):
        diferencia = (nuevo - anterior + 180) % 360 - 180
        return anterior + diferencia * 0.35

    def angulo(self, a, b):
        dx = (b.x - a.x) * 800
        dy = (b.y - a.y) * 450
        return math.degrees(math.atan2(dy, dx))

    def extremo(self, origen, longitud, angulo):
        rad = math.radians(angulo)

        x = origen[0] + longitud * math.cos(rad)
        y = origen[1] + longitud * math.sin(rad)

        return int(x), int(y)

    def actualizar(self, resultado):

        # Movimiento de cabeza y boca
        if resultado.face_landmarks is not None:
            rostro = resultado.face_landmarks.landmark

            ojo1 = rostro[33]
            ojo2 = rostro[263]

            if ojo1.x > ojo2.x:
                ojo1, ojo2 = ojo2, ojo1

            inclinacion = self.angulo(ojo1, ojo2)
            inclinacion = max(-35, min(35, inclinacion))

            self.inclinacion = self.suavizar(
                self.inclinacion, inclinacion
            )

            apertura = abs(rostro[13].y - rostro[14].y) * 450
            ancho = abs(rostro[78].x - rostro[308].x) * 800

            proporcion = min(1, apertura / max(ancho, 1))

            self.boca = self.boca * 0.65 + proporcion * 0.35

            # Deteccion independiente de cada ojo
            puntos_ojos = [
                (33, 160, 158, 133, 153, 144),
                (362, 385, 387, 263, 373, 380)
            ]

            puntos_ojos.sort(
                key=lambda ojo: rostro[ojo[0]].x
            )

            def distancia(a, b):
                return math.hypot(
                    (rostro[a].x - rostro[b].x) * 800,
                    (rostro[a].y - rostro[b].y) * 450
                )

            aperturas = []

            for a, b, c, d, e, f in puntos_ojos:

                ancho = distancia(a, d)
                alto1 = distancia(b, f)
                alto2 = distancia(c, e)

                apertura = (alto1 + alto2) / (2 * max(ancho, 1))

                aperturas.append(apertura)

            # Calibracion inicial de los ojos
            if not self.ojos_calibrados:

                self.muestras_ojos.append(aperturas)

                if len(self.muestras_ojos) >= 20:

                    self.apertura_normal = np.median(
                        self.muestras_ojos, axis=0
                    )

                    self.ojos_calibrados = True

                    print("Calibracion de ojos completada")

            else:

                for i in range(2):

                    proporcion = aperturas[i] / max(
                        self.apertura_normal[i], 0.01
                    )
                  

                    if proporcion < 0.55:
                        self.ojos[i] = 0.0

                    elif proporcion > 0.75:
                        self.ojos[i] = 1.0         

        # Movimiento de los brazos
        if resultado.pose_landmarks is not None:
            cuerpo = resultado.pose_landmarks.landmark

            brazos = [(11, 13, 15), (12, 14, 16)]

            brazos.sort(key=lambda brazo: cuerpo[brazo[0]].x)

            for i, brazo in enumerate(brazos):
                hombro, codo, mano = brazo

                if cuerpo[hombro].visibility > 0.5:
                    if cuerpo[codo].visibility > 0.5:

                        nuevo = self.angulo(
                            cuerpo[hombro], cuerpo[codo]
                        )

                        self.angulos[i * 2] = self.suavizar(
                            self.angulos[i * 2], nuevo
                        )

                        if cuerpo[mano].visibility > 0.5:
                            nuevo = self.angulo(
                                cuerpo[codo], cuerpo[mano]
                            )

                            self.angulos[i * 2 + 1] = self.suavizar(
                                self.angulos[i * 2 + 1], nuevo
                            )

    def dibujar(self):
        imagen = np.full((450, 800, 3), (35, 30, 26),
                         dtype=np.uint8)

        piel = (160, 195, 239)
        ropa = (190, 115, 70)
        cabello = (40, 35, 30)
        negro = (25, 25, 25)

        # Brazos con longitudes fijas
        hombros = [(325, 260), (475, 260)]

        for i, hombro in enumerate(hombros):

            codo = self.extremo(
                hombro, 85, self.angulos[i * 2]
            )

            mano = self.extremo(
                codo, 80, self.angulos[i * 2 + 1]
            )

            cv2.line(imagen, hombro, codo, ropa, 42, cv2.LINE_AA)
            cv2.line(imagen, codo, mano, ropa, 35, cv2.LINE_AA)

            cv2.circle(imagen, codo, 18, ropa, -1, cv2.LINE_AA)
            cv2.circle(imagen, mano, 18, piel, -1, cv2.LINE_AA)

        # Torso
        cv2.ellipse(imagen, (400, 355), (105, 140),
                    0, 0, 360, ropa, -1, cv2.LINE_AA)

        # Cuello
        cv2.rectangle(imagen, (380, 175), (420, 245), piel, -1)

        # Cabeza
        centro = (400, 130)

        cv2.ellipse(imagen, centro, (67, 83),
                    self.inclinacion, 0, 360,
                    piel, -1, cv2.LINE_AA)

        # Coordenadas relativas a la rotacion de la cabeza
        def punto(x, y):
            rad = math.radians(self.inclinacion)

            px = centro[0] + x * math.cos(rad) - y * math.sin(rad)
            py = centro[1] + x * math.sin(rad) + y * math.cos(rad)

            return int(px), int(py)

        # Cabello
        cv2.ellipse(imagen, punto(0, -43), (69, 42),
                    self.inclinacion, 180, 360,
                    cabello, -1, cv2.LINE_AA)

        # Ojos con parpadeo
        for i, x in enumerate((-25, 25)):

            alto_ojo = max(1, int(16 * self.ojos[i]))

            if alto_ojo <= 3:
                cv2.line(
                    imagen,
                    punto(x - 13, -5),
                    punto(x + 13, -5),
                    negro, 3, cv2.LINE_AA
                )

            else:
                cv2.ellipse(
                    imagen, punto(x, -5),
                    (13, alto_ojo),
                    self.inclinacion, 0, 360,
                    (255, 255, 255), -1, cv2.LINE_AA
                )

                cv2.ellipse(
                    imagen, punto(x, -5),
                    (7, min(7, alto_ojo)),
                    self.inclinacion, 0, 360,
                    negro, -1, cv2.LINE_AA
                )

        # Boca
        alto_boca = max(2, int(self.boca * 35))

        cv2.ellipse(imagen, punto(0, 40), (18, alto_boca),
                    self.inclinacion, 0, 360,
                    (50, 50, 120), -1, cv2.LINE_AA)

        return imagen