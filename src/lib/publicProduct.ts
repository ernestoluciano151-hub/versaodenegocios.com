// Campos internos do produto que nunca podem sair para o público: preço de
// compra, fornecedor, importação, localização e números de série.
export const PRIVATE_PRODUCT_FIELDS = {
  purchasePrice: true,
  supplierId: true,
  supplierInvoice: true,
  orderReference: true,
  containerNumber: true,
  importDate: true,
  lotNumber: true,
  serialNumber: true,
  imei: true,
  stockLocation: true,
  minStock: true,
  maxStock: true,
  internalCode: true,
  commissionRate: true,
  reviewStatus: true,
  reviewReason: true,
  paused: true,
} as const
