"""
Example integration with DataContext
Replace localStorage with API calls
"""

import { createContext, useContext, useState, useEffect } from 'react';
import { productsAPI, clientsAPI, suppliersAPI, invoicesAPI, stockMovementsAPI } from '@/services/api';

// Example: Products Integration
export const useProductsWithAPI = () => {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Load products from API
    useEffect(() => {
        const loadProducts = async () => {
            try {
                setLoading(true);
                const data = await productsAPI.getAll();
                setProducts(data);
            } catch (err) {
                setError(err.message);
                console.error('Failed to load products:', err);
            } finally {
                setLoading(false);
            }
        };

        loadProducts();
    }, []);

    // Add product
    const addProduct = async (productData) => {
        try {
            const newProduct = await productsAPI.create(productData);
            setProducts(prev => [...prev, newProduct]);
            return newProduct;
        } catch (err) {
            console.error('Failed to add product:', err);
            throw err;
        }
    };

    // Update product
    const updateProduct = async (id, productData) => {
        try {
            const updated = await productsAPI.update(id, productData);
            setProducts(prev => prev.map(p => p.id === id ? updated : p));
            return updated;
        } catch (err) {
            console.error('Failed to update product:', err);
            throw err;
        }
    };

    // Delete product
    const deleteProduct = async (id) => {
        try {
            await productsAPI.delete(id);
            setProducts(prev => prev.filter(p => p.id !== id));
        } catch (err) {
            console.error('Failed to delete product:', err);
            throw err;
        }
    };

    return {
        products,
        loading,
        error,
        addProduct,
        updateProduct,
        deleteProduct,
    };
};

// Example: Login Integration
export const useAuthWithAPI = () => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(false);

    const login = async (email, password) => {
        try {
            setLoading(true);
            const response = await authAPI.login(email, password);

            if (response.success) {
                setUser(response.user);
                return response.user.role;
            }

            return null;
        } catch (err) {
            console.error('Login failed:', err);
            return null;
        } finally {
            setLoading(false);
        }
    };

    const logout = () => {
        clearAuthToken();
        setUser(null);
    };

    return {
        user,
        loading,
        login,
        logout,
    };
};

// Example: Stock Movement with API
export const createStockMovement = async (productId, type, quantity, reason, reference) => {
    try {
        const movement = await stockMovementsAPI.create({
            productId,
            type,
            quantity,
            reason,
            reference,
        });

        // Refresh products to get updated quantities
        const updatedProducts = await productsAPI.getAll();

        return { movement, updatedProducts };
    } catch (err) {
        console.error('Failed to create stock movement:', err);
        throw err;
    }
};
