/* Painel de ofertas - Farma & Farma Popular
   Sem framework. Fala direto com a API REST e o Storage do Supabase.
   Se a configuração estiver vazia, funciona em modo demonstração (localStorage). */
(function () {
  "use strict";

  var cfg = window.FARMA_CONFIG || {};
  var temNuvem = !!(cfg.SUPABASE_URL && cfg.SUPABASE_KEY && window.supabase);
  var TABELA = cfg.TABELA || "ofertas";
  var BUCKET = cfg.BUCKET || "ofertas";
  var BASE = (cfg.SUPABASE_URL || "").replace(/\/+$/, "");

  var LADO_MAX = 1400;             // maior lado da imagem enviada, em px
  var PESO_MAX = 15 * 1024 * 1024; // 15 MB antes de processar
  var TIPOS_OK = ["image/jpeg", "image/png", "image/webp"];
  var DEMO_KEY = "farma-ofertas-demo";
  var RASCUNHO = "farma-rascunho-";

  var cliente = null;
  var ofertas = [];
  var editando = null;      // linha em edição (objeto atual)
  var novaFoto = null;      // Blob webp pronto para subir
  var focoAtual = 50;       // 25 = topo, 50 = centro, 75 = base
  var temColunaFoco = false; // vira true quando a coluna imagem_foco existe no banco
  var fotoRemovida = false;
  var ociosoTimer = null;

  function $(id) { return document.getElementById(id); }

  var moedaBR = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  /* ---------------- utilidades ---------------- */

  function esc(txt) {
    return String(txt == null ? "" : txt)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function paraCentavos(txt) {
    var s = String(txt || "").replace(/[^\d.,]/g, "").trim();
    if (!s) return null;
    if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", ".");
    var n = parseFloat(s);
    if (!isFinite(n) || n < 0) return null;
    return Math.round(n * 100);
  }

  function paraCampoPreco(centavos) {
    if (typeof centavos !== "number") return "";
    return (centavos / 100).toFixed(2).replace(".", ",");
  }

  function urlDaFoto(oferta) {
    if (!oferta || !oferta.imagem_path) return "";
    var p = oferta.imagem_path;
    if (p.indexOf("data:") === 0 || p.charAt(0) === "/") return p;
    return BASE + "/storage/v1/object/public/" + BUCKET + "/" + p;
  }

  function definirStatus(texto, erro) {
    var alvo = $("salvar-status");
    if (!alvo) return;
    alvo.textContent = texto || "";
    alvo.className = "status" + (erro ? " erro-texto" : "");
  }

  /* ---------------- demonstração ---------------- */

  var demo = {
    ler: function () {
      try { return JSON.parse(localStorage.getItem(DEMO_KEY) || "null"); }
      catch (e) { return null; }
    },
    gravar: function (linhas) {
      localStorage.setItem(DEMO_KEY, JSON.stringify(linhas));
    }
  };

  function ofertasDemo() {
    var salvo = demo.ler();
    if (salvo && salvo.length) return salvo;
    return [
      { slot: 1, titulo: "Melatonina Fini 60un", preco_cent: 4990,
        descricao: "Pastilha de goma sabor morango, sem açúcares. Ajuda a regular o sono e auxilia na qualidade do descanso.",
        imagem_path: "/assets/img/promos/promo1.webp",
        imagem_alt: "Melatonina Fini Dr.Good 60 unidades, pastilha de goma sabor morango",
        ativo: true, atualizado_em: null },
      { slot: 2, titulo: "Sabonete Albany Antibac 85g", preco_cent: 199,
        descricao: "Elimina 99,9% das bactérias testadas. Fórmula com glicerina e sensação de pele limpa e protegida.",
        imagem_path: "/assets/img/promos/promo2.webp",
        imagem_alt: "Sabonete Albany Antibac 85g, elimina 99,9% das bactérias testadas",
        ativo: true, atualizado_em: null },
      { slot: 3, titulo: "Apevitin BC Xarope 240ml", preco_cent: 1699,
        descricao: "Estimula o apetite, auxilia no crescimento e suplementa vitaminas B e C. Uso adulto e pediátrico.",
        imagem_path: "/assets/img/promos/promo3.webp",
        imagem_alt: "Xarope Apevitin BC 240ml da EMS, estimulante do apetite",
        ativo: true, atualizado_em: null }
    ];
  }

  /* ---------------- telas ---------------- */

  function mostrarLogin() {
    $("view-login").hidden = false;
    $("view-lista").hidden = true;
    $("btn-sair").hidden = true;
    $("btn-senha").hidden = true;
    $("btn-backup").hidden = true;
    $("login-senha").value = "";
  }

  function mostrarLista() {
    $("view-login").hidden = true;
    $("view-lista").hidden = false;
    $("btn-sair").hidden = false;
    $("btn-senha").hidden = false;
    $("btn-backup").hidden = false;
  }

  function mostrarControleFoco() {
    var grupo = document.querySelector(".foco");
    var rotulo = grupo && grupo.previousElementSibling;
    var ajuda = grupo && grupo.nextElementSibling;
    if (!grupo) return;
    grupo.hidden = !temColunaFoco;
    if (rotulo) rotulo.hidden = !temColunaFoco;
    if (ajuda) ajuda.hidden = !temColunaFoco;
  }

  function renderLista() {
    var grade = $("lista-ofertas");
    grade.innerHTML = "";

    ofertas.sort(function (a, b) { return a.slot - b.slot; });

    ofertas.forEach(function (o) {
      var foto = urlDaFoto(o);
      var card = document.createElement("article");
      card.className = "card-admin";
      card.style.cssText = "background:#fff;border:1px solid var(--linha);border-radius:14px;overflow:hidden;display:flex;flex-direction:column";

      card.innerHTML =
        '<div style="height:150px;background:var(--menta);overflow:hidden">' +
          (foto
            ? '<img src="' + esc(foto) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block">'
            : '<div style="height:100%;display:grid;place-items:center;font-size:12px;color:var(--suave)">sem foto</div>') +
        '</div>' +
        '<div style="padding:14px;display:flex;flex-direction:column;gap:8px;flex:1">' +
          '<span class="tag-off' + (o.ativo === false ? " oculto" : "") + '">' +
            (o.ativo === false ? "Oculto" : "Publicado") + " · posição " + o.slot + '</span>' +
          '<h3 style="margin:0;text-transform:none;letter-spacing:0;font-size:15px;color:inherit">' + esc(o.titulo) + '</h3>' +
          '<p style="margin:0;font-size:15px;font-weight:750">' + esc(moedaBR.format((o.preco_cent || 0) / 100)) + '</p>' +
          '<div style="margin-top:auto;display:flex;gap:8px;padding-top:10px">' +
            '<button type="button" class="btn btn-fantasma" data-acao="editar" data-slot="' + o.slot + '">Editar</button>' +
            '<button type="button" class="btn ' + (o.ativo === false ? "btn-fantasma" : "btn-perigo") + '" data-acao="alternar" data-slot="' + o.slot + '">' +
              (o.ativo === false ? "Publicar" : "Ocultar") + '</button>' +
          '</div>' +
        '</div>';

      grade.appendChild(card);
    });
  }

  /* ---------------- carregar ---------------- */

  function carregarOfertas() {
    if (!temNuvem) {
      temColunaFoco = true;
      ofertas = ofertasDemo();
      renderLista();
      $("status-conexao").textContent = "Modo demonstração (nada é salvo no servidor)";
      return Promise.resolve();
    }

    var camposBase = "slot,titulo,preco_cent,descricao,imagem_path,imagem_alt,ativo,atualizado_em";

    function consultar(comFoco) {
      return cliente
        .from(TABELA)
        .select(camposBase + (comFoco ? ",imagem_foco" : ""))
        .order("slot", { ascending: true });
    }

    return consultar(true).then(function (r) {
      // Banco ainda sem a coluna de enquadramento: segue sem ela, sem quebrar o painel.
      if (r.error && /imagem_foco/.test(r.error.message || "")) {
        temColunaFoco = false;
        return consultar(false);
      }
      temColunaFoco = !r.error;
      return r;
    }).then(function (r) {
        if (r.error) throw new Error(r.error.message);
        ofertas = r.data || [];
        renderLista();
        mostrarControleFoco();
        $("status-conexao").textContent = "Conectado";
      })
      .catch(function (e) {
        $("status-conexao").textContent = "Não foi possível carregar: " + e.message;
      });
  }

  /* ---------------- enquadramento ---------------- */

  function marcarFoco(valor) {
    focoAtual = parseInt(valor, 10);
    if (!focoAtual && focoAtual !== 0) focoAtual = 50;
    var botoes = document.querySelectorAll(".foco-opcao");
    for (var i = 0; i < botoes.length; i++) {
      botoes[i].setAttribute("aria-checked",
        String(parseInt(botoes[i].getAttribute("data-foco"), 10) === focoAtual));
    }
    if (editando) atualizarPrevia();
  }

  /* ---------------- prévia ---------------- */

  var cssDoSite = null;   // texto do style.css do site, buscado uma vez
  var sombra = null;      // shadow root da prévia

  function carregarCssDoSite() {
    if (cssDoSite !== null) return Promise.resolve(cssDoSite);
    return fetch("/src/css/style.css")
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (txt) {
        // :root não existe dentro de shadow root: os tokens vão para :host
        cssDoSite = txt.replace(/:root/g, ":host");
        var estilo = sombra && sombra.getElementById("css-site");
        if (estilo) { estilo.textContent = cssDoSite; atualizarPrevia(); }
        return cssDoSite;
      })
      .catch(function () { cssDoSite = ""; return ""; });
  }

  function montarSombra() {
    if (sombra) return sombra;
    var host = $("previa-host");
    sombra = host.attachShadow({ mode: "open" });

    var cssSite = document.createElement("style");
    cssSite.id = "css-site";
    cssSite.textContent = cssDoSite || "";
    sombra.appendChild(cssSite);

    var ajustes = document.createElement("style");
    ajustes.textContent =
      ":host{display:block;font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif}" +
      ".offer-card{width:364px;max-width:100%;margin:0 auto}" +
      ".offer-image{height:290px}";
    sombra.appendChild(ajustes);

    var alvo = document.createElement("div");
    alvo.id = "conteudo-previa";
    sombra.appendChild(alvo);
    return sombra;
  }

  function atualizarPrevia() {
    var slot = editando ? editando.slot : 1;
    var titulo = $("f-titulo").value.trim() || "Título da oferta";
    var texto = $("f-descricao").value.trim() || "Descrição do produto aparece aqui.";
    var cent = paraCentavos($("f-preco").value);
    var preco = cent === null ? "R$ 0,00" : moedaBR.format(cent / 100);
    var foto = novaFoto ? URL.createObjectURL(novaFoto) : urlDaFoto(editando);

    var img = foto
      ? '<img src="' + esc(foto) + '" alt="" style="object-position:center ' + focoAtual + '%">'
      : '<div style="height:100%;display:grid;place-items:center;color:#9db4c0;font-size:12px">sem foto</div>';

    var alvo = montarSombra().getElementById("conteudo-previa");
    alvo.innerHTML =
      '<article class="offer-card" data-slot="' + slot + '">' +
        '<div class="offer-image image-one"><picture>' + img + '</picture><b>0' + slot + '</b></div>' +
        '<div class="offer-copy">' +
          '<small>DESTAQUE DA SEMANA</small>' +
          '<h3>' + esc(titulo) + '</h3>' +
          '<p class="offer-price">' + esc(preco) + '</p>' +
          '<p class="offer-desc">' + esc(texto) + '</p>' +
          '<span class="offer-link">Consultar pelo WhatsApp ↗</span>' +
        '</div>' +
      '</article>';
  }

  /* ---------------- edição ---------------- */

  function rascunhoChave(slot) { return RASCUNHO + slot; }

  function salvarRascunho() {
    clearTimeout(ociosoTimer);
    ociosoTimer = setTimeout(function () {
      if (!editando) return;
      try {
        sessionStorage.setItem(rascunhoChave(editando.slot), JSON.stringify({
          titulo: $("f-titulo").value,
          preco: $("f-preco").value,
          descricao: $("f-descricao").value,
          alt: $("f-alt").value,
          foco: focoAtual
        }));
      } catch (e) { /* sessionStorage cheio ou bloqueado: seguir sem rascunho */ }
    }, 400);
  }

  function limparRascunho(slot) {
    try { sessionStorage.removeItem(rascunhoChave(slot)); } catch (e) {}
  }

  function abrirEdicao(slot) {
    carregarCssDoSite();
    var o = ofertas.filter(function (x) { return x.slot === slot; })[0];
    if (!o) return;

    editando = o;
    novaFoto = null;
    fotoRemovida = false;

    $("dlg-titulo").textContent = "Editar oferta · posição " + slot;
    $("f-titulo").value = o.titulo || "";
    $("f-preco").value = paraCampoPreco(o.preco_cent);
    $("f-descricao").value = o.descricao || "";
    $("f-alt").value = o.imagem_alt || "";
    marcarFoco(o.imagem_foco == null ? 50 : o.imagem_foco);

    var foto = urlDaFoto(o);
    $("foto-atual").hidden = !foto;
    if (foto) $("foto-atual").src = foto;
    $("btn-remover-foto").hidden = !foto;
    $("foto-erro").hidden = true;
    definirStatus("");

    var guardado = null;
    try { guardado = JSON.parse(sessionStorage.getItem(rascunhoChave(slot)) || "null"); } catch (e) {}
    if (guardado) {
      $("f-titulo").value = guardado.titulo;
      $("f-preco").value = guardado.preco;
      $("f-descricao").value = guardado.descricao;
      $("f-alt").value = guardado.alt;
      if (guardado.foco) marcarFoco(guardado.foco);
      definirStatus("Rascunho não salvo recuperado.");
    }

    contarCaracteres();
    atualizarPrevia();
    $("dlg-editar").showModal();
  }

  function contarCaracteres() {
    $("c-titulo").textContent = $("f-titulo").value.length;
    $("c-descricao").textContent = $("f-descricao").value.length;
  }

  /* ---------------- foto ---------------- */

  function avisoFoto(msg) {
    var p = $("foto-erro");
    p.textContent = msg || "";
    p.hidden = !msg;
  }

  function receberArquivo(arquivo) {
    avisoFoto("");
    if (!arquivo) return;

    if (arquivo.type && arquivo.type.indexOf("image/heic") === 0) {
      avisoFoto("HEIC do iPhone não abre no navegador. Envie em JPG ou PNG.");
      return;
    }
    if (TIPOS_OK.indexOf(arquivo.type) === -1) {
      avisoFoto("Formato não aceito. Use JPG, PNG ou WebP.");
      return;
    }
    if (arquivo.size > PESO_MAX) {
      avisoFoto("Foto muito grande (" + (arquivo.size / 1048576).toFixed(1) + " MB). O limite é 15 MB.");
      return;
    }

    definirStatus("Preparando a foto...");
    converterParaWebp(arquivo)
      .then(function (blob) {
        novaFoto = blob;
        fotoRemovida = false;
        marcarFoco(focoAtual);
        var url = URL.createObjectURL(blob);
        $("foto-atual").src = url;
        $("foto-atual").hidden = false;
        $("btn-remover-foto").hidden = false;
        atualizarPrevia();
        definirStatus("Foto pronta: " + Math.round(blob.size / 1024) + " KB.");
      })
      .catch(function (e) {
        avisoFoto(e.message || "Não foi possível processar a foto.");
        definirStatus("");
      });
  }

  function converterParaWebp(arquivo) {
    return new Promise(function (resolver, rejeitar) {
      var url = URL.createObjectURL(arquivo);
      var img = new Image();

      img.onload = function () {
        var larguraOrig = img.naturalWidth;
        var alturaOrig = img.naturalHeight;

        // guarda a foto inteira: só reduz o maior lado. O enquadramento no
        // card é decisão de exibição (imagem_foco), então nenhuma parte da
        // arte é descartada aqui.
        var maior = Math.max(larguraOrig, alturaOrig);
        var escala = maior > LADO_MAX ? LADO_MAX / maior : 1;
        var larguraSaida = Math.round(larguraOrig * escala);
        var alturaSaida = Math.round(alturaOrig * escala);

        var canvas = document.createElement("canvas");
        canvas.width = larguraSaida;
        canvas.height = alturaSaida;

        var ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, larguraSaida, alturaSaida);

        canvas.toBlob(function (blob) {
          URL.revokeObjectURL(url);
          if (!blob) { rejeitar(new Error("O navegador não conseguiu converter a imagem.")); return; }
          resolver(blob);
        }, "image/webp", 0.82);
      };

      img.onerror = function () {
        URL.revokeObjectURL(url);
        rejeitar(new Error("Não foi possível abrir a imagem. Tente JPG ou PNG."));
      };

      img.src = url;
    });
  }

  /* ---------------- salvar ---------------- */

  function coletarFormulario() {
    var titulo = $("f-titulo").value.trim();
    var descricao = $("f-descricao").value.trim();
    var cent = paraCentavos($("f-preco").value);

    if (titulo.length < 3) throw new Error("O título precisa ter pelo menos 3 letras.");
    if (titulo.length > 60) throw new Error("O título passa de 60 letras.");
    if (cent === null) throw new Error("Preço inválido. Use, por exemplo, 49,90.");
    if (descricao.length < 10) throw new Error("A descrição precisa ter pelo menos 10 letras.");
    if (descricao.length > 220) throw new Error("A descrição passa de 220 letras.");

    return {
      titulo: titulo,
      preco_cent: cent,
      descricao: descricao,
      imagem_alt: $("f-alt").value.trim() || null
    };
    if (temColunaFoco) dados.imagem_foco = focoAtual;
  }

  function salvar(ev) {
    if (ev) ev.preventDefault();
    var dados;
    try {
      dados = coletarFormulario();
    } catch (e) {
      definirStatus(e.message, true);
      return;
    }

    if (!temNuvem) { salvarDemo(dados); return; }
    salvarNuvem(dados);
  }

  function salvarDemo(dados) {
    var o = editando;
    o.titulo = dados.titulo;
    o.preco_cent = dados.preco_cent;
    o.descricao = dados.descricao;
    o.imagem_alt = dados.imagem_alt;
    if (typeof dados.imagem_foco === "number") o.imagem_foco = dados.imagem_foco;
    if (novaFoto) {
      var leitor = new FileReader();
      leitor.onload = function () { o.imagem_path = leitor.result; finalizarDemo(); };
      leitor.readAsDataURL(novaFoto);
      definirStatus("Salvando...");
      return;
    }
    if (fotoRemovida) o.imagem_path = null;
    finalizarDemo();
  }

  function finalizarDemo() {
    var todas = ofertasDemo().map(function (x) {
      return x.slot === editando.slot ? editando : x;
    });
    demo.gravar(todas);
    ofertas = todas;
    limparRascunho(editando.slot);
    $("dlg-editar").close();
    renderLista();
    definirStatus("");
  }

  function salvarNuvem(dados) {
    var botao = $("btn-salvar");
    botao.disabled = true;
    definirStatus("Salvando...");

    var caminhoNovo = null;
    var caminhoAntigo = editando.imagem_path;

    var etapaFoto = Promise.resolve();
    if (novaFoto) {
      caminhoNovo = "oferta-" + editando.slot + "/" + Date.now() + ".webp";
      etapaFoto = cliente.storage.from(BUCKET).upload(caminhoNovo, novaFoto, {
        contentType: "image/webp",
        upsert: false
      }).then(function (r) {
        if (r.error) throw new Error("Falha ao enviar a foto: " + r.error.message);
        dados.imagem_path = caminhoNovo;
      });
    } else if (fotoRemovida) {
      dados.imagem_path = null;
    }

    etapaFoto
      .then(function () {
        if (!editando.atualizado_em) {
          // linha ainda não existe no banco: cria
          dados.slot = editando.slot;
          return cliente.from(TABELA).upsert(dados, { onConflict: "slot" }).select();
        }
        return cliente
          .from(TABELA)
          .update(dados)
          .eq("slot", editando.slot)
          .eq("atualizado_em", editando.atualizado_em)
          .select();
      })
      .then(function (r) {
        if (!r || r.error) throw new Error((r && r.error && r.error.message) || "Falha ao gravar.");
        if (!r.data || !r.data.length) {
          throw new Error("Alguém salvou esta oferta antes de você. Recarregue a página para ver a versão atual.");
        }
        if (caminhoNovo && caminhoAntigo && caminhoAntigo !== caminhoNovo &&
            String(caminhoAntigo).indexOf("data:") !== 0) {
          cliente.storage.from(BUCKET).remove([caminhoAntigo]).catch(function () {});
        }
        limparRascunho(editando.slot);
        return carregarOfertas().then(function () {
          $("dlg-editar").close();
          definirStatus("");
        });
      })
      .catch(function (e) {
        definirStatus(e.message, true);
      })
      .then(function () {
        botao.disabled = false;
      });
  }

  function alternarAtivo(slot) {
    var o = ofertas.filter(function (x) { return x.slot === slot; })[0];
    if (!o) return;
    var novoAtivo = o.ativo === false;

    if (!temNuvem) {
      o.ativo = novoAtivo;
      demo.gravar(ofertas);
      renderLista();
      return;
    }

    cliente.from(TABELA).update({ ativo: novoAtivo }).eq("slot", slot).then(function (r) {
      if (r.error) { $("status-conexao").textContent = "Falhou: " + r.error.message; return; }
      o.ativo = novoAtivo;
      renderLista();
    });
  }

  /* ---------------- backup ---------------- */

  function baixarBackup() {
    var conteudo = JSON.stringify({
      gerado_em: new Date().toISOString(),
      ofertas: ofertas
    }, null, 2);
    var blob = new Blob([conteudo], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ofertas-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  /* ---------------- autenticação ---------------- */

  function entrar(email, senha) {
    var botao = $("btn-entrar");
    var erro = $("login-erro");
    erro.hidden = true;
    botao.disabled = true;
    botao.textContent = "Entrando...";

    cliente.auth.signInWithPassword({ email: email, password: senha })
      .then(function (r) {
        if (r.error) throw new Error("E-mail ou senha inválidos.");
        var usuario = r.data.user;

        return cliente.from("admins").select("user_id").eq("user_id", usuario.id).maybeSingle()
          .then(function (adm) {
            if (adm.error) throw new Error("Falha ao verificar a permissão: " + adm.error.message);
            if (!adm.data) {
              return cliente.auth.signOut().then(function () {
                throw new Error("Esta conta não tem permissão para editar as ofertas.");
              });
            }
            mostrarLista();
            return carregarOfertas();
          });
      })
      .catch(function (e) {
        erro.textContent = e.message;
        erro.hidden = false;
      })
      .then(function () {
        botao.disabled = false;
        botao.textContent = "Entrar";
      });
  }

  function abrirTrocaSenha() {
    $("s-nova").value = "";
    $("s-confirma").value = "";
    $("senha-status").textContent = "";
    $("senha-status").className = "status";
    $("dlg-senha").showModal();
  }

  function trocarSenha(ev) {
    if (ev) ev.preventDefault();
    var nova = $("s-nova").value;
    var confirma = $("s-confirma").value;
    var aviso = $("senha-status");

    aviso.className = "status";
    if (nova.length < 10) {
      aviso.textContent = "A senha precisa ter pelo menos 10 caracteres.";
      aviso.className = "status erro-texto";
      return;
    }
    if (nova !== confirma) {
      aviso.textContent = "As duas senhas não são iguais.";
      aviso.className = "status erro-texto";
      return;
    }
    if (!temNuvem) {
      aviso.textContent = "Sem Supabase configurado não há senha para trocar.";
      aviso.className = "status erro-texto";
      return;
    }

    var botao = $("btn-salvar-senha");
    botao.disabled = true;
    aviso.textContent = "Salvando...";

    cliente.auth.updateUser({ password: nova }).then(function (r) {
      botao.disabled = false;
      if (r.error) {
        aviso.textContent = "Falhou: " + r.error.message;
        aviso.className = "status erro-texto";
        return;
      }
      aviso.textContent = "Senha alterada.";
      setTimeout(function () { $("dlg-senha").close(); }, 900);
    });
  }

  function sair() {
    if (!temNuvem) { mostrarLogin(); return; }
    cliente.auth.signOut().then(function () { mostrarLogin(); });
  }

  /* ---------------- inicialização ---------------- */

  function iniciar() {
    if (!temNuvem) {
      $("aviso-demo").hidden = false;
      mostrarLista();
      carregarOfertas();
    } else {
      cliente = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);

      cliente.auth.getSession().then(function (r) {
        if (r.data && r.data.session) {
          mostrarLista();
          carregarOfertas();
        } else {
          mostrarLogin();
        }
      });
    }

    // login
    $("form-login").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = $("login-email").value.trim();
      var senha = $("login-senha").value;
      if (!email || !senha) {
        $("login-erro").textContent = "Preencha e-mail e senha.";
        $("login-erro").hidden = false;
        return;
      }
      if (!temNuvem) {
        $("login-erro").textContent = "Sem Supabase configurado, o painel abre em modo demonstração.";
        $("login-erro").hidden = false;
        return;
      }
      entrar(email, senha);
    });

    // lista
    $("lista-ofertas").addEventListener("click", function (ev) {
      var botao = ev.target.closest("button[data-acao]");
      if (!botao) return;
      var slot = parseInt(botao.getAttribute("data-slot"), 10);
      if (botao.getAttribute("data-acao") === "editar") abrirEdicao(slot);
      else alternarAtivo(slot);
    });

    // edição
    $("btn-sair").addEventListener("click", sair);
    $("btn-senha").addEventListener("click", abrirTrocaSenha);
    $("btn-fechar-senha").addEventListener("click", function () { $("dlg-senha").close(); });
    $("btn-cancelar-senha").addEventListener("click", function () { $("dlg-senha").close(); });
    $("form-senha").addEventListener("submit", trocarSenha);
    $("btn-backup").addEventListener("click", baixarBackup);
    $("btn-fechar").addEventListener("click", function () { $("dlg-editar").close(); });
    $("btn-cancelar").addEventListener("click", function () {
      if (editando) limparRascunho(editando.slot);
      $("dlg-editar").close();
    });
    $("form-oferta").addEventListener("submit", salvar);

    ["f-titulo", "f-preco", "f-descricao", "f-alt"].forEach(function (id) {
      $(id).addEventListener("input", function () {
        contarCaracteres();
        atualizarPrevia();
        salvarRascunho();
      });
    });

    // enquadramento
    var opcoesFoco = document.querySelectorAll(".foco-opcao");
    for (var f = 0; f < opcoesFoco.length; f++) {
      opcoesFoco[f].addEventListener("click", function () {
        marcarFoco(this.getAttribute("data-foco"));
        salvarRascunho();
      });
    }

    // foto
    $("btn-escolher").addEventListener("click", function () { $("f-foto").click(); });
    $("f-foto").addEventListener("change", function (ev) { receberArquivo(ev.target.files[0]); });

    $("btn-remover-foto").addEventListener("click", function () {
      novaFoto = null;
      fotoRemovida = true;
      $("foto-atual").hidden = true;
      $("btn-remover-foto").hidden = true;
      atualizarPrevia();
      definirStatus("A foto será removida ao salvar.");
    });

    var area = $("area-foto");
    ["dragenter", "dragover"].forEach(function (evento) {
      area.addEventListener(evento, function (ev) {
        ev.preventDefault();
        area.classList.add("arrastando");
      });
    });
    ["dragleave", "drop"].forEach(function (evento) {
      area.addEventListener(evento, function (ev) {
        ev.preventDefault();
        area.classList.remove("arrastando");
      });
    });
    area.addEventListener("drop", function (ev) {
      if (ev.dataTransfer && ev.dataTransfer.files.length) receberArquivo(ev.dataTransfer.files[0]);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
