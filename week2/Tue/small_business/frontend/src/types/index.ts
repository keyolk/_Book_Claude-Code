export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'OWNER' | 'EMPLOYEE' | 'ADMIN';
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  birthday?: string;
  address?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Sale {
  id: string;
  amount: number;
  date: string;
  description?: string;
  status: 'COMPLETED' | 'PENDING' | 'CANCELLED';
  customer?: Customer;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  minQuantity: number;
  price?: number;
  unit?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  todaySales: number;
  monthSales: number;
  totalCustomers: number;
  lowStockItems: number;
  pendingTasks: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}