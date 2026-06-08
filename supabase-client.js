function getConfig() {
  const cfg = window.MT1640_CONFIG || {};
  const missing = !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY ||
    cfg.SUPABASE_URL.includes("PEGAR_AQUI") || cfg.SUPABASE_ANON_KEY.includes("PEGAR_AQUI");
  return { cfg, missing };
}

const { cfg: MT_CONFIG, missing: CONFIG_MISSING } = getConfig();
const db = CONFIG_MISSING ? null : window.supabase.createClient(MT_CONFIG.SUPABASE_URL, MT_CONFIG.SUPABASE_ANON_KEY);
