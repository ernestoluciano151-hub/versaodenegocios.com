import { syncAccess } from '@/lib/courses/access'
import { logError } from '@/lib/logger'
import { notifyStoresReady } from '@/lib/stores/notices'
import { syncEarningsWithOrder } from './earnings'

/**
 * Depois de uma encomenda ser confirmada ou paga: abre os cursos e infoprodutos
 * que já estejam pagos, acerta comissões e vendas (a
 * encomenda pode ter estado cancelada) e avisa as lojas parceiras de que podem
 * preparar. Nunca lança erro: o pagamento já está registado.
 */
export async function afterOrderConfirmed(orderId: string): Promise<void> {
  await syncAccess(orderId)
  try { await syncEarningsWithOrder(orderId) } catch (err) { logError(err, 'orders:confirmed:earnings') }
  await notifyStoresReady(orderId)
}
