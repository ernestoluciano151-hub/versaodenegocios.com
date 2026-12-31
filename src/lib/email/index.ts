import { Resend } from 'resend'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { formatCurrency } from '@/lib/utils'
import { PAYMENT_METHOD_LABELS, type PaymentMethodType } from '@/types'
import { APP_NAME, button, card, esc, link, notice, p, renderEmail, rows, SITE_URL, steps, strong, type EmailContent } from './template'

const SINGLETON_ID = 'singleton'

/** Definições do admin (Configurações), com as variáveis de ambiente como reserva. */
async function resolveEmailConfig() {
  const where = { id: SINGLETON_ID }
  const [settings, store, social] = await Promise.all([
    prisma.emailSettings.findUnique({ where }).catch(() => null),
    prisma.storeSettings.findUnique({ where, select: { logo: true } }).catch(() => null),
    prisma.socialSettings.findUnique({ where, select: { whatsapp: true } }).catch(() => null),
  ])
  const fromEmail = settings?.fromEmail || process.env.EMAIL_FROM || 'noreply@vncomerce.com'
  return {
    apiKey: settings?.apiKey || process.env.RESEND_API_KEY || '',
    from: `${settings?.fromName || APP_NAME} <${fromEmail}>`,
    // Quem recebe os avisos de encomendas novas
    adminEmail: settings?.salesEmail || process.env.ADMIN_EMAIL || fromEmail,
    brand: {
      // PNG: há programas de email que não mostram SVG
      logoUrl: store?.logo || `${SITE_URL}/logo-vidro.png`,
      supportEmail: settings?.supportEmail || undefined,
      whatsappUrl: social?.whatsapp || 'https://wa.me/244936902736',
    },
  }
}

interface SendPayload extends EmailContent {
  /** Sem destinatário vai para a administração */
  to?: string
  subject: string
  replyTo?: string
}

const paymentLabel = (method: string) => (method === 'reference' ? 'Referência Multicaixa' : PAYMENT_METHOD_LABELS[method as PaymentMethodType] ?? method)

const orderNumber = (id: string) => `#${id.slice(-8).toUpperCase()}`

/**
 * Envio central de email. Antes, cada chamador ignorava o campo `error` que
 * a Resend devolve (a SDK NÃO lança excepção em falhas da API — chave
 * inválida, domínio não verificado, etc. — devolve { data: null, error }).
 * Como nenhum código verificava esse campo, todos os blocos try/catch
 * existentes nunca detectavam a falha: os emails simplesmente não saíam,
 * sem qualquer erro visível. Agora verificamos sempre `error`, registamos
 * com logError (visível nos registos do servidor) e lançamos excepção real, para
 * que o try/catch dos chamadores passe a funcionar como esperado.
 */
async function sendEmail({ to, subject, replyTo, ...content }: SendPayload): Promise<void> {
  const { apiKey, from, adminEmail, brand } = await resolveEmailConfig()

  if (!apiKey) {
    const err = new Error('Serviço de email não configurado: falta a API Key da Resend (Configurações → Email ou variável RESEND_API_KEY).')
    logError(err, 'email:no-api-key')
    throw err
  }

  const resend = new Resend(apiKey)
  const html = renderEmail(content, brand)
  // Enviar sempre também uma versão em texto simples — emails só-HTML (sem
  // alternativa "text/plain") são um sinal comum usado pelos filtros de
  // spam do Gmail/Outlook para penalizar a pontuação da mensagem.
  const text = html
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    // Os endereços só existem nas ligações: sem isto perdiam-se no texto
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
  const { error } = await resend.emails.send({ from, to: to || adminEmail, replyTo: replyTo ?? brand.supportEmail, subject, html, text })

  if (error) {
    const err = new Error(`Falha ao enviar email (${error.name}): ${error.message}`)
    logError(err, 'email:send-failed')
    throw err
  }
}

