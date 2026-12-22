# Sábatoxd

Aplicación de escritorio para llevar un registro personal de lectura. Permite catalogar libros, calificarlos con medias estrellas, registrar múltiples lecturas, organizarlos en libretas y consultar estadísticas de lo leído. Toda la información se guarda de forma local en un único archivo de base de datos SQLite, sin depender de servicios externos ni conexión a internet para funcionar.

## Características

**Libros**
- Registro de título, autor o autores, año de publicación, cantidad de páginas, descripción, portada (subida por el usuario o generada automáticamente) y hasta cinco géneros por libro.
- Historial de lecturas: cada libro puede tener múltiples lecturas registradas, cada una con fecha opcional, calificación interactiva por estrellas (con medias estrellas) y nota personal.

**Autores**
- Los autores se generan automáticamente al cargar un libro. Cada autor cuenta con una página propia donde se listan todos sus libros cargados.

**Géneros**
- Los géneros pueden crearse libremente al cargar un libro y renombrarse o eliminarse desde su sección dedicada.

**Libretas (colecciones)**
- Los libros pueden agruparse en libretas temáticas con nombre, color, descripción e imagen de fondo opcional.
- Un libro puede pertenecer a varias libretas a la vez, con selector rápido de un clic.
- Cada libreta incluye un bloque de notas rápidas para anotar pendientes sin necesidad de cargarlos como libro.

**Perfil**
- Nombre de usuario, foto de perfil, biografía y hasta cuatro libros favoritos.

**Actividad**
- Registro cronológico de las acciones realizadas en la aplicación (altas, ediciones, eliminaciones y restauraciones).

**Filtros y orden**
- La vista principal permite ordenar y filtrar los libros por calificación, género, autor, año de publicación, cantidad de páginas, fecha de lectura o búsqueda de texto libre.

**Copia de seguridad y compatibilidad**
- Desde **Perfil** se puede descargar la base de datos completa (`.db`) y restaurarla en la misma o en otra computadora.
- Al cargar o restaurar archivos `.db` de versiones anteriores de Sábatoxd, se aplican migraciones automáticas para conservar todos los libros, autores, calificaciones y lecturas previas sin pérdida de datos. Antes de restaurar se guarda automáticamente una copia de seguridad de los datos actuales.

**Actualizaciones integradas**
- Incluye un botón **Buscar actualizaciones** (en el pie de página y en **Perfil**) que consulta GitHub para verificar si hay una nueva versión. Si existe una actualización disponible, permite descargarla, aplicarla y reiniciar la aplicación automáticamente conservando tus datos.

## Instalación y uso

### Ejecutable

En la sección [Releases](https://github.com/nehuenmattea/sabatoxd/releases) del repositorio se publican los ejecutables compilados (sin necesidad de instalar Python).

### Desde el código fuente

Requisitos: Python 3.10 o superior.

```bash
git clone https://github.com/nehuenmattea/sabatoxd.git
cd sabatoxd
python -m venv venv
source venv/bin/activate      # en Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

La aplicación se abre automáticamente en `http://127.0.0.1:5000`.

### Compilar ejecutable localmente

```bash
pip install -r requirements-build.txt
pyinstaller build.spec --noconfirm
```

## Almacenamiento de datos

Al ejecutarse desde el código fuente, los datos se guardan en la misma carpeta del proyecto:

- `estanteria.db`: base de datos con libros, autores, lecturas, libretas, géneros, notas, actividad y perfil.
- `static/covers/`: portadas de libros subidas por el usuario.
- `static/list_backgrounds/`: imágenes de fondo de las libretas.
- `static/profile/`: foto de perfil.

Al ejecutarse como aplicación empaquetada, estos archivos se almacenan en una carpeta independiente para conservar los datos entre actualizaciones:

| Sistema | Ubicación |
|---------|-----------|
| Windows | `%APPDATA%\Sabatoxd` |
| macOS   | `~/Library/Application Support/Sabatoxd` |
| Linux   | `~/.local/share/Sabatoxd` |

## Estructura del proyecto

```text
sabatoxd/
├── app.py                  # Rutas y lógica de la aplicación (Flask)
├── database.py             # Acceso a datos, índices y migraciones (SQLite)
├── updater.py              # Verificación y aplicación de actualizaciones
├── version.py              # Versión actual de la aplicación
├── build.spec              # Configuración de empaquetado (PyInstaller)
├── requirements.txt        # Dependencias de ejecución
├── requirements-build.txt  # Dependencias de empaquetado
├── static/
│   ├── app.js
│   ├── style.css
│   ├── icon.png
│   ├── icon/               # Iconos (.ico / .icns)
│   ├── covers/
│   ├── list_backgrounds/
│   └── profile/
└── templates/              # Vistas HTML (Jinja2)
```

## Tecnologías

- **Backend:** Python, Flask
- **Base de datos:** SQLite (acceso directo, sin ORM)
- **Frontend:** HTML (Jinja2), CSS y JavaScript sin frameworks
- **Empaquetado:** PyInstaller + pywebview
