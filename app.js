// app.js - Chibolo Music (Buscador Universal YouTube + IndexedDB Offline)

// 1. CONFIGURACIÓN DE INDEXEDDB (Base de datos local del iPhone)
const DB_NAME = 'ChiboloMusicDB';
const DB_VERSION = 1;
let db;

const request = indexedDB.open(DB_NAME, DB_VERSION);
request.onerror = (e) => console.error("Error con IndexedDB", e);
request.onsuccess = (e) => {
    db = e.target.result;
    cargarPlaylistOffline(); // Carga las canciones descargadas al arrancar
};
request.onupgradeneeded = (e) => {
    let database = e.target.result;
    if (!database.objectStoreNames.contains('canciones')) {
        database.createObjectStore('canciones', { keyPath: 'id' });
    }
};

// 2. ELEMENTOS DEL DOM y bindings
let searchInput;
let searchBtn;
let searchForm;
let searchResultsList;
let offlineTracksList;
let tabResultsBtn;
let tabPlaylistBtn;
let searchSection;
let playlistSection;
let audioPlayer;
let playerImg;
let playerTitle;
let playerArtist;
let playBtn;
let prevBtn;
let nextBtn;
let progressTimeline;
let progressFill;

// Estado de reproducción actual
let listaActual = [];
let indiceActual = -1;

function initUI() {
    searchInput = document.getElementById('searchInput');
    searchBtn = document.getElementById('searchBtn');
    searchForm = document.getElementById('searchForm');
    searchResultsList = document.getElementById('searchResultsList');
    offlineTracksList = document.getElementById('offlineTracksList');

    tabResultsBtn = document.getElementById('tabResultsBtn');
    tabPlaylistBtn = document.getElementById('tabPlaylistBtn');
    searchSection = document.getElementById('searchSection');
    playlistSection = document.getElementById('playlistSection');

    audioPlayer = document.getElementById('audioPlayer');
    playerImg = document.getElementById('playerImg');
    playerTitle = document.getElementById('playerTitle');
    playerArtist = document.getElementById('playerArtist');
    playBtn = document.getElementById('playBtn');
    prevBtn = document.getElementById('prevBtn');
    nextBtn = document.getElementById('nextBtn');
    progressTimeline = document.getElementById('progressTimeline');
    progressFill = document.getElementById('progressFill');

    tabResultsBtn.addEventListener('click', () => {
        tabResultsBtn.classList.add('active');
        tabPlaylistBtn.classList.remove('active');
        searchSection.classList.remove('hidden');
        playlistSection.classList.add('hidden');
    });

    tabPlaylistBtn.addEventListener('click', () => {
        tabPlaylistBtn.classList.add('active');
        tabResultsBtn.classList.remove('active');
        playlistSection.classList.remove('hidden');
        searchSection.classList.add('hidden');
        cargarPlaylistOffline(); // Refrescar descargas
    });

    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        buscarMusica();
    });

    searchBtn.addEventListener('click', (e) => {
        e.preventDefault();
        buscarMusica();
    });

    playBtn.addEventListener('click', togglePlay);
    prevBtn.addEventListener('click', () => {
        if (indiceActual > 0) {
            indiceActual--;
            const esOffline = !playlistSection.classList.contains('hidden');
            reproducirCancion(listaActual[indiceActual].id, esOffline);
        }
    });

    nextBtn.addEventListener('click', () => {
        if (indiceActual < listaActual.length - 1) {
            indiceActual++;
            const esOffline = !playlistSection.classList.contains('hidden');
            reproducirCancion(listaActual[indiceActual].id, esOffline);
        }
    });

    audioPlayer.addEventListener('timeupdate', () => {
        if (audioPlayer.duration) {
            const porcentaje = (audioPlayer.currentTime / audioPlayer.duration) * 100;
            progressFill.style.width = `${porcentaje}%`;
        }
    });

    progressTimeline.addEventListener('click', (e) => {
        const width = progressTimeline.clientWidth;
        const clickX = e.offsetX;
        const duration = audioPlayer.duration;
        if (duration) {
            audioPlayer.currentTime = (clickX / width) * duration;
        }
    });

    audioPlayer.addEventListener('ended', () => {
        nextBtn.click();
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initUI();
});