export async function sendOrderConfirmation(to: string, order: {
  id: string
  customerName: string
  total: number
  discount: number
  paymentMethod: string
  /** Só quem tem conta consegue abrir a encomenda no site */
  hasAccount: boolean
  items: { name: string; quantity: number; price: number; store?: string }[]
  /** Cursos e infoprodutos: na encomenda toda ou só em parte */
  digital?: 'all' | 'some'
  /** Só na transferência: contas para onde o cliente deve transferir. */
  bankAccounts?: { bankName: string; accountHolder: string; iban: string | null; accountNumber: string | null }[]
}) {
  const number = orderNumber(order.id)
  const bank = order.bankAccounts?.length
    ? p(`${strong('Falta fazer a transferência.')} Transfira o total para uma destas contas e escreva ${strong(number)} na descrição. Depois envie-nos o comprovativo pelo WhatsApp.`)
      + order.bankAccounts.map((b) => card(rows([
        { label: 'Titular', value: b.accountHolder },
        ...(b.iban ? [{ label: 'IBAN', value: b.iban }] : []),
        ...(b.accountNumber ? [{ label: 'Conta', value: b.accountNumber }] : []),
      ]), b.bankName)).join('')
    : order.digital === 'all' ? '' : p('Vamos falar consigo para confirmar a encomenda e combinar a entrega.')

  return sendEmail({
    to,
    subject: `Encomenda ${number} recebida | ${APP_NAME}`,
    badge: 'Encomenda recebida',
    title: `Obrigado, ${order.customerName}!`,
    preview: `Recebemos a sua encomenda de ${formatCurrency(order.total)}.`,
    html: p(`Recebemos a sua encomenda ${strong(number)}.`)
      + card(rows([
        ...order.items.map((i) => ({
          label: i.name, value: formatCurrency(i.price * i.quantity),
          note: [`Quantidade: ${i.quantity}`, i.store && `Vendido por ${i.store}`].filter(Boolean).join('. '),
        })),
        ...(order.discount > 0 ? [{ label: 'Desconto', value: `-${formatCurrency(order.discount)}` }] : []),
        { label: 'Pagamento', value: paymentLabel(order.paymentMethod) },
        { label: 'Total', value: formatCurrency(order.total), big: true },
      ]), 'Resumo da encomenda')
      + bank
      + (order.digital ? p(`${order.digital === 'all' ? 'O acesso abre' : 'Os cursos e infoprodutos abrem'} assim que confirmarmos o pagamento. Avisamos por email.`) : '')
      + (order.hasAccount ? button(`${SITE_URL}/conta/pedidos/${order.id}`, 'Acompanhar encomenda') : ''),
  })
}

export async function sendOrderShippedEmail(to: string, data: {
  customerName: string
  orderId: string
  hasAccount: boolean
  total: number
  items: { name: string; quantity: number }[]
  address?: { name?: string; phone?: string; street?: string; city?: string; province?: string } | null
  trackingNumber?: string
}) {
  const number = orderNumber(data.orderId)
  const { address } = data
  // Em Luanda a cidade e a província têm o mesmo nome
  const place = [...new Set([address?.street, address?.city, address?.province].filter(Boolean))].join(', ')
  return sendEmail({
    to,
    subject: `Encomenda ${number} a caminho | ${APP_NAME}`,
    badge: 'A caminho',
    title: 'A sua encomenda está a caminho!',
    preview: 'Vamos ligar-lhe para combinar a entrega.',
    html: p(`Olá, ${esc(data.customerName)}! A encomenda ${strong(number)} já saiu. Vamos ligar-lhe para combinar a entrega.`)
      + steps(['Recebida', 'Confirmada', 'A caminho', 'Entregue'], 3)
      + (address ? card(rows([
        { label: 'Quem recebe', value: address.name || data.customerName },
        ...(address.phone ? [{ label: 'Telefone', value: address.phone }] : []),
        ...(place ? [{ label: 'Morada', value: place }] : []),
        ...(data.trackingNumber ? [{ label: 'Número de rastreio', value: data.trackingNumber }] : []),
      ]), 'Dados de entrega') : '')
      + card(rows([
        ...data.items.map((i) => ({ label: i.name, value: `${i.quantity} un.` })),
        { label: 'Total', value: formatCurrency(data.total), big: true },
      ]), 'O que vai receber')
      + (data.hasAccount ? button(`${SITE_URL}/conta/pedidos/${data.orderId}`, 'Ver encomenda') : ''),
  })
}

