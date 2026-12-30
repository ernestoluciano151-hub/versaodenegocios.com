import { Resend } from 'resend'
import { prisma } from '@/lib/prisma'
import { logError } from '@/lib/logger'
import { formatCurrency } from '@/lib/utils'

const SINGLETON_ID = 'singleton'
const APP_NAME = 'VN Commerce'
const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://vncomerce.com'
// Logo de reserva (marca da VN Commerce em PNG, compatível com clientes de
// email que não renderizam SVG, como o Outlook de ambiente de trabalho) —
// usado sempre que o admin não tiver carregado um logo próprio em
// Configurações → Geral.
const DEFAULT_LOGO_URL = `${SITE_URL}/icons/icon-192x192.png`

/**
 * Resolve a configuração de email a partir da BD (Configurações → Email,
 * gerido pelo admin) com fallback para as variáveis de ambiente
 * RESEND_API_KEY / EMAIL_FROM. Antes desta correcção, este ficheiro lia
 * SEMPRE das variáveis de ambiente e ignorava por completo o que o admin
 * configurava no painel — exactamente o mesmo tipo de bug já corrigido
 * noutras áreas (Analytics, Métodos de Pagamento): a configuração existia
 * na UI mas nunca chegava a ser usada.
 */
async function resolveEmailConfig(): Promise<{ apiKey: string; from: string; supportEmail?: string; logoUrl: string }> {
  const [settings, store] = await Promise.all([
    prisma.emailSettings.findUnique({ where: { id: SINGLETON_ID } }).catch(() => null),
    prisma.storeSettings.findUnique({ where: { id: SINGLETON_ID }, select: { logo: true } }).catch(() => null),
  ])

  const apiKey = settings?.apiKey || process.env.RESEND_API_KEY || ''
  const fromEmail = settings?.fromEmail || process.env.EMAIL_FROM || 'noreply@vncomerce.com'
  const fromName = settings?.fromName || APP_NAME
  const logoUrl = store?.logo || DEFAULT_LOGO_URL

  return { apiKey, from: `${fromName} <${fromEmail}>`, supportEmail: settings?.supportEmail ?? undefined, logoUrl }
}

/**
 * Moldura HTML partilhada por todos os emails transaccionais. Antes, os
 * emails de pedido (confirmação, envio, actualização de estado) usavam HTML
 * "cru" — <h1> sem estilo, <table border="1" cellpadding="8">, sem rodapé —
 * enquanto o email de recuperação de palavra-passe já usava um template com
 * CSS inline, botão estilizado e rodapé de marca. Essa diferença de aspecto
 * é exactamente o tipo de sinal que os filtros de conteúdo do Gmail/Outlook
 * usam para pontuar mensagens como suspeitas: HTML antigo e sem marca "cheira"
 * a spam, um template consistente e bem formatado "cheira" a transaccional
 * legítimo. Uniformizar todos os templates com esta moldura ajuda a
 * consistência de entrega — mas a verificação de domínio (SPF/DKIM/DMARC) no
 * Resend continua a ser o factor mais determinante.
 *
 * O logo aparece no fim do email, como assinatura, por baixo do corpo da
 * mensagem — não no topo. (O avatar circular com a letra "V" que aparece
 * junto ao nome do remetente na caixa de entrada é gerado pelo próprio
 * Gmail/Outlook a partir da inicial do nome — não faz parte deste HTML e
 * não pode ser alterado por aqui; exigiria configurar BIMI, ver nota no
 * ficheiro de auditoria.)
 */
function wrapEmail(bodyHtml: string, logoUrl: string): string {
  return `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#111">
      ${bodyHtml}
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0"/>
      <div style="text-align:center;padding:4px 0 12px">
        <img src="${logoUrl}" alt="${APP_NAME}" width="48" height="48" style="width:48px;height:48px;border-radius:10px;display:inline-block"/>
        <div style="font-weight:700;font-size:14px;color:#111;margin-top:6px">${APP_NAME}</div>
      </div>
      <p style="color:#999;font-size:12px;text-align:center">${APP_NAME}, produtos electrónicos em Angola</p>
    </div>
  `
}

