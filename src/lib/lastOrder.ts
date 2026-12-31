// Resumo da última encomenda, guardado só no separador do cliente, para a página
// de confirmação funcionar também para quem compra sem conta.
const KEY = 'vn-ultima-encomenda'

export interface LastOrder {
  id: string
  total: number
  email: string
  paymentMethod: string
  /** Tem cursos ou infoprodutos: só isso, ou também coisas para entregar */
  digital?: 'all' | 'some'
}

export function saveLastOrder(order: LastOrder) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(order))
  } catch {
    // sem armazenamento: a página de confirmação mostra o texto geral
  }
}

export function readLastOrder(id: string | null): LastOrder | null {
  try {
    const order = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as LastOrder | null
    return order && order.id === id ? order : null
  } catch {
    return null
  }
}
