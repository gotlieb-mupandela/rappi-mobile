export type Gender = 'men' | 'women' | 'kids' | 'unisex';

export type ProductSize = {
  size: string;
  stock: number;
};

export type AssortmentSize = {
  size: string;
  /** Website label for the size row, e.g. "S25 · 8 pairs". */
  label?: string | null;
  pairCount?: number | null;
};

export type Assortment = {
  label?: string | null;
  labelFr?: string | null;
  pairCount?: number | null;
  isPack?: boolean;
  /** Website title suffix, e.g. " · Pack of 25". */
  titleSuffix?: string | null;
  sizes?: AssortmentSize[] | null;
};

export type Product = {
  id?: string;
  code: string;
  /** Supplier text from an older payload. Ignored. */
  item?: string;
  title?: string;
  name: string;
  displayName?: string;
  category: string;
  hubs?: string[];
  subcategory?: string;
  gender?: Gender;
  price: number;
  unitPrice?: number;
  currency?: 'NAD';
  stockQty?: number;
  badge?: 'new' | 'offer' | null;
  sizeOptions?: string[];
  sizes?: ProductSize[];
  imageUrl?: string;
  cardImage?: string | null;
  images?: string[];
  line?: string | null;
  label?: string | null;
  labelFr?: string | null;
  packLabel?: string | null;
  pairCount?: number | null;
  isPack?: boolean;
  assortment?: Assortment | null;
  description?: string;
  available?: boolean;
  sellAs?: 'pack' | 'assortment' | 'multipack';
  packSize?: number | null;
};

export type Facet = {
  slug: string;
  name: string;
  count: number;
};

export type CatalogFacets = {
  categories: Facet[];
  audiences: Facet[];
  subs: Facet[];
  sizes: Array<Facet | string>;
};

export type CatalogPage = {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  facets: CatalogFacets;
  products: Product[];
};

export type CatalogQuery = {
  q?: string;
  cat?: string;
  sub?: string;
  group?: string;
  size?: string;
  audience?: string;
  max?: number;
  page?: number;
  pageSize?: number;
};

export type NavResponse = {
  taxonomy: Record<string, Facet[]>;
  categoryCounts: Record<string, number>;
};

export type Folder = {
  key: string;
  name: string;
  count: number;
  hasChildren: boolean;
  imageUrl?: string;
  /** Category to open the folder in when it differs from the parent's, e.g. teamwear lines under Football. */
  cat?: string;
};

export type FoldersResponse = {
  folders: Folder[];
};

export type StockEntry = {
  available: boolean;
  sizes: ProductSize[];
};

export type StockResponse = {
  stock: Record<string, StockEntry>;
};

export type CheckoutLine = {
  code: string;
  size: string;
  qty: number;
};

export type ShippingMethod = 'standard' | 'express' | 'pickup';

export type CreatePaymentBody = {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  notes: string;
  shippingMethod: ShippingMethod;
  lines: CheckoutLine[];
};

export type CartPriceItem = {
  code: string;
  size: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
};

export type CartPrices = {
  items: CartPriceItem[];
  subtotal: number;
  currency: string;
};

export type CheckoutQuote = {
  items?: CartPriceItem[];
  subtotal: number;
  shipping: number;
  vat: { rate: number; amount: number };
  total: number;
  currency: string;
};

export type CreatePaymentSuccess = {
  paymentUrl: string;
  companyRef: string;
  transToken: string;
  subtotal?: number;
  shipping?: number;
  vat?: { rate: number; amount: number };
  total?: number;
  currency?: string;
};

export type ApiErrorBody = {
  error?: string;
};
