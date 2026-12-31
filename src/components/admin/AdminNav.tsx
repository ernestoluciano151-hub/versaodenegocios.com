import Link from 'next/link'
import {
  Award, BarChart3, Building2, ClipboardList, CreditCard, FileBarChart, GraduationCap, Image as ImageIcon, Landmark, LayoutDashboard, LifeBuoy, Mail,
  Megaphone, MessageSquare, Package, Plane, Settings, ShoppingBag, ShoppingCart, Star, Store, Tag, TrendingUp, Truck, UserCheck, Users, Warehouse,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { hasPermission, isSuperRole, type PermissionKey, type PermissionMap } from '@/lib/permissions'

interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  permission?: PermissionKey
}

/** Menu do admin, igual no computador e no telemóvel. */
const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: '',
    items: [{ href: '/admin', label: 'Resumo', icon: LayoutDashboard }],
  },
  {
    title: 'Vendas',
    items: [
      { href: '/admin/pedidos', label: 'Encomendas', icon: ShoppingBag, permission: 'canManageOrders' },
      { href: '/admin/pagamentos', label: 'Pagamentos', icon: CreditCard, permission: 'canCancelPayments' },
      { href: '/admin/logistica', label: 'Entregas', icon: Truck, permission: 'canManageOrders' },
      { href: '/admin/encomendas-personalizadas', label: 'Pedidos especiais', icon: ClipboardList, permission: 'canManageOrders' },
      { href: '/admin/carrinhos', label: 'Carrinhos', icon: ShoppingCart, permission: 'canViewCustomers' },
    ],
  },
  {
    title: 'Catálogo',
    items: [
      { href: '/admin/produtos', label: 'Produtos', icon: Package, permission: 'canEditProducts' },
      { href: '/admin/cursos', label: 'Cursos e infoprodutos', icon: GraduationCap, permission: 'canEditProducts' },
      { href: '/admin/categorias', label: 'Categorias', icon: Tag, permission: 'canEditProducts' },
      { href: '/admin/stock', label: 'Stock', icon: Warehouse, permission: 'canManageInventory' },
      { href: '/admin/importacoes', label: 'Importações', icon: Plane, permission: 'canManageInventory' },
      { href: '/admin/fornecedores', label: 'Fornecedores', icon: Building2, permission: 'canManageInventory' },
    ],
  },
  {
    title: 'Clientes',
    items: [
      { href: '/admin/clientes', label: 'Clientes', icon: Users, permission: 'canViewCustomers' },
      { href: '/admin/suporte', label: 'Pedidos de ajuda', icon: LifeBuoy, permission: 'canManageOrders' },
      { href: '/admin/avaliacoes', label: 'Avaliações', icon: Star, permission: 'canManageOrders' },
      { href: '/admin/fidelizacao', label: 'Pontos', icon: Award, permission: 'canManageOrders' },
    ],
  },
  {
    title: 'Divulgação',
    items: [
      { href: '/admin/banners', label: 'Banners', icon: ImageIcon, permission: 'canEditProducts' },
      { href: '/admin/marketing', label: 'Cupões e campanhas', icon: Megaphone, permission: 'canEditProducts' },
      { href: '/admin/newsletter', label: 'Newsletter', icon: Mail, permission: 'canEditProducts' },
      { href: '/admin/afiliados', label: 'Afiliados', icon: UserCheck, permission: 'canViewFinancial' },
      { href: '/admin/notificacoes', label: 'WhatsApp', icon: MessageSquare, permission: 'canManageOrders' },
    ],
  },
  {
    title: 'Negócio',
    items: [
      { href: '/admin/lojas', label: 'Lojas parceiras', icon: Store, permission: 'canViewFinancial' },
      { href: '/admin/financeiro', label: 'Finanças', icon: TrendingUp, permission: 'canViewFinancial' },
      { href: '/admin/relatorios', label: 'Relatórios', icon: FileBarChart, permission: 'canViewFinancial' },
      { href: '/admin/analytics', label: 'Visitas e conversão', icon: BarChart3, permission: 'canViewFinancial' },
      { href: '/admin/coordenadas-bancarias', label: 'Contas bancárias', icon: Landmark, permission: 'canChangeSettings' },
      { href: '/admin/configuracoes', label: 'Configurações', icon: Settings, permission: 'canChangeSettings' },
    ],
  },
]

/** O menu é comprido: deixa sempre à vista a página em que se está. */
const showActive = (link: HTMLAnchorElement | null) => link?.scrollIntoView({ block: 'nearest' })

interface Props {
  role: string
  permissions: PermissionMap
  pathname: string
  /** Só ícones, com o menu recolhido */
  collapsed?: boolean
}

export function AdminNav({ role, permissions, pathname, collapsed }: Props) {
  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || isSuperRole(role) || hasPermission(permissions, item.permission)),
  })).filter((group) => group.items.length > 0)

  return (
    <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Administração">
      {groups.map((group) => (
        <div key={group.title} className="mb-3">
          {group.title &&
            (collapsed ? (
              <div className="mx-2 mb-3 border-t border-vn-border" />
            ) : (
              <p className="px-3 pb-1 pt-2 text-xs font-semibold text-vn-muted">{group.title}</p>
            ))}
          <ul className="space-y-0.5">
            {group.items.map(({ href, label, icon: Icon }) => {
              const active = href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`)
              return (
                <li key={href}>
                  <Link
                    href={href}
                    ref={active ? showActive : undefined}
                    aria-current={active ? 'page' : undefined}
                    title={collapsed ? label : undefined}
                    className={cn(
                      'flex items-center gap-3 rounded-full px-3 py-2 text-sm font-semibold',
                      active ? 'bg-orange-500 text-vn-ink' : 'text-vn-text hover:bg-vn-hover'
                    )}
                  >
                    <Icon className={cn('w-5 h-5 flex-shrink-0', !active && 'text-vn-muted')} aria-hidden />
                    {collapsed ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
