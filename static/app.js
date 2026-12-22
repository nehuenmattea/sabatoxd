// ---------------------------------------------------------------------------
// Helpers reutilizables
// ---------------------------------------------------------------------------

function initStarWidget(widget) {
    const stars = Array.from(widget.querySelectorAll(".star"));
    const hidden = widget.querySelector(".rating-value") || document.getElementById("rating-value");
    const clearBtn = widget.querySelector(".star-clear");
    const label = widget.querySelector(".rating-label");
    if (!hidden || stars.length === 0) return;

    const valueFromEvent = (starEl, evt) => {
        const rect = starEl.getBoundingClientRect();
        const idx = parseInt(starEl.dataset.val, 10);
        const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
        const frac = (clientX - rect.left) / rect.width;
        return frac <= 0.5 ? idx - 0.5 : idx;
    };

    const paint = (val) => {
        val = parseFloat(val) || 0;
        stars.forEach((s) => {
            const idx = parseInt(s.dataset.val, 10);
            const fill = s.querySelector(".star-fill");
            let pct = 0;
            if (val >= idx) pct = 100;
            else if (val >= idx - 0.5) pct = 50;
            fill.style.width = pct + "%";
        });
        if (label) {
            label.textContent = val > 0 ? val + " / 5" : "Sin calificar";
        }
    };

    paint(hidden.value);

    stars.forEach((s) => {
        s.addEventListener("mousemove", (e) => paint(valueFromEvent(s, e)));
        s.addEventListener("mouseleave", () => paint(hidden.value));
        s.addEventListener("click", (e) => {
            hidden.value = valueFromEvent(s, e);
            paint(hidden.value);
        });
    });

    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            hidden.value = 0;
            paint(0);
        });
    }
}

function initSearchSelect({ input, hidden, resultsBox, books, formatLabel, onSelect, onClear, clearBtn, containerSelector }) {
    if (!input || !hidden || !resultsBox || !Array.isArray(books)) return;

    const renderResults = (matches) => {
        resultsBox.innerHTML = "";
        if (matches.length === 0) {
            const empty = document.createElement("div");
            empty.className = "search-item search-item-empty";
            empty.textContent = "Sin resultados";
            resultsBox.appendChild(empty);
            return;
        }
        matches.forEach((b) => {
            const item = document.createElement("div");
            item.className = "search-item";
            const label = formatLabel(b);
            item.textContent = label;
            item.addEventListener("click", () => {
                input.value = label;
                hidden.value = b.id;
                resultsBox.classList.remove("active");
                if (onSelect) onSelect(b);
            });
            resultsBox.appendChild(item);
        });
    };

    input.addEventListener("input", () => {
        const q = input.value.trim().toLowerCase();
        hidden.value = "";
        if (onClear) onClear();

        if (!q) {
            resultsBox.classList.remove("active");
            return;
        }

        const matches = books
            .filter((b) => (b.title || "").toLowerCase().includes(q) || (b.author || "").toLowerCase().includes(q))
            .slice(0, 8);

        renderResults(matches);
        resultsBox.classList.add("active");
    });

    input.addEventListener("focus", () => {
        if (input.value.trim()) resultsBox.classList.add("active");
    });

    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            input.value = "";
            hidden.value = "";
            resultsBox.classList.remove("active");
            if (onClear) onClear();
        });
    }

    document.addEventListener("click", (e) => {
        if (!e.target.closest(containerSelector)) {
            resultsBox.classList.remove("active");
        }
    });
}

