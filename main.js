
const API = "https://musicbrainz.org/ws/2/";
const APIportadas = "https://coverartarchive.org/release-group/";

let albumes = [];
let generosOficiales = [];
let ultimaConsulta = 0;
let consultando = false;

const limite = 24;

const recomendaciones = [
    { album: "Dawn FM", artista: "The Weeknd", id: "3344452a-3da9-4b4f-8954-ae23a86c2ecf" },
    { album: "Everything I Know About Love", artista: "Laufey", id: "53dab9a8-4fc7-45f9-b667-79da8bb85a71" },
    { album: "Norman Fucking Rockwell!", artista: "Lana Del Rey", id: "24fd0887-9e83-42e3-b27e-e7f89ead4c03" },
    { album: "HIT ME HARD AND SOFT", artista: "Billie Eilish", id: "02a544b3-0459-42c7-bd9c-047162e7b67a" },
    { album: "A Matter of Time", artista: "Laufey", id: "123eb990-1ea2-4650-b3e3-aca458956d25" },
    { album: "Cigarettes After Sex", artista: "Cigarettes After Sex", id: "90a85020-515c-427e-9a59-5cc4dbcac0e3" },
    { album: "eternal sunshine", artista: "Ariana Grande", id: "fb992c06-9807-4ffd-90d8-115db5d513f6" },
    { album: "Back to Black", artista: "Amy Winehouse", id: "6eac2e57-ee50-36f8-b0c4-c4c847a2c098" },
    { album: "Bewitched: The Goddess Edition", artista: "Laufey", id: "82c93285-46d7-4f44-ba7c-2c420cfc7665", edicion: "892346e0-ebd7-408d-9eff-d2a7992705e9", fecha: "2024-04-26" },
    { album: "you seem pretty sad for a girl so in love", artista: "Olivia Rodrigo", id: "4c4eee61-da1e-4115-8eb9-07e5b671fefe" }
];

const container = document.getElementById("albumContainer");
const searchForm = document.getElementById("searchForm");
const searchBar = document.getElementById("searchBar");
const filtroGenero = document.getElementById("filtroGenero");
const filtroDecada = document.getElementById("filtroDecada");
const filtroAno= document.getElementById("filtroAno");
const filtroOrden = document.getElementById("filtroOrden");
const filtroRecomendacion = document.getElementById("filtroRecomendacion");
const mensaje = document.getElementById("mensaje");
const buscarAlbum = document.getElementById("buscarAlbum");

/* Consultar la A.P.I. */

async function consultarAPI(url, formato = "json") {
    while (consultando) {
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    consultando = true;
    const espera = 1100 - (Date.now() - ultimaConsulta);

    if (espera > 0) {
        await new Promise(resolve => setTimeout(resolve, espera));
    }

    ultimaConsulta = Date.now();
    const datos = await fetch(url)
        .then(response => {
            if (!response.ok) {
                return null;
            }
            if (formato === "texto") {
                return response.text();
            }
            return response.json();
        })
        .then(datos => datos, () => null);

    consultando = false;
    return datos;
}

/* Obtener los generos denominados en MusicBrainz */

async function cargarGeneros() {
    if (generosOficiales.length > 0) {
        return true;
    }

    const data = await consultarAPI(API + "genre/all?fmt=txt", "texto");

    if (!data) {
        return false;
    }

    generosOficiales = data.split("\n").map(genero => {
        return genero.trim().toLowerCase();
    }).filter(genero => genero !== "");

    return true;
}

/* Preparar los textos para la bussqueda */

function prepararTexto(texto) {
    return '"' + texto.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
}

/* Buscar álbumes */

searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!buscarAlbum.disabled) {
        buscar();
    }
});

