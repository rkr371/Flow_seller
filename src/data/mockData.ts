import { OrderItem, InventoryItem, ProductItem, ListingItem } from '../types';

/**
 * Clean production stores start with zero placeholder records.
 * All data is loaded directly from authenticated database APIs.
 */
export const initialOrders: OrderItem[] = [];
export const initialInventory: InventoryItem[] = [];
export const initialProducts: ProductItem[] = [];
export const initialListings: ListingItem[] = [];
