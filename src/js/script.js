/* CONFIGURAÇÃO ANTES DE PUBLICAR
   1) O número do WhatsApp (WHATSAPP) já está preenchido com o número
      oficial da farmácia, com código do país e DDD, somente números.
   2) Os botões do site já apontam direto para o WhatsApp (wa.me).
      Este script só cuida dos botões que ainda não tiverem um link
      pronto, aplicando a mensagem automática de cada oferta.
   3) Não publique enquanto houver campos entre colchetes.
*/
const WHATSAPP = "554884558413"; // +55 48 8455-8413
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

document.querySelectorAll(".js-whatsapp").forEach((link) => {
  const jaTemLink = (link.getAttribute("href") || "").startsWith("https://wa.me/");
  if (jaTemLink) return; // link já configurado no HTML: deixa o navegador abrir normalmente
  link.addEventListener("click", (event) => {
    event.preventDefault();
    if (!WHATSAPP) {
      document.getElementById("contato")?.scrollIntoView({ behavior: "smooth" });
      alert("O WhatsApp ainda precisa ser configurado com o número oficial da farmácia antes da publicação.");
      return;
    }
    const product = link.dataset.product;
    const message = product
      ? `Olá! Gostaria de consultar a oferta: ${product}.`
      : "Olá! Vim pelo site e gostaria de informações, por favor.";
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  });
});