async function buscar() {
    const texto = searchBar.value.trim();
    const generoSeleccionado = filtroGenero.value;
    const decadaSeleccionada = filtroDecada.value;
    const anoSeleccionado = filtroAno.value;
    const recomendacionActiva = filtroRecomendacion.value === "si";
    let consulta = "primarytype:album";

    if (texto !== "") {
        consulta += ` AND (releasegroup:prepararTexto(texto)ORartist:{prepararTexto(texto)})`;
    }

    if (generoSeleccionado !== "") {
        consulta += ` AND tag:${prepararTexto(generoSeleccionado)}`;
    }

    if (anoSeleccionado !== "") {
        const ano = Number(anoSeleccionado);
        if (!Number.isInteger(ano) || ano < 1 || ano > 9999) {
            return;
        }
        consulta += ` AND firstreleasedate:[${ano} TO ${ano}-12-31]`;
    } else if (decadaSeleccionada === "anteriores") {
        consulta += " AND firstreleasedate:[* TO 1939-12-31]";
    } else if (decadaSeleccionada !== "") {
        const decada = Number(decadaSeleccionada);
        consulta += ` AND firstreleasedate:[${decada} TO ${decada + 9}-12-31]`;
    }

    if (recomendacionActiva) {
        const seleccion = recomendaciones.map(recomendacion => {
            return "rgid:" + recomendacion.id;
        });
        consulta = "primarytype:album AND (" + seleccion.join(" OR ") + ")";
    }

    if (
        texto === "" &&
        generoSeleccionado === "" &&
        decadaSeleccionada === "" &&
        anoSeleccionado === "" &&
        !recomendacionActiva
    ) {
        albumes = [];
        container.innerHTML = "";
        mensaje.textContent = "Ingresá una búsqueda o seleccioná un filtro.";
        return;
    }

    const url = API + "release-group/?query=" + encodeURIComponent(consulta)
        + "&fmt=json&limit=" + limite;

    mensaje.textContent = "Buscando álbumes...";
    container.innerHTML = "";
    buscarAlbum.disabled = true;
    albumes = [];

    const generosCargados = await cargarGeneros();
    if (!generosCargados) {
        mensaje.textContent = "";
        buscarAlbum.disabled = false;
        return;
    }

    const data = await consultarAPI(url);
    if (!data) {
        mensaje.textContent = "";
        buscarAlbum.disabled = false;
        return;
    }

    console.log(data);
    albumes = data["release-groups"] || [];

    if (recomendacionActiva) {
        let albumesRecomendados = [];
        recomendaciones.forEach(recomendacion => {
            albumes.forEach(album => {
                if (album.id === recomendacion.id) {
                    if (recomendacion.edicion) {
                        album.title = recomendacion.album;
                        album["first-release-date"] = recomendacion.fecha;
                        album.edicion = recomendacion.edicion;
                    }
                    albumesRecomendados.push(album);
                }
            });
        });

        albumes = albumesRecomendados;
        albumes = filtrarRecomendaciones(
            albumes, texto, decadaSeleccionada, anoSeleccionado
        );
    }

    if (generoSeleccionado !== "") {
        albumes = albumes.filter(album => {
            const generos = obtenerGeneros(album).map(genero => {
                return genero.name.toLowerCase();
            });
            return generos.includes(generoSeleccionado);
        });
    }

    ordenarAlbumes();

    if (albumes.length === 0) {
        mensaje.textContent = "No se encontraron álbumes.";
    } else {
        mensaje.textContent = `Se muestran ${albumes.length} álbumes.`;
    }
    buscarAlbum.disabled = false;
}

/* Aplicarr filtros a las recomendaciones personales */

function filtrarRecomendaciones(lista, texto, decada, ano) {
    texto = texto.toLowerCase();
    return lista.filter(album => {
        const artista = (album["artist-credit"] || []).map(credito => {
            return credito.name || credito.artist.name;
        }).join(" ").toLowerCase();

        const nombre = album.title.toLowerCase();
        const fecha = album["first-release-date"] || "";
        const anooAlbum = Number(fecha.slice(0, 4));

        if (!nombre.includes(texto) && !artista.includes(texto)) {
            return false;
        }
        if (ano !== "") {
            return anoAlbum === Number(ano);
        }
        if (decada === "anteriores") {
            return anoAlbum > 0 && anoAlbum < 1940;
        }
        if (decada !== "") {
            return anoAlbum >= Number(decada)
                && anoAlbum < Number(decada) + 10;
        }
        return true;
    });
}

/* Obtener los generos de un álbum */

function obtenerGeneros(album) {
    const tags = album.tags || [];
    const generos = tags.filter(tag => {
        return generosOficiales.includes(tag.name.toLowerCase())
            && tag.count > 0;
    });
    generos.sort((a, b) => b.count - a.count);
    return generos;
}