/** O nome, a mensagem e outros textos vêm de quem preenche o formulário: nunca entram no email como HTML. */
function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

interface SendPayload {
  to: string | string[]
  subject: string
  html: string
  replyTo?: string
}

/**
 * Envio central de email. Antes, cada chamador ignorava o campo `error` que
 * a Resend devolve (a SDK NÃO lança excepção em falhas da API — chave
 * inválida, domínio não verificado, etc. — devolve { data: null, error }).
 * Como nenhum código verificava esse campo, todos os blocos try/catch
 * existentes nunca detectavam a falha: os emails simplesmente não saíam,
 * sem qualquer erro visível. Agora verificamos sempre `error`, registamos
 * com logError (visível nos logs da Vercel) e lançamos excepção real, para
 * que o try/catch dos chamadores passe a funcionar como esperado.
 */
async function sendEmail(payload: SendPayload): Promise<void> {
  const { apiKey, from } = await resolveEmailConfig()

  if (!apiKey) {
    const err = new Error('Serviço de email não configurado: falta a API Key da Resend (Configurações → Email ou variável RESEND_API_KEY).')
    logError(err, 'email:no-api-key')
    throw err
  }

  const resend = new Resend(apiKey)
  // Enviar sempre também uma versão em texto simples — emails só-HTML (sem
  // alternativa "text/plain") são um sinal comum usado pelos filtros de
  // spam do Gmail/Outlook para penalizar a pontuação da mensagem.
  const text = payload.html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
  const { error } = await resend.emails.send({ from, ...payload, text })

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
  items: Array<{ name: string; quantity: number; price: number }>
  /** Só na transferência: contas para onde o cliente deve transferir. */
  bankAccounts?: Array<{ bankName: string; accountHolder: string; iban: string | null; accountNumber: string | null }>
}) {
  const { supportEmail, logoUrl } = await resolveEmailConfig()
  const itemsHtml = order.items
    .map(i => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #eee">${esc(i.name)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${i.quantity}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${formatCurrency(i.price)}</td>
      </tr>`)
    .join('')

  const bankHtml = order.bankAccounts?.length
    ? `
      <h3 style="color:#111;margin-bottom:4px">Falta fazer a transferência</h3>
      <p>Transfira o total para uma destas contas e escreva <strong>#${order.id.slice(-8).toUpperCase()}</strong> na descrição. Depois envie-nos o comprovativo pelo WhatsApp.</p>
      ${order.bankAccounts
        .map((b) => `
          <p style="border:1px solid #eee;border-radius:12px;padding:12px;margin:8px 0">
            <strong>${esc(b.bankName)}</strong><br/>
            Titular: ${esc(b.accountHolder)}
            ${b.iban ? `<br/>IBAN: ${esc(b.iban)}` : ''}
            ${b.accountNumber ? `<br/>Conta: ${esc(b.accountNumber)}` : ''}
          </p>`)
        .join('')}`
    : ''

  return sendEmail({
    to,
    replyTo: supportEmail,
    subject: `Pedido #${order.id.slice(-8).toUpperCase()} recebido | ${APP_NAME}`,
    html: wrapEmail(`
      <h2 style="color:#111">Obrigado, ${esc(order.customerName)}!</h2>
      <p>O seu pedido <strong>#${order.id.slice(-8).toUpperCase()}</strong> foi recebido e está a ser processado.</p>
      <table style="border-collapse:collapse;width:100%;margin:16px 0">
        <thead>
          <tr>
            <th style="text-align:left;padding:8px;border-bottom:2px solid #111;font-size:12px;color:#666">Produto</th>
            <th style="text-align:center;padding:8px;border-bottom:2px solid #111;font-size:12px;color:#666">Qtd</th>
            <th style="text-align:right;padding:8px;border-bottom:2px solid #111;font-size:12px;color:#666">Preço</th>
          </tr>
        </thead>
        <tbody>${itemsHtml}</tbody>
      </table>
      <p style="text-align:right;font-size:16px"><strong>Total: ${formatCurrency(order.total)}</strong></p>
      ${bankHtml || '<p>Vamos entrar em contacto consigo para confirmar o pedido e combinar a entrega.</p>'}
    `, logoUrl),
  })
}

