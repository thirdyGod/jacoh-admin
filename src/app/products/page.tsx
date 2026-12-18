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
import type { Product, Category, Organization } from '@/types';
import { formatCurrency, calculateMargin } from '@/lib/utils';
import { useAuth } from '@/lib/auth/context';
import { Power, TrendingUp } from 'lucide-react';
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
        <div className="flex items-center justify-end">
          <AppButton
            variant={p.status === 'active' ? 'ghost' : 'secondary'}
            size="sm"
            onClick={() => handleToggleStatus(p)}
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

  return (
    <div>
      <PageHeader
        title="Products / Services"
        subtitle="Centralized catalog oversight — activate or deactivate division products live"
        breadcrumbs={[{ label: 'Catalog' }, { label: 'Products / Services' }]}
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
        }}
      />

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
