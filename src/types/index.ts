export type NavSection =
  | 'dashboard'
  | 'crm'
  | 'sales'
  | 'inventory'
  | 'invoices'
  | 'team'
  | 'analytics'
  | 'settings';

export type DealStage = 'lead' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type Priority = 'low' | 'medium' | 'high';

export interface DealNote {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface Deal {
  id: string;
  title: string;
  company: string;
  contactName: string;
  contactEmail: string;
  value: number;
  stage: DealStage;
  probability: number;
  priority: Priority;
  ownerId: string;
  expectedCloseDate: string;
  source: 'Inbound' | 'Outbound' | 'Partner' | 'Referral' | 'Event';
  notes: DealNote[];
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus = 'draft' | 'confirmed' | 'fulfilled' | 'cancelled';

export interface LineItem {
  id: string;
  productId?: string;
  sku?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  dealId?: string;
  status: OrderStatus;
  items: LineItem[];
  taxRate: number;
  notes?: string;
  orderDate: string;
  expectedDelivery: string;
  ownerId: string;
  invoiceId?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProductCategory = 'Hardware' | 'Software' | 'Accessories' | 'Services' | 'Networking';

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: ProductCategory;
  quantity: number;
  reorderPoint: number;
  unitCost: number;
  unitPrice: number;
  supplier: string;
  warehouse: string;
  updatedAt: string;
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  billingAddress: string;
  orderId?: string;
  status: InvoiceStatus;
  items: LineItem[];
  taxRate: number;
  issueDate: string;
  dueDate: string;
  paidAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type MemberRole = 'Admin' | 'Manager' | 'Member' | 'Viewer';
export type MemberStatus = 'active' | 'invited' | 'inactive';
export type Department = 'Executive' | 'Sales' | 'Operations' | 'Finance' | 'Warehouse' | 'Engineering';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  title: string;
  department: Department;
  role: MemberRole;
  status: MemberStatus;
  quota?: number;
  avatarColor: string;
  lastActive: string;
  joinedAt: string;
}

export interface ActivityEvent {
  id: string;
  type: 'deal' | 'order' | 'inventory' | 'invoice' | 'team' | 'system';
  title: string;
  description: string;
  timestamp: string;
  actor: string;
  read?: boolean;
  targetSection?: NavSection;
}

export interface WorkspaceSettings {
  workspaceName: string;
  workspaceDomain: string;
  currency: 'USD' | 'EUR' | 'GBP' | 'INR';
  defaultTaxRate: number;
  fiscalYearStart: string;
  tableDensity: 'comfortable' | 'compact';
  paymentTermsDays: number;
  companyAddress: string;
  companyEmail: string;
}

export interface NexoraDatabase {
  deals: Deal[];
  orders: SalesOrder[];
  products: Product[];
  invoices: Invoice[];
  team: TeamMember[];
  activities: ActivityEvent[];
  settings: WorkspaceSettings;
  version: number;
}
