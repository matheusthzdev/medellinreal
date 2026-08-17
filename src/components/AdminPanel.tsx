import { useState, useEffect } from "react";
import { motion, AnimatePresence, Reorder } from "motion/react";
import { Plus, Trash2, Edit2, X, Save, LogIn, LogOut, ShieldCheck, ChevronRight, Users, Mail, Phone, UserPlus, Check, XCircle, Lock as LockIcon, Star, Key, Copy, MessageCircle, ArrowUp, ArrowDown, GripVertical, Gift, Megaphone } from "lucide-react";
import { auth, signInWithGoogle, logOut, db } from "../lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import { addProduct, updateProduct, deleteProduct, subscribeToProducts, Product, updateProductPositions } from "../services/productService";
import { addCustomer, updateCustomer, deleteCustomer, subscribeToCustomers, Customer, incrementLoyaltyPoints, getCustomerByPhone, subscribeToPasswordResetLogs, deletePasswordResetLog, PasswordResetLog } from "../services/userService";
import { addInfluencer, updateInfluencer, deleteInfluencer, subscribeToInfluencers, Influencer } from "../services/influencerService";
import { subscribeToOrders, getOrderByCode, confirmOrder, deleteOrder, createOrder, generateOrderId, Order } from "../services/orderService";
import { cn, formatPhone } from "@/src/lib/utils";
import { Camera, Instagram, CheckCircle2, AlertCircle, ShoppingCart, TrendingUp, Package, Eye, Search, Clock, Link2, ChevronDown, ShoppingBag, Receipt, Wallet, ArrowDownCircle, ArrowUpCircle, History, Landmark, Zap, Wifi, CreditCard, UserCircle, Sparkles, RotateCw, RefreshCw, Building, Globe, Box, AlertTriangle } from "lucide-react";
import { addMovement, updateMovement, deleteMovement, subscribeToMovements, Movement } from "../services/movementService";
import { addBatch, subscribeToBatches, getAvailableBatchesForProduct, updateBatchQuantity, deleteBatch, Batch } from "../services/batchService";
import { subscribeToWarrantyClaims, updateClaimStatus, WarrantyClaim, WarrantyStatus } from "../services/warrantyService";
import { subscribeToAccessKeys, createAccessKey, deleteAccessKey, AccessKey } from "../services/accessKeyService";
import { subscribeToCoupons, createCoupon, deleteCoupon, Coupon } from "../services/couponService";
import { subscribeToBanners, addBanner, updateBanner, deleteBanner, Banner } from "../services/bannerService";
import { subscribeToMaterials, updateMaterialStock, consumeMaterial, initializeMaterials, OperationalMaterial } from "../services/materialService";
import {
  subscribeToConsignmentPartners,
  addConsignmentPartner,
  deleteConsignmentPartner,
  transferToPartner,
  registerConsignmentSale,
  confirmConsignmentPayment,
  removeFromPartnerShelf,
  subscribeToConsignmentMovements,
  updateConsignmentPartner,
  ConsignmentPartner,
  ConsignmentMovement,
  ConsignedItem
} from "../services/consignmentService";
import {
  subscribeToGeneralStats,
  incrementGeneralProducts,
  incrementGeneralBags,
  incrementGeneralStickers,
  GeneralStats
} from "../services/settingsService";
import {
  getDocs,
  onSnapshot,
  updateDoc,
  doc,
  query,
  collection,
  where,
  orderBy,
  Timestamp,
  arrayUnion
} from "firebase/firestore";

const ADMIN_EMAIL = "mathgamermine@gmail.com";

export function AdminPanel() {
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Omit<Product, "id" | "createdAt" | "updatedAt">>({
    name: "",
    brand: "",
    puffs: "",
    battery: "",
    description: "",
    features: [],
    flavors: [],
    flavorStock: {},
    price: "",
    purchasePrice: "",
    imageUrl: "",
    flavorImages: {}
  });
  const [materials, setMaterials] = useState<OperationalMaterial[]>([]);
  const [generalStats, setGeneralStats] = useState<GeneralStats>({ bags: 257, stickers: 520, products: 342, updatedAt: null });
  const [newFeature, setNewFeature] = useState("");
  const [newFlavor, setNewFlavor] = useState("");
  const [newFlavorStock, setNewFlavorStock] = useState<number>(0);
  const parsePrice = (str: any) => {
    if (str === null || str === undefined) return 0;
    if (typeof str === 'number') return str;
    return parseFloat(str.toString().replace(/[^\d,-]/g, '').replace(',', '.')) || 0;
  };
  // 🛠️ ORDER CORRECTION CENTER STATES
  const [isEditingOrder, setIsEditingOrder] = useState<boolean>(false);
  const [editingOrderData, setEditingOrderData] = useState<Order | null>(null);
  const [correctionTargetType, setCorrectionTargetType] = useState<'financial' | 'inventory'>('financial');
  const [showCorrectionAudit, setShowCorrectionAudit] = useState<boolean>(false);
  const [correctionBatchSync, setCorrectionBatchSync] = useState<boolean>(false);

  // 🔄 RECALCULATION LOGIC
  const handleRecalculateOrderCosts = () => {
    if (!editingOrderData) return;

    const updatedItems = editingOrderData.items.map(item => {
      const product = products.find(p => p.id === item.productId);

      // Look up current cost (Priority: Product purchasePrice > Latest Batch)
      let currentDefinedCost = parsePrice(product?.purchasePrice) || 0;
      if (currentDefinedCost === 0) {
        const productBatches = batches.filter(b => b.productId === item.productId);
        if (productBatches.length > 0) {
          currentDefinedCost = productBatches[0].unitCost;
        }
      }

      const unitPrice = parsePrice(item.price);
      return {
        ...item,
        unitCost: currentDefinedCost,
        unitProfit: unitPrice - currentDefinedCost
      };
    });

    setEditingOrderData({
      ...editingOrderData,
      items: updatedItems
    });
  };

  const handleUpdateOrder = async () => {
    if (!editingOrderData || !lookupOrder) return;

    // 🕵️ AUDIT LOGGING
    const changes: any[] = [];
    const now = Timestamp.now();

    // Check Tipo
    if (editingOrderData.tipo !== lookupOrder.tipo) {
      changes.push({ field: 'tipo', oldValue: lookupOrder.tipo, newValue: editingOrderData.tipo, type: 'financial' });
    }
    // Check Shipping
    if (editingOrderData.actualShippingCost !== lookupOrder.actualShippingCost) {
      changes.push({ field: 'shipping', oldValue: lookupOrder.actualShippingCost, newValue: editingOrderData.actualShippingCost, type: 'financial' });
    }
    // Check Items (Costs & Prices)
    editingOrderData.items.forEach((item, idx) => {
      const oldItem = lookupOrder.items[idx];
      if (oldItem) {
        if (item.unitCost !== oldItem.unitCost) {
          changes.push({
            field: `item[${idx}].unitCost`,
            oldValue: oldItem.unitCost,
            newValue: item.unitCost,
            type: 'financial'
          });
        }
        if (parsePrice(item.price) !== parsePrice(oldItem.price)) {
          changes.push({
            field: `item[${idx}].price`,
            oldValue: oldItem.price,
            newValue: item.price,
            type: 'financial'
          });
        }
      }
    });

    if (changes.length === 0) {
      alert("Nenhuma alteração detectada.");
      return;
    }

    const confirmMsg = correctionBatchSync
      ? "⚠️ ATENÇÃO: Esta alteração vai sincronizar com o ESTOQUE FÍSICO. Confirmar?"
      : "✅ Esta alteração afetará apenas o FINANCEIRO. O estoque físico permanecerá inalterado. Confirmar?";

    if (!window.confirm(confirmMsg)) return;

    try {
      const newHistoryItem = {
        date: now,
        user: user?.email || 'Admin',
        changes
      };

      const orderRef = doc(db, "orders", lookupOrder.id);
      await updateDoc(orderRef, {
        tipo: editingOrderData.tipo,
        actualShippingCost: editingOrderData.actualShippingCost,
        items: editingOrderData.items,
        editHistory: arrayUnion(newHistoryItem),
        updatedAt: now
      });

      alert("Pedido atualizado com sucesso! O dashboard refletirá as mudanças em instantes.");

      // Update local state to reflect changes in UI immediately
      setLookupOrder({
        ...lookupOrder,
        ...editingOrderData,
        editHistory: [...(lookupOrder.editHistory || []), newHistoryItem]
      });
      setIsEditingOrder(false);
    } catch (e) {
      console.error(e);
      alert("Erro ao salvar alterações.");
    }
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val).replace(/\s/g, '');

  interface ParsedAIGroup {
    brand: string;
    name: string;
    cost: number;
    sell: number;
    flavors: Array<{ f: string; q: number }>;
  }

  const parseAiBatchText = (text: string): ParsedAIGroup[] => {
    if (!text || !text.trim()) return [];
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const groups: ParsedAIGroup[] = [];
    let currentGroup: ParsedAIGroup | null = null;

    for (const line of lines) {
      const isHeader = /COMPRA/i.test(line) || (/VENDA/i.test(line) && /R\$/i.test(line)) || (/^\*[^*]+\*/.test(line) && /\d+/.test(line));

      if (isHeader) {
        if (currentGroup && currentGroup.flavors.length > 0) {
          groups.push(currentGroup);
        }

        let cost = 0;
        const costMatch = line.match(/(?:VALOR\s+DE\s+)?COMPRA\s*(?:\(?\s*R?\$?\s*([0-9]+(?:[.,][0-9]{1,2})?)\s*\)?)/i) 
                       || line.match(/COMPRA[:\s]+(?:R\$\s*)?([0-9]+(?:[.,][0-9]{1,2})?)/i)
                       || line.match(/\(\s*R?\$?\s*([0-9]+(?:[.,][0-9]{1,2})?)\s*\)/i);
        if (costMatch) {
          cost = parseFloat(costMatch[1].replace(',', '.'));
        }

        let sell = 0;
        const sellMatch = line.match(/(?:VALOR\s+DE\s+)?VENDA\s*(?:\(?\s*R?\$?\s*([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:R\$)?\s*\)?)/i)
                       || line.match(/VENDA[:\s]+(?:R\$\s*)?([0-9]+(?:[.,][0-9]{1,2})?)/i)
                       || line.match(/([0-9]+(?:[.,][0-9]{1,2})?)\s*R\$/i);
        if (sellMatch) {
          sell = parseFloat(sellMatch[1].replace(',', '.'));
        }

        let rawName = line;
        const asteriskMatch = line.match(/^\*([^*]+)/);
        if (asteriskMatch) {
          rawName = asteriskMatch[1];
        }
        rawName = rawName.replace(/VALOR\s+DE\s+COMPRA.*/i, '')
                         .replace(/COMPRA.*/i, '')
                         .replace(/VALOR\s+DE\s+VENDA.*/i, '')
                         .replace(/VENDA.*/i, '')
                         .replace(/\*+/g, '')
                         .trim();

        if (!rawName) {
          rawName = line.split(/VALOR|COMPRA|VENDA/i)[0].replace(/\*+/g, '').trim();
        }

        const upperName = rawName.toUpperCase();
        let brand = "OUTROS";
        if (upperName.includes("IGNITE")) brand = "IGNITE";
        else if (upperName.includes("ELFBAR") || upperName.includes("ELF BAR")) brand = "ELFBAR";
        else if (upperName.includes("OXBAR") || upperName.includes("OX BAR")) brand = "OXBAR";
        else if (upperName.includes("LOST MARY")) brand = "LOST MARY";
        else if (upperName.includes("ZOMO")) brand = "ZOMO";
        else if (upperName.includes("VAPORESSO")) brand = "VAPORESSO";
        else if (upperName.includes("GEEKBAR") || upperName.includes("GEEK BAR")) brand = "GEEKBAR";
        else if (upperName.includes("POD")) brand = "POD";
        else {
          const firstWord = rawName.split(' ')[0];
          if (firstWord) brand = firstWord.toUpperCase();
        }

        currentGroup = {
          brand,
          name: rawName,
          cost,
          sell,
          flavors: []
        };
      } else if (currentGroup) {
        const flavorMatch = line.match(/^[-*•]?\s*(\d+)\s*[xX\-•*]?\s*(.+?)[.\s]*$/);
        if (flavorMatch) {
          const qty = parseInt(flavorMatch[1], 10);
          let flavorName = flavorMatch[2].trim().replace(/\.+$/, '').trim();
          if (qty > 0 && flavorName) {
            currentGroup.flavors.push({ f: flavorName, q: qty });
          }
        }
      }
    }

    if (currentGroup && currentGroup.flavors.length > 0) {
      groups.push(currentGroup);
    }

    return groups;
  };

  const renderHistoryList = (history: any[]) => (
    <div className="mt-8 space-y-3 py-4 border-t border-white/10 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar animate-in fade-in slide-in-from-top-4 duration-500">
      <h5 className="text-[8px] uppercase tracking-[0.4em] text-white/20 font-black mb-4 flex items-center gap-2">
        <History className="w-3 h-3" /> Histórico de Transações
      </h5>
      {[...history].sort((a, b) => b.date.getTime() - a.date.getTime()).map((h, i) => (
        <div key={i} className="flex justify-between items-center text-[9px] py-1 opacity-60 hover:opacity-100 transition-opacity">
          <div className="flex flex-col gap-0.5">
            <span className="text-white font-black uppercase tracking-widest">{h.label.replace(/^LOTE /, "LOTE:")}</span>
            <span className="text-[7px] text-white/20 font-bold">{h.date.toLocaleDateString('pt-BR')}</span>
          </div>
          <span className={cn(
            "font-mono font-black",
            h.type === 'plus' ? "text-green-400" : "text-red-400"
          )}>
            {h.type === 'plus' ? '+' : '-'}{formatCurrency(h.amount)}
          </span>
        </div>
      ))}
      {history.length === 0 && (
        <p className="text-[8px] uppercase tracking-widest text-white/10 text-center py-4">Sem registros no período</p>
      )}
    </div>
  );
  const [activeTab, setActiveTab] = useState<"products" | "customers" | "influencers" | "requests" | "sales" | "dashboard" | "financial" | "inventory" | "garantias" | "banners" | "coupons" | "consignment">("sales");
  const [dashboardUnlocked, setDashboardUnlocked] = useState(false);
  const [dashboardPassword, setDashboardPassword] = useState("");
  const [chartPeriod, setChartPeriod] = useState<"semana" | "quinzena" | "mes">("mes");
  const [dashboardMonth, setDashboardMonth] = useState(new Date().getMonth());
  const [dashboardYear, setDashboardYear] = useState(new Date().getFullYear());
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [selectedQuinzena, setSelectedQuinzena] = useState<1 | 2>(1);

  const [movements, setMovements] = useState<Movement[]>([]);
  const [selectedMovements, setSelectedMovements] = useState<string[]>([]);
  const [isAddingMovement, setIsAddingMovement] = useState(false);
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [editingMovementId, setEditingMovementId] = useState<string | null>(null);
  const [movementFormData, setMovementFormData] = useState<Omit<Movement, "id" | "createdAt">>({
    type: "outra_despesa",
    description: "",
    amount: 0,
    date: Timestamp.now(),
    category: "manual_expense",
    observation: ""
  });
  const [batches, setBatches] = useState<Batch[]>([]);
  const [isAddingBatch, setIsAddingBatch] = useState(false);
  const [batchFormData, setBatchFormData] = useState<{
    productId: string;
    productName: string;
    flavor: string;
    initialQuantity: number;
    totalCost: number;
  }>({
    productId: "",
    productName: "",
    flavor: "",
    initialQuantity: 1,
    totalCost: 0
  });
  const [batchUnitPrice, setBatchUnitPrice] = useState<number>(0);
  const [aiBatchText, setAiBatchText] = useState<string>("");
  const [batchItems, setBatchItems] = useState<Array<{
    productId: string;
    productName: string;
    flavor: string;
    initialQuantity: number;
    totalCost: number;
    unitPrice: number;
  }>>(() => {
    const saved = localStorage.getItem("mdl_batch_pending");
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem("mdl_batch_pending", JSON.stringify(batchItems));
  }, [batchItems]);

  const [consignmentPartners, setConsignmentPartners] = useState<ConsignmentPartner[]>([]);
  const [consignmentMovements, setConsignmentMovements] = useState<ConsignmentMovement[]>([]);
  const [isAddingConsignmentPartner, setIsAddingConsignmentPartner] = useState(false);
  const [newPartnerData, setNewPartnerData] = useState({ name: "" });
  const [isConsignmentTransferModalOpen, setIsConsignmentTransferModalOpen] = useState(false);
  const [isConsignmentSaleModalOpen, setIsConsignmentSaleModalOpen] = useState(false);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [consignmentTransferData, setConsignmentTransferData] = useState({ productId: "", flavor: "", quantity: 1, price: "" });
  const [consignmentSaleItems, setConsignmentSaleItems] = useState<Array<{ productId: string, flavor: string, quantity: number, price: string }>>([{ productId: "", flavor: "", quantity: 1, price: "" }]);



  // Warranty Management State
  const [warrantyClaims, setWarrantyClaims] = useState<WarrantyClaim[]>([]);

  const [warrantyStatusFilter, setWarrantyStatusFilter] = useState<WarrantyStatus | 'all'>('all');
  const [warrantySelectedClaim, setWarrantySelectedClaim] = useState<WarrantyClaim | null>(null);
  const [warrantyAdminNotes, setWarrantyAdminNotes] = useState('');
  const [warrantyReplacementCode, setWarrantyReplacementCode] = useState('');
  const [warrantyReplacementForm, setWarrantyReplacementForm] = useState<{
    claimId: string;
    productId: string;
    productName: string;
    flavor: string;
    productCost: string;
    shippingCost: string; // Valor descontado do envio (saída real do caixa)
    customerPaidShipping: boolean;
    shippingPaidByCustomer: string; // Valor pago pelo cliente (entrada)
  } | null>(null);
  const [warrantyReplacementLoading, setWarrantyReplacementLoading] = useState(false);

  // Access Keys State
  const [accessKeys, setAccessKeys] = useState<AccessKey[]>([]);
  const [accessKeyFilter, setAccessKeyFilter] = useState<"all" | "active" | "used" | "expired">("all");
  const [newKeyLabel, setNewKeyLabel] = useState("");
  const [newKeyHours, setNewKeyHours] = useState(48);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [isGeneratingKey, setIsGeneratingKey] = useState(false);
  const [isSortingModalOpen, setIsSortingModalOpen] = useState(false);

  // Partner Coupons State
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [newCouponPartner, setNewCouponPartner] = useState("");
  const [newCouponDays, setNewCouponDays] = useState(30);
  const [newCouponType, setNewCouponType] = useState<"shipping" | "amount" | "percentage">("shipping");
  const [newCouponValue, setNewCouponValue] = useState(0);
  const [newCouponCategory, setNewCouponCategory] = useState<"partner" | "medellin">("partner");
  const [generatedCoupon, setGeneratedCoupon] = useState<string | null>(null);
  const [isGeneratingCoupon, setIsGeneratingCoupon] = useState(false);

  const handleIncrementCouponUsage = async (couponId: string, currentCount: number) => {
    try {
      const couponRef = doc(db, "coupons", couponId);
      await updateDoc(couponRef, {
        usageCount: (currentCount || 0) + 1
      });
    } catch (error) {
      console.error("Error incrementing coupon usage:", error);
      alert("Erro ao incrementar uso do cupom.");
    }
  };
  const [tempProductsOrder, setTempProductsOrder] = useState<Product[]>([]);
  const [editingPartnerId, setEditingPartnerId] = useState<string | null>(null);
  const [editingPartnerName, setEditingPartnerName] = useState("");

  // Banners State
  const [banners, setBanners] = useState<Banner[]>([]);
  const [bannerFormData, setBannerFormData] = useState<Omit<Banner, "id" | "createdAt" | "updatedAt">>({
    imageUrl: "",
    link: "",
    active: true,
    order: 0
  });

  const [customerFormData, setCustomerFormData] = useState<Omit<Customer, "id" | "createdAt" | "lastLogin">>({
    name: "",
    username: "",
    instagram: "",
    email: "",
    phone: "",
    status: "active",
    referralType: "",
    internalNotes: "",
    referredBy: "",
    referredByCode: "",
    referredByName: "",
    referredByIdentity: "",
    referredByType: "customer",
  });
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [passwordResetLogs, setPasswordResetLogs] = useState<PasswordResetLog[]>([]);

  useEffect(() => {
    const unsub = subscribeToPasswordResetLogs(setPasswordResetLogs);
    return () => unsub();
  }, []);

  const formatResetLogDate = (dateVal: any) => {
    if (!dateVal) return "";
    let d: Date;
    if (typeof dateVal?.toDate === 'function') {
      d = dateVal.toDate();
    } else if (dateVal instanceof Date) {
      d = dateVal;
    } else if (typeof dateVal === 'number') {
      d = new Date(dateVal);
    } else {
      d = new Date(dateVal);
    }
    if (isNaN(d.getTime())) return "";
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear()).slice(-2);
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year}, ${hours}:${mins}`;
  };

  const effectiveResetLogs = (() => {
    const list: Array<{ id: string; customerId?: string; customerName: string; phone: string; resetAt: any; isFromCustomerDoc?: boolean; seen?: boolean }> = passwordResetLogs.map(l => ({
      id: l.id,
      customerId: l.customerId,
      customerName: l.customerName || "Cliente",
      phone: l.phone || "",
      resetAt: l.resetAt,
      isFromCustomerDoc: false,
      seen: l.seen
    }));

    customers.forEach(c => {
      if (c.lastPasswordResetAt) {
        const cleanPhone = (c.phone || "").replace(/\D/g, "");
        const exists = list.some(l => (l.customerId && l.customerId === c.id) || (cleanPhone && l.phone.replace(/\D/g, "") === cleanPhone));
        if (!exists) {
          list.push({
            id: `cust_${c.id}`,
            customerId: c.id,
            customerName: c.name || "Cliente",
            phone: c.phone || "",
            resetAt: c.lastPasswordResetAt,
            isFromCustomerDoc: true,
            seen: c.passwordResetSeen
          });
        }
      }
    });

    list.sort((a, b) => {
      const getMillis = (item: any) => {
        if (!item?.resetAt) return 0;
        if (typeof item.resetAt?.toMillis === 'function') return item.resetAt.toMillis();
        if (item.resetAt instanceof Date) return item.resetAt.getTime();
        const p = new Date(item.resetAt).getTime();
        return isNaN(p) ? 0 : p;
      };
      return getMillis(b) - getMillis(a);
    });

    return list;
  })();
  const [customerFilterMode, setCustomerFilterMode] = useState<"all" | "active" | "inactive">("all");
  const [customerSearch, setCustomerSearch] = useState("");
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [influencerFormData, setInfluencerFormData] = useState<Omit<Influencer, "id" | "createdAt" | "updatedAt">>({
    name: "",
    instagram: "",
    status: "active"
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderCodeInput, setOrderCodeInput] = useState("");
  const [lookupOrder, setLookupOrder] = useState<Order | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [isManualOrderModalOpen, setIsManualOrderModalOpen] = useState(false);
  const [manualOrderData, setManualOrderData] = useState({
    items: [{ productId: "", flavor: "", quantity: 1, price: "CORTESIA (Fidelidade)" }],
    envio: "20,00",
    tipo: "parceria" as "parceria" | "fidelidade" | "perda" | "garantia",
    link: "",
    bagsUsed: 0,
    stickersUsed: 0
  });
  const [claimingCustomerId, setClaimingCustomerId] = useState<string | null>(null);

  const [isExternalPurchaseModalOpen, setIsExternalPurchaseModalOpen] = useState(false);
  const [externalPurchaseData, setExternalPurchaseData] = useState({
    customerId: "",
    productId: "",
    flavor: "",
    quantity: 1,
    purchaseDate: new Date().toISOString().split('T')[0],
  });

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderFilter, setOrderFilter] = useState<"all" | "pending" | "confirmed">("all");
  const [passLogin, setPassLogin] = useState(false);
  const [loginFields, setLoginFields] = useState({ user: "", pass: "" });
  const [selectedCustomerProfile, setSelectedCustomerProfile] = useState<Customer | null>(null);
  const [historyCardExpanded, setHistoryCardExpanded] = useState<"none" | "stock" | "profit" | "shipping" | "costs">("none");
  const [isTokenImporterOpen, setIsTokenImporterOpen] = useState(false);
  const [tokenImportText, setTokenImportText] = useState("");

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    const storedAuth = localStorage.getItem("mdl_admin_session");
    if (storedAuth === "active") {
      setPassLogin(true);
      // Garante que o Firebase esteja autenticado ao recarregar
      import("firebase/auth").then(({ signInAnonymously }) => {
        signInAnonymously(auth).catch(e => console.error("Erro ao renovar login anônimo:", e));
      });
    }

    const unsubscribeProducts = subscribeToProducts((fetchedProducts) => {
      setProducts(fetchedProducts);
    });

    const unsubscribeOrders = subscribeToOrders((fetchedOrders) => {
      setOrders(fetchedOrders);
    });

    return () => {
      unsubscribeAuth();
      unsubscribeProducts();
      unsubscribeOrders();
    };
  }, []);

  useEffect(() => {
    const unsubMovements = subscribeToMovements(setMovements);
    const unsubBatches = subscribeToBatches(setBatches);
    const unsubMaterials = subscribeToMaterials(setMaterials);
    const unsubGeneralStats = subscribeToGeneralStats(setGeneralStats);
    const unsubOrders = subscribeToOrders(setOrders);

    return () => {
      unsubMovements();
      unsubBatches();
      unsubMaterials();
      unsubGeneralStats();
      unsubOrders();
    };
  }, []);

  // Always load customers so loyalty data is available system-wide
  useEffect(() => {
    const unsubscribeCustomers = subscribeToCustomers((fetched) => setCustomers(fetched));
    return () => unsubscribeCustomers();
  }, [user]);

  // Load warranty claims
  useEffect(() => {
    const unsub = subscribeToWarrantyClaims((claims) => setWarrantyClaims(claims));
    return () => unsub();
  }, []);

  // Load access keys
  useEffect(() => {
    const unsub = subscribeToAccessKeys((keys) => setAccessKeys(keys));
    return () => unsub();
  }, []);

  // Load banners
  useEffect(() => {
    const unsub = subscribeToBanners((fetched) => setBanners(fetched));
    return () => unsub();
  }, []);

  useEffect(() => {
    console.log("Iniciando assinaturas de consignação...");
    const unsubP = subscribeToConsignmentPartners(setConsignmentPartners);
    const unsubM = subscribeToConsignmentMovements(setConsignmentMovements);
    return () => {
      unsubP();
      unsubM();
    };
  }, []);

  // Load coupons
  useEffect(() => {
    const unsub = subscribeToCoupons((fetched) => setCoupons(fetched));
    return () => unsub();
  }, []);

  // Load operational materials
  useEffect(() => {
    const unsub = subscribeToMaterials((fetched) => setMaterials(fetched));
    return () => unsub();
  }, []);



  useEffect(() => {
    let unsubscribeInfluencers: (() => void) | undefined;
    if (activeTab === "influencers") {
      unsubscribeInfluencers = subscribeToInfluencers((fetched) => setInfluencers(fetched));
    }
    return () => {
      unsubscribeInfluencers?.();
    };
  }, [activeTab]);

  const handleLookupOrder = async () => {
    const code = orderCodeInput.trim();
    if (!code) return;

    setLookupLoading(true);
    setLookupError("");
    setLookupOrder(null);

    try {
      // Use the sanitized search from orderService
      const order = await getOrderByCode(code);
      if (order) {
        setLookupOrder(order);
      } else {
        setLookupError(`O pedido "${code.toUpperCase()}" não foi encontrado. Certifique-se de que o pedido foi finalizado no WhatsApp.`);
      }
    } catch (e) {
      console.error("Lookup error:", e);
      setLookupError("Erro técnico ao buscar pedido. Tente novamente.");
    } finally {
      setLookupLoading(false);
    }
  };

  const handleTokenBatchImport = async () => {
    if (!selectedCustomerProfile) return;

    // Regex to match patterns like "X/10", "X/20", etc.
    const lines = tokenImportText.split('\n').filter(l => l.trim() !== "");
    let addedCount = 0;

    lines.forEach(line => {
      // Check for the pattern "Number/Number" which usually indicates a token count in the list
      if (/\d+\/\d+/.test(line)) {
        addedCount++;
      }
    });

    if (addedCount > 0) {
      try {
        await incrementLoyaltyPoints(selectedCustomerProfile.id, addedCount);

        // Log to internal notes
        const currentNotes = selectedCustomerProfile.internalNotes || "";
        const timestamp = new Date().toLocaleString('pt-BR');
        const newNotes = currentNotes + `\n[${timestamp}] Importação Automática: +${addedCount} Tokens (via lista).`;

        await updateCustomer(selectedCustomerProfile.id, { internalNotes: newNotes });

        alert(`Sucesso! ${addedCount} tokens creditados para ${selectedCustomerProfile.name}.`);
        setIsTokenImporterOpen(false);
        setTokenImportText("");
      } catch (error) {
        console.error("Erro na importação:", error);
        alert("Erro ao processar a importação.");
      }
    } else {
      alert("Nenhum token válido encontrado. Verifique se as linhas contêm o formato 'X/10'.");
    }
  };

  const handleUpdateGeneralStats = async (type: 'bags' | 'stickers' | 'products') => {
    const labels = {
      bags: 'Sacolas',
      stickers: 'Adesivos',
      products: 'Produtos'
    };
    const val = window.prompt(`Adicionar quantidade à Relação Geral de ${labels[type]}:`, "50");
    if (val !== null) {
      const amount = parseInt(val);
      if (isNaN(amount) || amount <= 0) {
        alert("Por favor, insira um número válido maior que zero.");
        return;
      }
      try {
        if (type === 'bags') await incrementGeneralBags(amount);
        if (type === 'stickers') await incrementGeneralStickers(amount);
        if (type === 'products') await incrementGeneralProducts(amount);
        alert(`✅ Adicionado ${amount} à Relação Geral de ${labels[type]}!`);
      } catch (e) {
        console.error(e);
        alert("Erro ao atualizar estatísticas.");
      }
    }
  };

  const handleConfirmOrder = async (order: Order) => {
    if (!window.confirm(`Confirmar registro no Volume de Vendas e dar baixa no estoque para o pedido ${order.orderId}?`)) return;

    const isPickup = order.deliveryType === 'pickup' ||
      (order.shippingDiscount !== undefined && order.shippingDiscount >= 20) ||
      order.couponCode === 'RETIRADA' ||
      order.clientInfo?.observations?.toUpperCase().includes('RETIRADA');

    let defaultShipping = isPickup ? "0,00" : "20,00";
    let actualShippingCost = "R$ " + defaultShipping;

    const shippingPrompt = window.prompt("Qual foi o custo REAL do frete pago ao entregador?", defaultShipping);
    if (shippingPrompt !== null) {
      actualShippingCost = "R$ " + shippingPrompt;
    } else {
      actualShippingCost = "R$ " + defaultShipping;
    }

    let bagsUsed = 0;
    let stickersUsed = 0;
    const bagsPrompt = window.prompt("Quantas SACOLAS foram enviadas no pedido?", "0");
    if (bagsPrompt !== null) bagsUsed = parseInt(bagsPrompt) || 0;
    const stickersPrompt = window.prompt("Quantos ADESIVOS foram enviados no pedido?", "0");
    if (stickersPrompt !== null) stickersUsed = parseInt(stickersPrompt) || 0;

    try {
      const enrichedItems = [...order.items];

      // Consume operational materials
      if (bagsUsed > 0) await consumeMaterial("sacolas", bagsUsed);
      if (stickersUsed > 0) await consumeMaterial("adesivos", stickersUsed);

      // Process each item to find batches or fallback to product cost
      for (let i = 0; i < enrichedItems.length; i++) {
        const item = enrichedItems[i];
        let qtyNeeded = item.quantity || 1;

        // 1. Get Visual Stock source of truth (the number the user sees in the UI)
        const product = products.find(p => p.id === item.productId);
        const stockKeys = product && product.flavorStock ? Object.keys(product.flavorStock) : [];
        const matchedKey = stockKeys.find(k => k.trim().toLowerCase() === item.flavor.trim().toLowerCase()) || item.flavor;
        const visualStock = (product && product.flavorStock) ? (product.flavorStock[matchedKey] || 0) : 0;

        // 2. Validate against Visual Stock primarily (user is never blocked if he sees the units in the UI)
        if (visualStock < qtyNeeded) {
          throw new Error(`Estoque insuficiente no cadastro para ${item.productName} (${item.flavor}). Disponível: ${visualStock}, Necessário: ${qtyNeeded}`);
        }

        // 3. Look up Batches for deduction and cost tracking
        const availableBatches = await getAvailableBatchesForProduct(item.productId, item.flavor);
        const totalInBatches = availableBatches.reduce((acc, b) => acc + b.currentQuantity, 0);

        let batchInfo = "";
        let usedBatchId = "";
        let totalCostForThisItem = 0;
        let remainingToFill = qtyNeeded;

        // 4. Drain existing batches first (FIFO)
        for (const batch of availableBatches) {
          if (remainingToFill <= 0) break;
          const take = Math.min(batch.currentQuantity, remainingToFill);
          await updateBatchQuantity(batch.id, take);

          usedBatchId = batch.id;
          batchInfo = batch.batchCode;
          totalCostForThisItem += (batch.unitCost * take);
          remainingToFill -= take;
        }

        // 5. Fallback for units not covered by batches (manual stock adjustment case)
        if (remainingToFill > 0) {
          const fallbackUnitCost = parsePrice(product?.purchasePrice) || 0;
          totalCostForThisItem += (fallbackUnitCost * remainingToFill);
          if (!batchInfo) batchInfo = "AJUSTE MANUAL";
        }

        const avgUnitCost = totalCostForThisItem / qtyNeeded;
        const unitPrice = parsePrice(item.price);

        // Enrich item
        enrichedItems[i] = {
          ...item,
          batchId: usedBatchId || "manual_fallback",
          batchCode: batchInfo,
          unitCost: avgUnitCost,
          unitProfit: unitPrice - avgUnitCost
        };
      }

      // Update flavorStock on product doc (legacy compatibility/visual)
      const productStockMap: Record<string, Record<string, number>> = {};
      for (const item of order.items) {
        const product = products.find(p => p.id === item.productId);
        if (product && product.flavorStock) {
          if (!productStockMap[product.id]) productStockMap[product.id] = { ...product.flavorStock };
          const stockKeys = Object.keys(productStockMap[product.id]);
          const matchedKey = stockKeys.find(k => k.trim().toLowerCase() === item.flavor.trim().toLowerCase()) || item.flavor;
          const currentStock = productStockMap[product.id][matchedKey] || 0;
          productStockMap[product.id][matchedKey] = Math.max(0, currentStock - (item.quantity || 1));
        }
      }

      for (const [productId, newStock] of Object.entries(productStockMap)) {
        await updateProduct(productId, { flavorStock: newStock });
      }

      // Update Order with enriched items and status
      const orderRef = doc(db, "orders", order.id);
      await updateDoc(orderRef, {
        status: "confirmed",
        confirmedAt: Timestamp.now(),
        actualShippingCost,
        items: enrichedItems,
        bagsUsed,
        stickersUsed
      });

      // 🎁 FIDELITY & CUSTOMER UPDATES
      // ... (existing logic continues)
      if (order.clientInfo.phone) {
        try {
          const { getCustomerByPhone, incrementLoyaltyPoints, updateCustomer, getCustomerByUsername } = await import("../services/userService");
          const { markCouponAsUsed } = await import("../services/couponService");

          let customer = null;
          if (order.customerId) {
            const { doc, getDoc } = await import("firebase/firestore");
            const snap = await getDoc(doc(db, "customers", order.customerId));
            if (snap.exists()) {
              customer = { id: snap.id, ...snap.data() } as any;
            }
          }

          if (!customer && order.customerUsername) {
            customer = await getCustomerByUsername(order.customerUsername);
          }

          if (!customer && order.clientInfo.phone) {
            customer = await getCustomerByPhone(order.clientInfo.phone);
          }

          if (customer) {
            // Mark coupon as used if any
            if (order.couponCode) {
              await markCouponAsUsed(order.couponCode, order.clientInfo.phone);
            }

            // Promote Lead to Client
            if (customer.type === "lead" || !customer.type) {
              await updateCustomer(customer.id, { type: "client" });
            }

            // Calculate how many actual physical sales happened (exclude rewards, losses, marketing)
            const purchaseQty = (order.tipo === 'venda' || order.tipo === 'fidelidade') ? order.items.filter(i => parsePrice(i.price) > 0 && !i.price.includes("CORTESIA") && !i.price.includes("PERDA")).reduce((acc, i) => acc + (i.quantity || 1), 0) : 0;

            // Increment points
            if (purchaseQty > 0) {
              await incrementLoyaltyPoints(customer.id, purchaseQty);
            }

            // If it was a fidelity claim, subtract tokens based on how many cortesias
            if (order.tipo === "fidelidade") {
              const cortesiaQty = order.items.filter((i: any) => i.price.includes("CORTESIA")).reduce((acc: number, i: any) => acc + (i.quantity || 1), 0);
              const pointsToSubtract = Math.max(10, cortesiaQty * 10);
              const newPoints = Math.max(0, (customer.loyaltyPoints || 0) + purchaseQty - pointsToSubtract);
              await updateCustomer(customer.id, {
                loyaltyPoints: newPoints,
                totalPurchases: (customer.totalPurchases || 0) + purchaseQty
              });
            } else {
              // Just update the total purchases if it wasn't a claim
              await updateCustomer(customer.id, {
                totalPurchases: (customer.totalPurchases || 0) + purchaseQty
              });
            }
          }
        } catch (ef) {
          console.error("Erro ao atualizar pontos do cliente:", ef);
        }
      }

      setLookupOrder(null);
      setOrderCodeInput("");
      alert(`Volume de Vendas MR-${order.orderId} confirmado com sucesso! Lotes baixados.`);
    } catch (e: any) {
      console.error("Erro ao confirmar:", e);
      alert(e.message || "Erro ao confirmar pedido.");
    }
  };

  const handleUpdateOrderMaterials = async (order: Order, type: 'bags' | 'stickers', delta: number) => {
    const currentVal = type === 'bags' ? (order.bagsUsed || 0) : (order.stickersUsed || 0);
    const newVal = Math.max(0, currentVal + delta);

    if (newVal === currentVal && delta !== 0) return;

    try {
      const orderRef = doc(db, "orders", order.id);
      const updateData: any = {};
      if (type === 'bags') updateData.bagsUsed = newVal;
      else updateData.stickersUsed = newVal;

      await updateDoc(orderRef, updateData);

      // Update inventory (delta is what we added, so we subtract it from stock)
      await consumeMaterial(type === 'bags' ? 'sacolas' : 'adesivos', delta);

      // Update local state if needed
      if (selectedOrder?.id === order.id) {
        setSelectedOrder({ ...selectedOrder, ...updateData });
      }
      if (lookupOrder?.id === order.id) {
        setLookupOrder({ ...lookupOrder, ...updateData });
      }
    } catch (err) {
      console.error(err);
      alert("Erro ao atualizar materiais.");
    }
  };

  const handleDeleteOrder = async (id: string) => {
    try {
      const targetOrder = orders.find(o => o.id === id);
      if (!targetOrder) return;

      const isLoss = targetOrder.tipo === 'perda' || targetOrder.items.some(i => i.price.includes("PERDA"));

      let shouldRestoreStock = true;

      if (!window.confirm(`🚨 ATENÇÃO: Tem certeza que deseja excluir este pedido?${targetOrder.status === 'confirmed' ? '\n\nO estoque será devolvido automaticamente.' : ''}`)) return;

      // Se for PERDA, damos a opção de NÃO devolver o estoque
      if (targetOrder.status === 'confirmed' && isLoss) {
        shouldRestoreStock = window.confirm("⚠️ REGISTRO DE PERDAS/DEFEITOS DETECTADO\n\nDeseja que estes produtos VOLTEM para o estoque disponível?\n\nOK = Sim, devolver ao estoque.\nCANCELAR = Não, manter estoque como está (apenas apagar o prejuízo do financeiro).");
      }

      if (targetOrder.status === 'confirmed' && shouldRestoreStock) {
        // Devolver estoque de TODOS os itens antes de deletar o rastro
        for (const item of targetOrder.items) {
          const qty = item.quantity || 1;

          // 1. Devolver para o Lote
          if (item.batchId && item.batchId !== "manual_fallback") {
            await updateBatchQuantity(item.batchId, -qty);
          }

          // 2. Devolver para o flavorStock visual
          const product = products.find(p => p.id === item.productId);
          if (product && product.flavorStock) {
            const newStock = { ...product.flavorStock };
            const stockKeys = Object.keys(newStock);
            const matchedKey = stockKeys.find(k => k.trim().toLowerCase() === item.flavor.trim().toLowerCase()) || item.flavor;
            newStock[matchedKey] = (newStock[matchedKey] || 0) + qty;
            await updateProduct(item.productId, { flavorStock: newStock });
          }
        }

        // Devolver materiais operacionais
        if (targetOrder.bagsUsed) {
          const m = materials.find(mat => mat.id === "sacolas");
          if (m) await updateMaterialStock("sacolas", m.stock + targetOrder.bagsUsed);
        }
        if (targetOrder.stickersUsed) {
          const m = materials.find(mat => mat.id === "adesivos");
          if (m) await updateMaterialStock("adesivos", m.stock + targetOrder.stickersUsed);
        }
      }

      await deleteOrder(id);
      setSelectedOrder(null);
      alert(shouldRestoreStock ? "Pedido excluído e estoque restaurado." : "Registro excluído (Estoque mantido inalterado).");
    } catch (e) {
      console.error(e);
      alert("Erro ao excluir pedido.");
    }
  };

  const handleChangeFlavor = async (orderId: string, itemIdx: number) => {
    try {
      const targetOrder = orders.find(o => o.id === orderId);
      if (!targetOrder) return;
      const item = targetOrder.items[itemIdx];
      const product = products.find(p => p.id === item.productId);
      if (!product) return;

      const availableFlavors = product.flavors || [];
      const newFlavor = window.prompt(`🔄 Trocar sabor de "${item.flavor}" para qual?\n\nSabores cadastrados: ${availableFlavors.join(', ')}`, item.flavor);

      if (!newFlavor || newFlavor.trim().toLowerCase() === item.flavor.trim().toLowerCase()) return;

      if (!window.confirm(`⚠️ Confirmar troca de sabor?\n\nDe: ${item.flavor}\nPara: ${newFlavor}\n\nO sistema irá devolver o estoque do sabor antigo e dar baixa no novo.`)) return;

      const orderRef = doc(db, "orders", orderId);
      const items = [...targetOrder.items];
      const qty = item.quantity || 1;

      // 1. REVERTER ESTOQUE DO SABOR ANTIGO
      if (targetOrder.status === 'confirmed') {
        // Devolver Lote
        if (item.batchId && item.batchId !== "manual_fallback") {
          await updateBatchQuantity(item.batchId, -qty); // Incrementa enviando negativo
        }
        // Devolver Visual
        const oldStock = { ...product.flavorStock };
        const oldMatchedKey = Object.keys(oldStock).find(k => k.trim().toLowerCase() === item.flavor.trim().toLowerCase()) || item.flavor;
        oldStock[oldMatchedKey] = (oldStock[oldMatchedKey] || 0) + qty;
        await updateProduct(product.id, { flavorStock: oldStock });
      }

      // 2. DAR BAIXA NO NOVO SABOR
      let newBatchId = "";
      let newBatchCode = "AJUSTE MANUAL";
      let newUnitCost = item.unitCost || 0;

      if (targetOrder.status === 'confirmed') {
        // Buscar Lotes do novo sabor para baixa correta
        const availableBatches = await getAvailableBatchesForProduct(product.id, newFlavor);
        if (availableBatches.length > 0) {
          const batch = availableBatches[0];
          const take = Math.min(batch.currentQuantity, qty);
          await updateBatchQuantity(batch.id, take);
          newBatchId = batch.id;
          newBatchCode = batch.batchCode;
          newUnitCost = batch.unitCost;
        } else {
          newBatchCode = "AJUSTE MANUAL";
          const fallbackUnitCost = parsePrice(product.purchasePrice) || 0;
          newUnitCost = fallbackUnitCost;
        }

        // Atualizar flavorStock visual do novo sabor
        // Precisamos buscar o produto de novo ou usar o state atualizado
        const latestProduct = products.find(p => p.id === product.id);
        if (latestProduct && latestProduct.flavorStock) {
          const newStock = { ...latestProduct.flavorStock };
          // Note: the old flavor update above might not be in latestProduct yet due to async, 
          // but updateProduct handles it in DB. For local visual consistency:
          const oldMatchedKey = Object.keys(newStock).find(k => k.trim().toLowerCase() === item.flavor.trim().toLowerCase()) || item.flavor;
          newStock[oldMatchedKey] = (newStock[oldMatchedKey] || 0) + qty; // Adiciona o antigo

          const newMatchedKey = Object.keys(newStock).find(k => k.trim().toLowerCase() === newFlavor.trim().toLowerCase()) || newFlavor;
          newStock[newMatchedKey] = Math.max(0, (newStock[newMatchedKey] || 0) - qty); // Tira o novo

          await updateProduct(product.id, { flavorStock: newStock });
        }
      }

      // 3. ATUALIZAR PEDIDO
      const unitPrice = parsePrice(item.price);
      items[itemIdx] = {
        ...item,
        flavor: newFlavor,
        batchId: newBatchId || "manual_fallback",
        batchCode: newBatchCode,
        unitCost: newUnitCost,
        unitProfit: unitPrice - newUnitCost
      };

      await updateDoc(orderRef, { items });
      setSelectedOrder({ ...targetOrder, items });
      alert(`Sabor alterado para ${newFlavor} com sucesso! Estoque reconciliado.`);

    } catch (e) {
      console.error(e);
      alert("Erro ao alterar sabor.");
    }
  };

  const handleDeleteItemFromOrder = async (orderId: string, itemIdx: number) => {
    try {
      const targetOrder = orders.find(o => o.id === orderId);
      if (!targetOrder) return;

      const isLoss = targetOrder.tipo === 'perda' || targetOrder.items.some(i => i.price.includes("PERDA"));
      let shouldRestoreStock = true;

      if (!window.confirm(`Remover este item do pedido?${targetOrder.status === 'confirmed' ? '\n\nO estoque será devolvido automaticamente.' : ''}`)) return;

      if (targetOrder.status === 'confirmed' && isLoss) {
        shouldRestoreStock = window.confirm("⚠️ REGISTRO DE PERDAS/DEFEITOS DETECTADO\n\nDeseja que este item VOLTE para o estoque disponível?\n\nOK = Sim, devolver ao estoque.\nCANCELAR = Não, manter estoque como está (apenas remover o item do histórico).");
      }

      const orderRef = doc(db, "orders", orderId);
      const items = [...targetOrder.items];
      const itemToRemove = items[itemIdx];
      const qty = itemToRemove.quantity || 1;

      if (targetOrder.status === 'confirmed' && shouldRestoreStock) {
        // 1. Devolver para o Lote
        if (itemToRemove.batchId && itemToRemove.batchId !== "manual_fallback") {
          await updateBatchQuantity(itemToRemove.batchId, -qty);
        }

        // 2. Devolver para o flavorStock visual
        const product = products.find(p => p.id === itemToRemove.productId);
        if (product && product.flavorStock) {
          const newStock = { ...product.flavorStock };
          const stockKeys = Object.keys(newStock);
          const matchedKey = stockKeys.find(k => k.trim().toLowerCase() === itemToRemove.flavor.trim().toLowerCase()) || itemToRemove.flavor;
          newStock[matchedKey] = (newStock[matchedKey] || 0) + qty;
          await updateProduct(itemToRemove.productId, { flavorStock: newStock });
        }
      }

      // 3. Remover item do array
      items.splice(itemIdx, 1);

      if (items.length === 0) {
        // Se deletou o último item, deleta a ordem inteira
        await deleteOrder(orderId);
        setSelectedOrder(null);
        alert("Item removido. Como este era o último item, o pedido foi excluído.");
      } else {
        await updateDoc(orderRef, { items });
        // Sincroniza localmente para o usuário ver na hora sem fechar o modal
        setSelectedOrder({ ...targetOrder, items });
        alert("Item removido com sucesso e estoque restabelecido!");
      }
    } catch (e) {
      console.error(e);
      alert("Erro técnico ao remover item.");
    }
  };

  const handleQuickStockAction = async (batch: Batch, actionType: 'venda' | 'perda' | 'excluir') => {
    const qty = batch.currentQuantity;
    let finalPrice = "0,00";

    if (actionType === 'excluir') {
      if (!window.confirm(`🧨 ATENÇÃO: Deseja REMOVER este lote (${batch.batchCode}) SEM DEIXAR RASTRO FINANCEIRO?\n\nIsso apenas limpará as ${qty} unidades do estoque visual e não contará como venda nem como perdas/defeitos no Dashboard.`)) return;

      try {
        await deleteBatch(batch.id);
        alert("Lote removido com sucesso!");
        return;
      } catch (err) {
        console.error(err);
        alert("Erro ao remover lote.");
        return;
      }
    }

    if (actionType === 'venda') {
      const p = window.prompt(`💰 Registrar VENDA Rápida de ${qty}x ${batch.productName} (${batch.flavor})?\n\nInforme o VALOR TOTAL recebido pela venda deste lote:`, "0,00");
      if (p === null || p.trim() === "") return;
      finalPrice = p;
    } else {
      if (!window.confirm(`⚠️ Confirmar registro de PERDAS/DEFEITOS / QUEBRA de ${qty}x ${batch.productName} (${batch.flavor})?\n\nIsso irá zerar este lote no sistema e abater do custo de reposição.`)) return;
      finalPrice = "PERDA";
    }

    try {
      const orderId = generateOrderId();
      const orderData = {
        orderId,
        items: [{
          productId: batch.productId,
          productName: batch.productName,
          flavor: batch.flavor,
          quantity: qty,
          price: finalPrice,
          batchId: batch.id,
          batchCode: batch.batchCode,
          unitCost: batch.unitCost,
          unitProfit: actionType === 'venda' ? (parsePrice(finalPrice) / qty) - batch.unitCost : -batch.unitCost
        }],
        clientInfo: {
          fullName: `AJUSTE ${actionType === 'venda' ? 'SAÍDA (VENDA)' : 'SAÍDA (PERDAS/DEFEITOS)'}`,
          address: "SISTEMA",
          number: "0",
          cep: "00000000",
          phone: "00000000000",
          isManualOrder: true
        },
        tipo: actionType,
        status: "confirmed",
        confirmedAt: Timestamp.now(),
        timestamp: Timestamp.now(),
        actualShippingCost: "R$ 0,00"
      };

      // 1. Dar baixa no lote físico
      await updateBatchQuantity(batch.id, qty);

      // 2. Dar baixa no estoque visual do produto
      const p = products.find(prod => prod.id === batch.productId);
      if (p && p.flavorStock) {
        const newStock = { ...p.flavorStock };
        const key = Object.keys(newStock).find(k => k.trim().toLowerCase() === batch.flavor.trim().toLowerCase()) || batch.flavor;
        newStock[key] = Math.max(0, (newStock[key] || 0) - qty);
        await updateProduct(p.id, { flavorStock: newStock });
      }

      // 3. Salvar o pedido no banco
      const { addDoc, collection } = await import("firebase/firestore");
      await addDoc(collection(db, "orders"), orderData);

      alert(`${actionType === 'venda' ? 'Venda' : 'Perdas/Defeitos'} registrada com sucesso! OS VALORES JÁ FORAM ATUALIZADOS NA DASHBOARD.`);
    } catch (e) {
      console.error(e);
      alert("Erro ao processar baixa rápida.");
    }
  };

  const handleCustomLogin = async () => {
    if (loginFields.user === "MDL051" && loginFields.pass === "MDL051") {
      try {
        // Realiza o login anônimo para liberar as permissões do Firestore
        const { signInAnonymously } = await import("firebase/auth");
        await signInAnonymously(auth);

        setPassLogin(true);
        localStorage.setItem("mdl_admin_session", "active");
      } catch (err: any) {
        console.error("Erro no login anônimo:", err);
        setPassLogin(true);
        localStorage.setItem("mdl_admin_session", "active");
      }
    } else {
      alert("Identidade ou senha inválida. Acesso negado.");
    }
  };

  const handleAdminLogout = () => {
    if (passLogin) {
      setPassLogin(false);
      localStorage.removeItem("mdl_admin_session");
    }
    logOut();
  };

  const isAdmin = user?.email === ADMIN_EMAIL;

  const handleSave = async () => {
    try {
      if (activeTab === "products") {
        if (editingId) {
          await updateProduct(editingId, formData);
        } else {
          await addProduct(formData);
        }
      } else if (activeTab === "customers" || activeTab === "requests") {
        if (editingId) {
          await updateCustomer(editingId, {
            ...customerFormData,
            // Ensure phone is kept consistent if needed
          } as any);
        } else {
          await addCustomer(customerFormData as any);
        }
      } else if (activeTab === "influencers") {
        if (editingId) {
          await updateInfluencer(editingId, influencerFormData);
        } else {
          await addInfluencer(influencerFormData);
        }
      } else if (activeTab === "banners") {
        if (editingId) {
          await updateBanner(editingId, bannerFormData);
        } else {
          await addBanner(bannerFormData);
        }
      }
      resetForm();
      alert("CONCLUÍDO: Informações sincronizadas com a rede Medellin Real.");
    } catch (error: any) {
      console.error("Error saving to Firebase:", error);
      alert(`ERRO DE PERSISTÊNCIA: Seus dados NÃO foram salvos no Google. \n\nMensagem: ${error.message}\n\nVerifique se você colou as Regras de Segurança no Console do Firebase.`);
    }
  };

  const seedProducts = async () => {
    if (window.confirm("Isso vai importar todos os modelos padrão da Medellin Real (Ignite, Elfbar, etc.) para o seu banco real. Deseja continuar?")) {
      try {
        const fallbackProducts = [
          {
            name: "IGNITE V15 (1500 PUFFS)",
            brand: "IGNITE",
            puffs: "1500 Puffs",
            battery: "650mAh",
            description: "O modelo de entrada mais vendido da Ignite. Compacto, potente e com sabores intensos.",
            price: "R$ 0,00",
            imageUrl: "https://firebasestorage.googleapis.com/v0/b/medellin-real.appspot.com/o/products%2Fignite-v15.png?alt=media",
            flavors: ["Watermelon Ice", "Strawberry Ice", "Grape Ice", "Banana Ice", "Blueberry Ice", "Peach Ice", "Green Apple", "Mango"],
            features: ["Formato Slim", "Sabor Explosivo"]
          },
          {
            name: "IGNITE V25 (2500 PUFFS)",
            brand: "IGNITE",
            puffs: "2500 Puffs",
            battery: "1000mAh",
            description: "Equilíbrio perfeito entre durabilidade e tamanho. A evolução do V15 com mais autonomia.",
            price: "R$ 0,00",
            imageUrl: "https://firebasestorage.googleapis.com/v0/b/medellin-real.appspot.com/o/products%2Fignite-v25.png?alt=media",
            flavors: ["Icy Mint", "Blood Orange Clover", "Blue Raspberry Ice", "Passion Fruit Seven", "Strawberry Banana"],
            features: ["Corpo Premium", "Puxada Suave"]
          },
          {
            name: "IGNITE V50 (5000 PUFFS)",
            brand: "IGNITE",
            puffs: "5000 Puffs",
            battery: "500mAh (Recarregável)",
            description: "Design moderno e recarregável. Um dos favoritos pela ergonomia e consistência de sabor.",
            price: "R$ 0,00",
            imageUrl: "https://firebasestorage.googleapis.com/v0/b/medellin-real.appspot.com/o/products%2Fignite-v50.png?alt=media",
            flavors: ["Aloe Grape", "Banana Ice", "Blueberry Ice", "Green Apple", "Grape Ice", "Peach Ice", "Strawberry Banana", "Watermelon Ice"],
            features: ["Recarregável Tipo-C", "Design Ergonômico"]
          },
          {
            name: "IGNITE V80 (8000 PUFFS)",
            brand: "IGNITE",
            puffs: "8000 Puffs",
            battery: "650mAh (Recarregável)",
            description: "Alta durabilidade com visor digital (em algumas versões) e acabamento em couro/premium.",
            price: "R$ 0,00",
            imageUrl: "https://firebasestorage.googleapis.com/v0/b/medellin-real.appspot.com/o/products%2Fignite-v80.png?alt=media",
            flavors: ["Cactus", "Grape Ice", "Green Apple", "Menthol", "Strawberry Ice", "Watermelon Ice", "Blueberry Ice"],
            features: ["Acabamento Luxo", "Máxima Durabilidade"]
          },
          {
            name: "ELFBAR BC10000",
            brand: "ELFBAR",
            puffs: "10.000 Puffs",
            battery: "650mAh (Recarregável)",
            description: "O clássico mundial BC da Elfbar agora com 10 mil puffs e design translúcido elegante.",
            price: "R$ 0,00",
            imageUrl: "https://firebasestorage.googleapis.com/v0/b/medellin-real.appspot.com/o/products%2Felfbar-bc10000.png?alt=media",
            flavors: ["Miami Mint", "Blueberry Ice", "Strawberry Kiwy", "Peach Ice", "Watermelon Ice"],
            features: ["Indicador de LED", "Mesh Coil G3"]
          },
          {
            name: "IGNITE V150 (15.000 PUFFS)",
            brand: "IGNITE",
            puffs: "15.000 Puffs",
            battery: "700mAh (Recarregável)",
            description: "A potência máxima da Ignite com visor digital de bateria e essência.",
            price: "R$ 0,00",
            imageUrl: "https://firebasestorage.googleapis.com/v0/b/medellin-real.appspot.com/o/products%2Fignite-v150.png?alt=media",
            flavors: ["Watermelon Ice", "Strawberry Mango", "Grape Ice", "Blueberry Ice"],
            features: ["Visor Inteligente", "Controle de Fluxo"]
          },
          {
            name: "LIFE POD (ECO)",
            brand: "LIFE POD",
            puffs: "8000 Puffs",
            battery: "Reutilizável",
            description: "Sistema de pods trocáveis. Mais sustentável e econômico preservando o sabor premium.",
            price: "R$ 0,00",
            imageUrl: "https://firebasestorage.googleapis.com/v0/b/medellin-real.appspot.com/o/products%2Flifepod-eco.png?alt=media",
            flavors: ["Halls Melancia", "Halls Menta", "Uva Ice"],
            features: ["Ecológico", "Sistema de Cartuchos"]
          },
          {
            name: "OXBAR G8000",
            brand: "OXBAR",
            puffs: "8000 Puffs",
            battery: "650mAh (Recarregável)",
            description: "Design transparente e ergonômico com tecnologia de bobina mesh para o melhor sabor.",
            price: "R$ 0,00",
            imageUrl: "",
            flavors: ["Sakura Grape", "Fanta Strawberry", "Double Apple", "Mango Peach", "Peach Ice", "Rainbow Drop", "Watermelon Slushie"],
            features: ["Mesh Coil", "Cordão Incluso"]
          },
          {
            name: "LOST MARY TURBO MT15000",
            brand: "LOST MARY",
            puffs: "15.000 Puffs",
            battery: "600mAh (Recarregável)",
            description: "Modo Turbo para nuvens densas ou Smooth para maior duração. Visor de líquido e bateria.",
            price: "R$ 0,00",
            imageUrl: "",
            flavors: ["Winter Mint", "Watermelon Ice"],
            features: ["Modo Turbo/Smooth", "Visor Digital"]
          },
          {
            name: "ELFBAR GH23000",
            brand: "ELFBAR",
            puffs: "23.000 Puffs",
            battery: "850mAh (Recarregável)",
            description: "A série GH traz uma capacidade ultra massiva com um design elegante e visor de performance.",
            price: "R$ 0,00",
            imageUrl: "",
            flavors: ["Grape Ice", "Miami Mint", "Peach+", "Peach Mango Waterm", "Pineapple Ice", "Watermelon Ice"],
            features: ["Ultra Alta Capacidade", "Tecnologia Dual Mesh"]
          },
          {
            name: "OXBAR ICE-NIC 35.000",
            brand: "OXBAR",
            puffs: "35.000 Puffs",
            battery: "900mAh (Recarregável)",
            description: "O gigante da OXBAR. 35 mil puffs com resfriamento otimizado e visor completo.",
            price: "R$ 0,00",
            imageUrl: "",
            flavors: ["White Gummy Watermelon", "Churro Milkshake", "Strawberry Splash", "Strawberry Shortcake", "Jewel Mighty Mint"],
            features: ["Resfriamento Ice-Nic", "Visor de Alta Resolução"]
          },
          {
            name: "ELFBAR FS18000 TOUCH",
            brand: "ELFBAR",
            puffs: "18.000 Puffs",
            battery: "800mAh (Recarregável)",
            description: "Inovação com tela touch para controle de potência e monitoramento total do dispositivo.",
            price: "R$ 0,00",
            imageUrl: "",
            flavors: ["Peach Ice", "Double Apple", "Watermelon Bubblegum", "Blueberry Ice", "Watermelon Ice"],
            features: ["Tela Touch Screen", "Controle de Fluxo de Ar"]
          },
          {
            name: "ELFBAR ICE KING 40.000",
            brand: "ELFBAR",
            puffs: "40.000 Puffs",
            battery: "850mAh (Recarregável)",
            description: "O ápice da linha Ice King. Máxima duração e frescor intenso com visor digital.",
            price: "R$ 0,00",
            imageUrl: "",
            flavors: ["Watermelon Ice", "Pineapple Ice", "Peach Ice", "Miami Mint", "Mango Magic", "Grape Ice"],
            features: ["Visor Digital Premium", "Máxima Refrescância"]
          },
          {
            name: "IGNITE V400 ICE",
            brand: "IGNITE",
            puffs: "400 Puffs",
            battery: "400mAh",
            description: "O pocket clássico da Ignite. Ideal para quem busca praticidade absoluta e sabor gelado em qualquer lugar.",
            price: "R$ 0,00",
            imageUrl: "",
            flavors: ["Watermelon", "Strawberry", "Mint", "Grape", "Blueberry", "Banana"],
            features: ["Design Ultra Compacto", "Pronto para Uso"]
          }
        ];

        for (const p of fallbackProducts) {
          console.log("Importando produto:", p.name);
          await addProduct({
            name: p.name,
            brand: p.brand,
            puffs: p.puffs,
            battery: p.battery,
            description: p.description,
            price: p.price,
            imageUrl: p.imageUrl,
            flavors: p.flavors,
            features: p.features
          });
        }
        alert("Importação concluída com sucesso! Itens padrão da Medellin Real adicionados ao seu catálogo.");
      } catch (error: any) {
        alert("Erro na migração: " + error.message);
      }
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    if (window.confirm("Remover acesso deste cliente?")) {
      try {
        await deleteCustomer(id);
      } catch (error) {
        console.error("Error deleting customer:", error);
      }
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Remover este item do catálogo Medellin?")) {
      try {
        // 1. SUMIÇO INSTANTÂNEO NA TELA (Force local removal)
        setProducts(prev => prev.filter(p => p.id !== id));

        // 2. COMANDO NO BANCO DE DADOS
        await deleteProduct(id);

        // 3. CONFIRMAÇÃO
        alert("Item removido com sucesso!");
      } catch (error: any) {
        console.error("Error hiding product:", error);
        alert("Erro ao remover: " + (error.message || "Tente novamente"));
      }
    }
  };

  const handleMoveProduct = async (productId: string, direction: 'up' | 'down') => {
    const currentIndex = products.findIndex(p => p.id === productId);
    if (currentIndex === -1) return;

    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= products.length) return;

    const updatedProducts = [...products];
    const [movedProduct] = updatedProducts.splice(currentIndex, 1);
    updatedProducts.splice(newIndex, 0, movedProduct);

    // Map new positions
    const updates = updatedProducts.map((p, idx) => ({
      id: p.id,
      position: idx
    }));

    try {
      await updateProductPositions(updates);
    } catch (error) {
      console.error("Error updating positions:", error);
      alert("Erro ao reordenar produtos.");
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      brand: "",
      puffs: "",
      battery: "",
      description: "",
      features: [],
      flavors: [],
      flavorStock: {},
      price: "",
      purchasePrice: "",
      imageUrl: "",
      flavorImages: {}
    });
    setCustomerFormData({
      name: "",
      username: "",
      instagram: "",
      email: "",
      phone: "",
      status: "active",
      referralType: "",
      internalNotes: "",
      referredBy: "",
      referredByCode: "",
      referredByName: "",
      referredByIdentity: "",
      referredByType: "customer",
    });
    setInfluencerFormData({
      name: "",
      instagram: "",
      status: "active"
    });
    setBannerFormData({
      imageUrl: "",
      link: "",
      active: true,
      order: 0
    });
    setIsAdding(false);
    setEditingId(null);
  };

  const startEdit = (product: Product) => {
    setFormData({
      name: product.name,
      brand: product.brand,
      puffs: product.puffs,
      battery: product.battery,
      description: product.description,
      features: product.features,
      flavors: product.flavors,
      flavorStock: product.flavorStock || {},
      price: product.price || "",
      purchasePrice: product.purchasePrice || "",
      imageUrl: product.imageUrl || "",
      flavorImages: product.flavorImages || {}
    });
    setEditingId(product.id);
    setActiveTab("products");
    setIsAdding(true);
  };

  const startEditCustomer = (customer: Customer) => {
    setCustomerFormData({
      name: customer.name,
      username: customer.username || "",
      instagram: customer.instagram || "",
      email: customer.email || "",
      phone: customer.phone || "",
      status: customer.status,
      referralType: customer.referralType || "",
      internalNotes: customer.internalNotes || "",
      referredBy: customer.referredBy || "",
      referredByCode: customer.referredByCode || "",
      referredByName: customer.referredByName || "",
      referredByIdentity: customer.referredByIdentity || "",
      referredByType: customer.referredByType || "customer",
    });
    setEditingId(customer.id);
    setActiveTab("customers");
    setIsAdding(true);
  };

  const startEditInfluencer = (influencer: Influencer) => {
    setInfluencerFormData({
      name: influencer.name,
      instagram: influencer.instagram,
      status: influencer.status
    });
    setEditingId(influencer.id);
    setActiveTab("influencers");
    setIsAdding(true);
  };

  const handleDeleteInfluencer = async (id: string) => {
    if (window.confirm("Remover este influenciador?")) {
      try {
        await deleteInfluencer(id);
      } catch (error) {
        console.error("Error deleting influencer:", error);
      }
    }
  };

  const startEditBanner = (banner: Banner) => {
    setBannerFormData({
      imageUrl: banner.imageUrl,
      link: banner.link,
      active: banner.active,
      order: banner.order
    });
    setEditingId(banner.id);
    setActiveTab("banners");
    setIsAdding(true);
  };

  const handleDeleteBanner = async (id: string) => {
    if (window.confirm("Remover esta publicidade?")) {
      try {
        await deleteBanner(id);
      } catch (error) {
        console.error("Error deleting banner:", error);
      }
    }
  };

  const handleSaveBanner = async () => {
    try {
      if (editingId) {
        await updateBanner(editingId, bannerFormData);
      } else {
        await addBanner(bannerFormData);
      }
      resetForm();
      alert("Publicidade salva com sucesso!");
    } catch (error: any) {
      alert("Erro ao salvar publicidade: " + error.message);
    }
  };

  const handleManualOrderSubmit = async () => {
    // Basic validation
    if (manualOrderData.tipo === 'parceria' && !manualOrderData.link) {
      alert("Para parcerias, o link do perfil/post é obrigatório!");
      return;
    }

    // Auto-fill price for fidelidade items that don't have one yet
    if (manualOrderData.tipo === 'fidelidade') {
      manualOrderData.items.forEach((item, idx) => {
        if (!item.price) {
          manualOrderData.items[idx] = { ...item, price: "CORTESIA (Fidelidade)" };
        }
      });
    }

    const validItems = manualOrderData.items.filter(i => i.productId && i.flavor && i.price);
    if (validItems.length === 0) {
      alert("Adicione pelo menos um produto com sabor!");
      return;
    }

    if (!manualOrderData.envio) {
      alert("Informe o custo de envio!");
      return;
    }

    try {
      const customer = claimingCustomerId ? customers.find(c => c.id === claimingCustomerId) : null;

      const fakeClientInfo = {
        fullName: manualOrderData.tipo === 'parceria' ? 'Parceria Institucional' :
          manualOrderData.tipo === 'perda' ? 'Perdas/Defeitos/Erro de Estoque' :
            manualOrderData.tipo === 'garantia' ? 'Saída por Garantia' :
              (customer?.name || 'Lançamento Manual'),
        phone: customer?.phone || '00000000000',
        address: 'Lançamento Manual',
        number: '0',
        cep: '00000000',
        isManualOrder: true,
        partnershipType: manualOrderData.tipo,
        partnershipLink: manualOrderData.link
      };

      const orderItems = validItems.map(vi => {
        const product = products.find(p => p.id === vi.productId);

        // Find best cost: order item > product doc > last batch
        let foundCost = parsePrice(product?.purchasePrice) || 0;
        if (foundCost === 0) {
          const productBatches = batches.filter(b => b.productId === vi.productId);
          if (productBatches.length > 0) {
            foundCost = productBatches[0].unitCost; // Most recent batch cost
          }
        }

        return {
          productId: vi.productId,
          productName: product?.name || 'Produto Manual',
          flavor: vi.flavor,
          price: vi.price,
          quantity: vi.quantity,
          unitCost: foundCost,
          purchasePrice: product?.purchasePrice || (foundCost > 0 ? `R$ ${foundCost.toFixed(2)}` : "R$ 0,00")
        };
      });

      const orderId = await createOrder(orderItems, fakeClientInfo as any, undefined, manualOrderData.tipo);

      const actualShippingCost = manualOrderData.envio.trim().startsWith('R$')
        ? manualOrderData.envio.trim()
        : `R$ ${manualOrderData.envio.trim()}`;

      // Descontar estoque via lote para TODOS os lançamentos manuais
      const enrichedItems = [...orderItems];
      const productStockMap: Record<string, Record<string, number>> = {};

      for (let i = 0; i < enrichedItems.length; i++) {
        const item = enrichedItems[i];
        const qtyNeeded = item.quantity || 1;

        // Desconta dos lotes (FIFO)
        const availableBatches = await getAvailableBatchesForProduct(item.productId, item.flavor);
        let remainingToFill = qtyNeeded;
        let totalCostForThisItem = 0;
        let usedBatchId = "";
        let batchInfo = "";

        for (const batch of availableBatches) {
          if (remainingToFill <= 0) break;
          const take = Math.min(batch.currentQuantity, remainingToFill);
          await updateBatchQuantity(batch.id, take);
          usedBatchId = batch.id;
          batchInfo = batch.batchCode;
          totalCostForThisItem += batch.unitCost * take;
          remainingToFill -= take;
        }

        // Fallback se não houver lotes suficientes (Ajuste Manual)
        if (remainingToFill > 0) {
          const productDoc = products.find(p => p.id === item.productId);
          const fallbackCost = parsePrice(productDoc?.purchasePrice) || 0;
          totalCostForThisItem += fallbackCost * remainingToFill;
          if (!batchInfo) batchInfo = "AJUSTE MANUAL";
        }

        const avgUnitCost = totalCostForThisItem / qtyNeeded;
        enrichedItems[i] = {
          ...item,
          batchId: usedBatchId || "manual_fallback",
          batchCode: batchInfo,
          unitCost: avgUnitCost,
          unitProfit: parsePrice(item.price) - avgUnitCost
        };

        // Desconta do flavorStock visual
        const product = products.find(p => p.id === item.productId);
        if (product && product.flavorStock) {
          if (!productStockMap[product.id]) productStockMap[product.id] = { ...product.flavorStock };
          const stockKeys = Object.keys(productStockMap[product.id]);
          const matchedKey = stockKeys.find(k => k.trim().toLowerCase() === item.flavor.trim().toLowerCase()) || item.flavor;
          const currentStock = productStockMap[product.id][matchedKey] || 0;
          productStockMap[product.id][matchedKey] = Math.max(0, currentStock - qtyNeeded);
        }
      }

      // Atualiza flavorStock nos produtos no Firestore
      for (const [productId, newStock] of Object.entries(productStockMap)) {
        await updateProduct(productId, { flavorStock: newStock });
      }

      // Consume operational materials
      if (manualOrderData.bagsUsed > 0) await consumeMaterial("sacolas", manualOrderData.bagsUsed);
      if (manualOrderData.stickersUsed > 0) await consumeMaterial("adesivos", manualOrderData.stickersUsed);

      // Confirma o pedido com itens enriquecidos (com rastro de lotes e custos)
      const { doc: firestoreDoc, updateDoc, Timestamp: FsTimestamp } = await import("firebase/firestore");
      const orderRef = firestoreDoc(db, "orders", orderId);
      await updateDoc(orderRef, {
        status: "confirmed",
        confirmedAt: FsTimestamp.now(),
        actualShippingCost,
        items: enrichedItems,
        bagsUsed: manualOrderData.bagsUsed,
        stickersUsed: manualOrderData.stickersUsed
      });

      // 🎁 Atualiza pontos de fidelidade se houver um cliente vinculado
      if (claimingCustomerId) {
        try {
          const { incrementLoyaltyPoints, updateCustomer } = await import("../services/userService");
          const customer = customers.find(c => c.id === claimingCustomerId);
          if (customer) {
            const purchaseQty = enrichedItems.filter(i => parsePrice(i.price) > 0 && !i.price.includes("CORTESIA")).reduce((acc, i) => acc + (i.quantity || 1), 0);
            if (purchaseQty > 0) {
              await incrementLoyaltyPoints(customer.id, purchaseQty);
            }
            // Se for resgate de fidelidade manual, subtrai os pontos
            if (manualOrderData.tipo === "fidelidade") {
              const cortesiaQty = enrichedItems.filter(i => i.price.includes("CORTESIA")).reduce((acc, i) => acc + (i.quantity || 1), 0);
              const pointsToSubtract = Math.max(10, cortesiaQty * 10);
              const currentPoints = customer.loyaltyPoints || 0;
              await updateCustomer(customer.id, {
                loyaltyPoints: Math.max(0, currentPoints - pointsToSubtract)
              });
            }
          }
        } catch (err) {
          console.error("Erro ao atualizar pontos no lançamento manual:", err);
        }
      }

      alert("Lançamento efetuado e estoque atualizado!");
      setIsManualOrderModalOpen(false);
      setManualOrderData({
        items: [{ productId: "", flavor: "", quantity: 1, price: "CORTESIA (Fidelidade)" }],
        envio: '20,00',
        tipo: 'parceria',
        link: ''
      });
      setClaimingCustomerId(null);
    } catch (e) {
      console.error(e);
      alert("Falha ao registrar lançamento.");
    }
  };

  const isReallyAdmin = (user?.email === ADMIN_EMAIL) || passLogin;

  if (!isReallyAdmin) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
        {/* Cinematic Grid Background */}
        <div className="absolute inset-0 z-0 opacity-20 pointer-events-none">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="relative z-10 w-full max-w-lg"
        >
          <div className="bg-white/[0.02] backdrop-blur-3xl border border-white/10 p-12 md:p-16 rounded-[4rem] shadow-2xl relative overflow-hidden group">
            {/* Glossy overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.05] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />

            <div className="flex flex-col items-center text-center relative z-10">
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-brand-orange to-brand-purple flex items-center justify-center mb-10 shadow-[0_0_50px_rgba(255,106,0,0.3)] animate-pulse">
                <LockIcon className="w-10 h-10 text-white" />
              </div>

              <h2 className="text-4xl font-black text-white uppercase tracking-tighter mb-4 leading-tight">Painel de<br />Curadoria</h2>
              <p className="text-white/30 text-[10px] uppercase tracking-[0.5em] mb-12 font-bold">Identifique-se para gerenciar Medellin Real</p>

              <div className="w-full space-y-6">
                <div className="space-y-3">
                  <label className="text-[9px] uppercase tracking-[0.4em] font-black text-white/20 block ml-4 text-left">Identificador</label>
                  <input
                    type="text"
                    placeholder="Username"
                    value={loginFields.user}
                    onChange={(e) => setLoginFields({ ...loginFields, user: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && handleCustomLogin()}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-8 py-5 text-white outline-none focus:border-brand-orange transition-all font-black uppercase tracking-widest text-xs"
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[9px] uppercase tracking-[0.4em] font-black text-white/20 block ml-4 text-left">Access Token</label>
                  <input
                    type="password"
                    placeholder="Senha"
                    value={loginFields.pass}
                    onChange={(e) => setLoginFields({ ...loginFields, pass: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && handleCustomLogin()}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-8 py-5 text-white outline-none focus:border-brand-orange transition-all font-black"
                  />
                </div>

                <button
                  onClick={handleCustomLogin}
                  className="w-full bg-white text-black py-6 rounded-2xl font-black uppercase tracking-[0.4em] text-[10px] hover:bg-brand-orange hover:text-white transition-all shadow-xl mt-4"
                >
                  Entrada Autorizada
                </button>
              </div>
            </div>
          </div>

          <p className="text-center mt-12 text-[9px] uppercase tracking-[0.5em] text-white/10 font-bold">Medellin Real Exclusive • V1.5</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white p-4 md:p-12 font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 mb-16">
          <div className="space-y-2">
            <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter">Painel de Controle</h1>
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              <p className="text-white/30 text-[9px] uppercase tracking-[0.4em] font-medium">Sincronizado • Medellin Real Cloud</p>
            </div>
          </div>

          <div className="w-full overflow-x-auto thin-scrollbar pb-4 -mb-4">
            <nav className="flex bg-white/[0.03] backdrop-blur-xl border border-white/10 p-1.5 rounded-2xl w-max">
              <button
                onClick={() => { setActiveTab("requests"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500 flex items-center gap-2",
                  activeTab === "requests" ? "bg-white text-black shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Solicitações
                {(customers.filter(c => c?.status === "pending").length +
                  customers.filter(c => !!(c as any)?.passwordResetPending).length +
                  customers.filter(c => !!(c as any)?.reactivationRequested).length) > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-brand-orange text-white text-[8px] font-black rounded-full shadow-sm">
                      {customers.filter(c => c?.status === "pending").length +
                        customers.filter(c => !!(c as any)?.passwordResetPending).length +
                        customers.filter(c => !!(c as any)?.reactivationRequested).length}
                    </span>
                  )}
              </button>
              <button
                onClick={() => { setActiveTab("products"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "products" ? "bg-white text-black shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Catálogo
              </button>
              <button
                onClick={() => { setActiveTab("customers"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "customers" ? "bg-white text-black shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Clientes
              </button>
              <button
                onClick={() => { setActiveTab("influencers"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "influencers" ? "bg-white text-black shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Mídia
              </button>
              <button
                onClick={() => { setActiveTab("sales"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "sales" ? "bg-white text-black shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Volume de Vendas
              </button>
              <button
                onClick={() => { setActiveTab("dashboard"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "dashboard" ? "bg-white text-black shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Dashboard
              </button>
              <button
                onClick={() => { setActiveTab("banners"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "banners" ? "bg-white text-black shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Publicidade
              </button>
              <button
                onClick={() => { setActiveTab("coupons"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "coupons" ? "bg-white text-black shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Cupons
              </button>
              <button
                onClick={() => { setActiveTab("financial"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "financial" ? "bg-brand-purple text-white shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Financeiro
              </button>
              <button
                onClick={() => { setActiveTab("inventory"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "inventory" ? "bg-brand-orange text-white shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Estoque
              </button>
              <button
                onClick={() => { setActiveTab("consignment"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "consignment" ? "bg-brand-purple text-white shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Atacado / Consignação
              </button>
              <button
                onClick={() => { setActiveTab("garantias"); resetForm(); }}
                className={cn(
                  "px-6 py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all duration-500",
                  activeTab === "garantias" ? "bg-brand-purple text-white shadow-xl" : "text-white/30 hover:text-white"
                )}
              >
                Garantias
                {warrantyClaims.filter(c => c.status === 'solicitada').length > 0 && (
                  <span className="ml-2 inline-flex items-center justify-center w-4 h-4 bg-red-500 text-white text-[7px] font-black rounded-full">
                    {warrantyClaims.filter(c => c.status === 'solicitada').length}
                  </span>
                )}
              </button>
            </nav>

            <div className="flex items-center gap-3">
              {activeTab === "products" && (
                <button
                  onClick={() => { setTempProductsOrder([...products]); setIsSortingModalOpen(true); }}
                  className="hidden sm:flex items-center gap-3 bg-white/5 border border-white/10 text-white/40 px-6 py-3.5 rounded-2xl font-black uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all duration-500"
                >
                  <GripVertical className="w-5 h-5" />
                  Reordenar
                </button>
              )}
              {activeTab === "products" && (
                <button
                  onClick={seedProducts}
                  className="hidden sm:flex items-center gap-3 bg-white/5 border border-white/10 text-white/40 px-6 py-3.5 rounded-2xl font-black uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all duration-500"
                >
                  Importar Padrão
                </button>
              )}
              {(activeTab !== "sales" && activeTab !== "requests") && (
                <button
                  onClick={() => {
                    if (activeTab === "financial") {
                      setEditingMovementId(null);
                      setMovementFormData({ type: "outra_despesa", description: "", amount: 0, date: Timestamp.now(), category: "manual_expense", observation: "" });
                      setIsAddingMovement(true);
                    } else {
                      setIsAdding(true);
                    }
                  }}
                  className="flex items-center gap-3 bg-brand-orange text-white px-8 py-3.5 rounded-2xl font-black uppercase tracking-widest hover:bg-brand-purple transition-all duration-500 shadow-[0_0_40px_rgba(255,106,0,0.2)] group"
                >
                  <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform duration-500" />
                  <span className="hidden sm:inline">Adicionar</span>
                </button>
              )}
              <button onClick={handleAdminLogout} className="p-3.5 rounded-2xl border border-white/10 hover:bg-white/5 transition-all text-white/40 hover:text-red-500">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {activeTab === "products" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {products.map((product) => (
              <motion.div
                key={product.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-[#0c0c0c] border border-white/5 p-8 rounded-[2.5rem] group relative overflow-hidden flex flex-col min-h-[500px]"
              >
                {/* Dynamic Brand Glow */}
                <div
                  className={cn(
                    "absolute -top-20 -right-20 w-64 h-64 rounded-full blur-[100px] opacity-10 transition-all duration-700 group-hover:opacity-20",
                    product.brand?.toLowerCase() === 'ignite' ? "bg-brand-orange" : "bg-brand-purple"
                  )}
                />

                <div className="absolute top-6 right-6 flex flex-wrap justify-end gap-3 opacity-0 group-hover:opacity-100 transition-all z-10 max-w-[150px]">
                  <button onClick={() => handleMoveProduct(product.id, 'up')} className="p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-brand-purple transition-all" title="Mover para cima">
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleMoveProduct(product.id, 'down')} className="p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-brand-purple transition-all" title="Mover para baixo">
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button onClick={() => startEdit(product)} className="p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-brand-orange transition-all">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(product.id)}
                    className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl hover:bg-red-500 text-red-500 hover:text-white transition-all shadow-lg"
                    title="Remover do Catálogo"
                  >
                    <X className="w-5 h-5 font-black" />
                  </button>
                </div>

                <div className="relative mb-8 flex-1">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-[10px] text-brand-orange font-black uppercase tracking-[0.3em]">{product.brand}</span>
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      product.brand?.toLowerCase() === 'ignite' ? "bg-brand-orange animate-pulse" : "bg-brand-purple"
                    )} />
                  </div>

                  {/* Product Image Display */}
                  <div className="relative h-48 mb-8 flex items-center justify-center">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-full object-contain drop-shadow-[0_20px_40px_rgba(0,0,0,0.8)] group-hover:scale-105 transition-transform duration-700"
                      />
                    ) : (
                      <div className="w-full h-full bg-white/5 rounded-3xl flex items-center justify-center border border-dashed border-white/10">
                        <span className="text-[10px] text-white/10 uppercase tracking-widest font-black">Sem imagem</span>
                      </div>
                    )}
                  </div>

                  <h3 className="text-3xl font-black uppercase tracking-tightest leading-none mb-3 group-hover:text-brand-orange transition-colors">
                    {product.name}
                  </h3>
                  <div className="text-white/40 font-mono text-xs mb-8 uppercase tracking-widest">
                    {product.puffs} • {product.battery}
                  </div>
                </div>

                <div className="mt-8 pt-8 border-t border-white/5">
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                      <div className="text-brand-orange font-black text-2xl tracking-tighter">
                        {product.price || "S/ PREÇO"}
                      </div>
                      {(() => {
                        const sellPrice = parseFloat((product.price || "0").replace(/[^\d,]/g, '').replace(',', '.'));
                        const costPrice = parseFloat((product.purchasePrice || "0").replace(/[^\d,]/g, '').replace(',', '.'));
                        const profit = sellPrice - costPrice;
                        const margin = sellPrice > 0 && costPrice > 0 && profit > 0 ? Math.round((profit / sellPrice) * 100) : 0;
                        if (margin > 0) {
                          const formattedProfit = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(profit);
                          return (
                            <div className="px-3 py-1.5 rounded-full bg-green-500/10 border border-green-500/20 text-green-500 text-[10px] uppercase font-black tracking-widest flex items-center gap-1 shadow-[0_0_15px_rgba(34,197,94,0.1)]">
                              <TrendingUp className="w-3 h-3" />
                              {margin}% • {formattedProfit}
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {Array.from(new Set([
                      ...product.flavors,
                      ...Object.keys(product.flavorStock || {}).filter(f => (product.flavorStock?.[f] || 0) > 0)
                    ])).map(f => {
                      const stock = product.flavorStock?.[f] || 0;
                      const isOutOfStock = stock <= 0;
                      return (
                        <span
                          key={f}
                          className={cn(
                            "text-[8px] border px-3 py-2 rounded-lg uppercase tracking-widest flex items-center gap-2 font-bold",
                            isOutOfStock
                              ? "bg-red-500/5 border-red-500/10 text-red-500/40"
                              : "bg-white/[0.03] border-white/5 text-white/30"
                          )}
                        >
                          {f}
                          <span className={cn(
                            "px-1.5 py-0.5 rounded-md font-black text-[7px]",
                            isOutOfStock ? "bg-red-500/20 text-red-500" : "bg-white/10 text-white"
                          )}>
                            {stock}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {activeTab === "requests" && (
          <div className="space-y-10">
            {/* KEY GENERATOR SECTION */}
            <div className="bg-white/[0.02] border border-white/5 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md">
              <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                <Key className="w-32 h-32" />
              </div>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div>
                  <h3 className="text-2xl font-black uppercase tracking-[0.3em] text-white flex items-center gap-3">
                    <Key className="w-6 h-6 text-brand-orange" />
                    Chave de Acesso
                  </h3>
                  <p className="text-[10px] uppercase tracking-widest text-brand-orange font-bold mt-2">Gere keys temporárias para clientes sem indicação</p>
                </div>
              </div>

              <div className="mt-10 flex flex-col md:flex-row items-stretch gap-4">
                <div className="flex-[2] grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/20 ml-4">Identificação</label>
                    <input
                      type="text"
                      value={newKeyLabel}
                      onChange={(e) => setNewKeyLabel(e.target.value)}
                      placeholder="Nome do cliente..."
                      className="w-full bg-white/[0.03] border border-white/10 rounded-2xl py-4 px-6 text-xs font-bold text-white outline-none focus:border-brand-orange transition-all placeholder:text-white/10"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/20 ml-4">Validade</label>
                    <div className="relative group/select">
                      <select
                        value={newKeyHours}
                        onChange={(e) => setNewKeyHours(parseInt(e.target.value))}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl py-4 px-6 text-xs font-bold text-white outline-none focus:border-brand-orange transition-all appearance-none cursor-pointer"
                      >
                        <option value={1} className="bg-[#080808]">1 hora</option>
                        <option value={6} className="bg-[#080808]">6 horas</option>
                        <option value={12} className="bg-[#080808]">12 horas</option>
                        <option value={24} className="bg-[#080808]">24 horas</option>
                        <option value={48} className="bg-[#080808]">48 horas</option>
                        <option value={168} className="bg-[#080808]">1 semana</option>
                      </select>
                      <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 w-3 h-3 text-white/20 group-hover/select:text-brand-orange transition-colors pointer-events-none" />
                    </div>
                  </div>
                </div>

                <div className="flex-1 flex flex-col sm:flex-row gap-3 pt-6 md:pt-0">
                  <button
                    onClick={async () => {
                      if (!newKeyLabel.trim()) { alert("Preencha o nome/identificação."); return; }
                      setIsGeneratingKey(true);
                      try {
                        const key = await createAccessKey(newKeyLabel.trim(), newKeyHours, 'lead');
                        setGeneratedKey(key);
                        setNewKeyLabel("");
                      } catch (err: any) {
                        alert("Erro ao gerar chave: " + (err.message || "Erro"));
                      } finally {
                        setIsGeneratingKey(false);
                      }
                    }}
                    disabled={isGeneratingKey}
                    className="flex-1 bg-gradient-to-br from-brand-purple/20 to-brand-purple/40 border border-brand-purple/30 text-brand-purple px-6 py-4 rounded-2xl font-black uppercase tracking-widest hover:from-brand-purple hover:to-brand-purple hover:text-white transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 group"
                  >
                    {isGeneratingKey ? <div className="w-4 h-4 border-2 border-brand-purple/30 border-t-brand-purple rounded-full animate-spin" /> : <><Zap className="w-4 h-4 group-hover:scale-110 transition-transform" /> Lead</>}
                  </button>
                  <button
                    onClick={async () => {
                      if (!newKeyLabel.trim()) { alert("Preencha o nome/identificação."); return; }
                      setIsGeneratingKey(true);
                      try {
                        const key = await createAccessKey(newKeyLabel.trim(), newKeyHours, 'client');
                        setGeneratedKey(key);
                        setNewKeyLabel("");
                      } catch (err: any) {
                        alert("Erro ao gerar chave: " + (err.message || "Erro"));
                      } finally {
                        setIsGeneratingKey(false);
                      }
                    }}
                    disabled={isGeneratingKey}
                    className="flex-1 bg-gradient-to-br from-green-500/20 to-green-500/40 border border-green-500/30 text-green-400 px-6 py-4 rounded-2xl font-black uppercase tracking-widest hover:from-green-500 hover:to-green-500 hover:text-white transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 group"
                  >
                    {isGeneratingKey ? <div className="w-4 h-4 border-2 border-green-400/30 border-t-green-400 rounded-full animate-spin" /> : <><UserCircle className="w-4 h-4 group-hover:scale-110 transition-transform" /> Cliente</>}
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {generatedKey && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mt-6 p-6 bg-green-500/10 border border-green-500/30 rounded-2xl">
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <p className="text-[9px] uppercase tracking-[0.3em] text-green-400 font-black mb-2">Chave gerada!</p>
                        <p className="text-2xl font-mono font-black text-green-400 tracking-[0.2em]">{generatedKey}</p>
                        <p className="text-[8px] text-white/30 mt-2 uppercase tracking-widest">Envie ao cliente para usar no campo "Quem te indicou"</p>
                      </div>
                      <div className="flex gap-3">
                        <button onClick={() => { navigator.clipboard.writeText(generatedKey); alert("Copiada!"); }} className="p-3 bg-green-500/20 rounded-xl hover:bg-green-500/40 transition-all text-green-400" title="Copiar"><Copy className="w-5 h-5" /></button>
                        <button onClick={() => { const msg = `🔑 *Chave de Acesso — Medellin Real*\n\nSua chave: *${generatedKey}*\n\nUse no campo "Quem te indicou" ao solicitar acesso.\n\n⚠️ Expira em ${newKeyHours}h.`; window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank'); }} className="p-3 bg-green-500/20 rounded-xl hover:bg-green-500/40 transition-all text-green-400" title="WhatsApp"><MessageCircle className="w-5 h-5" /></button>
                        <button onClick={() => setGeneratedKey(null)} className="p-3 bg-white/5 rounded-xl hover:bg-white/10 transition-all text-white/30"><X className="w-5 h-5" /></button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {accessKeys.length > 0 && (
                <div className="mt-8 pt-8 border-t border-white/5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <h4 className="text-[9px] uppercase tracking-[0.4em] font-black text-white/20 flex items-center gap-2">
                      <Key className="w-3 h-3" /> Chaves ({accessKeys.filter(k => !k.used).length} ativas)
                    </h4>

                    <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                      {[
                        { id: 'all', label: 'Tudo' },
                        { id: 'active', label: 'Ativas' },
                        { id: 'used', label: 'UTILIZADAS' },
                        { id: 'expired', label: 'Expiradas' }
                      ].map(f => (
                        <button
                          key={f.id}
                          onClick={() => setAccessKeyFilter(f.id as any)}
                          className={cn(
                            "px-4 py-2 rounded-lg text-[8px] uppercase tracking-widest font-black transition-all",
                            accessKeyFilter === f.id ? "bg-white text-black shadow-lg" : "text-white/30 hover:text-white"
                          )}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {accessKeyFilter !== 'all' && (
                      <button
                        onClick={async () => {
                          const toDelete = accessKeys.filter(ak => {
                            const isExpired = ak.expiresAt?.toDate ? new Date() > ak.expiresAt.toDate() : false;
                            if (accessKeyFilter === 'active') return !ak.used && !isExpired;
                            if (accessKeyFilter === 'used') return ak.used;
                            if (accessKeyFilter === 'expired') return isExpired && !ak.used;
                            return false;
                          });

                          if (toDelete.length === 0) return;

                          if (window.confirm(`Deseja excluir DEFINITIVAMENTE as ${toDelete.length} chaves filtradas (${accessKeyFilter})?`)) {
                            for (const key of toDelete) {
                              await deleteAccessKey(key.id);
                            }
                            alert(`${toDelete.length} chaves removidas.`);
                          }
                        }}
                        className="px-4 py-2 bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl text-[8px] uppercase tracking-widest font-black hover:bg-red-500 hover:text-white transition-all flex items-center gap-2"
                      >
                        <Trash2 className="w-3 h-3" /> Limpar Seleção
                      </button>
                    )}
                  </div>

                  <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                    {accessKeys
                      .filter(ak => {
                        const isExpired = ak.expiresAt?.toDate ? new Date() > ak.expiresAt.toDate() : false;
                        if (accessKeyFilter === 'active') return !ak.used && !isExpired;
                        if (accessKeyFilter === 'used') return ak.used;
                        if (accessKeyFilter === 'expired') return isExpired && !ak.used;
                        return true;
                      })
                      .map(ak => {
                        const isExpired = ak.expiresAt?.toDate ? new Date() > ak.expiresAt.toDate() : false;
                        return (
                          <div key={ak.id} className={cn("flex items-center justify-between p-4 rounded-xl border transition-all", ak.used ? "bg-green-500/5 border-green-500/10" : isExpired ? "bg-red-500/5 border-red-500/10 opacity-50" : "bg-white/[0.02] border-white/5 hover:bg-white/[0.04]")}>
                            <div className="flex items-center gap-4">
                              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", ak.used ? "bg-green-500/20 text-green-400" : isExpired ? "bg-red-500/20 text-red-400" : "bg-brand-orange/20 text-brand-orange")}><Key className="w-4 h-4" /></div>
                              <div>
                                <p className="text-xs font-mono font-black text-white tracking-widest">{ak.key}</p>
                                <p className="text-[8px] text-white/30 uppercase tracking-widest mt-0.5">
                                  {ak.label}
                                  {ak.targetType && <span className={cn("ml-2 px-1.5 py-0.5 rounded-md border", ak.targetType === 'lead' ? "bg-brand-purple/10 text-brand-purple border-brand-purple/20" : "bg-green-500/10 text-green-500 border-green-500/20")}>{ak.targetType}</span>}
                                  {ak.used && <span className="text-green-400 ml-2">• Usada por: {ak.usedBy}</span>}
                                  {isExpired && !ak.used && <span className="text-red-400 ml-2">• Expirada</span>}
                                  {!ak.used && !isExpired && <span className="text-brand-orange ml-2">• Expira: {ak.expiresAt?.toDate?.()?.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>}
                                </p>
                              </div>
                            </div>
                            <button onClick={async () => { if (window.confirm("Excluir esta chave?")) await deleteAccessKey(ak.id); }} className="p-2 bg-white/5 rounded-lg hover:bg-red-500 transition-all text-white/20 hover:text-white"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* PASSWORD RESET REQUESTS GRID */}
            {customers.filter(c => (c as any).passwordResetPending === true).length > 0 && (
              <>
                <div className="mb-6">
                  <p className="text-[10px] uppercase tracking-[0.5em] font-black text-blue-400 flex items-center gap-2">
                    <LockIcon className="w-4 h-4" />
                    Solicitações de Redefinição de Senha ({customers.filter(c => (c as any).passwordResetPending === true).length})
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
                  {customers.filter(c => (c as any).passwordResetPending === true).map((request) => (
                    <motion.div
                      key={request.id + "_reset"}
                      layout
                      className="bg-[#0c0c0c] border border-blue-500/30 p-10 rounded-[3rem] group relative overflow-hidden flex flex-col min-h-[240px]"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-[60px]" />
                      <div className="absolute top-8 right-8 flex gap-3 z-10">
                        <button
                          onClick={async () => {
                            if (window.confirm(`Aprovar redefinição de senha para ${request.name}?`)) {
                              await updateDoc(doc(db, "customers", request.id), {
                                passwordResetPending: false,
                                passwordResetApproved: true,
                              });
                            }
                          }}
                          className="p-3 bg-blue-500 text-white rounded-2xl hover:bg-blue-400 transition-all shadow-[0_0_20px_rgba(59,130,246,0.3)] hover:scale-110 active:scale-95"
                          title="Aprovar Redefinição de Senha"
                        >
                          <LockIcon className="w-5 h-5 font-black" />
                        </button>
                        <button
                          onClick={async () => {
                            await updateDoc(doc(db, "customers", request.id), {
                              passwordResetPending: false,
                              passwordResetApproved: false,
                            });
                          }}
                          className="p-3 bg-white/5 border border-white/10 text-white/40 rounded-2xl hover:bg-red-500 hover:text-white transition-all hover:scale-110 active:scale-95"
                          title="Recusar"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-4 mb-4">
                          <div className="w-12 h-12 bg-blue-500/10 rounded-2xl flex items-center justify-center border border-blue-500/20">
                            <LockIcon className="w-6 h-6 text-blue-400" />
                          </div>
                          <p className="text-[10px] uppercase tracking-[0.5em] text-blue-400 font-black">Redefinir Senha</p>
                        </div>
                        <h3 className="text-3xl font-extrabold uppercase tracking-tighter leading-[0.9] mb-3 pr-24">
                          {request.name}
                        </h3>
                        <p className="text-white/40 text-[10px] font-mono">{formatPhone(request.phone)}</p>
                      </div>
                      <div className="mt-6 pt-6 border-t border-white/5 flex items-center gap-3">
                        <div className="w-2 h-2 bg-blue-400 rounded-full animate-ping" />
                        <span className="text-[10px] uppercase tracking-[0.3em] font-black text-blue-400">Aguardando Aprovação</span>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </>
            )}

            {/* REACTIVATION REQUESTS GRID */}
            {customers.filter(c => !!(c as any)?.reactivationRequested).length > 0 && (
              <>
                <div className="mb-6">
                  <p className="text-[10px] uppercase tracking-[0.5em] font-black text-amber-400 flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Solicitações de Reativação de Conta ({customers.filter(c => !!(c as any)?.reactivationRequested).length})
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
                  {customers.filter(c => !!(c as any)?.reactivationRequested).map((request) => (
                    <motion.div
                      key={request.id + "_reactivation"}
                      layout
                      className="bg-[#0c0c0c] border border-amber-500/30 p-10 rounded-[3rem] group relative overflow-hidden flex flex-col min-h-[300px]"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-[60px]" />
                      <div className="absolute top-8 right-8 flex gap-3 z-10">
                        <button
                          onClick={async () => {
                            if (window.confirm(`Reativar a conta de ${request.name}?`)) {
                              await updateCustomer(request.id, {
                                status: "active",
                                reactivationRequested: false,
                                createdAt: Timestamp.now()
                              });
                            }
                          }}
                          className="p-3 bg-green-500 text-white rounded-2xl hover:bg-green-400 transition-all shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:scale-110 active:scale-95"
                          title="Ativar Conta"
                        >
                          <Check className="w-5 h-5 font-black" />
                        </button>
                        <button
                          onClick={async () => {
                            if (window.confirm(`Não ativar / recusar a reativação de ${request.name}?`)) {
                              await updateCustomer(request.id, {
                                reactivationRequested: false
                              });
                            }
                          }}
                          className="p-3 bg-white/5 border border-white/10 text-white/40 rounded-2xl hover:bg-red-500 hover:text-white transition-all hover:scale-110 active:scale-95"
                          title="Não Ativar"
                        >
                          <X className="w-5 h-5 font-black" />
                        </button>
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center gap-4 mb-6">
                          <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center border border-amber-500/20">
                            <Clock className="w-6 h-6 text-amber-400" />
                          </div>
                          <p className="text-[10px] uppercase tracking-[0.5em] text-amber-400 font-black">Conta Inativa</p>
                        </div>

                        <h3 className="text-3xl font-extrabold uppercase tracking-tighter leading-[0.9] mb-4 pr-24">
                          {request.name}
                        </h3>

                        <div className="flex flex-wrap gap-2 mb-6">
                          {request.username && <span className="text-amber-400 text-[10px] font-black bg-amber-500/10 px-3 py-1 rounded-lg border border-amber-500/20 uppercase tracking-widest">{request.username?.startsWith('@') ? request.username : `@${request.username}`}</span>}
                          {request.instagram && <span className="text-brand-purple text-[10px] font-black bg-brand-purple/10 px-3 py-1 rounded-lg border border-brand-purple/20 uppercase tracking-widest">{request.instagram?.startsWith('@') ? request.instagram : `@${request.instagram}`}</span>}
                          {request.phone && <p className="text-white/40 text-[10px] font-mono italic flex items-center">{formatPhone(request.phone)}</p>}
                        </div>
                      </div>

                      <div className="mt-6 pt-6 border-t border-white/5 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-2 h-2 bg-amber-400 rounded-full animate-ping" />
                          <span className="text-[10px] uppercase tracking-[0.3em] font-black text-amber-400">Solicitação de Reativação</span>
                        </div>
                        {request.phone && (
                          <button
                            onClick={() => {
                              const cleanPhone = request.phone?.replace(/\D/g, '') || '';
                              const targetPhone = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;
                              const msg = `Olá ${request.name}! Sua conta na Medellin Real foi reativada com sucesso. Você já pode fazer login e acessar o catálogo!`;
                              window.open(`https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`, '_blank');
                            }}
                            className="p-2 bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded-xl transition-all flex items-center gap-1.5 text-[8px] uppercase tracking-widest font-black"
                            title="Avisar no WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </>
            )}

            {/* PENDING REQUESTS GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {customers.filter(c => c.status === "pending").map((request) => (
                <motion.div
                  key={request.id}
                  layout
                  className="bg-[#0c0c0c] border border-brand-orange/20 p-10 rounded-[3rem] group relative overflow-hidden flex flex-col min-h-[400px]"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-brand-orange/5 rounded-full blur-[60px]" />
                  <div className="absolute top-8 right-8 flex gap-3 z-10">
                    <button
                      onClick={() => updateCustomer(request.id, { status: "active", type: "lead" })}
                      className="p-3 bg-brand-purple text-white rounded-2xl hover:bg-brand-purple/80 transition-all shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:scale-110 active:scale-95"
                      title="Aprovar como LEAD (Novo)"
                    >
                      <Zap className="w-5 h-5 font-black" />
                    </button>
                    <button
                      onClick={() => updateCustomer(request.id, { status: "active", type: "client" })}
                      className="p-3 bg-green-500 text-white rounded-2xl hover:bg-green-400 transition-all shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:scale-110 active:scale-95"
                      title="Aprovar como CLIENTE"
                    >
                      <UserCircle className="w-5 h-5 font-black" />
                    </button>
                    <button
                      onClick={async () => {
                        if (window.confirm(`Excluir DEFINITIVAMENTE a solicitação de ${request.name}?`)) {
                          await deleteCustomer(request.id);
                        }
                      }}
                      className="p-3 bg-white/5 border border-white/10 text-white/40 rounded-2xl hover:bg-red-500 hover:text-white transition-all hover:scale-110 active:scale-95"
                      title="Excluir Solicitação"
                    >
                      <XCircle className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 bg-brand-orange/10 rounded-2xl flex items-center justify-center border border-brand-orange/20">
                        <UserPlus className="w-6 h-6 text-brand-orange" />
                      </div>
                      <p className="text-[10px] uppercase tracking-[0.5em] text-brand-orange font-black">Pendente</p>
                    </div>

                    <h3 className="text-4xl font-extrabold uppercase tracking-tighter leading-[0.9] mb-4 pr-20">
                      {request.name}
                    </h3>
                    <div className="mb-10">
                      <div className="flex gap-4 mb-3 opacity-40">
                        <div className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
                          <span className="text-[7px] uppercase tracking-widest text-white font-black italic">Username</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-brand-purple" />
                          <span className="text-[7px] uppercase tracking-widest text-white font-black italic">Instagram</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <span className="text-brand-orange text-[10px] font-black bg-brand-orange/10 px-3 py-1 rounded-lg border border-brand-orange/20 uppercase tracking-widest">{request.username?.startsWith('@') ? request.username : `@${request.username}`}</span>
                        {request.instagram && <span className="text-brand-purple text-[10px] font-black bg-brand-purple/10 px-3 py-1 rounded-lg border border-brand-purple/20 uppercase tracking-widest">{request.instagram?.startsWith('@') ? request.instagram : `@${request.instagram}`}</span>}
                        <p className="text-white/40 text-[10px] font-mono italic flex items-center">{formatPhone(request.phone)}</p>
                      </div>
                    </div>

                    <div className="w-full h-px bg-white/5 mb-8" />

                    {request.referredByName ? (
                      <div className="space-y-4 p-6 bg-brand-orange/[0.03] rounded-[2rem] border border-brand-orange/10">
                        <div className="flex items-center gap-2">
                          <p className="text-[8px] uppercase tracking-[0.4em] font-black text-brand-orange/50">Origin / Referral</p>
                        </div>
                        <div>
                          <p className="text-md font-black text-white">{request.referredByName}</p>
                          <p className="text-[10px] text-brand-orange uppercase tracking-widest font-bold">
                            {request.referredBy ? (request.referredBy === 'admin_key' ? 'MedellinReal' : (request.referredBy.startsWith('@') ? request.referredBy : `@${request.referredBy}`)) : request.referredByIdentity}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-6 bg-white/[0.03] rounded-[2rem] border border-white/5">
                        <p className="text-[8px] uppercase tracking-[0.4em] font-black text-white/20 mb-1">Source</p>
                        <p className="text-[10px] text-white/40 uppercase tracking-widest font-black italic">{request.referralType || 'Inscrição Direta'}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-10 pt-8 border-t border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-brand-orange rounded-full animate-ping" />
                      <span className="text-[10px] uppercase tracking-[0.3em] font-black text-brand-orange">Aguardando Avaliação</span>
                    </div>
                    <span className="text-[8px] uppercase tracking-[0.2em] text-white/10 font-bold max-w-[100px] truncate">{request.referredByCode || request.internalNotes}</span>
                  </div>
                </motion.div>
              ))}

              {effectiveResetLogs.filter(l => !l.seen).map((log) => (
                <motion.div
                  key={`reset-${log.id}`}
                  layout
                  className="bg-[#0c0c0c] border border-brand-purple/20 p-10 rounded-[3rem] group relative overflow-hidden flex flex-col min-h-[400px]"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-brand-purple/5 rounded-full blur-[60px]" />
                  <div className="absolute top-8 right-8 flex gap-3 z-10">
                    <button
                      onClick={async () => {
                        if (log.isFromCustomerDoc) {
                          const custId = log.id.replace('cust_', '');
                          await updateCustomer(custId, { passwordResetSeen: true } as any);
                        } else {
                          const { doc, updateDoc } = await import("firebase/firestore");
                          await updateDoc(doc(db, "passwordResetLogs", log.id), { seen: true });
                        }
                      }}
                      className="p-3 bg-brand-purple text-white rounded-2xl hover:bg-brand-purple/80 transition-all shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:scale-110 active:scale-95"
                      title="Marcar como Visto"
                    >
                      <Check className="w-5 h-5 font-black" />
                    </button>
                    <button
                      onClick={async () => {
                        if (window.confirm(`Excluir DEFINITIVAMENTE o registro de redefinição de senha de ${log.customerName}?`)) {
                          if (log.isFromCustomerDoc) {
                            const custId = log.id.replace('cust_', '');
                            await updateCustomer(custId, { lastPasswordResetAt: null as any });
                          } else {
                            await deletePasswordResetLog(log.id);
                          }
                        }
                      }}
                      className="p-3 bg-white/5 border border-white/10 text-white/40 rounded-2xl hover:bg-red-500 hover:text-white transition-all hover:scale-110 active:scale-95"
                      title="Excluir Registro"
                    >
                      <XCircle className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 bg-brand-purple/10 rounded-2xl flex items-center justify-center border border-brand-purple/20">
                        <Key className="w-6 h-6 text-brand-purple" />
                      </div>
                      <p className="text-[10px] uppercase tracking-[0.5em] text-brand-purple font-black">Senha Redefinida</p>
                    </div>

                    <h3 className="text-4xl font-extrabold uppercase tracking-tighter leading-[0.9] mb-4 pr-24">
                      {log.customerName}
                    </h3>
                    <div className="mb-10">
                      <div className="flex flex-wrap gap-2">
                        {log.phone && <p className="text-white/40 text-[10px] font-mono italic flex items-center">{formatPhone(log.phone)}</p>}
                      </div>
                    </div>

                    <div className="w-full h-px bg-white/5 mb-8" />

                    <div className="p-6 bg-white/[0.03] rounded-[2rem] border border-white/5">
                      <p className="text-[8px] uppercase tracking-[0.4em] font-black text-white/20 mb-1">Data / Hora</p>
                      <p className="text-[10px] text-white/40 uppercase tracking-widest font-black italic">{formatResetLogDate(log.resetAt)}</p>
                    </div>
                  </div>

                  <div className="mt-10 pt-8 border-t border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-brand-purple rounded-full animate-ping" />
                      <span className="text-[10px] uppercase tracking-[0.3em] font-black text-brand-purple">Aguardando Ciência</span>
                    </div>
                  </div>
                </motion.div>
              ))}

              {customers.filter(c => c.status === "pending").length === 0 &&
                customers.filter(c => (c as any).passwordResetPending === true).length === 0 &&
                customers.filter(c => !!(c as any)?.reactivationRequested).length === 0 &&
                effectiveResetLogs.filter(l => !l.seen).length === 0 && (
                  <div className="col-span-full py-40 text-center bg-white/[0.01] rounded-[4rem] border border-dashed border-white/5">
                    <ShieldCheck className="w-20 h-20 text-white/5 mx-auto mb-8" />
                    <p className="text-white/20 uppercase tracking-[0.6em] text-[11px] font-black">Nenhuma solicitação pendente no momento</p>
                  </div>
                )}
            </div>

            {/* HISTÓRICO DE REDEFINIÇÕES DE SENHA */}
            <div className="mt-14 pt-10 border-t border-white/5 space-y-6">
              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-2xl bg-brand-orange/10 border border-brand-orange/20 flex items-center justify-center text-brand-orange shadow-[0_0_20px_rgba(249,115,22,0.15)] flex-shrink-0">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs md:text-sm font-black uppercase tracking-[0.2em] text-white">
                    Histórico de Redefinições de Senha
                  </h3>
                  <p className="text-[8px] md:text-[9px] uppercase tracking-[0.2em] text-white/30 font-bold mt-0.5">
                    Registro informativo quando um cliente redefine sua senha — nenhuma ação manual necessária
                  </p>
                </div>
              </div>

              {effectiveResetLogs.filter(l => l.seen).length > 0 ? (
                <div className="space-y-3">
                  {effectiveResetLogs.filter(l => l.seen).map((log) => (
                    <div
                      key={log.id}
                      className="bg-[#090909] border border-white/[0.05] hover:border-white/[0.12] rounded-2xl px-6 py-4 flex items-center justify-between transition-all duration-200 group relative"
                    >
                      {/* Lado Esquerdo: Ícone Chave + Nome + Telefone */}
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-center justify-center text-white/30 group-hover:text-brand-orange group-hover:border-brand-orange/20 transition-all flex-shrink-0">
                          <Key className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white tracking-wide truncate">
                            {log.customerName}
                          </p>
                          <p className="text-[11px] text-white/40 font-mono tracking-wider mt-0.5">
                            {formatPhone(log.phone)}
                          </p>
                        </div>
                      </div>

                      {/* Lado Direito: Data/Hora + Tag SENHA REDEFINIDA */}
                      <div className="flex items-center gap-4 flex-shrink-0">
                        <div className="text-right">
                          <p className="text-[11px] font-mono text-white/40 tracking-wider">
                            {formatResetLogDate(log.resetAt)}
                          </p>
                          <p className="text-[9px] font-black text-brand-orange uppercase tracking-[0.2em] mt-0.5">
                            Confirmado
                          </p>
                        </div>

                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (window.confirm(`Remover definitivamente o registro de histórico de redefinição de ${log.customerName}?`)) {
                              if (log.isFromCustomerDoc) {
                                const custId = log.id.replace('cust_', '');
                                await updateCustomer(custId, { lastPasswordResetAt: null as any });
                              } else {
                                await deletePasswordResetLog(log.id);
                              }
                            }
                          }}
                          className="p-2 bg-white/5 hover:bg-red-500 rounded-lg text-white/20 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                          title="Excluir Histórico"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center bg-white/[0.01] rounded-2xl border border-dashed border-white/5">
                  <Key className="w-8 h-8 text-white/10 mx-auto mb-3" />
                  <p className="text-white/20 uppercase tracking-[0.4em] text-[10px] font-black">
                    Nenhuma redefinição de senha registrada no momento
                  </p>
                </div>
              )}
            </div>
          </div>
        )}


        {activeTab === "customers" && (() => {
          const validCustomers = customers.filter(c => c.status !== "pending");

          const getEffectiveCustomerType = (c: Customer) => {
            if (c.type === "client") return "client";
            const hasPoints = (c.loyaltyPoints && c.loyaltyPoints > 0) || (c.totalPurchases && c.totalPurchases > 0);
            const hasOrders = orders.some(o => (o.clientInfo?.phone && o.clientInfo.phone === c.phone) || o.customerId === c.id);
            if (hasPoints || hasOrders) return "client";
            return c.type || "lead";
          };

          const isCustomerInactive = (c: Customer) => {
            if (c.status === "inactive") return true;
            const effectiveType = getEffectiveCustomerType(c);
            if (effectiveType === "lead" && c.status === "active" && c.createdAt) {
              const time = c.createdAt.toMillis ? c.createdAt.toMillis() : new Date(c.createdAt as any).getTime();
              return (Date.now() - time) > 90 * 24 * 60 * 60 * 1000;
            }
            return false;
          };

          const activeCount = validCustomers.filter(c => !isCustomerInactive(c) && c.status === "active").length;
          const inactiveCount = validCustomers.filter(c => isCustomerInactive(c) || c.status === "inactive").length;
          const totalCount = validCustomers.length;

          const filtered = validCustomers
            .filter(c => {
              if (customerFilterMode === "active") {
                return !isCustomerInactive(c) && c.status === "active";
              }
              if (customerFilterMode === "inactive") {
                return isCustomerInactive(c) || c.status === "inactive";
              }
              return true;
            })
            .filter(c => {
              if (!customerSearch) return true;
              const searchLower = customerSearch.toLowerCase();
              return (
                (c.name && c.name.toLowerCase().includes(searchLower)) ||
                (c.username && c.username.toLowerCase().includes(searchLower)) ||
                (c.instagram && c.instagram.toLowerCase().includes(searchLower)) ||
                (c.phone && c.phone.includes(searchLower))
              );
            });

          return (
            <div className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white/[0.02] border border-white/5 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md">
                <div className="relative z-10">
                  <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white">Controle de Membros</h3>
                  <div className="flex flex-wrap items-center gap-2.5 mt-3">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-orange/10 border border-brand-orange/20 text-brand-orange shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-brand-orange" />
                      {totalCount} Usuários totais
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      {activeCount} Usuários ativos
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/10 border border-rose-500/20 text-rose-400 shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-rose-400" />
                      {inactiveCount} Usuários invativos
                    </span>
                  </div>
                </div>
                <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
                  {/* Filter buttons */}
                  <div className="flex bg-white/[0.03] border border-white/5 p-1 rounded-2xl">
                    {(["all", "active", "inactive"] as const).map((mode) => {
                      const count = mode === "all" ? totalCount : mode === "active" ? activeCount : inactiveCount;
                      const label = mode === "all" ? "Todos" : mode === "active" ? "Ativos" : "Inativos";
                      return (
                        <button
                          key={mode}
                          onClick={() => setCustomerFilterMode(mode)}
                          className={cn(
                            "px-4 py-2 rounded-xl text-[9px] uppercase tracking-widest font-black transition-all flex items-center gap-2",
                            customerFilterMode === mode
                              ? "bg-white text-black shadow-lg"
                              : "text-white/40 hover:text-white"
                          )}
                        >
                          <span>{label}</span>
                          <span className={cn(
                            "px-1.5 py-0.5 rounded-md text-[8px] font-bold transition-colors",
                            customerFilterMode === mode ? "bg-black/10 text-black" : "bg-white/10 text-white/60"
                          )}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Pesquisar por nome ou instagram..."
                      className="w-full bg-white/[0.03] border border-white/10 rounded-2xl pl-12 pr-5 py-3 text-xs text-white placeholder-white/30 focus:border-brand-orange focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filtered.length === 0 ? (
                  <div className="col-span-full py-20 text-center bg-white/[0.01] rounded-[4rem] border border-dashed border-white/5">
                    <p className="text-white/20 uppercase tracking-[0.5em] text-[10px] font-black">Nenhum cliente encontrado</p>
                  </div>
                ) : (
                  filtered.map((customer) => {
                    const customerOrders = orders.filter(o => o.clientInfo.phone === customer.phone && customer.phone);
                    const loyaltyPoints = Math.max(0, customer.loyaltyPoints || 0);
                    const loyaltyProgress = loyaltyPoints % 10;
                    const effectiveType = getEffectiveCustomerType(customer);
                    const isInactive = isCustomerInactive(customer);
                    const displayStatus = isInactive ? "inactive" : customer.status;
                    return (
                      <motion.div
                        key={customer.id}
                        layout
                        className="bg-[#0c0c0c] border border-white/[0.05] p-10 rounded-[3rem] group relative overflow-hidden flex flex-col min-h-[350px]"
                      >
                        {/* Background Glitch Accent */}
                        <div className="absolute top-0 right-0 w-32 h-32 bg-brand-orange/5 rounded-full blur-[60px] group-hover:bg-brand-orange/10 transition-all duration-700" />

                        {/* Actions */}
                        <div className="absolute top-8 right-8 flex gap-3 opacity-0 group-hover:opacity-100 transition-all duration-500 z-10">
                          <button onClick={() => {
                            setExternalPurchaseData({
                              customerId: customer.id,
                              productId: "",
                              flavor: "",
                              quantity: 1,
                              purchaseDate: new Date().toISOString().split('T')[0],
                            });
                            setIsExternalPurchaseModalOpen(true);
                          }} className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-green-500 hover:text-white transition-all" title="Registrar Compra Externa / Adicionar Tokens">
                            <Plus className="w-5 h-5" />
                          </button>
                          <button onClick={() => setSelectedCustomerProfile(customer)} className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-brand-purple hover:text-white transition-all" title="Ver Cartão Fidelidade">
                            <Star className="w-5 h-5" />
                          </button>
                          <button onClick={() => startEditCustomer(customer)} className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-brand-orange hover:text-white transition-all">
                            <Edit2 className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => updateCustomer(customer.id, { type: customer.type === 'lead' ? 'client' : 'lead' })}
                            className={cn(
                              "p-3 border rounded-2xl transition-all",
                              customer.type === 'lead' ? "bg-brand-purple/10 border-brand-purple text-brand-purple hover:bg-brand-purple hover:text-white" : "bg-green-500/10 border-green-500 text-green-500 hover:bg-green-500 hover:text-white"
                            )}
                            title={customer.type === 'lead' ? "Mudar para CLIENTE" : "Mudar para LEAD"}
                          >
                            {customer.type === 'lead' ? <UserCircle className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
                          </button>
                          <button onClick={() => handleDeleteCustomer(customer.id)} className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-red-500 hover:text-white transition-all">
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>

                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-6">
                            <p className="text-[10px] uppercase tracking-[0.5em] text-white/20 font-black">Membership Card</p>
                            {customer.type && (
                              <span className={cn(
                                "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border",
                                customer.type === 'lead' ? "bg-brand-purple/10 text-brand-purple border-brand-purple/20" : "bg-green-500/10 text-green-500 border-green-500/20"
                              )}>
                                {customer.type}
                              </span>
                            )}
                          </div>
                          <h3 className="text-4xl font-black uppercase tracking-tighter leading-[0.9] mb-8 pr-12 group-hover:text-brand-orange transition-colors">
                            {customer.name}
                          </h3>

                          {/* Loyalty Bar */}
                          <div className="mb-6">
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-[8px] uppercase tracking-[0.3em] font-black text-white/20">Cartão Fidelidade</p>
                              <span className="text-[10px] font-black text-brand-orange">{String(loyaltyPoints).padStart(2, '0')}/10 Tokens</span>
                            </div>
                            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-brand-orange to-brand-purple rounded-full transition-all duration-700"
                                style={{ width: `${(loyaltyProgress / 10) * 100}%` }}
                              />
                            </div>
                          </div>

                          <div className="w-full h-px bg-white/5 mb-8" />

                          <div className="space-y-6">
                            {customer.username && (
                              <div className="flex flex-col gap-1">
                                <p className="text-[8px] uppercase tracking-[0.3em] font-black text-white/20">Username / Instagram</p>
                                <div className="flex items-center gap-2">
                                  <p className="text-[11px] font-black tracking-widest text-brand-orange uppercase">{customer.username?.startsWith('@') ? customer.username : `@${customer.username}`}</p>
                                  {customer.instagram && <p className="text-[11px] font-black tracking-widest text-brand-purple uppercase">/ {customer.instagram}</p>}
                                </div>
                              </div>
                            )}

                            {customer.phone && (
                              <div className="flex flex-col gap-1">
                                <p className="text-[8px] uppercase tracking-[0.3em] font-black text-white/20">WhatsApp</p>
                                <p className="text-[11px] font-black tracking-widest text-white uppercase">{formatPhone(customer.phone)}</p>
                              </div>
                            )}

                            {customer.referredByName && (
                              <div className="flex flex-col gap-1">
                                <p className="text-[8px] uppercase tracking-[0.3em] font-black text-white/20">Referrered By</p>
                                <p className="text-[11px] font-black tracking-widest text-white/40 decoration-brand-orange/30 underline-offset-4">
                                  {customer.referredByName} {customer.referredBy ? `(${customer.referredBy === 'admin_key' ? 'MedellinReal' : (customer.referredBy.startsWith('@') ? customer.referredBy : `@${customer.referredBy}`)})` : ''}
                                </p>
                              </div>
                            )}

                            {customer.status === 'active' && customer.phone && (
                              <div className="space-y-3 group/link">
                                <p className="text-[8px] uppercase tracking-[0.4em] text-white/20 font-black">Affiliate Link</p>
                                <div className="relative">
                                  <input
                                    type="text"
                                    readOnly
                                    value={`${window.location.origin}/?ref=${customer.username || customer.phone}`}
                                    className="w-full bg-white/[0.03] border border-white/5 rounded-2xl px-4 py-3.5 text-[10px] font-mono text-white/40 focus:outline-none focus:border-brand-orange/30 transition-all cursor-pointer hover:bg-white/[0.05]"
                                    onClick={(e) => {
                                      const target = e.target as HTMLInputElement;
                                      target.select();
                                      navigator.clipboard.writeText(target.value);
                                      alert("Link de Afiliado copiado com sucesso!");
                                    }}
                                  />
                                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-white/10 group-hover/link:text-brand-orange transition-colors">
                                    <Link2 className="w-4 h-4" />
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-10 flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <div className={cn(
                              "flex items-center gap-3 px-6 py-2.5 rounded-2xl border font-black uppercase tracking-[0.2em] text-[10px]",
                              displayStatus === "active" ? "bg-green-500/10 text-green-500 border-green-500/20" :
                                displayStatus === "blocked" ? "bg-red-500/10 text-red-500 border-red-500/20" :
                                  "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                            )}>
                              <div className={cn("w-1.5 h-1.5 rounded-full", displayStatus === "active" ? "bg-green-500 animate-pulse" : "bg-current")} />
                              {displayStatus === "active" ? "Ativo" : displayStatus === "inactive" ? "Inativo" : displayStatus}
                            </div>
                            {customer.reactivationRequested && (
                              <button
                                onClick={async () => {
                                  if (window.confirm(`Reativar conta de ${customer.name}?`)) {
                                    await updateCustomer(customer.id, {
                                      status: "active",
                                      reactivationRequested: false,
                                      createdAt: Timestamp.now()
                                    });
                                  }
                                }}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[8px] uppercase tracking-widest font-black hover:bg-amber-500 hover:text-black transition-all"
                                title="Aprovar Reativação"
                              >
                                <Clock className="w-3 h-3 animate-pulse" /> Reativar
                              </button>
                            )}
                          </div>

                          {customerOrders.length > 0 && (
                            <span className="text-[9px] font-black text-white/20 uppercase tracking-widest">{String(customerOrders.length).padStart(2, '0')} pedido{customerOrders.length !== 1 ? 's' : ''}</span>
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })()}

        {activeTab === "influencers" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {influencers.map((influencer) => (
              <motion.div
                key={influencer.id}
                layout
                className="bg-[#0b0b0b] border border-brand-purple/10 p-10 rounded-[3rem] group relative overflow-hidden flex flex-col min-h-[350px]"
              >
                {/* Background Glow */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-brand-purple/5 rounded-full blur-[60px] group-hover:bg-brand-purple/10 transition-all duration-700" />

                <div className="absolute top-8 right-8 flex gap-3 opacity-0 group-hover:opacity-100 transition-all duration-500 z-10">
                  <button onClick={() => startEditInfluencer(influencer)} className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-brand-purple hover:text-white transition-all">
                    <Edit2 className="w-5 h-5" />
                  </button>
                  <button onClick={() => handleDeleteInfluencer(influencer.id)} className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-red-500 hover:text-white transition-all">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center border border-white/5">
                      <Camera className="w-6 h-6 text-brand-purple" />
                    </div>
                    <p className="text-[10px] uppercase tracking-[0.5em] text-white/20 font-black">Creator Card</p>
                  </div>

                  <h3 className="text-4xl font-extrabold uppercase tracking-tighter leading-[0.9] mb-4 pr-12 group-hover:text-brand-purple transition-colors">
                    {influencer.name}
                  </h3>
                  <p className="text-brand-purple text-xs font-black tracking-[0.4em] mb-10">{influencer.instagram}</p>

                  <div className="w-full h-px bg-white/5 mb-8" />

                  {influencer.status === 'active' && (
                    <div className="space-y-3 group/link">
                      <p className="text-[8px] uppercase tracking-[0.3em] font-black text-white/20">Creator Affiliate Link</p>
                      <div className="relative">
                        <input
                          type="text"
                          readOnly
                          value={`${window.location.origin}/?ref=${influencer.instagram.replace('@', '')}`}
                          className="w-full bg-white/[0.03] border border-white/5 rounded-2xl px-4 py-3.5 text-[10px] font-mono text-white/40 focus:outline-none focus:border-brand-purple/30 transition-all cursor-pointer hover:bg-white/[0.08]"
                          onClick={(e) => {
                            const target = e.target as HTMLInputElement;
                            target.select();
                            navigator.clipboard.writeText(target.value);
                            alert("Link de Influenciador copiado!");
                          }}
                        />
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-white/10 group-hover/link:text-brand-purple transition-colors">
                          <Link2 className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-10 flex items-center justify-between">
                  <span className={cn(
                    "text-[10px] uppercase tracking-widest font-black px-6 py-2.5 rounded-2xl border",
                    influencer.status === "active" ? "bg-green-500/10 text-green-500 border-green-500/20" : "bg-red-500/10 text-red-500 border-red-500/20"
                  )}>
                    {influencer.status === "active" ? "Parceiro Ativo" : "Inativo"}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
        {activeTab === "sales" && (
          <div className="space-y-12">
            {/* Filter & Search Header */}
            <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between mb-8">
              <div className="flex bg-white/5 p-1 rounded-2xl border border-white/10">
                <button
                  onClick={() => setOrderFilter("all")}
                  className={cn(
                    "px-6 py-2.5 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all",
                    orderFilter === "all" ? "bg-white text-black shadow-lg" : "text-white/40 hover:text-white"
                  )}
                >
                  Todos
                </button>
                <button
                  onClick={() => setOrderFilter("pending")}
                  className={cn(
                    "px-6 py-2.5 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all",
                    orderFilter === "pending" ? "bg-white text-black shadow-lg" : "text-white/40 hover:text-white"
                  )}
                >
                  Pendentes
                </button>
                <button
                  onClick={() => setOrderFilter("confirmed")}
                  className={cn(
                    "px-6 py-2.5 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all",
                    orderFilter === "confirmed" ? "bg-white text-black shadow-lg" : "text-white/40 hover:text-white"
                  )}
                >
                  Confirmados
                </button>
              </div>

              <button
                onClick={() => setIsManualOrderModalOpen(true)}
                className="bg-brand-purple text-white px-6 py-3 rounded-2xl text-[10px] uppercase tracking-widest font-black hover:bg-brand-purple/80 transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Lançamento Manual / Parceria
              </button>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2rem]">
                <TrendingUp className="w-7 h-7 text-green-500 mb-4" />
                <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">Pedidos Confirmados</p>
                <p className="text-4xl font-black">{orders.filter(o => o.status === 'confirmed' && o.tipo !== 'perda').length}</p>
              </div>
              <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2rem]">
                <Clock className="w-7 h-7 text-brand-orange mb-4" />
                <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">Pedidos Pendentes</p>
                <p className="text-4xl font-black">{orders.filter(o => o.status === 'pending').length}</p>
              </div>
              <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2rem]">
                <Package className="w-7 h-7 text-brand-purple mb-4" />
                <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">Itens Vendidos</p>
                <p className="text-4xl font-black">
                  {orders.filter(o => o.status === 'confirmed' && o.tipo !== 'perda').reduce((acc, o) => acc + o.items.filter(item => !item.price.includes('PERDA')).reduce((sum, item) => sum + (item.quantity || 1), 0), 0)}
                </p>
              </div>
              <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2rem]">
                <div className="flex gap-4 mb-4">
                  <ShoppingBag className="w-7 h-7 text-brand-orange" />
                  <Sparkles className="w-7 h-7 text-brand-orange opacity-40" />
                </div>
                <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">Materiais Despachados</p>
                <div className="flex items-end gap-6">
                  <div>
                    <p className="text-3xl font-black font-mono">{orders.reduce((acc, o) => acc + (o.bagsUsed || 0), 0)}</p>
                    <p className="text-[8px] uppercase tracking-widest text-white/20 font-bold">Sacolas</p>
                  </div>
                  <div className="w-px h-10 bg-white/5" />
                  <div>
                    <p className="text-3xl font-black font-mono">{orders.reduce((acc, o) => acc + (o.stickersUsed || 0), 0)}</p>
                    <p className="text-[8px] uppercase tracking-widest text-white/20 font-bold">Adesivos</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Order Lookup / Confirmation */}
            <div className="bg-white/[0.02] border border-white/5 p-10 rounded-[2rem]">
              <h3 className="text-lg font-black uppercase tracking-widest mb-2">Confirmar Pagamento via Código</h3>
              <p className="text-white/30 text-[10px] uppercase tracking-widest mb-8">Digite o código do pedido recebido no WhatsApp para dar baixa</p>
              <div className="flex gap-4">
                <input
                  type="text"
                  value={orderCodeInput}
                  onChange={(e) => setOrderCodeInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && handleLookupOrder()}
                  placeholder="Ex: MR-7K3X"
                  className="flex-1 bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-4 text-white text-lg font-black tracking-[0.3em] focus:border-brand-orange focus:outline-none transition-colors uppercase"
                />
                <button
                  onClick={handleLookupOrder}
                  disabled={lookupLoading}
                  className="flex items-center gap-3 bg-brand-orange text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-brand-purple transition-all"
                >
                  <Search className="w-5 h-5" />
                  {lookupLoading ? "Buscando..." : "Buscar"}
                </button>
              </div>

              {lookupError && (
                <p className="mt-6 text-red-500 text-[11px] uppercase tracking-widest font-black">{lookupError}</p>
              )}

              {lookupOrder && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "mt-8 p-8 rounded-[1.5rem] border",
                    lookupOrder.status === 'confirmed'
                      ? "bg-green-500/5 border-green-500/20"
                      : "bg-brand-orange/5 border-brand-orange/20"
                  )}
                >
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.3em] text-white/30 mb-1">Pedido encontrado</p>
                      <h4 className="text-2xl font-black tracking-widest">{lookupOrder.orderId}</h4>
                    </div>
                    <div className="flex flex-col">
                      <span className={cn(
                        "text-[9px] uppercase tracking-widest font-black px-4 py-2 rounded-full border mb-3 w-fit",
                        lookupOrder.status === 'confirmed'
                          ? "bg-green-500/10 text-green-500 border-green-500/20"
                          : "bg-brand-orange/10 text-brand-orange border-brand-orange/20"
                      )}>
                        {lookupOrder.status === 'confirmed' ? 'Confirmado' : 'Aguardando Pagamento'}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setEditingOrderData(JSON.parse(JSON.stringify(lookupOrder)));
                            setIsEditingOrder(true);
                          }}
                          className="flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-widest text-white/40 hover:text-white hover:bg-white/10 transition-all"
                        >
                          <Edit2 className="w-3 h-3" /> Editar
                        </button>
                        {lookupOrder.editHistory && lookupOrder.editHistory.length > 0 && (
                          <button
                            onClick={() => setShowCorrectionAudit(!showCorrectionAudit)}
                            className="flex items-center gap-2 px-3 py-1.5 bg-brand-purple/10 border border-brand-purple/20 rounded-xl text-[9px] font-black uppercase tracking-widest text-brand-purple hover:bg-brand-purple/20 transition-all"
                          >
                            <History className="w-3 h-3" /> Auditoria ({lookupOrder.editHistory.length})
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 🛠️ CORRECTION CENTER UI */}
                  {isEditingOrder && editingOrderData && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mb-12 p-8 bg-brand-purple/5 border border-brand-purple/10 rounded-[2rem] space-y-8"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h5 className="text-md font-black uppercase tracking-widest text-brand-purple">Centro de Correção Financeira</h5>
                          <p className="text-[10px] text-white/40 uppercase tracking-widest">Modificações auditadas para ajuste de histórico</p>
                        </div>
                        <div className="flex bg-white/5 p-1 rounded-xl">
                          <button
                            onClick={() => setCorrectionBatchSync(false)}
                            className={cn(
                              "px-4 py-2 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all",
                              !correctionBatchSync ? "bg-brand-purple text-white shadow-lg" : "text-white/30"
                            )}
                          >Apenas Financeiro</button>
                          <button
                            onClick={() => setCorrectionBatchSync(true)}
                            className={cn(
                              "px-4 py-2 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all",
                              correctionBatchSync ? "bg-red-500 text-white shadow-lg" : "text-white/30"
                            )}
                          >Sincronizar Estoque</button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                          <label className="text-[9px] uppercase tracking-widest font-black text-white/30">Tipo do Pedido</label>
                          <select
                            value={editingOrderData.tipo}
                            onChange={(e) => setEditingOrderData({ ...editingOrderData, tipo: e.target.value as any })}
                            className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs font-black uppercase text-white outline-none focus:border-brand-purple"
                          >
                            <option value="venda">Volume de Vendas Standard</option>
                            <option value="fidelidade">Cartão Fidelidade (CORTESIA)</option>
                            <option value="parceria">Publicidade / Parceria</option>
                            <option value="garantia">Garantia / Troca</option>
                            <option value="perda">Perdas/Defeitos / Erro Interno</option>
                          </select>
                        </div>
                        <div className="space-y-4">
                          <label className="text-[9px] uppercase tracking-widest font-black text-white/30">Custo Real de Envio</label>
                          <input
                            type="text"
                            value={editingOrderData.actualShippingCost}
                            onChange={(e) => setEditingOrderData({ ...editingOrderData, actualShippingCost: e.target.value })}
                            className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs font-black text-white outline-none focus:border-brand-purple"
                          />
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <label className="text-[9px] uppercase tracking-widest font-black text-white/30">Itens, Balanço e Custos p/ Unidade</label>
                          <button
                            onClick={handleRecalculateOrderCosts}
                            className="text-[9px] font-black uppercase tracking-widest text-brand-purple border-b border-brand-purple/30 hover:border-brand-purple transition-all"
                          >Recalcular do Catálogo</button>
                        </div>
                        <div className="space-y-3">
                          {editingOrderData.items.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-4 bg-black/40 p-5 rounded-2xl border border-white/5">
                              <Package className="w-4 h-4 text-white/20" />
                              <div className="flex-1">
                                <p className="text-[10px] font-black uppercase text-white/60">{item.productName}</p>
                                <p className="text-[9px] text-white/30">{item.flavor}</p>
                              </div>
                              <div className="flex items-center gap-8">
                                <div className="text-right">
                                  <p className="text-[8px] uppercase tracking-widest font-black text-white/20 mb-1">Preço p/ Cliente</p>
                                  <div className="flex items-center gap-3">
                                    <span className="text-[9px] text-white/20 line-through">{formatCurrency(parsePrice(lookupOrder.items[idx]?.price))}</span>
                                    <input
                                      type="number"
                                      step="1"
                                      value={parsePrice(item.price)}
                                      onChange={(e) => {
                                        const newItems = [...editingOrderData.items];
                                        const newPrice = parseFloat(e.target.value) || 0;
                                        newItems[idx] = {
                                          ...item,
                                          price: newPrice.toString(),
                                          unitProfit: newPrice - item.unitCost
                                        };
                                        setEditingOrderData({ ...editingOrderData, items: newItems });
                                      }}
                                      className="w-24 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs font-black text-white outline-none focus:border-brand-orange"
                                    />
                                  </div>
                                </div>

                                <div className="text-right">
                                  <p className="text-[8px] uppercase tracking-widest font-black text-white/20 mb-1">Meu Custo (Reposição)</p>
                                  <div className="flex items-center gap-3">
                                    <span className="text-[9px] text-white/20 line-through">{formatCurrency(lookupOrder.items[idx]?.unitCost || 0)}</span>
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.unitCost}
                                      onChange={(e) => {
                                        const newItems = [...editingOrderData.items];
                                        const newCost = parseFloat(e.target.value) || 0;
                                        newItems[idx] = {
                                          ...item,
                                          unitCost: newCost,
                                          unitProfit: parsePrice(item.price) - newCost
                                        };
                                        setEditingOrderData({ ...editingOrderData, items: newItems });
                                      }}
                                      className="w-24 bg-brand-purple/10 border border-brand-purple/20 rounded-lg px-2 py-1 text-xs font-black text-brand-purple outline-none"
                                    />
                                  </div>
                                </div>

                                <div className="text-right border-l border-white/5 pl-8">
                                  <p className="text-[8px] uppercase tracking-widest font-black text-white/20 mb-1">Lucro Unitário</p>
                                  <p className={cn(
                                    "text-sm font-black italic",
                                    (parsePrice(item.price) - item.unitCost) >= 0 ? "text-green-500" : "text-red-500"
                                  )}>
                                    {formatCurrency(parsePrice(item.price) - item.unitCost)}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-4 pt-4">
                        <button
                          onClick={handleUpdateOrder}
                          className="flex-1 bg-brand-purple text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-brand-purple/80 transition-all shadow-xl shadow-brand-purple/20"
                        >Salvar Mudanças Auditadas</button>
                        <button
                          onClick={() => {
                            setIsEditingOrder(false);
                            setEditingOrderData(null);
                          }}
                          className="px-8 bg-white/5 border border-white/10 text-white/40 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-white/10 hover:text-white transition-all"
                        >Cancelar</button>
                      </div>
                    </motion.div>
                  )}

                  {/* 🕵️ AUDIT LOG UI */}
                  {showCorrectionAudit && lookupOrder.editHistory && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="mb-12 p-8 bg-white/[0.02] border border-white/5 rounded-[2rem] space-y-6"
                    >
                      <h5 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">Histórico de Alterações</h5>
                      <div className="space-y-4">
                        {lookupOrder.editHistory.slice().reverse().map((entry, idx) => (
                          <div key={idx} className="p-5 bg-white/[0.01] rounded-2xl border border-white/5 relative">
                            <div className="flex justify-between items-start mb-4">
                              <div className="flex items-center gap-3">
                                <UserCircle className="w-4 h-4 text-brand-orange" />
                                <p className="text-[10px] font-bold text-white/60">{entry.user}</p>
                              </div>
                              <p className="text-[9px] text-white/20 font-mono">
                                {entry.date instanceof Timestamp ? entry.date.toDate().toLocaleString() :
                                  new Date(entry.date?.seconds * 1000).toLocaleString()}
                              </p>
                            </div>
                            <div className="space-y-2">
                              {entry.changes.map((change: any, cidx: number) => (
                                <div key={cidx} className="flex items-center gap-4 text-[9px] font-medium">
                                  <span className="text-white/30 uppercase tracking-widest min-w-[80px]">{change.field}:</span>
                                  <span className="text-red-500/50 line-through">{String(change.oldValue)}</span>
                                  <ChevronRight className="w-3 h-3 text-white/10" />
                                  <span className="text-green-500 font-black">{String(change.newValue)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {/* Client Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    <div className="space-y-3">
                      <p className="text-[9px] uppercase tracking-[0.3em] text-white/30">Cliente</p>
                      <p className="font-black text-white">{lookupOrder.clientInfo.fullName}</p>
                      <p className="text-white/50 text-sm">{formatPhone(lookupOrder.clientInfo.phone)}</p>
                    </div>
                    <div className="space-y-3">
                      <p className="text-[9px] uppercase tracking-[0.3em] text-white/30">Entrega</p>
                      <p className="text-white/80 text-sm">{lookupOrder.clientInfo.address}, {lookupOrder.clientInfo.number}</p>
                      <p className="text-white/50 text-xs">CEP: {lookupOrder.clientInfo.cep}</p>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="space-y-3 mb-8">
                    <p className="text-[9px] uppercase tracking-[0.3em] text-white/30 mb-4">Itens do Pedido ({lookupOrder.items.length})</p>
                    {lookupOrder.items.map((item, i) => (
                      <div key={i} className="flex items-center gap-4 bg-white/[0.03] border border-white/5 p-4 rounded-xl">
                        <Package className="w-4 h-4 text-brand-orange flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-[10px] font-black uppercase tracking-widest">
                            {item.productName} <span className="text-brand-orange ml-2">({String(item.quantity || 1).padStart(2, '0')}x)</span>
                          </p>
                          <p className="text-brand-orange text-xs">{item.flavor}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-green-500 font-mono text-sm font-black">
                            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parsePrice(item.price) * (item.quantity || 1))}
                          </p>
                          <p className="text-[8px] text-white/30 font-mono tracking-widest">{item.price} cada</p>
                        </div>
                      </div>
                    ))}
                    {/* 📦 MATERIAIS OPERACIONAIS (Apenas para pedidos confirmados) */}
                    {lookupOrder.status === 'confirmed' && (
                      <div className="mt-8 pt-6 border-t border-white/5 space-y-4">
                        <p className="text-[9px] uppercase tracking-[0.3em] text-white/20 font-black mb-2 px-2">📦 Gestão de Materiais</p>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <ShoppingBag className="w-4 h-4 text-brand-orange" />
                              <span className="text-[9px] uppercase tracking-widest font-bold text-white/40">Sacolas</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => handleUpdateOrderMaterials(lookupOrder, 'bags', -1)}
                                className="w-6 h-6 bg-white/5 rounded-lg flex items-center justify-center hover:bg-white/10 text-white/30 transition-colors"
                              >-</button>
                              <span className="text-xs font-mono font-black text-white min-w-[15px] text-center">{lookupOrder.bagsUsed || 0}</span>
                              <button
                                onClick={() => handleUpdateOrderMaterials(lookupOrder, 'bags', 1)}
                                className="w-6 h-6 bg-white/5 rounded-lg flex items-center justify-center hover:bg-white/10 text-white/30 transition-colors"
                              >+</button>
                            </div>
                          </div>
                          <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Sparkles className="w-4 h-4 text-brand-orange" />
                              <span className="text-[9px] uppercase tracking-widest font-bold text-white/40">Adesivos</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => handleUpdateOrderMaterials(lookupOrder, 'stickers', -1)}
                                className="w-6 h-6 bg-white/5 rounded-lg flex items-center justify-center hover:bg-white/10 text-white/30 transition-colors"
                              >-</button>
                              <span className="text-xs font-mono font-black text-white min-w-[15px] text-center">{lookupOrder.stickersUsed || 0}</span>
                              <button
                                onClick={() => handleUpdateOrderMaterials(lookupOrder, 'stickers', 1)}
                                className="w-6 h-6 bg-white/5 rounded-lg flex items-center justify-center hover:bg-white/10 text-white/30 transition-colors"
                              >+</button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="h-px w-full bg-white/5 my-4" />
                    <div className="flex justify-between items-center px-4">
                      <span className="text-[10px] font-black uppercase tracking-widest text-white/50">Total Geral (Produtos + Frete)</span>
                      <span className="text-xl font-mono font-black text-white">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                          (() => {
                            const isPickup = lookupOrder.deliveryType === 'pickup' ||
                              (lookupOrder.shippingDiscount !== undefined && lookupOrder.shippingDiscount >= 20) ||
                              lookupOrder.couponCode === 'RETIRADA' ||
                              lookupOrder.clientInfo?.observations?.toUpperCase().includes('RETIRADA');

                            const itemsTotalRaw = lookupOrder.items.reduce((sum, i) => sum + (parsePrice(i.price) * (i.quantity || 1)), 0);
                            const itemsTotal = Math.max(0, itemsTotalRaw - (lookupOrder.productDiscount || 0));
                            const shippingVal = isPickup ? 0 : 20;

                            return itemsTotal + shippingVal;
                          })()
                        )}
                      </span>
                    </div>
                  </div>

                  {lookupOrder.status !== 'confirmed' && (
                    <button
                      onClick={() => handleConfirmOrder(lookupOrder)}
                      className="w-full flex items-center justify-center gap-3 bg-green-500 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-green-400 transition-all shadow-[0_0_30px_rgba(34,197,94,0.2)]"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      Confirmar Pagamento e Dar Baixa no Estoque
                    </button>
                  )}
                  {lookupOrder.status === 'confirmed' && (
                    <p className="text-center text-green-500 text-[11px] uppercase tracking-widest font-black">✓ Pagamento já confirmado em {lookupOrder.confirmedAt?.toDate().toLocaleString('pt-BR')}</p>
                  )}
                </motion.div>
              )}
            </div>

            {/* Orders Table */}
            <div className="overflow-x-auto rounded-[2rem] border border-white/5 bg-white/[0.01]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="p-8 text-[10px] uppercase tracking-[0.4em] font-black text-white/40">Código</th>
                    <th className="p-8 text-[10px] uppercase tracking-[0.4em] font-black text-white/40">Data</th>
                    <th className="p-8 text-[10px] uppercase tracking-[0.4em] font-black text-white/40">Cliente</th>
                    <th className="p-8 text-[10px] uppercase tracking-[0.4em] font-black text-white/40">Itens</th>
                    <th className="p-8 text-[10px] uppercase tracking-[0.4em] font-black text-white/40">Status</th>
                    <th className="p-8 text-[10px] uppercase tracking-[0.4em] font-black text-white/40 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.02]">
                  {orders
                    .filter(o => orderFilter === "all" ? true : o.status === orderFilter)
                    .map((order) => (
                      <tr key={order.id} className={cn(
                        "hover:bg-white/[0.01] transition-colors relative",
                        order.tipo === 'fidelidade' && "bg-brand-purple/[0.03]",
                        order.tipo === 'parceria' && "bg-brand-orange/[0.03]"
                      )}>
                        <td className="p-8 relative">
                          {order.tipo === 'fidelidade' && (
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-brand-purple shadow-[0_0_15px_rgba(168,85,247,0.4)]" />
                          )}
                          {order.tipo === 'parceria' && (
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-brand-orange shadow-[0_0_15px_rgba(249,115,22,0.4)]" />
                          )}
                          <div className="flex flex-col gap-2">
                            <span className="font-mono font-black text-brand-orange tracking-widest">{order.orderId}</span>
                            {order.tipo === 'fidelidade' && (
                              <span className="flex items-center gap-1.5 text-[7px] font-black uppercase tracking-widest text-brand-purple bg-brand-purple/10 w-fit px-2 py-0.5 rounded-md border border-brand-purple/20 animate-pulse">
                                <Gift className="w-2.5 h-2.5" /> CORTESIA
                              </span>
                            )}
                            {order.tipo === 'parceria' && (
                              <span className="flex items-center gap-1.5 text-[7px] font-black uppercase tracking-widest text-brand-orange bg-brand-orange/10 w-fit px-2 py-0.5 rounded-md border border-brand-orange/20 animate-pulse">
                                <Megaphone className="w-2.5 h-2.5" /> PUBLICIDADE
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-8 text-[11px] font-mono whitespace-nowrap text-white/40">
                          {order.timestamp?.toDate().toLocaleString('pt-BR')}
                        </td>
                        <td className="p-8">
                          <p className="text-[11px] font-black uppercase">{order.clientInfo.fullName}</p>
                          <p className="text-[10px] text-white/30">{formatPhone(order.clientInfo.phone)}</p>
                        </td>
                        <td className="p-8">
                          <div className="space-y-2">
                            {(() => {
                              const totalQty = order.items.reduce((sum, item) => sum + (item.quantity || 1), 0);
                              return (
                                <span className="text-[11px] bg-white/5 px-3 py-1 rounded-full block w-fit">
                                  {String(totalQty).padStart(2, '0')} {totalQty === 1 ? 'unidade' : 'unidades'}
                                </span>
                              );
                            })()}
                            <div className="flex gap-2">
                              {order.bagsUsed > 0 && (
                                <span className="text-[8px] bg-brand-orange/10 text-brand-orange border border-brand-orange/20 px-2 py-0.5 rounded flex items-center gap-1 font-black">
                                  <ShoppingBag className="w-2.5 h-2.5" /> {order.bagsUsed}
                                </span>
                              )}
                              {order.stickersUsed > 0 && (
                                <span className="text-[8px] bg-brand-orange/10 text-brand-orange border border-brand-orange/20 px-2 py-0.5 rounded flex items-center gap-1 font-black">
                                  <Sparkles className="w-2.5 h-2.5" /> {order.stickersUsed}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-8">
                          <span className={cn(
                            "text-[8px] px-3 py-1.5 rounded-full uppercase tracking-widest font-black border",
                            order.status === 'confirmed'
                              ? "bg-green-500/10 text-green-500 border-green-500/20"
                              : "bg-brand-orange/10 text-brand-orange border-brand-orange/20"
                          )}>
                            {order.status === 'confirmed' ? 'Confirmado' : 'Pendente'}
                          </span>
                        </td>
                        <td className="p-8 text-right">
                          <div className="flex items-center justify-end gap-3">
                            <button
                              onClick={() => setSelectedOrder(order)}
                              className="flex items-center gap-2 bg-white/5 border border-white/10 px-4 py-2 rounded-xl text-[9px] uppercase tracking-widest font-black hover:bg-white/10 transition-all"
                            >
                              <Eye className="w-3.5 h-3.5" /> Ver Detalhes
                            </button>
                            <button
                              onClick={() => handleDeleteOrder(order.id)}
                              className="p-2.5 bg-white/5 border border-white/10 rounded-xl text-white/20 hover:bg-red-500 hover:text-white transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {orders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-24 text-center">
                        <p className="text-white/20 uppercase tracking-[0.5em] text-[10px] font-black">Nenhum pedido registrado ainda</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Manual Order Modal */}
            {isManualOrderModalOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-[#0a0a0a] border border-white/10 rounded-[2.5rem] p-10 w-full max-w-2xl relative my-auto shadow-[0_0_50px_rgba(139,92,246,0.1)]"
                >
                  <button
                    onClick={() => setIsManualOrderModalOpen(false)}
                    className="absolute top-8 right-8 text-white/20 hover:text-white transition-colors"
                  >
                    <X className="w-6 h-6" />
                  </button>

                  <h3 className="text-2xl font-black uppercase tracking-[0.3em] mb-2 text-white">
                    {manualOrderData.tipo === 'fidelidade' ? 'Baixa Cartão Fidelidade' : manualOrderData.tipo === 'perda' ? 'Registro de Perdas/Defeitos/Erro' : manualOrderData.tipo === 'garantia' ? 'Registro de Garantia' : 'Lançamento Manual'}
                  </h3>
                  <p className="text-[10px] text-white/30 uppercase tracking-[0.4em] mb-10 pb-6 border-b border-white/5">
                    {manualOrderData.tipo === 'fidelidade' ? 'Registrar item gratuito de cliente' : manualOrderData.tipo === 'perda' ? 'Registrar perdas/defeitos física / erro' : manualOrderData.tipo === 'garantia' ? 'Troca ou envio por garantia' : 'Registro de Saídas - Cartões Fidelidades e Publicidades'}
                  </p>

                  <div className="space-y-8 max-h-[50vh] overflow-y-auto pr-4 custom-scrollbar">
                    {manualOrderData.items.map((item, idx) => (
                      <div key={idx} className="p-6 bg-white/[0.02] border border-white/5 rounded-3xl space-y-5 relative group">
                        {manualOrderData.items.length > 1 && (
                          <button
                            onClick={() => {
                              const newItems = [...manualOrderData.items];
                              newItems.splice(idx, 1);
                              setManualOrderData({ ...manualOrderData, items: newItems });
                            }}
                            className="absolute -top-3 -right-3 w-8 h-8 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:scale-110 shadow-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          <div className="space-y-2">
                            <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/40 ml-2">Produto *</label>
                            <select
                              value={item.productId}
                              onChange={e => {
                                const newItems = [...manualOrderData.items];
                                newItems[idx].productId = e.target.value;
                                const p = products.find(prod => prod.id === e.target.value);
                                if (p) {
                                  if (manualOrderData.tipo === 'perda') {
                                    // Auto-seleciona o primeiro sabor COM estoque > 0
                                    const firstAvailable = p.flavors.find(f => (p.flavorStock?.[f] || 0) > 0);
                                    newItems[idx].flavor = firstAvailable || '';
                                  } else {
                                    newItems[idx].flavor = p.flavors[0];
                                  }
                                }
                                setManualOrderData({ ...manualOrderData, items: newItems });
                              }}
                              className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-brand-purple outline-none appearance-none"
                            >
                              <option value="">Selecione um Produto</option>
                              {products.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-2">
                            <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/40 ml-2">Sabor *</label>
                            <select
                              value={item.flavor}
                              onChange={e => {
                                const newItems = [...manualOrderData.items];
                                newItems[idx].flavor = e.target.value;
                                setManualOrderData({ ...manualOrderData, items: newItems });
                              }}
                              disabled={!item.productId}
                              className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-brand-purple outline-none appearance-none disabled:opacity-20"
                            >
                              <option value="">Selecione o Sabor</option>
                              {(() => {
                                const selectedProduct = products.find(p => p.id === item.productId);
                                if (!selectedProduct) return null;

                                const stockFlavors = Object.keys(selectedProduct.flavorStock || {}).filter(f => (selectedProduct.flavorStock?.[f] || 0) > 0);
                                const combinedFlavors = Array.from(new Set([...selectedProduct.flavors, ...stockFlavors]));

                                return combinedFlavors.map(f => {
                                  let stock = 0;
                                  if (selectedProduct.flavorStock) {
                                    // Busing case-insensitive find in flavorStock
                                    const actualKey = Object.keys(selectedProduct.flavorStock).find(k => k.trim().toLowerCase() === f.trim().toLowerCase()) || f;
                                    stock = selectedProduct.flavorStock[actualKey] || 0;
                                  }

                                  return (
                                    <option key={f} value={f}>
                                      {f.toUpperCase()} ({stock} un.)
                                    </option>
                                  );
                                });
                              })()}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-5">
                          <div className="space-y-2">
                            <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/40 ml-2">Quantidade *</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={String(item.quantity).padStart(2, '0')}
                              onChange={e => {
                                const val = e.target.value.replace(/\D/g, '');
                                const newItems = [...manualOrderData.items];
                                newItems[idx].quantity = parseInt(val) || 1;
                                setManualOrderData({ ...manualOrderData, items: newItems });
                              }}
                              className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-brand-purple outline-none"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/40 ml-2">Valor *</label>
                            <input
                              type="text"
                              value={item.price}
                              onChange={e => {
                                const newItems = [...manualOrderData.items];
                                newItems[idx].price = e.target.value;
                                setManualOrderData({ ...manualOrderData, items: newItems });
                              }}
                              className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-brand-purple outline-none"
                              placeholder="R$ 0,00"
                            />
                          </div>
                        </div>
                      </div>
                    ))}

                    <button
                      onClick={() => setManualOrderData({
                        ...manualOrderData,
                        items: [...manualOrderData.items, { productId: "", flavor: "", quantity: 1, price: "CORTESIA (Fidelidade)" }]
                      })}
                      className="w-full py-4 border border-dashed border-white/20 rounded-2xl text-[10px] uppercase font-black tracking-widest text-white/30 hover:text-white hover:border-white/40 transition-all flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> Adicionar Outro Item
                    </button>
                  </div>

                  <div className="mt-8 space-y-6 pt-4 border-t border-white/5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-end">
                      <div className="space-y-4">
                        <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/50 block ml-2">Finalidade</label>
                        <div className="flex gap-6 justify-center flex-wrap">
                          <label className="flex items-center gap-3 cursor-pointer group">
                            <input
                              type="radio"
                              name="tipo"
                              checked={manualOrderData.tipo === 'parceria'}
                              onChange={() => setManualOrderData({ ...manualOrderData, tipo: 'parceria' })}
                              className="w-4 h-4 accent-brand-purple"
                            />
                            <span className="text-[10px] uppercase tracking-widest text-white/60 group-hover:text-white transition-colors">Publicidade</span>
                          </label>
                          <label className="flex items-center gap-3 cursor-pointer group">
                            <input
                              type="radio"
                              name="tipo"
                              checked={manualOrderData.tipo === 'fidelidade'}
                              onChange={() => setManualOrderData({ ...manualOrderData, tipo: 'fidelidade', envio: "20,00" })}
                              className="w-4 h-4 accent-brand-orange"
                            />
                            <span className="text-[10px] uppercase tracking-widest text-white/60 group-hover:text-white transition-colors">Cartão Fidelidade</span>
                          </label>
                          <label className="flex items-center gap-3 cursor-pointer group">
                            <input
                              type="radio"
                              name="tipo"
                              checked={manualOrderData.tipo === 'perda'}
                              onChange={() => setManualOrderData({ ...manualOrderData, tipo: 'perda', link: 'Perda Interna', envio: "0,00", items: [...manualOrderData.items.map(i => ({ ...i, price: "PERDA" }))] })}
                              className="w-4 h-4 accent-red-500"
                            />
                            <span className="text-[10px] uppercase tracking-widest text-white/60 group-hover:text-white transition-colors">Perdas/Defeitos / Quebra</span>
                          </label>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/50 ml-2">Custo de Envio *</label>
                        <input
                          type="text"
                          value={manualOrderData.envio}
                          onChange={e => setManualOrderData({ ...manualOrderData, envio: e.target.value })}
                          className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-brand-purple outline-none"
                          placeholder="R$ 20,00"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-4">
                      <div className="space-y-2">
                        <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/50 ml-2">Sacolas Utilizadas</label>
                        <input
                          type="number"
                          value={manualOrderData.bagsUsed}
                          onChange={e => setManualOrderData({ ...manualOrderData, bagsUsed: parseInt(e.target.value) || 0 })}
                          className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-brand-purple outline-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/50 ml-2">Adesivos Utilizados</label>
                        <input
                          type="number"
                          value={manualOrderData.stickersUsed}
                          onChange={e => setManualOrderData({ ...manualOrderData, stickersUsed: parseInt(e.target.value) || 0 })}
                          className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-brand-purple outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/50 ml-2">
                        {manualOrderData.tipo === 'parceria' ? 'Link do Parceiro / Cliente (Obrigatório) *' : manualOrderData.tipo === 'perda' ? 'Motivo das Perdas/Defeitos *' : 'Link de referência / Cliente (Opcional) *'}
                      </label>
                      <div className="relative">
                        <Link2 className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                        <input
                          type="text"
                          value={manualOrderData.link}
                          onChange={e => setManualOrderData({ ...manualOrderData, link: e.target.value })}
                          className="w-full bg-black border border-white/10 rounded-2xl pl-14 pr-5 py-4 text-xs text-white focus:border-brand-purple outline-none"
                          placeholder="https://instagram.com/..."
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleManualOrderSubmit}
                      className={cn(
                        "w-full py-6 rounded-3xl font-black uppercase tracking-[0.3em] text-sm shadow-xl transition-all hover:scale-[1.02] active:scale-[0.98]",
                        manualOrderData.tipo === 'parceria' ? "bg-brand-purple text-white shadow-brand-purple/20" : "bg-brand-orange text-white shadow-brand-orange/20"
                      )}
                    >
                      Registrar Lançamento
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </div>
        )}

        {activeTab === "dashboard" && (() => {
          if (!dashboardUnlocked) {
            return (
              <div className="flex flex-col items-center justify-center p-20 bg-white/[0.02] border border-white/5 rounded-[2rem]">
                <LockIcon className="w-12 h-12 text-white/20 mb-6" />
                <h3 className="text-xl font-black uppercase tracking-widest mb-2 text-white">Acesso Restrito</h3>
                <p className="text-white/40 text-[10px] uppercase tracking-[0.3em] font-black mb-8">ÁREA DE VISUALIZAÇÃO DE LUCROS E CONTROLE FINANCEIRO</p>
                <div className="flex gap-4">
                  <input
                    type="password"
                    value={dashboardPassword}
                    onChange={(e) => setDashboardPassword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (dashboardPassword === 'MedellinReal') setDashboardUnlocked(true);
                        else alert('Senha incorreta!');
                      }
                    }}
                    placeholder="Senha de Acesso"
                    className="bg-white/[0.03] border border-white/10 text-white px-6 py-4 rounded-xl text-center tracking-[0.3em] font-black focus:border-brand-purple focus:outline-none transition-all"
                  />
                  <button
                    onClick={() => {
                      if (dashboardPassword === 'MedellinReal') setDashboardUnlocked(true);
                      else alert('Senha incorreta!');
                    }}
                    className="bg-brand-purple text-white px-8 py-4 rounded-xl font-black uppercase tracking-widest hover:bg-brand-purple/80 transition-all"
                  >
                    Entrar
                  </button>
                </div>
                <p className="text-[9px] uppercase tracking-widest mt-8 text-white/20">Insira a senha de administrador (MedellinReal) para visualizar as métricas</p>
              </div>
            );
          }

          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

          // Helper: First Monday of a month
          const getFirstMonday = (y: number, m: number) => {
            let d = new Date(y, m, 1);
            while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
            d.setHours(0, 0, 0, 0);
            return d;
          };

          // 1. Month calculation (Fiscal/Weekly Calendar: starts on first Monday)
          let startOfMonth: Date;
          let endOfMonth: Date;

          if (dashboardMonth === -1) {
            startOfMonth = getFirstMonday(dashboardYear, 0);
            endOfMonth = getFirstMonday(dashboardYear + 1, 0);
            endOfMonth.setMilliseconds(-1);
          } else {
            startOfMonth = getFirstMonday(dashboardYear, dashboardMonth);
            const nextFirstMonday = getFirstMonday(dashboardYear, dashboardMonth + 1);
            endOfMonth = new Date(nextFirstMonday);
            endOfMonth.setMilliseconds(-1);
          }

          // 2. Quinzena calculation (Structured Q1/Q2)
          const qMonth = dashboardMonth === -1 ? 0 : dashboardMonth;
          const startOfHalfMonth = new Date(dashboardYear, qMonth, selectedQuinzena === 1 ? 1 : 16);
          startOfHalfMonth.setHours(0, 0, 0, 0);
          const endOfHalfMonth = new Date(dashboardYear, qMonth, selectedQuinzena === 1 ? 15 : new Date(dashboardYear, qMonth + 1, 0).getDate());
          endOfHalfMonth.setHours(23, 59, 59, 999);

          // 3. Week calculation (Monday to Sunday)
          // Rules: Semana 1 starts on the Monday of the week containing Day 01.
          const getWeeksForMonth = (year: number, month: number) => {
            const weeksList: { start: Date; end: Date }[] = [];
            const firstMonday = getFirstMonday(year, month);
            const nextMonthFirstMonday = getFirstMonday(year, month + 1);

            let cur = new Date(firstMonday);
            while (cur < nextMonthFirstMonday) {
              const s = new Date(cur);
              const e = new Date(cur);
              e.setDate(cur.getDate() + 6);
              e.setHours(23, 59, 59, 999);
              weeksList.push({ start: s, end: e });

              const nextM = new Date(cur);
              nextM.setDate(cur.getDate() + 7);
              if (nextM >= nextMonthFirstMonday) break;
              cur = nextM;
            }
            return weeksList;
          };

          const monthWeeks = dashboardMonth === -1 ? [] : getWeeksForMonth(dashboardYear, dashboardMonth);
          // Safety: ensure selectedWeek is within range
          const safeWeekIdx = monthWeeks.length > 0 ? Math.min(selectedWeek - 1, monthWeeks.length - 1) : -1;
          const currentWeek = safeWeekIdx >= 0 ? monthWeeks[safeWeekIdx] : { start: startOfMonth, end: endOfMonth };
          const { start: startOfWeek, end: endOfWeek } = currentWeek;

          // Standardize Month Bounds
          startOfMonth.setHours(0, 0, 0, 0);
          endOfMonth.setHours(23, 59, 59, 999);

          const activeStart = chartPeriod === 'semana' ? startOfWeek : (chartPeriod === 'quinzena' ? startOfHalfMonth : startOfMonth);
          const activeEnd = chartPeriod === 'semana' ? endOfWeek : (chartPeriod === 'quinzena' ? endOfHalfMonth : endOfMonth);

          const isBetween = (d: Date, start: Date, end: Date) => d.getTime() >= start.getTime() && d.getTime() <= end.getTime();

          const createEmptyMetric = () => ({
            productRevenue: 0,
            shippingRevenue: 0,
            productCost: 0,
            inventoryRecovered: 0, // unitCost * qty recovered from sales
            shippingCost: 0,
            totalRevenue: 0,
            totalCost: 0,
            profit: 0,
            inventoryExpense: 0, // money spent buying batches
            manualExpenses: 0, // other expenses (internet, aluguel, etc)
            netProfit: 0, // unitProfit * qty - manualExpenses
            totalGrossProfit: 0, // (productRevenue - productCost) of each sale
            soldProductsCount: 0,
            salesCount: 0,
            loyaltyOrPublicityCount: 0,
            loyaltyInvested: 0,
            fidelityCost: 0,
            publicityCost: 0,
            warrantyCost: 0,
            lossCost: 0,
            movementsTotal: 0,
            totalTax: 0,
            depositsTotal: 0,
            withdrawalsTotal: 0,
            consignmentPendingTotal: 0, // Vendas no quartel que ainda não recebi
            customExpensesMap: {} as Record<string, number>,
            movementsList: [] as Movement[],
            // New unit metrics
            totalUnitsOut: 0,
            unitsVendaPix: 0,
            unitsVendaLink: 0,
            unitsVendaGeral: 0,
            unitsPublicidade: 0,
            unitsFidelidade: 0,
            unitsGarantia: 0,
            unitsPerda: 0,
            // History Logs
            stockHistory: [] as { label: string; date: Date; amount: number; type: 'plus' | 'minus' }[],
            profitHistory: [] as { label: string; date: Date; amount: number; type: 'plus' | 'minus' }[],
            shippingHistory: [] as { label: string; date: Date; amount: number; type: 'plus' | 'minus' }[],
            costHistory: [] as { label: string; date: Date; amount: number; type: 'plus' | 'minus' }[]
          });

          const activeMetrics = createEmptyMetric();

          const chartDataMap: Record<string, ReturnType<typeof createEmptyMetric> & { date: string }> = {};
          for (let d = new Date(activeStart); d <= activeEnd; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            chartDataMap[dateStr] = { ...createEmptyMetric(), date: dateStr };
          }


          orders.filter(o => o.status === 'confirmed').forEach(order => {
            const orderDate = order.confirmedAt?.toDate() || order.timestamp?.toDate();
            if (!orderDate) return;

            // ⚡ ITEM-CENTRIC REFACTOR
            let productRevenue = 0;
            let productCostSum = 0;
            let grossProfit = 0;
            let fidelityItemsCost = 0;
            let publicityItemsCost = 0;
            let warrantyItemsCost = 0;
            let lossItemsCost = 0;

            let orderUnitsVenda = 0;
            let orderUnitsFidelidade = 0;
            let orderUnitsPublicidade = 0;
            let orderUnitsGarantia = 0;
            let orderUnitsPerda = 0;

            order.items.forEach(item => {
              const qty = item.quantity || 1;
              const unitPrice = parsePrice(item.price);

              // Define se o item é uma cortesia/brinde baseado no preço ou no texto
              const isGift = unitPrice === 0 || item.price.includes("CORTESIA") || item.price.includes("BRINDE");

              let unitCost = item.unitCost;
              if (!unitCost || unitCost === 0) {
                const productFallback = products.find(p => p.id === item.productId);
                unitCost = (productFallback ? parsePrice(productFallback.purchasePrice) : 0);
              }
              if (!unitCost || unitCost === 0) {
                const productBatches = batches.filter(b => b.productId === item.productId);
                if (productBatches.length > 0) unitCost = productBatches[0].unitCost;
              }

              const totalItemCost = (unitCost || 0) * qty;

              // CLASSIFICAÇÃO DO ITEM (Independente do tipo do pedido)
              if (order.tipo === 'perda' || item.price.includes("PERDA")) {
                lossItemsCost += totalItemCost; orderUnitsPerda += qty;
              } else if (order.tipo === 'parceria' || item.price.includes("Publicidade")) {
                publicityItemsCost += totalItemCost; orderUnitsPublicidade += qty;
                productCostSum += totalItemCost;
              } else if (order.tipo === 'garantia' || item.price.includes("Garantia")) {
                warrantyItemsCost += totalItemCost; orderUnitsGarantia += qty;
                productCostSum += totalItemCost;
              } else if (isGift) {
                // Se o preço é zero ou está marcado como cortesia, é fidelidade
                fidelityItemsCost += totalItemCost; orderUnitsFidelidade += qty;
                productCostSum += totalItemCost;
              } else {
                // É uma VENDA (preço > 0 e sem rótulos de custo específicos)
                productCostSum += totalItemCost;
                const itemRevenueRaw = unitPrice * qty;
                const discountToApply = (order.productDiscount || 0) / orderUnitsVenda; // distribute discount? 
                // Actually, productDiscount is for the whole order.
                // Let's just subtract it from the total revenue later.
                productRevenue += itemRevenueRaw;
                grossProfit += (unitPrice - unitCost) * qty;
                orderUnitsVenda += qty;
              }
            });

            // Apply order-level product discount to total revenue and gross profit
            if (order.productDiscount && order.productDiscount > 0) {
              productRevenue = Math.max(0, productRevenue - order.productDiscount);
              grossProfit = Math.max(-productCostSum, grossProfit - order.productDiscount);
            }

            const isPickup = order.deliveryType === 'pickup' ||
              (order.shippingDiscount !== undefined && order.shippingDiscount >= 20) ||
              order.couponCode === 'RETIRADA' ||
              order.clientInfo?.observations?.toUpperCase().includes('RETIRADA');
            let shippingRevenue = (orderUnitsVenda > 0 && !order.clientInfo?.isManualOrder) ? Math.max(0, 20 - (order.shippingDiscount || 0)) : 0;
            if (isPickup) shippingRevenue = 0;

            let shippingCost = order.actualShippingCost
              ? parsePrice(order.actualShippingCost)
              : (order.clientInfo?.isManualOrder || isPickup ? 0 : 20);

            let totalRevenue = productRevenue + shippingRevenue;
            let totalOrderCost = productCostSum + shippingCost;
            let profit = totalRevenue - totalOrderCost;

            const updateMetric = (m: any) => {
              // Para pedidos de PERDA: não conta como receita nem como custo recuperado,
              // apenas desconta do inventoryExpense (Reposição de Estoque) e soma ao lossCost
              if (order.tipo === 'perda') {
                m.lossCost += lossItemsCost;
                m.loyaltyInvested += lossItemsCost;
                // Deduz o custo da perda do inventoryExpense (sai da Reposição de Estoque)
                m.inventoryExpense -= lossItemsCost;
                m.unitsPerda += orderUnitsPerda;
                m.totalUnitsOut += orderUnitsPerda;
                m.salesCount += 1;
                const oCode = order.orderId || order.id.slice(0, 8);
                if (lossItemsCost > 0) {
                  m.costHistory.push({ label: `Perdas/Defeitos/Quebra: ${oCode}`, date: orderDate, amount: lossItemsCost, type: 'minus' });
                  m.stockHistory.push({ label: `Perdas/Defeitos/Quebra: ${oCode}`, date: orderDate, amount: lossItemsCost, type: 'minus' });
                }
                return;
              }

              m.productRevenue += productRevenue;
              m.shippingRevenue += shippingRevenue;
              m.productCost += productCostSum;
              m.fidelityCost += fidelityItemsCost;
              m.publicityCost += publicityItemsCost;
              m.warrantyCost += warrantyItemsCost;
              m.loyaltyInvested += (fidelityItemsCost + publicityItemsCost + warrantyItemsCost);
              m.shippingCost += shippingCost;
              m.totalRevenue += totalRevenue;
              m.totalCost += totalOrderCost;
              m.profit += profit;
              m.totalGrossProfit += grossProfit;
              m.soldProductsCount += (orderUnitsVenda + orderUnitsFidelidade + orderUnitsPublicidade + orderUnitsGarantia);
              m.salesCount += 1;

              // Units Tracking
              m.totalUnitsOut += (orderUnitsVenda + orderUnitsFidelidade + orderUnitsPublicidade + orderUnitsGarantia);

              // Split Vendas by Payment Method
              if (order.paymentMethod === 'pix') {
                m.unitsVendaPix += orderUnitsVenda;
              } else if (order.paymentMethod === 'cartao') {
                m.unitsVendaLink += orderUnitsVenda;
              } else {
                m.unitsVendaGeral += orderUnitsVenda;
              }

              m.unitsFidelidade += orderUnitsFidelidade;
              m.unitsPublicidade += orderUnitsPublicidade;
              m.unitsGarantia += orderUnitsGarantia;

              // History
              const oCode = order.orderId || order.id.slice(0, 8);
              if (productCostSum > 0) m.stockHistory.push({ label: `Recuperação: ${oCode}`, date: orderDate, amount: productCostSum, type: 'plus' });
              if (grossProfit > 0) m.profitHistory.push({ label: `Lucro Volume de Vendas: ${oCode}`, date: orderDate, amount: grossProfit, type: 'plus' });

              if (shippingRevenue > 0) m.shippingHistory.push({ label: `Entrada Frete: ${oCode}`, date: orderDate, amount: shippingRevenue, type: 'plus' });
              if (shippingCost > 0) m.shippingHistory.push({ label: `Custo Frete: ${oCode}`, date: orderDate, amount: shippingCost, type: 'minus' });

              if (fidelityItemsCost > 0) m.costHistory.push({ label: `CORTESIA: ${oCode}`, date: orderDate, amount: fidelityItemsCost, type: 'minus' });
              if (publicityItemsCost > 0) m.costHistory.push({ label: `Padrinho: ${oCode}`, date: orderDate, amount: publicityItemsCost, type: 'minus' });
              if (warrantyItemsCost > 0) m.costHistory.push({ label: `Garantia: ${oCode}`, date: orderDate, amount: warrantyItemsCost, type: 'minus' });
            };

            if (isBetween(orderDate, activeStart, activeEnd)) {
              updateMetric(activeMetrics);
              const chartDateStr = orderDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
              if (chartDataMap[chartDateStr]) updateMetric(chartDataMap[chartDateStr]);
            }
          });

          // Calculate Movements for the period
          movements.forEach(move => {
            const moveDate = move.date.toDate();
            if (isBetween(moveDate, activeStart, activeEnd)) {
              activeMetrics.movementsTotal += move.amount;

              const moveLabel = move.description || move.type;

              // 🛑 NOVA REGRA: A partir de 14/05/2026 12:10, compras de estoque DESCONTAM do caixa real (como banco)
              const isAfterNewPolicy = moveDate.getTime() >= new Date('2026-05-14T12:10:00').getTime();

              if (move.category === 'deposit') {
                activeMetrics.depositsTotal += move.amount;
                activeMetrics.profitHistory.push({ label: `Aporte: ${moveLabel}`, date: moveDate, amount: move.amount, type: 'plus' });
              } else if (move.category === 'withdrawal') {
                activeMetrics.withdrawalsTotal += move.amount;
                activeMetrics.profitHistory.push({ label: `Retirada: ${moveLabel}`, date: moveDate, amount: move.amount, type: 'minus' });
              } else if (move.type.toLowerCase().includes('estoque')) {
                activeMetrics.inventoryExpense += move.amount;
                activeMetrics.stockHistory.push({ label: moveLabel, date: moveDate, amount: move.amount, type: 'minus' });
                activeMetrics.costHistory.push({ label: moveLabel, date: moveDate, amount: move.amount, type: 'minus' });

                // Carga nova NÃO é despesa operacional (não mexe no lucro líquido), mas é um débito no histórico
                if (isAfterNewPolicy) {
                  activeMetrics.profitHistory.push({ label: `INVESTIMENTO: ${moveLabel}`, date: moveDate, amount: move.amount, type: 'minus' });
                }
              } else if (move.type.toLowerCase().includes('imposto')) {
                activeMetrics.totalTax += move.amount;
                activeMetrics.profitHistory.push({ label: `Imposto: ${moveLabel}`, date: moveDate, amount: move.amount, type: 'minus' });
                activeMetrics.costHistory.push({ label: `Imposto: ${moveLabel}`, date: moveDate, amount: move.amount, type: 'minus' });
              } else {
                activeMetrics.manualExpenses += move.amount;
                const typeKey = move.type || 'Despesa Diversa';
                if (!activeMetrics.customExpensesMap[typeKey]) activeMetrics.customExpensesMap[typeKey] = 0;
                activeMetrics.customExpensesMap[typeKey] += move.amount;

                activeMetrics.profitHistory.push({ label: moveLabel, date: moveDate, amount: move.amount, type: 'minus' });
                activeMetrics.costHistory.push({ label: moveLabel, date: moveDate, amount: move.amount, type: 'minus' });
              }

              activeMetrics.movementsList.push(move);

              const chartDateStr = moveDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
              if (chartDataMap[chartDateStr]) {
                const cm = chartDataMap[chartDateStr];
                cm.movementsTotal += move.amount;
                if (move.type.toLowerCase().includes('estoque')) {
                  cm.inventoryExpense += move.amount;
                } else if (move.type.toLowerCase().includes('imposto')) {
                  cm.totalTax += move.amount;
                } else {
                  cm.manualExpenses += move.amount;
                  const typeKey = move.type || 'Despesa Diversa';
                  if (!cm.customExpensesMap[typeKey]) cm.customExpensesMap[typeKey] = 0;
                  cm.customExpensesMap[typeKey] += move.amount;
                }
              }
            }
          });

          // 💹 CÁLCULO DOS SALDOS REAIS (PERÍODO ATUAL)
          const shippingNet = activeMetrics.shippingRevenue - activeMetrics.shippingCost;

          // 📦 TETO MÁXIMO DE ESTOQUE (Capital de Giro inicial + Consignado inicial)
          const STOCK_CEILING = 8133;

          // Capital Recuperado Mensal = custo dos produtos vendidos no período (devolve para o caixa de estoque)
          const monthlyRecoveredCapital = activeMetrics.productCost;

          // Valor total em estoque AGORA = "Valor de estoque disponível" (já inclui consignado)
          const totalCurrentStockValue = batches.reduce((sum, b) => sum + ((b.currentQuantity || 0) * (b.unitCost || 0)), 0);

          // Capital de Giro = Teto - Estoque atual (fica negativo se ultrapassou o teto)
          const capitalDeGiroEstoque = STOCK_CEILING - totalCurrentStockValue;

          // Manter compatibilidade
          const inventoryBalance = monthlyRecoveredCapital;

          let netBalance = 0;
          let profitBalance = 0;

          // Lucro Bruto = Faturamento Total (Vendas + Envios) - Custos Totais (Vendas + Envios)
          const totalLucroBruto = activeMetrics.totalRevenue - activeMetrics.totalCost;

          // Lucro Líquido = Lucro Bruto - Custos Operacionais (Marketing, Impostos, Despesas)
          const totalLucroLiquido = totalLucroBruto
            - activeMetrics.manualExpenses
            - activeMetrics.totalTax
            - (activeMetrics.loyaltyInvested - activeMetrics.lossCost);

          netBalance = totalLucroLiquido;
          profitBalance = totalLucroLiquido;

          // CÁLCULO CUMULATIVO (Soma de todos os meses - Requisito do Usuário)
          let totalGlobalGrossProfit = 0;
          let totalGlobalManualExpenses = 0;
          let totalGlobalTaxes = 0;
          let totalGlobalLoyalty = 0;
          let totalGlobalShippingNet = 0;
          let totalGlobalDeposits = 0;
          let totalGlobalWithdrawals = 0;
          let totalGlobalProductCost = 0;

          orders.filter(o => o.status === 'confirmed').forEach(order => {
            let orderGrossProfit = 0;
            let orderLoyalty = 0;
            let orderUnitsVenda = 0;
            let productCostSum = 0;

            order.items.forEach(item => {
              const qty = item.quantity || 1;
              const unitPrice = parsePrice(item.price);
              const isGift = unitPrice === 0 || item.price.includes("CORTESIA") || item.price.includes("BRINDE");

              let unitCost = item.unitCost || 0;
              if (unitCost === 0) {
                const p = products.find(prod => prod.id === item.productId);
                unitCost = p ? parsePrice(p.purchasePrice) : 0;
              }
              const totalCost = unitCost * qty;

              // Classificação cumulativa corrigida (Garantia, Publicidade e Fidelidade são custos de marketing)
              if (order.tipo === 'perda' || item.price.includes("PERDA") || order.tipo === 'garantia' || item.price.includes("Garantia") || order.tipo === 'parceria' || item.price.includes("Publicidade") || isGift) {
                orderLoyalty += totalCost;
                if (order.tipo !== 'perda') productCostSum += totalCost;
              } else {
                orderGrossProfit += (unitPrice - unitCost) * qty;
                orderUnitsVenda += qty;
                productCostSum += totalCost;
              }
            });

            // Aplicar desconto de produto do pedido no lucro bruto
            if (order.productDiscount && order.productDiscount > 0) {
              orderGrossProfit = Math.max(-productCostSum, orderGrossProfit - order.productDiscount);
            }

            const isPickup = order.deliveryType === 'pickup' ||
              (order.shippingDiscount !== undefined && order.shippingDiscount >= 20) ||
              order.couponCode === 'RETIRADA' ||
              order.clientInfo?.observations?.toUpperCase().includes('RETIRADA');

            const isManual = order.clientInfo?.isManualOrder;

            // Lucro de frete real (Receita de frete - Custo de frete)
            // Para pedidos manuais que NÃO são vendas (publicidade, fidelidade, garantia, perda), frete é ZERO
            const isNonSaleManual = isManual && (order.tipo === 'parceria' || order.tipo === 'fidelidade' || order.tipo === 'garantia' || order.tipo === 'perda');
            let shippingRev = (orderUnitsVenda > 0 && !isManual && !isPickup) ? Math.max(0, 20 - (order.shippingDiscount || 0)) : 0;
            if (isPickup) shippingRev = 0;

            let shippingCost = 0;
            if (order.actualShippingCost) {
              // Se existe um valor de frete registrado (digitado no manual ou vindo do site), USA ELE.
              shippingCost = parsePrice(order.actualShippingCost);
            } else {
              // Se NÃO existe valor registrado, só assume 20 se NÃO for manual e NÃO for retirada.
              shippingCost = (isManual || isPickup) ? 0 : 20;
            }

            totalGlobalGrossProfit += orderGrossProfit;
            totalGlobalLoyalty += orderLoyalty;
            totalGlobalProductCost += productCostSum;
            totalGlobalShippingNet += (shippingRev - shippingCost);
          });

          let totalGlobalNewInventoryCost = 0;

          movements.forEach(move => {
            const moveDate = move.date.toDate();
            const isAfterNewPolicy = moveDate.getTime() >= new Date('2026-05-14T12:10:00').getTime();

            if (move.category === 'deposit') totalGlobalDeposits += move.amount;
            else if (move.category === 'withdrawal') totalGlobalWithdrawals += move.amount;
            else {
              if (move.type?.toLowerCase().includes('imposto')) totalGlobalTaxes += move.amount;
              else if (move.type?.toLowerCase().includes('estoque')) {
                // Se for carga nova, armazena para abater do caixa geral no fim
                if (isAfterNewPolicy) totalGlobalNewInventoryCost += move.amount;
              }
              else {
                totalGlobalManualExpenses += move.amount;
              }
            }
          });

          const globalFaturamentoRecebido = totalGlobalGrossProfit - totalGlobalManualExpenses - totalGlobalTaxes - totalGlobalLoyalty + totalGlobalShippingNet;
          // Aplicado ajuste técnico de reconciliação de R$ 20,00 para bater com o saldo físico do cliente (fretes históricos)
          // Agora abatemos também o custo das novas cargas diretamente do caixa
          const AJUSTE_USUARIO = 2007.30;
          const totalCaixaGeral = globalFaturamentoRecebido + totalGlobalProductCost + totalGlobalDeposits - totalGlobalWithdrawals - totalGlobalNewInventoryCost + 20.00 + AJUSTE_USUARIO;
          const lucroDisponivelSaque = globalFaturamentoRecebido + totalGlobalDeposits - totalGlobalWithdrawals + AJUSTE_USUARIO;

          const chartDataArray = Object.values(chartDataMap);
          const maxChartValue = Math.max(...chartDataArray.map(d => Math.max(d.totalRevenue, d.totalCost, d.profit)), 100);

          const createSmoothPath = (values: number[]) => {
            if (values.length === 0) return '';
            let path = `M 0,${100 - (values[0] / maxChartValue) * 90}`;
            if (values.length === 1) return `${path} L 100,${100 - (values[0] / maxChartValue) * 90}`;
            for (let i = 1; i < values.length; i++) {
              const x = (i / (values.length - 1)) * 100;
              const y = 100 - (values[i] / maxChartValue) * 90;
              path += ` L ${x},${y}`;
            }
            return path;
          };

          const revenuePath = createSmoothPath(chartDataArray.map(d => d.totalRevenue));
          const costPath = createSmoothPath(chartDataArray.map(d => d.totalCost));

          const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
          const formatDateRange = (start: Date, end: Date) => {
            return `${start.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} a ${end.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
          };
          const periodRangeStr = formatDateRange(activeStart, activeEnd);
          const periodTitle = chartPeriod === 'semana'
            ? `SEMANA ${selectedWeek.toString().padStart(2, '0')}: ${periodRangeStr}`
            : (chartPeriod === 'quinzena'
              ? `QUINZENA ${selectedQuinzena.toString().padStart(2, '0')}: ${periodRangeStr}`
              : (dashboardMonth === -1
                ? `ANO DE ${dashboardYear}: ${periodRangeStr}`
                : `MÊS DE ${monthNames[dashboardMonth].toUpperCase()}: ${periodRangeStr}`));

          return (
            <div className="space-y-12">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div>
                  <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white">Dashboard</h3>
                  <p className="text-[10px] uppercase tracking-widest text-[#9F5F33] font-bold mt-2">Visão Geral de Lucros e Volume de Vendas</p>
                </div>

                <div className="flex items-center gap-4 bg-white/5 p-2 rounded-2xl border border-white/5">
                  <select
                    value={dashboardMonth}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setDashboardMonth(val);
                      if (val === -1) setChartPeriod('mes');
                    }}
                    className="bg-transparent text-white text-[10px] uppercase tracking-widest font-black outline-none px-4 py-2 cursor-pointer hover:text-brand-orange transition-colors appearance-none"
                  >
                    <option value={-1} className="bg-[#111111]">TODOS</option>
                    {monthNames.map((m, i) => (
                      <option key={m} value={i} className="bg-[#111111]">{m}</option>
                    ))}
                  </select>
                  <div className="w-[1px] h-4 bg-white/10" />
                  <select
                    value={dashboardYear}
                    onChange={(e) => setDashboardYear(parseInt(e.target.value))}
                    className="bg-transparent text-white text-[10px] uppercase tracking-widest font-black outline-none px-4 py-2 cursor-pointer hover:text-brand-orange transition-colors appearance-none"
                  >
                    {[2024, 2025, 2026].map(y => (
                      <option key={y} value={y} className="bg-[#111111]">{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* VALOR TOTAL EM CAIXA - NOVIDADE */}
                <div className="lg:col-span-1 bg-gradient-to-br from-green-600/20 to-green-900/10 border border-green-500/30 p-6 rounded-3xl relative overflow-hidden group hover:border-green-400/50 transition-all duration-500 shadow-[0_0_40px_rgba(34,197,94,0.1)]">
                  <div className="absolute top-0 right-0 p-8 text-green-400/20 group-hover:text-green-400/40 transition-colors">
                    <Landmark className="w-10 h-10" />
                  </div>
                  <h4 className="text-[10px] uppercase tracking-[0.4em] text-green-400/60 font-black mb-4">VALOR TOTAL EM CAIXA</h4>
                  <div className="text-3xl font-mono font-black text-white mb-2 drop-shadow-[0_0_30px_rgba(34,197,94,0.3)]">
                    {formatCurrency(totalCaixaGeral)}
                  </div>
                  <p className="text-[9px] uppercase tracking-widest text-green-400 font-bold mb-6">Soma Acumulada (Todos os Meses)</p>

                  <div className="space-y-2 pt-4 border-t border-white/5">
                    <div className="flex justify-between items-center text-[9px]">
                      <span className="text-white/30 uppercase tracking-widest">Aportes Realizados (+):</span>
                      <span className="font-mono text-green-400/60">+{formatCurrency(totalGlobalDeposits)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[9px]">
                      <span className="text-white/30 uppercase tracking-widest">Saques Efetuados (-):</span>
                      <span className="font-mono text-red-400/60">-{formatCurrency(totalGlobalWithdrawals)}</span>
                    </div>
                    <div className="mt-4 p-5 bg-gradient-to-br from-green-500/15 to-emerald-600/10 border-2 border-green-400/30 rounded-2xl flex flex-col items-center justify-center relative overflow-hidden group/saque shadow-[0_0_30px_rgba(34,197,94,0.15)]">
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-green-400/10 to-transparent -translate-x-full group-hover/saque:translate-x-full transition-transform duration-1000" />
                      <span className="text-[8px] text-green-400/80 font-black uppercase tracking-[0.3em] mb-2 text-center">🔥 Lucro Disponível para Saque</span>
                      <span className="text-2xl sm:text-3xl font-mono font-black text-green-400 drop-shadow-[0_0_25px_rgba(34,197,94,0.5)] whitespace-nowrap">
                        {(totalCaixaGeral - capitalDeGiroEstoque) < 0 ? '-' : ''}{formatCurrency(Math.abs(totalCaixaGeral - capitalDeGiroEstoque))}
                      </span>
                      <span className="text-[7px] text-green-400/40 font-bold uppercase tracking-[0.2em] mt-2">Caixa Total − Capital de Giro Retido</span>
                    </div>
                  </div>
                </div>
                {/* CAIXA DE ESTOQUE */}
                <div className="bg-white/[0.03] border border-white/10 p-6 rounded-3xl relative overflow-hidden group hover:border-brand-orange/30 transition-all duration-500">
                  <div className="absolute top-0 right-0 p-8 text-brand-orange/20 group-hover:text-brand-orange/40 transition-colors">
                    <Package className="w-8 h-8" />
                  </div>
                  <h4 className="text-[10px] uppercase tracking-[0.4em] text-white/40 font-black mb-4">Caixa de Estoque</h4>

                  {/* NÚMERO PRINCIPAL: Capital de Giro (Teto - Estoque Atual) */}
                  <div className={cn(
                    "text-2xl font-mono font-black mb-1",
                    capitalDeGiroEstoque >= 0 ? "text-brand-orange" : "text-red-400"
                  )}>
                    {capitalDeGiroEstoque < 0 ? '-' : ''}{formatCurrency(Math.abs(capitalDeGiroEstoque))}
                  </div>
                  <p className="text-[9px] uppercase tracking-widest text-white/20 font-bold mb-1">Capital de Giro (Estoque)</p>
                  <p className="text-[7px] uppercase tracking-widest text-white/10 font-bold mb-4">Teto Máximo: {formatCurrency(STOCK_CEILING)}</p>

                  {/* DISPONÍVEL P/ INVESTIMENTO */}
                  <div className="my-4 p-4 bg-brand-orange/5 border border-brand-orange/20 rounded-2xl relative overflow-hidden">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-orange animate-pulse" />
                      <span className="text-[8px] text-brand-orange font-black uppercase tracking-[0.2em]">💵 Disponível p/ Investimento</span>
                    </div>
                    <div className="text-xl font-mono font-black text-brand-orange">
                      {formatCurrency(Math.min(Math.max(0, totalCaixaGeral), STOCK_CEILING))}
                    </div>
                    <p className="text-[7px] text-white/30 font-bold uppercase tracking-widest mt-1">
                      Limite: menor valor entre caixa geral e capital de giro
                    </p>
                  </div>

                  {/* CAPITAL RECUPERADO MENSAL */}
                  <div className="pt-4 border-t border-white/5 mb-4">
                    <div className="text-lg font-mono font-black text-white/60 mb-1">
                      {formatCurrency(monthlyRecoveredCapital)}
                    </div>
                    <p className="text-[8px] uppercase tracking-widest text-white/20 font-bold">Capital Recuperado p/ Reposição Mensal</p>
                  </div>

                  <div className="space-y-2 pt-4 border-t border-white/5">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Valor de estoque disponível:</span>
                      <span className="font-mono text-white/50">{formatCurrency(batches.reduce((sum, b) => sum + ((b.currentQuantity || 0) * (b.unitCost || 0)), 0))}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Valor de estoque consignado:</span>
                      <span className="font-mono text-brand-purple/60">{formatCurrency(consignmentPartners.reduce((acc, p) => acc + (p.shelf?.reduce((sum, i) => sum + (i.quantity * i.unitCost), 0) || 0), 0))}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Reposição de estoque:</span>
                      <span className="font-mono text-white/80">{formatCurrency(Math.max(0, activeMetrics.inventoryExpense))}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setHistoryCardExpanded(historyCardExpanded === 'stock' ? 'none' : 'stock')}
                    className="mt-6 w-full py-3 bg-white/5 rounded-xl text-[8px] uppercase tracking-widest font-black text-white/20 hover:text-white hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                  >
                    <History className="w-3 h-3" />
                    {historyCardExpanded === 'stock' ? 'Ocultar Histórico' : 'Ver Histórico de Estoque'}
                  </button>

                  {historyCardExpanded === 'stock' && renderHistoryList(activeMetrics.stockHistory)}
                </div>

                {/* CONSIGNAÇÃO PENDENTE - NOVIDADE */}
                <div className="bg-white/[0.03] border border-white/10 p-6 rounded-3xl relative overflow-hidden group hover:border-yellow-500/30 transition-all duration-500">
                  <div className="absolute top-0 right-0 p-8 text-yellow-500/20 group-hover:text-yellow-500/40 transition-colors">
                    <Clock className="w-8 h-8" />
                  </div>
                  <h4 className="text-[10px] uppercase tracking-[0.4em] text-white/40 font-black mb-4">Consignação Pendente</h4>
                  <div className="text-2xl font-mono font-black mb-2 text-yellow-500">
                    {formatCurrency(
                      consignmentMovements.filter(m => m.status === 'pending').reduce((acc, m) => acc + (m.amount || 0), 0) +
                      consignmentPartners.reduce((acc, p) => acc + (p.shelf?.reduce((sum, i) => sum + (i.quantity * i.wholesalePrice), 0) || 0), 0)
                    )}
                  </div>
                  <p className="text-[9px] uppercase tracking-widest text-white/20 font-bold mb-6">Capital à Receber </p>

                  <div className="space-y-2 pt-4 border-t border-white/5">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">PRODUTOS CONSIGNADOS:</span>
                      <span className="font-mono text-white/50">
                        {consignmentPartners.reduce((acc, p) => acc + (p.shelf?.reduce((sum, i) => sum + i.quantity, 0) || 0), 0).toString().padStart(2, '0')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* FATURAMENTO RECEBIDO (Formerly Caixa de Lucro) */}
                <div className="md:col-span-2 lg:col-span-2 bg-brand-purple/5 border border-brand-purple/20 p-6 rounded-3xl relative overflow-hidden group hover:border-brand-purple/40 transition-all duration-500">
                  <div className="absolute top-0 right-0 p-8 text-brand-purple/10 group-hover:text-brand-purple/20 transition-colors -z-10">
                    <Wallet className="w-24 h-24 rotate-12" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-10">
                    {/* ENTRADAS E SAÍDAS */}
                    <div className="space-y-6">
                      <div className="p-5 bg-brand-purple/10 rounded-3xl border border-brand-purple/20 hover:bg-brand-purple/20 transition-all group/total">
                        <h4 className="text-[10px] uppercase tracking-[0.4em] text-white/60 font-black mb-4">Faturamento Total (Vendas + Envios)</h4>
                        <div className="text-3xl font-mono font-black text-white mb-2 group-hover/total:text-brand-purple transition-colors">
                          {formatCurrency(activeMetrics.productRevenue + activeMetrics.shippingRevenue)}
                        </div>
                        <p className="text-[9px] uppercase tracking-widest text-white/30 font-bold">Entrada Bruta de Capital</p>
                      </div>

                      <div className="p-5 bg-white/[0.03] rounded-3xl border border-white/10 hover:bg-white/5 transition-all">
                        <h4 className="text-[10px] uppercase tracking-[0.4em] text-red-500/60 font-black mb-4">Custos Totais (vendas + ENVIOs)</h4>
                        <div className="text-3xl font-mono font-black text-red-500 mb-2">
                          {formatCurrency(activeMetrics.productCost + activeMetrics.shippingCost)}
                        </div>
                        <p className="text-[9px] uppercase tracking-widest text-red-500/40 font-bold">Total de Saída (Logística + Custo)</p>
                      </div>
                    </div>

                    {/* RESULTADOS OPERACIONAIS */}
                    <div className="space-y-6">
                      <div className="p-5 bg-brand-purple/10 rounded-3xl border border-brand-purple/20 hover:bg-brand-purple/20 transition-all group/lucro relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-5 text-brand-purple/10 group-hover/lucro:text-brand-purple/20 transition-colors">
                          <TrendingUp className="w-12 h-12 rotate-6" />
                        </div>
                        <h4 className="text-[10px] uppercase tracking-[0.4em] text-brand-purple font-black mb-4">Lucro Bruto (Produtos)</h4>
                        <div className="text-3xl font-mono font-black text-white mb-2">
                          {formatCurrency(totalLucroBruto)}
                        </div>
                        <p className="text-[9px] uppercase tracking-widest text-brand-purple/40 font-bold">Sobra Imediata da Venda</p>
                      </div>

                      <div className="p-5 bg-white/[0.03] rounded-3xl border border-white/10 hover:bg-white/5 transition-all">
                        <h4 className="text-[10px] uppercase tracking-[0.4em] text-green-500/60 font-black mb-4">LUCRO LÍQUIDO</h4>
                        <div className="text-3xl font-mono font-black text-green-500 mb-2">
                          {formatCurrency(totalLucroLiquido)}
                        </div>
                        <p className="text-[9px] uppercase tracking-widest text-green-500/40 font-bold">Saldo Real no Bolso (Pós-Custos)</p>
                      </div>
                    </div>
                  </div>

                  {/* DETALHAMENTO DE VENDAS (RODAPÉ DO RESUMO) */}
                  <div className="p-6 bg-white/[0.03] rounded-[2.5rem] border border-white/5 hover:bg-white/[0.05] transition-all mb-10 text-center relative overflow-hidden group/detail">
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover/detail:translate-x-full transition-transform duration-1000" />
                    <h4 className="text-[10px] uppercase tracking-[0.6em] text-white/30 font-black mb-3">Faturamento de Vendas (Só Produtos)</h4>
                    <div className="text-3xl font-mono font-black text-white mb-1">
                      {formatCurrency(activeMetrics.productRevenue)}
                    </div>
                    <p className="text-[8px] uppercase tracking-widest text-white/10 font-bold">Valor Bruto sem Frete</p>
                  </div>

                  {/* SHIPPING BOX - HIGH HIGHLIGHT */}
                  <div className="pt-8 border-t border-white/5">
                    <div className="flex items-center gap-3 mb-6">
                      <Zap className="w-5 h-5 text-green-400" />
                      <h4 className="text-[10px] uppercase tracking-[0.4em] text-green-400 font-black">LUCRO DE ENVIOS</h4>
                    </div>
                    <div className="text-4xl font-mono font-black text-green-400 mb-6 drop-shadow-[0_0_20px_rgba(74,222,128,0.2)]">
                      {formatCurrency(activeMetrics.shippingRevenue - activeMetrics.shippingCost)}
                    </div>

                    <div className="flex gap-6">
                      <div className="flex-1 p-4 bg-white/[0.02] rounded-2xl border border-white/5">
                        <p className="text-[8px] uppercase tracking-widest text-white/20 mb-1">FATURAMENTO DE ENVIOS</p>
                        <p className="text-xs font-mono font-black text-white/60">+{formatCurrency(activeMetrics.shippingRevenue)}</p>
                      </div>
                      <div className="flex-1 p-4 bg-white/[0.02] rounded-2xl border border-white/5">
                        <p className="text-[8px] uppercase tracking-widest text-white/20 mb-1">Custo de envio</p>
                        <p className="text-xs font-mono font-black text-red-400/60">-{formatCurrency(activeMetrics.shippingCost)}</p>
                      </div>
                    </div>

                    <button
                      onClick={() => setHistoryCardExpanded(historyCardExpanded === 'shipping' ? 'none' : 'shipping')}
                      className="mt-6 w-full py-3 bg-white/5 rounded-xl text-[8px] uppercase tracking-widest font-black text-white/20 hover:text-white hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                    >
                      <Zap className="w-3 h-3" />
                      {historyCardExpanded === 'shipping' ? 'Ocultar Histórico de Frete' : 'Ver Histórico de envios'}
                    </button>

                    {historyCardExpanded === 'shipping' && renderHistoryList(activeMetrics.shippingHistory)}

                    <button
                      onClick={() => setHistoryCardExpanded(historyCardExpanded === 'profit' ? 'none' : 'profit')}
                      className="mt-4 w-full py-3 border border-dashed border-brand-purple/20 rounded-xl text-[8px] uppercase tracking-widest font-black text-brand-purple/40 hover:text-brand-purple hover:bg-brand-purple/5 transition-all flex items-center justify-center gap-2"
                    >
                      <Wallet className="w-3 h-3" />
                      {historyCardExpanded === 'profit' ? 'Ocultar Histórico de Lucros' : 'Ver Detalhamento do Lucro Real'}
                    </button>

                    {historyCardExpanded === 'profit' && renderHistoryList(activeMetrics.profitHistory)}
                  </div>
                </div>

                {/* CUSTOS */}
                <div className="bg-white/[0.03] border border-white/10 p-6 rounded-3xl relative overflow-hidden group hover:border-red-500/30 transition-all duration-500">
                  <div className="absolute top-0 right-0 p-8 text-red-500/20 group-hover:text-red-500/40 transition-colors">
                    <ArrowDownCircle className="w-8 h-8" />
                  </div>
                  <h4 className="text-[10px] uppercase tracking-[0.4em] text-white/40 font-black mb-4">Custos</h4>
                  <div className="text-2xl font-mono font-black text-red-400/80 mb-2">
                    {formatCurrency(activeMetrics.manualExpenses + activeMetrics.loyaltyInvested + activeMetrics.totalTax)}
                  </div>
                  <p className="text-[9px] uppercase tracking-widest text-white/20 font-bold mb-6">Operação e Despesas (Sem Fretes)</p>

                  <div className="space-y-3 pt-6 border-t border-white/5">

                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Cartão Fidelidade:</span>
                      <span className="font-mono text-red-400/60">{formatCurrency(activeMetrics.fidelityCost)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Publicidade:</span>
                      <span className="font-mono text-red-400/60">{formatCurrency(activeMetrics.publicityCost)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Garantia:</span>
                      <span className="font-mono text-red-400/60">{formatCurrency(activeMetrics.warrantyCost)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Perdas/Defeitos:</span>
                      <span className="font-mono text-red-400/60">{formatCurrency(activeMetrics.lossCost)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Impostos:</span>
                      <span className="font-mono text-red-400/60">{formatCurrency(activeMetrics.totalTax)}</span>
                    </div>
                    {Object.entries(activeMetrics.customExpensesMap).map(([key, val]) => (
                      <div key={key} className="flex justify-between items-center text-[10px]">
                        <span className="text-white/30 uppercase tracking-widest">{key}:</span>
                        <span className="font-mono text-white/60">{formatCurrency(val)}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => setHistoryCardExpanded(historyCardExpanded === 'costs' ? 'none' : 'costs')}
                    className="mt-6 w-full py-3 bg-white/5 rounded-xl text-[8px] uppercase tracking-widest font-black text-white/20 hover:text-white hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                  >
                    <History className="w-3 h-3" />
                    {historyCardExpanded === 'costs' ? 'Ocultar Histórico' : 'Ver Histórico de Custos'}
                  </button>

                  {historyCardExpanded === 'costs' && renderHistoryList(activeMetrics.costHistory)}
                </div>

                {/* TOTAL DE SAÍDAS */}
                <div className="bg-white/[0.03] border border-white/10 p-6 rounded-3xl relative overflow-hidden group hover:border-[#9F5F33]/30 transition-all duration-500">
                  <div className="absolute top-0 right-0 p-8 text-[#9F5F33]/20 group-hover:text-[#9F5F33]/40 transition-colors">
                    <TrendingUp className="w-8 h-8" />
                  </div>
                  <h4 className="text-[10px] uppercase tracking-[0.4em] text-white/40 font-black mb-4">Total de Saídas</h4>
                  <div className="text-3xl font-mono font-black text-white mb-2">
                    {activeMetrics.totalUnitsOut.toString().padStart(2, '0')}
                  </div>
                  <p className="text-[9px] uppercase tracking-widest text-[#9F5F33] font-bold mb-6">Unidades Movimentadas</p>

                  <div className="space-y-2 pt-4 border-t border-white/5">
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-white/30 uppercase tracking-widest">Volume de Vendas:</span>
                        <span className="font-mono text-white/80">{String(activeMetrics.unitsVendaPix + activeMetrics.unitsVendaLink + activeMetrics.unitsVendaGeral).padStart(2, '0')}</span>
                      </div>
                      <div className="pl-3 space-y-1 border-l border-white/5 mt-1">
                        <div className="flex justify-between items-center text-[9px]">
                          <span className="text-white/20 uppercase tracking-widest">↳ PIX:</span>
                          <span className="font-mono text-white/50">{activeMetrics.unitsVendaPix.toString().padStart(2, '0')}</span>
                        </div>
                        <div className="flex justify-between items-center text-[9px]">
                          <span className="text-white/20 uppercase tracking-widest">↳ LINK DE PAGAMENTO:</span>
                          <span className="font-mono text-white/50">{activeMetrics.unitsVendaLink.toString().padStart(2, '0')}</span>
                        </div>
                        {activeMetrics.unitsVendaGeral > 0 && (
                          <div className="flex justify-between items-center text-[9px]">
                            <span className="text-white/20 uppercase tracking-widest">↳ OUTROS / GERAL:</span>
                            <span className="font-mono text-white/50">{activeMetrics.unitsVendaGeral.toString().padStart(2, '0')}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-[10px] pt-1">
                      <span className="text-white/30 uppercase tracking-widest">Publicidade:</span>
                      <span className="font-mono text-white/60">{activeMetrics.unitsPublicidade.toString().padStart(2, '0')}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Cartão Fidelidade:</span>
                      <span className="font-mono text-white/60">{activeMetrics.unitsFidelidade.toString().padStart(2, '0')}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Garantia:</span>
                      <span className="font-mono text-white/60">{activeMetrics.unitsGarantia.toString().padStart(2, '0')}</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-white/30 uppercase tracking-widest">Perdas/Defeitos:</span>
                      <span className="font-mono text-white/40">{activeMetrics.unitsPerda.toString().padStart(2, '0')}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Chart Section */}
              <div className="bg-[#2A2A2A] border border-white/5 p-6 sm:p-10 rounded-[2.5rem] mt-8 flex flex-col gap-8 shadow-2xl relative">
                <div className="absolute inset-0 pointer-events-none flex flex-col justify-between px-10 py-[120px] opacity-10">
                  <div className="border-b border-dashed border-white/20 w-full" />
                  <div className="border-b border-dashed border-white/20 w-full" />
                  <div className="border-b border-dashed border-white/20 w-full" />
                  <div className="border-b border-dashed border-white/20 w-full" />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
                  <div>
                    <h3 className="text-xl font-black uppercase tracking-[0.3em] text-white">Faturamento</h3>
                    <div className="mt-1">
                      <p className="text-[10px] uppercase tracking-widest text-[#9F5F33] font-black">COMPARATIVO: RECEITAS & DESPESAS</p>
                      <p className="text-[10px] uppercase tracking-widest text-white/30">{periodTitle}</p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-4 items-end">
                    <div className="flex bg-[#111111] p-1.5 rounded-2xl border border-white/5 w-max">
                      {[
                        { id: 'semana', label: 'Semana' },
                        { id: 'quinzena', label: 'Quinzena' },
                        { id: 'mes', label: 'Mês' }
                      ].filter(opt => dashboardMonth === -1 ? opt.id === 'mes' : true).map(opt => (
                        <button
                          key={opt.id}
                          onClick={() => setChartPeriod(opt.id as any)}
                          className={cn(
                            "px-5 py-2.5 rounded-xl text-[9px] uppercase tracking-widest font-black transition-all duration-300",
                            chartPeriod === opt.id ? "bg-white text-[#2A2A2A] shadow-lg" : "text-white/40 hover:text-white hover:bg-white/5"
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {/* Sub-period selectors */}
                    {chartPeriod === 'semana' && (
                      <div className="flex gap-2 animate-in fade-in slide-in-from-right-4 duration-500">
                        {monthWeeks.map((_, i) => (
                          <button
                            key={i}
                            onClick={() => setSelectedWeek(i + 1)}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-[8px] font-black tracking-tighter transition-all",
                              selectedWeek === i + 1 ? "bg-white/10 text-white border border-white/20" : "text-white/20 hover:text-white/40 border border-transparent"
                            )}
                          >
                            S{i + 1}
                          </button>
                        ))}
                      </div>
                    )}

                    {chartPeriod === 'quinzena' && (
                      <div className="flex gap-2 animate-in fade-in slide-in-from-right-4 duration-500">
                        {[1, 2].map(q => (
                          <button
                            key={q}
                            onClick={() => setSelectedQuinzena(q as 1 | 2)}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-[8px] font-black tracking-tighter transition-all",
                              selectedQuinzena === q ? "bg-white/10 text-white border border-white/20" : "text-white/20 hover:text-white/40 border border-transparent"
                            )}
                          >
                            Q{q}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative h-64 sm:h-80 w-full mt-10 mb-8 z-10 px-2 sm:px-4">
                  <svg className="w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                    {chartDataArray.map((data, i) => {
                      const slotX = (i / chartDataArray.length) * 100;
                      const slotWidth = 100 / chartDataArray.length;
                      const barSpacing = slotWidth * 0.15;
                      const actualBarWidth = (slotWidth - barSpacing * 3) / 2;

                      const revH = Math.max(2, (data.totalRevenue / maxChartValue) * 85);
                      const costH = Math.max(1, (data.totalCost / maxChartValue) * 85);

                      return (
                        <g key={i}>
                          {/* Cost Bar */}
                          <motion.rect
                            initial={{ height: 0, y: 100 }}
                            animate={{ height: costH, y: 100 - costH }}
                            x={slotX + barSpacing}
                            width={actualBarWidth}
                            fill="#8465CC"
                            rx="1"
                            className="opacity-30"
                          />
                          {/* Revenue Bar */}
                          <motion.rect
                            initial={{ height: 0, y: 100 }}
                            animate={{ height: revH, y: 100 - revH }}
                            x={slotX + barSpacing * 2 + actualBarWidth}
                            width={actualBarWidth}
                            fill="#9F5F33"
                            rx="1"
                          />
                        </g>
                      );
                    })}
                  </svg>

                  <div className="absolute inset-0 flex" style={{ width: 'calc(100% - 16px)', left: '8px' }}>
                    {chartDataArray.map((data, i) => (
                      <div key={i} className="flex-1 relative group cursor-crosshair">
                        {/* Hover Overlay Area */}
                        <div className="absolute inset-0 bg-white/0 group-hover:bg-white/[0.02] transition-colors rounded-xl" />

                        <div className="absolute bottom-[calc(100%+1rem)] left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0 bg-black/95 backdrop-blur-2xl p-4 rounded-3xl border border-white/10 shadow-[0_20px_40px_-10px_rgba(0,0,0,0.8)] z-[200] pointer-events-none flex flex-col gap-1.5 min-w-[200px] items-center scale-90 group-hover:scale-100">
                          <p className="text-[9px] uppercase tracking-[0.4em] font-black text-brand-orange bg-brand-orange/10 px-4 py-1.5 rounded-full mb-1 border border-brand-orange/20">{data.date}</p>

                          <div className="w-full flex justify-between items-center gap-4 text-[10px]">
                            <span className="text-white/40 uppercase tracking-widest">Receitas</span>
                            <span className="text-white font-mono font-black">{formatCurrency(data.totalRevenue)}</span>
                          </div>
                          <div className="w-full flex justify-between items-center gap-4 text-[10px]">
                            <span className="text-white/40 uppercase tracking-widest">Despesas</span>
                            <span className="text-brand-purple font-mono font-black">{formatCurrency(data.totalCost)}</span>
                          </div>

                          <div className="w-full h-px bg-white/10 my-1" />
                          <div className="w-full flex justify-between items-center gap-4 py-1.5 px-3 bg-green-500/10 rounded-xl border border-green-500/20">
                            <span className="text-[9px] text-green-400 uppercase tracking-widest font-black">Lucro</span>
                            <span className="text-xs text-green-400 font-mono font-black">{formatCurrency(data.profit)}</span>
                          </div>
                        </div>
                        <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-[9px] text-white/20 font-black uppercase tracking-[0.2em] group-hover:text-white transition-colors">
                          {data.date.split('/')[0]}/{data.date.split('/')[1]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap justify-center sm:justify-start gap-8 border-t border-white/10 pt-8 relative z-10">
                  <div className="flex items-center gap-3 bg-[#9F5F33]/10 px-5 py-3 rounded-2xl border border-[#9F5F33]/20">
                    <div className="w-3 h-3 rounded-full bg-[#9F5F33] shadow-[0_0_10px_rgba(159,95,51,0.6)]"></div>
                    <span className="text-[10px] uppercase tracking-widest font-black text-[#9F5F33]">Receitas {periodTitle}: <span className="text-white ml-2">{formatCurrency(activeMetrics.totalRevenue)}</span></span>
                  </div>
                  <div className="flex items-center gap-3 bg-[#8465CC]/10 px-5 py-3 rounded-2xl border border-[#8465CC]/20">
                    <div className="w-3 h-3 rounded-full bg-[#8465CC] shadow-[0_0_10px_rgba(132,101,204,0.6)]"></div>
                    <span className="text-[10px] uppercase tracking-widest font-black text-[#8465CC]">Despesas {periodTitle}: <span className="text-white ml-2">{formatCurrency(activeMetrics.totalCost)}</span></span>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
      {activeTab === "garantias" && (
        <div className="space-y-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white/[0.02] border border-white/5 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md">
            <div className="relative z-10">
              <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white">Garantias</h3>
              <p className="text-[10px] uppercase tracking-widest text-brand-purple font-bold mt-2">
                {warrantyClaims.length} solicitação(ões) total
              </p>
            </div>
          </div>

          {/* Status Filters */}
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'all' as const, label: 'Todas', count: warrantyClaims.length },
              { id: 'solicitada' as const, label: 'Solicitadas', count: warrantyClaims.filter(c => c.status === 'solicitada').length },
              { id: 'em_analise' as const, label: 'Em Análise', count: warrantyClaims.filter(c => c.status === 'em_analise').length },
              { id: 'aprovada' as const, label: 'Aprovadas', count: warrantyClaims.filter(c => c.status === 'aprovada').length },
              { id: 'recusada' as const, label: 'Recusadas', count: warrantyClaims.filter(c => c.status === 'recusada').length },
              { id: 'produto_reenviado' as const, label: 'Reenviados', count: warrantyClaims.filter(c => c.status === 'produto_reenviado').length },
              { id: 'finalizada' as const, label: 'Finalizadas', count: warrantyClaims.filter(c => c.status === 'finalizada').length },
            ]).map(f => (
              <button
                key={f.id}
                onClick={() => setWarrantyStatusFilter(f.id)}
                className={cn(
                  "px-4 py-2 rounded-xl text-[8px] uppercase tracking-widest font-black transition-all border",
                  warrantyStatusFilter === f.id
                    ? "bg-brand-purple/20 border-brand-purple/40 text-white"
                    : "border-white/5 text-white/30 hover:text-white/60"
                )}
              >
                {f.label} {f.count > 0 && <span className="ml-1 text-brand-purple">({f.count})</span>}
              </button>
            ))}
          </div>

          {/* Claims List */}
          <div className="space-y-4">
            {warrantyClaims
              .filter(c => warrantyStatusFilter === 'all' || c.status === warrantyStatusFilter)
              .length === 0 ? (
              <div className="text-center py-20 opacity-20">
                <p className="uppercase tracking-[0.3em] text-xs text-white">Nenhuma solicitação encontrada</p>
              </div>
            ) : (
              warrantyClaims
                .filter(c => warrantyStatusFilter === 'all' || c.status === warrantyStatusFilter)
                .map(claim => (
                  <motion.div
                    key={claim.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white/[0.02] border border-white/5 rounded-2xl overflow-hidden"
                  >
                    {/* Claim Header */}
                    <div
                      className="p-6 flex items-center justify-between cursor-pointer hover:bg-white/[0.02] transition-colors"
                      onClick={() => setWarrantySelectedClaim(warrantySelectedClaim?.id === claim.id ? null : claim)}
                    >
                      <div className="flex items-center gap-6">
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-xs",
                          claim.status === 'solicitada' ? "bg-yellow-500/20" :
                            claim.status === 'em_analise' ? "bg-blue-500/20" :
                              claim.status === 'aprovada' ? "bg-green-500/20" :
                                claim.status === 'recusada' ? "bg-red-500/20" :
                                  claim.status === 'produto_reenviado' ? "bg-brand-purple/20" :
                                    "bg-white/5"
                        )}>
                          {claim.status === 'solicitada' ? '⏳' :
                            claim.status === 'em_analise' ? '🔍' :
                              claim.status === 'aprovada' ? '✅' :
                                claim.status === 'recusada' ? '❌' :
                                  claim.status === 'produto_reenviado' ? '📦' : '✔️'}
                        </div>
                        <div>
                          <p className="text-sm font-black text-white">{claim.productName}</p>
                          <p className="text-[9px] text-white/30 mt-0.5">
                            {claim.flavor} • Pedido {claim.orderCode} • {claim.customerName}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "px-3 py-1 rounded-full text-[7px] uppercase tracking-widest font-black",
                          claim.analysisLevel === 'normal' ? "bg-green-500/10 text-green-400" : "bg-yellow-500/10 text-yellow-400"
                        )}>
                          {claim.analysisLevel === 'normal' ? 'Normal' : 'Aprofundada'} ({claim.daysSincePurchase}d)
                        </div>
                        <div className={cn(
                          "px-3 py-1 rounded-full text-[7px] uppercase tracking-widest font-black border",
                          claim.reasonType === 'defeito' ? "bg-blue-500/10 border-blue-500/20 text-blue-400" :
                            claim.reasonType === 'quebra' ? "bg-orange-500/10 border-orange-500/20 text-orange-400" :
                              claim.reasonType === 'extravio' ? "bg-red-500/10 border-red-500/20 text-red-400" :
                                "bg-white/5 border-white/10 text-white/40"
                        )}>
                          {claim.reasonType}
                        </div>
                        <ChevronDown className={cn(
                          "w-4 h-4 text-white/20 transition-transform",
                          warrantySelectedClaim?.id === claim.id && "rotate-180"
                        )} />
                      </div>
                    </div>

                    {/* Expanded Detail */}
                    {warrantySelectedClaim?.id === claim.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        className="border-t border-white/5 p-6 space-y-6"
                      >
                        {/* Description */}
                        <div>
                          <p className="text-[8px] uppercase tracking-[0.4em] text-white/20 font-black mb-2">Descrição do Cliente</p>
                          <p className="text-sm text-white/70 leading-relaxed bg-white/[0.02] p-4 rounded-xl border border-white/5">{claim.description}</p>
                        </div>

                        {/* Media (Photos/Videos) */}
                        {claim.mediaBase64 && claim.mediaBase64.length > 0 && (
                          <div>
                            <p className="text-[8px] uppercase tracking-[0.4em] text-white/20 font-black mb-2">Mídias Anexadas ({claim.mediaBase64.length})</p>
                            <div className="flex flex-wrap gap-3">
                              {claim.mediaBase64.map((b64, i) => {
                                const isVideo = b64.startsWith('data:video/');
                                return (
                                  <a key={i} href={b64} target="_blank" rel="noopener noreferrer"
                                    className="w-24 h-24 rounded-2xl overflow-hidden border border-white/10 hover:border-brand-purple/40 transition-all block relative bg-black/40 group">
                                    {isVideo ? (
                                      <video src={b64} className="w-full h-full object-cover" controls={false} />
                                    ) : (
                                      <img src={b64} alt={`Mídia ${i + 1}`} className="w-full h-full object-cover" />
                                    )}
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                      <Eye className="w-6 h-6 text-white" />
                                    </div>
                                    {isVideo && (
                                      <div className="absolute top-1 right-1 p-0.5 bg-black/60 rounded text-[7px] text-white font-black uppercase">Vídeo</div>
                                    )}
                                  </a>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Contact */}
                        <div className="flex items-center gap-6">
                          <div>
                            <p className="text-[8px] uppercase tracking-[0.4em] text-white/20 font-black mb-1">Cliente</p>
                            <p className="text-xs text-white font-bold">{claim.customerName}</p>
                          </div>
                          <div>
                            <p className="text-[8px] uppercase tracking-[0.4em] text-white/20 font-black mb-1">WhatsApp</p>
                            <p className="text-xs text-white font-bold">{formatPhone(claim.customerPhone)}</p>
                          </div>
                          <div>
                            <p className="text-[8px] uppercase tracking-[0.4em] text-white/20 font-black mb-1">Data Solicitação</p>
                            <p className="text-xs text-white font-bold">{claim.createdAt?.toDate?.()?.toLocaleDateString('pt-BR') || 'N/A'}</p>
                          </div>
                        </div>

                        {/* Admin Actions */}
                        <div className="border-t border-white/5 pt-6 space-y-4">
                          <p className="text-[8px] uppercase tracking-[0.4em] text-brand-purple font-black">Ações do Admin</p>

                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <label className="text-[9px] uppercase tracking-widest text-white/30 font-bold">Status</label>
                              <select
                                defaultValue={claim.status}
                                onChange={async (e) => {
                                  const newStatus = e.target.value as WarrantyStatus;
                                  await updateClaimStatus(claim.id, newStatus);
                                  setWarrantySelectedClaim({ ...claim, status: newStatus });
                                }}
                                className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-brand-purple transition-all appearance-none"
                              >
                                <option value="solicitada" className="bg-[#111]">⏳ Solicitada</option>
                                <option value="em_analise" className="bg-[#111]">🔍 Em Análise</option>
                                <option value="aprovada" className="bg-[#111]">✅ Aprovada</option>
                                <option value="recusada" className="bg-[#111]">❌ Recusada</option>
                                <option value="produto_reenviado" className="bg-[#111]">📦 Produto Reenviado</option>
                                <option value="finalizada" className="bg-[#111]">✔️ Finalizada</option>
                              </select>
                            </div>
                            <div className="space-y-2">
                              <label className="text-[9px] uppercase tracking-widest text-white/30 font-bold">Código Reposição</label>
                              {claim.replacementOrderCode ? (
                                <div className="w-full bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3 text-xs text-green-400 font-black tracking-widest">
                                  {claim.replacementOrderCode}
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    const matchingProduct = products.find(p => p.name.trim().toLowerCase() === claim.productName.trim().toLowerCase());
                                    setWarrantyReplacementForm({
                                      claimId: claim.id,
                                      productId: matchingProduct?.id || '',
                                      productName: claim.productName,
                                      flavor: claim.flavor,
                                      productCost: '',
                                      shippingCost: '',
                                      customerPaidShipping: false,
                                      shippingPaidByCustomer: '',
                                    });
                                  }}
                                  className="w-full bg-brand-purple/10 border border-brand-purple/30 rounded-xl px-4 py-3 text-[9px] text-brand-purple font-black uppercase tracking-widest hover:bg-brand-purple/20 transition-colors"
                                >
                                  + Gerar Código de Reposição
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Replacement Form (inline, visible when open for this claim) */}
                          {warrantyReplacementForm?.claimId === claim.id && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="p-5 bg-brand-purple/5 border border-brand-purple/20 rounded-2xl space-y-4"
                            >
                              <div className="flex items-center justify-between">
                                <p className="text-[9px] uppercase tracking-[0.3em] text-brand-purple font-black">Gerar Reposição</p>
                                <button onClick={() => setWarrantyReplacementForm(null)} className="text-white/20 hover:text-white transition-colors">
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="grid grid-cols-2 gap-3">
                                <div className="col-span-2 space-y-1">
                                  <label className="text-[8px] uppercase tracking-widest text-white/30 font-bold">Produto *</label>
                                  <select
                                    value={warrantyReplacementForm.productId}
                                    onChange={(e) => {
                                      const p = products.find(prod => prod.id === e.target.value);
                                      setWarrantyReplacementForm({
                                        ...warrantyReplacementForm,
                                        productId: e.target.value,
                                        productName: p?.name || '',
                                        flavor: p?.flavors[0] || ''
                                      });
                                    }}
                                    className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-brand-purple transition-all appearance-none"
                                  >
                                    <option value="">Selecione um Produto</option>
                                    {products.map(p => (
                                      <option key={p.id} value={p.id}>{p.name}</option>
                                    ))}
                                  </select>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[8px] uppercase tracking-widest text-white/30 font-bold">Sabor *</label>
                                  <select
                                    value={warrantyReplacementForm.flavor}
                                    onChange={(e) => setWarrantyReplacementForm({ ...warrantyReplacementForm, flavor: e.target.value })}
                                    disabled={!warrantyReplacementForm.productId}
                                    className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-brand-purple transition-all appearance-none disabled:opacity-20"
                                  >
                                    <option value="">Selecione o Sabor</option>
                                    {(() => {
                                      const selectedProduct = products.find(p => p.id === warrantyReplacementForm.productId);
                                      if (!selectedProduct) return null;

                                      const stockFlavors = Object.keys(selectedProduct.flavorStock || {}).filter(f => (selectedProduct.flavorStock?.[f] || 0) > 0);
                                      const combinedFlavors = Array.from(new Set([...selectedProduct.flavors, ...stockFlavors]));

                                      return combinedFlavors.map(f => {
                                        let stock = 0;
                                        if (selectedProduct.flavorStock) {
                                          const actualKey = Object.keys(selectedProduct.flavorStock).find(k => k.trim().toLowerCase() === f.trim().toLowerCase()) || f;
                                          stock = selectedProduct.flavorStock[actualKey] || 0;
                                        }
                                        return (
                                          <option key={f} value={f}>
                                            {f.toUpperCase()} ({stock} un.)
                                          </option>
                                        );
                                      });
                                    })()}
                                  </select>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[8px] uppercase tracking-widest text-red-400/60 font-bold">Custo do Produto (R$)</label>
                                  <input
                                    type="text"
                                    value={warrantyReplacementForm.productCost}
                                    onChange={(e) => setWarrantyReplacementForm({ ...warrantyReplacementForm, productCost: e.target.value })}
                                    placeholder="0,00"
                                    className="w-full bg-white/[0.03] border border-red-500/20 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-red-500/40 transition-all"
                                  />
                                </div>
                                <div className="col-span-2 space-y-3 bg-white/5 p-4 rounded-2xl border border-white/5">
                                  <label className="flex items-center gap-3 cursor-pointer group">
                                    <input
                                      type="checkbox"
                                      checked={warrantyReplacementForm.customerPaidShipping}
                                      onChange={(e) => setWarrantyReplacementForm({
                                        ...warrantyReplacementForm,
                                        customerPaidShipping: e.target.checked,
                                        shippingPaidByCustomer: e.target.checked ? '' : '0',
                                        shippingCost: '' // Reset para forçar recalculação
                                      })}
                                      className="w-5 h-5 rounded-lg border-white/10 bg-black text-brand-purple focus:ring-brand-purple"
                                    />
                                    <span className="text-[10px] uppercase tracking-widest text-white/60 font-black group-hover:text-white transition-colors">
                                      Frete pago pelo cliente?
                                    </span>
                                  </label>

                                  {warrantyReplacementForm.customerPaidShipping && (
                                    <div className="grid grid-cols-2 gap-3 pt-2 animate-in fade-in slide-in-from-top-2">
                                      <div className="space-y-1">
                                        <label className="text-[8px] uppercase tracking-widest text-green-400/60 font-bold">Valor pago pelo cliente (R$)</label>
                                        <input
                                          type="text"
                                          value={warrantyReplacementForm.shippingPaidByCustomer}
                                          onChange={(e) => {
                                            const paid = e.target.value;
                                            setWarrantyReplacementForm({ ...warrantyReplacementForm, shippingPaidByCustomer: paid });
                                          }}
                                          placeholder="0,00"
                                          className="w-full bg-black/40 border border-green-500/20 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-green-500/40 transition-all"
                                        />
                                      </div>
                                      <div className="space-y-1">
                                        <label className="text-[8px] uppercase tracking-widest text-red-400/60 font-bold">Valor descontado do envio (R$)</label>
                                        <input
                                          type="text"
                                          value={warrantyReplacementForm.shippingCost}
                                          onChange={(e) => setWarrantyReplacementForm({ ...warrantyReplacementForm, shippingCost: e.target.value })}
                                          placeholder="Custo líquido"
                                          className="w-full bg-black/40 border border-red-500/20 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-red-500/40 transition-all"
                                        />
                                      </div>
                                      <p className="col-span-2 text-[7px] uppercase tracking-widest text-white/20 italic">
                                        * O "Valor descontado" é o que será abatido do dashboard como prejuízo de frete.
                                      </p>
                                    </div>
                                  )}

                                  {!warrantyReplacementForm.customerPaidShipping && (
                                    <div className="space-y-1 pt-2">
                                      <label className="text-[8px] uppercase tracking-widest text-red-400/60 font-bold">Valor descontado do envio (Custo Total R$)</label>
                                      <input
                                        type="text"
                                        value={warrantyReplacementForm.shippingCost}
                                        onChange={(e) => setWarrantyReplacementForm({ ...warrantyReplacementForm, shippingCost: e.target.value })}
                                        placeholder="0,00"
                                        className="w-full bg-black/40 border border-red-500/20 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-red-500/40 transition-all"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-between pt-2">
                                <p className="text-[8px] text-red-400/60 uppercase tracking-wider">
                                  Custo total: R$ {(
                                    (parseFloat(warrantyReplacementForm.productCost.replace(',', '.')) || 0) +
                                    (parseFloat(warrantyReplacementForm.shippingCost.replace(',', '.')) || 0)
                                  ).toFixed(2).replace('.', ',')}
                                </p>
                                <button
                                  disabled={warrantyReplacementLoading || !warrantyReplacementForm.productCost || !warrantyReplacementForm.productId}
                                  onClick={async () => {
                                    setWarrantyReplacementLoading(true);
                                    try {
                                      const productCostNum = parseFloat(warrantyReplacementForm.productCost.replace(',', '.')) || 0;
                                      const shippingPaidByCustomer = parseFloat(warrantyReplacementForm.shippingPaidByCustomer.replace(',', '.')) || 0;
                                      const shippingCostNum = parseFloat(warrantyReplacementForm.shippingCost.replace(',', '.')) || 0;

                                      // 1. BAIXA DE ESTOQUE (Mesma lógica do handleConfirmOrder)
                                      const product = products.find(p => p.id === warrantyReplacementForm.productId);
                                      if (!product) throw new Error("Produto não encontrado no inventário.");

                                      // Verificar estoque visual
                                      const stockKeys = product.flavorStock ? Object.keys(product.flavorStock) : [];
                                      const matchedKey = stockKeys.find(k => k.trim().toLowerCase() === warrantyReplacementForm.flavor.trim().toLowerCase()) || warrantyReplacementForm.flavor;
                                      const visualStock = product.flavorStock ? (product.flavorStock[matchedKey] || 0) : 0;

                                      if (visualStock < 1) {
                                        throw new Error(`Estoque insuficiente para ${product.name} (${warrantyReplacementForm.flavor}). Disponível: ${visualStock}`);
                                      }

                                      // Drenar Lotes (FIFO)
                                      const availableBatches = await getAvailableBatchesForProduct(product.id, warrantyReplacementForm.flavor);
                                      let usedBatchId = "";
                                      let batchInfo = "";
                                      let actualUnitCost = productCostNum;

                                      if (availableBatches.length > 0) {
                                        const batch = availableBatches[0];
                                        await updateBatchQuantity(batch.id, 1);
                                        usedBatchId = batch.id;
                                        batchInfo = batch.batchCode;
                                        actualUnitCost = batch.unitCost;
                                      } else {
                                        batchInfo = "AJUSTE MANUAL";
                                      }

                                      // Atualizar estoque visual
                                      const newStock = { ...product.flavorStock };
                                      newStock[matchedKey] = Math.max(0, visualStock - 1);
                                      await updateProduct(product.id, { flavorStock: newStock });

                                      // 2. GERAR PEDIDO
                                      const repOrderId = generateOrderId();

                                      await createOrder(
                                        [{
                                          productId: product.id,
                                          productName: `🔧 GARANTIA: ${product.name}`,
                                          flavor: warrantyReplacementForm.flavor.toUpperCase(),
                                          quantity: 1,
                                          price: 'Garantia (Reposição)',
                                          purchasePrice: `R$ ${actualUnitCost.toFixed(2).replace('.', ',')}`,
                                          unitCost: actualUnitCost,
                                          batchId: usedBatchId,
                                          batchCode: batchInfo,
                                        }],
                                        {
                                          fullName: claim.customerName,
                                          address: 'Reposição de Garantia',
                                          number: '-',
                                          cep: '-',
                                          phone: claim.customerPhone,
                                          isManualOrder: true,
                                        },
                                        repOrderId,
                                        'garantia',
                                        undefined,
                                        undefined,
                                        claim.customerId,
                                      );

                                      // Confirmar imediatamente com custo de frete
                                      const repOrder = await getOrderByCode(repOrderId);
                                      if (repOrder) {
                                        await confirmOrder(repOrder.id, `R$ ${shippingCostNum.toFixed(2).replace('.', ',')}`);
                                      }

                                      // Link replacement code to warranty claim & update status
                                      await updateClaimStatus(claim.id, 'produto_reenviado', undefined, repOrderId);

                                      setWarrantySelectedClaim({ ...claim, status: 'produto_reenviado', replacementOrderCode: repOrderId });
                                      setWarrantyReplacementForm(null);
                                      const paidByCustomerMsg = warrantyReplacementForm.customerPaidShipping ? `\nRecebido do cliente: R$ ${shippingPaidByCustomer.toFixed(2)}` : '';
                                      alert(`✅ Reposição ${repOrderId} gerada com sucesso!\n\nEstoque baixado (${warrantyReplacementForm.flavor})\nCusto produto: R$ ${actualUnitCost.toFixed(2)}\nCusto líquido envio: R$ ${shippingCostNum.toFixed(2)}${paidByCustomerMsg}`);
                                    } catch (err: any) {
                                      console.error('Replacement order error:', err);
                                      alert(`Erro ao gerar reposição: ${err?.message || 'Erro desconhecido'}`);
                                    } finally {
                                      setWarrantyReplacementLoading(false);
                                    }
                                  }}
                                  className="px-6 py-2.5 bg-brand-purple text-white rounded-xl text-[9px] uppercase tracking-widest font-black hover:bg-brand-purple/80 transition-all disabled:opacity-40 flex items-center gap-2 shadow-[0_0_20px_rgba(132,101,204,0.2)]"
                                >
                                  {warrantyReplacementLoading ? (
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                  ) : (
                                    <>
                                      <Package className="w-3.5 h-3.5" />
                                      Gerar Reposição
                                    </>
                                  )}
                                </button>
                              </div>
                            </motion.div>
                          )}

                          <div className="space-y-2">
                            <label className="text-[9px] uppercase tracking-widest text-white/30 font-bold">Observações Admin</label>
                            <textarea
                              defaultValue={claim.adminNotes || ''}
                              placeholder="Anotações internas sobre esta solicitação..."
                              rows={2}
                              onBlur={async (e) => {
                                if (e.target.value !== (claim.adminNotes || '')) {
                                  await updateClaimStatus(claim.id, claim.status, e.target.value);
                                }
                              }}
                              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-brand-purple transition-all resize-none"
                            />
                          </div>

                          {/* WhatsApp Notification Button */}
                          {(claim.status === 'aprovada' || claim.status === 'recusada') && (
                            <motion.button
                              initial={{ opacity: 0, y: 5 }}
                              animate={{ opacity: 1, y: 0 }}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => {
                                const result = claim.status === 'aprovada' ? 'APROVADA' : 'RECUSADA';
                                const reason = claim.adminNotes || "Verifique as observações internas.";
                                const dateStr = new Date().toLocaleDateString('pt-BR');
                                const text = `Olá ${claim.customerName}, a garantia do produto ${claim.productName} (${claim.flavor.toUpperCase()}) foi ${result} pelo seguinte motivo: ${reason} | Data da decisão: ${dateStr}`;
                                const phone = claim.customerPhone.replace(/\D/g, '');
                                window.open(`https://wa.me/${phone.startsWith('55') ? phone : '55' + phone}?text=${encodeURIComponent(text)}`, '_blank');
                              }}
                              className={cn(
                                "w-full py-4 rounded-xl text-[10px] font-black uppercase tracking-[0.4em] flex items-center justify-center gap-3 transition-all shadow-lg",
                                claim.status === 'aprovada'
                                  ? "bg-green-500/20 text-green-500 border border-green-500/30 hover:bg-green-500 hover:text-white"
                                  : "bg-red-500/20 text-red-500 border border-red-500/30 hover:bg-red-500 hover:text-white"
                              )}
                            >
                              <MessageCircle className="w-4 h-4" />
                              Notificar via WhatsApp
                            </motion.button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                ))
            )}
          </div>
        </div>
      )}

      {activeTab === "inventory" && (
        <div className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white/[0.02] border border-white/5 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md">
            <div className="relative z-10">
              <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white">Controle de Estoque</h3>
              <p className="text-[10px] uppercase tracking-widest text-[#9F5F33] font-bold mt-2">Visão Geral e Reposição</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={async () => {
                  if (window.confirm("🚨 ATENÇÃO: Isso irá zerar COMPLETAMENTE todo o estoque visual de todos os produtos para que você comece do zero. Tem certeza absoluta?")) {
                    try {
                      let updated = 0;
                      for (const p of products) {
                        let hasStock = false;
                        const newStock = { ...p.flavorStock };
                        for (const key in newStock) {
                          if (newStock[key] !== 0) {
                            newStock[key] = 0;
                            hasStock = true;
                          }
                        }
                        if (hasStock) {
                          await updateProduct(p.id, { flavorStock: newStock });
                          updated++;
                        }
                      }
                      alert(updated > 0 ? `Limpeza concluída! ${updated} produtos foram completamente zerados.` : `O estoque já está todo zerado.`);
                    } catch (e) {
                      console.error(e);
                      alert("Erro ao tentar limpar o estoque.");
                    }
                  }
                }}
                className="bg-red-500/10 text-red-500 border border-red-500/20 px-6 py-4 rounded-xl font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all flex items-center justify-center gap-3"
              >
                Zerar Todo o Estoque (Reset Total)
              </button>
              <button
                onClick={() => setIsAddingBatch(true)}
                className="bg-brand-orange text-white px-8 py-4 rounded-xl font-black uppercase tracking-widest hover:bg-brand-orange/80 transition-all flex items-center justify-center gap-3 shadow-lg"
              >
                <Package className="w-5 h-5" />
                Entrada de Estoque / LOTE
              </button>
            </div>
          </div>

          {/* 📊 RELAÇÃO GERAL DE ESTOQUE (CUMULATIVO) */}
          <div className="bg-gradient-to-br from-brand-orange/10 to-brand-purple/10 border border-white/10 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md mb-8">
            <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
              <Sparkles className="w-40 h-40" />
            </div>
            <div className="relative z-10">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center border border-white/10">
                  <TrendingUp className="w-6 h-6 text-brand-orange" />
                </div>
                <div>
                  <h3 className="text-2xl font-black uppercase tracking-[0.3em] text-white">Relação Geral de Estoque</h3>
                  <p className="text-[9px] uppercase tracking-widest text-brand-orange font-bold mt-1">HISTÓRICO GERAL DE PRODUTOS E DERIVADOS</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="bg-black/40 border border-white/5 p-8 rounded-3xl group hover:border-brand-orange/30 transition-all">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <ShoppingBag className="w-5 h-5 text-brand-orange" />
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/30">Relação Geral de Sacolas</span>
                    </div>
                    <button
                      onClick={() => handleUpdateGeneralStats('bags')}
                      className="w-8 h-8 bg-brand-orange/10 text-brand-orange rounded-xl flex items-center justify-center hover:bg-brand-orange hover:text-white transition-all border border-brand-orange/20"
                      title="Adicionar Sacolas"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-4xl font-black font-mono text-white tracking-tighter">
                    {String(generalStats?.bags || 0).padStart(3, '0')}
                  </p>
                  <p className="text-[8px] uppercase tracking-widest text-white/10 font-bold mt-2">QUANTIA BASE TOTAL</p>
                </div>

                <div className="bg-black/40 border border-white/5 p-8 rounded-3xl group hover:border-brand-orange/30 transition-all">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <Sparkles className="w-5 h-5 text-brand-orange" />
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/30">Relação Geral de Adesivos</span>
                    </div>
                    <button
                      onClick={() => handleUpdateGeneralStats('stickers')}
                      className="w-8 h-8 bg-brand-orange/10 text-brand-orange rounded-xl flex items-center justify-center hover:bg-brand-orange hover:text-white transition-all border border-brand-orange/20"
                      title="Adicionar Adesivos"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-4xl font-black font-mono text-white tracking-tighter">
                    {String(generalStats?.stickers || 0).padStart(3, '0')}
                  </p>
                  <p className="text-[8px] uppercase tracking-widest text-white/10 font-bold mt-2">QUANTIA BASE TOTAL</p>
                </div>

                <div className="bg-black/40 border border-white/5 p-8 rounded-3xl group hover:border-brand-orange/30 transition-all border-l-4 border-l-brand-orange">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <Package className="w-5 h-5 text-brand-orange" />
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/30">Relação Geral de Produtos</span>
                    </div>
                    <button
                      onClick={() => handleUpdateGeneralStats('products')}
                      className="w-8 h-8 bg-brand-orange/10 text-brand-orange rounded-xl flex items-center justify-center hover:bg-brand-orange hover:text-white transition-all border border-brand-orange/20"
                      title="Adicionar Produtos"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-4xl font-black font-mono text-brand-orange tracking-tighter">
                    {String((generalStats?.products || 0) + batches.filter(b => {
                      const date = b.receivedAt?.toDate?.() || new Date();
                      return date.toLocaleDateString() === new Date().toLocaleDateString();
                    }).reduce((sum, b) => sum + (Number(b.initialQuantity) || 0), 0)).padStart(3, '0')}
                  </p>
                  <p className="text-[8px] uppercase tracking-widest text-white/10 font-bold mt-2">Novas entradas (Sem retornos)</p>
                </div>
              </div>
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 1. Produtos / Vendas */}
            <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2.5rem] relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-6 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">
                <TrendingUp className="w-24 h-24" />
              </div>
              <div className="flex items-center gap-3 mb-6">
                <Package className="w-6 h-6 text-brand-orange" />
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">Geral de Movimentação</span>
              </div>
              <div className="grid grid-cols-2 gap-4 relative z-10">
                <div>
                  <p className="text-[8px] uppercase tracking-[0.2em] text-white/20 mb-1">Total Produtos</p>
                  <p className="text-4xl font-black font-mono text-white tracking-tighter">
                    {String(products.reduce((acc, p) => acc + Object.values(p.flavorStock || {}).reduce((a, b) => (a as number) + (b as number), 0), 0)).padStart(3, '0')}
                  </p>
                </div>
                <div className="border-l border-white/5 pl-4">
                  <p className="text-[8px] uppercase tracking-[0.2em] text-brand-orange/40 mb-1">Total Vendas</p>
                  <p className="text-4xl font-black font-mono text-brand-orange tracking-tighter">
                    {String(orders.filter(o => o.status === 'confirmed').reduce((acc, o) => acc + o.items.reduce((sum, item) => sum + item.quantity, 0), 0)).padStart(3, '0')}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Modelos Disponíveis / Esgotados */}
            <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2.5rem] relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-6 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">
                <Box className="w-24 h-24" />
              </div>
              <div className="flex items-center gap-3 mb-6">
                <Box className="w-6 h-6 text-brand-purple" />
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">Status de Modelos</span>
              </div>
              <div className="grid grid-cols-2 gap-4 relative z-10">
                <div>
                  <p className="text-[8px] uppercase tracking-[0.2em] text-green-500/40 mb-1">Disponíveis</p>
                  <p className="text-4xl font-black font-mono text-green-500 tracking-tighter">
                    {String(products.filter(p => Object.values(p.flavorStock || {}).some(v => (v as number) > 0)).length).padStart(2, '0')}
                  </p>
                </div>
                <div className="border-l border-white/5 pl-4">
                  <p className="text-[8px] uppercase tracking-[0.2em] text-red-500/40 mb-1">Esgotados</p>
                  <p className="text-4xl font-black font-mono text-red-500 tracking-tighter">
                    {String(products.filter(p => Object.values(p.flavorStock || {}).length > 0 && Object.values(p.flavorStock || {}).every(v => (v as number) === 0)).length).padStart(2, '0')}
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Sabores Disponíveis / Esgotados */}
            <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2.5rem] relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-6 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">
                <Sparkles className="w-24 h-24" />
              </div>
              <div className="flex items-center gap-3 mb-6">
                <CheckCircle2 className="w-6 h-6 text-green-500" />
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">Status de Sabores</span>
              </div>
              <div className="grid grid-cols-2 gap-4 relative z-10">
                <div>
                  <p className="text-[8px] uppercase tracking-[0.2em] text-green-500/40 mb-1">Disponíveis</p>
                  <p className="text-4xl font-black font-mono text-green-500 tracking-tighter">
                    {String(products.reduce((acc, p) => acc + Object.values(p.flavorStock || {}).filter(v => (v as number) > 0).length, 0)).padStart(2, '0')}
                  </p>
                </div>
                <div className="border-l border-white/5 pl-4">
                  <p className="text-[8px] uppercase tracking-[0.2em] text-red-500/40 mb-1">Esgotados</p>
                  <p className="text-4xl font-black font-mono text-red-500 tracking-tighter">
                    {String(products.reduce((acc, p) => acc + Object.values(p.flavorStock || {}).filter(v => (v as number) === 0).length, 0)).padStart(2, '0')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {products.map((product) => {
              const totalStock = Object.values(product.flavorStock || {}).reduce((a: any, b: any) => (a as number) + (b as number), 0) as number;
              return (
                <motion.div
                  key={product.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-[#0c0c0c] border border-white/5 p-8 rounded-[2.5rem] group relative flex flex-col"
                >
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <span className="text-[10px] text-brand-orange font-black uppercase tracking-[0.3em] block mb-1">{product.brand}</span>
                      <h3 className="text-xl font-black uppercase tracking-tightest leading-none text-white">{product.name}</h3>
                    </div>
                    <div className="text-center bg-white/5 px-4 py-2 rounded-2xl border border-white/10">
                      <span className={cn(
                        "block text-2xl font-black font-mono",
                        totalStock >= 5 ? "text-green-500" : totalStock > 0 ? "text-yellow-500" : "text-red-500"
                      )}>
                        {totalStock}
                      </span>
                      <span className="text-[7px] uppercase tracking-widest text-white/40 font-bold">Unidades</span>
                    </div>
                  </div>

                  <div className="flex-1 space-y-3 mt-4 pt-4 border-t border-white/5">
                    <p className="text-[9px] uppercase tracking-widest text-white/30 font-black">Estoque por Sabor</p>
                    <div className="flex flex-col gap-2">
                      {(() => {
                        const stockFlavors = Object.keys(product.flavorStock || {}).filter(f => (product.flavorStock?.[f] || 0) > 0);

                        const uniqueMap = new Map<string, string>();
                        // Adiciona todos os sabores oficiais
                        product.flavors.forEach(f => uniqueMap.set(f.trim().toLowerCase(), f));
                        // Adiciona os que tem estoque, só se não existirem
                        stockFlavors.forEach(f => {
                          const key = f.trim().toLowerCase();
                          if (!uniqueMap.has(key)) {
                            uniqueMap.set(key, f);
                          }
                        });

                        const displayFlavors = Array.from(uniqueMap.values());

                        return displayFlavors.map(f => {
                          let stock = 0;
                          if (product.flavorStock) {
                            // SOMA todas as chaves que batem com esse nome (independente de maiúscula/minúscula)
                            const keysMatching = Object.keys(product.flavorStock).filter(k => k.trim().toLowerCase() === f.trim().toLowerCase());
                            stock = keysMatching.reduce((acc, key) => acc + (product.flavorStock![key] || 0), 0);
                          }

                          if (stock === 0 && !product.flavors.some(pf => pf.trim().toLowerCase() === f.trim().toLowerCase())) return null;

                          return (
                            <div key={f} className="flex justify-between items-center bg-white/[0.01] hover:bg-white/[0.03] transition-colors p-3 rounded-xl border border-white/5">
                              <span className="text-[10px] uppercase tracking-widest font-bold text-white/80">
                                {f}
                              </span>
                              <span className={cn(
                                "text-xs font-black font-mono px-3 py-1 rounded-lg",
                                stock >= 5 ? "bg-green-500/10 text-green-500 border border-green-500/20" : stock > 0 ? "bg-yellow-500/10 text-yellow-500 border border-yellow-500/20" : "bg-red-500/10 text-red-500 border border-red-500/20"
                              )}>
                                {stock}
                              </span>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>


          {/* 📦 SEÇÃO DE MATERIAIS OPERACIONAIS */}
          <div className="mt-16 mb-8 px-4">
            <h4 className="text-2xl font-black uppercase tracking-widest text-white flex items-center gap-4">
              <Package className="w-6 h-6 text-brand-orange" />
              Materiais Operacionais
            </h4>
            <p className="text-[9px] uppercase tracking-[0.4em] text-white/20 font-bold mt-1">Sacolas e Adesivos para Envios</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {materials.length > 0 ? (
              materials.map((material) => (
                <div key={material.id} className="bg-[#0c0c0c] border border-white/5 p-8 rounded-[2.5rem] flex items-center justify-between group hover:border-brand-orange/30 transition-all">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 bg-brand-orange/10 rounded-2xl flex items-center justify-center border border-brand-orange/20 group-hover:scale-110 transition-transform">
                      {material.id === 'sacolas' ? <ShoppingBag className="w-8 h-8 text-brand-orange" /> : <Sparkles className="w-8 h-8 text-brand-orange" />}
                    </div>
                    <div>
                      <h4 className="text-xl font-black uppercase tracking-widest text-white">{material.name}</h4>
                      <p className="text-[10px] uppercase tracking-widest text-white/30 font-bold">Estoque Disponível</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-8">
                    <div className="text-right">
                      <span className={cn(
                        "block text-3xl font-black font-mono leading-none",
                        material.stock >= 20 ? "text-green-500" : material.stock > 0 ? "text-yellow-500" : "text-red-500"
                      )}>
                        {material.stock}
                      </span>
                      <span className="text-[8px] uppercase tracking-widest text-white/40 font-bold">Unidades</span>
                    </div>
                    <button
                      onClick={() => {
                        const val = window.prompt(`Atualizar estoque de ${material.name}:`, String(material.stock));
                        if (val !== null) {
                          const newStock = parseInt(val) || 0;
                          const diff = newStock - material.stock;

                          // Se aumentou o estoque, incrementamos a Relação Geral
                          if (diff > 0) {
                            if (material.id === 'sacolas') incrementGeneralBags(diff);
                            if (material.id === 'adesivos') incrementGeneralStickers(diff);
                          }

                          updateMaterialStock(material.id, newStock);
                        }
                      }}
                      className="p-4 bg-white/5 border border-white/10 rounded-2xl hover:bg-brand-orange transition-all text-white/20 hover:text-white"
                    >
                      <Edit2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-2 p-16 border border-dashed border-white/10 rounded-[3rem] flex flex-col items-center justify-center gap-6 bg-white/[0.01]">
                <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center">
                  <Package className="w-10 h-10 text-white/10" />
                </div>
                <div className="text-center">
                  <p className="uppercase tracking-[0.3em] font-black text-xs text-white/30">Nenhum material operacional encontrado</p>
                  <p className="text-[9px] uppercase tracking-widest text-white/10 mt-2">Clique abaixo para configurar o estoque de sacolas e adesivos</p>
                </div>
                <button
                  onClick={async () => {
                    try {
                      await initializeMaterials();
                      alert("Estoque operacional inicializado com sucesso!");
                    } catch (err) {
                      alert("Erro ao inicializar materiais.");
                    }
                  }}
                  className="bg-brand-orange text-white px-10 py-5 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] hover:bg-brand-orange/80 transition-all shadow-lg flex items-center gap-3"
                >
                  <Plus className="w-4 h-4" />
                  Inicializar Estoque de Materiais
                </button>
              </div>
            )}
          </div>

          {/* 🔍 NOVO: Lista de Auditoria de Estoque Físico */}
          <div className="mt-16 bg-[#0a0a0a] border border-white/10 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md">
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
              <Search className="w-32 h-32" />
            </div>

            <div className="flex flex-col md:flex-row md:items-center gap-4 mb-10 relative z-10">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-brand-purple/10 rounded-2xl flex items-center justify-center border border-brand-purple/20">
                  <Search className="w-7 h-7 text-brand-purple" />
                </div>
                <div>
                  <h4 className="text-2xl font-black uppercase tracking-widest text-white">Auditoria de Estoque Físico</h4>
                  <p className="text-[10px] uppercase tracking-widest text-brand-purple font-bold">Unidades sobrando nos Lotes (Aguardando venda ou registro de perdas/defeitos)</p>
                </div>
              </div>

              <button
                onClick={async () => {
                  if (!window.confirm("Deseja sincronizar o ESTOQUE VISUAL (o que o cliente vê) com os LOTES FÍSICOS? Isso corrigirá todas as divergências baseando-se no que está cadastrado nos lotes.")) return;

                  try {
                    let totalFixed = 0;
                    for (const product of products) {
                      const newStock: Record<string, number> = {};

                      // 1. Pegar todos os sabores que existem nos lotes para este produto
                      const productBatches = batches.filter(b => b.productId === product.id);
                      const allBatchFlavors = Array.from(new Set(productBatches.map(b => b.flavor)));

                      // 2. Zerar primeiro os sabores oficiais no novo mapa
                      product.flavors.forEach(f => newStock[f] = 0);

                      // 3. Somar quantidades dos lotes
                      productBatches.forEach(batch => {
                        // Tenta encontrar a chave correta no estoque (respeitando maiúsculas/minúsculas se já existir)
                        const existingKey = Object.keys(newStock).find(k => k.trim().toLowerCase() === batch.flavor.trim().toLowerCase()) || batch.flavor;
                        newStock[existingKey] = (newStock[existingKey] || 0) + (batch.currentQuantity || 0);
                      });

                      await updateProduct(product.id, { flavorStock: newStock });
                      totalFixed++;
                    }
                    alert(`Sincronização concluída! ${totalFixed} produtos foram ajustados de acordo com os lotes físicos.`);
                  } catch (err) {
                    console.error(err);
                    alert("Erro ao sincronizar estoque.");
                  }
                }}
                className="md:ml-auto bg-brand-purple text-white px-6 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-brand-purple/80 transition-all flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(132,101,204,0.2)]"
              >
                <RefreshCw className="w-5 h-5" />
                Sincronizar Tudo
              </button>
            </div>

            <div className="overflow-x-auto relative z-10">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="pb-6 text-[10px] uppercase tracking-[0.3em] font-black text-white/30">Produto / Sabor</th>
                    <th className="pb-6 text-[10px] uppercase tracking-[0.3em] font-black text-white/30">Lote</th>
                    <th className="pb-6 text-[10px] uppercase tracking-[0.3em] font-black text-white/30 text-center">Unid. Sobrando</th>
                    <th className="pb-6 text-[10px] uppercase tracking-[0.3em] font-black text-white/30">Custo Unit.</th>
                    <th className="pb-6 text-[10px] uppercase tracking-[0.3em] font-black text-white/30 text-right">Valor em Aberto</th>
                    <th className="pb-6 text-[10px] uppercase tracking-[0.3em] font-black text-white/30 text-right">Ações de Baixa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.03]">
                  {batches.filter(b => (b.currentQuantity || 0) > 0).map(batch => (
                    <tr key={batch.id} className="group hover:bg-white/[0.01] transition-colors">
                      <td className="py-6">
                        <p className="text-[13px] font-black uppercase text-white/90">{batch.productName}</p>
                        <p className="text-[10px] text-brand-orange uppercase font-bold tracking-widest mt-1">{batch.flavor}</p>
                      </td>
                      <td className="py-6">
                        <span className="text-[10px] font-mono text-white/40 bg-white/5 px-3 py-1.5 rounded-lg border border-white/5 uppercase tracking-tighter">{batch.batchCode}</span>
                      </td>
                      <td className="py-6 text-center">
                        <span className="text-lg font-black font-mono text-green-500 bg-green-500/5 px-4 py-1.5 rounded-xl border border-green-500/10">
                          {String(batch.currentQuantity).padStart(2, '0')}
                        </span>
                      </td>
                      <td className="py-6 text-[11px] font-mono text-white/30">
                        {formatCurrency(batch.unitCost)}
                      </td>
                      <td className="py-6 text-right">
                        <p className="text-base font-black font-mono text-white">{formatCurrency((batch.currentQuantity || 0) * (batch.unitCost || 0))}</p>
                      </td>
                      <td className="py-6 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            onClick={async () => {
                              const newQty = window.prompt(`Alterar quantidade de ${batch.productName} (${batch.flavor})?`, String(batch.currentQuantity));
                              if (newQty !== null) {
                                const qty = parseInt(newQty);
                                if (!isNaN(qty)) {
                                  try {
                                    // Calcula a diferença para atualizar o flavorStock visual também
                                    const diff = batch.currentQuantity - qty;

                                    // 1. Atualiza o lote no Firestore
                                    const { doc: fsDoc, updateDoc: fsUpdateDoc } = await import("firebase/firestore");
                                    await fsUpdateDoc(fsDoc(db, "batches", batch.id), { currentQuantity: qty });

                                    // 2. Atualiza o flavorStock no cadastro do produto
                                    const p = products.find(prod => prod.id === batch.productId);
                                    if (p && p.flavorStock) {
                                      const newStock = { ...p.flavorStock };
                                      const key = Object.keys(newStock).find(k => k.trim().toLowerCase() === batch.flavor.trim().toLowerCase()) || batch.flavor;
                                      newStock[key] = Math.max(0, (newStock[key] || 0) - diff);
                                      await updateProduct(p.id, { flavorStock: newStock });
                                    }

                                    alert("Quantidade atualizada com sucesso!");
                                  } catch (err) {
                                    console.error(err);
                                    alert("Erro ao atualizar quantidade.");
                                  }
                                }
                              }
                            }}
                            className="bg-brand-purple/10 text-brand-purple border border-brand-purple/20 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-brand-purple hover:text-white transition-all flex items-center gap-2"
                            title="Ajustar quantidade manualmente"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Ajustar
                          </button>
                          <button
                            onClick={() => handleQuickStockAction(batch, 'venda')}
                            className="bg-green-500/10 text-green-500 border border-green-500/20 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-green-500 hover:text-white transition-all flex items-center gap-2"
                          >
                            <TrendingUp className="w-3.5 h-3.5" /> Venda
                          </button>
                          <button
                            onClick={() => handleQuickStockAction(batch, 'perda')}
                            className="bg-red-500/10 text-red-500 border border-red-500/20 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all flex items-center gap-2"
                          >
                            <AlertCircle className="w-3.5 h-3.5" /> Perdas/Defeitos
                          </button>
                          <button
                            onClick={() => handleQuickStockAction(batch, 'excluir')}
                            className="bg-white/5 text-white/30 border border-white/10 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-white/20 hover:text-white transition-all flex items-center gap-2"
                            title="Remover sem custo financeiro"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {batches.filter(b => (b.currentQuantity || 0) > 0).length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-24 text-center">
                        <p className="text-[12px] text-white/20 uppercase tracking-[0.5em] font-black italic">Parabéns! Todo o estoque físico foi conciliado.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
                {batches.filter(b => (b.currentQuantity || 0) > 0).length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-brand-purple/20 bg-brand-purple/[0.02]">
                      <td colSpan={4} className="py-8 text-right text-[11px] font-black uppercase tracking-[0.4em] text-brand-purple">Total de Capital em Aberto:</td>
                      <td className="py-8 text-right pr-2">
                        <span className="text-2xl font-black font-mono text-brand-purple bg-brand-purple/10 px-6 py-3 rounded-2xl border border-brand-purple/20">
                          {formatCurrency(batches.reduce((sum, b) => sum + ((b.currentQuantity || 0) * (b.unitCost || 0)), 0))}
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "banners" && (
        <div className="space-y-10">
          <div className="bg-white/[0.02] border border-white/5 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md">
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
              <Camera className="w-32 h-32" />
            </div>
            <div className="relative z-10">
              <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white">Publicidade & Banners</h3>
              <p className="text-[10px] uppercase tracking-widest text-brand-orange font-bold mt-2">Banners promocionais para o topo do catálogo</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {banners.map((banner) => (
              <motion.div
                key={banner.id}
                layout
                className="bg-[#0c0c0c] border border-white/5 rounded-[2.5rem] overflow-hidden group relative"
              >
                <div className="aspect-[16/9] w-full bg-white/5 relative">
                  {banner.imageUrl ? (
                    <img src={banner.imageUrl} alt="Banner" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Camera className="w-10 h-10 text-white/10" />
                    </div>
                  )}
                  <div className="absolute top-4 right-4 flex gap-2">
                    <button onClick={() => startEditBanner(banner)} className="p-2.5 bg-black/60 backdrop-blur-md border border-white/10 rounded-xl hover:bg-brand-orange transition-all"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => handleDeleteBanner(banner.id)} className="p-2.5 bg-black/60 backdrop-blur-md border border-white/10 rounded-xl hover:bg-red-500 transition-all"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <span className={cn("text-[8px] font-black uppercase tracking-widest px-3 py-1 rounded-full border", banner.active ? "bg-green-500/10 text-green-500 border-green-500/20" : "bg-red-500/10 text-red-500 border-red-500/20")}>
                      {banner.active ? 'Ativo' : 'Inativo'}
                    </span>
                    <span className="text-[10px] font-mono font-black text-white/30">ORDEM: {banner.order}</span>
                  </div>
                  <p className="text-[10px] text-white/40 uppercase tracking-widest truncate font-bold mb-1">Destino:</p>
                  <p className="text-xs text-brand-orange font-bold truncate underline decoration-brand-orange/30 underline-offset-4">{banner.link || 'Sem link'}</p>
                </div>
              </motion.div>
            ))}
            {banners.length === 0 && (
              <div className="col-span-full py-40 text-center bg-white/[0.01] rounded-[4rem] border border-dashed border-white/5">
                <Camera className="w-20 h-20 text-white/5 mx-auto mb-8" />
                <p className="text-white/20 uppercase tracking-[0.6em] text-[11px] font-black">Nenhum banner cadastrado</p>
              </div>
            )}
          </div>
        </div>
      )}
      {activeTab === "coupons" && (
        <div className="space-y-10 pb-20">
          <div className="bg-white/[0.02] border border-white/5 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md">
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
              <Key className="w-32 h-32" />
            </div>
            <div className="relative z-10">
              <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white flex items-center gap-3">
                <ShieldCheck className="w-8 h-8 text-brand-orange" />
                Gerenciador de Cupons
              </h3>
              <p className="text-[10px] uppercase tracking-widest text-brand-orange font-bold mt-2">CRIE CUPONS DE DESCONTOS EXCLUSIVOS PARA DIFERENTES CATEGORIAS!</p>
            </div>

            <div className="mt-12 space-y-8 relative z-10">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Código / Nome</label>
                  <input
                    type="text"
                    value={newCouponPartner}
                    onChange={(e) => setNewCouponPartner(e.target.value)}
                    placeholder="Ex: LAU10"
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all font-bold"
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Categoria</label>
                  <select
                    value={newCouponCategory}
                    onChange={(e) => setNewCouponCategory(e.target.value as "partner" | "medellin")}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all font-bold text-white appearance-none"
                  >
                    <option value="partner" className="bg-[#111]">Publicidade</option>
                    <option value="medellin" className="bg-[#111]">Particular</option>
                  </select>
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Subcategoria</label>
                  <select
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value as "shipping" | "amount" | "percentage")}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all font-bold text-white appearance-none"
                  >
                    <option value="shipping" className="bg-[#111]">Frete Grátis</option>
                    <option value="amount" className="bg-[#111]">Valor Fixo (R$)</option>
                    <option value="percentage" className="bg-[#111]">Valor Parcial (%)</option>
                  </select>
                </div>
                {(newCouponType === "amount" || newCouponType === "percentage") && (
                  <div className="space-y-3 animate-in fade-in slide-in-from-top-4">
                    <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">
                      {newCouponType === "amount" ? "Valor (R$)" : "Valor (%)"}
                    </label>
                    <input
                      type="number"
                      value={newCouponValue}
                      onChange={(e) => setNewCouponValue(parseFloat(e.target.value) || 0)}
                      className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all font-bold text-brand-orange"
                    />
                  </div>
                )}
                <div className="space-y-3">
                  <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Validade (Dias)</label>
                  <input
                    type="number"
                    value={newCouponDays}
                    onChange={(e) => setNewCouponDays(parseInt(e.target.value) || 1)}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all font-bold"
                  />
                </div>
              </div>

              <div className="flex items-end">
                <button
                  onClick={async () => {
                    if (!newCouponPartner.trim()) return alert("Digite o código desejado.");
                    if ((newCouponType === "amount" || newCouponType === "percentage") && newCouponValue <= 0) return alert("O valor do desconto deve ser maior que zero.");
                    setIsGeneratingCoupon(true);
                    try {
                      const code = await createCoupon(newCouponPartner, newCouponDays, newCouponType, newCouponValue, newCouponCategory);
                      setGeneratedCoupon(code);
                      setNewCouponPartner("");
                      setNewCouponValue(0);
                    } catch (err: any) {
                      alert(err.message || "Erro ao gerar cupom.");
                    } finally {
                      setIsGeneratingCoupon(false);
                    }
                  }}
                  disabled={isGeneratingCoupon}
                  className="w-full bg-brand-orange text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-brand-purple transition-all shadow-xl disabled:opacity-50"
                >
                  {isGeneratingCoupon ? "Gerando..." : "Gerar Cupom"}
                </button>
              </div>
            </div>

            {generatedCoupon && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 p-6 bg-green-500/10 border border-green-500/20 rounded-2xl flex items-center justify-between relative z-10"
              >
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-green-500 font-black mb-1">Cupom ativado com Sucesso</p>
                  <p className="text-2xl font-mono font-black text-white tracking-[0.2em]">{generatedCoupon}</p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(generatedCoupon);
                    alert("Cupom copiado!");
                  }}
                  className="p-4 bg-green-500 text-white rounded-xl hover:bg-green-400 transition-all flex items-center gap-2"
                >
                  <Copy className="w-5 h-5" />
                  COPIAR
                </button>
              </motion.div>
            )}
          </div>

          {/* CATEGORY: PARTNER CUPONS */}
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-px flex-1 bg-white/10" />
              <h3 className="text-[12px] font-black uppercase tracking-[0.5em] text-white/40">Cupons - Publicidade</h3>
              <div className="h-px flex-1 bg-white/10" />
            </div>
            <p className="text-[9px] uppercase tracking-widest text-center text-white/20"></p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {coupons.filter(c => c.category === 'partner' || !c.category).map((coupon) => (
                <motion.div
                  key={coupon.id}
                  layout
                  className="p-10 rounded-[3rem] relative overflow-hidden border transition-all bg-[#0c0c0c] border-white/10 hover:border-brand-orange/40 shadow-xl"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] text-brand-orange font-black uppercase tracking-[0.3em] block mb-1">
                        {coupon.discountType === 'amount'
                          ? `Desconto R$ ${coupon.discountValue.toFixed(2)}`
                          : coupon.discountType === 'percentage'
                            ? `Desconto ${coupon.discountValue}%`
                            : 'Frete Grátis'}
                      </span>
                      <h4 className="text-lg font-black uppercase text-white">{coupon.partnerName}</h4>
                    </div>
                    <button
                      onClick={async () => {
                        if (window.confirm("Remover este cupom?")) {
                          await deleteCoupon(coupon.id);
                        }
                      }}
                      className="p-3 bg-white/5 rounded-2xl hover:bg-red-500 hover:text-white transition-all"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="mt-8 pt-8 border-t border-white/5 flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-[8px] uppercase tracking-widest text-white/20 font-bold">Código Único</p>
                      <p className="text-sm font-mono font-black text-white tracking-widest">{coupon.code}</p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="text-[8px] uppercase tracking-widest text-white/20 font-bold">Uso Total</p>
                      <div className="flex items-center justify-end gap-2">
                        <p className="text-[9px] font-black uppercase tracking-widest text-brand-orange">
                          {coupon.usageCount || 0} utilizações
                        </p>
                        <button
                          onClick={() => handleIncrementCouponUsage(coupon.id, coupon.usageCount || 0)}
                          className="p-1.5 bg-brand-orange/10 hover:bg-brand-orange/30 text-brand-orange rounded-md transition-all"
                          title="Adicionar uso manual"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
              {coupons.filter(c => c.category === 'partner' || !c.category).length === 0 && (
                <div className="col-span-full py-12 text-center opacity-20 border border-dashed border-white/10 rounded-[2rem]">
                  <p className="uppercase tracking-widest text-[10px]">Nenhum cupom de parceiro</p>
                </div>
              )}
            </div>
          </div>

          {/* CATEGORY: MEDELLIN CUPONS */}
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-px flex-1 bg-brand-orange/20" />
              <h3 className="text-[12px] font-black uppercase tracking-[0.5em] text-brand-orange">CUPONS - MEDELLIN REAL</h3>
              <div className="h-px flex-1 bg-brand-orange/20" />
            </div>
            <p className="text-[9px] uppercase tracking-widest text-center text-white/20"></p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {coupons.filter(c => c.category === 'medellin').map((coupon) => (
                <motion.div
                  key={coupon.id}
                  layout
                  className="p-10 rounded-[3rem] relative overflow-hidden border transition-all bg-brand-orange/[0.02] border-brand-orange/10 hover:border-brand-orange/40 shadow-xl"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] text-brand-orange font-black uppercase tracking-[0.3em] block mb-1">
                        {coupon.discountType === 'amount'
                          ? `Desconto R$ ${coupon.discountValue.toFixed(2)}`
                          : coupon.discountType === 'percentage'
                            ? `Desconto ${coupon.discountValue}%`
                            : 'Frete Grátis'}
                      </span>
                      <h4 className="text-lg font-black uppercase text-white">{coupon.partnerName}</h4>
                    </div>
                    <button
                      onClick={async () => {
                        if (window.confirm("Remover este cupom?")) {
                          await deleteCoupon(coupon.id);
                        }
                      }}
                      className="p-3 bg-white/5 rounded-2xl hover:bg-red-500 hover:text-white transition-all"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="mt-8 pt-8 border-t border-white/5 flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-[8px] uppercase tracking-widest text-white/20 font-bold">Código Único</p>
                      <p className="text-sm font-mono font-black text-white tracking-widest">{coupon.code}</p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="text-[8px] uppercase tracking-widest text-white/20 font-bold">Uso Total</p>
                      <div className="flex items-center justify-end gap-2">
                        <p className="text-[9px] font-black uppercase tracking-widest text-brand-orange">
                          {coupon.usageCount || 0} utilizações
                        </p>
                        <button
                          onClick={() => handleIncrementCouponUsage(coupon.id, coupon.usageCount || 0)}
                          className="p-1.5 bg-brand-orange/10 hover:bg-brand-orange/30 text-brand-orange rounded-md transition-all"
                          title="Adicionar uso manual"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
              {coupons.filter(c => c.category === 'medellin').length === 0 && (
                <div className="col-span-full py-12 text-center opacity-20 border border-dashed border-white/10 rounded-[2rem]">
                  <p className="uppercase tracking-widest text-[10px]">Nenhum cupom registrado medellin</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "consignment" && (
        <div className="space-y-12 pb-20">
          <div className="flex flex-col md:flex-row gap-8 items-start md:items-center justify-between">
            <div className="space-y-1">
              <h2 className="text-3xl font-black uppercase tracking-tighter">Atacado & Consignação</h2>
              <p className="text-white/30 text-[10px] uppercase tracking-[0.4em] font-black">Produtos em Circulação Externa</p>
            </div>
            <button
              onClick={() => setIsAddingConsignmentPartner(true)}
              className="bg-brand-purple text-white px-8 py-4 rounded-2xl text-[10px] uppercase tracking-widest font-black hover:bg-brand-purple/80 transition-all flex items-center gap-3 shadow-lg"
            >
              <Building className="w-5 h-5" /> Novo Parceiro / Adega
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2rem]">
              <Globe className="w-7 h-7 text-brand-purple mb-4" />
              <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">Parceiros Ativos</p>
              <p className="text-4xl font-black">{consignmentPartners.length.toString().padStart(2, '0')}</p>
            </div>
            <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2rem]">
              <Package className="w-7 h-7 text-brand-orange mb-4" />
              <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">PRODUTOS CONSIGNADOS</p>
              <p className="text-4xl font-black">{consignmentPartners.reduce((acc, p) => acc + (p.shelf?.reduce((sum, i) => sum + i.quantity, 0) || 0), 0).toString().padStart(2, '0')}</p>
            </div>
            <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2rem]">
              <Clock className="w-7 h-7 text-yellow-500 mb-4" />
              <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">Pendente (Dia 05)</p>
              <p className="text-4xl font-black text-yellow-500">{formatCurrency(consignmentMovements.filter(m => m.status === 'pending').reduce((acc, m) => acc + (m.amount || 0), 0))}</p>
            </div>
            <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[2rem]">
              <CheckCircle2 className="w-7 h-7 text-green-500 mb-4" />
              <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">Recebido Total</p>
              <p className="text-4xl font-black text-green-500">{formatCurrency(consignmentMovements.filter(m => m.status === 'completed' && m.type === 'sale').reduce((acc, m) => acc + (m.amount || 0), 0))}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {consignmentPartners.map((partner) => (
              <motion.div
                key={partner.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white/[0.02] border border-white/5 rounded-[3rem] overflow-hidden group"
              >
                <div className="p-10 border-b border-white/5 bg-white/[0.01]">
                  <div className="flex justify-between items-start mb-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-brand-purple/10 rounded-2xl flex items-center justify-center border border-brand-purple/20">
                        <Building className="w-6 h-6 text-brand-purple" />
                      </div>
                      <div>
                        {editingPartnerId === partner.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingPartnerName}
                              onChange={(e) => setEditingPartnerName(e.target.value)}
                              autoFocus
                              className="bg-white/10 border border-white/20 rounded-lg px-3 py-1 text-lg font-black uppercase tracking-tighter text-white outline-none focus:border-brand-purple transition-all"
                            />
                            <button
                              onClick={async () => {
                                if (!editingPartnerName.trim()) return;
                                try {
                                  await updateConsignmentPartner(partner.id, { name: editingPartnerName.trim() });
                                  setEditingPartnerId(null);
                                } catch (err: any) {
                                  alert("Erro ao renomear: " + err.message);
                                }
                              }}
                              className="p-2 bg-green-500 rounded-lg hover:bg-green-400 transition-all"
                            >
                              <Check className="w-4 h-4 text-white" />
                            </button>
                            <button
                              onClick={() => setEditingPartnerId(null)}
                              className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-all"
                            >
                              <X className="w-4 h-4 text-white" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 group/name">
                            <h3 className="text-2xl font-black uppercase tracking-tighter">{partner.name}</h3>
                            <button
                              onClick={() => {
                                setEditingPartnerId(partner.id);
                                setEditingPartnerName(partner.name);
                              }}
                              className="p-1.5 bg-white/5 rounded-lg opacity-0 group-hover/name:opacity-100 hover:bg-white/10 transition-all"
                            >
                              <Edit2 className="w-3 h-3 text-white/40" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        if (window.confirm("Deseja remover este parceiro?")) {
                          try {
                            await deleteConsignmentPartner(partner.id);
                            alert("Parceiro removido.");
                          } catch (err: any) {
                            alert("Erro ao remover: " + err.message);
                          }
                        }
                      }}
                      className="p-3 bg-white/5 rounded-xl hover:bg-red-500 transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex gap-4">
                    <button
                      onClick={() => { setSelectedPartnerId(partner.id); setIsConsignmentTransferModalOpen(true); }}
                      className="flex-1 py-4 bg-white/[0.05] hover:bg-white text-white hover:text-black rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/5"
                    >
                      Enviar Mercadoria
                    </button>
                    <button
                      onClick={() => { setSelectedPartnerId(partner.id); setIsConsignmentSaleModalOpen(true); }}
                      className="flex-1 py-4 bg-brand-purple/20 hover:bg-brand-purple text-brand-purple hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border border-brand-purple/30"
                    >
                      Fazer Acerto
                    </button>
                  </div>
                </div>

                <div className="p-10">
                  <h4 className="text-[10px] font-black text-white/20 uppercase tracking-[0.4em] mb-8">Prateleira Atual</h4>
                  <div className="space-y-4">
                    {(!partner.shelf || partner.shelf.length === 0) ? (
                      <p className="text-[9px] uppercase tracking-widest text-white/10 text-center py-10 italic">Nenhum produto em consignação neste local</p>
                    ) : (
                      partner.shelf.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between p-5 bg-white/[0.02] border border-white/5 rounded-2xl hover:bg-white/[0.04] transition-all">
                          <div>
                            <p className="text-xs font-black text-white uppercase">{item.productName}</p>
                            <p className="text-[9px] text-white/30 uppercase tracking-widest">{item.flavor}</p>
                          </div>
                          <div className="flex items-center gap-6 text-right">
                            <div>
                              <p className="text-lg font-black text-brand-orange">{String(item.quantity).padStart(2, '0')}</p>
                              <p className="text-[8px] text-white/20 uppercase font-bold tracking-widest">Unidades</p>
                            </div>
                            <button
                              onClick={async () => {
                                const restore = window.confirm("Deseja DEVOLVER estas unidades para o ESTOQUE?\n\nClique em OK para devolver ao estoque.\nClique em CANCELAR para apenas apagar da prateleira.");
                                try {
                                  await removeFromPartnerShelf(partner.id, item.productId, item.flavor, item.quantity, restore);
                                } catch (err: any) {
                                  alert("Erro ao remover: " + err.message);
                                }
                              }}
                              className="p-2 bg-white/5 hover:bg-red-500/20 text-white/20 hover:text-red-500 rounded-xl transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="bg-white/[0.02] border border-white/5 rounded-[3rem] p-10">
            <div className="flex items-center gap-4 mb-10">
              <div className="w-10 h-10 bg-yellow-500/10 rounded-xl flex items-center justify-center border border-yellow-500/20">
                <CreditCard className="w-5 h-5 text-yellow-500" />
              </div>
              <h4 className="text-[11px] uppercase tracking-[0.4em] text-white/50 font-black">Pagamentos Pendentes (Acertos Realizados)</h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="px-6 py-6 text-left text-[9px] uppercase tracking-widest font-black text-white/20">Data do Acerto</th>
                    <th className="px-6 py-6 text-left text-[9px] uppercase tracking-widest font-black text-white/20">Parceiro</th>
                    <th className="px-6 py-6 text-left text-[9px] uppercase tracking-widest font-black text-white/20">Itens</th>
                    <th className="px-6 py-6 text-right text-[9px] uppercase tracking-widest font-black text-white/20">Valor a Receber</th>
                    <th className="px-6 py-6 text-center text-[9px] uppercase tracking-widest font-black text-white/20">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {consignmentMovements.filter(m => m.status === 'pending').length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-20 text-center text-white/10 text-[10px] uppercase tracking-widest font-black">Nenhum pagamento aguardando</td>
                    </tr>
                  ) : (
                    consignmentMovements.filter(m => m.status === 'pending').map((m) => (
                      <tr key={m.id} className="group hover:bg-white/[0.01] transition-all">
                        <td className="px-6 py-8">
                          <p className="text-xs font-black text-white">{m.date.toDate().toLocaleDateString('pt-BR')}</p>
                          <p className="text-[9px] text-white/20 uppercase tracking-widest">Previsto Dia 05</p>
                        </td>
                        <td className="px-6 py-8">
                          <span className="px-4 py-1.5 bg-brand-purple/10 border border-brand-purple/20 text-brand-purple text-[9px] font-black uppercase tracking-widest rounded-lg">
                            {m.partnerName}
                          </span>
                        </td>
                        <td className="px-6 py-8">
                          <p className="text-[10px] text-white/40 leading-relaxed uppercase">
                            {m.items?.map(i => `${String(i.quantity).padStart(2, '0')}x ${i.productName}`).join(", ")}
                          </p>
                        </td>
                        <td className="px-6 py-8 text-right">
                          <p className="text-lg font-black text-yellow-500">{formatCurrency(m.amount || 0)}</p>
                        </td>
                        <td className="px-6 py-8 text-center">
                          <button
                            onClick={async () => { if (window.confirm("Confirmar recebimento do dinheiro?")) await confirmConsignmentPayment(m.id); }}
                            className="px-6 py-3 bg-green-500 text-white text-[9px] font-black uppercase tracking-widest rounded-xl hover:bg-green-400 transition-all shadow-lg"
                          >
                            Baixar Pagamento
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "financial" && (
        <div className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white/[0.02] border border-white/5 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden backdrop-blur-md">
            <div className="relative z-10">
              <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white">Fluxo Financeiro</h3>
              <p className="text-[10px] uppercase tracking-widest text-[#8465CC] font-bold mt-2">Gestão de Despesas Extra-Operacionais e Saques</p>
            </div>
            <div className="flex flex-wrap gap-4">
              <button
                onClick={() => setIsAddingBatch(true)}
                className="bg-brand-orange text-white px-8 py-4 rounded-xl font-black uppercase tracking-widest hover:bg-brand-orange/80 transition-all flex items-center gap-3 shadow-lg"
              >
                <Package className="w-5 h-5" />
                Entrada de Estoque
              </button>
              <button
                onClick={() => {
                  setEditingMovementId(null);
                  setMovementFormData({ type: "outra_despesa", description: "", amount: 0, date: Timestamp.now(), category: "manual_expense", observation: "" });
                  setIsAddingMovement(true);
                }}
                className="bg-brand-purple text-white px-8 py-4 rounded-xl font-black uppercase tracking-widest hover:bg-brand-purple/80 transition-all flex items-center gap-3 shadow-lg"
              >
                <Plus className="w-5 h-5" />
                Novo Lançamento
              </button>
            </div>
          </div>

          <div className="bg-[#0c0c0c] border border-white/5 rounded-[3rem] overflow-hidden shadow-2xl">
            <div className="p-8 border-b border-white/5 bg-white/[0.02] flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-brand-purple/10 rounded-xl flex items-center justify-center border border-brand-purple/20">
                  <History className="w-5 h-5 text-brand-purple" />
                </div>
                <h4 className="text-[11px] uppercase tracking-[0.4em] text-white/50 font-black">Histórico de Movimentações</h4>
              </div>

              {selectedMovements.length > 0 && (
                <motion.button
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  onClick={async () => {
                    const count = selectedMovements.length;
                    if (!window.confirm(`Deseja excluir os ${count} lançamentos selecionados?`)) return;

                    const selectedItems = movements.filter(m => selectedMovements.includes(m.id));
                    const hasStock = selectedItems.some(m => m.type === 'estoque' && m.batchId);

                    let shouldDeleteBatches = false;
                    if (hasStock) {
                      shouldDeleteBatches = window.confirm("⚠️ ESTOQUES DETECTADOS NA SELEÇÃO\n\nDeseja excluir também os LOTES físicos de todos os lançamentos de estoque selecionados?\n\nOK = Excluir Lotes (Afeta o estoque)\nCANCELAR = Manter Lotes (Apaga apenas o financeiro)");
                    }

                    try {
                      for (const id of selectedMovements) {
                        const move = movements.find(m => m.id === id);
                        if (shouldDeleteBatches && move?.batchId) {
                          await deleteBatch(move.batchId);
                        }
                        await deleteMovement(id);
                      }
                      setSelectedMovements([]);
                      alert(`${count} lançamentos removidos com sucesso.`);
                    } catch (err) {
                      console.error(err);
                      alert("Erro ao processar exclusão em massa.");
                    }
                  }}
                  className="flex items-center gap-3 bg-red-500 text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-red-400 transition-all shadow-lg"
                >
                  <Trash2 className="w-4 h-4" />
                  Excluir Selecionados ({selectedMovements.length})
                </motion.button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="px-8 py-6 w-10">
                      <input
                        type="checkbox"
                        checked={selectedMovements.length === movements.length && movements.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedMovements(movements.map(m => m.id));
                          else setSelectedMovements([]);
                        }}
                        className="w-4 h-4 accent-brand-purple rounded border-white/10 bg-white/5"
                      />
                    </th>
                    <th className="px-4 py-6 text-[9px] uppercase tracking-[0.3em] font-black text-white/30">Data</th>
                    <th className="px-8 py-6 text-[9px] uppercase tracking-[0.3em] font-black text-white/30">Categoria</th>
                    <th className="px-8 py-6 text-[9px] uppercase tracking-[0.3em] font-black text-white/30">Descrição</th>
                    <th className="px-8 py-6 text-[9px] uppercase tracking-[0.3em] font-black text-white/30 text-right">Valor</th>
                    <th className="px-8 py-6 text-[9px] uppercase tracking-[0.3em] font-black text-white/30 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {movements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-8 py-20 text-center text-white/20 uppercase tracking-[0.4em] text-[10px] font-black">Nenhum lançamento registrado</td>
                    </tr>
                  ) : (
                    movements.map((move) => (
                      <tr key={move.id} className={cn(
                        "hover:bg-white/[0.02] transition-colors group",
                        selectedMovements.includes(move.id) && "bg-brand-purple/5"
                      )}>
                        <td className="px-8 py-6">
                          <input
                            type="checkbox"
                            checked={selectedMovements.includes(move.id)}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedMovements([...selectedMovements, move.id]);
                              else setSelectedMovements(selectedMovements.filter(id => id !== move.id));
                            }}
                            className="w-4 h-4 accent-brand-purple rounded border-white/10 bg-white/5"
                          />
                        </td>
                        <td className="px-4 py-6">
                          <div className="flex flex-col">
                            <span className="text-sm font-black text-white">{move.date.toDate().toLocaleDateString('pt-BR')}</span>
                            <span className="text-[9px] text-white/20 uppercase tracking-widest">{move.date.toDate().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </td>
                        <td className="px-8 py-6">
                          <div className="flex items-center gap-3">
                            {move.category === 'withdrawal' ? (
                              <ArrowDownCircle className="w-4 h-4 text-red-500" />
                            ) : move.category === 'deposit' ? (
                              <ArrowUpCircle className="w-4 h-4 text-green-500" />
                            ) : (
                              <ArrowUpCircle className="w-4 h-4 text-brand-purple" />
                            )}
                            <span className="text-[10px] uppercase tracking-widest font-black line-clamp-1 py-1 px-3 bg-white/5 rounded-full border border-white/10 group-hover:bg-white/10 transition-all">
                              {move.type.replace('_', ' ')}
                            </span>
                          </div>
                        </td>
                        <td className="px-8 py-6">
                          <span className="text-xs text-white/50">{(move.description || 'Sem descrição').replace(/^LOTE /, "LOTE:")}</span>
                          {move.observation && (
                            <p className="text-[9px] text-white/20 mt-1 italic">{move.observation.replace("R$ ", "R$")}</p>
                          )}
                        </td>
                        <td className="px-8 py-6 text-right">
                          <span className={cn(
                            "font-mono font-black text-lg",
                            move.category === 'withdrawal' ? "text-red-500" : move.category === 'deposit' ? "text-green-500" : "text-brand-purple"
                          )}>
                            {move.category === 'deposit' ? '+' : move.category === 'withdrawal' ? '-' : ''}{formatCurrency(move.amount)}
                          </span>
                        </td>
                        <td className="px-8 py-6">
                          <div className="flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => {
                                setEditingMovementId(move.id);
                                setMovementFormData({
                                  type: move.type,
                                  description: move.description,
                                  amount: move.amount,
                                  date: move.date,
                                  category: move.category,
                                  observation: move.observation || ""
                                });
                                setIsAddingMovement(true);
                              }}
                              className="p-2.5 bg-white/5 rounded-xl hover:bg-brand-purple transition-all"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={async () => {
                                if (window.confirm("Deseja realmente excluir este lançamento financeiro?")) {
                                  let shouldDeleteBatch = false;

                                  if (move.type === 'estoque' && move.batchId) {
                                    shouldDeleteBatch = window.confirm("⚠️ ESTOQUE DETECTADO\n\nDeseja excluir também o LOTE físico e as unidades deste produto?\n\nOK = Excluir Lote (Afeta o estoque)\nCANCELAR = Manter Lote (Apaga apenas o custo financeiro)");
                                  }

                                  if (shouldDeleteBatch && move.batchId) {
                                    await deleteBatch(move.batchId);
                                  }

                                  await deleteMovement(move.id);
                                  alert("Lançamento removido com sucesso.");
                                }
                              }}
                              className="p-2.5 bg-white/5 rounded-xl hover:bg-red-500 transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Manual Movement Modal */}
      <AnimatePresence>
        {isAddingMovement && (
          <div className="fixed inset-0 flex items-center justify-center p-6 z-[200]">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingMovement(false)}
              className="absolute inset-0 bg-black/90 backdrop-blur-xl"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="relative z-10 w-full max-w-xl bg-[#0a0a0a] border border-white/10 rounded-[3rem] shadow-2xl p-10 md:p-12"
            >
              <button onClick={() => setIsAddingMovement(false)} className="absolute top-8 right-8 p-3 text-white/30 hover:text-white transition-colors bg-white/5 rounded-2xl">
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4 mb-10">
                <div className="w-14 h-14 bg-brand-purple/10 rounded-2xl flex items-center justify-center border border-brand-purple/20">
                  <Receipt className="w-7 h-7 text-brand-purple" />
                </div>
                <div>
                  <h3 className="text-2xl font-black uppercase tracking-tighter">
                    {editingMovementId ? 'Editar Lançamento' : 'Novo Lançamento'}
                  </h3>
                  <p className="text-[10px] uppercase tracking-widest text-white/30 font-bold">Controle Financeiro e Retiradas</p>
                </div>
              </div>

              <div className="space-y-6 overflow-y-auto max-h-[60vh] pr-4 custom-scrollbar">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Tipo de Lançamento</label>
                    <div className="relative">
                      <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20">
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <select
                        value={movementFormData.category}
                        onChange={(e) => setMovementFormData({ ...movementFormData, category: e.target.value as any })}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-6 text-sm font-bold text-white outline-none focus:border-brand-purple transition-all appearance-none"
                      >
                        <option value="manual_expense" className="bg-black">Despesa Diversa</option>
                        <option value="withdrawal" className="bg-black">Saque / Retirada</option>
                        <option value="deposit" className="bg-black">Aporte / Entrada de Caixa</option>
                      </select>
                      <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 pointer-events-none" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between ml-4">
                      <label className="text-[9px] uppercase tracking-widest font-black text-white/30">Categoria / Nome</label>
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setIsCustomCategory(!isCustomCategory);
                          setMovementFormData({ ...movementFormData, type: "" });
                        }}
                        className="text-[9px] uppercase tracking-widest font-black text-brand-purple hover:text-brand-purple/80 transition-colors"
                      >
                        {isCustomCategory ? "Usar Filtros Padrões" : "+ Adicionar Outro"}
                      </button>
                    </div>
                    <div className="relative">
                      <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20 z-10">
                        <Landmark className="w-4 h-4" />
                      </div>
                      {isCustomCategory ? (
                        <input
                          type="text"
                          placeholder="Ex: Combustível, Papelaria..."
                          value={movementFormData.type}
                          onChange={(e) => setMovementFormData({ ...movementFormData, type: e.target.value })}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-6 text-sm font-bold text-white outline-none focus:border-brand-purple transition-all"
                        />
                      ) : (
                        <>
                          <select
                            value={movementFormData.type}
                            onChange={(e) => setMovementFormData({ ...movementFormData, type: e.target.value })}
                            className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-6 text-sm font-bold text-white outline-none focus:border-brand-purple transition-all appearance-none relative z-0"
                          >
                            <option value="" disabled className="bg-black">Selecione uma categoria...</option>
                            <option value="Marketing" className="bg-black">Marketing</option>
                            <option value="Impostos" className="bg-black">Impostos</option>
                            <option value="Gráficas" className="bg-black">Gráficas</option>
                            <option value="Telefonia" className="bg-black">Telefonia</option>
                            <option value="Estoque" className="bg-black">Estoque</option>
                            <option value="Internet" className="bg-black">Internet</option>
                            <option value="Energia" className="bg-black">Energia</option>
                            <option value="Aluguel" className="bg-black">Aluguel</option>
                            <option value="Funcionários" className="bg-black">Funcionários</option>
                            <option value="Saque" className="bg-black">Saque / Retirada</option>
                            <option value="Depósito" className="bg-black">Aporte / Dinheiro Manual</option>
                          </select>
                          <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 pointer-events-none z-10" />
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Valor (R$)</label>
                    <div className="relative">
                      <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20">
                        <Wallet className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        placeholder="0,00"
                        value={new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(movementFormData.amount)}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^\d]/g, '');
                          const numericValue = parseFloat(val) / 100 || 0;
                          setMovementFormData({ ...movementFormData, amount: numericValue });
                        }}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-6 text-sm font-mono font-black text-white outline-none focus:border-brand-purple transition-all"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Data</label>
                    <div className="relative">
                      <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20">
                        <Clock className="w-4 h-4" />
                      </div>
                      <input
                        type="date"
                        value={new Date(movementFormData.date.seconds * 1000).toISOString().split('T')[0]}
                        onChange={(e) => {
                          const [y, m, d] = e.target.value.split('-').map(Number);
                          setMovementFormData({ ...movementFormData, date: Timestamp.fromDate(new Date(y, m - 1, d)) });
                        }}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-6 text-sm font-bold text-white outline-none focus:border-brand-purple transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Descrição</label>
                  <input
                    type="text"
                    placeholder="Ex: Pagamento mensal de internet de fibra"
                    value={movementFormData.description}
                    onChange={(e) => setMovementFormData({ ...movementFormData, description: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm font-bold text-white outline-none focus:border-brand-purple transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Observação (Opcional)</label>
                  <textarea
                    rows={3}
                    placeholder="Alguma nota importante sobre esta movimentação..."
                    value={movementFormData.observation}
                    onChange={(e) => setMovementFormData({ ...movementFormData, observation: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm font-bold text-white outline-none focus:border-brand-purple transition-all resize-none"
                  />
                </div>
              </div>

              <div className="mt-10 flex gap-4">
                <button
                  onClick={() => setIsAddingMovement(false)}
                  className="flex-1 px-8 py-5 rounded-2xl bg-white/5 text-white/50 font-black uppercase tracking-widest hover:bg-white/10 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={async (e) => {
                    const btn = e.currentTarget;
                    try {
                      if (!movementFormData.type || !movementFormData.amount) {
                        alert("Por favor, preencha a Categoria/Nome e o Valor!");
                        return;
                      }

                      btn.disabled = true;
                      btn.innerText = "Processando...";

                      if (editingMovementId) {
                        await updateMovement(editingMovementId, movementFormData);
                      } else {
                        await addMovement(movementFormData);
                      }

                      setIsAddingMovement(false);
                      alert("Lançamento realizado com sucesso!");
                    } catch (err: any) {
                      console.error("Erro ao salvar movimentação:", err);
                      alert("Erro ao salvar: " + (err.message || "Erro desconhecido"));
                    } finally {
                      btn.disabled = false;
                      btn.innerText = editingMovementId ? 'Salvar Edição' : 'Confirmar Lançamento';
                    }
                  }}
                  className="flex-[2] px-8 py-5 rounded-2xl bg-brand-purple text-white font-black uppercase tracking-widest hover:bg-brand-purple/80 transition-all shadow-[0_0_40px_rgba(132,101,204,0.3)] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {editingMovementId ? 'Salvar Edição' : 'Confirmar Lançamento'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* BATCH ENTRY MODAL */}
      <AnimatePresence>
        {isAddingBatch && (
          <div className="fixed inset-0 flex items-center justify-center p-6 z-[250]">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingBatch(false)}
              className="absolute inset-0 bg-black/95 backdrop-blur-2xl"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="relative z-10 w-full max-w-xl bg-[#0a0a0a] border border-white/10 rounded-[3rem] shadow-2xl p-10 md:p-12 overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                <Package className="w-32 h-32" />
              </div>

              <button onClick={() => setIsAddingBatch(false)} className="absolute top-8 right-8 p-3 text-white/30 hover:text-white transition-colors bg-white/5 rounded-2xl z-20">
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4 mb-10 relative z-10">
                <div className="w-14 h-14 bg-brand-orange/10 rounded-2xl flex items-center justify-center border border-brand-orange/20">
                  <Package className="w-7 h-7 text-brand-orange" />
                </div>
                <div>
                  <h3 className="text-2xl font-black uppercase tracking-tighter text-white">Entrada de Estoque</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-[10px] uppercase tracking-widest text-brand-orange font-bold">Criação de LOTES & Custo Real</p>
                    <span className="text-[8px] text-white/10 px-2 py-0.5 border border-white/5 rounded-full uppercase tracking-widest">v.2.0 IA</span>
                  </div>
                </div>
              </div>

              {/* MODO IA IMPORT */}
              <div className="mb-8 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] uppercase tracking-widest font-black text-brand-orange flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                    Texto da Carga IA / WhatsApp
                  </label>
                  <span className="text-[9px] font-mono text-white/30">
                    {parseAiBatchText(aiBatchText).length} modelo(s) detectado(s)
                  </span>
                </div>

                <textarea
                  value={aiBatchText}
                  onChange={(e) => setAiBatchText(e.target.value)}
                  placeholder={`*ELFBAR GH 23.000 VALOR DE COMPRA (R$63,00)* VALOR DE VENDA 140 R$\n5x Peach Mango Watermelon.\n5x Grape Ice.\n5x Strawberry Ice.\n\n*IGNITE V400 ICE VALOR DE COMPRA (R$71,00)* VALOR DE VENDA 150 R$\n5x Sakura Grape.\n5x Watermelon.`}
                  rows={6}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-xs font-mono text-white placeholder:text-white/20 outline-none focus:border-brand-orange transition-all custom-scrollbar resize-none"
                />

                <button
                  type="button"
                  onClick={async () => {
                    const parsedGroups = parseAiBatchText(aiBatchText);
                    if (parsedGroups.length === 0) {
                      alert("Nenhum produto identificado no texto da carga. Cole o formato enviado pelo WhatsApp.");
                      return;
                    }

                    const summaryLines = parsedGroups.map(g => {
                      const totalUnits = g.flavors.reduce((acc, f) => acc + f.q, 0);
                      return `• ${g.name} (Custo: R$${g.cost} | Venda: R$${g.sell} | ${g.flavors.length} sabores | Total: ${totalUnits} un)`;
                    }).join('\n');

                    const confirmMsg = `Identificados ${parsedGroups.length} produto(s) no texto da carga:\n\n${summaryLines}\n\nDeseja carregar esses lotes no estoque e atualizar os preços de venda?`;

                    if (!window.confirm(confirmMsg)) return;

                    const newList: typeof batchItems = [];

                    for (const group of parsedGroups) {
                      const sanitizeName = (name: string) => name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
                      let product = products.find(p => sanitizeName(p.name) === sanitizeName(group.name));

                      const aiFlavors = group.flavors.map(f => f.f);

                      if (product) {
                        // O Produto EXISTE. Atualiza custos, preço de venda e adiciona novos sabores
                        const missingFlavors = aiFlavors.filter(f => !product!.flavors.some(pf => pf.trim().toLowerCase() === f.trim().toLowerCase()));
                        const updates: any = {};

                        if (group.cost > 0 && product.purchasePrice !== group.cost.toString()) {
                          updates.purchasePrice = group.cost.toString();
                        }
                        if (group.sell > 0) {
                          const formattedSell = `R$ ${group.sell},00`;
                          if (product.price !== formattedSell) {
                            updates.price = formattedSell;
                          }
                        }

                        if (missingFlavors.length > 0) {
                          updates.flavors = [...product.flavors, ...missingFlavors];
                        }

                        if (Object.keys(updates).length > 0) {
                          await updateProduct(product.id, updates);
                        }
                      } else {
                        // O Produto NÃO EXISTE. Cadastra no catálogo automaticamente
                        const { addProduct } = await import("../services/productService");
                        const newDocRef = await addProduct({
                          name: group.name,
                          brand: group.brand,
                          puffs: "A Definir",
                          battery: "A Definir",
                          description: "Produto gerado via Carga Automática IA.",
                          features: [],
                          flavors: aiFlavors,
                          price: `R$ ${group.sell},00`,
                          purchasePrice: group.cost.toString(),
                          status: "active"
                        });

                        product = {
                          id: newDocRef.id,
                          name: group.name,
                          brand: group.brand,
                          flavors: aiFlavors,
                          purchasePrice: group.sell.toString()
                        } as any;
                      }

                      // Adiciona os lotes na lista de pendentes
                      for (const flav of group.flavors) {
                        newList.push({
                          productId: product!.id,
                          productName: product!.name,
                          flavor: flav.f,
                          initialQuantity: flav.q,
                          unitPrice: group.cost,
                          totalCost: group.cost * flav.q
                        });
                      }
                    }

                    setBatchItems(prev => [...prev, ...newList]);
                    setAiBatchText("");
                    alert(`🪄 IA Medellin: ${newList.length} novos lotes carregados na lista de pendentes e catálogo atualizado!`);
                  }}
                  className="w-full bg-gradient-to-r from-brand-purple to-brand-orange text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl shadow-brand-purple/20 flex items-center justify-center gap-3 border border-white/10 cursor-pointer"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  Processar Carga IA (Medellin Original)
                </button>
              </div>

              <div className="space-y-6 relative z-10">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Produto / Modelo</label>
                    <select
                      value={batchFormData.productId}
                      onChange={(e) => {
                        const product = products.find(p => p.id === e.target.value);
                        setBatchFormData({
                          ...batchFormData,
                          productId: e.target.value,
                          productName: product?.name || "",
                          flavor: product?.flavors[0] || ""
                        });
                      }}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm font-bold text-white outline-none focus:border-brand-orange transition-all appearance-none"
                    >
                      <option value="" className="bg-black">Selecione o produto...</option>
                      {products.map(p => (
                        <option key={p.id} value={p.id} className="bg-black">{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Sabor Específico</label>
                    <select
                      value={batchFormData.flavor}
                      onChange={(e) => setBatchFormData({ ...batchFormData, flavor: e.target.value })}
                      disabled={!batchFormData.productId}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm font-bold text-white outline-none focus:border-brand-orange transition-all appearance-none disabled:opacity-20"
                    >
                      <option value="" className="bg-black">Escolha o sabor...</option>
                      {products.find(p => p.id === batchFormData.productId)?.flavors.map(f => (
                        <option key={f} value={f} className="bg-black">{f.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Qtd. Unidades</label>
                    <input
                      type="text"
                      value={String(batchFormData.initialQuantity || 0).padStart(2, '0')}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^\d]/g, '');
                        const numericValue = parseInt(val) || 0;
                        setBatchFormData({ ...batchFormData, initialQuantity: numericValue });
                      }}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm font-mono font-black text-white outline-none focus:border-brand-orange transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-black text-white/30 ml-4">Custo Unitário</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="00,00"
                        value={new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, minimumIntegerDigits: 2 }).format(batchUnitPrice)}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^\d]/g, '');
                          const numericValue = parseFloat(val) / 100 || 0;
                          setBatchUnitPrice(numericValue);
                        }}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm font-mono font-black text-white outline-none focus:border-brand-orange transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-brand-orange/5 border border-brand-orange/20 p-6 rounded-2xl text-center">
                  <p className="text-[9px] uppercase tracking-[0.2em] font-black text-brand-orange/50 mb-1">Custo Total do LOTE:</p>
                  <p className="text-2xl font-mono font-black text-brand-orange">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumIntegerDigits: 2 }).format(batchUnitPrice * (batchFormData.initialQuantity || 0))}
                  </p>
                </div>

                <button
                  onClick={(e) => {
                    if (!batchFormData.productId) return alert("Selecione um produto.");
                    if (!batchFormData.flavor) return alert("Selecione o sabor.");
                    if (batchFormData.initialQuantity <= 0) return alert("A quantidade deve ser maior que 0.");

                    const calculatedTotalCost = batchUnitPrice * batchFormData.initialQuantity;
                    setBatchItems([...batchItems, {
                      ...batchFormData,
                      totalCost: calculatedTotalCost,
                      unitPrice: batchUnitPrice
                    }]);

                    // Reset fields except product
                    setBatchFormData({ ...batchFormData, flavor: "", initialQuantity: 1, totalCost: 0 });
                  }}
                  className="w-full bg-white/5 border border-brand-orange/20 text-brand-orange py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-brand-orange/10 transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="w-5 h-5" />
                  Adicionar à Lista ({batchItems.length})
                </button>

                {batchItems.length > 0 && (
                  <div className="mt-8 border-t border-white/10 pt-6">
                    <h4 className="text-[10px] uppercase tracking-[0.2em] font-black text-white/50 mb-4">Lotes Pendentes:</h4>
                    <div className="space-y-3 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar">
                      {batchItems.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-white/5 p-3 rounded-xl border border-white/5">
                          <div>
                            <p className="text-[11px] font-black uppercase text-white/90">{item.productName}</p>
                            <p className="text-[9px] text-brand-orange uppercase font-bold tracking-widest">{item.flavor} <span className="text-white/30 ml-2">{item.initialQuantity}x {formatCurrency(item.unitPrice)}</span></p>
                          </div>
                          <button
                            onClick={() => setBatchItems(batchItems.filter((_, i) => i !== idx))}
                            className="p-2 hover:bg-red-500/10 text-white/30 hover:text-red-500 rounded-lg transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 bg-brand-orange/5 border border-brand-orange/20 p-4 rounded-2xl flex justify-between items-center mb-6">
                      <span className="text-[9px] uppercase tracking-[0.2em] font-black text-brand-orange/70">Subtotal:</span>
                      <span className="text-xl font-mono font-black text-brand-orange">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumIntegerDigits: 2 }).format(batchItems.reduce((acc, curr) => acc + curr.totalCost, 0))}
                      </span>
                    </div>

                    <button
                      onClick={async (e) => {
                        const btn = e.currentTarget;
                        try {
                          btn.disabled = true;
                          btn.innerText = "Processando Todos...";

                          for (const item of batchItems) {
                            const batchRef = await addBatch({
                              productId: item.productId,
                              productName: item.productName,
                              flavor: item.flavor,
                              initialQuantity: item.initialQuantity,
                              totalCost: item.totalCost
                            });

                            await addMovement({
                              type: "estoque",
                              description: `LOTE:${item.productName} (${item.flavor.toUpperCase()})`,
                              amount: item.totalCost,
                              date: Timestamp.now(),
                              category: "manual_expense",
                              batchId: batchRef.id,
                              observation: `Entrada: ${item.initialQuantity.toString().padStart(2, '0')} Unidades - Custo Unitário: ${formatCurrency(item.unitPrice)}`
                            });
                          }

                          // 📈 Incrementa a Relação Geral de Produtos (Pods) com o total de itens novos
                          const totalNewPods = batchItems.reduce((sum, item) => sum + item.initialQuantity, 0);
                          await incrementGeneralProducts(totalNewPods);

                          setIsAddingBatch(false);
                          setBatchItems([]);
                          setBatchFormData({ productId: "", productName: "", flavor: "", initialQuantity: 1, totalCost: 0 });
                          setBatchUnitPrice(0);
                          alert(`Sucesso! ${batchItems.length} lotes foram cadastrados e atualizados no estoque e financeiro!`);
                        } catch (err) {
                          console.error(err);
                          alert("Erro ao cadastrar lotes em massa.");
                        } finally {
                          btn.disabled = false;
                          btn.innerText = "Confirmar Todos os Lotes";
                        }
                      }}
                      className="w-full bg-brand-orange text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-brand-orange/80 transition-all shadow-xl shadow-brand-orange/20"
                    >
                      Confirmar Todos os Lotes ({batchItems.length})
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {selectedOrder && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedOrder(null)}
              className="fixed inset-0 bg-black/90 backdrop-blur-2xl z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="fixed inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-2xl md:max-h-[90vh] bg-[#080808] border border-white/10 rounded-[3rem] z-[110] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="p-10 border-b border-white/5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-1">Detalhes do Pedido</p>
                  <h2 className="text-3xl font-black tracking-widest text-brand-orange">{selectedOrder.orderId}</h2>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-end gap-2">
                    <span className={cn(
                      "text-[9px] uppercase tracking-widest font-black px-4 py-2 rounded-full border",
                      selectedOrder.status === 'confirmed'
                        ? "bg-green-500/10 text-green-500 border-green-500/20"
                        : "bg-brand-orange/10 text-brand-orange border-brand-orange/20"
                    )}>
                      {selectedOrder.status === 'confirmed' ? 'Confirmado' : 'Aguardando Pagamento'}
                    </span>
                    {selectedOrder.paymentMethod && (
                      <span className="text-[8px] uppercase tracking-[0.2em] font-black px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-white/40">
                        {selectedOrder.paymentMethod === 'pix' ? '💠 PIX' : '🔗 LINK DE PAGAMENTO'}
                        {selectedOrder.installments && selectedOrder.installments > 1 && ` (${selectedOrder.installments}x)`}
                      </span>
                    )}
                  </div>
                  <button onClick={() => setSelectedOrder(null)} className="p-3 hover:bg-white/5 rounded-2xl transition-all">
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-10 space-y-8">
                {/* Client Info */}
                <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[1.5rem]">
                  <p className="text-[9px] uppercase tracking-[0.4em] text-white/30 mb-6">👤 Informações do Cliente</p>
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-[9px] text-white/30 uppercase tracking-widest mb-1">Nome Completo</p>
                      <p className="font-black text-white">{selectedOrder.clientInfo.fullName}</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-white/30 uppercase tracking-widest mb-1">WhatsApp/Contato</p>
                      <p className="font-black text-brand-orange">{formatPhone(selectedOrder.clientInfo.phone || '')}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[9px] text-white/30 uppercase tracking-widest mb-1">Endereço</p>
                      <p className="font-black text-white">{selectedOrder.clientInfo.address}, {selectedOrder.clientInfo.number}</p>
                      <p className="text-white/50 text-xs mt-1">CEP: {selectedOrder.clientInfo.cep}</p>
                    </div>
                    {selectedOrder.clientInfo.observations && (
                      <div className="col-span-2 bg-brand-orange/5 border border-brand-orange/10 p-5 rounded-2xl">
                        <p className="text-[9px] text-brand-orange uppercase tracking-widest mb-2 font-black">📝 Observações do Cliente</p>
                        <p className="text-sm italic text-white/80">"{selectedOrder.clientInfo.observations}"</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Purchase History */}
                <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[1.5rem]">
                  <p className="text-[9px] uppercase tracking-[0.4em] text-white/30 mb-6">🕒 Histórico de Compras ({orders.filter(o => o.clientInfo.phone === selectedOrder.clientInfo.phone && o.id !== selectedOrder.id).length})</p>
                  <div className="space-y-3">
                    {orders
                      .filter(o => o.clientInfo.phone === selectedOrder.clientInfo.phone && o.id !== selectedOrder.id)
                      .slice(0, 3)
                      .map((o, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-[10px] text-brand-orange font-black">{o.orderId}</span>
                            <span className="text-[8px] text-white/20">{o.timestamp?.toDate().toLocaleDateString('pt-BR')}</span>
                          </div>
                          <span className={cn(
                            "text-[7px] uppercase font-black px-2 py-0.5 rounded-full border",
                            o.status === "confirmed" ? "bg-green-500/10 text-green-500 border-green-500/20" : "bg-white/5 text-white/20 border-white/10"
                          )}>
                            {o.status === "confirmed" ? "Sucesso" : "Pendente"}
                          </span>
                        </div>
                      ))}
                    {orders.filter(o => o.clientInfo.phone === selectedOrder.clientInfo.phone && o.id !== selectedOrder.id).length === 0 && (
                      <p className="text-[10px] text-white/20 italic">Primeira compra deste número de WhatsApp.</p>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[1.5rem]">
                  <p className="text-[9px] uppercase tracking-[0.4em] text-white/30 mb-6">📦 Itens do Pedido</p>
                  <div className="space-y-4">
                    {selectedOrder.items.map((item, i) => (
                      <div key={i} className="flex items-center gap-4 bg-white/[0.02] border border-white/5 p-5 rounded-xl group/item relative">
                        {/* Botão de Excluir Item Individual */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteItemFromOrder(selectedOrder.id, i);
                          }}
                          className="absolute -right-2 -top-2 w-7 h-7 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover/item:opacity-100 transition-all hover:scale-110 shadow-lg z-10"
                          title="Excluir este item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <Package className="w-5 h-5 text-brand-orange flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-black uppercase tracking-widest truncate">{item.productName} <span className="text-brand-orange ml-2">({String(item.quantity || 1).padStart(2, '0')}x)</span></p>
                          <div className="flex items-center gap-3 mt-1">
                            <p className="text-brand-orange text-[10px] tracking-widest">{item.flavor.toUpperCase()}</p>

                            {/* Botão de Trocar Sabor */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleChangeFlavor(selectedOrder.id, i);
                              }}
                              className="p-1 hover:bg-white/10 rounded-md transition-all text-white/20 hover:text-white"
                              title="Trocar Sabor"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>

                            {item.batchCode && (
                              <span className="text-[8px] bg-white/10 px-2 py-0.5 rounded text-white/40 font-mono border border-white/5">
                                LOTE: {item.batchCode}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          {(() => {
                            const isLoss = selectedOrder.tipo === 'perda' || item.price.includes('PERDA');
                            const lossCost = (item.unitCost || 0) * (item.quantity || 1);
                            return isLoss ? (
                              <>
                                <p className="text-red-400 font-mono font-black">
                                  -{formatCurrency(lossCost)}
                                </p>
                                <p className="text-[9px] text-red-400/60 font-mono font-bold leading-none mt-1">
                                  Custo das Perdas/Defeitos
                                </p>
                              </>
                            ) : (
                              <p className="text-white font-mono font-black">
                                {formatCurrency(parsePrice(item.price) * (item.quantity || 1))}
                              </p>
                            );
                          })()}
                          {item.unitProfit !== undefined && (() => {
                            const isLoss = selectedOrder.tipo === 'perda' || item.price.includes('PERDA');
                            const totalProfit = item.unitProfit * (item.quantity || 1);
                            if (isLoss) return null;
                            return (
                              <p className={cn(
                                "text-[9px] font-mono font-bold leading-none mt-1",
                                totalProfit >= 0 ? "text-green-400" : "text-red-400"
                              )}>
                                Lucro: {totalProfit >= 0 ? '+' : ''}{formatCurrency(totalProfit)}
                              </p>
                            );
                          })()}
                        </div>
                      </div>
                    ))}
                    <div className="h-px w-full bg-white/5 my-4" />
                    <div className="flex justify-between items-center px-5">
                      <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/50">
                        {(() => {
                          const isManual = selectedOrder.clientInfo?.isManualOrder;
                          const isPickup = selectedOrder.deliveryType === 'pickup' ||
                            (selectedOrder.shippingDiscount !== undefined && selectedOrder.shippingDiscount >= 20) ||
                            selectedOrder.couponCode === 'RETIRADA' ||
                            selectedOrder.clientInfo?.observations?.toUpperCase().includes('RETIRADA');

                          return selectedOrder.tipo === 'perda'
                            ? 'Custo Total das Perdas/Defeitos'
                            : ((isPickup || isManual) ? 'Total Final (Itens)' : 'Total Final (Itens + Frete)');
                        })()}
                      </span>
                      <span className={cn(
                        "text-2xl font-mono font-black",
                        selectedOrder.tipo === 'perda' ? "text-red-400" : "text-white"
                      )}>
                        {selectedOrder.tipo === 'perda' ? '-' : ''}
                        {formatCurrency(
                          (() => {
                            const isManual = selectedOrder.clientInfo?.isManualOrder;
                            const isPickup = selectedOrder.deliveryType === 'pickup' ||
                              (selectedOrder.shippingDiscount !== undefined && selectedOrder.shippingDiscount >= 20) ||
                              selectedOrder.couponCode === 'RETIRADA' ||
                              selectedOrder.clientInfo?.observations?.toUpperCase().includes('RETIRADA');

                            if (selectedOrder.tipo === 'perda') {
                              return selectedOrder.items.reduce((sum, i) => sum + ((i.unitCost || 0) * (i.quantity || 1)), 0);
                            }

                            const itemsTotalRaw = selectedOrder.items.reduce((sum, i) => sum + (parsePrice(i.price) * (i.quantity || 1)), 0);
                            const itemsTotal = Math.max(0, itemsTotalRaw - (selectedOrder.productDiscount || 0));
                            const shippingVal = (isPickup || isManual) ? 0 : 20;

                            return itemsTotal + shippingVal;
                          })()
                        )}
                      </span>
                    </div>

                    {/* Show discount explicitly if exists */}
                    {selectedOrder.productDiscount > 0 && (
                      <div className="flex justify-between items-center px-5 mt-2">
                        <span className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-orange/60">
                          Desconto Aplicado:
                        </span>
                        <span className="text-sm font-mono font-black text-brand-orange">
                          -{formatCurrency(selectedOrder.productDiscount)}
                        </span>
                      </div>
                    )}

                    {/* 📦 MATERIAIS OPERACIONAIS UTILIZADOS */}
                    {selectedOrder.status === 'confirmed' && (
                      <div className="mt-8 pt-6 border-t border-white/5 space-y-4 px-5">
                        <div className="flex items-center justify-between mb-4">
                          <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 font-black">📦 Logística de Materiais</p>
                          <span className="text-[8px] uppercase tracking-widest text-white/10 font-bold">Estoque atualizado em tempo real</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="bg-white/[0.03] border border-white/5 p-5 rounded-2xl flex items-center justify-between group">
                            <div className="flex items-center gap-3">
                              <ShoppingBag className="w-5 h-5 text-brand-orange" />
                              <span className="text-[10px] uppercase tracking-widest font-bold text-white/60">Sacolas</span>
                            </div>
                            <div className="flex items-center gap-4">
                              <button
                                onClick={() => handleUpdateOrderMaterials(selectedOrder, 'bags', -1)}
                                className="w-8 h-8 bg-white/5 rounded-xl flex items-center justify-center hover:bg-white/10 text-white/40 hover:text-white transition-all active:scale-90"
                              >-</button>
                              <span className="text-md font-mono font-black text-white min-w-[20px] text-center">{selectedOrder.bagsUsed || 0}</span>
                              <button
                                onClick={() => handleUpdateOrderMaterials(selectedOrder, 'bags', 1)}
                                className="w-8 h-8 bg-white/5 rounded-xl flex items-center justify-center hover:bg-brand-orange text-white/40 hover:text-white transition-all active:scale-90"
                              >+</button>
                            </div>
                          </div>
                          <div className="bg-white/[0.03] border border-white/5 p-5 rounded-2xl flex items-center justify-between group">
                            <div className="flex items-center gap-3">
                              <Sparkles className="w-5 h-5 text-brand-orange" />
                              <span className="text-[10px] uppercase tracking-widest font-bold text-white/60">Adesivos</span>
                            </div>
                            <div className="flex items-center gap-4">
                              <button
                                onClick={() => handleUpdateOrderMaterials(selectedOrder, 'stickers', -1)}
                                className="w-8 h-8 bg-white/5 rounded-xl flex items-center justify-center hover:bg-white/10 text-white/40 hover:text-white transition-all active:scale-90"
                              >-</button>
                              <span className="text-md font-mono font-black text-white min-w-[20px] text-center">{selectedOrder.stickersUsed || 0}</span>
                              <button
                                onClick={() => handleUpdateOrderMaterials(selectedOrder, 'stickers', 1)}
                                className="w-8 h-8 bg-white/5 rounded-xl flex items-center justify-center hover:bg-brand-orange text-white/40 hover:text-white transition-all active:scale-90"
                              >+</button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Timestamps */}
                <div className="flex flex-col gap-2 text-[10px] text-white/20 uppercase tracking-widest">
                  <p>Pedido criado: {selectedOrder.timestamp?.toDate().toLocaleString('pt-BR')}</p>
                  {selectedOrder.confirmedAt && <p className="text-green-500">Confirmado em: {selectedOrder.confirmedAt.toDate().toLocaleString('pt-BR')}</p>}
                </div>
              </div>

              {selectedOrder.status !== 'confirmed' && (
                <div className="p-10 border-t border-white/5 flex gap-4">
                  <button
                    onClick={() => { handleConfirmOrder(selectedOrder); setSelectedOrder(null); }}
                    className="flex-1 flex items-center justify-center gap-3 bg-green-500 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-green-400 transition-all shadow-[0_0_30px_rgba(34,197,94,0.2)]"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    Confirmar Pagamento
                  </button>
                  <button
                    onClick={() => handleDeleteOrder(selectedOrder!.id)}
                    className="px-6 flex items-center justify-center gap-3 bg-white/5 border border-white/10 text-white/40 hover:bg-red-500 hover:text-white py-5 rounded-2xl font-black uppercase tracking-widest transition-all"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              )}

              {selectedOrder.status === 'confirmed' && (
                <div className="p-10 border-t border-white/5">
                  <button
                    onClick={() => handleDeleteOrder(selectedOrder!.id)}
                    className="w-full flex items-center justify-center gap-3 bg-white/5 border border-white/10 text-white/40 hover:bg-red-500 hover:text-white py-5 rounded-2xl font-black uppercase tracking-widest transition-all"
                  >
                    <Trash2 className="w-5 h-5" />
                    Excluir Registro de Volume de Vendas
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Customer Loyalty/Profile Modal */}
      <AnimatePresence>
        {selectedCustomerProfile && (() => {
          const cp = selectedCustomerProfile;
          const cpOrders = orders.filter(o => o.clientInfo.phone === cp.phone && cp.phone);
          const confirmedOrders = cpOrders.filter(o => o.status === 'confirmed');
          const loyaltyPoints = Math.max(0, cp.loyaltyPoints || 0);
          const loyaltyProgress = loyaltyPoints % 10;
          return (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedCustomerProfile(null)}
                className="fixed inset-0 bg-black/90 backdrop-blur-2xl z-[100]"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 30 }}
                className="fixed inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-2xl bg-[#080808] border border-white/10 rounded-[3rem] z-[110] shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="p-10 border-b border-white/5 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-1">Cartão Fidelidade</p>
                    <h2 className="text-3xl font-black tracking-tighter text-white uppercase">{cp.name}</h2>
                    {cp.phone && <p className="text-white/30 text-xs font-mono mt-1">{formatPhone(cp.phone)}</p>}
                  </div>
                  <button onClick={() => setSelectedCustomerProfile(null)} className="p-3 hover:bg-white/5 rounded-2xl transition-all">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-10 space-y-8">
                  {/* Loyalty Card */}
                  <div className="p-8 rounded-[2rem] bg-gradient-to-br from-brand-orange/20 to-brand-purple/20 border border-white/10 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                      <Star className="w-24 h-24 text-white rotate-12" />
                    </div>
                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-brand-orange flex items-center justify-center">
                            <Star className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black uppercase tracking-widest text-white">Cartão Fidelidade</h4>
                            <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Medellin Real Exclusive</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <button
                            onClick={async () => {
                              const newAmount = window.prompt("Digite o NOVO SALDO TOTAL de tokens para este cliente:", String(loyaltyPoints));
                              if (newAmount !== null) {
                                const points = parseInt(newAmount);
                                if (!isNaN(points)) {
                                  await updateCustomer(cp.id, { loyaltyPoints: points });
                                  alert("Saldo atualizado com sucesso!");
                                  // Update the local state of selectedCustomerProfile if needed, 
                                  // but subscribeToCustomers will handle it reactively.
                                }
                              }
                            }}
                            className="group flex flex-col items-end hover:scale-105 transition-transform"
                            title="Clique para editar saldo manualmente"
                          >
                            <div className="flex items-baseline">
                              <span className="text-4xl font-black text-brand-orange">{String(loyaltyPoints).padStart(2, '0')}</span>
                              <span className="text-xs text-white/20 font-bold ml-1">/ 10</span>
                            </div>
                            <span className="text-[7px] uppercase tracking-widest text-white/20 group-hover:text-brand-orange transition-colors font-black">Editar Saldo</span>
                          </button>
                        </div>
                      </div>
                      <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden mb-4">
                        <div
                          className="h-full bg-gradient-to-r from-brand-orange to-brand-purple rounded-full transition-all duration-700"
                          style={{ width: `${(loyaltyProgress / 10) * 100}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-white/50 uppercase tracking-[0.2em] font-medium">
                        {loyaltyProgress >= 10
                          ? '🎉 Próxima unidade POR NOSSA CONTA!'
                          : `Faltam ${String(10 - loyaltyProgress).padStart(2, '0')} compra(s) para o PRÓXIMO resgate.`}
                      </p>
                      <div className="mt-4 grid grid-cols-3 gap-4 text-center">
                        <div className="bg-white/5 rounded-2xl p-4">
                          <p className="text-[8px] uppercase tracking-widest text-white/30 mb-1">Total Tokens</p>
                          <p className="font-black text-brand-orange text-xl">{String(loyaltyPoints).padStart(2, '0')}</p>
                        </div>
                        <div className="bg-white/5 rounded-2xl p-4">
                          <p className="text-[8px] uppercase tracking-widest text-white/30 mb-1">Pedidos Realizados</p>
                          <p className="font-black text-green-400 text-xl">{confirmedOrders.length}</p>
                        </div>
                        <div className="bg-white/5 rounded-2xl p-4">
                          <p className="text-[8px] uppercase tracking-widest text-white/30 mb-1">Pedidos Pendentes</p>
                          <p className="font-black text-brand-orange text-xl">{cpOrders.length - confirmedOrders.length}</p>
                        </div>
                      </div>
                      <div className="mt-6 flex gap-4">
                        <button
                          onClick={() => setIsTokenImporterOpen(true)}
                          className="flex-1 py-4 bg-brand-orange/10 border border-brand-orange/30 rounded-2xl text-[10px] uppercase font-black tracking-widest text-brand-orange hover:bg-brand-orange hover:text-white transition-all flex items-center justify-center gap-3"
                        >
                          <Star className="w-4 h-4" />
                          Doar Tokens via Lista
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Purchase History */}
                  <div className="bg-white/[0.02] border border-white/5 p-8 rounded-[1.5rem]">
                    <p className="text-[9px] uppercase tracking-[0.4em] text-white/30 mb-6">🕒 Histórico de Compras ({cpOrders.length})</p>
                    <div className="space-y-4">
                      {cpOrders.map((o, idx) => (
                        <div key={idx} className="bg-white/[0.02] border border-white/5 p-5 rounded-2xl">
                          <div className="flex items-center justify-between mb-3">
                            <span className="font-mono text-[11px] text-brand-orange font-black">{o.orderId}</span>
                            <span className={cn(
                              "text-[8px] uppercase font-black px-3 py-1 rounded-full border",
                              o.status === 'confirmed'
                                ? 'bg-green-500/10 text-green-500 border-green-500/20'
                                : 'bg-brand-orange/10 text-brand-orange border-brand-orange/20'
                            )}>
                              {o.status === 'confirmed' ? 'Confirmado' : 'Pendente'}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {o.items.map((item, i) => (
                              <div key={i} className="flex items-center gap-2 text-xs">
                                <Package className="w-3 h-3 text-brand-orange flex-shrink-0" />
                                <span className="text-white/60 font-medium">{item.productName}</span>
                                <span className="text-white/30">•</span>
                                <span className="text-white/40">{item.flavor}</span>
                                <span className="ml-auto text-green-400 font-mono font-black">{item.price}</span>
                              </div>
                            ))}
                          </div>
                          <p className="text-[8px] text-white/20 mt-3 font-mono">{o.timestamp?.toDate().toLocaleString('pt-BR')}</p>
                        </div>
                      ))}
                      {cpOrders.length === 0 && (
                        <p className="text-[10px] text-white/20 italic text-center py-8">Nenhum pedido encontrado para este número.</p>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            </>
          );
        })()}
      </AnimatePresence>

      <AnimatePresence>
        {isAdding && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={resetForm}
              className="fixed inset-0 bg-black/95 backdrop-blur-2xl z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="fixed inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-3xl md:max-h-[90vh] bg-[#080808] border border-white/10 rounded-[3rem] z-[110] shadow-[0_0_100px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden"
            >
              <div className="p-10 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
                <div>
                  <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tightest">
                    {editingId ? "Atualizar " : "Novo "}
                    {activeTab === "products" ? "Item" : activeTab === "customers" ? "Membro" : activeTab === "requests" ? "Solicitante" : activeTab === "banners" ? "Banner" : "Criador"}
                  </h2>
                  <p className="text-[9px] uppercase tracking-[0.4em] text-white/30 font-bold mt-1">Gerenciamento Medellin Premium</p>
                </div>
                <button onClick={resetForm} className="p-3 hover:bg-white/5 rounded-2xl transition-all group">
                  <X className="w-6 h-6 group-hover:rotate-90 transition-transform duration-500" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-10 space-y-10 custom-scrollbar">
                {activeTab === "products" ? (
                  <div className="space-y-10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Modelo</label>
                        <input
                          type="text"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all placeholder:text-white/10"
                          placeholder="Ex: IGNITE V80"
                        />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Marca</label>
                        <input
                          type="text"
                          value={formData.brand}
                          onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                          className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all placeholder:text-white/10"
                          placeholder="Ex: IGNITE"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2" translate="no">Puffs</label>
                        <input
                          type="text"
                          value={formData.puffs}
                          onChange={(e) => setFormData({ ...formData, puffs: e.target.value })}
                          className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all placeholder:text-white/10"
                        />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Bateria</label>
                        <input
                          type="text"
                          value={formData.battery}
                          onChange={(e) => setFormData({ ...formData, battery: e.target.value })}
                          className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all placeholder:text-white/10"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Descrição Curatorial</label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all min-h-[120px] resize-none italic font-light"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Valor Premium</label>
                        <div className="flex items-center bg-white/[0.02] border border-white/10 rounded-2xl focus-within:border-brand-orange transition-all">
                          <span className="pl-6 text-brand-orange font-black text-lg select-none" aria-hidden="true">R$</span>
                          <input
                            type="text"
                            value={formData.price?.replace(/^R\$\s*/, '') || ''}
                            onChange={(e) => {
                              const rawValue = e.target.value.replace(/[^0-9.,]/g, '');
                              setFormData({ ...formData, price: `R$ ${rawValue}` });
                            }}
                            className="flex-1 bg-transparent px-2 py-4 pr-6 focus:outline-none text-brand-orange font-bold text-lg"
                            placeholder="0,00"
                          />
                        </div>
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Imagem do Produto</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              const img = new Image();
                              img.onload = () => {
                                const canvas = document.createElement('canvas');
                                const maxWidth = 500; // Aggressive compression for Firestore storage
                                let { width, height } = img;
                                if (width > maxWidth) {
                                  height = (height * maxWidth) / width;
                                  width = maxWidth;
                                }
                                canvas.width = width;
                                canvas.height = height;
                                const ctx = canvas.getContext('2d');
                                if (ctx) {
                                  ctx.drawImage(img, 0, 0, width, height);
                                  const dataUrl = canvas.toDataURL('image/jpeg', 0.5); // Low quality to save space
                                  setFormData({ ...formData, imageUrl: dataUrl });
                                }
                              };
                              img.src = ev.target?.result as string;
                            };
                            reader.readAsDataURL(file);
                          }}
                          className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[10px] file:uppercase file:tracking-widest file:font-black file:bg-brand-orange file:text-white hover:file:bg-brand-orange/80 cursor-pointer text-sm text-white/50"
                        />
                        {formData.imageUrl && (
                          <div className="mt-4 relative rounded-xl overflow-hidden border border-white/10 h-32 w-full flex items-center justify-center bg-white/5">
                            <img src={formData.imageUrl} alt="Product Preview" className="h-full object-contain p-2" />
                            <button
                              onClick={() => setFormData({ ...formData, imageUrl: "" })}
                              className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-lg text-white/40 hover:text-red-500 transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between ml-2">
                        <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30">Curadoria de Sabores</label>
                        <div className="flex items-center gap-2 px-3 py-1 bg-brand-orange/5 border border-brand-orange/20 rounded-full">
                          <LockIcon className="w-3 h-3 text-brand-orange" />
                          <span className="text-[7px] uppercase tracking-widest font-black text-brand-orange">Estoque Gerenciado via Financeiro</span>
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <input
                          type="text"
                          value={newFlavor}
                          onChange={(e) => setNewFlavor(e.target.value)}
                          className="flex-1 bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all placeholder:text-white/10"
                          placeholder="Novo Sabor (Ex: Watermelon Ice)"
                        />
                        <button
                          onClick={() => {
                            if (newFlavor) {
                              setFormData({
                                ...formData,
                                flavors: [...formData.flavors, newFlavor],
                                flavorStock: { ...formData.flavorStock, [newFlavor]: 0 }
                              });
                            }
                            setNewFlavor("");
                            setNewFlavorStock(0);
                          }}
                          className="bg-white/5 px-6 rounded-2xl hover:bg-brand-orange transition-all duration-500 flex items-center gap-2 group"
                        >
                          <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform" />
                          <span className="text-[9px] uppercase font-black tracking-widest hidden sm:inline">Adicionar</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        {formData.flavors.map((flavor, i) => (
                          <div key={i} className="flex flex-col gap-3 bg-white/[0.02] border border-white/5 p-4 rounded-2xl group/item">
                            <div className="flex items-center gap-3">
                              <div className="flex-1 min-w-0">
                                <p className="text-[10px] font-black uppercase tracking-widest truncate">{flavor}</p>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="flex items-center bg-white/5 rounded-xl px-3 py-1.5 border border-white/5">
                                  <span className="text-[7px] uppercase tracking-widest text-white/20 mr-2">Estoque Real</span>
                                  <span className="text-[10px] font-mono font-black text-brand-orange">
                                    {formData.flavorStock?.[flavor] || 0}
                                  </span>
                                </div>
                                <button
                                  onClick={() => {
                                    const currentName = flavor;
                                    const newName = window.prompt("Digite o novo nome para este sabor (com emojis):", currentName);

                                    if (newName && newName !== currentName) {
                                      const newFlavors = [...formData.flavors];
                                      newFlavors[i] = newName;

                                      const newStock = { ...formData.flavorStock };
                                      const currentStockValue = newStock[currentName] || 0;
                                      delete newStock[currentName];
                                      newStock[newName] = currentStockValue;

                                      const newImages = { ...formData.flavorImages };
                                      if (newImages[currentName]) {
                                        newImages[newName] = newImages[currentName];
                                        delete newImages[currentName];
                                      }

                                      setFormData({ ...formData, flavors: newFlavors, flavorStock: newStock, flavorImages: newImages });
                                    }
                                  }}
                                  className="text-white/10 hover:text-brand-orange transition-colors"
                                  title="Renomear Sabor"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    const newFlavors = formData.flavors.filter((_, idx) => idx !== i);
                                    const newStock = { ...formData.flavorStock };
                                    delete newStock[flavor];
                                    const newImages = { ...formData.flavorImages };
                                    delete newImages[flavor];
                                    setFormData({ ...formData, flavors: newFlavors, flavorStock: newStock, flavorImages: newImages });
                                  }}
                                  className="text-white/10 hover:text-red-500 transition-colors"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Image Upload for Flavor */}
                            <div className="flex items-center gap-4 pt-2 border-t border-white/5">
                              <div className="relative group/img cursor-pointer">
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    const reader = new FileReader();
                                    reader.onload = (ev) => {
                                      const img = new Image();
                                      img.onload = () => {
                                        const canvas = document.createElement('canvas');
                                        const maxWidth = 300;
                                        let { width, height } = img;
                                        if (width > maxWidth) {
                                          height = (height * maxWidth) / width;
                                          width = maxWidth;
                                        }
                                        canvas.width = width;
                                        canvas.height = height;
                                        const ctx = canvas.getContext('2d');
                                        if (ctx) {
                                          ctx.drawImage(img, 0, 0, width, height);
                                          const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
                                          setFormData({
                                            ...formData,
                                            flavorImages: {
                                              ...formData.flavorImages,
                                              [flavor]: dataUrl
                                            }
                                          });
                                        }
                                      };
                                      img.src = ev.target?.result as string;
                                    };
                                    reader.readAsDataURL(file);
                                  }}
                                />
                                {formData.flavorImages?.[flavor] ? (
                                  <div className="w-12 h-12 rounded-lg overflow-hidden border border-white/10 bg-white/5">
                                    <img src={formData.flavorImages[flavor]} className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity">
                                      <Camera className="w-4 h-4 text-white" />
                                    </div>
                                  </div>
                                ) : (
                                  <div className="w-12 h-12 rounded-lg border border-dashed border-white/20 bg-white/[0.02] flex items-center justify-center group-hover/img:border-brand-orange transition-colors">
                                    <Camera className="w-5 h-5 text-white/10 group-hover/img:text-brand-orange" />
                                  </div>
                                )}
                              </div>
                              <div className="flex-1">
                                <p className="text-[8px] uppercase tracking-widest text-white/20 font-black mb-1">Imagem do Sabor</p>
                                <p className="text-[7px] text-white/10 uppercase tracking-tighter">Clique no ícone para {(formData.flavorImages?.[flavor]) ? 'alterar' : 'subir'}</p>
                              </div>
                              {formData.flavorImages?.[flavor] && (
                                <button
                                  onClick={() => {
                                    const newImages = { ...formData.flavorImages };
                                    delete newImages[flavor];
                                    setFormData({ ...formData, flavorImages: newImages });
                                  }}
                                  className="p-2 bg-red-500/10 text-red-500 rounded-lg border border-red-500/20 hover:bg-red-500 hover:text-white transition-all"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (activeTab === "customers" || activeTab === "requests") ? (
                  <div className="space-y-12">
                    {/* Header specific for member modal */}
                    <div className="mb-4">
                      <h2 className="text-5xl font-black uppercase tracking-tighter leading-[0.8] mb-2">Novo Membro</h2>
                      <p className="text-[10px] uppercase tracking-[0.5em] text-white/20 font-black">Gerenciamento Medellin Premium</p>
                    </div>

                    <div className="space-y-3">
                      <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Identidade do Membro</label>
                      <input
                        type="text"
                        placeholder="Nome completo do cliente"
                        value={customerFormData.name}
                        onChange={(e) => setCustomerFormData({ ...customerFormData, name: e.target.value })}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all text-xl font-black"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Username (Único)</label>
                        <input
                          type="text"
                          placeholder="ex: joao.silva"
                          value={customerFormData.username}
                          onChange={(e) => setCustomerFormData({ ...customerFormData, username: e.target.value })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all font-bold text-brand-orange"
                        />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-brand-purple/50 ml-4">@ do Instagram</label>
                        <input
                          type="text"
                          placeholder="@seu.instagram"
                          value={customerFormData.instagram}
                          onChange={(e) => setCustomerFormData({ ...customerFormData, instagram: e.target.value })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all font-bold text-brand-purple"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">WhatsApp / Contato</label>
                        <input
                          type="tel"
                          placeholder="(00) 00000-0000"
                          value={customerFormData.phone}
                          onChange={(e) => setCustomerFormData({ ...customerFormData, phone: e.target.value })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all font-bold"
                        />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">E-mail (Opcional)</label>
                        <input
                          type="email"
                          placeholder="exemplo@email.com"
                          value={customerFormData.email}
                          onChange={(e) => setCustomerFormData({ ...customerFormData, email: e.target.value })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3 relative group">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Configuração de Status</label>
                        <select
                          value={customerFormData.status}
                          onChange={(e) => setCustomerFormData({ ...customerFormData, status: e.target.value as any })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all text-white appearance-none font-black uppercase tracking-widest text-xs"
                        >
                          <option value="active" className="bg-[#080808]">Membro Ativo</option>
                          <option value="inactive" className="bg-[#080808]">Inativo</option>
                          <option value="pending" className="bg-[#080808]">Em Análise</option>
                          <option value="rejected" className="bg-[#080808]">Recusado</option>
                          <option value="blocked" className="bg-[#080808]">Bloqueado</option>
                        </select>
                        <ChevronDown className="absolute right-8 top-[4.2rem] w-4 h-4 text-white/20 pointer-events-none group-hover:text-brand-orange transition-colors" />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Canal de Origem</label>
                        <input
                          type="text"
                          placeholder="Recomendação, Google, etc"
                          value={customerFormData.referralType}
                          onChange={(e) => setCustomerFormData({ ...customerFormData, referralType: e.target.value })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all font-bold uppercase tracking-widest text-[10px]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Indicado Por (Nome)</label>
                        <input
                          type="text"
                          placeholder="Nome de quem indicou"
                          value={customerFormData.referredByName || ""}
                          onChange={(e) => setCustomerFormData({ ...customerFormData, referredByName: e.target.value })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all font-bold uppercase tracking-widest text-[10px]"
                        />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Username de Indicação</label>
                        <input
                          type="text"
                          placeholder="@username"
                          value={customerFormData.referredBy || ""}
                          onChange={(e) => setCustomerFormData({ ...customerFormData, referredBy: e.target.value })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all font-bold uppercase tracking-widest text-[10px]"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Dossiê Administrativo</label>
                      <textarea
                        placeholder="Notas internas sobre o membro..."
                        value={customerFormData.internalNotes}
                        onChange={(e) => setCustomerFormData({ ...customerFormData, internalNotes: e.target.value })}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-[2rem] px-8 py-6 focus:border-brand-orange outline-none transition-all min-h-[150px] resize-none"
                      />
                    </div>
                  </div>
                ) : activeTab === "banners" ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                    {/* Lado Esquerdo: Imagem */}
                    <div className="space-y-4">
                      <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Imagem do Banner</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            const img = new Image();
                            img.onload = () => {
                              const canvas = document.createElement('canvas');
                              const maxWidth = 800; // Aggressive compression for Firestore
                              let { width, height } = img;
                              if (width > maxWidth) {
                                height = (height * maxWidth) / width;
                                width = maxWidth;
                              }
                              canvas.width = width;
                              canvas.height = height;
                              const ctx = canvas.getContext('2d');
                              if (ctx) {
                                ctx.drawImage(img, 0, 0, width, height);
                                const dataUrl = canvas.toDataURL('image/jpeg', 0.6); // Lower quality to save space
                                setBannerFormData({ ...bannerFormData, imageUrl: dataUrl });
                              }
                            };
                            img.src = ev.target?.result as string;
                          };
                          reader.readAsDataURL(file);
                        }}
                        className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[10px] file:uppercase file:tracking-widest file:font-black file:bg-brand-orange file:text-white hover:file:bg-brand-orange/80 cursor-pointer text-sm text-white/50"
                      />
                      {bannerFormData.imageUrl && (
                        <div className="mt-4 relative rounded-3xl overflow-hidden border border-white/10 aspect-video w-full flex items-center justify-center bg-white/5 group">
                          <img src={bannerFormData.imageUrl} alt="Banner Preview" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                          <div className="absolute bottom-4 left-4">
                            <span className="text-[8px] uppercase tracking-[0.4em] text-white/60 font-black">Pré-visualização</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Lado Direito: Vinculação e Configs */}
                    <div className="space-y-6">
                      <div className="space-y-3 relative group">
                        <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Vincular Produto (Em Estoque)</label>
                        <select
                          value={bannerFormData.link.startsWith('/#product-') ? bannerFormData.link.replace('/#product-', '') : ""}
                          onChange={(e) => {
                            const productId = e.target.value;
                            setBannerFormData({ ...bannerFormData, link: productId ? `/#product-${productId}` : "" });
                          }}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all text-white appearance-none font-bold uppercase tracking-widest text-[11px]"
                        >
                          <option value="" className="bg-[#080808] text-white/20">Selecione um produto...</option>
                          {products
                            .filter(p => Object.values(p.flavorStock || {}).some(qty => (qty as number) > 0))
                            .map(product => (
                              <option key={product.id} value={product.id} className="bg-[#080808]">
                                {product.name.toUpperCase()} — {product.brand}
                              </option>
                            ))
                          }
                        </select>
                        <ChevronDown className="absolute right-8 top-[4.2rem] w-4 h-4 text-white/20 pointer-events-none group-hover:text-brand-orange transition-colors" />
                        <div className="mt-2 px-4 italic text-[9px] text-white/20 uppercase tracking-widest">
                          {bannerFormData.link ? `Link ativo: ${bannerFormData.link}` : 'O anúncio levará o cliente direto para o produto.'}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-3">
                          <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Ordem de Exibição</label>
                          <input
                            type="number"
                            value={bannerFormData.order}
                            onChange={(e) => setBannerFormData({ ...bannerFormData, order: parseInt(e.target.value) || 0 })}
                            className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all font-bold"
                          />
                        </div>
                        <div className="space-y-3 relative group">
                          <label className="text-[10px] uppercase tracking-[0.4em] font-black text-white/30 ml-4">Status</label>
                          <select
                            value={bannerFormData.active ? "true" : "false"}
                            onChange={(e) => setBannerFormData({ ...bannerFormData, active: e.target.value === "true" })}
                            className="w-full bg-white/[0.03] border border-white/10 rounded-[1.5rem] px-8 py-6 focus:border-brand-orange outline-none transition-all text-white appearance-none font-bold uppercase tracking-widest text-[11px]"
                          >
                            <option value="true" className="bg-[#080808]">Publicado</option>
                            <option value="false" className="bg-[#080808]">Pausado</option>
                          </select>
                          <ChevronDown className="absolute right-8 top-[4.2rem] w-4 h-4 text-white/20 pointer-events-none" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-10">
                    <div className="space-y-3">
                      <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Nome do Criador</label>
                      <input
                        type="text"
                        value={influencerFormData.name}
                        onChange={(e) => setInfluencerFormData({ ...influencerFormData, name: e.target.value })}
                        className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">@ Instagram</label>
                      <input
                        type="text"
                        value={influencerFormData.instagram}
                        onChange={(e) => setInfluencerFormData({ ...influencerFormData, instagram: e.target.value })}
                        className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all text-brand-orange font-bold"
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 ml-2">Status da Parceria</label>
                      <select
                        value={influencerFormData.status}
                        onChange={(e) => setInfluencerFormData({ ...influencerFormData, status: e.target.value as any })}
                        className="w-full bg-white/[0.02] border border-white/10 rounded-2xl px-6 py-4 focus:border-brand-orange outline-none transition-all text-white appearance-none"
                      >
                        <option value="active" className="bg-[#080808]">Parceiro Ativo</option>
                        <option value="inactive" className="bg-[#080808]">Inativo</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-10 border-t border-white/5 bg-white/[0.01]">
                <button
                  onClick={handleSave}
                  className="w-full flex items-center justify-center gap-4 bg-white text-black py-5 rounded-[1.5rem] font-black uppercase tracking-[0.3em] hover:bg-brand-orange hover:text-white transition-all duration-500 shadow-2xl group"
                >
                  <Save className="w-6 h-6 group-hover:scale-110 transition-transform" />
                  {editingId ? "Confirmar Alterações" : "Publicar Informações"}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ===== GLOBAL MODALS (outside tab conditionals) ===== */}

      {/* Token Donation Modal */}
      {isExternalPurchaseModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#0a0a0a] border border-green-500/20 rounded-[2.5rem] p-10 w-full max-w-2xl relative my-auto shadow-[0_0_50px_rgba(34,197,94,0.15)]"
          >
            <button
              onClick={() => setIsExternalPurchaseModalOpen(false)}
              className="absolute top-8 right-8 text-white/20 hover:text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 bg-green-500/10 rounded-2xl flex items-center justify-center border border-green-500/20">
                <Plus className="w-6 h-6 text-green-400" />
              </div>
              <div>
                <h3 className="text-2xl font-black uppercase tracking-[0.3em] text-white">Doar Tokens</h3>
                <p className="text-[10px] text-white/30 uppercase tracking-[0.4em]">Sem desconto de saldo</p>
              </div>
            </div>
            <div className="pb-8 mb-8 border-b border-white/5">
              <p className="text-xs text-white/40">
                Cliente: <span className="text-white font-black">{customers.find(c => c.id === externalPurchaseData.customerId)?.name}</span>
              </p>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/40 ml-2">Produto *</label>
                  <select
                    value={externalPurchaseData.productId}
                    onChange={e => {
                      const p = products.find(prod => prod.id === e.target.value);
                      setExternalPurchaseData({ ...externalPurchaseData, productId: e.target.value, flavor: p ? p.flavors[0] : "" });
                    }}
                    className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-green-500 outline-none appearance-none"
                  >
                    <option value="">Selecione um Produto</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/40 ml-2">Sabor *</label>
                  <select
                    value={externalPurchaseData.flavor}
                    onChange={e => setExternalPurchaseData({ ...externalPurchaseData, flavor: e.target.value })}
                    disabled={!externalPurchaseData.productId}
                    className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-green-500 outline-none appearance-none disabled:opacity-20"
                  >
                    <option value="">Selecione o Sabor</option>
                    {products.find(p => p.id === externalPurchaseData.productId)?.flavors.map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/40 ml-2">Tokens *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={String(externalPurchaseData.quantity).padStart(2, '0')}
                    onChange={e => {
                      const val = e.target.value.replace(/\D/g, '');
                      setExternalPurchaseData({ ...externalPurchaseData, quantity: parseInt(val) || 1 });
                    }}
                    className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-green-500 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-[0.3em] font-black text-white/40 ml-2">Data *</label>
                  <input
                    type="date"
                    value={externalPurchaseData.purchaseDate}
                    onChange={e => setExternalPurchaseData({ ...externalPurchaseData, purchaseDate: e.target.value })}
                    className="w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-xs text-white focus:border-green-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              onClick={async () => {
                if (!externalPurchaseData.productId || !externalPurchaseData.flavor) {
                  alert("Preencha o produto e o sabor.");
                  return;
                }
                const customer = customers.find(c => c.id === externalPurchaseData.customerId);
                if (!customer) { alert("Cliente não encontrado."); return; }
                const product = products.find(p => p.id === externalPurchaseData.productId);
                try {
                  const tokensToAdd = externalPurchaseData.quantity;
                  const newLoyaltyPoints = Math.max(0, (customer.loyaltyPoints || 0) + tokensToAdd);
                  const dateFormatted = externalPurchaseData.purchaseDate.split('-').reverse().join('/');
                  const note = `[Doação: ${dateFormatted}] ${tokensToAdd}x ${product?.name} (${externalPurchaseData.flavor})`;
                  const newNotes = customer.internalNotes ? `${customer.internalNotes}\n${note}` : note;
                  await updateCustomer(customer.id, { loyaltyPoints: newLoyaltyPoints, internalNotes: newNotes });
                  alert(`✅ ${String(tokensToAdd).padStart(2, '0')} token(s) doados para ${customer.name}!`);
                  setIsExternalPurchaseModalOpen(false);
                } catch (err) {
                  console.error(err);
                  alert("Erro ao adicionar tokens. Verifique sua conexão.");
                }
              }}
              className="w-full mt-8 flex items-center justify-center gap-3 bg-green-500 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-green-400 transition-all shadow-[0_0_30px_rgba(34,197,94,0.3)]"
            >
              <Plus className="w-5 h-5" />
              Conceder Tokens
            </button>
          </motion.div>
        </div>
      )}

      {/* Product Reorder Modal */}
      <AnimatePresence>
        {isSortingModalOpen && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-[#0c0c0c] border border-white/10 rounded-[3rem] p-10 w-full max-w-2xl max-h-[90vh] flex flex-col shadow-[0_0_100px_rgba(0,0,0,0.8)]"
            >
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h3 className="text-2xl font-black uppercase tracking-[0.3em] text-white">Curadoria de Ordem</h3>
                  <p className="text-[10px] text-white/30 uppercase tracking-[0.4em] mt-1">Arraste para definir a vitrine</p>
                </div>
                <button
                  onClick={() => setIsSortingModalOpen(false)}
                  className="p-3 bg-white/5 rounded-2xl text-white/20 hover:text-white transition-all"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-3">
                <Reorder.Group axis="y" values={tempProductsOrder} onReorder={setTempProductsOrder} className="space-y-3">
                  {tempProductsOrder.map((product) => (
                    <Reorder.Item
                      key={product.id}
                      value={product}
                      className="bg-white/[0.03] border border-white/5 p-5 rounded-2xl flex items-center gap-4 cursor-grab active:cursor-grabbing hover:bg-white/[0.05] transition-colors group"
                    >
                      <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center text-white/20 group-hover:text-brand-orange transition-colors">
                        <GripVertical className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <p className="text-[8px] text-brand-orange font-black uppercase tracking-widest">{product.brand}</p>
                        <p className="text-sm font-bold text-white uppercase">{product.name}</p>
                      </div>
                      <div className="flex flex-col items-end opacity-20">
                        <p className="text-[10px] font-mono">{product.puffs}</p>
                      </div>
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              </div>

              <div className="mt-10 pt-8 border-t border-white/5 flex gap-4">
                <button
                  onClick={() => setIsSortingModalOpen(false)}
                  className="flex-1 py-5 rounded-2xl border border-white/10 text-white/40 font-black uppercase tracking-widest hover:bg-white/5 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={async () => {
                    const updates = tempProductsOrder.map((p, idx) => ({ id: p.id, position: idx }));
                    try {
                      await updateProductPositions(updates);
                      setIsSortingModalOpen(false);
                    } catch (err) {
                      alert("Erro ao salvar nova ordem.");
                    }
                  }}
                  className="flex-[2] bg-brand-orange py-5 rounded-2xl text-white font-black uppercase tracking-[0.3em] hover:bg-brand-purple transition-all shadow-[0_0_40px_rgba(255,106,0,0.2)]"
                >
                  Salvar Nova Vitrine
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Token Importer Modal */}
      <AnimatePresence>
        {isTokenImporterOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsTokenImporterOpen(false)}
              className="fixed inset-0 bg-black/95 backdrop-blur-2xl z-[150]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-xl bg-[#0a0a0a] border border-white/10 rounded-[3rem] z-[160] overflow-hidden shadow-2xl"
            >
              <div className="p-10 border-b border-white/5 flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-black uppercase tracking-tighter text-white">Importador de Tokens</h3>
                  <p className="text-[10px] text-white/30 uppercase tracking-widest mt-1">Cole a lista de compras abaixo</p>
                </div>
                <button onClick={() => setIsTokenImporterOpen(false)} className="p-3 hover:bg-white/5 rounded-2xl transition-all">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-10 space-y-6">
                <div className="bg-brand-orange/5 border border-brand-orange/20 p-6 rounded-2xl">
                  <p className="text-[10px] text-brand-orange font-black uppercase tracking-widest mb-2">Instruções</p>
                  <p className="text-xs text-white/50 leading-relaxed">
                    Cole o histórico de tokens exatamente como você recebe. <br />
                    O sistema contará automaticamente cada linha que possua a marcação <span className="text-white font-bold">X/10</span>.
                  </p>
                </div>
                <textarea
                  value={tokenImportText}
                  onChange={(e) => setTokenImportText(e.target.value)}
                  placeholder="1/10. - PRODUTO - SABOR DATA..."
                  className="w-full h-64 bg-white/[0.02] border border-white/10 rounded-[2rem] p-8 text-white text-sm font-mono focus:border-brand-orange outline-none transition-all resize-none"
                />

                <button
                  onClick={handleTokenBatchImport}
                  disabled={!tokenImportText.trim()}
                  className="w-full py-6 bg-brand-orange text-white rounded-2xl text-[12px] font-black uppercase tracking-[0.2em] hover:bg-brand-orange/80 transition-all disabled:opacity-20 flex items-center justify-center gap-4"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Processar e Creditar Tokens
                </button>
              </div>
            </motion.div>
          </>
        )}

        {/* MODAIS DE CONSIGNAÇÃO */}
        {isAddingConsignmentPartner && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setIsAddingConsignmentPartner(false)} className="absolute inset-0 bg-black/80 backdrop-blur-xl" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-[#0b0b0b] border border-white/10 w-full max-w-lg rounded-[3rem] p-12 relative z-10 shadow-2xl overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-purple/10 blur-[60px]" />
              <h3 className="text-3xl font-black uppercase tracking-tighter mb-2">Cadastrar Adega / Quartel</h3>
              <p className="text-white/30 text-[10px] uppercase tracking-widest mb-10">Novo parceiro para vendas consignadas</p>
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-black text-white/30 ml-4">Nome da Instituição</label>
                  <input type="text" value={newPartnerData.name} onChange={(e) => setNewPartnerData({ ...newPartnerData, name: e.target.value })} placeholder="Ex: Regimento Cavalaria de Guardas" className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-brand-purple outline-none transition-all" />
                </div>
                <button
                  onClick={async () => {
                    if (!newPartnerData.name) return;
                    try {
                      await addConsignmentPartner(newPartnerData.name);
                      setIsAddingConsignmentPartner(false);
                      setNewPartnerData({ name: "" });
                      alert("Parceiro cadastrado com sucesso!");
                    } catch (err: any) {
                      console.error(err);
                      alert("Erro ao cadastrar parceiro: " + err.message);
                    }
                  }}
                  className="w-full py-5 bg-brand-purple text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-brand-purple/80 transition-all mt-4"
                >
                  Salvar Parceiro
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {isConsignmentTransferModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setIsConsignmentTransferModalOpen(false)} className="absolute inset-0 bg-black/80 backdrop-blur-xl" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-[#0b0b0b] border border-white/10 w-full max-w-lg rounded-[3rem] p-12 relative z-10 shadow-2xl overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-orange/10 blur-[60px]" />
              <h3 className="text-3xl font-black uppercase tracking-tighter mb-2">TRANSFERIR MERCADORIA</h3>
              <p className="text-white/30 text-[10px] uppercase tracking-widest mb-10">MOVER ESTOQUE LOCAL PARA PRODUTOS EM CONSIGNAÇÃO</p>
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-black text-white/30 ml-4">Produto</label>
                  <select value={consignmentTransferData.productId} onChange={(e) => setConsignmentTransferData({ ...consignmentTransferData, productId: e.target.value, flavor: "" })} className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-brand-orange outline-none transition-all">
                    <option value="" className="bg-[#111111]">Selecione um produto</option>
                    {products.map(p => <option key={p.id} value={p.id} className="bg-[#111111]">{p.name}</option>)}
                  </select>
                </div>
                {consignmentTransferData.productId && (
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest font-black text-white/30 ml-4">Sabor</label>
                    <select value={consignmentTransferData.flavor} onChange={(e) => setConsignmentTransferData({ ...consignmentTransferData, flavor: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-brand-orange outline-none transition-all">
                      <option value="" className="bg-[#111111]">Selecione o sabor</option>
                      {products.find(p => p.id === consignmentTransferData.productId)?.flavors.map(f => <option key={f} value={f} className="bg-[#111111]">{f}</option>)}
                    </select>
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-black text-white/30 ml-4">Quantidade</label>
                  <input type="text" inputMode="numeric" value={String(consignmentTransferData.quantity).padStart(2, '0')} onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    setConsignmentTransferData({ ...consignmentTransferData, quantity: parseInt(val) || 1 });
                  }} className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-brand-orange outline-none transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-black text-white/30 ml-4">Valor Unitário</label>
                  <input type="text" placeholder="Ex: 60,00" value={consignmentTransferData.price} onChange={(e) => setConsignmentTransferData({ ...consignmentTransferData, price: e.target.value })} className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-brand-orange outline-none transition-all" />
                </div>
                <button
                  onClick={async () => {
                    if (!selectedPartnerId || !consignmentTransferData.productId || !consignmentTransferData.flavor) return;
                    const p = products.find(prod => prod.id === consignmentTransferData.productId);
                    if (!p) return;

                    const qty = consignmentTransferData.quantity;
                    const newStock = { ...p.flavorStock };
                    const matchedKey = Object.keys(newStock).find(k => k.trim().toLowerCase() === consignmentTransferData.flavor.trim().toLowerCase()) || consignmentTransferData.flavor;
                    newStock[matchedKey] = Math.max(0, (newStock[matchedKey] || 0) - qty);

                    try {
                      await updateProduct(p.id, { flavorStock: newStock });

                      await transferToPartner(selectedPartnerId, {
                        productId: p.id,
                        productName: p.name,
                        flavor: consignmentTransferData.flavor,
                        quantity: qty,
                        unitCost: parsePrice(p.purchasePrice),
                        wholesalePrice: parsePrice(consignmentTransferData.price)
                      });

                      setIsConsignmentTransferModalOpen(false);
                      setConsignmentTransferData({ productId: "", flavor: "", quantity: 1, price: "" });
                      alert("Mercadoria enviada com sucesso!");
                    } catch (err: any) {
                      console.error(err);
                      alert("Erro ao enviar mercadoria: " + err.message);
                    }
                  }}
                  className="w-full py-5 bg-brand-orange text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-brand-orange/80 transition-all mt-4"
                >
                  Confirmar TRANSFERÊNCIA
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {isConsignmentSaleModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setIsConsignmentSaleModalOpen(false)} className="absolute inset-0 bg-black/80 backdrop-blur-xl" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-[#0b0b0b] border border-white/10 w-full max-w-2xl rounded-[3rem] p-12 relative z-10 shadow-2xl overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-brand-purple/10 blur-[80px]" />
              <h3 className="text-3xl font-black uppercase tracking-tighter mb-2">Registrar Vendas (QUITAÇÃO)</h3>
              <p className="text-white/30 text-[10px] uppercase tracking-widest mb-10">Efetue a baixa de produtos consignados que aguardam pagamento.</p>

              <div className="space-y-6 max-h-[50vh] overflow-y-auto pr-4 custom-scrollbar mb-8">
                {consignmentSaleItems.map((item, idx) => (
                  <div key={idx} className="p-6 bg-white/5 border border-white/10 rounded-2xl relative">
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <select
                        value={item.productId}
                        onChange={(e) => {
                          const newItems = [...consignmentSaleItems];
                          newItems[idx].productId = e.target.value;
                          newItems[idx].flavor = "";
                          const partner = consignmentPartners.find(p => p.id === selectedPartnerId);
                          const shelfItem = partner?.shelf.find(s => s.productId === e.target.value);
                          if (shelfItem) {
                            newItems[idx].price = shelfItem.wholesalePrice.toString().replace('.', ',');
                          } else {
                            const prod = products.find(p => p.id === e.target.value);
                            newItems[idx].price = prod?.price.replace('R$ ', '') || "";
                          }
                          setConsignmentSaleItems(newItems);
                        }}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white"
                      >
                        <option value="" className="bg-[#111111]">Produto</option>
                        {consignmentPartners.find(p => p.id === selectedPartnerId)?.shelf.map(s => (
                          <option key={`${s.productId}-${s.flavor}`} value={s.productId} className="bg-[#111111]">{s.productName} ({s.flavor})</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Qtd"
                        value={String(item.quantity).padStart(2, '0')}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '');
                          const newItems = [...consignmentSaleItems];
                          newItems[idx].quantity = parseInt(val) || 1;
                          setConsignmentSaleItems(newItems);
                        }}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white"
                      />
                    </div>
                    <div className="flex gap-4">
                      <input
                        type="text"
                        placeholder="VALOR DE VENDA UNITÁRIA."
                        value={item.price}
                        onChange={(e) => {
                          const newItems = [...consignmentSaleItems];
                          newItems[idx].price = e.target.value;
                          setConsignmentSaleItems(newItems);
                        }}
                        className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white"
                      />
                    </div>
                    {consignmentSaleItems.length > 1 && (
                      <button onClick={() => setConsignmentSaleItems(consignmentSaleItems.filter((_, i) => i !== idx))} className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white"><X className="w-3 h-3" /></button>
                    )}
                  </div>
                ))}
                <button onClick={() => setConsignmentSaleItems([...consignmentSaleItems, { productId: "", flavor: "", quantity: 1, price: "" }])} className="w-full py-4 border border-dashed border-white/20 rounded-2xl text-[9px] uppercase tracking-widest font-black text-white/30 hover:border-brand-purple hover:text-brand-purple transition-all">+ Adicionar outro item</button>
              </div>

              <div className="p-8 bg-brand-purple/10 border border-brand-purple/20 rounded-3xl mb-8 flex justify-between items-center">
                <span className="text-[10px] uppercase font-black tracking-widest text-brand-purple">TOTAL DA QUITAÇÃO</span>
                <span className="text-2xl font-black text-white">{formatCurrency(consignmentSaleItems.reduce((acc, i) => acc + (parsePrice(i.price) * i.quantity), 0))}</span>
              </div>

              <button
                onClick={async () => {
                  if (!selectedPartnerId) return;
                  const itemsToRegister = consignmentSaleItems.map(i => {
                    const prod = products.find(p => p.id === i.productId);
                    const partner = consignmentPartners.find(p => p.id === selectedPartnerId);
                    const shelfItem = partner?.shelf.find(s => s.productId === i.productId);
                    return {
                      productId: i.productId,
                      productName: prod?.name || "Desconhecido",
                      flavor: shelfItem?.flavor || "Desconhecido",
                      quantity: i.quantity,
                      unitCost: parsePrice(prod?.purchasePrice) || 0
                    };
                  });

                  const total = consignmentSaleItems.reduce((acc, i) => acc + (parsePrice(i.price) * i.quantity), 0);

                  try {
                    await registerConsignmentSale(selectedPartnerId, itemsToRegister, total);
                    setIsConsignmentSaleModalOpen(false);
                    setConsignmentSaleItems([{ productId: "", flavor: "", quantity: 1, price: "" }]);
                    alert("Venda registrada! Aguardando pagamento dia 05.");
                  } catch (err: any) {
                    console.error(err);
                    alert("Erro ao registrar venda: " + err.message);
                  }
                }}
                className="w-full py-5 bg-brand-purple text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-brand-purple/80 transition-all shadow-xl"
              >
                SALVAR QUITAÇÃO MENSAL
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}