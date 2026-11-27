"""Avatar anime 2D por capas. Reutiliza el seguimiento de avatar.py."""
from pathlib import Path
import math
import cv2
import numpy as np
from avatar import AvatarMedioCuerpo


class AvatarAnime(AvatarMedioCuerpo):
    def __init__(self, perfil="anime"):
        super().__init__()
        self.perfil = perfil

        carpeta = Path(__file__).resolve().parent / "recursos" / perfil
        self.capas = {}
        for archivo in carpeta.glob('*.png'):
            imagen = cv2.imdecode(np.fromfile(archivo, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
            if imagen is None or imagen.ndim != 3 or imagen.shape[2] != 4:
                raise ValueError(f'Capa PNG invalida: {archivo}')
            self.capas[archivo.stem] = imagen
        necesarias = ['torso', 'brazo', 'antebrazo', 'cabeza']
        necesarias += [f'ojo_{lado}_{estado}' for lado in ('izq', 'der') for estado in ('abierto', 'cerrado')]
        necesarias += [f'boca_{i}' for i in range(4)]
        for nombre in necesarias:
            if nombre not in self.capas:
                raise FileNotFoundError(f'Falta recursos/{perfil}/{nombre}.png')
        # Precomponer las 16 expresiones para evitar mezclarlas en cada cuadro.
        self.caras = {}
        for izq in ('abierto', 'cerrado'):
            for der in ('abierto', 'cerrado'):
                for boca in range(4):
                    cara = self.capas['cabeza'].copy()
                    for nombre in (f'ojo_izq_{izq}', f'ojo_der_{der}', f'boca_{boca}'):
                        self.componer_rgba(cara, self.capas[nombre])
                    self.caras[(izq, der, boca)] = cara

    def perfiles_disponibles(self):
        carpeta = Path(__file__).resolve().parent / "recursos"

        perfiles = []

        for perfil in carpeta.iterdir():
            if perfil.is_dir():
                if (perfil / "cabeza.png").exists():
                    perfiles.append(perfil.name)

        return sorted(perfiles)

    def cambiar_perfil(self, perfil):
        nuevo_avatar = AvatarAnime(perfil)

        self.capas = nuevo_avatar.capas
        self.caras = nuevo_avatar.caras
        self.perfil = nuevo_avatar.perfil
    @staticmethod
    def componer_rgba(destino, capa):
        a = capa[:, :, 3:4].astype(np.float32) / 255
        b = destino[:, :, 3:4].astype(np.float32) / 255
        total = a + b * (1 - a)
        color = (capa[:, :, :3] * a + destino[:, :, :3] * b * (1 - a)) / np.maximum(total, 1e-6)
        destino[:, :, :3] = np.clip(color, 0, 255).astype(np.uint8)
        destino[:, :, 3] = np.round(total[:, :, 0] * 255).astype(np.uint8)

    @staticmethod
    def colocar(lienzo, capa, origen, pivote, angulo=0, espejo=False):
        # Rotacion rigida alrededor del punto de articulacion.
        if espejo:
            capa = cv2.flip(capa, 0)
            pivote = (pivote[0], capa.shape[0] - 1 - pivote[1])
        matriz = cv2.getRotationMatrix2D(pivote, -angulo, 1.0)
        matriz[:, 2] += np.array(origen) - np.array(pivote)
        h, w = capa.shape[:2]
        esquinas = np.array([[0, 0], [w, 0], [w, h], [0, h]], dtype=np.float64)
        puntos = esquinas @ matriz[:, :2].T + matriz[:, 2]
        x0, y0 = np.maximum(0, np.floor(puntos.min(axis=0)).astype(int) - 1)
        x1, y1 = np.minimum([lienzo.shape[1], lienzo.shape[0]], np.ceil(puntos.max(axis=0)).astype(int) + 1)
        if x1 <= x0 or y1 <= y0:
            return
        matriz[:, 2] -= (x0, y0)
        # Alpha premultiplicado para evitar bordes oscuros al rotar.
        prem = capa.astype(np.float32) / 255
        prem[:, :, :3] *= prem[:, :, 3:4]
        rotada = cv2.warpAffine(prem, matriz, (int(x1-x0), int(y1-y0)), flags=cv2.INTER_LINEAR)
        region = lienzo[y0:y1, x0:x1]
        region[:] = np.clip(rotada[:, :, :3] * 255 + region * (1 - rotada[:, :, 3:4]), 0, 255).astype(np.uint8)

    def dibujar(self):
        imagen = np.full((450, 800, 3), (35, 30, 26), dtype=np.uint8)
        hombros = [(325, 260), (475, 260)]
        codos = []
        for i, hombro in enumerate(hombros):
            angulo = self.angulos[2*i]
            codo = self.extremo(hombro, 85, angulo)
            codos.append(codo)
            self.colocar(imagen, self.capas['brazo'], hombro, (24, 35), angulo, espejo=(i == 0))
        self.colocar(imagen, self.capas['torso'], (400, 213), (120, 0))
        for i, codo in enumerate(codos):
            self.colocar(imagen, self.capas['antebrazo'], codo, (24, 35), self.angulos[2*i+1], espejo=(i == 0))
        izq = 'cerrado' if self.ojos[0] < 0.5 else 'abierto'
        der = 'cerrado' if self.ojos[1] < 0.5 else 'abierto'
        boca = 0 if self.boca < .045 else 1 if self.boca < .14 else 2 if self.boca < .28 else 3
        self.colocar(imagen, self.caras[(izq, der, boca)], (400, 145), (110, 107), self.inclinacion)
        return imagen
