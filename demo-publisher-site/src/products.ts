export type Category = 'Electronics' | 'Fashion' | 'Home & Living' | 'Beauty'

export interface Product {
  id: string
  name: string
  category: Category
  priceRupees: number
  originalPriceRupees: number
  image: string
  imageAlt: string
}

export const categories: Category[] = ['Electronics', 'Fashion', 'Home & Living', 'Beauty']

const catalog: Omit<Product, 'id'>[] = [
  { name: 'Studio Wireless Headphones', category: 'Electronics', priceRupees: 2499, originalPriceRupees: 4999, image: 'headphones', imageAlt: 'Black over-ear headphones on a golden yellow background' },
  { name: 'Minimal Desk Lamp', category: 'Home & Living', priceRupees: 899, originalPriceRupees: 1499, image: 'lamp', imageAlt: 'Modern adjustable desk lamp' },
  { name: 'Everyday Running Shoes', category: 'Fashion', priceRupees: 1799, originalPriceRupees: 2999, image: 'sneakers', imageAlt: 'Red running shoe with a white sole' },
  { name: 'The Everyday Accent Chair', category: 'Home & Living', priceRupees: 4299, originalPriceRupees: 6999, image: 'chair', imageAlt: 'Upholstered accent chair with wooden legs' },
  { name: 'Classic Biker Jacket', category: 'Fashion', priceRupees: 2199, originalPriceRupees: 3799, image: 'jacket', imageAlt: 'Black biker jacket with silver zip details' },
  { name: 'Portable Bluetooth Speaker', category: 'Electronics', priceRupees: 1599, originalPriceRupees: 2799, image: 'speaker', imageAlt: 'Portable wireless speaker in a product still life' },
  { name: 'Daily Skincare Essentials', category: 'Beauty', priceRupees: 649, originalPriceRupees: 999, image: 'skincare', imageAlt: 'Skincare bottles arranged with botanical ingredients' },
  { name: 'Everyday Sunglasses', category: 'Fashion', priceRupees: 999, originalPriceRupees: 1599, image: 'sunglasses', imageAlt: 'Classic dark-framed sunglasses' },
]

// The image slug is already unique per product, so it doubles as the id.
export const products: Product[] = catalog.map((p) => ({ ...p, id: p.image }))

export const productById = (id: string): Product | undefined => products.find((p) => p.id === id)
