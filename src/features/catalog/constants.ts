export const CATALOG_MAX_PRODUCTS = 20
export const CATALOG_MAX_BYTES = 5 * 1024 * 1024
export const CATALOG_IMAGE_MAX_BYTES = 1_536_000
export const CATALOG_IMAGE_MAX_DIMENSION = 1000
export const CATALOG_IMAGE_TARGET_BYTES = 220 * 1024
export const CATALOG_BUSINESS_NAME_MAX = 120
export const CATALOG_DESCRIPTION_MAX = 1000
export const CATALOG_PRODUCT_NAME_MAX = 120
export const CATALOG_PRODUCT_DESCRIPTION_MAX = 1000
export const CATALOG_CATEGORY_MAX = 60
export const CATALOG_ID_MAX = 64
export { CATALOG_SLUG_PATTERN } from '../../lib/api/catalogContracts'
export const CATALOG_WHATSAPP_PATTERN = /^\+?[0-9]{7,15}$/
export const CATALOG_PUBLIC_PATH = '/catalogo'
export const CATALOG_CATEGORY_SUGGESTIONS = [
  'Ropa', 'Calzado', 'Comida', 'Bebidas', 'Artesanía',
  'Belleza', 'Hogar', 'Accesorios', 'Servicios', 'Tecnología',
] as const
