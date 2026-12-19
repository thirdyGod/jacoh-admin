'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { KPICard } from '@/components/shared/kpi-card';
import { AppButton } from '@/components/shared/app-button';
import { DataTable, type Column } from '@/components/shared/data-table';
import { OrgBadge } from '@/components/shared/org-badge';
import { OrgLogo } from '@/components/shared/org-logo';
import { StatusBadge } from '@/components/shared/status-badge';
import { SearchInput } from '@/components/shared/search-input';
import { FilterBar, type FilterGroup } from '@/components/shared/filter-bar';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import * as productService from '@/lib/services/product.service';
import * as orgService from '@/lib/services/organization.service';
import type { Product, Category, Organization } from '@/types';
import { formatCurrency, calculateMargin } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import {
  Power,
  TrendingUp,
  Package,
  CheckCircle2,
  Archive,
  Eye,
  Tag,
  Layers,
  Boxes,
  ArrowRight,
} from 'lucide-react';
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

  // Confirm Deactivate / Activate State
  const [confirmProduct, setConfirmProduct] = useState<Product | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  // Quick-View Product Sheet State
  const [selectedProduct, setSelectedProduct] = useState<ProductWithMeta | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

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
        toast.success(`Product "${confirmProduct.name}" activated.`);
      }
      setIsConfirmOpen(false);
      setConfirmProduct(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update product status.');
    }
  };

  // Filtered & Searched data
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        searchQuery === '' ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.brand.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesOrg =
        selectedOrgFilter === 'all' || p.organization_id === selectedOrgFilter;

      const matchesCat =
        selectedCategoryFilter === 'all' || p.category_id === selectedCategoryFilter;

      const matchesStatus =
        selectedStatusFilter === 'all' || p.status === selectedStatusFilter;

      return matchesSearch && matchesOrg && matchesCat && matchesStatus;
    });
  }, [products, searchQuery, selectedOrgFilter, selectedCategoryFilter, selectedStatusFilter]);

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
            <div className="flex items-center gap-1">
              <span
                className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded ${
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
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedProduct(p);
              setIsQuickViewOpen(true);
            }}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold text-[#5A1A2E] bg-[#FBF8F3] hover:bg-[#5A1A2E] hover:text-white border border-[#E6DCD0] transition-colors cursor-pointer"
            title="Quick view product details"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View</span>
          </button>
          <AppButton
            variant={p.status === 'active' ? 'ghost' : 'secondary'}
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleStatus(p);
            }}
            className={`h-8 px-2.5 text-xs font-semibold ${
              p.status === 'active'
                ? 'text-[#B3382C] hover:bg-[#B3382C]/10'
                : 'text-[#4F7A5A] border-[#4F7A5A] hover:bg-[#4F7A5A]/10'
            }`}
            title={p.status === 'active' ? 'Deactivate product' : 'Activate product'}
          >
            <Power className="w-3.5 h-3.5 mr-1" />
            {p.status === 'active' ? 'Deactivate' : 'Activate'}
          </AppButton>
        </div>
      ),
    },
  ];

  const productMetrics = useMemo(() => {
    const scoped =
      selectedOrgFilter === 'all'
        ? products
        : products.filter((p) => p.organization_id === selectedOrgFilter);
    const activeCount = scoped.filter((p) => p.status === 'active').length;
    const inactiveCount = scoped.filter((p) => p.status !== 'active').length;
    const totalVariants = scoped.reduce((sum, p) => sum + p.variantCount, 0);
    const avgMargin =
      scoped.length > 0
        ? (
            scoped.reduce((sum, p) => sum + Number(calculateMargin(p.price, p.cost)), 0) /
            scoped.length
          ).toFixed(1)
        : '0.0';
    return {
      total: scoped.length,
      activeCount,
      inactiveCount,
      totalVariants,
      avgMargin,
    };
  }, [products, selectedOrgFilter]);

  return (
    <div>
      <PageHeader
        title="Products / Services"
        subtitle="Centralized catalog oversight — activate or deactivate division products live"
        breadcrumbs={[{ label: 'Catalog' }, { label: 'Products / Services' }]}
      />

      {/* Clickable Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard
          title="Total Catalog SKUs"
          value={productMetrics.total.toLocaleString()}
          icon={<Package className="w-5 h-5" />}
          subtitle={`${productMetrics.totalVariants.toLocaleString()} total variants`}
          accentColor="#5A1A2E"
          actionHint="Show All"
          isActive={selectedStatusFilter === 'all'}
          onClick={() => setSelectedStatusFilter('all')}
        />
        <KPICard
          title="Active Products"
          value={productMetrics.activeCount.toLocaleString()}
          icon={<CheckCircle2 className="w-5 h-5" />}
          subtitle="Live on division storefronts"
          accentColor="#2D6A4F"
          actionHint="Filter"
          isActive={selectedStatusFilter === 'active'}
          onClick={() =>
            setSelectedStatusFilter((prev) => (prev === 'active' ? 'all' : 'active'))
          }
        />
        <KPICard
          title="Inactive / Archived"
          value={productMetrics.inactiveCount.toLocaleString()}
          icon={<Archive className="w-5 h-5" />}
          subtitle="Hidden from storefront"
          accentColor="#8C6B5D"
          actionHint="Filter"
          isActive={selectedStatusFilter === 'inactive'}
          onClick={() =>
            setSelectedStatusFilter((prev) => (prev === 'inactive' ? 'all' : 'inactive'))
          }
        />
        <KPICard
          title="Avg Gross Margin"
          value={`${productMetrics.avgMargin}%`}
          icon={<TrendingUp className="w-5 h-5" />}
          subtitle="Across scoped catalog SKUs"
          accentColor="#D4622B"
        />
      </div>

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
        onRowClick={(p) => {
          setSelectedProduct(p);
          setIsQuickViewOpen(true);
        }}
        emptyState={{
          title: 'No products found',
          description: 'No catalog products match your search or filter criteria.',
        }}
      />

      {/* Product Quick-View Sheet */}
      <Sheet open={isQuickViewOpen} onOpenChange={setIsQuickViewOpen}>
        <SheetContent className="bg-white border-[#E6DCD0] sm:max-w-lg p-0 flex flex-col h-full">
          {selectedProduct && (
            <>
              <div className="p-6 border-b border-[#E6DCD0] bg-[#FBF8F3]">
                <SheetHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <OrgLogo
                        orgCode={selectedProduct.orgCode}
                        orgName={selectedProduct.orgName}
                        size="lg"
                        className="shadow-xs"
                      />
                      <div className="min-w-0">
                        <SheetTitle className="text-base font-bold text-[#5A1A2E] leading-snug">
                          {selectedProduct.name}
                        </SheetTitle>
                        <SheetDescription className="text-xs text-[#6B5A5F] mt-0.5 font-mono">
                          SKU: {selectedProduct.sku}
                        </SheetDescription>
                      </div>
                    </div>
                    <StatusBadge status={selectedProduct.status} />
                  </div>
                </SheetHeader>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <OrgBadge orgCode={selectedProduct.orgCode} orgName={selectedProduct.orgName} size="md" />
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5EFE6] text-[#5A1A2E] font-semibold">
                    <Tag className="w-3 h-3 text-[#D4622B]" />
                    {selectedProduct.categoryName}
                  </span>
                </div>

                {/* Pricing & Margin Grid */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#FBF8F3] border border-[#E6DCD0]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F]">Retail Price</p>
                    <p className="text-sm font-extrabold text-[#5A1A2E] mt-1">
                      {formatCurrency(selectedProduct.price)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FBF8F3] border border-[#E6DCD0]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F]">Unit Cost</p>
                    <p className="text-sm font-extrabold text-[#2B1A1F] mt-1">
                      {formatCurrency(selectedProduct.cost)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FBF8F3] border border-[#E6DCD0]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B5A5F]">Gross Margin</p>
                    <p className="text-sm font-extrabold text-[#2D6A4F] mt-1">
                      {calculateMargin(selectedProduct.price, selectedProduct.cost)}%
                    </p>
                  </div>
                </div>

                {/* Metadata */}
                <div className="p-4 rounded-xl border border-[#E6DCD0] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B5A5F] flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#D4622B]" />
                      Variants Tracked
                    </span>
                    <span className="font-bold text-[#2B1A1F]">{selectedProduct.variantCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B5A5F] flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-[#5A1A2E]" />
                      Brand / Division
                    </span>
                    <span className="font-bold text-[#2B1A1F]">{selectedProduct.brand || selectedProduct.orgName}</span>
                  </div>
                </div>

                {selectedProduct.description && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F]">
                      Description
                    </p>
                    <p className="text-xs text-[#2B1A1F] leading-relaxed bg-[#FBF8F3] p-3.5 rounded-xl border border-[#E6DCD0]/70">
                      {selectedProduct.description}
                    </p>
                  </div>
                )}

                {/* Quick Navigation Shortcuts */}
                <div className="pt-2 border-t border-[#E6DCD0]/70 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B5A5F]">
                    Quick Navigate
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/inventory"
                      onClick={() => setIsQuickViewOpen(false)}
                      className="flex items-center justify-between p-3 rounded-xl border border-[#E6DCD0] hover:border-[#D4622B] hover:bg-[#FBF8F3] transition-colors font-bold text-[#5A1A2E]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Boxes className="w-3.5 h-3.5 text-[#D4622B]" />
                        Stock Levels
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      href={`/organizations/${selectedProduct.organization_id}`}
                      onClick={() => setIsQuickViewOpen(false)}
                      className="flex items-center justify-between p-3 rounded-xl border border-[#E6DCD0] hover:border-[#D4622B] hover:bg-[#FBF8F3] transition-colors font-bold text-[#5A1A2E]"
                    >
                      <span>Division Profile</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Confirm Deactivate / Activate Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmToggle}
        title={
          confirmProduct?.status === 'active'
            ? `Deactivate ${confirmProduct?.name}?`
            : `Activate ${confirmProduct?.name}?`
        }
        description={
          confirmProduct?.status === 'active'
            ? 'Deactivating this product will hide it from the organization storefront without deleting its record.'
            : 'Activating this product will make it visible and available again on the organization storefront.'
        }
        confirmLabel={confirmProduct?.status === 'active' ? 'Deactivate' : 'Activate'}
        variant={confirmProduct?.status === 'active' ? 'destructive' : 'primary'}
      />
    </div>
  );
}