// ---------------------------------------------------------------------------
// Inicialización
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
    // Widgets de calificación por estrellas (múltiples instancias posibles)
    document.querySelectorAll(".star-input").forEach(initStarWidget);

    // -----------------------------------------------------------------------
    // Gestión de lecturas en ficha del libro
    // -----------------------------------------------------------------------
    const newReadingToggle = document.getElementById("new-reading-toggle");
    const newReadingForm = document.getElementById("new-reading-form");
    const newReadingCancel = document.getElementById("new-reading-cancel");

    if (newReadingToggle && newReadingForm) {
        newReadingToggle.addEventListener("click", () => {
            newReadingForm.classList.remove("hidden");
            newReadingToggle.classList.add("hidden");
        });
    }
    if (newReadingCancel && newReadingForm && newReadingToggle) {
        newReadingCancel.addEventListener("click", () => {
            newReadingForm.classList.add("hidden");
            newReadingToggle.classList.remove("hidden");
        });
    }

    document.querySelectorAll(".reading-edit-toggle").forEach((btn) => {
        btn.addEventListener("click", () => {
            const form = document.getElementById(btn.dataset.target);
            const view = document.getElementById(btn.dataset.view);
            if (form) form.classList.remove("hidden");
            if (view) view.classList.add("hidden");
        });
    });

    document.querySelectorAll(".reading-edit-cancel").forEach((btn) => {
        btn.addEventListener("click", () => {
            const form = document.getElementById(btn.dataset.target);
            const view = document.getElementById(btn.dataset.view);
            if (form) form.classList.add("hidden");
            if (view) view.classList.remove("hidden");
        });
    });

    // -----------------------------------------------------------------------
    // Selector de géneros (máximo configurable, ver data-max)
    // -----------------------------------------------------------------------
    const genreBox = document.getElementById("genre-selector");
    if (genreBox) {
        const max = parseInt(genreBox.dataset.max, 10) || 5;
        const checkboxes = Array.from(genreBox.querySelectorAll('input[type="checkbox"]'));
        const counter = document.getElementById("genre-counter");
        const newGenresInput = document.getElementById("new-genres-input");

        const countNewGenres = () => {
            if (!newGenresInput || !newGenresInput.value.trim()) return 0;
            return newGenresInput.value.split(",").map((s) => s.trim()).filter(Boolean).length;
        };

        const updateState = () => {
            const checkedCount = checkboxes.filter((c) => c.checked).length;
            const total = checkedCount + countNewGenres();

            if (counter) {
                counter.textContent = `${total} / ${max} géneros seleccionados`;
                counter.classList.toggle("over-limit", total > max);
            }

            checkboxes.forEach((c) => {
                if (!c.checked) {
                    c.disabled = total >= max;
                }
            });
        };

        checkboxes.forEach((c) => c.addEventListener("change", updateState));
        if (newGenresInput) newGenresInput.addEventListener("input", updateState);

        updateState();
    }

    // -----------------------------------------------------------------------
    // Buscador de libros existentes (para agregarlos a una libreta)
    // -----------------------------------------------------------------------
    const addBtn = document.getElementById("add-existing-btn");
    initSearchSelect({
        input: document.getElementById("book-search-input"),
        hidden: document.getElementById("book-search-id"),
        resultsBox: document.getElementById("book-search-results"),
        books: window.AVAILABLE_BOOKS,
        formatLabel: (b) => b.title + " — " + (b.author || "Autor desconocido") + (b.year ? " (" + b.year + ")" : ""),
        onSelect: () => { if (addBtn) addBtn.disabled = false; },
        onClear: () => { if (addBtn) addBtn.disabled = true; },
        containerSelector: ".search-select",
    });

    // -----------------------------------------------------------------------
    // Selector visual de libros para una libreta (AJAX)
    // -----------------------------------------------------------------------
    const pickerToggleBtn = document.getElementById("picker-toggle-btn");
    const pickerBox = document.getElementById("book-picker");
    const pickerGrid = document.getElementById("book-picker-grid");

    if (pickerToggleBtn && pickerBox && pickerGrid && Array.isArray(window.PICKER_BOOKS)) {
        const books = window.PICKER_BOOKS;
        const toggleUrlBase = window.PICKER_TOGGLE_URL_BASE.replace(/\/0$/, "");
        let opened = false;
        let dirty = false;

        const renderItem = (b) => {
            const item = document.createElement("button");
            item.type = "button";
            item.className = "picker-item" + (b.in_list ? " picker-item-added" : "");
            item.dataset.bookId = b.id;

            const cover = document.createElement("div");
            cover.className = "picker-item-cover";
            if (b.cover_url) {
                const img = document.createElement("img");
                img.src = b.cover_url;
                img.alt = "";
                cover.appendChild(img);
            } else {
                cover.textContent = (b.title || "?").slice(0, 1).toUpperCase();
            }
            const check = document.createElement("span");
            check.className = "picker-item-check";
            check.textContent = "✓";
            cover.appendChild(check);

            const title = document.createElement("span");
            title.className = "picker-item-title";
            title.textContent = b.title;

            item.appendChild(cover);
            item.appendChild(title);

            item.addEventListener("click", () => {
                item.classList.add("picker-item-loading");
                fetch(toggleUrlBase + "/" + b.id, {
                    method: "POST",
                    headers: { "X-Requested-With": "XMLHttpRequest" },
                })
                    .then((r) => r.json())
                    .then((data) => {
                        item.classList.remove("picker-item-loading");
                        if (data && data.ok) {
                            item.classList.toggle("picker-item-added", data.in_list);
                            dirty = true;
                        }
                    })
                    .catch(() => item.classList.remove("picker-item-loading"));
            });

            return item;
        };

        books.forEach((b) => pickerGrid.appendChild(renderItem(b)));

        pickerToggleBtn.addEventListener("click", () => {
            opened = !opened;
            pickerBox.classList.toggle("hidden", !opened);
            pickerToggleBtn.textContent = opened ? "Ocultar selector" : "Ver todos mis libros y elegir con clicks";
            if (!opened && dirty) {
                window.location.reload();
            }
        });
    }

    // -----------------------------------------------------------------------
    // Buscadores de "libro favorito" en el perfil
    // -----------------------------------------------------------------------
    if (Array.isArray(window.PROFILE_BOOKS)) {
        document.querySelectorAll(".fav-book-picker").forEach((wrap) => {
            initSearchSelect({
                input: wrap.querySelector(".fav-search-input"),
                hidden: wrap.querySelector(".fav-search-id"),
                resultsBox: wrap.querySelector(".fav-search-results"),
                clearBtn: wrap.querySelector(".fav-clear-btn"),
                books: window.PROFILE_BOOKS,
                formatLabel: (b) => b.title + (b.author ? " — " + b.author : ""),
                containerSelector: ".fav-book-picker",
            });
        });
    }

    // -----------------------------------------------------------------------
    // Confirmación explícita para restaurar una copia de seguridad (perfil)
    // -----------------------------------------------------------------------
    const restoreForm = document.getElementById("restore-backup-form");
    if (restoreForm) {
        restoreForm.addEventListener("submit", (e) => {
            const checkbox = document.getElementById("restore-confirm-checkbox");
            const fileInput = document.getElementById("restore-file-input");
            if (!fileInput.value) {
                e.preventDefault();
                alert("Elegí primero un archivo de copia de seguridad.");
                return;
            }
            if (!checkbox.checked) {
                e.preventDefault();
                alert("Tenés que marcar la casilla de confirmación antes de restaurar.");
                return;
            }
            if (!confirm("Esto va a REEMPLAZAR todos los libros, libretas y datos actuales por los del archivo elegido. ¿Continuar?")) {
                e.preventDefault();
            }
        });
    }

    // -----------------------------------------------------------------------
    // Buscador de actualizaciones (Perfil)
    // -----------------------------------------------------------------------
    const checkUpdatesBtn = document.getElementById("check-updates-btn");
    const updateStatus = document.getElementById("update-status");
    const updateNotes = document.getElementById("update-notes");
    const updateActions = document.getElementById("update-actions");
    const applyUpdateBtn = document.getElementById("apply-update-btn");

    if (checkUpdatesBtn && updateStatus) {
        let pendingDownloadUrl = null;

        const showStatus = (text, tone) => {
            updateStatus.textContent = text;
            updateStatus.className = "update-status" + (tone ? " update-status-" + tone : "");
        };

        const runCheck = () => {
            checkUpdatesBtn.disabled = true;
            checkUpdatesBtn.textContent = "Buscando…";
            if (updateNotes) updateNotes.classList.add("hidden");
            if (updateActions) updateActions.classList.add("hidden");
            showStatus("Consultando actualizaciones en GitHub…", "info");

            fetch("/api/actualizaciones/verificar")
                .then((r) => r.json())
                .then((data) => {
                    checkUpdatesBtn.disabled = false;
                    checkUpdatesBtn.textContent = "Buscar actualizaciones";

                    if (!data.ok) {
                        showStatus(data.message || "No se pudo verificar actualizaciones.", "error");
                        return;
                    }

                    if (data.update_available) {
                        pendingDownloadUrl = data.download_url || null;
                        showStatus(data.message || "Hay una nueva actualización disponible.", "available");
                        if (data.release_notes && updateNotes) {
                            updateNotes.textContent = data.release_notes;
                            updateNotes.classList.remove("hidden");
                        }
                        if (updateActions) {
                            updateActions.classList.remove("hidden");
                        }
                    } else {
                        showStatus(data.message || "Estás usando la última versión.", "ok");
                    }
                })
                .catch(() => {
                    checkUpdatesBtn.disabled = false;
                    checkUpdatesBtn.textContent = "Buscar actualizaciones";
                    showStatus("No se pudo conectar para verificar actualizaciones.", "error");
                });
        };

        checkUpdatesBtn.addEventListener("click", runCheck);

        if (applyUpdateBtn) {
            applyUpdateBtn.addEventListener("click", () => {
                applyUpdateBtn.disabled = true;
                applyUpdateBtn.textContent = "Descargando y aplicando…";
                checkUpdatesBtn.disabled = true;
                showStatus("Descargando la actualización. La aplicación se va a reiniciar automáticamente…", "info");

                fetch("/api/actualizaciones/aplicar", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ download_url: pendingDownloadUrl }),
                })
                    .then((r) => r.json())
                    .then((data) => {
                        if (!data.ok) {
                            applyUpdateBtn.disabled = false;
                            applyUpdateBtn.textContent = "Descargar e instalar actualización";
                            checkUpdatesBtn.disabled = false;
                            showStatus(data.message || "No se pudo aplicar la actualización.", "error");
                            return;
                        }
                        showStatus(data.message || "Reiniciando Sábatoxd…", "ok");
                        // Intentar recargar la página cuando el nuevo servidor esté listo
                        const waitForRestart = setInterval(() => {
                            fetch("/", { cache: "no-store" })
                                .then((res) => {
                                    if (res.ok) {
                                        clearInterval(waitForRestart);
                                        window.location.href = "/perfil";
                                    }
                                })
                                .catch(() => {});
                        }, 1000);
                    })
                    .catch(() => {
                        applyUpdateBtn.disabled = false;
                        applyUpdateBtn.textContent = "Descargar e instalar actualización";
                        checkUpdatesBtn.disabled = false;
                        showStatus("Error de conexión al aplicar la actualización.", "error");
                    });
            });
        }

        if (new URLSearchParams(window.location.search).get("check_updates") === "1") {
            runCheck();
        }
    }

    // -----------------------------------------------------------------------
    // Editar una nota rápida de una libreta
    // -----------------------------------------------------------------------
    document.querySelectorAll(".note-edit-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const target = document.getElementById(btn.dataset.target);
            if (!target) return;
            target.classList.toggle("hidden");
            if (!target.classList.contains("hidden")) {
                const input = target.querySelector("input[type=text]");
                if (input) {
                    input.focus();
                    input.select();
                }
            }
        });
    });

    // Confirmar antes de subir una fecha de lectura futura (respaldo del atributo max)
    document.querySelectorAll('input[type="date"][max]').forEach((dateInput) => {
        const todayStr = dateInput.getAttribute("max");
        dateInput.addEventListener("change", () => {
            if (todayStr && dateInput.value > todayStr) {
                dateInput.value = todayStr;
            }
        });
    });

    // Auto-ocultar mensajes flash
    document.querySelectorAll(".flash").forEach((el) => {
        setTimeout(() => {
            el.style.opacity = "0";
            setTimeout(() => el.remove(), 400);
        }, 4000);
    });
});
