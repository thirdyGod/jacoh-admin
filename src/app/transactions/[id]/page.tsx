'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { AppButton } from '@/components/shared/app-button';
import { OrgBadge } from '@/components/shared/org-badge';
import { StatusBadge } from '@/components/shared/status-badge';
import * as transactionService from '@/lib/services/transaction.service';
import * as productService from '@/lib/services/product.service';
import * as orgService from '@/lib/services/organization.service';
import type { TransactionWithDetails, Product, ProductVariant, Organization } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import {
  Receipt,
  User,
  CreditCard,
  Calendar,
  Building,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';

interface ItemWithDetails {
  item_id: string;
  productName: string;
  sku: string;
  variantLabel: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export default function TransactionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const rawId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string | undefined);
  const id = rawId
    ? (() => {
        try {
          return decodeURIComponent(rawId);
        } catch {
          return rawId;
        }
      })()
    : '';

  const [transaction, setTransaction] = useState<TransactionWithDetails | null>(null);
  const [itemsWithDetails, setItemsWithDetails] = useState<ItemWithDetails[]>([]);
  const [org, setOrg] = useState<Organization | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const tx = await transactionService.getTransactionById(id);
      if (!tx) {
        toast.error('Transaction record not found.');
        router.push('/transactions');
        return;
      }
      setTransaction(tx);

      const [products, variants, orgData] = await Promise.all([
        productService.getProducts(),
        productService.getAllProductVariants(),
        orgService.getOrganizationById(tx.organization_id),
      ]);

      setOrg(orgData || null);

      const detailedItems: ItemWithDetails[] = tx.items.map((i) => {
        const product = products.find((p) => p.product_id === i.product_id);
        const variant = i.variant_id
          ? variants.find((v) => v.variant_id === i.variant_id)
          : null;

        let varStr = 'Standard';
        if (variant) {
          const parts = [];
          if (variant.size) parts.push(variant.size);
          if (variant.color) parts.push(variant.color);
          varStr = parts.join(' / ') || 'Standard';
        }

        return {
          item_id: i.item_id,
          productName: product?.name ?? 'Unknown Product',
          sku: product?.sku ?? 'SKU-N/A',
          variantLabel: varStr,
          quantity: i.quantity,
          unit_price: i.unit_price,
          subtotal: i.subtotal,
        };
      });

      setItemsWithDetails(detailedItems);
    } catch {
      toast.error('Failed to load transaction details.');
    } finally {
      setIsLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isLoading || !transaction) {
    return (
      <div className="space-y-6">
        <div className="h-10 bg-white rounded-lg animate-pulse w-1/3" />
        <div className="h-80 bg-white rounded-xl border border-[#E6DCD0] animate-pulse" />
      </div>
    );
  }

  const subtotal = itemsWithDetails.reduce((sum, item) => sum + item.subtotal, 0);
  const tax = subtotal * 0.12;

  return (
    <div>
      <PageHeader
        title={`Transaction ${transaction.reference_no}`}
        subtitle={`Recorded on ${formatDateTime(transaction.transaction_at)}`}
        breadcrumbs={[
          { label: 'Operations' },
          { label: 'Transactions', href: '/transactions' },
          { label: transaction.reference_no },
        ]}
        action={
          <div className="flex items-center gap-2">
            <StatusBadge status={transaction.status} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Transaction Summary & Metadata */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-xl border border-[#E6DCD0] p-6 shadow-xs space-y-4">
            <div className="pb-3 border-b border-[#E6DCD0]/60 flex items-center justify-between">
              <span className="font-bold text-xs uppercase tracking-wider text-[#5A1A2E] flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-[#D4622B]" />
                Transaction Meta
              </span>
              <span className="font-mono text-xs font-semibold text-[#6B5A5F]">
                {transaction.reference_no}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-[#6B5A5F] block font-medium">Division / Org</span>
                <div className="mt-1">
                  <OrgBadge
                    orgCode={org?.org_code || 'HAIR'}
                    orgName={transaction.org_name}
                  />
                </div>
              </div>

              <div>
                <span className="text-[#6B5A5F] block font-medium">Customer Profile</span>
                <div className="flex items-center gap-2 text-[#2B1A1F] mt-1 font-semibold">
                  <User className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  {transaction.customer_name || 'Walk-in Anonymous Customer'}
                </div>
              </div>

              <div>
                <span className="text-[#6B5A5F] block font-medium">Store Personnel</span>
                <div className="flex items-center gap-2 text-[#2B1A1F] mt-1 font-semibold">
                  <Building className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  {transaction.handled_by_name || 'System Automated Register'}
                </div>
              </div>

              <div>
                <span className="text-[#6B5A5F] block font-medium">Payment Method</span>
                <div className="flex items-center gap-2 text-[#2B1A1F] mt-1 capitalize font-semibold">
                  <CreditCard className="w-3.5 h-3.5 text-[#D4622B]" />
                  {transaction.payment_method.replace('_', ' ')}
                </div>
              </div>

              <div>
                <span className="text-[#6B5A5F] block font-medium">Date & Time</span>
                <div className="flex items-center gap-2 text-[#2B1A1F] mt-1">
                  <Calendar className="w-3.5 h-3.5 text-[#5A1A2E]" />
                  {formatDateTime(transaction.transaction_at)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Line Items & Receipt Breakdown */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-[#E6DCD0] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E6DCD0] bg-[#F5EFE6] flex items-center justify-between">
              <span className="font-bold text-sm text-[#5A1A2E]">
                Line Items ({itemsWithDetails.length})
              </span>
              <span className="text-xs text-[#6B5A5F]">Official Store Receipt Record</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E6DCD0] text-[#6B5A5F] uppercase tracking-wider font-semibold bg-[#FBF8F3]">
                    <th className="px-5 py-3">Product Description</th>
                    <th className="px-4 py-3">Variant</th>
                    <th className="px-4 py-3 text-right">Unit Price</th>
                    <th className="px-4 py-3 text-center">Qty</th>
                    <th className="px-5 py-3 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DCD0]/60">
                  {itemsWithDetails.map((item) => (
                    <tr key={item.item_id} className="hover:bg-[#FBF8F3]/60 transition-colors">
                      <td className="px-5 py-3.5 text-[#2B1A1F]">
                        <p className="font-semibold">{item.productName}</p>
                        <p className="text-[11px] font-mono text-[#6B5A5F]">{item.sku}</p>
                      </td>
                      <td className="px-4 py-3.5 text-[#6B5A5F]">{item.variantLabel}</td>
                      <td className="px-4 py-3.5 text-right font-medium text-[#2B1A1F]">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td className="px-4 py-3.5 text-center font-bold text-[#5A1A2E]">
                        {item.quantity}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-[#2B1A1F]">
                        {formatCurrency(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Summary */}
            <div className="p-6 bg-[#FBF8F3] border-t border-[#E6DCD0] flex justify-end">
              <div className="w-full sm:w-72 space-y-2 text-xs">
                <div className="flex justify-between text-[#6B5A5F]">
                  <span>Gross Subtotal:</span>
                  <span className="font-semibold text-[#2B1A1F]">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#6B5A5F]">
                  <span>Standard VAT (12%):</span>
                  <span className="font-semibold text-[#2B1A1F]">{formatCurrency(tax)}</span>
                </div>
                <div className="pt-2 border-t border-[#E6DCD0] flex justify-between text-sm font-bold text-[#5A1A2E]">
                  <span>Total Settled:</span>
                  <span className="text-base font-extrabold text-[#5A1A2E]">
                    {formatCurrency(transaction.total_amount)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link href="/transactions">
          <AppButton variant="ghost" size="sm" className="text-[#6B5A5F] hover:text-[#5A1A2E]">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back to Transactions
          </AppButton>
        </Link>
      </div>
    </div>
  );
}
