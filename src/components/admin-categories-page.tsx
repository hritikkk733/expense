'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Tags, Plus, Pencil, UtensilsCrossed, Plane, Monitor, Heart, Package, GraduationCap, Music, Phone } from 'lucide-react';

const iconMap: Record<string, React.ElementType> = {
  UtensilsCrossed, Plane, Monitor, Heart, Package, GraduationCap, Music, Phone,
};

interface CategoryData {
  id: string;
  name: string;
  icon: string | null;
  isActive: boolean;
  _count: { expenses: number; rules: number };
}

export function AdminCategoriesPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryData | null>(null);
  const [form, setForm] = useState({ name: '', icon: 'Package', isActive: true });

  useEffect(() => { fetchCategories(); }, []);

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/admin/categories');
      if (res.ok) { const data = await res.json(); setCategories(data.categories); }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const openCreate = () => {
    setEditingCategory(null);
    setForm({ name: '', icon: 'Package', isActive: true });
    setDialogOpen(true);
  };

  const openEdit = (cat: CategoryData) => {
    setEditingCategory(cat);
    setForm({ name: cat.name, icon: cat.icon || 'Package', isActive: cat.isActive });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const body = editingCategory
        ? { id: editingCategory.id, name: form.name, icon: form.icon, isActive: form.isActive }
        : form;
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        toast({ title: editingCategory ? 'Category Updated' : 'Category Created' });
        fetchCategories();
        setDialogOpen(false);
      } else {
        const data = await res.json();
        toast({ title: 'Error', description: data.error, variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to save category', variant: 'destructive' });
    }
  };

  if (loading) {
    return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Category Management</h1>
          <p className="text-muted-foreground text-sm">Manage expense categories</p>
        </div>
        <Button onClick={openCreate}><Plus className="w-4 h-4 mr-2" />Add Category</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {categories.map(cat => {
          const IconComponent = iconMap[cat.icon || 'Package'] || Package;
          return (
            <Card key={cat.id} className={`hover:shadow-md transition-shadow ${!cat.isActive ? 'opacity-60' : ''}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <IconComponent className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{cat.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {cat._count.expenses} expenses • {cat._count.rules} rules
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(cat)}>
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <div className="mt-3">
                  <Badge variant={cat.isActive ? 'default' : 'secondary'} className="text-[10px]">
                    {cat.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCategory ? 'Edit Category' : 'Add Category'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Category Name</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g., Travel" />
            </div>
            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="grid grid-cols-4 gap-2">
                {Object.entries(iconMap).map(([name, Icon]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, icon: name }))}
                    className={`p-3 rounded-lg border transition-all flex flex-col items-center gap-1 ${
                      form.icon === name ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'border-border hover:border-primary/30'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[9px] text-muted-foreground">{name.replace(/([A-Z])/g, ' $1').trim()}</span>
                  </button>
                ))}
              </div>
            </div>
            {editingCategory && (
              <div className="flex items-center gap-2">
                <Switch checked={form.isActive} onCheckedChange={v => setForm(f => ({ ...f, isActive: v }))} />
                <Label>Active</Label>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit}>{editingCategory ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
