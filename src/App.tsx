import React, { useState, useEffect } from "react";
import { 
  LayoutDashboard, 
  Package, 
  ReceiptText, 
  History, 
  Plus, 
  Trash2, 
  Edit3, 
  Search, 
  ShoppingCart, 
  Printer, 
  TrendingUp,
  AlertCircle,
  X,
  BarChart3,
  Calendar,
  MessageCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// Types
interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  unit: string;
  gst_percent: number;
}

interface BillItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  gst_percent: number;
}

interface Bill {
  id: number;
  customer_name: string;
  subtotal: number;
  total_gst: number;
  total_amount: number;
  date: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "inventory" | "billing" | "history" | "reports">("dashboard");
  const [products, setProducts] = useState<Product[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Inventory State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({ name: "", category: "", price: 0, stock: 0, unit: "pcs", gst_percent: 0 });
  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState("All");
  const [billCategoryFilter, setBillCategoryFilter] = useState("All");
  const [stockAdjustment, setStockAdjustment] = useState(0);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkInput, setBulkInput] = useState("");
  const [isBulkLoading, setIsBulkLoading] = useState(false);

  // Billing State
  const [cart, setCart] = useState<BillItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [billSearch, setBillSearch] = useState("");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");
  const [lastBillId, setLastBillId] = useState<number | null>(null);
  const [editingBillId, setEditingBillId] = useState<number | null>(null);
  const [selectedBillItems, setSelectedBillItems] = useState<BillItem[]>([]);
  const [showPrintView, setShowPrintView] = useState(false);

  // WhatsApp Sharing State
  // This is a cost-free method for real-time communication in diploma projects
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [isSharing, setIsSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);

