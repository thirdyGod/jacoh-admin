'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { AppButton } from '@/components/shared/app-button';
import * as settingsService from '@/lib/services/settings.service';
import type { SystemSetting } from '@/types';
import {
  Settings,
  Save,
  RotateCcw,
  Building,
  Coins,
  Percent,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import { store } from '@/lib/mock/store';
import { exportToJSON } from '@/lib/utils';

export default function SettingsPage() {
  const [settings, setSettings] = useState<SystemSetting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [companyName, setCompanyName] = useState('JACOH Corporation');
  const [currency, setCurrency] = useState('PHP');
  const [taxRate, setTaxRate] = useState('12');
  const [sessionTimeout, setSessionTimeout] = useState('30');
  const [lowStockDefault, setLowStockDefault] = useState('10');

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await settingsService.getSettings();
      setSettings(data);
      data.forEach((s) => {
        if (s.setting_key === 'company_name') setCompanyName(s.setting_value);
        if (s.setting_key === 'currency') setCurrency(s.setting_value);
        if (s.setting_key === 'tax_rate') setTaxRate(s.setting_value);
        if (s.setting_key === 'session_timeout') setSessionTimeout(s.setting_value);
        if (s.setting_key === 'low_stock_default') setLowStockDefault(s.setting_value);
      });
    } catch {
      toast.error('Failed to load system settings');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await settingsService.updateMultipleSettings({
        company_name: companyName,
        currency,
        tax_rate: taxRate,
        session_timeout: sessionTimeout,
        low_stock_default: lowStockDefault,
      });
      toast.success('System configuration parameters saved and logged to audit trail.');
    } catch {
      toast.error('Failed to save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setCompanyName('JACOH Corporation');
    setCurrency('PHP');
    setTaxRate('12');
    setSessionTimeout('30');
    setLowStockDefault('10');
    toast.info('Form reset to corporate standard defaults. Click Save to persist.');
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 bg-white rounded-lg animate-pulse w-1/3" />
        <div className="h-96 bg-white rounded-xl border border-[#E6DCD0] animate-pulse" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="System Settings"
        subtitle="Manage centralized configuration parameters, taxation rules, and administrative defaults"
        breadcrumbs={[{ label: 'System' }, { label: 'Settings' }]}
        action={
          <AppButton
            variant="secondary"
            size="md"
            onClick={() => {
              const snap = store.exportSnapshot();
              exportToJSON(snap, `jacoh-enterprise-data-${new Date().toISOString().slice(0, 10)}`);
              toast.success('Full enterprise JSON backup downloaded');
            }}
          >
            <Download className="w-4 h-4 mr-1.5" />
            Download JSON Backup
          </AppButton>
        }
      />

      <div className="max-w-3xl">
        <form onSubmit={handleSave} className="space-y-6">
          {/* General Business Information */}
          <div className="bg-white rounded-xl border border-[#E6DCD0] p-6 shadow-xs space-y-4">
            <div className="pb-3 border-b border-[#E6DCD0]/60 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-2">
                  <Building className="w-4 h-4 text-[#D4622B]" />
                  Corporate Identity & General Rules
                </h3>
                <p className="text-xs text-[#6B5A5F]">High-level enterprise branding and base values</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Company Name <span className="text-[#D4622B]">*</span>
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-medium text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                />
                <span className="text-[10px] text-[#6B5A5F] mt-1 block">
                  Displayed on all customer receipts and reports.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Base Currency <span className="text-[#D4622B]">*</span>
                </label>
                <div className="relative">
                  <Coins className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B5A5F]" />
                  <input
                    type="text"
                    value={currency}
                    disabled
                    className="w-full h-9 pl-9 pr-3 bg-stone-100 border border-[#E6DCD0] rounded-lg text-xs font-mono font-bold text-[#2B1A1F]"
                  />
                </div>
                <span className="text-[10px] text-[#6B5A5F] mt-1 block">
                  Strictly fixed to Philippine Peso (PHP ₱).
                </span>
              </div>
            </div>
          </div>

          {/* Tax and Inventory Parameters */}
          <div className="bg-white rounded-xl border border-[#E6DCD0] p-6 shadow-xs space-y-4">
            <div className="pb-3 border-b border-[#E6DCD0]/60">
              <h3 className="text-sm font-bold text-[#5A1A2E] flex items-center gap-2">
                <Percent className="w-4 h-4 text-[#D4622B]" />
                Fiscal & Inventory Thresholds
              </h3>
              <p className="text-xs text-[#6B5A5F]">Automated calculations applied across operations</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Standard VAT Rate (%) <span className="text-[#D4622B]">*</span>
                </label>
                <div className="relative">
                  <Percent className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B5A5F]" />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-bold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                  />
                </div>
                <span className="text-[10px] text-[#6B5A5F] mt-1 block">
                  Applied on transaction tax summaries (Default: 12%).
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Low Stock Default (Units) <span className="text-[#D4622B]">*</span>
                </label>
                <div className="relative">
                  <AlertTriangle className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C98A1B]" />
                  <input
                    type="number"
                    min="1"
                    value={lowStockDefault}
                    onChange={(e) => setLowStockDefault(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-bold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                  />
                </div>
                <span className="text-[10px] text-[#6B5A5F] mt-1 block">
                  Reorder trigger threshold when creating new items.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2B1A1F] mb-1">
                  Session Timeout (Minutes) <span className="text-[#D4622B]">*</span>
                </label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B5A5F]" />
                  <input
                    type="number"
                    min="5"
                    max="180"
                    value={sessionTimeout}
                    onChange={(e) => setSessionTimeout(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 bg-white border border-[#E6DCD0] rounded-lg text-xs font-bold text-[#2B1A1F] focus:ring-2 focus:ring-[#D4622B]"
                  />
                </div>
                <span className="text-[10px] text-[#6B5A5F] mt-1 block">
                  Client idle expiration timeout.
                </span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-between pt-2">
            <AppButton
              type="button"
              variant="ghost"
              size="md"
              onClick={handleResetDefaults}
              className="text-[#6B5A5F]"
            >
              <RotateCcw className="w-4 h-4 mr-1.5" />
              Restore Defaults
            </AppButton>

            <AppButton
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSaving}
              className="px-6"
            >
              <Save className="w-4 h-4 mr-1.5" />
              Save Configuration
            </AppButton>
          </div>
        </form>
      </div>
    </div>
  );
}