/** Mensagem do formulário de contacto, para a equipa. */
export async function sendContactEmail(to: string, data: { name: string; email: string; subject?: string; message: string }) {
  return sendEmail({
    to,
    replyTo: data.email,
    subject: `[Contacto] ${data.subject?.trim() || 'Nova mensagem'} de ${data.name}`,
    badge: 'Contacto',
    title: 'Nova mensagem de contacto',
    preview: data.message.slice(0, 120),
    html: card(rows([
      { label: 'Nome', value: data.name },
      { label: 'Email', value: data.email },
      ...(data.subject ? [{ label: 'Assunto', value: data.subject }] : []),
    ])) + p(esc(data.message).replace(/\n/g, '<br/>')),
  })
}

/** Aviso à administração. */
export async function sendAdminNewOrder(data: { orderId: string; customerName: string; total: number }) {
  return sendEmail({
    subject: `Nova encomenda ${orderNumber(data.orderId)}: ${formatCurrency(data.total)}`,
    badge: 'Encomenda nova',
    title: 'Chegou uma encomenda',
    preview: `${data.customerName}, ${formatCurrency(data.total)}`,
    html: card(rows([
      { label: 'Encomenda', value: orderNumber(data.orderId) },
      { label: 'Cliente', value: data.customerName },
      { label: 'Total', value: formatCurrency(data.total), big: true },
    ])) + button(`${SITE_URL}/admin/pedidos/${data.orderId}`, 'Abrir encomenda'),
  })
}

export async function sendPasswordResetEmail(to: string, data: { customerName: string; resetUrl: string }) {
  return sendEmail({
    to,
    subject: `Recuperar palavra-passe | ${APP_NAME}`,
    badge: 'Segurança da conta',
    title: 'Recuperar palavra-passe',
    preview: 'O link vale durante 1 hora.',
    html: p(`Olá, ${esc(data.customerName)}! Recebemos um pedido para mudar a palavra-passe da conta ${strong(to)}.`)
      + p(`Carregue no botão para escolher uma nova. O link vale durante ${strong('1 hora')} e só funciona uma vez.`)
      + button(data.resetUrl, 'Escolher nova palavra-passe')
      + notice('Se não foi você, ignore este email. A sua palavra-passe continua igual.'),
  })
}

