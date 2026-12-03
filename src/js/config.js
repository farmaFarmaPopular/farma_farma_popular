/* Configuração pública do Supabase.
   Usada pelo site (leitura das ofertas) e pelo painel /admin (login e escrita).
   A chave aqui é a PUBLICÁVEL (anon / sb_publishable_). Ela é pública de propósito:
   quem decide o que ela pode fazer é a RLS no banco.
   NUNCA coloque a service_role / sb_secret_ neste arquivo.

   Enquanto estiver vazio, o site usa os cards do próprio HTML e o painel entra
   em modo demonstração (não salva nada). */

window.FARMA_CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_KEY: "",
  TABELA: "ofertas",
  BUCKET: "ofertas"
};
