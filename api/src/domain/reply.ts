// Formato de uma resposta já com o autor (join feito no repository). Fica em
// domain/ (não em repositories/) para que http/ possa usá-lo sem violar a G4
// (http/ não pode importar nada de repositories/, nem como tipo).
export type ReplyWithAuthor = {
  id: string
  ticketId: string
  authorId: string
  body: string
  createdAt: Date
  author: { id: string; name: string; role: string }
}
