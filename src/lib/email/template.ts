/**
 * Aspecto dos emails da loja. Só HTML com estilos na própria etiqueta, que é o
 * que os programas de email entendem; o modo escuro vem na folha do topo e os
 * programas que não a lêem mostram o modo claro.
 */
export const APP_NAME = 'VN Commerce'
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'

/** O nome, a mensagem e outros textos vêm de quem preenche o formulário: nunca entram no email como HTML. */
export function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export const p = (html: string) => `<p class="t2" style="margin:0 0 20px;font-size:16px;line-height:25px;color:#475569">${html}</p>`
export const strong = (value: string) => `<strong class="t1" style="color:#0f172a">${esc(value)}</strong>`
export const link = (href: string, text: string) => `<a class="a" href="${esc(href)}" style="color:#c2410c;font-weight:600">${esc(text)}</a>`

const BUTTON = 'display:inline-block;padding:14px 28px;border-radius:999px;font-size:15px;line-height:20px;font-weight:700;text-decoration:none'
export const button = (href: string, text: string) =>
  `<p style="margin:4px 0 24px"><a href="${esc(href)}" style="${BUTTON};background:#fe6801;color:#111827">${esc(text)}</a></p>`

/** Cartão com título opcional. `html` já tem de vir seguro. */
export const card = (html: string, title = '') => `
  <table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border:1px solid #e2e8f0;border-radius:16px;background:#f8fafc;border-collapse:separate">
    ${title ? `<tr><td class="line t1" style="padding:14px 20px;border-bottom:1px solid #e2e8f0;font-size:15px;font-weight:700;color:#0f172a">${esc(title)}</td></tr>` : ''}
    <tr><td style="padding:16px 20px">${html}</td></tr>
  </table>`

/** Linhas "etiqueta, valor" separadas por um traço fino. */
export const rows = (list: { label: string; value: string; note?: string; big?: boolean }[]) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${list.map((r, i) => {
      const line = i > 0 ? 'border-top:1px solid #e2e8f0;' : ''
      return `<tr>
        <td class="line t2" style="${line}padding:10px 12px 10px 0;font-size:14px;line-height:20px;color:#475569;vertical-align:top">${esc(r.label)}${r.note ? `<br/><span style="font-size:13px">${esc(r.note)}</span>` : ''}</td>
        <td class="line t1" align="right" style="${line}padding:10px 0;font-size:${r.big ? 18 : 14}px;line-height:20px;font-weight:700;color:#0f172a;vertical-align:top">${esc(r.value)}</td>
      </tr>`
    }).join('')}
  </table>`

/** Aviso de segurança, em destaque. */
export const notice = (html: string) => `
  <table role="presentation" class="warn" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border:1px solid #fdba74;border-radius:16px;background:#fff7ed;border-collapse:separate">
    <tr><td class="t2" style="padding:14px 20px;font-size:14px;line-height:22px;color:#475569">${html}</td></tr>
  </table>`

/** Passos de uma encomenda. `current` é o número de passos já feitos. */
export const steps = (labels: string[], current: number) => card(`
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    ${labels.map((label, i) => {
      const done = i < current
      return `<td align="center" width="${Math.floor(100 / labels.length)}%" style="vertical-align:top">
        <div class="${done ? '' : 'off'}" style="width:32px;height:32px;line-height:32px;border-radius:999px;font-size:14px;font-weight:700;${done ? 'background:#fe6801;color:#111827' : 'background:#e2e8f0;color:#475569'}">${i + 1}</div>
        <div class="${done ? 't1' : 't2'}" style="margin-top:8px;font-size:13px;line-height:18px;color:${done ? '#0f172a' : '#475569'};font-weight:${i === current - 1 ? 700 : 400}">${esc(label)}</div>
      </td>`
    }).join('')}
  </tr></table>`)

export interface EmailContent {
  /** Etiqueta curta no topo, por exemplo "Encomenda recebida" */
  badge: string
  title: string
  /** Frase que aparece na caixa de entrada, a seguir ao assunto */
  preview: string
  html: string
}

export interface EmailBrand { logoUrl: string; supportEmail?: string; whatsappUrl: string }

const DARK = `
  .bg{background:#0c1322!important}.box{background:#141b2b!important;border-color:#fe6801 #2a3347 #2a3347!important}
  .card{background:#1b2436!important;border-color:#2a3347!important}.line{border-color:#2a3347!important}
  .warn{background:#2b1f1a!important;border-color:#7c3a12!important}
  .t1{color:#f8fafc!important}.t2{color:#b6c2d4!important}.a{color:#fdba74!important}
  .badge{background:#3a2418!important;color:#fdba74!important}.off{background:#2a3347!important;color:#b6c2d4!important}`

export function renderEmail({ badge, title, preview, html }: EmailContent, { logoUrl, supportEmail, whatsappUrl }: EmailBrand): string {
  const font = "font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif"
  return `<!DOCTYPE html>
<html lang="pt-AO"><head>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="color-scheme" content="light dark"/><meta name="supported-color-schemes" content="light dark"/>
<title>${esc(title)}</title>
<style>@media (prefers-color-scheme:dark){${DARK}}@media (max-width:480px){.pad{padding-left:20px!important;padding-right:20px!important}.badge{padding:5px 10px!important;font-size:11px!important}}</style>
</head>
<body class="bg" style="margin:0;padding:0;background:#f9f9ff;${font}">
<div style="display:none;max-height:0;overflow:hidden">${esc(preview)}</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" style="background:#f9f9ff"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" class="box" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-top:4px solid #fe6801;border-radius:20px;border-collapse:separate;${font}">
    <tr><td class="pad" style="padding:24px 32px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td class="line" style="padding-bottom:20px;border-bottom:1px solid #e2e8f0;white-space:nowrap">
          <img src="${esc(logoUrl)}" alt="" width="36" height="36" style="width:36px;height:36px;border-radius:10px;vertical-align:middle"/>
          <span class="t1" style="margin-left:8px;font-size:17px;font-weight:800;color:#0f172a;vertical-align:middle">${APP_NAME}</span>
        </td>
        <td class="line" align="right" style="padding-bottom:20px;border-bottom:1px solid #e2e8f0;white-space:nowrap">
          <span class="badge" style="display:inline-block;padding:6px 14px;border-radius:999px;background:#ffedd5;color:#9a3412;font-size:12px;line-height:16px;font-weight:700">${esc(badge)}</span>
        </td>
      </tr></table>
    </td></tr>
    <tr><td class="pad" style="padding:28px 32px 8px">
      <h1 class="t1" style="margin:0 0 12px;font-size:25px;line-height:32px;font-weight:800;color:#0f172a">${esc(title)}</h1>
      ${html}
    </td></tr>
    <tr><td class="pad line t2" align="center" style="padding:20px 32px 24px;border-top:1px solid #e2e8f0;font-size:13px;line-height:21px;color:#475569">
      Precisa de ajuda? Fale connosco pelo ${link(whatsappUrl, 'WhatsApp')}${supportEmail ? ` ou escreva para ${link(`mailto:${supportEmail}`, supportEmail)}` : ''}.<br/>
      ${APP_NAME}, ${link(SITE_URL, 'vncomerce.com')}, Luanda, Angola
    </td></tr>
  </table>
</td></tr></table>
</body></html>`
}
