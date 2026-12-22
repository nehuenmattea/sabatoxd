"""
updater.py
Verificación, descarga y aplicación de actualizaciones desde GitHub para Sábatoxd.
Soporta tanto ejecución desde código fuente (git o descarga directa) como
ejecutable empaquetado con PyInstaller.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import urllib.error
import urllib.request
import zipfile

from version import APP_VERSION, GITHUB_BRANCH, GITHUB_REPO

REQUEST_TIMEOUT = 12
USER_AGENT = f"Sabatoxd/{APP_VERSION}"

# Carpetas/archivos de usuario que nunca se deben sobreescribir al actualizar desde zip
PRESERVED_PATHS = (
    "estanteria.db",
    "estanteria.db-journal",
    "estanteria.antes-de-restaurar.db",
    "static/covers",
    "static/list_backgrounds",
    "static/profile",
)


def parse_version(ver_str):
    """Convierte 'v2.1.0' o '2.1.0' en una tupla de enteros comparable."""
    clean = (ver_str or "").strip().lstrip("vV").split("-")[0]
    parts = []
    for p in clean.split("."):
        try:
            parts.append(int(p))
        except ValueError:
            parts.append(0)
    while len(parts) < 3:
        parts.append(0)
    return tuple(parts)


def is_newer_version(remote_ver, current_ver=APP_VERSION):
    return parse_version(remote_ver) > parse_version(current_ver)


def _http_get_json(url):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/vnd.github+json",
        },
    )
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _http_get_text(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
        return resp.read().decode("utf-8")


def _download_file(url, dest_path):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as resp, open(dest_path, "wb") as out:
        shutil.copyfileobj(resp, out)


def _platform_asset_name():
    if sys.platform == "win32":
        return "Sabatoxd-Windows.exe"
    if sys.platform == "darwin":
        return "Sabatoxd-Mac"
    return "Sabatoxd-Linux"


def _has_git_repo(base_dir):
    return os.path.isdir(os.path.join(base_dir, ".git")) and shutil.which("git") is not None


def _extract_remote_version_from_py(source_text):
    for line in source_text.splitlines():
        line = line.strip()
        if line.startswith("APP_VERSION"):
            _, _, rhs = line.partition("=")
            return rhs.strip().strip('"').strip("'")
    return None


def check_for_updates(app_dir):
    """Verifica si hay una actualización disponible en GitHub.
    Devuelve un dict con el resultado para responder como JSON."""
    is_frozen = getattr(sys, "frozen", False)
    result = {
        "ok": True,
        "current_version": APP_VERSION,
        "latest_version": APP_VERSION,
        "update_available": False,
        "release_notes": "",
        "download_url": None,
        "mode": "executable" if is_frozen else "source",
        "message": "Estás usando la última versión.",
    }

    # 1. Intentar consultar GitHub Releases primero (sirve para ejecutable y fuente)
    release_data = None
    try:
        release_url = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
        release_data = _http_get_json(release_url)
    except urllib.error.HTTPError as e:
        if e.code != 404:
            return {**result, "ok": False, "message": f"No se pudo consultar GitHub (HTTP {e.code})."}
    except Exception:
        if is_frozen:
            return {**result, "ok": False, "message": "No se pudo conectar con GitHub. Verificá tu conexión a internet."}

    if release_data:
        tag = release_data.get("tag_name", "")
        remote_ver = tag.lstrip("vV")
        notes = (release_data.get("body") or "").strip()

        if remote_ver and is_newer_version(remote_ver, APP_VERSION):
            asset_name = _platform_asset_name()
            asset_url = None
            for asset in release_data.get("assets", []):
                if asset.get("name") == asset_name:
                    asset_url = asset.get("browser_download_url")
                    break

            if not is_frozen or asset_url:
                result.update({
                    "latest_version": remote_ver,
                    "update_available": True,
                    "release_notes": notes,
                    "download_url": asset_url or release_data.get("html_url"),
                    "message": f"Nueva versión disponible: v{remote_ver}",
                })
                return result

    # 2. En modo código fuente, también verificar la rama main (git o version.py remoto)
    if not is_frozen:
        if _has_git_repo(app_dir):
            try:
                subprocess.run(
                    ["git", "fetch", "origin", GITHUB_BRANCH],
                    cwd=app_dir,
                    capture_output=True,
                    text=True,
                    timeout=REQUEST_TIMEOUT,
                    check=True,
                )
                rev_count = subprocess.run(
                    ["git", "rev-list", "--count", f"HEAD..origin/{GITHUB_BRANCH}"],
                    cwd=app_dir,
                    capture_output=True,
                    text=True,
                    timeout=REQUEST_TIMEOUT,
                    check=True,
                )
                behind = int((rev_count.stdout or "0").strip() or "0")
                if behind > 0:
                    log_out = subprocess.run(
                        ["git", "log", f"HEAD..origin/{GITHUB_BRANCH}", "--oneline", "-n", "5"],
                        cwd=app_dir,
                        capture_output=True,
                        text=True,
                        timeout=REQUEST_TIMEOUT,
                    )
                    result.update({
                        "latest_version": f"{APP_VERSION}+git",
                        "update_available": True,
                        "release_notes": (log_out.stdout or "").strip(),
                        "message": f"Hay {behind} cambio(s) nuevo(s) disponible(s) en el repositorio.",
                    })
                    return result
            except Exception:
                pass

        try:
            raw_url = f"https://raw.githubusercontent.com/{GITHUB_REPO}/{GITHUB_BRANCH}/version.py"
            remote_ver = _extract_remote_version_from_py(_http_get_text(raw_url))
            if remote_ver and is_newer_version(remote_ver, APP_VERSION):
                result.update({
                    "latest_version": remote_ver,
                    "update_available": True,
                    "download_url": f"https://github.com/{GITHUB_REPO}/archive/refs/heads/{GITHUB_BRANCH}.zip",
                    "message": f"Nueva versión disponible: v{remote_ver}",
                })
                return result
        except Exception as e:
            if release_data is None:
                return {**result, "ok": False, "message": "No se pudo conectar con GitHub. Verificá tu conexión."}

    return result


def _is_preserved(rel_path):
    norm = rel_path.replace("\\", "/").lstrip("/")
    for p in PRESERVED_PATHS:
        if norm == p or norm.startswith(p + "/"):
            return True
    return False


def _restart_later(callback, delay=0.45):
    threading.Timer(delay, callback).start()


def apply_update_and_restart(app_dir, download_url=None):
    """Descarga y aplica la actualización disponible, y programa el reinicio."""
    is_frozen = getattr(sys, "frozen", False)

    if is_frozen:
        if not download_url:
            return False, "No se encontró el archivo de actualización para tu sistema operativo."

        exe_path = sys.executable
        new_exe_path = exe_path + ".new"
        try:
            _download_file(download_url, new_exe_path)
            if not os.path.exists(new_exe_path) or os.path.getsize(new_exe_path) < 1024:
                return False, "El archivo descargado está incompleto o dañado."
        except Exception as e:
            return False, f"Error al descargar la actualización: {e}"

        pid = os.getpid()
        if sys.platform == "win32":
            bat_path = os.path.join(tempfile.gettempdir(), f"sabatoxd_update_{pid}.bat")
            with open(bat_path, "w", encoding="utf-8") as f:
                f.write(
                    "@echo off\n"
                    ":waitloop\n"
                    f'tasklist /FI "PID eq {pid}" 2>NUL | find /I "{pid}" >NUL\n'
                    "if not errorlevel 1 (\n"
                    "  timeout /t 1 /nobreak >NUL\n"
                    "  goto waitloop\n"
                    ")\n"
                    f'move /Y "{new_exe_path}" "{exe_path}" >NUL\n'
                    f'start "" "{exe_path}"\n'
                    'del "%~f0"\n'
                )
            subprocess.Popen(
                ["cmd", "/c", bat_path],
                creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
            )
        else:
            sh_path = os.path.join(tempfile.gettempdir(), f"sabatoxd_update_{pid}.sh")
            with open(sh_path, "w", encoding="utf-8") as f:
                f.write(
                    "#!/bin/sh\n"
                    f"while kill -0 {pid} 2>/dev/null; do sleep 0.5; done\n"
                    f'chmod +x "{new_exe_path}"\n'
                    f'mv -f "{new_exe_path}" "{exe_path}"\n'
                    f'"{exe_path}" &\n'
                    f'rm -f "{sh_path}"\n'
                )
            os.chmod(sh_path, 0o755)
            subprocess.Popen(["/bin/sh", sh_path], start_new_session=True)

        _restart_later(lambda: os._exit(0))
        return True, "Actualización descargada. Reiniciando Sábatoxd…"

    # Modo código fuente
    if _has_git_repo(app_dir):
        try:
            subprocess.run(
                ["git", "pull", "--ff-only", "origin", GITHUB_BRANCH],
                cwd=app_dir,
                capture_output=True,
                text=True,
                timeout=30,
                check=True,
            )
        except subprocess.CalledProcessError as e:
            err = (e.stderr or e.stdout or str(e)).strip()
            return False, f"No se pudo actualizar con git: {err}"
    else:
        zip_url = f"https://github.com/{GITHUB_REPO}/archive/refs/heads/{GITHUB_BRANCH}.zip"
        tmp_zip = os.path.join(tempfile.gettempdir(), f"sabatoxd_src_{os.getpid()}.zip")
        try:
            _download_file(zip_url, tmp_zip)
            with zipfile.ZipFile(tmp_zip, "r") as zf:
                members = zf.namelist()
                if not members:
                    return False, "El archivo descargado está vacío."
                root_prefix = members[0].split("/")[0] + "/"
                for member in members:
                    if member.endswith("/"):
                        continue
                    rel = member[len(root_prefix):] if member.startswith(root_prefix) else member
                    if not rel or _is_preserved(rel):
                        continue
                    dest = os.path.join(app_dir, rel)
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    with zf.open(member) as src, open(dest, "wb") as dst:
                        shutil.copyfileobj(src, dst)
        except Exception as e:
            return False, f"Error al descargar la actualización: {e}"
        finally:
            if os.path.exists(tmp_zip):
                try:
                    os.remove(tmp_zip)
                except OSError:
                    pass

    def _relaunch_source():
        subprocess.Popen([sys.executable] + sys.argv, cwd=app_dir)
        os._exit(0)

    _restart_later(_relaunch_source)
    return True, "Actualización aplicada. Reiniciando Sábatoxd…"
