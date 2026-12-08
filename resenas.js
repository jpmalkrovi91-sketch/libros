// ==========================================================
// Sitio de autor — Juan Pablo Malkrovi
// Reseñas de lectores.
//
// El sitio es estático, así que las reseñas viven en un
// servicio aparte (Worker «malkrovi-resenas» en Cloudflare):
//   GET  /resumen              promedio y total por libro
//   GET  /resenas?libro=<id>   reseñas aprobadas de un libro
//   POST /resenas              envía una reseña (queda pendiente
//                              de aprobación del autor)
//
// Si el servicio no responde, la sección muestra un aviso
// neutro y el resto de la página sigue funcionando igual.
// ==========================================================

(function () {
  var API = "https://malkrovi-resenas.jp-malkrovi91.workers.dev";

  var contenido = document.getElementById("resenas-contenido");
  var noDisponible = document.getElementById("resenas-no-disponible");
  var selector = document.getElementById("resena-libro");
  var resumenLibro = document.getElementById("resena-resumen-libro");
  var lista = document.getElementById("lista-resenas");
  var formulario = document.getElementById("form-resena");
  var aviso = document.getElementById("resena-aviso");
  if (!contenido || !selector || !formulario) return;

  function pedir(ruta, opciones) {
    var control = new AbortController();
    var temporizador = setTimeout(function () { control.abort(); }, 8000);
    var init = Object.assign({}, opciones || {}, { signal: control.signal });
    return fetch(API + ruta, init)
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

  // Promedios en las tarjetas de la estantería.
  function cargarResumen() {
    return pedir("/resumen").then(function (datos) {
      document.querySelectorAll("[data-promedio-libro]").forEach(function (el) {
        var r = datos.resumen[el.getAttribute("data-promedio-libro")];
        if (r && r.total > 0) {
          el.textContent = lineaPromedio(r);
          el.hidden = false;
        }
      });
    });
  }

  // Lista de reseñas aprobadas del libro elegido.
  function cargarResenas(libro) {
    resumenLibro.textContent = "Cargando reseñas…";
    lista.innerHTML = "";
    return pedir("/resenas?libro=" + encodeURIComponent(libro)).then(function (datos) {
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
        resumenLibro.textContent = "Este libro aún no tiene reseñas. Sé la primera persona en contar qué te dejó.";
      }
    });
  }

  selector.addEventListener("change", function () {
    cargarResenas(selector.value).catch(function () {
      resumenLibro.textContent = "";
    });
  });

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    var marcada = formulario.querySelector('input[name="estrellas"]:checked');
    if (!marcada) {
      aviso.textContent = "Elige de 1 a 5 estrellas, por favor.";
      return;
    }
    aviso.textContent = "Enviando…";
    pedir("/resenas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        libro: selector.value,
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

  // Arranque: si el servicio no responde, la sección se degrada
  // con un aviso neutro y la página queda intacta.
  cargarResumen()
    .then(function () { return cargarResenas(selector.value); })
    .catch(function () { marcarNoDisponible(); });
})();
