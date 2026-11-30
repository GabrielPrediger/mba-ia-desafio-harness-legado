// Cópia local dos tipos de chamado que o front precisa. Proposital: o front
// não pode importar nada de api/ (G8 — ver AGENTS.md), nem como type-only
// import, então esses union types vivem duplicados aqui. Se o contrato da API
// mudar, este arquivo precisa ser atualizado manualmente junto com ele.
export type TicketStatus = 'open' | 'in_progress' | 'resolved'
export type TicketCategory = 'billing' | 'technical' | 'account' | 'other'
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'
export type TriageStatus = 'pending' | 'done' | 'failed'
