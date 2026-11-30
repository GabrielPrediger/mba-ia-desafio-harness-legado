// Erro nomeado para falhas de classificação/sugestão de IA. Regra própria (ver
// AGENTS.md / README, "Gates"): em api/src/integrations/ é proibido `throw new
// Error(...)` direto — sempre uma classe nomeada, para quem chama (o worker)
// conseguir distinguir "a IA falhou" de "tem um bug/erro de infra aqui".
export class TriageError extends Error {}
