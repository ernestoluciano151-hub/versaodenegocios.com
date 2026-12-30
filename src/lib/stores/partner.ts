/** Loja principal. Os produtos sem `storeId` são dela. Sem dependências de servidor. */
export const MAIN_STORE_ID = 'vn-commerce'

/** O produto é vendido por uma loja parceira? */
export const isPartner = (storeId: string | null | undefined) => !!storeId && storeId !== MAIN_STORE_ID
