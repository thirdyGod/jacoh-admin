'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { AppButton } from '@/components/shared/app-button';
import { DataTable, type Column } from '@/components/shared/data-table';
import { OrgBadge } from '@/components/shared/org-badge';
import { StatusBadge } from '@/components/shared/status-badge';
import { SearchInput } from '@/components/shared/search-input';
import { FilterBar, type FilterGroup } from '@/components/shared/filter-bar';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import * as productService from '@/lib/services/product.service';
import * as orgService from '@/lib/services/organization.service';
import type { Product, Category, Organization, ProductFormInput, VariantFormInput } from '@/types';
import { formatCurrency, calculateMargin } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import {
  Package,
  Plus,
  Pencil,
  Power,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

interface ProductWithMeta extends Product {
  orgName: string;
  orgCode: string;
  categoryName: string;
  variantCount: number;
}

export default function ProductsPage() {
  const { selectedOrgId } = useAuth();
  const [products, setProducts] = useState<ProductWithMeta[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgFilter, setSelectedOrgFilter] = useState('all');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form fields
  const [formOrgId, setFormOrgId] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState<number>(0);
  const [formCost, setFormCost] = useState<number>(0);
  const [formVariants, setFormVariants] = useState<VariantFormInput[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Confirm Deactivate State
  const [confirmProduct, setConfirmProduct] = useState<Product | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Sync global topbar org filter
  useEffect(() => {
    if (selectedOrgId) {
      setSelectedOrgFilter(selectedOrgId);
    }
  }, [selectedOrgId]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [prods, orgList, cats, variants] = await Promise.all([
        productService.getProducts(),
        orgService.getOrganizations(),
        productService.getCategories(),
        productService.getAllProductVariants(),
      ]);

      setOrgs(orgList);
      setCategories(cats);

      const mapped: ProductWithMeta[] = prods.map((p) => {
        const org = orgList.find((o) => o.organization_id === p.organization_id);
        const cat = cats.find((c) => c.category_id === p.category_id);
        const pVariants = variants.filter((v) => v.product_id === p.product_id);
        return {
          ...p,
          orgName: org?.org_name ?? 'Unknown',
          orgCode: org?.org_code ?? 'HAIR',
          categoryName: cat?.category_name ?? 'General',
          variantCount: pVariants.length,
        };
      });

      setProducts(mapped);
    } catch {
      toast.error('Failed to load products');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Available categories for selected org in modal
  const formOrgCategories = useMemo(() => {
    if (!formOrgId) return categories;
    return categories.filter((c) => c.organization_id === formOrgId);
  }, [categories, formOrgId]);

  const handleOpenAdd = () => {
    setEditingProduct(null);
    const defaultOrg = orgs[0]?.organization_id || '';
    setFormOrgId(defaultOrg);
    const orgCats = categories.filter((c) => c.organization_id === defaultOrg);
    setFormCategoryId(orgCats[0]?.category_id || '');
    setFormSku('');
    setFormName('');
    setFormBrand('JACOH');
    setFormDescription('');
    setFormPrice(500);
    setFormCost(250);
    setFormVariants([
      { size: 'Standard', color: 'Default', sku_suffix: '-STD' },
    ]);
    setIsModalOpen(true);
  };

  const handleOpenEdit = async (prod: Product) => {
    setEditingProduct(prod);
    setFormOrgId(prod.organization_id);
    setFormCategoryId(prod.category_id);
    setFormSku(prod.sku);
    setFormName(prod.name);
    setFormBrand(prod.brand);
    setFormDescription(prod.description);
    setFormPrice(prod.price);
    setFormCost(prod.cost);

    const existingVars = await productService.getProductVariants(prod.product_id);
    setFormVariants(
      existingVars.length > 0
        ? existingVars.map((v) => ({ size: v.size, color: v.color, sku_suffix: v.sku_suffix }))
        : [{ size: 'Standard', color: 'Default', sku_suffix: '-STD' }]
    );
    setIsModalOpen(true);
  };

  const handleAddVariantRow = () => {
    setFormVariants([
      ...formVariants,
      { size: '', color: '', sku_suffix: `-${formVariants.length + 1}` },
    ]);
  };

  const handleRemoveVariantRow = (idx: number) => {
    if (formVariants.length <= 1) {
      toast.error('Product must have at least one variant or size configuration.');
      return;
    }
    setFormVariants(formVariants.filter((_, i) => i !== idx));
  };

  const handleVariantChange = (idx: number, field: keyof VariantFormInput, val: string) => {
    const updated = [...formVariants];
    updated[idx] = { ...updated[idx], [field]: val };
    setFormVariants(updated);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formSku.trim() || !formOrgId || !formCategoryId) {
      toast.error('Please fill in all required fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      const inputData: ProductFormInput = {
        organization_id: formOrgId,
        category_id: formCategoryId,
        sku: formSku.trim().toUpperCase(),
        name: formName.trim(),
        brand: formBrand.trim() || 'JACOH',
        description: formDescription.trim(),
        price: Number(formPrice),
        cost: Number(formCost),
        image_url: editingProduct ? editingProduct.image_url : `/products/${formSku.toLowerCase()}.png`,
        variants: formVariants,
      };

      if (editingProduct) {
        await productService.updateProduct(editingProduct.product_id, inputData);
        toast.success(`Product "${inputData.name}" updated successfully.`);
      } else {
        await productService.createProduct(inputData);
        toast.success(`Product "${inputData.name}" added to catalog.`);
      }

      setIsModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = (prod: Product) => {
    setConfirmProduct(prod);
    setIsConfirmOpen(true);
  };

  const handleConfirmToggle = async () => {
    if (!confirmProduct) return;
    try {
      if (confirmProduct.status === 'active') {
        await productService.deactivateProduct(confirmProduct.product_id);
        toast.warning(`Product "${confirmProduct.name}" deactivated.`);
      } else {
        await productService.reactivateProduct(confirmProduct.product_id);
        toast.success(`Product "${confirmProduct.name}" reactivated.`);
      }
      setIsConfirmOpen(false);
      setConfirmProduct(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update product status.');
    }
  };

  const handleRequestDelete = (prod: Product) => {
    setDeleteTarget(prod);
    setIsDeleteOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await productService.deleteProduct(deleteTarget.product_id);
      toast.success(`Product "${deleteTarget.name}" permanently deleted.`);
      setIsDeleteOpen(false);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  // Filtered & Searched data
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Search
      const matchesSearch =
        searchQuery === '' ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.brand.toLowerCase().includes(searchQuery.toLowerCase());

      // Org filter
      const matchesOrg =
        selectedOrgFilter === 'all' || p.organization_id === selectedOrgFilter;

      // Category filter
      const matchesCat =
        selectedCategoryFilter === 'all' || p.category_id === selectedCategoryFilter;

      // Status filter
      const matchesStatus =
        selectedStatusFilter === 'all' || p.status === selectedStatusFilter;

      return matchesSearch && matchesOrg && matchesCat && matchesStatus;
    });
  }, [products, searchQuery, selectedOrgFilter, selectedCategoryFilter, selectedStatusFilter]);

  // Filters configuration for FilterBar
  const filterGroups: FilterGroup[] = [
    {
      id: 'org',
      label: 'Organization',
      allLabel: 'All Organizations',
      value: selectedOrgFilter,
      onChange: setSelectedOrgFilter,
      options: orgs.map((o) => ({ label: o.org_name, value: o.organization_id })),
    },
    {
      id: 'category',
      label: 'Category',
      allLabel: 'All Categories',
      value: selectedCategoryFilter,
      onChange: setSelectedCategoryFilter,
      options: categories.map((c) => ({ label: c.category_name, value: c.category_id })),
    },
    {
      id: 'status',
      label: 'Status',
      allLabel: 'All Statuses',
      value: selectedStatusFilter,
      onChange: setSelectedStatusFilter,
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
      ],
    },
  ];

  const resetFilters = () => {
    setSelectedOrgFilter('all');
    setSelectedCategoryFilter('all');
    setSelectedStatusFilter('all');
    setSearchQuery('');
  };

  const columns: Column<ProductWithMeta>[] = [
    {
      key: 'sku',
      header: 'SKU / Code',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-[#5A1A2E] bg-[#5A1A2E]/5 px-2.5 py-1 rounded whitespace-nowrap inline-block">
          {p.sku}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Product Name & Brand',
      sortable: true,
      className: 'min-w-[200px]',
      render: (p) => (
        <div>
          <p className="font-semibold text-[#2B1A1F] text-xs sm:text-sm">{p.name}</p>
          <p className="text-[11px] text-[#6B5A5F]">
            {p.brand} • <span className="text-[#D4622B] font-medium">{p.variantCount} variant(s)</span>
          </p>
        </div>
      ),
    },
    {
      key: 'orgName',
      header: 'Organization',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (p) => <OrgBadge orgCode={p.orgCode} orgName={p.orgName} />,
    },
    {
      key: 'categoryName',
      header: 'Category',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (p) => <span className="text-xs text-[#2B1A1F] font-medium">{p.categoryName}</span>,
    },
    {
      key: 'price',
      header: 'Pricing & Margin',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (p) => {
        const margin = calculateMargin(p.price, p.cost);
        return (
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs sm:text-sm text-[#5A1A2E]">
                {formatCurrency(p.price)}
              </span>
              <span className="text-[10px] text-[#6B5A5F]">Cost: {formatCurrency(p.cost)}</span>
            </div>
            <div className="flex items-center gap-1 text-[10px]">
              <span
                className={`font-semibold px-1.5 py-0.2 rounded inline-flex items-center gap-0.5 ${
                  margin >= 40
                    ? 'text-[#4F7A5A] bg-[#4F7A5A]/10'
                    : 'text-[#C98A1B] bg-[#C98A1B]/10'
                }`}
              >
                <TrendingUp className="w-2.5 h-2.5" />
                {margin}% margin
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      className: 'whitespace-nowrap',
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <div className="flex items-center justify-end gap-1.5">
          <AppButton
            variant="ghost"
            size="sm"
            onClick={() => handleOpenEdit(p)}
            className="h-8 px-2 text-xs text-[#5A1A2E]"
            title="Edit product"
          >
            <Pencil className="w-3.5 h-3.5 mr-1" />
            Edit
          </AppButton>
          <AppButton
            variant={p.status === 'active' ? 'ghost' : 'secondary'}
            size="sm"
            onClick={() => handleToggleStatus(p)}
            className={`h-8 px-2 text-xs ${
              p.status === 'active'
                ? 'text-[#B3382C] hover:bg-[#B3382C]/10'
                : 'text-[#4F7A5A] border-[#4F7A5A]'
            }`}
            title={p.status === 'active' ? 'Deactivate product' : 'Reactivate product'}
          >
            <Power className="w-3.5 h-3.5" />
          </AppButton>
          <AppButton
            variant="ghost"
            size="sm"
            onClick={() => handleRequestDelete(p)}
            className="h-8 px-2 text-xs text-[#B3382C] hover:bg-[#B3382C]/10"
            title="Permanently delete product"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </AppButton>
        </div>
      ),
    },
  ];

  const currentMargin = calculateMargin(formPrice, formCost);

  return (
    <div>
      <PageHeader
        title="Products / Services"
        subtitle="Centralized catalog management, SKU pricing, and variant matrix"
        breadcrumbs={[{ label: 'Catalog' }, { label: 'Products / Services' }]}
        action={
          <AppButton variant="primary" size="md" onClick={handleOpenAdd}>
            <Plus className="w-4 h-4 mr-1.5" />
            Add Product
          </AppButton>
        }
      />

      {/* Filter and Search Bar */}
      <div className="mb-5 bg-white p-4 rounded-xl border border-[#E6DCD0] shadow-2xs">
        <FilterBar filters={filterGroups} onReset={resetFilters}>
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search by product name, SKU, or brand..."
          />
        </FilterBar>
      </div>

      {/* Products DataTable */}
      <DataTable
        columns={columns}
        data={filteredProducts}
        keyField="product_id"
        isLoading={isLoading}
        pageSize={10}
        emptyState={{
          title: 'No products found',
          description: 'No catalog products match your search or filter criteria.',
          actionLabel: 'Add First Product',
          onAction: handleOpenAdd,
        }}
      />

      {/* Add / Edit Product Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-2xl bg-white border-[#E6DCD0] p-6 rounded-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2 text-[#5A1A2E] font-bold text-lg">
              <Package className="w-5 h-5 text-[#D4622B]" />
              {editingProduct ? 'Edit Catalog Product' : 'Add New Product'}
            </div>
            <DialogDescription className="text-xs text-[#6B5A5F]">
              Configure product details, organization assignment, pricing margins, and variant matrix.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="space-y-4 mt-2">
            {/* Row 1: Org & Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Organization <span className="text-[#D4622B]">*</span>
                </label>
                <select
                  value={formOrgId}
                  onChange={(e) => {
                    const newOrg = e.target.value;
                    setFormOrgId(newOrg);
                    const cats = categories.filter((c) => c.organization_id === newOrg);
                    if (cats.length > 0) setFormCategoryId(cats[0].category_id);
                  }}
                  disabled={!!editingProduct}
                  className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-semibold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B] disabled:bg-stone-100"
                >
                  {orgs.map((o) => (
                    <option key={o.organization_id} value={o.organization_id}>
                      {o.org_name} ({o.org_code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Category <span className="text-[#D4622B]">*</span>
                </label>
                <select
                  value={formCategoryId}
                  onChange={(e) => setFormCategoryId(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-semibold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                >
                  {formOrgCategories.map((c) => (
                    <option key={c.category_id} value={c.category_id}>
                      {c.category_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: SKU, Name, Brand */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  SKU Code <span className="text-[#D4622B]">*</span>
                </label>
                <input
                  type="text"
                  value={formSku}
                  onChange={(e) => setFormSku(e.target.value)}
                  placeholder="e.g. HAIR-011"
                  className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-mono uppercase text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Product Name <span className="text-[#D4622B]">*</span>
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Premium Matte Pomade"
                  className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                Brand / Line Name
              </label>
              <input
                type="text"
                value={formBrand}
                onChange={(e) => setFormBrand(e.target.value)}
                placeholder="e.g. JACOH Barber Pro"
                className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                Description
              </label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={2}
                placeholder="Detailed specifications and characteristics..."
                className="w-full p-2.5 bg-white border border-[#E6DCD0] rounded-lg text-xs text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
              />
            </div>

            {/* Row 3: Pricing and Live Margin Calculation */}
            <div className="p-3.5 bg-[#FBF8F3] border border-[#E6DCD0] rounded-xl space-y-3">
              <span className="text-xs font-bold text-[#5A1A2E] block">
                Financials & Profit Margin
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-semibold text-[#6B5A5F] mb-1">
                    Selling Price (PHP ₱) <span className="text-[#D4622B]">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-semibold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#6B5A5F] mb-1">
                    Cost of Goods (PHP ₱) <span className="text-[#D4622B]">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formCost}
                    onChange={(e) => setFormCost(Number(e.target.value))}
                    className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-semibold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                  />
                </div>

                <div className="pt-3">
                  <div className="text-[11px] text-[#6B5A5F]">Gross Profit Margin:</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`text-sm font-bold px-2 py-0.5 rounded ${
                        currentMargin >= 40
                          ? 'text-[#4F7A5A] bg-[#4F7A5A]/15'
                          : currentMargin >= 20
                          ? 'text-[#C98A1B] bg-[#C98A1B]/15'
                          : 'text-[#B3382C] bg-[#B3382C]/15'
                      }`}
                    >
                      {currentMargin}%
                    </span>
                    <span className="text-[11px] text-[#6B5A5F]">
                      ({formatCurrency(formPrice - formCost)} net)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Row 4: Variants Editor */}
            <div className="border border-[#E6DCD0] rounded-xl p-3.5 space-y-3 bg-white">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-[#5A1A2E] block">Product Variants Matrix</span>
                  <span className="text-[11px] text-[#6B5A5F]">
                    Define available sizes, colors, and SKU suffixes
                  </span>
                </div>
                <AppButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddVariantRow}
                  className="h-7 text-xs"
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Add Variant
                </AppButton>
              </div>

              <div className="space-y-2">
                {formVariants.map((v, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-[#FBF8F3] p-2 rounded-lg border border-[#E6DCD0]/60 text-xs"
                  >
                    <div className="col-span-4">
                      <input
                        type="text"
                        placeholder="Size (e.g. US 9 / M / 100g)"
                        value={v.size}
                        onChange={(e) => handleVariantChange(idx, 'size', e.target.value)}
                        className="w-full h-8 px-2.5 bg-white border border-[#E6DCD0] rounded text-xs text-[#2B1A1F] focus:ring-1 focus:ring-[#D4622B]"
                      />
                    </div>
                    <div className="col-span-4">
                      <input
                        type="text"
                        placeholder="Color (e.g. Black / Tan)"
                        value={v.color}
                        onChange={(e) => handleVariantChange(idx, 'color', e.target.value)}
                        className="w-full h-8 px-2.5 bg-white border border-[#E6DCD0] rounded text-xs text-[#2B1A1F] focus:ring-1 focus:ring-[#D4622B]"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="text"
                        placeholder="Suffix (-BLK)"
                        value={v.sku_suffix}
                        onChange={(e) => handleVariantChange(idx, 'sku_suffix', e.target.value)}
                        className="w-full h-8 px-2 bg-white border border-[#E6DCD0] rounded text-xs font-mono uppercase text-[#2B1A1F] focus:ring-1 focus:ring-[#D4622B]"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveVariantRow(idx)}
                        className="p-1 text-[#6B5A5F] hover:text-[#B3382C] transition-colors"
                        title="Remove variant"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter className="pt-3 border-t border-[#E6DCD0]">
              <AppButton
                type="button"
                variant="ghost"
                size="md"
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </AppButton>
              <AppButton type="submit" variant="primary" size="md" isLoading={isSubmitting}>
                {editingProduct ? 'Save Product' : 'Add to Catalog'}
              </AppButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Deactivation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmToggle}
        title={
          confirmProduct?.status === 'active'
            ? `Deactivate ${confirmProduct?.name}?`
            : `Reactivate ${confirmProduct?.name}?`
        }
        description={
          confirmProduct?.status === 'active'
            ? 'Deactivating this product will hide it from the active inventory catalog and store sales options.'
            : 'Reactivating this product will make it available again for sales.'
        }
        confirmLabel={confirmProduct?.status === 'active' ? 'Deactivate' : 'Reactivate'}
        variant={confirmProduct?.status === 'active' ? 'destructive' : 'primary'}
      />

      {/* Confirm Permanent Delete Dialog */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => {
          setIsDeleteOpen(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
        title={`Permanently delete ${deleteTarget?.name ?? 'product'}?`}
        description="This will permanently delete this product (and its inventory record) from the organization's live Supabase database. This action cannot be undone."
        confirmLabel="Delete Permanently"
        variant="destructive"
      />
    </div>
  );
}
