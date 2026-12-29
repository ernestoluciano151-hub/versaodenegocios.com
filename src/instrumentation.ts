/**
 * Corre uma vez, quando o servidor da loja arranca.
 *
 * O servidor está em UTC. Sem isto, as datas geradas no servidor aparecem
 * uma hora atrasadas e os totais "deste mês" só mudam à 01:00 de Luanda.
 * Só afecta a apresentação e os limites de dia/mês: a base de dados
 * continua a gravar e a ler em UTC.
 */
export function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    process.env.TZ = 'Africa/Luanda'
  }
}