export async function sendOrderStatusUpdate(to: string, data: {
  customerName: string
  orderId: string
  status: string
  message: string
}) {
  const { supportEmail, logoUrl } = await resolveEmailConfig()
  return sendEmail({
    to,
    replyTo: supportEmail,
    subject: `Actualização do pedido #${data.orderId.slice(-8).toUpperCase()} | ${APP_NAME}`,
    html: wrapEmail(`
      <h2 style="color:#111">Olá, ${esc(data.customerName)}!</h2>
      <p>${esc(data.message)}</p>
      <p>Estado actual: <strong>${esc(data.status)}</strong></p>
    `, logoUrl),
  })
}

export async function sendCartAbandonmentEmail(to: string, data: {
  customerName: string
  cartItems: Array<{ name: string; price: number }>
  recoverUrl: string
}) {
  const { logoUrl } = await resolveEmailConfig()
  const itemsHtml = data.cartItems.map(i => `<li style="margin-bottom:4px">${esc(i.name)}: ${formatCurrency(i.price)}</li>`).join('')

  return sendEmail({
    to,
    subject: `Esqueceu-se de algo? | ${APP_NAME}`,
    html: wrapEmail(`
      <h2 style="color:#111">Olá, ${esc(data.customerName)}!</h2>
      <p>Deixou alguns artigos no carrinho:</p>
      <ul style="padding-left:20px">${itemsHtml}</ul>
      <a href="${data.recoverUrl}"
        style="display:inline-block;background:#fe6801;color:#111827;padding:12px 28px;border-radius:999px;text-decoration:none;font-weight:600;margin:16px 0">
        Completar compra
      </a>
    `, logoUrl),
  })
}

export async function sendContactEmail(to: string, data: {
  name: string
  email: string
  subject?: string
  message: string
}) {
  const { logoUrl } = await resolveEmailConfig()
  return sendEmail({
    to,
    replyTo: data.email,
    subject: `[Contacto] ${data.subject?.trim() || 'Nova mensagem'} de ${data.name}`,
    html: wrapEmail(`
      <h2 style="color:#111">Nova mensagem de contacto</h2>
      <p><strong>Nome:</strong> ${esc(data.name)}</p>
      <p><strong>Email:</strong> ${esc(data.email)}</p>
      ${data.subject ? `<p><strong>Assunto:</strong> ${esc(data.subject)}</p>` : ''}
      <hr style="border:none;border-top:1px solid #eee;margin:16px 0"/>
      <p>${esc(data.message).replace(/\n/g, '<br/>')}</p>
    `, logoUrl),
  })
}

export async function sendOrderShippedEmail(to: string, data: {
  customerName: string
  orderId: string
  trackingNumber?: string
}) {
  const { supportEmail, logoUrl } = await resolveEmailConfig()
  return sendEmail({
    to,
    replyTo: supportEmail,
    subject: `Pedido #${data.orderId.slice(-8).toUpperCase()} enviado | ${APP_NAME}`,
    html: wrapEmail(`
      <h2 style="color:#111">O seu pedido foi enviado! 🚚</h2>
      <p>Olá, ${esc(data.customerName)}!</p>
      <p>O seu pedido <strong>#${data.orderId.slice(-8).toUpperCase()}</strong> foi despachado.</p>
      ${data.trackingNumber ? `<p>Número de rastreio: <strong>${esc(data.trackingNumber)}</strong></p>` : ''}
      <p>Vamos ligar-lhe para combinar a entrega.</p>
      <p>Obrigado pela sua compra!</p>
    `, logoUrl),
  })
}

