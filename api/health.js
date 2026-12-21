// Deep health check used by Helm. Reports whether the AI keys are configured; never returns their values.
module.exports = function handler(req, res) {
  const checks = {
    groqKey: !!process.env.GROQ_API_KEY,
    openrouterKey: !!process.env.OPENROUTER_API_KEY
  };
  // Healthy if at least one provider is usable.
  const ok = checks.groqKey || checks.openrouterKey;
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok, checks: { aiProviderConfigured: ok } });
};
