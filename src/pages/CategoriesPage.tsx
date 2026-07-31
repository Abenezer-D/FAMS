import React, { useState, useEffect } from 'react';
import { FolderKanban, Plus, Edit, Trash2, Layers } from 'lucide-react';
import { Category, UserRole } from '../types';
import { fetchApi } from '../utils/api';
import { CategoryModal } from '../components/CategoryModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/ToastContext';

interface CategoriesPageProps {
  userRole: UserRole;
  onSelectCategoryForAssets?: (categoryName: string) => void;
}

export const CategoriesPage: React.FC<CategoriesPageProps> = ({ userRole, onSelectCategoryForAssets }) => {
  const { success, error } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    action: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    action: async () => {}
  });

  const loadCategories = async () => {
    setLoading(true);
    try {
      const data = await fetchApi<Category[]>('/api/categories');
      setCategories(data);
    } catch (err: any) {
      error(err.message || 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleSaveCategory = async (data: Partial<Category>) => {
    try {
      if (editingCat) {
        await fetchApi(`/api/categories/${editingCat.id}`, {
          method: 'PUT',
          body: JSON.stringify(data)
        });
        success('Category updated successfully');
      } else {
        await fetchApi('/api/categories', {
          method: 'POST',
          body: JSON.stringify(data)
        });
        success('Asset category created successfully');
      }
      loadCategories();
    } catch (err: any) {
      throw err;
    }
  };

  const handleDeleteCategory = (cat: Category) => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Asset Category',
      message: `Delete category '${cat.name}'?`,
      action: async () => {
        try {
          await fetchApi(`/api/categories/${cat.id}`, { method: 'DELETE' });
          success('Category removed');
          loadCategories();
        } catch (err: any) {
          error(err.message || 'Failed to delete category');
        }
      }
    });
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            Asset Categories & Classifications
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Standardised fixed asset categorization hierarchy used across all branch offices.
          </p>
        </div>

        {userRole === 'admin' && (
          <button
            onClick={() => {
              setEditingCat(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition-all flex items-center gap-2 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Category</span>
          </button>
        )}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500">
          Loading categories...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map(cat => (
            <div
              key={cat.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-mono font-bold text-xs">
                      {cat.code || 'CAT'}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                        {cat.name}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Code: {cat.code}
                      </p>
                    </div>
                  </div>

                  {userRole === 'admin' && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingCat(cat);
                          setIsModalOpen(true);
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Edit Category"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteCategory(cat)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Delete Category"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 line-clamp-2">
                  {cat.description || 'No description provided.'}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">Associated Assets</span>
                <button
                  onClick={() => onSelectCategoryForAssets && onSelectCategoryForAssets(cat.name)}
                  className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{cat.assetCount || 0} Assets</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category Modal */}
      <CategoryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveCategory}
        initialData={editingCat}
      />

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={async () => {
          await confirmState.action();
          setConfirmState(prev => ({ ...prev, isOpen: false }));
        }}
        onCancel={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
      />

    </div>
  );
};