/* Mostrar los álbumes */

function mostrarAlbumes(lista) {
    container.innerHTML = "";
    lista.forEach(album => {
        const artista = (album["artist-credit"] || []).map(credito => {
            return (credito.name || credito.artist.name) + (credito.joinphrase || "");
        }).join("");

        const fecha = album["first-release-date"] || "Fecha desconocida";
        const generos = obtenerGeneros(album).slice(0, 3).map(genero => {
            return genero.name;
        }).join(" · ");

        let portada = APIportadas + album.id + "/front-500";

        if (album.edicion) {
            portada = "https://coverartarchive.org/release/" + album.edicion + "/front-500";
        }

        const card = document.createElement("article");
        card.className = "card";
        card.innerHTML = `
            <img class="portada">
            <h2 class="album"></h2>
            <p class="artista"></p>
            <p class="fecha"></p>
            <p class="generos"></p>
            <details class="tracklist">
                <summary>Ver canciones</summary>
                <ol></ol>
            </details>
        `;

        card.querySelector(".album").textContent = album.title;
        card.querySelector(".artista").textContent = artista || "Artista desconocido";
        card.querySelector(".fecha").textContent = fecha;
        card.querySelector(".generos").textContent = generos || "Géneros no disponibles";

        const imagen = card.querySelector(".portada");
        imagen.alt = "Portada de " + album.title;
        imagen.loading = "lazy";

        imagen.addEventListener("error", () => {
            const recuadro = document.createElement("div");
            recuadro.className = "portada";
            imagen.replaceWith(recuadro);
        });
        imagen.src = portada;

        const desplegable = card.querySelector(".tracklist");
        const canciones = desplegable.querySelector("ol");
        let cancionesCargadas = false;

        desplegable.addEventListener("toggle", async () => {
            if (desplegable.open && !cancionesCargadas) {
                cancionesCargadas = true;
                const resultado = await mostrarCanciones(album.id, canciones, album.edicion);
                if (!resultado) {
                    cancionesCargadas = false;
                }
            }
        });
        container.appendChild(card);
    });
}

/* Ordenar alfabéticamente */

filtroOrden.addEventListener("change", ordenarAlbumes);

function ordenarAlbumes() {
    let albumesOrdenados = [...albumes];

    if (filtroOrden.value === "az") {
        albumesOrdenados.sort((a, b) => {
            return a.title.localeCompare(b.title);
        });
    }

    if (filtroOrden.value === "za") {
        albumesOrdenados.sort((a, b) => {
            return b.title.localeCompare(a.title);
        });
    }
    mostrarAlbumes(albumesOrdenados);
}

/* Obtener y mostrar la lista de canciones */

async function mostrarCanciones(idAlbum, lista, idEdicion) {
    lista.innerHTML = "<li>Cargando canciones...</li>";

    if (!idEdicion) {
        const dataAlbum = await consultarAPI(
            API + "release-group/" + idAlbum + "?inc=releases&fmt=json"
        );

        if (!dataAlbum) {
            lista.innerHTML = "";
            return false;
        }

        const ediciones = (dataAlbum.releases || []).filter(edicion => {
            return edicion.status === "Official";
        });

        if (ediciones.length === 0) {
            lista.innerHTML = "<li>No hay canciones disponibles.</li>";
            return true;
        }

        ediciones.sort((a, b) => {
            return (a.date || "9999").localeCompare(b.date || "9999");
        });
        idEdicion = ediciones[0].id;
    }

    const dataEdicion = await consultarAPI(
        API + "release/" + idEdicion + "?inc=recordings&fmt=json"
    );
    lista.innerHTML = "";

    if (!dataEdicion) {
        return false;
    }

    let cantidad = 0;
    (dataEdicion.media || []).forEach(disco => {
        (disco.tracks || []).forEach(cancion => {
            const elemento = document.createElement("li");
            elemento.textContent = cancion.title || cancion.recording.title;
            lista.appendChild(elemento);
            cantidad++;
        });
    });

    if (cantidad === 0) {
        lista.innerHTML = "<li>No hay canciones disponibles.</li>";
    }
    return true;
}
