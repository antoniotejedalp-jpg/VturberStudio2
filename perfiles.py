from pathlib import Path
from tkinter import Tk, filedialog
from tempfile import TemporaryDirectory
import shutil

from avatar_anime import AvatarAnime


def importar_perfil(avatar):

    ventana = Tk()
    ventana.withdraw()
    ventana.attributes("-topmost", True)

    try:
        seleccion = filedialog.askdirectory(
            title="Seleccionar carpeta del personaje",
            parent=ventana
        )
    finally:
        ventana.destroy()

    if not seleccion:
        return False

    origen = Path(seleccion)
    nombre = origen.name

    recursos = Path(__file__).resolve().parent / "recursos"
    destino = recursos / nombre

    if destino.exists():
        raise ValueError("El perfil ya existe")

    # Comprobar que el personaje tiene las capas necesarias
    for capa in avatar.capas:

        archivo = origen / f"{capa}.png"

        if not archivo.is_file():
            raise ValueError(f"Falta la capa {capa}.png")

    # Preparar el perfil antes de incorporarlo
    with TemporaryDirectory(dir=recursos) as temporal:

        carpeta = Path(temporal) / "perfil"
        carpeta.mkdir()

        for capa in avatar.capas:

            archivo = origen / f"{capa}.png"

            shutil.copy2(archivo, carpeta / archivo.name)

        ruta = str(carpeta.relative_to(recursos))

        nuevo = AvatarAnime(ruta)

        # Comprobar dimensiones de las capas
        for capa in avatar.capas:

            if nuevo.capas[capa].shape != avatar.capas[capa].shape:
                raise ValueError(f"Dimensiones incorrectas: {capa}")

        carpeta.rename(destino)

    # Cambiar personaje sin perder la calibracion
    avatar.capas = nuevo.capas
    avatar.caras = nuevo.caras
    avatar.perfil = nombre

    return True