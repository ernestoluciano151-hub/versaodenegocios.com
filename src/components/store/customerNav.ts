import {
  Bell, CirclePlay, ClipboardList, CreditCard, Heart, HelpCircle, LayoutDashboard, MapPin, ShoppingBag, Star, Store, User, Users, type LucideIcon,
} from 'lucide-react'

export interface CustomerNavItem {
  href: string
  label: string
  icon: LucideIcon
  exact?: boolean
}

/** Menu da conta, igual no computador e no telemóvel. */
export const CUSTOMER_NAV: CustomerNavItem[] = [
  { href: '/conta', label: 'Resumo', icon: LayoutDashboard, exact: true },
  { href: '/conta/pedidos', label: 'Encomendas', icon: ShoppingBag },
  { href: '/membros', label: 'Área de membros', icon: CirclePlay },
  { href: '/conta/favoritos', label: 'Favoritos', icon: Heart },
  { href: '/conta/enderecos', label: 'Endereços', icon: MapPin },
  { href: '/conta/pagamentos', label: 'Pagamentos', icon: CreditCard },
  { href: '/conta/encomendas-personalizadas', label: 'Pedidos especiais', icon: ClipboardList },
  { href: '/conta/fidelizacao', label: 'Pontos', icon: Star },
  { href: '/conta/afiliado', label: 'Afiliado', icon: Users },
  { href: '/conta/loja', label: 'A minha loja', icon: Store },
  { href: '/conta/notificacoes', label: 'Notificações', icon: Bell },
  { href: '/conta/perfil', label: 'Perfil', icon: User },
  { href: '/conta/suporte', label: 'Ajuda', icon: HelpCircle },
]
