import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

// Idempotente de propósito (ver AGENTS.md / README → Problemas comuns): o
// comando de subida pode rodar várias vezes na mesma cópia sem derrubar
// antes, e a seed não pode quebrar nem duplicar dado numa segunda chamada.
async function upsertUser(data: { name: string; email: string; password: string; role: 'admin' | 'agent' | 'customer' }) {
  return prisma.user.upsert({
    where: { email: data.email },
    update: {},
    create: {
      name: data.name,
      email: data.email,
      passwordHash: await bcrypt.hash(data.password, 10),
      role: data.role,
    },
  })
}

async function main() {
  const admin = await upsertUser({ name: 'Admin', email: 'admin@balcao.dev', password: 'Admin@123', role: 'admin' })
  const agent = await upsertUser({ name: 'Ana Atendente', email: 'agente@balcao.dev', password: 'Agente@123', role: 'agent' })
  const customer = await upsertUser({ name: 'Carlos Cliente', email: 'cliente@balcao.dev', password: 'Cliente@123', role: 'customer' })

  const jaTemChamados = await prisma.ticket.findFirst({ where: { customerId: customer.id } })
  if (!jaTemChamados) {
    await prisma.ticket.create({
      data: {
        title: 'Não consigo emitir a segunda via do boleto',
        description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
        customerId: customer.id,
      },
    })

    await prisma.ticket.create({
      data: {
        title: 'Erro ao salvar o perfil',
        description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
        status: 'in_progress',
        category: 'technical',
        priority: 'medium',
        triageStatus: 'done',
        customerId: customer.id,
        assigneeId: agent.id,
        replies: {
          create: [{ authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' }],
        },
      },
    })

    await prisma.ticket.create({
      data: {
        title: 'Dúvida sobre troca de senha',
        description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
        status: 'resolved',
        category: 'account',
        priority: 'low',
        triageStatus: 'done',
        customerId: customer.id,
        assigneeId: agent.id,
        replies: {
          create: [
            { authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
            { authorId: customer.id, body: 'Obrigado!' },
          ],
        },
      },
    })
  }

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