export async function sendAdminNewOrder(data: {
  orderId: string
  customerName: string
  total: number
}) {
  const settings = await prisma.emailSettings.findUnique({ where: { id: SINGLETON_ID } }).catch(() => null)
  const adminEmail = settings?.salesEmail || process.env.ADMIN_EMAIL || settings?.fromEmail || process.env.EMAIL_FROM || 'noreply@vncomerce.com'
  const { logoUrl } = await resolveEmailConfig()

  return sendEmail({
    to: adminEmail,
    subject: `Novo pedido #${data.orderId.slice(-8).toUpperCase()}: ${formatCurrency(data.total)}`,
    html: wrapEmail(`
      <h2 style="color:#111">Novo pedido recebido!</h2>
      <p>Cliente: <strong>${esc(data.customerName)}</strong></p>
      <p>Total: <strong>${formatCurrency(data.total)}</strong></p>
    `, logoUrl),
  })
}

export async function sendPasswordResetEmail(to: string, data: {
  customerName: string
  resetUrl: string
}) {
  const { logoUrl } = await resolveEmailConfig()
  return sendEmail({
    to,
    subject: `Recuperação de palavra-passe | ${APP_NAME}`,
    html: wrapEmail(`
      <h2 style="color:#111">Recuperar palavra-passe</h2>
      <p>Olá, <strong>${esc(data.customerName)}</strong>!</p>
      <p>Recebemos um pedido para recuperar a palavra-passe da sua conta.</p>
      <p>Clique no botão abaixo para definir uma nova palavra-passe. O link é válido durante <strong>1 hora</strong>.</p>
      <a href="${data.resetUrl}"
        style="display:inline-block;background:#fe6801;color:#111827;padding:12px 28px;border-radius:999px;text-decoration:none;font-weight:600;margin:16px 0">
        Redefinir palavra-passe
      </a>
      <p style="color:#666;font-size:13px">Se não pediu a recuperação, pode ignorar este email.</p>
    `, logoUrl),
  })
}

const EMAIL_BUTTON = 'display:inline-block;background:#fe6801;color:#111827;padding:12px 28px;border-radius:999px;text-decoration:none;font-weight:600;margin:16px 0'

export async function sendConfirmAccountEmail(to: string, data: { confirmUrl: string }) {
  const { logoUrl } = await resolveEmailConfig()
  return sendEmail({
    to,
    subject: `Confirme a sua conta | ${APP_NAME}`,
    html: wrapEmail(`
      <h2 style="color:#111">Falta um passo</h2>
      <p>Recebemos um pedido para criar uma conta na ${APP_NAME} com este email.</p>
      <p>Carregue no botão para confirmar que o email é seu e escolher a palavra-passe. O link vale durante <strong>24 horas</strong>.</p>
      <a href="${esc(data.confirmUrl)}" style="${EMAIL_BUTTON}">Criar a minha conta</a>
      <p style="color:#666;font-size:13px">Se não foi você, ignore este email. Nenhuma conta é criada.</p>
    `, logoUrl),
  })
}

export async function sendAccountExistsEmail(to: string, data: { loginUrl: string; recoverUrl: string }) {
  const { logoUrl } = await resolveEmailConfig()
  return sendEmail({
    to,
    subject: `Já tem conta connosco | ${APP_NAME}`,
    html: wrapEmail(`
      <h2 style="color:#111">Já tem conta connosco</h2>
      <p>Alguém pediu para criar uma conta com este email, mas ele já tem uma. Pode entrar normalmente.</p>
      <a href="${esc(data.loginUrl)}" style="${EMAIL_BUTTON}">Entrar</a>
      <p>Não se lembra da palavra-passe? <a href="${esc(data.recoverUrl)}" style="color:#c2410c">Escolha uma nova</a>.</p>
      <p style="color:#666;font-size:13px">Se não foi você, ignore este email. A sua conta continua igual.</p>
    `, logoUrl),
  })
}
