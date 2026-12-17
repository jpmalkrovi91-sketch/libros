// ==========================================================
// «Ecualizaciones imperfectas» — contador de descargas y
// reseñas de oyentes.
//
// El sitio es estático; dos servicios pequeños lo acompañan:
//   · Worker «malkrovi-album»: sirve los archivos y lleva el
//     contador de descargas (artesanal, sin analíticas).
//   · Worker «malkrovi-resenas»: el mismo de las reseñas de
//     los libros; aquí se usa con la clave «album». Las
//     reseñas nacen «pendientes» y solo se muestran cuando
//     el autor las aprueba.
//
// Si algún servicio no responde, su parte se oculta con un
// aviso neutro y el resto de la página sigue funcionando.
// ==========================================================

(function () {
  var API_ALBUM = "https://malkrovi-album.jp-malkrovi91.workers.dev";
  var API_RESENAS = "https://malkrovi-resenas.jp-malkrovi91.workers.dev";
  var LIBRO = "album";

  function pedir(base, ruta, opciones) {
    var control = new AbortController();
    var temporizador = setTimeout(function () { control.abort(); }, 8000);
    var init = Object.assign({}, opciones || {}, { signal: control.signal });
    return fetch(base + ruta, init)
      .then(function (r) {
        clearTimeout(temporizador);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .catch(function (e) {
        clearTimeout(temporizador);
        throw e;
      });
  }

  // ---------- Contador de descargas ----------
  var contador = document.getElementById("contador-descargas");
  if (contador) {
    pedir(API_ALBUM, "/descargas").then(function (datos) {
      if (datos && typeof datos.total === "number" && datos.total > 0) {
        contador.textContent = "Este álbum se ha descargado " + datos.total +
          (datos.total === 1 ? " vez" : " veces") + ". Gracias por escucharlo.";
        contador.hidden = false;
      }
    }).catch(function () { /* sin contador, la página sigue igual */ });
  }

  // ---------- Reseñas de oyentes ----------
  var contenido = document.getElementById("resenas-contenido");
  var noDisponible = document.getElementById("resenas-no-disponible");
  var resumenLibro = document.getElementById("resena-resumen-libro");
  var lista = document.getElementById("lista-resenas");
  var formulario = document.getElementById("form-resena");
  var aviso = document.getElementById("resena-aviso");
  if (!contenido || !formulario) return;

  function estrellasTexto(promedio) {
    var llenas = Math.round(promedio);
    var texto = "";
    for (var i = 0; i < 5; i++) texto += i < llenas ? "★" : "☆";
    return texto;
  }

  function lineaPromedio(datos) {
    return estrellasTexto(datos.promedio) + " " + datos.promedio +
      " · " + datos.total + (datos.total === 1 ? " reseña" : " reseñas");
  }

  function marcarNoDisponible() {
    contenido.hidden = true;
    noDisponible.hidden = false;
  }

  function cargarResenas() {
    resumenLibro.textContent = "Cargando reseñas…";
    lista.innerHTML = "";
    return pedir(API_RESENAS, "/resenas?libro=" + LIBRO).then(function (datos) {
      if (datos.total > 0) {
        resumenLibro.textContent = lineaPromedio(datos);
        datos.resenas.forEach(function (r) {
          var tarjeta = document.createElement("article");
          tarjeta.className = "resena-tarjeta";
          var cabecera = document.createElement("p");
          cabecera.className = "resena-cabecera";
          var estrellas = document.createElement("span");
          estrellas.className = "resena-estrellas";
          estrellas.textContent = estrellasTexto(r.estrellas);
          var fecha = new Date(String(r.creada_en).replace(" ", "T") + "Z");
          var fechaTexto = isNaN(fecha) ? "" :
            fecha.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
          cabecera.appendChild(estrellas);
          cabecera.appendChild(document.createTextNode(fechaTexto ? " · " + fechaTexto : ""));
          var texto = document.createElement("p");
          texto.className = "resena-texto";
          texto.textContent = r.texto;
          var firma = document.createElement("p");
          firma.className = "resena-firma";
          firma.textContent = "— " + r.nombre;
          tarjeta.appendChild(cabecera);
          tarjeta.appendChild(texto);
          tarjeta.appendChild(firma);
          lista.appendChild(tarjeta);
        });
      } else {
        resumenLibro.textContent = "El álbum aún no tiene reseñas. Sé la primera persona en contar qué te dejó.";
      }
    });
  }

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    var marcada = formulario.querySelector('input[name="estrellas"]:checked');
    if (!marcada) {
      aviso.textContent = "Elige de 1 a 5 estrellas, por favor.";
      return;
    }
    aviso.textContent = "Enviando…";
    pedir(API_RESENAS, "/resenas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        libro: LIBRO,
        nombre: document.getElementById("resena-nombre").value,
        estrellas: Number(marcada.value),
        texto: document.getElementById("resena-texto").value,
        web: document.getElementById("resena-web").value,
      }),
    }).then(function () {
      aviso.textContent = "Gracias, tu reseña quedó en espera de aprobación.";
      formulario.reset();
    }).catch(function () {
      aviso.textContent = "No se pudo enviar tu reseña. Inténtalo de nuevo en un momento.";
    });
  });

  cargarResenas().catch(function () { marcarNoDisponible(); });
})();
