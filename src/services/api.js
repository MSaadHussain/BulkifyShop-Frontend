import axios from 'axios';

const API_BASE = '/api';

export const api = {
    // Health check
    healthCheck: async () => {
        const response = await axios.get(`${API_BASE}/health`);
        return response.data;
    },

    // Product lookup
    lookupProduct: async (barcode) => {
        const response = await axios.post(`${API_BASE}/product/lookup`, { barcode });
        return response.data;
    },

    // Update product status
    updateStatus: async (productId, status) => {
        const response = await axios.put(`${API_BASE}/product/status`, { productId, status });
        return response.data;
    },

    // Update price
    updatePrice: async (variantId, price) => {
        const response = await axios.put(`${API_BASE}/product/price`, { variantId, price });
        return response.data;
    },

    // Update title
    updateTitle: async (productId, title) => {
        const response = await axios.put(`${API_BASE}/product/title`, { productId, title });
        return response.data;
    },

    // Update description
    updateDescription: async (productId, description) => {
        const response = await axios.put(`${API_BASE}/product/description`, { productId, description });
        return response.data;
    },

    // Update category
    updateCategory: async (productId, category) => {
        const response = await axios.put(`${API_BASE}/product/category`, { productId, category });
        return response.data;
    },

    // Upload image
    uploadImage: async (productId, imageUrl) => {
        const response = await axios.post(`${API_BASE}/product/image`, { productId, imageUrl });
        return response.data;
    },

    // Adjust inventory
    adjustInventory: async (inventoryItemId, quantity, locationId) => {
        const response = await axios.post(`${API_BASE}/inventory/adjust`, {
            inventoryItemId,
            quantity,
            locationId
        });
        return response.data;
    },

    // Get locations
    getLocations: async () => {
        const response = await axios.get(`${API_BASE}/locations`);
        return response.data;
    },

    // Bulk process
    bulkProcess: async (rows) => {
        const response = await axios.post(`${API_BASE}/bulk/process`, { rows });
        return response.data;
    },

    // Bulk jobs - run server-side so they survive the UI being closed/reloaded
    startBulkJob: async (operation, rows, locationId) => {
        const response = await axios.post(`${API_BASE}/jobs/bulk-update`, { operation, rows, locationId });
        return response.data;
    },

    getJob: async (jobId) => {
        const response = await axios.get(`${API_BASE}/jobs/${jobId}`);
        return response.data;
    },

    getActiveJob: async () => {
        const response = await axios.get(`${API_BASE}/jobs/active`);
        return response.data;
    },

    // Lookup product by title
    lookupProductByTitle: async (title) => {
        const response = await axios.post(`${API_BASE}/product/lookup-by-title`, { title });
        return response.data;
    },

    // Update barcode
    updateBarcode: async (variantId, barcode) => {
        const response = await axios.put(`${API_BASE}/product/barcode`, { variantId, barcode });
        return response.data;
    },

    // Order Management
    getOrders: async (limit = 20, cursor = null) => {
        const response = await axios.get(`${API_BASE}/orders`, { params: { limit, cursor } });
        return response.data;
    },

    getOrderDetails: async (orderId) => {
        const response = await axios.get(`${API_BASE}/orders/${orderId}`);
        return response.data;
    },

    substituteLineItem: async (orderId, lineItemId, newVariantId, updatePrice) => {
        const response = await axios.post(`${API_BASE}/orders/${orderId}/substitute`, {
            lineItemId,
            newVariantId,
            updatePrice
        });
        return response.data;
    },

    // Delete product
    deleteProduct: async (productId) => {
        const response = await axios.delete(`${API_BASE}/product/${productId}`);
        return response.data;
    },

    // Create a new product
    createProduct: async ({ title, description, category, price, barcode, imageUrl, status }) => {
        const response = await axios.post(`${API_BASE}/product/create`, {
            title, description, category, price, barcode, imageUrl, status
        });
        return response.data;
    }
};