  // Reports State
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [dailyReport, setDailyReport] = useState<{
    totalSales: number;
    billCount: number;
    topProducts: { name: string; totalQuantity: number }[];
  } | null>(null);
  const [isReportLoading, setIsReportLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    fetchBills();
  }, [historyStartDate, historyEndDate]);

  useEffect(() => {
    if (activeTab === "reports") {
      fetchDailyReport();
    }
  }, [activeTab, reportDate]);

  const fetchData = async () => {
    try {
      const prodRes = await fetch("/api/products");
      const prods = await prodRes.json();
      setProducts(prods);
      await fetchBills();
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBills = async () => {
    try {
      let url = "/api/bills";
      const params = new URLSearchParams();
      if (historyStartDate) params.append("startDate", historyStartDate);
      if (historyEndDate) params.append("endDate", historyEndDate);
      
      if (params.toString()) {
        url += `?${params.toString()}`;
      }
      
      const res = await fetch(url);
      const data = await res.json();
      setBills(data);
    } catch (error) {
      console.error("Error fetching bills:", error);
    }
  };

  const fetchDailyReport = async () => {
    setIsReportLoading(true);
    try {
      const res = await fetch(`/api/reports/daily?date=${reportDate}`);
      const data = await res.json();
      setDailyReport(data);
    } catch (error) {
      console.error("Error fetching daily report:", error);
    } finally {
      setIsReportLoading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editingProduct ? "PUT" : "POST";
    const url = editingProduct ? `/api/products/${editingProduct.id}` : "/api/products";
    
    try {
      await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productForm)
      });
      setIsProductModalOpen(false);
      setEditingProduct(null);
      setProductForm({ name: "", category: "", price: 0, stock: 0, unit: "pcs", gst_percent: 0 });
      fetchData();
    } catch (error) {
      console.error("Error saving product:", error);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      await fetch(`/api/products/${id}`, { method: "DELETE" });
      fetchData();
    } catch (error) {
      console.error("Error deleting product:", error);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    
    try {
      await fetch(`/api/products/${editingProduct.id}/stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: stockAdjustment })
      });
      setIsStockModalOpen(false);
      setEditingProduct(null);
      fetchData();
    } catch (error) {
      console.error("Error adjusting stock:", error);
    }
  };

  const handleBulkAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkInput.trim()) return;
    
    setIsBulkLoading(true);
    const lines = bulkInput.trim().split("\n");
    const newProducts = lines.map(line => {
      const parts = line.split(",").map(s => s.trim());
      // Format: Name, Category, Price, Stock, Unit, GST%
      return {
        name: parts[0],
        category: parts[1] || "General",
        price: parseFloat(parts[2]) || 0,
        stock: parseInt(parts[3]) || 0,
        unit: parts[4] || "pcs",
        gst_percent: parseFloat(parts[5]) || 0
      };
    }).filter(p => p.name && !isNaN(p.price));

    if (newProducts.length === 0) {
      alert("No valid products found! Use format: Name, Category, Price, Stock, Unit, GST%");
      setIsBulkLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: newProducts })
      });
      
      if (res.ok) {
        setIsBulkModalOpen(false);
        setBulkInput("");
        fetchData();
        alert(`Successfully added ${newProducts.length} products!`);
      } else {
        const error = await res.json();
        alert("Error: " + error.error);
      }
    } catch (error) {
      console.error("Error bulk adding products:", error);
      alert("Failed to add products.");
    } finally {
      setIsBulkLoading(false);
    }
  };

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return alert("Out of stock!");
    
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          alert("Cannot add more than available stock!");
          return prev;
        }
        return prev.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { 
        id: product.id, 
        name: product.name, 
        price: product.price, 
        quantity: 1,
        gst_percent: product.gst_percent || 0
      }];
    });
  };

  const removeFromCart = (id: number) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const updateCartQuantity = (id: number, delta: number) => {
    setCart(prev => {
      const item = prev.find(i => i.id === id);
      if (!item) return prev;

      const product = products.find(p => p.id === id);
      if (!product) return prev;

      const newQuantity = item.quantity + delta;

      if (newQuantity <= 0) {
        return prev.filter(i => i.id !== id);
      }

      if (delta > 0 && newQuantity > product.stock) {
        alert("Cannot add more than available stock!");
        return prev;
      }

      return prev.map(i => i.id === id ? { ...i, quantity: newQuantity } : i);
    });
  };

  const generateBill = async () => {
    if (cart.length === 0) return alert("Cart is empty!");
    
    // GST Calculation Logic
    // Subtotal = Sum of (Price * Quantity) for all items
    // GST Amount = (Subtotal * GST %) / 100
    // Grand Total = Subtotal + GST Amount
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const total_gst = cart.reduce((sum, item) => sum + (item.price * item.quantity * (item.gst_percent || 0)) / 100, 0);
    const total_amount = subtotal + total_gst;
    
    try {
      const url = editingBillId ? `/api/bills/${editingBillId}` : "/api/bills";
      const method = editingBillId ? "PUT" : "POST";
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName || "General Customer",
          subtotal,
          total_gst,
          total_amount,
          items: cart
        })
      });
      const data = await res.json();
      
      if (editingBillId) {
        setLastBillId(editingBillId);
        setEditingBillId(null);
      } else {
        setLastBillId(data.billId);
      }
      
      setSelectedBillItems([...cart]);
      setCustomerName("");
      setCart([]);
      fetchData();
      setShowPrintView(true);
      // Automatically prompt for WhatsApp after a short delay to allow print view to load
      setTimeout(() => {
        setShowWhatsAppModal(true);
      }, 500);
    } catch (error) {
      console.error("Error generating/updating bill:", error);
    }
  };

  const handleEditBill = async (bill: Bill) => {
    try {
      const res = await fetch(`/api/bills/${bill.id}/items`);
      const items = await res.json();
      
      // Map bill items to cart format
      const cartItems: BillItem[] = items.map((item: any) => ({
        id: item.product_id,
        name: item.product_name,
        price: item.price,
        quantity: item.quantity
      }));
      
      setCart(cartItems);
      setCustomerName(bill.customer_name);
      setEditingBillId(bill.id);
      setActiveTab("billing");
    } catch (error) {
      console.error("Error preparing bill for edit:", error);
    }
  };

  const viewBillDetails = async (billId: number) => {
    try {
      const res = await fetch(`/api/bills/${billId}/items`);
      const items = await res.json();
      setSelectedBillItems(items);
      setLastBillId(billId);
      setShowPrintView(true);
    } catch (error) {
      console.error("Error fetching bill items:", error);
    }
  };

  /**
   * COST-FREE BILL SHARING METHOD (WhatsApp Click-to-Chat)
   * This function formats the bill into a clean text message and generates a wa.me link.
   * Suitable for diploma projects as it requires NO paid API or business account.
   */
  const handleWhatsAppShare = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation: Only 10 digit numbers allowed
    if (!whatsappNumber || whatsappNumber.length !== 10 || !/^\d+$/.test(whatsappNumber)) {
      alert("Please enter a valid 10-digit mobile number.");
      return;
    }

    setIsSharing(true);
    
    const bill = bills.find(b => b.id === lastBillId);
    const date = new Date().toLocaleDateString();
    
    // 1. Format generated bill into clean readable text
    const billText = `
*🧾 INVOICE: GROCERY.SYS*
--------------------------------
*Bill ID:* #${lastBillId}
*Date:* ${date}
*Customer:* ${bill?.customer_name || "General"}
--------------------------------
*Items:*
${selectedBillItems.map(item => `• ${(item as any).product_name || item.name} x ${item.quantity} = ₹${((item.quantity * item.price) * (1 + (item.gst_percent || 0) / 100)).toFixed(2)} (Incl. ${item.gst_percent || 0}% GST)`).join('\n')}
--------------------------------
*Subtotal: ₹${bill?.subtotal?.toFixed(2) || "0.00"}*
*Total GST: ₹${bill?.total_gst?.toFixed(2) || "0.00"}*
*GRAND TOTAL: ₹${bill?.total_amount.toFixed(2)}*
--------------------------------
_Thank you for shopping with us!_
    `.trim();

    // 2. Create WhatsApp click-to-chat link
    const encodedText = encodeURIComponent(billText);
    const fullNumber = `91${whatsappNumber}`;

    // 3. Try to open WhatsApp desktop app first, fallback to web
    const desktopLink = `whatsapp://send?phone=${fullNumber}&text=${encodedText}`;
    const webLink = `https://wa.me/${fullNumber}?text=${encodedText}`;

    // Try desktop app first
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    document.body.appendChild(iframe);
    iframe.src = desktopLink;

    // After 1.5s, if app didn't open, fallback to WhatsApp Web
    setTimeout(() => {
      document.body.removeChild(iframe);
      window.open(webLink, '_blank');
    }, 1500);

    setShareSuccess(true);
    setTimeout(() => {
      setShareSuccess(false);
      setShowWhatsAppModal(false);
      setWhatsappNumber("");
      setIsSharing(false);
    }, 3000);
  };

  const totalSales = bills.reduce((sum, b) => sum + b.total_amount, 0);
  const lowStockProducts = products.filter(p => p.stock < 10);

  if (loading) return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 flex items-center justify-center font-mono">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-orange-400 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm uppercase tracking-widest">Initialising System...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#fdf8f0] text-[#2d2416] font-sans selection:bg-[#4f46e5] selection:text-white">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 border-r border-orange-100 bg-gradient-to-b from-[#fff8ee] to-[#fef3e2] z-20 hidden md:block shadow-sm">
        <div className="p-8 border-b border-gray-200">
          <h1 className="text-2xl font-bold tracking-tighter italic serif text-orange-600">🛒 GROCERY.SYS</h1>
          <p className="text-[10px] uppercase tracking-widest mt-1 text-gray-600/70">Inventory & Billing v1.0</p>
        </div>
        
        <nav className="mt-8 px-4 space-y-2">
          {[
            { id: "dashboard", icon: LayoutDashboard, label: "Dashboard" },
            { id: "inventory", icon: Package, label: "Inventory" },
            { id: "billing", icon: ShoppingCart, label: "New Bill" },
            { id: "history", icon: History, label: "Sales History" },
            { id: "reports", icon: BarChart3, label: "Reports" }
          ].map(item => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all duration-200 group rounded-lg ${
                activeTab === item.id 
                ? "bg-gradient-to-r from-orange-400 to-amber-400 text-white shadow-md" 
                : "hover:bg-orange-50 text-amber-800 hover:text-orange-600"
              }`}
            >
              <item.icon size={18} className={activeTab === item.id ? "" : "opacity-50 group-hover:opacity-100"} />
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="md:ml-64 p-8 min-h-screen">
        <AnimatePresence mode="wait">
          {activeTab === "dashboard" && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <header className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-bold tracking-tighter italic serif text-orange-500">Dashboard</h2>
                  <p className="text-sm opacity-50 uppercase tracking-widest">Business Overview</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-widest opacity-50">Current Date</p>
                  <p className="font-mono">{new Date().toLocaleDateString()}</p>
                </div>
              </header>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="border border-orange-100 p-6 space-y-4 bg-white rounded-2xl shadow-sm hover:shadow-lg hover:bg-gradient-to-br hover:from-orange-400 hover:to-amber-400 hover:text-white hover:border-transparent transition-all duration-300 group rounded-lg shadow-sm">
                  <div className="flex justify-between items-start">
                    <TrendingUp size={24} className="opacity-50 group-hover:opacity-100" />
                    <span className="text-[10px] uppercase tracking-widest opacity-50">Total Revenue</span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-3xl font-bold tracking-tighter font-mono">₹{totalSales.toFixed(2)}</p>
                    <p className="text-[10px] uppercase tracking-widest opacity-50">Lifetime Earnings</p>
                  </div>
                </div>

                <div className="border border-orange-100 p-6 space-y-4 bg-white rounded-2xl shadow-sm hover:shadow-lg hover:bg-gradient-to-br hover:from-orange-400 hover:to-amber-400 hover:text-white hover:border-transparent transition-all duration-300 group rounded-lg shadow-sm">
                  <div className="flex justify-between items-start">
                    <Package size={24} className="opacity-50 group-hover:opacity-100" />
                    <span className="text-[10px] uppercase tracking-widest opacity-50">Inventory Items</span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-3xl font-bold tracking-tighter font-mono">{products.length}</p>
                    <p className="text-[10px] uppercase tracking-widest opacity-50">Unique Products</p>
                  </div>
                </div>

                <div className="border border-orange-100 p-6 space-y-4 bg-white rounded-2xl shadow-sm hover:shadow-lg hover:bg-gradient-to-br hover:from-orange-400 hover:to-amber-400 hover:text-white hover:border-transparent transition-all duration-300 group rounded-lg shadow-sm">
                  <div className="flex justify-between items-start">
                    <History size={24} className="opacity-50 group-hover:opacity-100" />
                    <span className="text-[10px] uppercase tracking-widest opacity-50">Total Bills</span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-3xl font-bold tracking-tighter font-mono">{bills.length}</p>
                    <p className="text-[10px] uppercase tracking-widest opacity-50">Transactions</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <section className="border border-orange-200 overflow-hidden">
                  <div className="p-4 border-b border-orange-200 bg-orange-50 flex justify-between items-center">
                    <h3 className="text-xs uppercase tracking-widest font-bold">Low Stock Alerts</h3>
                    <AlertCircle size={14} className="text-red-500" />
                  </div>
                  <div className="divide-y divide-orange-100">
                    {lowStockProducts.length > 0 ? lowStockProducts.map(p => (
                      <div key={p.id} className="p-4 flex justify-between items-center hover:bg-orange-50 transition-colors">
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-[10px] uppercase opacity-50">{p.category}</p>
                        </div>
                        <div className="text-right">
                          <p className={`font-mono font-bold ${p.stock < 5 ? 'text-red-600' : 'text-orange-600'}`}>
                            {p.stock} {p.unit}
                          </p>
                          <p className="text-[10px] uppercase opacity-50">Remaining</p>
                        </div>
                      </div>
                    )) : (
                      <div className="p-8 text-center opacity-50 italic text-sm">All stock levels are healthy.</div>
                    )}
                  </div>
                </section>

                <section className="border border-orange-200 overflow-hidden">
                  <div className="p-4 border-b border-orange-200 bg-orange-50 flex justify-between items-center">
                    <h3 className="text-xs uppercase tracking-widest font-bold">Recent Transactions</h3>
                    <History size={14} />
                  </div>
                  <div className="divide-y divide-orange-100">
                    {bills.slice(0, 5).map(b => (
                      <div key={b.id} className="p-4 flex justify-between items-center hover:bg-orange-50 transition-colors">
                        <div>
                          <p className="font-medium">{b.customer_name}</p>
                          <p className="text-[10px] uppercase opacity-50">{new Date(b.date).toLocaleString()}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold">₹{b.total_amount.toFixed(2)}</p>
                          <p className="text-[10px] uppercase opacity-50">Bill #{b.id}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </motion.div>
          )}

          {activeTab === "inventory" && (
            <motion.div
              key="inventory"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <header className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-bold tracking-tighter italic serif text-orange-500">Inventory</h2>
                  <p className="text-sm opacity-50 uppercase tracking-widest">Stock Management</p>
                </div>
                <div className="flex gap-4 flex-wrap">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" size={16} />
                    <input 
                      type="text" 
                      placeholder="SEARCH BY NAME OR ID..." 
                      className="bg-white border border-orange-200 rounded-xl pl-10 pr-4 py-3 text-xs uppercase tracking-widest focus:outline-none focus:border-orange-400 w-64 shadow-sm"
                      value={inventorySearch}
                      onChange={(e) => setInventorySearch(e.target.value)}
                    />
                  </div>
                  <select
                    value={inventoryCategoryFilter}
                    onChange={(e) => setInventoryCategoryFilter(e.target.value)}
                    className="border border-orange-200 px-4 py-3 text-xs uppercase tracking-widest focus:outline-none bg-white cursor-pointer"
                  >
                    <option value="All">All Categories</option>
                    {[...new Set(products.map(p => p.category))].sort().map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <button 
                    onClick={() => setIsBulkModalOpen(true)}
                    className="border border-orange-200 bg-white px-6 py-3 text-sm font-bold uppercase tracking-widest rounded-xl flex items-center gap-2 hover:bg-orange-50 text-orange-600 transition-all active:scale-95 shadow-sm"
                  >
                    <Plus size={18} /> Bulk Add
                  </button>
                  <button 
                    onClick={() => {
                      setEditingProduct(null);
                      setProductForm({ name: "", category: "", price: 0, stock: 0, unit: "pcs", gst_percent: 0 });
                      setIsProductModalOpen(true);
                    }}
                    className="bg-gradient-to-r from-orange-400 to-amber-400 text-white px-6 py-3 text-sm font-bold uppercase tracking-widest rounded-xl flex items-center gap-2 hover:from-orange-500 hover:to-amber-500 shadow-md transition-all active:scale-95"
                  >
                    <Plus size={18} /> Add Product
                  </button>
                </div>
              </header>

              <div className="border border-orange-200 overflow-hidden">
                <div className="grid grid-cols-[40px_2fr_1fr_1fr_1fr_80px_140px] p-4 bg-gradient-to-r from-orange-400 to-amber-400 text-white text-[10px] uppercase tracking-widest font-bold">
                  <div>ID</div>
                  <div>Product Name</div>
                  <div>Category</div>
                  <div>Price (₹)</div>
                  <div>Stock</div>
                  <div>GST %</div>
                  <div className="text-center">Actions</div>
                </div>
                <div className="divide-y divide-orange-100">
                  {products.filter(p => 
                    (p.name.toLowerCase().includes(inventorySearch.toLowerCase()) || 
                    p.id.toString() === inventorySearch) &&
                    (inventoryCategoryFilter === "All" || p.category === inventoryCategoryFilter)
                  ).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)).map(p => (
                    <div key={p.id} className="grid grid-cols-[40px_2fr_1fr_1fr_1fr_80px_140px] p-4 items-center hover:bg-orange-50 transition-colors group">
                      <div className="font-mono text-xs opacity-50">{p.id}</div>
                      <div className="font-bold">{p.name}</div>
                      <div className="text-xs uppercase opacity-70">{p.category}</div>
                      <div className="font-mono">₹{p.price.toFixed(2)}</div>
                      <div className={`font-mono font-bold ${p.stock < 10 ? 'text-red-600' : ''}`}>
                        {p.stock} <span className="text-[10px] font-normal opacity-50 uppercase">{p.unit}</span>
                      </div>
                      <div className="font-mono text-xs">{p.gst_percent}%</div>
                      <div className="flex justify-center gap-2">
                        <button 
                          title="Adjust Stock"
                          onClick={() => {
                            setEditingProduct(p);
                            setStockAdjustment(p.stock);
                            setIsStockModalOpen(true);
                          }}
                          className="p-2 hover:bg-teal-400 hover:text-white transition-all rounded"
                        >
                          <TrendingUp size={14} />
                        </button>
                        <button 
                          title="Edit Product"
                          onClick={() => {
                            setEditingProduct(p);
                            setProductForm({ 
                              name: p.name, 
                              category: p.category, 
                              price: p.price, 
                              stock: p.stock, 
                              unit: p.unit,
                              gst_percent: p.gst_percent || 0
                            });
                            setIsProductModalOpen(true);
                          }}
                          className="p-2 hover:bg-amber-400 hover:text-white transition-all rounded"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button 
                          title="Delete Product"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-2 hover:bg-red-600 hover:text-white transition-all rounded"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "billing" && (
            <motion.div
              key="billing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <header className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-bold tracking-tighter italic serif text-orange-500">New Bill</h2>
                  <p className="text-sm opacity-50 uppercase tracking-widest">Transaction Terminal</p>
                </div>
                <div className="flex gap-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" size={16} />
                    <input 
                      type="text" 
                      placeholder="SEARCH PRODUCTS..." 
                      className="bg-white border border-orange-200 rounded-xl pl-10 pr-4 py-3 text-xs uppercase tracking-widest focus:outline-none focus:border-orange-400 w-64 shadow-sm"
                      value={billSearch}
                      onChange={(e) => setBillSearch(e.target.value)}
                    />
                  </div>
                  <select
                    value={billCategoryFilter}
                    onChange={(e) => setBillCategoryFilter(e.target.value)}
                    className="border border-orange-200 px-4 py-3 text-xs uppercase tracking-widest focus:outline-none bg-white cursor-pointer"
                  >
                    <option value="All">All Categories</option>
                    {[...new Set(products.map(p => p.category))].sort().map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </header>

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-8 items-start">
                {/* Product Selection */}
                <div className="border border-orange-100 h-[600px] overflow-y-auto rounded-2xl overflow-hidden">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-px bg-orange-100">
                    {products.filter(p => p.name.toLowerCase().includes(billSearch.toLowerCase()) && (billCategoryFilter === "All" || p.category === billCategoryFilter)).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)).map(p => (
                      <button
                        key={p.id}
                        onClick={() => addToCart(p)}
                        className="bg-white p-6 text-left hover:bg-gradient-to-br hover:from-orange-400 hover:to-amber-400 hover:text-white transition-all group flex flex-col justify-between h-48 border border-orange-100 rounded-xl shadow-sm hover:shadow-lg"
                      >
                        <div>
                          <p className="text-[10px] uppercase tracking-widest opacity-50 group-hover:opacity-100">{p.category}</p>
                          <h4 className="text-lg font-bold tracking-tight leading-tight mt-1">{p.name}</h4>
                        </div>
                        <div className="flex justify-between items-end">
                          <p className="font-mono font-bold text-xl">₹{p.price}</p>
                          <p className={`text-[10px] uppercase font-bold ${p.stock < 10 ? 'text-red-500 group-hover:text-red-400' : 'opacity-50 group-hover:opacity-100'}`}>
                            Stock: {p.stock}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cart / Checkout */}
                <div className="border border-orange-100 bg-[#fffaf3] flex flex-col h-[600px] rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-orange-200 bg-gradient-to-r from-orange-400 to-amber-400 text-white flex justify-between items-center">
                    <h3 className="text-xs uppercase tracking-widest font-bold flex items-center gap-2">
                      <ShoppingCart size={14} /> {editingBillId ? `Editing Bill #${editingBillId}` : "Current Cart"}
                    </h3>
                    {editingBillId && (
                      <button 
                        onClick={() => {
                          setEditingBillId(null);
                          setCart([]);
                          setCustomerName("");
                        }}
                        className="text-[10px] uppercase tracking-widest hover:underline"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                  
                  <div className="p-4 space-y-4">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-widest opacity-50 font-bold">Customer Name</label>
                      <input 
                        type="text" 
                        placeholder="WALK-IN CUSTOMER"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full bg-transparent border-b border-orange-200 py-2 focus:outline-none focus:border-b-2 font-medium"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto px-4 divide-y divide-orange-100/10">
                    {cart.length > 0 ? cart.map(item => (
                      <div key={item.id} className="py-4 flex justify-between items-center group">
                        <div className="flex-1">
                          <p className="font-bold text-sm">{item.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <button 
                              onClick={() => updateCartQuantity(item.id, -1)}
                              className="w-6 h-6 border border-orange-200 rounded flex items-center justify-center hover:bg-orange-400 hover:text-white transition-all text-xs"
                            >
                              -
                            </button>
                            <span className="text-[10px] font-mono font-bold w-4 text-center">
                              {item.quantity}
                            </span>
                            <button 
                              onClick={() => updateCartQuantity(item.id, 1)}
                              className="w-6 h-6 border border-orange-200 rounded flex items-center justify-center hover:bg-orange-400 hover:text-white transition-all text-xs"
                            >
                              +
                            </button>
                            <span className="text-[10px] opacity-50 font-mono ml-2">
                              x ₹{item.price} ({item.gst_percent}% GST)
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-right">
                          <div>
                            <p className="font-mono font-bold">₹{((item.quantity * item.price) * (1 + (item.gst_percent || 0) / 100)).toFixed(2)}</p>
                            <p className="text-[8px] opacity-50 font-mono">Incl. GST</p>
                          </div>
                          <button 
                            onClick={() => removeFromCart(item.id)}
                            className="opacity-0 group-hover:opacity-100 text-red-600 hover:bg-red-600 hover:text-white p-1 rounded transition-all"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>
                    )) : (
                      <div className="h-full flex flex-col items-center justify-center opacity-30 space-y-2">
                        <ShoppingCart size={48} strokeWidth={1} />
                        <p className="text-xs uppercase tracking-widest font-bold italic">Cart is empty</p>
                      </div>
                    )}
                  </div>

                  <div className="p-6 border-t border-orange-100 bg-white space-y-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold text-orange-400">
                        <span>Subtotal</span>
                        <span>₹{cart.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold text-orange-400">
                        <span>Total GST</span>
                        <span>₹{cart.reduce((sum, item) => sum + (item.price * item.quantity * (item.gst_percent || 0)) / 100, 0).toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-end pt-2 border-t border-orange-200/10">
                      <p className="text-[10px] uppercase tracking-widest font-bold">Grand Total</p>
                      <p className="text-4xl font-bold tracking-tighter font-mono italic">
                        ₹{(
                          cart.reduce((sum, item) => sum + item.price * item.quantity, 0) + 
                          cart.reduce((sum, item) => sum + (item.price * item.quantity * (item.gst_percent || 0)) / 100, 0)
                        ).toFixed(2)}
                      </p>
                    </div>
                    <button 
                      onClick={generateBill}
                      disabled={cart.length === 0}
                      className="w-full bg-gradient-to-r from-orange-400 to-amber-400 text-white py-4 font-bold uppercase tracking-widest hover:from-orange-500 hover:to-amber-500 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <ReceiptText size={18} /> {editingBillId ? "Update Bill" : "Generate Bill"}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "history" && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <header className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-bold tracking-tighter italic serif text-orange-500">Sales History</h2>
                  <p className="text-sm opacity-50 uppercase tracking-widest">Transaction Archives</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase tracking-widest opacity-50 font-bold">From</span>
                    <input 
                      type="date" 
                      value={historyStartDate}
                      onChange={(e) => setHistoryStartDate(e.target.value)}
                      className="bg-white border border-orange-200 rounded-lg px-3 py-2 text-xs uppercase tracking-widest focus:outline-none focus:border-orange-400"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase tracking-widest opacity-50 font-bold">To</span>
                    <input 
                      type="date" 
                      value={historyEndDate}
                      onChange={(e) => setHistoryEndDate(e.target.value)}
                      className="bg-white border border-orange-200 rounded-lg px-3 py-2 text-xs uppercase tracking-widest focus:outline-none focus:border-orange-400"
                    />
                  </div>
                  {(historyStartDate || historyEndDate) && (
                    <button 
                      onClick={() => {
                        setHistoryStartDate("");
                        setHistoryEndDate("");
                      }}
                      className="p-2 hover:bg-amber-400 hover:text-white transition-all rounded border border-orange-200"
                      title="Clear Filters"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </header>

              <div className="border border-orange-200 overflow-hidden">
                <div className="grid grid-cols-[80px_2fr_1fr_1fr_140px] p-4 bg-gradient-to-r from-orange-400 to-amber-400 text-white text-[10px] uppercase tracking-widest font-bold">
                  <div>Bill ID</div>
                  <div>Customer</div>
                  <div>Date & Time</div>
                  <div>Amount (₹)</div>
                  <div className="text-center">Actions</div>
                </div>
                <div className="divide-y divide-orange-100">
                  {bills.map(b => (
                    <div 
                      key={b.id} 
                      onClick={() => viewBillDetails(b.id)}
                      className="grid grid-cols-[80px_2fr_1fr_1fr_140px] p-4 items-center hover:bg-orange-50 transition-colors cursor-pointer group"
                    >
                      <div className="font-mono text-xs opacity-50">#{b.id}</div>
                      <div className="font-bold">{b.customer_name}</div>
                      <div className="text-xs opacity-70">{new Date(b.date).toLocaleString()}</div>
                      <div className="font-mono font-bold">₹{b.total_amount.toFixed(2)}</div>
                      <div className="flex justify-center gap-2">
                        <button 
                          title="Edit Bill"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditBill(b);
                          }}
                          className="p-2 hover:bg-amber-400 hover:text-white transition-all rounded"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button 
                          title="Print Bill"
                          onClick={(e) => {
                            e.stopPropagation();
                            viewBillDetails(b.id);
                          }}
                          className="p-2 hover:bg-amber-400 hover:text-white transition-all rounded"
                        >
                          <Printer size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "reports" && (
            <motion.div
              key="reports"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <header className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-bold tracking-tighter italic serif text-orange-500">Business Reports</h2>
                  <p className="text-sm opacity-50 uppercase tracking-widest">Performance Analysis</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" size={16} />
                    <input 
                      type="date" 
                      value={reportDate}
                      onChange={(e) => setReportDate(e.target.value)}
                      className="bg-transparent border border-orange-200 pl-10 pr-4 py-3 text-xs uppercase tracking-widest focus:outline-none focus:bg-orange-50"
                    />
                  </div>
                </div>
              </header>

              {isReportLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <div className="w-8 h-8 border-2 border-orange-200 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : dailyReport ? (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="border border-orange-200 p-8 space-y-4 bg-gradient-to-br from-orange-400 to-amber-400 text-white rounded-2xl shadow-md">
                      <p className="text-[10px] uppercase tracking-widest opacity-50">Daily Revenue</p>
                      <p className="text-5xl font-bold tracking-tighter font-mono italic">₹{dailyReport.totalSales.toFixed(2)}</p>
                      <p className="text-xs opacity-50 uppercase tracking-widest">Total earnings for {new Date(reportDate).toLocaleDateString()}</p>
                    </div>
                    <div className="border border-orange-200 p-8 space-y-4">
                      <p className="text-[10px] uppercase tracking-widest opacity-50">Transaction Count</p>
                      <p className="text-5xl font-bold tracking-tighter font-mono italic">{dailyReport.billCount}</p>
                      <p className="text-xs opacity-50 uppercase tracking-widest">Total bills generated today</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <section className="border border-orange-200 overflow-hidden">
                      <div className="p-4 border-b border-orange-200 bg-gradient-to-r from-orange-400 to-amber-400 text-white flex justify-between items-center">
                        <h3 className="text-xs uppercase tracking-widest font-bold">Top Selling Products</h3>
                        <TrendingUp size={14} />
                      </div>
                      <div className="divide-y divide-orange-100">
                        {dailyReport.topProducts.length > 0 ? dailyReport.topProducts.map((p, idx) => (
                          <div key={idx} className="p-6 flex justify-between items-center hover:bg-orange-50 transition-colors">
                            <div className="flex items-center gap-4">
                              <span className="font-mono text-2xl opacity-20">0{idx + 1}</span>
                              <div>
                                <p className="font-bold text-lg">{p.name}</p>
                                <p className="text-[10px] uppercase opacity-50">Product Performance</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-mono font-bold text-xl">{p.totalQuantity}</p>
                              <p className="text-[10px] uppercase opacity-50">Units Sold</p>
                            </div>
                          </div>
                        )) : (
                          <div className="p-12 text-center opacity-50 italic text-sm">No sales data available for this date.</div>
                        )}
                      </div>
                    </section>

                    <section className="border border-orange-100 p-8 flex flex-col justify-center items-center text-center space-y-6 bg-amber-50 rounded-2xl">
                      <BarChart3 size={64} strokeWidth={1} className="opacity-20" />
                      <div className="space-y-2">
                        <h4 className="text-xl font-bold tracking-tight italic serif">Daily Summary</h4>
                        <p className="text-sm max-w-xs opacity-70">
                          {dailyReport.billCount > 0 
                            ? `On ${new Date(reportDate).toLocaleDateString()}, your shop processed ${dailyReport.billCount} transactions with an average bill value of ₹${(dailyReport.totalSales / dailyReport.billCount).toFixed(2)}.`
                            : "No transactions were recorded for the selected date. Select another date to view business performance."
                          }
                        </p>
                      </div>
                    </section>
                  </div>
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Product Modal */}
      <AnimatePresence>
        {isProductModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsProductModalOpen(false)}
              className="absolute inset-0 bg-orange-900/20 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white border-2 border-orange-200 w-full max-w-md overflow-hidden"
            >
              <div className="bg-gradient-to-r from-orange-400 to-amber-400 text-white p-4 flex justify-between items-center">
                <h3 className="text-xs uppercase tracking-widest font-bold">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h3>
                <button onClick={() => setIsProductModalOpen(false)}><X size={18} /></button>
              </div>
              
              <form onSubmit={handleSaveProduct} className="p-8 space-y-6">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-widest font-bold opacity-50">Product Name</label>
                  <input 
                    required
                    type="text" 
                    value={productForm.name}
                    onChange={e => setProductForm({...productForm, name: e.target.value})}
                    className="w-full bg-transparent border-b border-orange-200 py-2 focus:outline-none focus:border-b-2 font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-widest font-bold opacity-50">Category</label>
                    <input 
                      required
                      type="text" 
                      value={productForm.category}
                      onChange={e => setProductForm({...productForm, category: e.target.value})}
                      className="w-full bg-transparent border-b border-orange-200 py-2 focus:outline-none focus:border-b-2 font-medium"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-widest font-bold opacity-50">Unit (pcs/kg/ltr)</label>
                    <input 
                      required
                      type="text" 
                      value={productForm.unit}
                      onChange={e => setProductForm({...productForm, unit: e.target.value})}
                      className="w-full bg-transparent border-b border-orange-200 py-2 focus:outline-none focus:border-b-2 font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-widest font-bold opacity-50">Price (₹)</label>
                    <input 
                      required
                      type="number" 
                      step="0.01"
                      value={productForm.price}
                      onChange={e => setProductForm({...productForm, price: parseFloat(e.target.value)})}
                      className="w-full bg-transparent border-b border-orange-200 py-2 focus:outline-none focus:border-b-2 font-medium font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-widest font-bold opacity-50">Initial Stock</label>
                    <input 
                      required
                      type="number" 
                      value={productForm.stock}
                      onChange={e => setProductForm({...productForm, stock: parseInt(e.target.value)})}
                      className="w-full bg-transparent border-b border-orange-200 py-2 focus:outline-none focus:border-b-2 font-medium font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-widest font-bold opacity-50">GST Rate (%)</label>
                  <select 
                    value={productForm.gst_percent}
                    onChange={e => setProductForm({...productForm, gst_percent: parseFloat(e.target.value)})}
                    className="w-full bg-transparent border-b border-orange-200 py-2 focus:outline-none focus:border-b-2 font-medium"
                  >
                    <option value="0">0% (Exempted)</option>
                    <option value="5">5% (Essential Items)</option>
                    <option value="12">12% (Standard Rate)</option>
                    <option value="18">18% (Standard Rate)</option>
                    <option value="28">28% (Luxury/De-merit)</option>
                  </select>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-gradient-to-r from-orange-400 to-amber-400 text-white py-4 font-bold uppercase tracking-widest rounded-xl hover:from-orange-500 hover:to-amber-500 transition-all active:scale-[0.98]"
                >
                  {editingProduct ? "Update Product" : "Save Product"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bulk Add Modal */}
      <AnimatePresence>
        {isBulkModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isBulkLoading && setIsBulkModalOpen(false)}
              className="absolute inset-0 bg-orange-900/20 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white border-2 border-orange-200 w-full max-w-2xl overflow-hidden"
            >
              <div className="bg-gradient-to-r from-orange-400 to-amber-400 text-white p-4 flex justify-between items-center">
                <h3 className="text-xs uppercase tracking-widest font-bold">Bulk Add Inventory</h3>
                <button onClick={() => setIsBulkModalOpen(false)} disabled={isBulkLoading}><X size={18} /></button>
              </div>
              
              <form onSubmit={handleBulkAdd} className="p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-bold opacity-50">CSV Format Input</label>
                  <p className="text-[9px] opacity-40 uppercase tracking-wider">Format: Name, Category, Price, Stock, Unit, GST% (One per line)</p>
                  <textarea 
                    required
                    value={bulkInput}
                    onChange={e => setBulkInput(e.target.value)}
                    placeholder="Example: Basmati Rice, Grains, 100, 50, kg, 5&#10;Sunflower Oil, Oils, 150, 20, ltr, 12"
                    className="w-full h-64 bg-transparent border border-orange-200 p-4 font-mono text-xs focus:outline-none focus:bg-orange-50 resize-none"
                    disabled={isBulkLoading}
                  />
                </div>

                <div className="flex gap-4">
                  <button 
                    type="button"
                    onClick={() => setIsBulkModalOpen(false)}
                    className="flex-1 border border-orange-200 py-4 font-bold uppercase tracking-widest hover:bg-orange-50 transition-all"
                    disabled={isBulkLoading}
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={isBulkLoading || !bulkInput.trim()}
                    className="flex-[2] bg-gradient-to-r from-orange-400 to-amber-400 text-white py-4 font-bold uppercase tracking-widest rounded-xl hover:from-orange-500 hover:to-amber-500 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isBulkLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : <Plus size={18} />}
                    {isBulkLoading ? "Adding Products..." : "Add Products"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Stock Adjustment Modal */}
      <AnimatePresence>
        {isStockModalOpen && editingProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsStockModalOpen(false)}
              className="absolute inset-0 bg-orange-900/20 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white border-2 border-orange-200 w-full max-w-sm overflow-hidden"
            >
              <div className="bg-gradient-to-r from-orange-400 to-amber-400 text-white p-4 flex justify-between items-center">
                <h3 className="text-xs uppercase tracking-widest font-bold">Adjust Stock</h3>
                <button onClick={() => setIsStockModalOpen(false)}><X size={18} /></button>
              </div>
              
              <div className="p-8 space-y-6">
                <div className="text-center space-y-2">
                  <h4 className="text-xl font-bold tracking-tight italic serif">{editingProduct.name}</h4>
                  <p className="text-[10px] uppercase tracking-widest opacity-50">Current Stock: {editingProduct.stock} {editingProduct.unit}</p>
                </div>

                <form onSubmit={handleAdjustStock} className="space-y-6">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-widest font-bold opacity-50 text-center block w-full">New Stock Level</label>
                    <div className="flex items-center justify-center gap-4">
                      <button 
                        type="button"
                        onClick={() => setStockAdjustment(prev => Math.max(0, prev - 1))}
                        className="w-12 h-12 border border-orange-200 rounded-xl flex items-center justify-center bg-white hover:bg-orange-400 hover:text-white transition-all"
                      >
                        -
                      </button>
                      <input 
                        required
                        type="number" 
                        value={stockAdjustment}
                        onChange={e => setStockAdjustment(parseInt(e.target.value) || 0)}
                        className="w-24 bg-transparent border-b border-orange-200 py-2 text-center text-2xl font-bold font-mono focus:outline-none"
                      />
                      <button 
                        type="button"
                        onClick={() => setStockAdjustment(prev => prev + 1)}
                        className="w-12 h-12 border border-orange-200 rounded-xl flex items-center justify-center bg-white hover:bg-orange-400 hover:text-white transition-all"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-gradient-to-r from-orange-400 to-amber-400 text-white py-4 font-bold uppercase tracking-widest rounded-xl hover:from-orange-500 hover:to-amber-500 transition-all active:scale-[0.98]"
                  >
                    Update Stock
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Print View Modal */}
      <AnimatePresence>
        {showPrintView && lastBillId && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-orange-900/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative bg-white text-black w-full max-w-md sm:max-w-lg p-6 sm:p-12 mx-2 sm:mx-0 overflow-y-auto max-h-[90vh] ..."
            >
              <div className="text-center border-b-2 border-black pb-8 mb-8">
                <h2 className="text-3xl font-bold tracking-tighter italic serif">GROCERY.SYS</h2>
                <p className="text-[10px] uppercase tracking-[0.2em] mt-2 font-sans">Official Invoice</p>
                <div className="mt-4 text-xs opacity-70">
                  <p>123 Market Street, Downtown</p>
                  <p>Phone: +91 98765 43210</p>
                </div>
              </div>

              <div className="flex justify-between text-xs mb-8 uppercase tracking-widest">
                <div>
                  <p className="opacity-50">Bill To:</p>
                  <p className="font-bold">{bills.find(b => b.id === lastBillId)?.customer_name || "General Customer"}</p>
                </div>
                <div className="text-right">
                  <p className="opacity-50">Bill ID:</p>
                  <p className="font-bold">#{lastBillId}</p>
                  <p className="opacity-50 mt-2">Date:</p>
                  <p className="font-bold">{new Date().toLocaleDateString()}</p>
                </div>
              </div>

              <table className="w-full text-xs mb-8">
                <thead className="border-b border-black">
                  <tr className="text-left uppercase tracking-widest font-bold">
                    <th className="py-2">Item</th>
                    <th className="py-2 text-center">Qty</th>
                    <th className="py-2 text-right">Price</th>
                    <th className="py-2 text-right">GST %</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {selectedBillItems.length > 0 ? selectedBillItems.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2">{item.name}</td>
                      <td className="py-2 text-center">{item.quantity}</td>
                      <td className="py-2 text-right">₹{item.price}</td>
                      <td className="py-2 text-right">{item.gst_percent}%</td>
                      <td className="py-2 text-right font-bold">
                        ₹{((item.quantity * item.price) * (1 + (item.gst_percent || 0) / 100)).toFixed(2)}
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center italic opacity-50">No items found for this bill.</td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="border-t-2 border-black pt-4 flex justify-between items-start">
                <div className="text-[10px] uppercase tracking-widest opacity-50">
                  <p>Thank you for shopping!</p>
                  <p>Visit again soon.</p>
                </div>
                <div className="text-right space-y-1">
                  <div className="flex justify-between gap-8 text-[10px] uppercase tracking-widest opacity-70">
                    <span>Subtotal</span>
                    <span>₹{bills.find(b => b.id === lastBillId)?.subtotal?.toFixed(2) || "0.00"}</span>
                  </div>
                  <div className="flex justify-between gap-8 text-[10px] uppercase tracking-widest opacity-70">
                    <span>Total GST</span>
                    <span>₹{bills.find(b => b.id === lastBillId)?.total_gst?.toFixed(2) || "0.00"}</span>
                  </div>
                  <div className="pt-2 border-t border-black/10">
                    <p className="text-[10px] uppercase tracking-widest font-bold">Grand Total</p>
                    <p className="text-3xl font-bold tracking-tighter italic">₹{bills.find(b => b.id === lastBillId)?.total_amount.toFixed(2) || "0.00"}</p>
                  </div>
                </div>
              </div>

              <div className="mt-12 flex gap-4 no-print">
                <button 
                  onClick={() => window.print()}
                  className="flex-1 bg-gradient-to-r from-orange-400 to-amber-400 text-white py-4 font-bold uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 hover:from-orange-500 hover:to-amber-500 transition-all active:scale-95 shadow-lg"
                >
                  <Printer size={18} /> Print Invoice
                </button>
                <button 
                  onClick={() => {
                    setShowPrintView(false);
                    setCart([]);
                    setSelectedBillItems([]);
                  }}
                  className="flex-1 border-2 border-orange-300 py-4 font-bold uppercase tracking-widest rounded-xl hover:bg-orange-50 text-orange-600 transition-all active:scale-95"
                >
                  Close
                </button>
              </div>

              <div className="mt-4 no-print">
                <button 
                  onClick={() => setShowWhatsAppModal(true)}
                  className="w-full bg-[#25D366] text-white py-4 font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#128C7E] transition-all active:scale-95 shadow-lg"
                >
                  <MessageCircle size={18} /> Share via WhatsApp
                </button>
              </div>

              <div className="mt-8 pt-4 border-t border-black/10 text-[8px] uppercase tracking-widest opacity-30 text-center hidden print:block">
                Generated on {new Date().toLocaleString()} • GROCERY.SYS v1.0
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* WhatsApp Sharing Modal */}
      <AnimatePresence>
        {showWhatsAppModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isSharing && setShowWhatsAppModal(false)}
              className="absolute inset-0 bg-orange-900/30 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white border-2 border-orange-200 w-full max-w-sm overflow-hidden"
            >
              <div className="bg-[#25D366] text-white p-4 flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <MessageCircle size={16} />
                  <h3 className="text-xs uppercase tracking-widest font-bold">WhatsApp Sharing</h3>
                </div>
                <button onClick={() => setShowWhatsAppModal(false)} disabled={isSharing}><X size={18} /></button>
              </div>
              
              <form onSubmit={handleWhatsAppShare} className="p-8 space-y-6">
                {shareSuccess ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center py-8 space-y-4"
                  >
                    <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                      <TrendingUp size={32} />
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-lg font-bold">WhatsApp Opened!</h4>
                      <p className="text-xs opacity-60 uppercase tracking-widest">Please press "Send" in WhatsApp to share the bill.</p>
                    </div>
                  </motion.div>
                ) : (
                  <>
                    <div className="text-center space-y-2">
                      <h4 className="text-xl font-bold tracking-tight italic serif">Share Bill #{lastBillId}</h4>
                      <p className="text-[10px] uppercase tracking-widest opacity-50">Enter Customer WhatsApp Number</p>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center border-b border-orange-200">
                        <span className="text-xl font-mono font-bold opacity-30 pr-2">+91</span>
                        <input 
                          required
                          type="tel" 
                          maxLength={10}
                          placeholder="10 DIGIT NUMBER"
                          value={whatsappNumber}
                          onChange={e => setWhatsappNumber(e.target.value.replace(/\D/g, ""))}
                          className="w-full bg-transparent py-3 text-left text-2xl font-bold font-mono focus:outline-none tracking-widest"
                          disabled={isSharing}
                          autoFocus
                        />
                      </div>
                    </div>

                    <button 
                      type="submit"
                      disabled={isSharing || whatsappNumber.length !== 10}
                      className="w-full bg-gradient-to-r from-orange-400 to-amber-400 text-white py-4 font-bold uppercase tracking-widest rounded-xl hover:from-orange-500 hover:to-amber-500 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isSharing ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : <MessageCircle size={18} />}
                      {isSharing ? "Opening..." : "Send via WhatsApp"}
                    </button>

                    <div className="flex gap-2">
                      <button 
                        type="button"
                        onClick={() => {
                          const bill = bills.find(b => b.id === lastBillId);
                          const date = new Date().toLocaleDateString();
                          const billText = `
*🧾 INVOICE: GROCERY.SYS*
--------------------------------
*Bill ID:* #${lastBillId}
*Date:* ${date}
*Customer:* ${bill?.customer_name || "General"}
--------------------------------
*Items:*
${selectedBillItems.map(item => `• ${(item as any).product_name || item.name} x ${item.quantity} = ₹${((item.quantity * item.price) * (1 + (item.gst_percent || 0) / 100)).toFixed(2)} (Incl. ${item.gst_percent || 0}% GST)`).join('\n')}
--------------------------------
*Subtotal: ₹${bill?.subtotal?.toFixed(2) || "0.00"}*
*Total GST: ₹${bill?.total_gst?.toFixed(2) || "0.00"}*
*GRAND TOTAL: ₹${bill?.total_amount.toFixed(2)}*
--------------------------------
_Thank you for shopping with us!_
                          `.trim();
                          navigator.clipboard.writeText(billText);
                          alert("Bill text copied to clipboard!");
                        }}
                        className="flex-1 border border-orange-200 py-3 text-[10px] font-bold uppercase tracking-widest hover:bg-orange-50 transition-all"
                      >
                        Copy Text
                      </button>
                      <button 
                        type="button"
                        onClick={() => setShowWhatsAppModal(false)}
                        className="flex-1 border border-orange-200 py-3 text-[10px] font-bold uppercase tracking-widest hover:bg-orange-50 transition-all"
                      >
                        Skip
                      </button>
                    </div>
                    
                    <p className="text-[9px] text-center opacity-40 uppercase tracking-[0.15em] leading-relaxed">
                      This method uses WhatsApp Click-to-Chat.<br/>No paid API required.
                    </p>
                  </>
                )}
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        .serif { font-family: 'Georgia', serif; }
      `}</style>
    </div>
  );
}