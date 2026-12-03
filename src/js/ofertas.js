/* Ofertas vindas do Supabase.
   O HTML já traz os três cards escritos: este script só substitui o que mudou.
   Se a configuração estiver vazia, ou a rede falhar, o HTML continua valendo. */
(function () {
  var cfg = window.FARMA_CONFIG || {};
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_KEY) return;

  var base = cfg.SUPABASE_URL.replace(/\/+$/, "");
  var tabela = cfg.TABELA || "ofertas";
  var bucket = cfg.BUCKET || "ofertas";
  var camposBase = "slot,titulo,preco_cent,descricao,imagem_path,imagem_alt,ativo";
  var camposFoco = camposBase + ",imagem_foco";
  var url = function (campos) {
    return base + "/rest/v1/" + tabela + "?select=" + campos + "&order=slot.asc";
  };

  var moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  function texto(el, valor) {
    if (!el || typeof valor !== "string" || !valor.trim()) return;
    if (el.textContent !== valor) el.textContent = valor;
  }

  function aplicar(linha) {
    var card = document.querySelector('.offer-card[data-slot="' + linha.slot + '"]');
    if (!card) return;

    if (linha.ativo === false) {
      card.hidden = true;
      return;
    }
    texto(card.querySelector("h3"), linha.titulo);
    texto(card.querySelector(".offer-desc"), linha.descricao);

    var preco = card.querySelector(".offer-price");
    if (preco && typeof linha.preco_cent === "number") {
      preco.textContent = moeda.format(linha.preco_cent / 100);
    }

    if (linha.imagem_path) {
      var src = base + "/storage/v1/object/public/" + bucket + "/" + linha.imagem_path;
      var source = card.querySelector(".offer-image source");
      var img = card.querySelector(".offer-image img");
      if (source) {
        source.setAttribute("srcset", src);
        source.setAttribute("type", "image/webp");
      }
      if (img) {
        img.removeAttribute("width");
        img.removeAttribute("height");
        img.src = src;
        if (linha.imagem_alt) img.alt = linha.imagem_alt;
        // enquadramento escolhido no painel (25 topo, 50 centro, 75 base)
        if (typeof linha.imagem_foco === "number") {
          img.style.objectPosition = "center " + linha.imagem_foco + "%";
        }
      }
    }
  }

  function buscar(campos) {
    return fetch(url(campos), {
      headers: { apikey: cfg.SUPABASE_KEY, Accept: "application/json" }
    }).then(function (r) {
      if (r.ok) return r.json();
      // coluna de enquadramento ainda não existe (migração pendente): tenta sem ela
      if (campos === camposFoco) return buscar(camposBase);
      throw new Error("HTTP " + r.status);
    });
  }

  buscar(camposFoco)
    .then(function (linhas) {
      if (!Array.isArray(linhas)) return;

      linhas.forEach(aplicar);

      // A RLS não devolve oferta oculta: para o visitante, a linha nem existe.
      // Então escondemos o card do HTML cuja posição não veio na resposta.
      if (!linhas.length) return;
      var presentes = {};
      linhas.forEach(function (l) { presentes[l.slot] = true; });

      document.querySelectorAll(".offer-card[data-slot]").forEach(function (card) {
        if (!presentes[card.dataset.slot]) card.hidden = true;
      });
    })
    .catch(function (erro) {
      // Silencioso de propósito: o HTML já está correto. Só registra para depurar.
      if (window.console) console.warn("[ofertas] usando conteúdo do HTML:", erro.message);
    });
})();
