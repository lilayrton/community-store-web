"use client";

import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { CatalogProduct, searchProducts, getQuinteroProducts, saveCatalogDraft, getCatalogDraft, clearCatalogDraft } from "@/actions/admin/catalog-actions";
import { Search, Save, Package, Plus, X, Loader2, Copy, RotateCcw, ChevronDown, PackageOpen, ChevronUp, GripVertical, MoreVertical, Trash2, FolderPlus, ChevronRight, PackagePlus } from "lucide-react";
import ImportProviderModal from "@/components/admin/ImportProviderModal";

interface CatalogEditorProps {
    initialProducts: CatalogProduct[];
    onPublish: (products: CatalogProduct[]) => void;
    onBack: () => void;
}

export default function CatalogEditor({ initialProducts, onPublish, onBack }: CatalogEditorProps) {
    const [products, setProducts] = useState<CatalogProduct[]>(initialProducts);
    const [search, setSearch] = useState("");
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    // Group State
    const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
    const [availableProviders, setAvailableProviders] = useState<string[]>(['Quintero', 'Sin Asignar']);
    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
    const [isImportProviderModalOpen, setIsImportProviderModalOpen] = useState(false);
    const [newGroupName, setNewGroupName] = useState("");
    const [activeProviderForNew, setActiveProviderForNew] = useState<string>('Sin Asignar');
    const [isDestinoDropdownOpen, setIsDestinoDropdownOpen] = useState(false);
    const [isMobileDestinoOpen, setIsMobileDestinoOpen] = useState(false);

    // Add Product Modal State
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [productSearch, setProductSearch] = useState("");
    const [searchResults, setSearchResults] = useState<CatalogProduct[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    // Manual Creation State
    const [isManualModalOpen, setIsManualModalOpen] = useState(false);
    const [manualProduct, setManualProduct] = useState({
        name: "",
        category: "General",
        price: "",
        variants: [] as string[],
        newVariant: "",
        packageType: "Unidad",
        packageQuantity: 1
    });

    const [lastSaved, setLastSaved] = useState<Date | null>(null);

    useEffect(() => {
        const provs = new Set(availableProviders);
        products.forEach(p => {
             if (p.provider && !provs.has(p.provider)) {
                 provs.add(p.provider);
             }
        });
        setAvailableProviders(Array.from(provs));
    }, [products]);

    const toggleGroupCollapse = (groupName: string) => {
        setCollapsedGroups(prev => {
            const next = new Set(prev);
            if (next.has(groupName)) next.delete(groupName);
            else next.add(groupName);
            return next;
        });
    };

    const handleCreateGroup = () => {
        if (!newGroupName.trim()) return;
        setAvailableProviders(prev => Array.from(new Set([...prev, newGroupName.trim()])));
        setNewGroupName("");
        setIsGroupModalOpen(false);
    };

    const handleProviderChange = (id: string, newProvider: string) => {
        setProducts(prev => prev.map(p => p.id === id ? { ...p, provider: newProvider === 'Sin Asignar' ? null : newProvider } : p));
    };

    const filteredProducts = useMemo(() => {
        return products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
    }, [products, search]);

    const groupedProducts = useMemo(() => {
        const groups: Record<string, CatalogProduct[]> = {};
        availableProviders.forEach(p => groups[p] = []);
        
        filteredProducts.forEach(p => {
            const prov = p.provider || 'Sin Asignar';
            if (!groups[prov]) groups[prov] = [];
            groups[prov].push(p);
        });
        
        const sortedKeys = availableProviders.filter(key => groups[key] && groups[key].length > 0);
        Object.keys(groups).forEach(k => {
            if (!sortedKeys.includes(k) && groups[k].length > 0) sortedKeys.push(k);
        });
        
        return sortedKeys.map(key => ({
            name: key,
            products: groups[key]
        }));
    }, [filteredProducts, availableProviders]);

    const activeCount = products.filter(p => p.isActive).length;

    // Handlers
    const handleNameChange = (id: string, newName: string) => {
        setProducts(prev => prev.map(p => p.id === id ? { ...p, name: newName } : p));
    };

    const handlePriceChange = (id: string, newPrice: string) => {
        const price = parseFloat(newPrice);
        setProducts(prev => prev.map(p => {
            if (p.id !== id) return p;

            const safePrice = isNaN(price) ? 0 : price;
            let newUnitPrice = p.unitPrice;

            if (p.packageQuantity && p.packageQuantity > 0) {
                newUnitPrice = safePrice / p.packageQuantity;
            }

            return { ...p, price: safePrice, unitPrice: newUnitPrice };
        }));
    };

    const handlePackageTypeChange = (id: string, newType: string) => {
        setProducts(prev => prev.map(p => p.id === id ? { ...p, packageType: newType } : p));
    };

    const handlePackageQuantityChange = (id: string, newQuantity: string) => {
        const quantity = parseInt(newQuantity);
        if (isNaN(quantity)) return;

        setProducts(prev => prev.map(p => {
            if (p.id !== id) return p;
            let newUnitPrice = p.unitPrice;
            if (quantity > 0 && p.price > 0) {
                newUnitPrice = p.price / quantity;
            }
            return { ...p, packageQuantity: quantity, unitPrice: newUnitPrice };
        }));
    };

    const handleToggleActive = (id: string) => {
        setProducts(prev => prev.map(p => p.id === id ? { ...p, isActive: !p.isActive } : p));
    };

    const handleRemoveProduct = (id: string) => {
        setProducts(prev => prev.filter(p => p.id !== id));
    };

    const handleMoveGroup = (e: React.MouseEvent, groupName: string, direction: 'up' | 'down') => {
        e.stopPropagation();
        setAvailableProviders(prev => {
            const newOrder = [...prev];
            const idx = newOrder.indexOf(groupName);
            if (idx === -1) return prev;
            
            if (direction === 'up' && idx > 0) {
                [newOrder[idx], newOrder[idx - 1]] = [newOrder[idx - 1], newOrder[idx]];
            } else if (direction === 'down' && idx < newOrder.length - 1) {
                [newOrder[idx], newOrder[idx + 1]] = [newOrder[idx + 1], newOrder[idx]];
            }
            return newOrder;
        });
    };

    const handleSearchProducts = async (term: string) => {
        setProductSearch(term);

        setIsSearching(true);
        try {
            const results = await searchProducts(term);
            const existingIds = new Set(products.map(p => p.id));
            setSearchResults(results.filter(r => !existingIds.has(r.id)));
        } catch (error) {
            console.error(error);
        } finally {
            setIsSearching(false);
        }
    };

    useEffect(() => {
        if (isAddModalOpen && productSearch === "") {
            handleSearchProducts("");
        }
    }, [isAddModalOpen]);

    const handleAddProduct = (product: CatalogProduct) => {
        const targetProvider = activeProviderForNew === 'Sin Asignar' ? null : activeProviderForNew;
        setProducts(prev => [...prev, { ...product, provider: targetProvider }]);
        setSearchResults(prev => prev.filter(r => r.id !== product.id));
    };

    const handleAddVariant = () => {
        if (!manualProduct.newVariant.trim()) return;
        setManualProduct(prev => ({ ...prev, variants: [...prev.variants, prev.newVariant.trim()], newVariant: "" }));
    };

    const handleRemoveVariant = (index: number) => {
        setManualProduct(prev => ({ ...prev, variants: prev.variants.filter((_, i) => i !== index) }));
    };

    const handleCreateManual = () => {
        if (!manualProduct.name) return;

        const productsToCreate: CatalogProduct[] = [];
        const baseTimestamp = Date.now();

        if (manualProduct.variants.length > 0) {
            manualProduct.variants.forEach((variant, index) => {
                productsToCreate.push({
                    id: `MANUAL-${baseTimestamp}-${index}`,
                    name: `${manualProduct.name} ${variant}`,
                    price: parseFloat(manualProduct.price) || 0,
                    category: manualProduct.category,
                    format: null,
                    unitPrice: null,
                    stock: 0,
                    packageType: manualProduct.packageType || "Unidad",
                    packageQuantity: Number(manualProduct.packageQuantity) || 1,
                    isActive: true,
                    isStockTracked: false,
                    provider: activeProviderForNew === 'Sin Asignar' ? null : activeProviderForNew
                });
            });
        } else {
            productsToCreate.push({
                id: `MANUAL-${baseTimestamp}`,
                name: manualProduct.name,
                price: parseFloat(manualProduct.price) || 0,
                category: manualProduct.category,
                format: null,
                unitPrice: null,
                stock: 0,
                packageType: manualProduct.packageType || "Unidad",
                packageQuantity: Number(manualProduct.packageQuantity) || 1,
                isActive: true,
                isStockTracked: false,
                provider: activeProviderForNew === 'Sin Asignar' ? null : activeProviderForNew
            });
        }

        setProducts(prev => [...prev, ...productsToCreate]);
        setIsManualModalOpen(false);
        setManualProduct({ name: "", category: "General", price: "", variants: [], newVariant: "", packageType: "Unidad", packageQuantity: 1 });
    };

    const getSortedProductsToPublish = () => {
        const groups: Record<string, CatalogProduct[]> = {};
        availableProviders.forEach(p => groups[p] = []);
        products.forEach(p => {
            const prov = p.provider || 'Sin Asignar';
            if (!groups[prov]) groups[prov] = [];
            groups[prov].push(p);
        });
        const sortedKeys = availableProviders.filter(key => groups[key]);
        Object.keys(groups).forEach(k => {
            if (!sortedKeys.includes(k)) sortedKeys.push(k);
        });
        return sortedKeys.flatMap(k => groups[k]);
    };

    // Draft Logic - Database Priority (Only if starting fresh)
    useEffect(() => {
        if (initialProducts.length > 0) return; // Don't prompt if we already selected a source

        const loadDraft = async () => {
            // First check database draft
            const dbDraft = await getCatalogDraft();
            
            // Then check local draft (from previous version)
            const localDraftStr = localStorage.getItem("catalog-editor-draft");
            let localDraft: CatalogProduct[] | null = null;
            if (localDraftStr) {
                try {
                    localDraft = JSON.parse(localDraftStr);
                } catch (e) {}
            }

            // Decide which one to show
            const finalDraft = dbDraft || localDraft;

            if (finalDraft && Array.isArray(finalDraft) && finalDraft.length > 0) {
                const source = dbDraft ? "en la nube" : "local";
                if (window.confirm(`Se encontró un progreso no guardado ${source}. ¿Deseas restaurarlo?\n\n(Si seleccionas Cancelar, se cargará la plantilla que elegiste y el borrador se borrará).`)) {
                    setProducts(finalDraft);
                    // If it was local, save it to DB now to synchronize
                    if (!dbDraft && localDraft) {
                        saveCatalogDraft(localDraft);
                    }
                } else {
                    localStorage.removeItem("catalog-editor-draft");
                    clearCatalogDraft();
                }
            }
        };

        loadDraft();
    }, []);

    // Auto-save effect (Sync to Database)
    useEffect(() => {
        const productsToSave = getSortedProductsToPublish();
        if (productsToSave.length > 0) {
            // Save to localStorage (fast fallback)
            localStorage.setItem("catalog-editor-draft", JSON.stringify(productsToSave));
            // Save to Database (cross-device)
            saveCatalogDraft(productsToSave);
            setLastSaved(new Date());
        } else {
            localStorage.removeItem("catalog-editor-draft");
            clearCatalogDraft();
        }
    }, [products, availableProviders]);

    const handleSaveDraft = () => {
        const productsToSave = getSortedProductsToPublish();
        localStorage.setItem("catalog-editor-draft", JSON.stringify(productsToSave));
        saveCatalogDraft(productsToSave);
        setLastSaved(new Date());
        alert("¡Progreso guardado en la nube! (Igualmente, se guarda automáticamente en cada cambio)");
    };


    const handleResetDraft = () => {
        if (window.confirm("¿Estás seguro de que deseas reiniciar? Se perderá el progreso actual no guardado.")) {
            localStorage.removeItem("catalog-editor-draft");
            setProducts(initialProducts);
        }
    };

    const handleCopyList = () => {
        const activeProducts = products.filter(p => p.isActive);
        if (activeProducts.length === 0) return;

        let output = "";
        
        groupedProducts.forEach(group => {
            const groupActive = group.products.filter(p => p.isActive);
            if (groupActive.length === 0) return;
            
            output += `📦 === ${group.name.toUpperCase()} ===\n\n`;
            
            let i = 0;
            while (i < groupActive.length) {
                 const current = groupActive[i];
                 let variants: CatalogProduct[] = [current];
                 let lockedPrefix = "";

                 if (i + 1 < groupActive.length) {
                     const next = groupActive[i + 1];

                     if (next.price === current.price) {
                         let commonPrefix = "";
                         for (let k = 0; k < Math.min(current.name.length, next.name.length); k++) {
                             if (current.name[k] === next.name[k]) {
                                 commonPrefix += current.name[k];
                             } else {
                                 break;
                             }
                         }

                         const lastSpaceIndex = commonPrefix.lastIndexOf(' ');

                         if (lastSpaceIndex !== -1) {
                             const wordPrefix = commonPrefix.substring(0, lastSpaceIndex + 1);

                             if (wordPrefix.length >= 4) {
                                 lockedPrefix = wordPrefix;
                                 variants.push(next);

                                 let j = i + 2;
                                 while (j < groupActive.length) {
                                     const sub = groupActive[j];
                                     if (sub.price === current.price && sub.name.startsWith(lockedPrefix)) {
                                         variants.push(sub);
                                         j++;
                                     } else {
                                         break;
                                     }
                                 }
                             }
                         }
                     }
                 }

                 if (variants.length > 1) {
                     const baseName = lockedPrefix.trim();
                     const packageInfo = current.packageType && current.packageQuantity
                         ? `${current.packageType} x${current.packageQuantity}uni`
                         : "Unidad";

                     output += `🔴 ${baseName}\n`;
                     output += ` ${packageInfo}\n`;
                     output += `$${current.price}\n`;
                     if (current.unitPrice) output += `$${Math.round(current.unitPrice)} c/u\n`;

                     variants.forEach(v => {
                         const variantName = v.name.replace(lockedPrefix, "").trim();
                         output += `🔹 ${variantName || v.name}\n`;
                     });
                     output += "\n";

                     i += variants.length;
                 } else {
                     const packageInfo = current.packageType && current.packageQuantity
                         ? `${current.packageType} x${current.packageQuantity}uni`
                         : "Unidad";

                     output += `🔴 ${current.name}\n`;
                     output += ` ${packageInfo}\n`;
                     output += `$${current.price}\n`;
                     if (current.unitPrice) output += `$${Math.round(current.unitPrice)} c/u\n`;
                     output += "\n";

                     i++;
                 }            
            }
        });

        navigator.clipboard.writeText(output);
        alert("¡Lista copiada al portapapeles!");
    };


    const [loadingQuintero, setLoadingQuintero] = useState(false);
    const [isImportConfirmOpen, setIsImportConfirmOpen] = useState(false);

    const handleImportQuintero = () => {
        setIsImportConfirmOpen(true);
    };

    const executeImportQuintero = async () => {
        setIsImportConfirmOpen(false);
        setLoadingQuintero(true);
        try {
            const quinteroProducts = await getQuinteroProducts();

            const currentIds = new Set(products.map(p => p.id));
            const newProducts = quinteroProducts.filter(p => !currentIds.has(p.id));

            if (newProducts.length === 0) {
                alert("Todos los productos de Quintero ya están en la lista.");
            } else {
                setProducts(prev => [...prev, ...newProducts]);
            }
        } catch (error) {
            console.error(error);
            alert("Error al importar productos.");
        } finally {
            setLoadingQuintero(false);
        }
    };

    const handleMoveProduct = (productId: string, direction: 'up' | 'down') => {
        if (search) return;

        setProducts(prev => {
            const newProducts = [...prev];
            const currentIndex = newProducts.findIndex(p => p.id === productId);
            if (currentIndex === -1) return prev;
            
            const p = newProducts[currentIndex];
            const prov = p.provider || 'Sin Asignar';

            let targetIndex = -1;
            if (direction === 'up') {
                for (let i = currentIndex - 1; i >= 0; i--) {
                    if ((newProducts[i].provider || 'Sin Asignar') === prov) {
                        targetIndex = i;
                        break;
                    }
                }
            } else {
                for (let i = currentIndex + 1; i < newProducts.length; i++) {
                    if ((newProducts[i].provider || 'Sin Asignar') === prov) {
                        targetIndex = i;
                        break;
                    }
                }
            }

            if (targetIndex !== -1) {
                [newProducts[currentIndex], newProducts[targetIndex]] = [newProducts[targetIndex], newProducts[currentIndex]];
            }
            
            return newProducts;
        });
    };

    return (
        <div className="space-y-6 pb-24 md:pb-0">
            {/* Header & Toolbars */}
            <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3 border-b border-zinc-200/70 pb-4 dark:border-white/[0.06]">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={onBack}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200/80 bg-white text-zinc-600 transition-colors hover:border-indigo-500/30 hover:text-indigo-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-white"
                            title="Volver a plantillas"
                        >
                            ←
                        </button>
                        <div className="min-w-0">
                            <h1 className="font-display text-xl md:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight truncate">
                                Editor de Catálogo
                            </h1>
                            <p className="font-mono text-[11px] text-zinc-400">
                                {activeCount} activos de {products.length} productos
                                {lastSaved ? ` · Borrador guardado ${lastSaved.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}` : ''}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Sticky Glass Toolbar */}
                <div className="sticky top-2 z-30 flex flex-wrap gap-2 items-center rounded-2xl border border-zinc-200/80 bg-white/95 p-2.5 shadow-sm backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0f111a]/95">
                    <div className="flex-1 min-w-[200px] relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" size={16} />
                        <input
                            type="text"
                            placeholder="Filtrar productos en el editor..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-zinc-50/80 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 text-sm transition-all"
                        />
                    </div>

                    <div className="md:hidden relative">
                        <button
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            className="p-2 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800"
                        >
                            <MoreVertical size={20} />
                        </button>
                        {isMobileMenuOpen && (
                            <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shadow-xl rounded-xl p-2 z-50 flex flex-col gap-1">
                                <div className="p-2 border-b border-zinc-200 dark:border-zinc-700 mb-1">
                                    <div className="text-xs font-bold text-zinc-500 mb-1.5">Destino Nuevos:</div>
                                    <button 
                                        onClick={() => setIsMobileDestinoOpen(!isMobileDestinoOpen)}
                                        className="w-full flex justify-between items-center bg-zinc-100 dark:bg-zinc-900 text-sm p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 outline-none text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                                    >
                                        <span className="truncate font-medium">{activeProviderForNew}</span>
                                        <ChevronDown size={14} className="text-zinc-400" />
                                    </button>
                                    {isMobileDestinoOpen && (
                                        <div className="mt-2 flex flex-col gap-0.5 bg-white dark:bg-zinc-800 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 p-1">
                                            {availableProviders.map(p => (
                                                <button
                                                    key={`mob-drop-${p}`}
                                                    onClick={() => { setActiveProviderForNew(p); setIsMobileDestinoOpen(false); }}
                                                    className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                                                        activeProviderForNew === p ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 font-bold' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 font-medium'
                                                    }`}
                                                >
                                                    {p}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <button onClick={() => { setIsAddModalOpen(true); setIsMobileMenuOpen(false); }} className="flex items-center gap-2 p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-700 text-sm text-zinc-800 dark:text-zinc-200 w-full text-left">
                                    <Search size={16} /> Buscar Modal
                                </button>
                                <button onClick={() => { setIsManualModalOpen(true); setIsMobileMenuOpen(false); }} className="flex items-center gap-2 p-2 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-900/30 text-sm text-purple-700 dark:text-purple-300 font-medium w-full text-left">
                                    <Plus size={16} /> Crear manual
                                </button>
                                <button onClick={() => { setIsGroupModalOpen(true); setIsMobileMenuOpen(false); }} className="flex items-center gap-2 p-2 rounded-lg hover:bg-orange-100 dark:hover:bg-orange-900/30 text-sm text-orange-700 dark:text-orange-300 font-medium w-full text-left">
                                    <FolderPlus size={16} /> Crear proveedor
                                </button>
                                <button onClick={() => { setIsImportProviderModalOpen(true); setIsMobileMenuOpen(false); }} className="flex items-center gap-2 p-2 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/30 text-sm text-indigo-700 dark:text-indigo-300 font-medium w-full text-left">
                                    <PackagePlus size={16} /> Importar proveedor
                                </button>
                                <div className="h-px w-full bg-zinc-200 dark:bg-zinc-700 my-1" />
                                <button onClick={() => { handleImportQuintero(); setIsMobileMenuOpen(false); }} disabled={loadingQuintero} className="flex items-center gap-2 p-2 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 text-sm text-blue-700 dark:text-blue-300 w-full text-left">
                                    <Package size={16} /> Quintero
                                </button>
                                <div className="h-px w-full bg-zinc-200 dark:bg-zinc-700 my-1" />
                                <button onClick={() => { handleCopyList(); setIsMobileMenuOpen(false); }} className="flex items-center gap-2 p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-700 text-sm text-zinc-800 dark:text-zinc-200 w-full text-left">
                                    <Copy size={16} /> Exportar
                                </button>
                                <button onClick={() => { handleResetDraft(); setIsMobileMenuOpen(false); }} className="flex items-center gap-2 p-2 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-sm text-red-600 dark:text-red-400 w-full text-left">
                                    <RotateCcw size={16} /> Limpiar Todo
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="hidden md:flex flex-wrap gap-2 items-center">
                        <button type="button" onClick={() => setIsAddModalOpen(true)} className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-xl text-xs font-semibold transition-colors">
                            <Search size={15} />
                            Buscar
                        </button>
                        <button type="button" onClick={() => setIsManualModalOpen(true)} className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-2 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 rounded-xl text-xs font-bold border border-purple-200 dark:border-purple-800 transition-colors">
                            <Plus size={15} />
                            Crear
                        </button>
                        <button type="button" onClick={() => setIsGroupModalOpen(true)} className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-2 bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-900/40 rounded-xl text-xs font-bold border border-orange-200 dark:border-orange-800 transition-colors">
                            <FolderPlus size={15} />
                            Proveedor
                        </button>
                        <button type="button" onClick={() => setIsImportProviderModalOpen(true)} className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-2 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 rounded-xl text-xs font-bold border border-indigo-200 dark:border-indigo-500/30 transition-colors">
                            <PackagePlus size={15} />
                            Importar Proveedor
                        </button>

                        {/* Selector Destino Nuevos */}
                        <div className="relative shrink-0">
                            <button 
                                type="button"
                                onClick={() => setIsDestinoDropdownOpen(!isDestinoDropdownOpen)}
                                className="whitespace-nowrap flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800/80 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                            >
                                <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Destino:</span>
                                <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 truncate max-w-[110px]">{activeProviderForNew}</span>
                                <ChevronDown size={14} className="text-zinc-400" />
                            </button>

                            {isDestinoDropdownOpen && (
                                <>
                                    <div className="fixed inset-0 z-40" onClick={() => setIsDestinoDropdownOpen(false)} />
                                    <div className="absolute top-full left-0 mt-2 w-56 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shadow-xl rounded-xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                                        {availableProviders.map(p => (
                                            <button
                                                key={`desk-drop-${p}`}
                                                onClick={() => { setActiveProviderForNew(p); setIsDestinoDropdownOpen(false); }}
                                                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                                                    activeProviderForNew === p 
                                                    ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400' 
                                                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                                                }`}
                                            >
                                                {p}
                                            </button>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>

                        <button type="button" onClick={handleImportQuintero} disabled={loadingQuintero} className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-2 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50">
                            {loadingQuintero ? <Loader2 className="animate-spin" size={15} /> : <Package size={15} />}
                            Quintero
                        </button>

                        <button type="button" onClick={handleResetDraft} className="shrink-0 p-2 text-zinc-500 hover:text-red-500 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-900/20 rounded-xl transition-colors" title="Reiniciar todo (Borrar progreso)">
                            <RotateCcw size={15} />
                        </button>

                        <button type="button" onClick={handleCopyList} className="shrink-0 p-2 text-zinc-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-zinc-400 dark:hover:text-indigo-300 dark:hover:bg-indigo-500/15 rounded-xl transition-colors" title="Copiar Lista para WhatsApp">
                            <Copy size={16} />
                        </button>

                        <button type="button" onClick={() => onPublish(getSortedProductsToPublish())} className="shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl font-semibold transition-all hover:-translate-y-0.5 shadow-md shadow-indigo-500/25 text-xs active:scale-[0.98]">
                            <Save size={15} />
                            Guardar Catálogo
                        </button>
                    </div>
                </div>
            </div>

            {/* Render Groups (Accordions) */}
            <div className="space-y-4">
                {groupedProducts.map((group) => {
                    if (group.products.length === 0) return null;
                    const isCollapsed = collapsedGroups.has(group.name);
                    const dotColor =
                        group.name === 'Quintero'
                            ? 'bg-rose-500'
                            : group.name === 'Sin Asignar'
                            ? 'bg-zinc-400'
                            : 'bg-indigo-500';
                    const badgeColor =
                        group.name === 'Quintero'
                            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 ring-rose-500/20'
                            : group.name === 'Sin Asignar'
                            ? 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 ring-zinc-500/20'
                            : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 ring-indigo-500/20';

                    return (
                        <div key={group.name} className="rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden dark:border-white/[0.07] dark:bg-[#0f111a]/80">
                            {/* Refined Glass Accordion Header */}
                            <div 
                                onClick={() => toggleGroupCollapse(group.name)}
                                className="w-full flex items-center justify-between px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/80 dark:bg-white/[0.03] transition-colors hover:bg-zinc-100/80 dark:hover:bg-white/[0.05] cursor-pointer"
                            >
                                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                    <span className="text-zinc-400">
                                        {isCollapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                                    </span>
                                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} />
                                    <h3 className="font-display font-bold text-zinc-900 dark:text-white tracking-tight truncate">
                                        {group.name}
                                    </h3>
                                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-inset ${badgeColor}`}>
                                        {group.products.length}
                                    </span>
                                </div>
                                <div className="flex gap-0.5 items-center rounded-lg border border-zinc-200/80 bg-white/80 p-0.5 ml-4 dark:border-white/[0.08] dark:bg-white/[0.04]" onClick={e => e.stopPropagation()}>
                                    <button onClick={(e) => handleMoveGroup(e, group.name, 'up')} className="p-1 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white rounded-md transition-colors disabled:opacity-30" title="Mover Arriba" disabled={groupedProducts.findIndex(g => g.name === group.name) === 0}>
                                        <ChevronUp size={15} />
                                    </button>
                                    <div className="w-px h-3.5 bg-zinc-200 dark:bg-white/10"></div>
                                    <button onClick={(e) => handleMoveGroup(e, group.name, 'down')} className="p-1 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white rounded-md transition-colors disabled:opacity-30" title="Mover Abajo" disabled={groupedProducts.findIndex(g => g.name === group.name) === groupedProducts.length - 1}>
                                        <ChevronDown size={15} />
                                    </button>
                                </div>
                            </div>

                            {/* Body */}
                            {!isCollapsed && (
                                <>
                                    <div className="overflow-x-auto hidden md:block">
                                        <table className="w-full text-left border-collapse">
                                            <thead className="bg-zinc-50/60 dark:bg-white/[0.015] border-b border-zinc-200/70 dark:border-white/[0.05] font-mono text-[10px] uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                                                <tr>
                                                    <th className="px-4 py-3 font-semibold w-12 text-center">#</th>
                                                    <th className="px-4 py-3 font-semibold w-16 text-center">Orden</th>
                                                    <th className="px-4 py-3 font-semibold">Producto</th>
                                                    <th className="px-4 py-3 font-semibold w-36">Proveedor</th>
                                                    <th className="px-4 py-3 font-semibold w-48">Empaque</th>
                                                    <th className="px-4 py-3 font-semibold text-right">Unit.</th>
                                                    <th className="px-4 py-3 font-semibold">Venta</th>
                                                    <th className="px-4 py-3 font-semibold w-12 text-center"></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-zinc-100/90 dark:divide-white/[0.05]">
                                                {group.products.map((product, index) => (
                                                    <tr key={product.id} className={`group transition-colors ${!product.isActive ? 'bg-zinc-50/50 dark:bg-zinc-900/50 opacity-60 grayscale' : 'hover:bg-blue-50/50 dark:hover:bg-blue-900/10'}`}>
                                                        <td className="p-4 text-center">
                                                            <input type="checkbox" checked={product.isActive} onChange={() => handleToggleActive(product.id)} className="w-5 h-5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            <div className="flex flex-col items-center gap-0">
                                                                <button onClick={() => handleMoveProduct(product.id, 'up')} disabled={index === 0 || search !== ""} className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-30">
                                                                    <ChevronUp size={16} />
                                                                </button>
                                                                <button onClick={() => handleMoveProduct(product.id, 'down')} disabled={index === group.products.length - 1 || search !== ""} className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-30">
                                                                    <ChevronDown size={16} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                        <td className="p-4">
                                                            <input 
                                                                type="text" 
                                                                value={product.name} 
                                                                onChange={(e) => handleNameChange(product.id, e.target.value)}
                                                                className="w-full bg-transparent border-none p-0 font-medium text-zinc-900 dark:text-zinc-100 focus:ring-0 focus:outline-none"
                                                                placeholder="Nombre del producto"
                                                            />
                                                            <div className="text-xs text-zinc-400 font-mono">ID: {product.id.substring(0, 8)}</div>
                                                        </td>
                                                        <td className="p-4">
                                                            <div className="relative inline-flex items-center bg-zinc-50 dark:bg-zinc-800/50 rounded-lg w-full border border-zinc-200 dark:border-zinc-700">
                                                                <select value={product.provider || 'Sin Asignar'} onChange={(e) => handleProviderChange(product.id, e.target.value)} className="appearance-none bg-transparent border-none text-sm font-medium text-zinc-700 dark:text-zinc-300 w-full pl-3 pr-8 py-1.5 outline-none cursor-pointer focus:ring-0">
                                                                    {availableProviders.map(p => <option key={p} value={p}>{p}</option>)}
                                                                </select>
                                                                <ChevronDown size={14} className="absolute right-2 text-zinc-400 pointer-events-none" />
                                                            </div>
                                                        </td>
                                                        <td className="p-4">
                                                            <div className="flex items-center bg-zinc-50 dark:bg-zinc-800/50 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700">
                                                                <div className="relative flex-1">
                                                                    <select value={product.packageType || 'Unidad'} onChange={(e) => handlePackageTypeChange(product.id, e.target.value)} className="appearance-none bg-transparent border-none text-xs font-bold text-zinc-700 dark:text-zinc-300 w-full pl-2 pr-6 py-1.5 outline-none cursor-pointer focus:ring-0">
                                                                        <option value="Unidad">Uni</option>
                                                                        <option value="Fraccion">Frac</option>
                                                                        <option value="Display">Disp</option>
                                                                        <option value="Tira">Tira</option>
                                                                        <option value="Bolsa">Bol</option>
                                                                        <option value="Caja">Caja</option>
                                                                        <option value="Carton">Cart</option>
                                                                    </select>
                                                                    <ChevronDown size={12} className="absolute right-1 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                                                                </div>
                                                                <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-700"></div>
                                                                <div className="flex items-center px-1.5 bg-white dark:bg-zinc-900">
                                                                    <span className="text-zinc-400 font-bold text-[10px]">x</span>
                                                                    <input type="number" value={product.packageQuantity || 1} onChange={(e) => handlePackageQuantityChange(product.id, e.target.value)} className="w-10 bg-transparent border-none text-xs font-black text-zinc-700 dark:text-zinc-300 text-center outline-none py-1.5 focus:ring-0 p-0" />
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 text-right text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                                                            {product.unitPrice ? `$${product.unitPrice.toLocaleString('es-AR', { maximumFractionDigits: 0 })}` : '—'}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <div className="relative max-w-[120px]">
                                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-mono text-xs">$</span>
                                                                <input type="number" value={product.price} onChange={(e) => handlePriceChange(product.id, e.target.value)} className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-zinc-200/80 dark:border-white/10 bg-zinc-50/60 dark:bg-white/[0.03] text-zinc-900 dark:text-white font-mono tabular-nums font-bold text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none" />
                                                            </div>
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            <button onClick={() => handleRemoveProduct(product.id)} className="text-zinc-400 hover:text-red-500 transition-colors" title="Eliminar">
                                                                <Trash2 size={18} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mobile Cards For Group */}
                                    <div className="md:hidden flex flex-col gap-3 p-3 bg-zinc-50 dark:bg-zinc-900/30">
                                        {group.products.map((product, index) => (
                                            <div key={`mobile-${product.id}`} className={`bg-white dark:bg-zinc-800 rounded-2xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-700 ${!product.isActive ? 'opacity-60 grayscale bg-zinc-50 dark:bg-zinc-800/80' : ''}`}>
                                                <div className="flex justify-between items-start mb-4">
                                                    <div className="flex gap-3 items-start pr-2">
                                                        <input type="checkbox" checked={product.isActive} onChange={() => handleToggleActive(product.id)} className="w-6 h-6 rounded border-zinc-300 text-blue-600 mt-0.5" />
                                                        <div className="flex-1">
                                                            <input 
                                                                type="text" 
                                                                value={product.name} 
                                                                onChange={(e) => handleNameChange(product.id, e.target.value)}
                                                                className="w-full bg-transparent border-none p-0 font-bold text-lg text-zinc-900 dark:text-zinc-100 leading-tight focus:ring-0 focus:outline-none"
                                                                placeholder="Nombre del producto"
                                                            />
                                                            <div className="text-xs text-zinc-400 font-mono mt-1">ID: {product.id.substring(0, 8)}</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-col gap-1">
                                                        <button onClick={() => handleMoveProduct(product.id, 'up')} disabled={index === 0 || search !== ""} className="p-1.5 text-zinc-400 hover:text-zinc-900 disabled:opacity-30 rounded-lg bg-zinc-50 dark:bg-zinc-900">
                                                            <ChevronUp size={16} />
                                                        </button>
                                                        <button onClick={() => handleMoveProduct(product.id, 'down')} disabled={index === group.products.length - 1 || search !== ""} className="p-1.5 text-zinc-400 hover:text-zinc-900 disabled:opacity-30 rounded-lg bg-zinc-50 dark:bg-zinc-900">
                                                            <ChevronDown size={16} />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2 mb-5">
                                                    {/* Provider Badge */}
                                                    <div className="relative inline-flex items-center bg-orange-50 dark:bg-orange-900/20 border border-orange-200/50 dark:border-orange-800/30 rounded-lg">
                                                        <div className="pointer-events-none absolute left-2 flex items-center">
                                                            <FolderPlus size={12} className="text-orange-500" />
                                                        </div>
                                                        <select 
                                                            value={product.provider || 'Sin Asignar'} 
                                                            onChange={(e) => handleProviderChange(product.id, e.target.value)} 
                                                            className="appearance-none bg-transparent border-none text-xs font-bold text-orange-700 dark:text-orange-300 pl-6 pr-6 py-1.5 outline-none cursor-pointer focus:ring-0"
                                                        >
                                                            {availableProviders.map(p => <option key={p} value={p}>{p}</option>)}
                                                        </select>
                                                        <div className="pointer-events-none absolute right-2 flex items-center">
                                                            <ChevronDown size={12} className="text-orange-400" />
                                                        </div>
                                                    </div>

                                                    {/* Package Badge Group */}
                                                    <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg overflow-hidden">
                                                        <div className="relative flex items-center">
                                                            <div className="pointer-events-none absolute left-2 flex items-center">
                                                                <Package size={12} className="text-zinc-400" />
                                                            </div>
                                                            <select 
                                                                value={product.packageType || 'Unidad'} 
                                                                onChange={(e) => handlePackageTypeChange(product.id, e.target.value)} 
                                                                className="appearance-none bg-transparent border-none text-xs font-bold text-zinc-700 dark:text-zinc-300 pl-6 pr-6 py-1.5 outline-none cursor-pointer focus:ring-0"
                                                            >
                                                                <option value="Unidad">Unidad</option>
                                                                <option value="Fraccion">Fracción</option>
                                                                <option value="Display">Display</option>
                                                                <option value="Tira">Tira</option>
                                                                <option value="Bolsa">Bolsa</option>
                                                                <option value="Caja">Caja</option>
                                                                <option value="Carton">Cartón</option>
                                                            </select>
                                                            <div className="pointer-events-none absolute right-2 flex items-center">
                                                                <ChevronDown size={12} className="text-zinc-400" />
                                                            </div>
                                                        </div>
                                                        <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-700"></div>
                                                        <div className="flex items-center px-2 bg-zinc-50 dark:bg-zinc-800/50">
                                                            <span className="text-zinc-400 font-bold text-[10px]">x</span>
                                                            <input 
                                                                type="number" 
                                                                value={product.packageQuantity || 1} 
                                                                onChange={(e) => handlePackageQuantityChange(product.id, e.target.value)} 
                                                                className="w-8 bg-transparent border-none text-xs font-black text-zinc-700 dark:text-zinc-300 text-center outline-none py-1.5 focus:ring-0 p-0" 
                                                            />
                                                        </div>
                                                    </div>
                                                    
                                                    <div className="flex-1"></div>

                                                    {/* Trash Action */}
                                                    <button onClick={() => handleRemoveProduct(product.id)} className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors flex items-center justify-center border border-transparent hover:border-red-200 dark:hover:border-red-800/50">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>

                                                <div className="pt-4 border-t border-zinc-100 dark:border-zinc-700/50">
                                                    <div className="flex items-center justify-between">
                                                        <div className="text-xs text-zinc-500 flex flex-col">
                                                            <span className="uppercase tracking-wider font-bold opacity-70">Unitario</span>
                                                            <span className="font-mono mt-0.5 text-zinc-400">
                                                                {product.unitPrice ? `$${product.unitPrice.toLocaleString('es-AR', { maximumFractionDigits: 0 })}` : '—'}
                                                            </span>
                                                        </div>
                                                        <div className="text-right">
                                                            <div className="relative">
                                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-500 dark:text-blue-400 font-black text-lg">$</span>
                                                                <input type="number" value={product.price} onChange={(e) => handlePriceChange(product.id, e.target.value)} className="w-32 pl-8 pr-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800/50 bg-blue-50/50 dark:bg-blue-900/10 font-black text-xl text-right text-blue-700 dark:text-blue-400 focus:bg-blue-50 focus:ring-2 focus:ring-blue-500 outline-none transition-all" />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    );
                })}
                
                {filteredProducts.length === 0 && (
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 p-12 text-center text-zinc-400 shadow-sm">
                        No se encontraron productos con estos filtros.
                    </div>
                )}
            </div>

            {/* Modals rendered via Portal into document.body so they always center in viewport */}
            {typeof document !== "undefined" &&
                isImportConfirmOpen &&
                createPortal(
                    <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 backdrop-blur-xs">
                        <div className="animate-fade-up bg-white dark:bg-[#11131d] rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-zinc-200/80 dark:border-white/10 p-6 text-center">
                            <div className="mx-auto w-12 h-12 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4">
                                <PackageOpen size={24} />
                            </div>
                            <h3 className="font-display font-bold text-lg text-zinc-900 dark:text-white mb-2">¿Importar Quintero?</h3>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">Agregarás automáticamente los productos bajo stock trackeado al panel. Se clasificarán en "Quintero".</p>
                            <div className="flex gap-3 w-full">
                                <button type="button" onClick={() => setIsImportConfirmOpen(false)} className="flex-1 px-4 py-2.5 bg-zinc-100 dark:bg-white/[0.06] hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-700 dark:text-zinc-200 font-semibold rounded-xl transition-colors text-sm">Cancelar</button>
                                <button type="button" onClick={executeImportQuintero} className="flex-1 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow transition-colors text-sm">Importar</button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            {typeof document !== "undefined" &&
                isGroupModalOpen &&
                createPortal(
                    <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 backdrop-blur-xs">
                        <div className="animate-fade-up bg-white dark:bg-[#11131d] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-zinc-200/80 dark:border-white/10 p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-display font-bold text-lg text-zinc-900 dark:text-white flex items-center gap-2">
                                    <FolderPlus size={20} className="text-orange-500"/> Nuevo Proveedor
                                </h3>
                                <button type="button" onClick={() => setIsGroupModalOpen(false)} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white"><X size={18} /></button>
                            </div>
                            <input type="text" autoFocus placeholder="Ej: Distribuidora Norte" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleCreateGroup(); }} className="w-full px-4 py-2.5 border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white placeholder:text-zinc-400 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 mb-5 outline-none text-sm" />
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setIsGroupModalOpen(false)} className="px-4 py-2 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white font-medium">Cancelar</button>
                                <button type="button" onClick={handleCreateGroup} disabled={!newGroupName.trim()} className="px-4 py-2 bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white rounded-xl font-semibold text-sm">Crear Proveedor</button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            {typeof document !== "undefined" &&
                isAddModalOpen &&
                createPortal(
                    <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 backdrop-blur-xs">
                        <div className="animate-fade-up bg-white dark:bg-[#11131d] rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-zinc-200/80 dark:border-white/10 flex flex-col max-h-[80vh]">
                            <div className="flex items-center gap-3 p-4 border-b border-zinc-200/70 dark:border-white/[0.07] bg-zinc-50/80 dark:bg-white/[0.02]">
                                <Search className="text-zinc-400 shrink-0" size={18} />
                                <input autoFocus type="text" placeholder="Buscar producto para agregar..." value={productSearch} onChange={(e) => handleSearchProducts(e.target.value)} className="flex-1 bg-transparent border-none focus:ring-0 outline-none text-zinc-900 dark:text-white placeholder:text-zinc-400 text-base" />
                                <div className="w-5">{isSearching && <Loader2 className="animate-spin text-indigo-500" size={18} />}</div>
                                <button type="button" onClick={() => setIsAddModalOpen(false)} className="p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-lg transition-colors"><X size={20} /></button>
                            </div>
                            <div className="overflow-y-auto flex-1 p-2">
                                {searchResults.length > 0 ? (
                                    <ul className="space-y-1">
                                        {searchResults.map((result) => (
                                            <li key={result.id} className="flex items-center justify-between p-3 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/10 rounded-xl cursor-pointer transition-colors" onClick={() => handleAddProduct(result)}>
                                                <div className="pr-4 min-w-0">
                                                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">{result.name}</div>
                                                    <div className="text-xs text-zinc-500 flex gap-2 mt-0.5"><span className="px-1.5 py-0.5 bg-zinc-100 dark:bg-white/[0.06] rounded text-zinc-600 dark:text-zinc-300">{result.category}</span><span className="font-mono">#{result.id.substring(0, 7)}</span></div>
                                                </div>
                                                <button type="button" className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 rounded-lg font-semibold text-xs transition-colors"><Plus size={14} />Agregar</button>
                                            </li>
                                        ))}
                                    </ul>
                                ) : productSearch.length > 0 ? (
                                    <div className="text-center p-10 text-zinc-500 flex flex-col items-center">
                                        <Package size={40} className="text-zinc-300 dark:text-zinc-700 mb-3" />
                                        <p className="text-sm">No hay resultados para "{productSearch}"</p>
                                        <button type="button" onClick={() => { setIsAddModalOpen(false); setIsManualModalOpen(true); setManualProduct(prev => ({ ...prev, name: productSearch })); }} className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs transition-colors">Crear "{productSearch}" manualmente</button>
                                    </div>
                                ) : (
                                    <div className="text-center p-10 text-xs text-zinc-400">
                                        Escribí el nombre de un producto para buscar en el catálogo.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            {typeof document !== "undefined" &&
                isManualModalOpen &&
                createPortal(
                    <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 backdrop-blur-xs">
                        <div className="animate-fade-up bg-white dark:bg-[#11131d] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-zinc-200/80 dark:border-white/10">
                            <div className="flex items-center justify-between p-4 border-b border-zinc-200/70 dark:border-white/[0.07] bg-purple-50/70 dark:bg-purple-500/10">
                                <h2 className="font-display font-bold text-lg text-purple-900 dark:text-purple-100 flex items-center gap-2"><Plus size={18} className="text-purple-600 dark:text-purple-400" />Crear Producto Manual</h2>
                                <button type="button" onClick={() => setIsManualModalOpen(false)} className="p-1.5 rounded-lg text-purple-500 hover:bg-purple-100 dark:hover:bg-purple-500/20"><X size={18} /></button>
                            </div>
                            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                                <div>
                                    <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Nombre del Producto *</label>
                                    <input type="text" autoFocus value={manualProduct.name} onChange={e => setManualProduct({ ...manualProduct, name: e.target.value })} placeholder="Ej: Jabón Ala Matic" className="w-full px-3.5 py-2.5 border border-zinc-200 dark:border-white/10 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white placeholder:text-zinc-400 outline-none text-sm" />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Categoría</label>
                                        <select value={manualProduct.category} onChange={e => setManualProduct({ ...manualProduct, category: e.target.value })} className="w-full px-3 py-2.5 border border-zinc-200 dark:border-white/10 rounded-xl bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none text-sm">
                                            <option value="General" className="text-zinc-900">General</option>
                                            <option value="Limpieza" className="text-zinc-900">Limpieza</option>
                                            <option value="Almacén" className="text-zinc-900">Almacén</option>
                                            <option value="Bebidas" className="text-zinc-900">Bebidas</option>
                                            <option value="Frescos" className="text-zinc-900">Frescos</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Precio Venta (Opcional)</label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-mono">$</span>
                                            <input type="number" value={manualProduct.price} onChange={e => setManualProduct({ ...manualProduct, price: e.target.value })} className="w-full pl-7 pr-3 py-2.5 border border-zinc-200 dark:border-white/10 rounded-xl bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none font-mono text-sm" />
                                        </div>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4 bg-zinc-50/80 dark:bg-white/[0.03] p-3.5 rounded-xl border border-zinc-200/70 dark:border-white/[0.06]">
                                    <div>
                                        <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Empaque</label>
                                        <select value={manualProduct.packageType} onChange={e => setManualProduct({ ...manualProduct, packageType: e.target.value })} className="w-full px-2.5 py-2 border border-zinc-200 dark:border-white/10 rounded-lg bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-sm">
                                            <option value="Unidad">Unidad</option><option value="Fraccion">Fracción</option><option value="Display">Display</option><option value="Tira">Tira</option><option value="Bolsa">Bolsa</option><option value="Caja">Caja</option><option value="Carton">Cartón</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Cant. por {manualProduct.packageType}</label>
                                        <input type="number" value={manualProduct.packageQuantity} onChange={e => setManualProduct({ ...manualProduct, packageQuantity: parseInt(e.target.value) || 1 })} className="w-full px-2.5 py-2 border border-zinc-200 dark:border-white/10 rounded-lg bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-sm font-mono" />
                                    </div>
                                </div>
                                <div className="pt-1">
                                    <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Variantes Rápidas (Opcional)</label>
                                    <div className="flex gap-2">
                                        <input type="text" value={manualProduct.newVariant} onChange={e => setManualProduct({ ...manualProduct, newVariant: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddVariant(); } }} placeholder="Ej: Lavanda" className="flex-1 px-3 py-2 border border-zinc-200 dark:border-white/10 rounded-xl bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white placeholder:text-zinc-400 outline-none text-sm" />
                                        <button type="button" onClick={handleAddVariant} className="px-3.5 py-2 bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 rounded-xl text-xs font-bold">Añadir</button>
                                    </div>
                                    {manualProduct.variants.length > 0 && (
                                        <div className="flex flex-wrap gap-2 mt-3 p-3 bg-purple-50 dark:bg-purple-500/10 rounded-xl border border-purple-200/70 dark:border-purple-500/20">
                                            {manualProduct.variants.map((v, i) => (
                                                <span key={i} className="flex items-center gap-1 bg-white dark:bg-zinc-900 px-2.5 py-1 rounded-lg text-xs font-semibold text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30">
                                                    {v}
                                                    <button type="button" onClick={() => handleRemoveVariant(i)} className="hover:text-purple-900 dark:hover:text-purple-100"><X size={12} /></button>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="p-4 border-t border-zinc-200/70 dark:border-white/[0.07] bg-zinc-50/70 dark:bg-white/[0.02] flex justify-end gap-2">
                                <button type="button" onClick={() => setIsManualModalOpen(false)} className="px-4 py-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white">Cancelar</button>
                                <button type="button" onClick={handleCreateManual} disabled={!manualProduct.name} className="px-4 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-500 rounded-xl disabled:opacity-40 transition-colors">
                                    {manualProduct.variants.length > 0 ? `Crear ${manualProduct.variants.length} Productos` : 'Crear Producto'}
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            {isImportProviderModalOpen && (
                <ImportProviderModal
                    existingProductIds={new Set(products.map((p) => p.id))}
                    onImport={(imported) => {
                        setProducts((prev) => {
                            const existing = new Set(prev.map((p) => p.id));
                            const unique = imported.filter((p) => !existing.has(p.id));
                            return [...prev, ...unique];
                        });
                    }}
                    onClose={() => setIsImportProviderModalOpen(false)}
                />
            )}

            {/* Mobile Sticky Footer */}
            <div className="md:hidden fixed bottom-0 left-0 right-0 py-3 px-4 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 flex justify-between items-center z-40 shadow-[0_-8px_20px_-3px_rgba(0,0,0,0.08)]">
                <div className="flex items-center">
                    <div className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800/50 flex flex-col items-center justify-center min-w-[3.5rem]">
                        <span className="font-black text-lg leading-none">{activeCount}</span>
                        <span className="text-[9px] font-black uppercase tracking-wider opacity-80 mt-0.5">Activos</span>
                    </div>
                </div>
                <div className="flex gap-2.5">
                    <button onClick={handleSaveDraft} className="px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 rounded-xl font-bold text-sm transition-colors shadow-sm">
                        Guardar
                    </button>
                    <button onClick={() => onPublish(getSortedProductsToPublish())} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-600/30 text-sm flex items-center gap-2">
                        Lanzar 🚀
                    </button>
                </div>
            </div>
        </div>
    );
}