async function buscarMusica() {
    const query = searchInput.value.trim();
    if (!query) return;

    searchResultsList.innerHTML = '<p style="color: #b3b3b3; padding: 10px;"><i class="fas fa-spinner fa-spin"></i> Buscando temazos en la red...</p>';

    try {
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&limit=25`;
        const response = await fetch(url);
        const data = await response.json();

        if (!data.results || data.results.length === 0) {
            searchResultsList.innerHTML = '<p style="color: #b3b3b3; padding: 10px;">No se encontró nada, prueba con otro artista o canción.</p>';
            return;
        }

        listaActual = data.results
            .filter(track => track.previewUrl)
            .map(track => ({
                id: track.trackId,
                title: track.trackName,
                artist: track.artistName || 'Artista Desconocido',
                album: track.collectionName || 'Single',
                url: track.previewUrl,
                img: track.artworkUrl100 ? track.artworkUrl100.replace('100x100bb.jpg', '300x300bb.jpg') : 'https://via.placeholder.com/150?text=Music'
            }));

        renderizarLista(listaActual, searchResultsList, false);

    } catch (err) {
        console.error(err);
        searchResultsList.innerHTML = '<p style="color: red; padding: 10px;">Error al conectar con el servidor de música.</p>';
    }
}

// 5. RENDERIZAR LAS LISTAS EN PANTALLA
function renderizarLista(canciones, contenedor, esOffline) {
    contenedor.innerHTML = '';
    canciones.forEach((cancion, index) => {
        const row = document.createElement('div');
        row.className = 'track-row';
        
        row.innerHTML = `
            <img src="${cancion.img}" alt="">
            <div class="track-meta" onclick="reproducirCancion('${cancion.id}', ${esOffline ? 'true' : 'false'})">
                <div class="track-title">${cancion.title}</div>
                <div class="track-artist">${cancion.artist}</div>
                <div class="track-album">${cancion.album || ''}</div>
            </div>
            <div class="track-actions">
                ${esOffline 
                    ? `<button class="action-btn" onclick="eliminarCancion('${cancion.id}')"><i class="fas fa-trash"></i></button>`
                    : `<button class="action-btn" id="dl-${cancion.id}" onclick="descargarCancion('${cancion.id}')"><i class="fas fa-arrow-alt-circle-down"></i></button>`
                }
            </div>
        `;
        contenedor.appendChild(row);
    });
}

// 6. CONTROL DEL REPRODUCTOR MULTIMEDIA
function reproducirCancion(id, esOffline) {
    let track = listaActual.find(t => t.id == id);
    if (!track) return;

    indiceActual = listaActual.findIndex(t => t.id == id);
    
    playerTitle.innerText = track.title;
    playerArtist.innerText = track.artist;
    playerImg.src = track.img;

    if (esOffline && track.blob) {
        const objectURL = URL.createObjectURL(track.blob);
        audioPlayer.src = objectURL;
    } else {
        audioPlayer.src = track.url;
    }

    audioPlayer.play().catch(err => console.log("Espera a que cargue el stream...", err));
    playBtn.innerHTML = '<i class="fas fa-pause-circle"></i>';
}

function togglePlay() {
    if (audioPlayer.paused) {
        audioPlayer.play();
        playBtn.innerHTML = '<i class="fas fa-pause-circle"></i>';
    } else {
        audioPlayer.pause();
        playBtn.innerHTML = '<i class="fas fa-play-circle"></i>';
    }
}

playBtn.addEventListener('click', togglePlay);

prevBtn.addEventListener('click', () => {
    if (indiceActual > 0) {
        indiceActual--;
        const esOffline = !playlistSection.classList.contains('hidden');
        reproducirCancion(listaActual[indiceActual].id, esOffline);
    }
});

nextBtn.addEventListener('click', () => {
    if (indiceActual < listaActual.length - 1) {
        indiceActual++;
        const esOffline = !playlistSection.classList.contains('hidden');
        reproducirCancion(listaActual[indiceActual].id, esOffline);
    }
});

audioPlayer.addEventListener('timeupdate', () => {
    if (audioPlayer.duration) {
        const porcentaje = (audioPlayer.currentTime / audioPlayer.duration) * 100;
        progressFill.style.width = `${porcentaje}%`;
    }
});

progressTimeline.addEventListener('click', (e) => {
    const width = progressTimeline.clientWidth;
    const clickX = e.offsetX;
    const duration = audioPlayer.duration;
    if (duration) {
        audioPlayer.currentTime = (clickX / width) * duration;
    }
});

audioPlayer.addEventListener('ended', () => {
    nextBtn.click();
});

// 7. SISTEMA DE DESCARGAS REALES A INDEXEDDB
async function descargarCancion(id) {
    const track = listaActual.find(t => t.id == id);
    if (!track) return;

    const btn = document.getElementById(`dl-${id}`);
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

    try {
        const response = await fetch(track.url);
        const blob = await response.blob();
        
        const trackParaGuardar = { ...track, blob };
        
        const transaction = db.transaction(['canciones'], 'readwrite');
        const store = transaction.objectStore('canciones');
        store.put(trackParaGuardar);

        transaction.oncomplete = () => {
            btn.innerHTML = '<i class="fas fa-check-circle" style="color: #1db954;"></i>';
            btn.onclick = null;
        };
    } catch (err) {
        console.error("Error al descargar", err);
        btn.innerHTML = '<i class="fas fa-exclamation-circle" style="color: red;"></i>';
    }
}

function cargarPlaylistOffline() {
    if (!db) return;
    
    const transaction = db.transaction(['canciones'], 'readonly');
    const store = transaction.objectStore('canciones');
    const getAllRequest = store.getAll();

    getAllRequest.onsuccess = () => {
        const descargas = getAllRequest.result;
        if (!playlistSection.classList.contains('hidden')) {
            listaActual = descargas;
        }
        renderizarLista(descargas, offlineTracksList, true);
    };
}

function eliminarCancion(id) {
    const transaction = db.transaction(['canciones'], 'readwrite');
    const store = transaction.objectStore('canciones');
    store.delete(id);

    transaction.oncomplete = () => {
        cargarPlaylistOffline();
    };
}

// Durante el desarrollo quitamos service workers antiguos para evitar caché obsoleta
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => {
            registration.unregister().then((successful) => {
                if (successful) {
                    console.log('Service Worker unregister successful:', registration.scope);
                }
            });
        });
    }).catch((err) => console.error('Error al anular service worker:', err));
}

// Para reactivar la PWA más adelante, registra ./sw.js después de eliminar manualmente los registros antiguos
// if ('serviceWorker' in navigator) {
//     window.addEventListener('load', () => {
//         navigator.serviceWorker.register('./sw.js')
//             .then(reg => console.log('Service Worker registrado con éxito', reg))
//             .catch(err => console.error('Error al registrar el Service Worker', err));
//     });
// }