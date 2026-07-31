import React, { useState, useEffect } from 'react';
import { X, Layers, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { Asset, Category, Branch, UserRole } from '../types';

interface AssetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (assetData: Partial<Asset>) => Promise<void>;
  initialData?: Asset | null;
  categories: Category[];
  branches: Branch[];
  userRole: UserRole;
  userBranchId?: string;
}

export const AssetFormModal: React.FC<AssetFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  categories,
  branches,
  userRole,
  userBranchId
}) => {
  const [assetName, setAssetName] = useState('');
  const [assetCode, setAssetCode] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [purchaseValue, setPurchaseValue] = useState<number | ''>('');
  const [currentValue, setCurrentValue] = useState<number | ''>('');
  const [condition, setCondition] = useState<Asset['condition']>('Good');
  const [branchId, setBranchId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialData) {
      setAssetName(initialData.assetName || '');
      setAssetCode(initialData.assetCode || '');
      setCategory(initialData.category || '');
      setBrand(initialData.brand || '');
      setDescription(initialData.description || '');
      setSerialNumber(initialData.serialNumber || '');
      setPurchaseDate(initialData.purchaseDate || '');
      setPurchaseValue(initialData.purchaseValue || '');
      setCurrentValue(initialData.currentValue || '');
      setCondition(initialData.condition || 'Good');
      setBranchId(initialData.branchId || '');
    } else {
      setAssetName('');
      setAssetCode('AST-' + Math.floor(1000 + Math.random() * 9000));
      setCategory(categories[0]?.name || 'Computer');
      setBrand('');
      setDescription('');
      setSerialNumber('');
      setPurchaseDate(new Date().toISOString().split('T')[0]);
      setPurchaseValue('');
      setCurrentValue('');
      setCondition('Good');
      setBranchId(userBranchId || branches[0]?.id || '');
    }
    setErrorMsg('');
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  // Validation Rule: Count non-empty core fields (Name, Code, Category, Brand, Description, Serial Number)
  const coreFields = [
    { name: 'Asset Name', value: assetName.trim() },
    { name: 'Asset Code', value: assetCode.trim() },
    { name: 'Category', value: category.trim() },
    { name: 'Brand', value: brand.trim() },
    { name: 'Description', value: description.trim() },
    { name: 'Serial Number', value: serialNumber.trim() }
  ];

  const completedCoreCount = coreFields.filter(f => f.value.length > 0).length;
  const isValid = completedCoreCount >= 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) {
      setErrorMsg(`Asset registration rule: Fill at least 3 core fields (currently ${completedCoreCount}/3 filled).`);
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await onSubmit({
        assetName: assetName.trim() || undefined,
        assetCode: assetCode.trim() || undefined,
        category: category.trim() || undefined,
        brand: brand.trim() || undefined,
        description: description.trim() || undefined,
        serialNumber: serialNumber.trim() || undefined,
        purchaseDate,
        purchaseValue: purchaseValue === '' ? 0 : Number(purchaseValue),
        currentValue: currentValue === '' ? (purchaseValue === '' ? 0 : Number(purchaseValue)) : Number(currentValue),
        condition,
        branchId: userRole === 'admin' ? branchId : userBranchId
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save asset.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white text-base">
                {initialData ? 'Update Asset Details' : 'Register New Fixed Asset'}
              </h2>
              <p className="text-xs text-slate-500">
                Flexible validation enabled: Complete at least 3 of 6 core attributes
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Validation Live Status Bar */}
        <div className={`px-6 py-2.5 border-b text-xs flex items-center justify-between font-medium ${
          isValid
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50'
            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/50'
        }`}>
          <div className="flex items-center gap-2">
            {isValid ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span>
              {isValid
                ? `Validation Passed: ${completedCoreCount} of 6 core fields completed.`
                : `Core Validation: ${completedCoreCount}/3 required fields completed.`}
            </span>
          </div>
          <span className="font-semibold text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/60 dark:bg-slate-900/60">
            {isValid ? 'Ready to Submit' : 'Need ' + (3 - completedCoreCount) + ' more'}
          </span>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Asset Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Asset Name {assetName.trim() && <span className="text-emerald-500 text-[10px]">✓</span>}
              </label>
              <input
                type="text"
                placeholder="e.g. MacBook Pro M3 Max 16''"
                value={assetName}
                onChange={e => setAssetName(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Asset Code */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Asset Code / Tag # {assetCode.trim() && <span className="text-emerald-500 text-[10px]">✓</span>}
              </label>
              <input
                type="text"
                placeholder="e.g. AST-CMP-2025-001"
                value={assetCode}
                onChange={e => setAssetCode(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Category {category.trim() && <span className="text-emerald-500 text-[10px]">✓</span>}
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              >
                {categories.map(cat => (
                  <option key={cat.id} value={cat.name}>{cat.name}</option>
                ))}
              </select>
            </div>

            {/* Brand */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Brand / Manufacturer {brand.trim() && <span className="text-emerald-500 text-[10px]">✓</span>}
              </label>
              <input
                type="text"
                placeholder="e.g. Apple, Dell, Herman Miller"
                value={brand}
                onChange={e => setBrand(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Serial Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Serial Number {serialNumber.trim() && <span className="text-emerald-500 text-[10px]">✓</span>}
              </label>
              <input
                type="text"
                placeholder="e.g. C02G3918M3X1"
                value={serialNumber}
                onChange={e => setSerialNumber(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Condition */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Asset Condition
              </label>
              <select
                value={condition}
                onChange={e => setCondition(e.target.value as any)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Poor">Poor</option>
                <option value="Under Maintenance">Under Maintenance</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Description / Specs {description.trim() && <span className="text-emerald-500 text-[10px]">✓</span>}
            </label>
            <textarea
              rows={2}
              placeholder="e.g. 16-inch M3 Max, 36GB RAM, 1TB SSD for Executive Department..."
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Purchase Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={e => setPurchaseDate(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            {/* Purchase Value */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Purchase Value ($)
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={purchaseValue}
                onChange={e => setPurchaseValue(e.target.value === '' ? '' : Number(e.target.value))}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            {/* Current Valuation */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Current Value ($)
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={currentValue}
                onChange={e => setCurrentValue(e.target.value === '' ? '' : Number(e.target.value))}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Admin Branch Assignment option */}
          {userRole === 'admin' && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Assign to Branch
              </label>
              <select
                value={branchId}
                onChange={e => setBranchId(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              >
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid || isSubmitting}
              className={`px-5 py-2 rounded-xl text-white text-xs font-semibold transition-all shadow-md flex items-center gap-2 ${
                isValid && !isSubmitting
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : 'bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {isSubmitting ? 'Saving...' : initialData ? 'Save Changes' : 'Register Asset'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
