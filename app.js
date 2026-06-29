// app.js

document.addEventListener('DOMContentLoaded', () => {
    const estado = document.getElementById('estado-carga');
    
    // 1. Registrar Service Worker (Para modo Offline)
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then((reg) => {
                console.log('✅ Service Worker registrado!');
                estado.innerText = "✅ Sistema listo para importar música";
                estado.style.color = "#1DB954"; // Verde éxito
            })
            .catch((err) => {
                console.error('❌ Error al registrar SW:', err);
                estado.innerText = "❌ Error de conexión offline";
                estado.style.color = "red";
            });
    } else {
        estado.innerText = "⚠️ Tu navegador no soporta PWA";
        estado.style.color = "orange";
    }

    // 2. Lógica para Importar Archivos
    const inputMusica = document.getElementById('input-musica');
    const listaCanciones = document.getElementById('lista-canciones');

    inputMusica.addEventListener('change', (e) => {
        const archivos = Array.from(e.target.files);
        
        if (archivos.length > 0) {
            estado.innerText = `✅ ${archivos.length} canciones importadas`;
            
            // Limpiamos la lista anterior si hay alguna
            listaCanciones.innerHTML = '';

            // Recorremos los archivos y creamos elementos en la lista
            archivos.forEach((archivo) => {
                const li = document.createElement('li');
                li.innerText = archivo.name.replace(/\.[^/.]+$/, ""); // Quita la extensión .mp3
                
                // Al hacer clic en una canción, la preparamos para reproducir (lo haremos en el siguiente paso)
                li.onclick = () => {
                    console.log("Reproduciendo:", archivo.name);
                    document.getElementById('nombre-actual').innerText = archivo.name;
                    // Aquí pondremos la lógica de audio pronto
                };

                listaCanciones.appendChild(li);
            });
        } else {
            estado.innerText = "❌ No se seleccionaron archivos";
        }
    });
});