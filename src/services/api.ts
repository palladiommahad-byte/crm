/**
 * API Service for Atlas Business Suite
 * Handles all backend communication
 */

const API_BASE_URL = 'http://localhost:5000/api';

// Store token in localStorage
let authToken: string | null = localStorage.getItem('authToken');

/**
 * Set authentication token
 */
export const setAuthToken = (token: string) => {
    authToken = token;
    localStorage.setItem('authToken', token);
};

/**
 * Clear authentication token
 */
export const clearAuthToken = () => {
    authToken = null;
    localStorage.removeItem('authToken');
};

/**
 * Get authentication headers
 */
const getAuthHeaders = (): HeadersInit => {
    const headers: HeadersInit = {
        'Content-Type': 'application/json',
    };

    if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
    }

    return headers;
};

/**
 * Generic API request handler
 */
const apiRequest = async <T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> => {
    const url = `${API_BASE_URL}${endpoint}`;

    const config: RequestInit = {
        ...options,
        headers: {
            ...getAuthHeaders(),
            ...options.headers,
        },
    };

    try {
        const response = await fetch(url, config);

        // Handle 401 Unauthorized
        if (response.status === 401) {
            clearAuthToken();
            window.location.href = '/';
            throw new Error('Unauthorized');
        }

        // Handle other errors
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Request failed');
        }

        // Handle 204 No Content
        if (response.status === 204) {
            return {} as T;
        }

        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
};

// ============= AUTHENTICATION =============

export const authAPI = {
    login: async (email: string, password: string) => {
        const response = await apiRequest<{ success: boolean; user: any; token?: string }>(
            '/auth/login',
            {
                method: 'POST',
                body: JSON.stringify({ email, password }),
            }
        );

        if (response.token) {
            setAuthToken(response.token);
        }

        return response;
    },

    getProfile: async () => {
        return apiRequest<any>('/users/profile');
    },
};

// ============= PRODUCTS =============

export const productsAPI = {
    getAll: async () => {
        return apiRequest<any[]>('/products');
    },

    getById: async (id: number) => {
        return apiRequest<any>(`/products/${id}`);
    },

    create: async (product: any) => {
        return apiRequest<any>('/products', {
            method: 'POST',
            body: JSON.stringify(product),
        });
    },

    update: async (id: number, product: any) => {
        return apiRequest<any>(`/products/${id}`, {
            method: 'PUT',
            body: JSON.stringify(product),
        });
    },

    delete: async (id: number) => {
        return apiRequest<void>(`/products/${id}`, {
            method: 'DELETE',
        });
    },
};

// ============= CLIENTS =============

export const clientsAPI = {
    getAll: async () => {
        return apiRequest<any[]>('/clients');
    },

    getById: async (id: number) => {
        return apiRequest<any>(`/clients/${id}`);
    },

    create: async (client: any) => {
        return apiRequest<any>('/clients', {
            method: 'POST',
            body: JSON.stringify(client),
        });
    },

    update: async (id: number, client: any) => {
        return apiRequest<any>(`/clients/${id}`, {
            method: 'PUT',
            body: JSON.stringify(client),
        });
    },

    delete: async (id: number) => {
        return apiRequest<void>(`/clients/${id}`, {
            method: 'DELETE',
        });
    },
};

// ============= SUPPLIERS =============

export const suppliersAPI = {
    getAll: async () => {
        return apiRequest<any[]>('/suppliers');
    },

    getById: async (id: number) => {
        return apiRequest<any>(`/suppliers/${id}`);
    },

    create: async (supplier: any) => {
        return apiRequest<any>('/suppliers', {
            method: 'POST',
            body: JSON.stringify(supplier),
        });
    },

    update: async (id: number, supplier: any) => {
        return apiRequest<any>(`/suppliers/${id}`, {
            method: 'PUT',
            body: JSON.stringify(supplier),
        });
    },

    delete: async (id: number) => {
        return apiRequest<void>(`/suppliers/${id}`, {
            method: 'DELETE',
        });
    },
};

// ============= INVOICES =============

export const invoicesAPI = {
    getAll: async () => {
        return apiRequest<any[]>('/invoices');
    },

    getById: async (id: number) => {
        return apiRequest<any>(`/invoices/${id}`);
    },

    create: async (invoice: any) => {
        return apiRequest<any>('/invoices', {
            method: 'POST',
            body: JSON.stringify(invoice),
        });
    },

    update: async (id: number, invoice: any) => {
        return apiRequest<any>(`/invoices/${id}`, {
            method: 'PUT',
            body: JSON.stringify(invoice),
        });
    },

    delete: async (id: number) => {
        return apiRequest<void>(`/invoices/${id}`, {
            method: 'DELETE',
        });
    },
};

// ============= STOCK MOVEMENTS =============

export const stockMovementsAPI = {
    getAll: async () => {
        return apiRequest<any[]>('/stock-movements');
    },

    create: async (movement: any) => {
        return apiRequest<any>('/stock-movements', {
            method: 'POST',
            body: JSON.stringify(movement),
        });
    },
};

// ============= WAREHOUSE CATEGORIES =============

export const warehouseCategoriesAPI = {
    getAll: async () => {
        return apiRequest<any[]>('/warehouse-categories');
    },

    create: async (category: any) => {
        return apiRequest<any>('/warehouse-categories', {
            method: 'POST',
            body: JSON.stringify(category),
        });
    },

    delete: async (id: number) => {
        return apiRequest<void>(`/warehouse-categories/${id}`, {
            method: 'DELETE',
        });
    },
};

// ============= WAREHOUSE PRODUCTS =============

export const warehouseProductsAPI = {
    getAll: async () => {
        return apiRequest<any[]>('/warehouse-products');
    },

    create: async (product: any) => {
        return apiRequest<any>('/warehouse-products', {
            method: 'POST',
            body: JSON.stringify(product),
        });
    },

    update: async (id: number, product: any) => {
        return apiRequest<any>(`/warehouse-products/${id}`, {
            method: 'PUT',
            body: JSON.stringify(product),
        });
    },

    delete: async (id: number) => {
        return apiRequest<void>(`/warehouse-products/${id}`, {
            method: 'DELETE',
        });
    },
};

// ============= HEALTH CHECK =============

export const healthAPI = {
    check: async () => {
        return apiRequest<{ status: string; database: string }>('/health');
    },
};
