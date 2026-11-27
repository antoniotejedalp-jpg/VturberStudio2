from pathlib import Path
import cv2
import numpy as np

origen = Path("recursos/anime")
destino = Path("recursos/anime_morado")

destino.mkdir(exist_ok=True)

for archivo in origen.glob("*.png"):

    imagen = cv2.imdecode(
        np.fromfile(archivo, dtype=np.uint8),
        cv2.IMREAD_UNCHANGED
    )

    if archivo.stem in ("torso", "brazo", "antebrazo"):

        hsv = cv2.cvtColor(
            imagen[:, :, :3], cv2.COLOR_BGR2HSV
        )

        mascara = (
            (hsv[:, :, 0] >= 85) &
            (hsv[:, :, 0] <= 135) &
            (hsv[:, :, 1] > 60)
        )

        hsv[:, :, 0][mascara] = 145

        imagen[:, :, :3] = cv2.cvtColor(
            hsv, cv2.COLOR_HSV2BGR
        )

    cv2.imwrite(str(destino / archivo.name), imagen)

print("Perfil creado correctamente")