/** Confirma ao cliente que a palavra-passe mudou, para dar logo conta se não foi ele. */
export async function sendPasswordChangedEmail(to: string, data: { customerName: string }) {
  const when = new Date().toLocaleString('pt-AO', { timeZone: 'Africa/Luanda', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  return sendEmail({
    to,
    subject: `A sua palavra-passe foi alterada | ${APP_NAME}`,
    badge: 'Segurança da conta',
    title: 'Palavra-passe alterada com sucesso',
    preview: 'Já pode entrar com a nova palavra-passe.',
    html: p(`Olá, ${esc(data.customerName)}! A palavra-passe da sua conta foi alterada. Já pode entrar com a nova.`)
      + card(rows([{ label: 'Conta', value: to }, { label: 'Alterada em', value: `${when}, hora de Luanda` }]))
      + button(`${SITE_URL}/conta/login`, 'Entrar na conta')
      + notice(`${strong('Não foi você?')} ${link(`${SITE_URL}/conta/recuperar-password`, 'Escolha já outra palavra-passe')} e fale connosco.`),
  })
}

export async function sendConfirmAccountEmail(to: string, data: { confirmUrl: string }) {
  return sendEmail({
    to,
    subject: `Confirme a sua conta | ${APP_NAME}`,
    badge: 'Conta nova',
    title: 'Falta um passo',
    preview: 'Confirme o email e escolha a palavra-passe.',
    html: p(`Recebemos um pedido para criar uma conta na ${APP_NAME} com este email.`)
      + p(`Carregue no botão para confirmar que o email é seu e escolher a palavra-passe. O link vale durante ${strong('24 horas')}.`)
      + button(data.confirmUrl, 'Criar a minha conta')
      + notice('Se não foi você, ignore este email. Nenhuma conta é criada.'),
  })
}

export async function sendAccountExistsEmail(to: string, data: { loginUrl: string; recoverUrl: string }) {
  return sendEmail({
    to,
    subject: `Já tem conta connosco | ${APP_NAME}`,
    badge: 'A sua conta',
    title: 'Já tem conta connosco',
    preview: 'Pode entrar normalmente.',
    html: p('Alguém pediu para criar uma conta com este email, mas ele já tem uma. Pode entrar normalmente.')
      + button(data.loginUrl, 'Entrar')
      + p(`Não se lembra da palavra-passe? ${link(data.recoverUrl, 'Escolha uma nova')}.`)
      + notice('Se não foi você, ignore este email. A sua conta continua igual.'),
  })
}

export async function sendWelcomeEmail(to: string, data: { customerName: string }) {
  return sendEmail({
    to,
    subject: `Bem-vindo à ${APP_NAME}`,
    badge: 'Conta criada',
    title: `A sua conta está pronta, ${data.customerName}!`,
    preview: 'Veja o que já pode fazer com a sua conta.',
    html: p(`A conta ${strong(to)} foi criada. A partir de agora pode:`)
      + card(rows([
        { label: 'Acompanhar encomendas', value: 'Minha conta' },
        { label: 'Guardar os produtos de que gosta', value: 'Favoritos' },
        { label: 'Pedir um produto que não temos', value: 'Encomendas personalizadas' },
        { label: 'Vender os seus produtos', value: 'A minha loja' },
      ]))
      + button(`${SITE_URL}/produtos`, 'Ver produtos'),
  })
}

export async function sendSupportTicketEmail(to: string, data: { customerName: string; ticketId: string; subject: string }) {
  return sendEmail({
    to,
    subject: `Recebemos o seu pedido de ajuda | ${APP_NAME}`,
    badge: 'Apoio ao cliente',
    title: 'Recebemos o seu pedido',
    preview: data.subject,
    html: p(`Olá, ${esc(data.customerName)}! A nossa equipa vai ver o seu pedido e responder-lhe.`)
      + card(rows([{ label: 'Número', value: orderNumber(data.ticketId) }, { label: 'Assunto', value: data.subject }]))
      + button(`${SITE_URL}/conta/suporte`, 'Ver o pedido'),
  })
}

/** Avisos ao dono de uma loja parceira: resposta ao pedido, encomendas, pagamentos. */
export async function sendStoreEmail(to: string, data: { name: string; title: string; message: string; url: string; button: string }) {
  return sendEmail({
    to,
    subject: `${data.title} | ${APP_NAME}`,
    badge: 'A sua loja',
    title: data.title,
    preview: data.message,
    html: p(`Olá, ${esc(data.name)}!`) + p(esc(data.message)) + button(data.url, data.button),
  })
}

/** O pagamento está confirmado e o que comprou já se pode abrir. */
export async function sendAccessEmail(to: string, data: { name: string; items: { name: string; slug: string; course: boolean; access: string }[] }) {
  const [first] = data.items
  const single = data.items.length === 1
  return sendEmail({
    to,
    subject: `${single ? first.name : 'As suas compras'}: já pode começar | ${APP_NAME}`,
    badge: 'Acesso aberto',
    title: 'Já pode começar!',
    preview: 'O pagamento está confirmado e o acesso está aberto.',
    html: p(`Olá, ${esc(data.name)}! Confirmámos o seu pagamento. ${single ? `${strong(first.name)} já está` : 'O que comprou já está'} na sua área de membros.`)
      + card(rows(data.items.map((i) => ({ label: i.name, value: i.access, note: i.course ? 'Curso' : 'Infoproduto' }))), 'O que pode abrir')
      + button(single ? `${SITE_URL}/membros/${first.slug}` : `${SITE_URL}/membros`, single && first.course ? 'Ver a primeira aula' : 'Abrir')
      + p(`Para entrar use a conta ${strong(to)}. O acesso é só seu.`),
  })
}
