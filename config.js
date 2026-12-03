/* Configuração pública do Supabase.
   Fica na RAIZ do site de propósito: dentro de /src/ ele herdaria o cache de
   1 hora e uma chave editada demoraria a valer.
   Usada pelo site (leitura das ofertas) e pelo painel /admin (login e escrita).
   A chave aqui é a PUBLICÁVEL (anon / sb_publishable_). Ela é pública de propósito:
   quem decide o que ela pode fazer é a RLS no banco.
   NUNCA coloque a service_role / sb_secret_ neste arquivo.

   Enquanto estiver vazio, o site usa os cards do próprio HTML e o painel entra
   em modo demonstração (não salva nada). */

window.FARMA_CONFIG = {
  SUPABASE_URL: "https://zjtmllsdipamgnugvjpt.supabase.co",
  SUPABASE_KEY: "sb_publishable_-woRsG6OKyGEb5Jq0bV1nw_P3bBw9lx",
  TABELA: "ofertas",
  BUCKET: "ofertas"
};
