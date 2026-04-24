'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { Settings2, Plus, Pencil, Trash2, ArrowRight, Shield, Zap } from 'lucide-react';

const roleLabels: Record<string, string> = {
  MANAGER: 'Manager',
  SENIOR_MANAGER: 'Sr. Manager',
  FINANCE: 'Finance',
  IT_HEAD: 'IT Head',
  HR: 'HR',
};

const roleColors: Record<string, string> = {
  MANAGER: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  SENIOR_MANAGER: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  FINANCE: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  IT_HEAD: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  HR: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400',
};

const allRoles = ['MANAGER', 'SENIOR_MANAGER', 'FINANCE', 'IT_HEAD', 'HR'];

interface RuleData {
  id: string;
  categoryId: string | null;
  category: { id: string; name: string } | null;
  minAmount: number;
  maxAmount: number | null;
  levelSequence: string;
  priority: number;
  isActive: boolean;
}

interface CategoryData {
  id: string;
  name: string;
}

export function AdminRulesPage() {
  const { toast } = useToast();
  const [rules, setRules] = useState<RuleData[]>([]);
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RuleData | null>(null);
  const [form, setForm] = useState({
    categoryId: '',
    minAmount: '0',
    maxAmount: '',
    levelSequence: 'MANAGER',
    priority: '0',
    isActive: true,
  });
  const [selectedLevels, setSelectedLevels] = useState<string[]>(['MANAGER']);

  useEffect(() => {
    fetchRules();
    fetchCategories();
  }, []);

  const fetchRules = async () => {
    try {
      const res = await fetch('/api/admin/rules');
      if (res.ok) { const data = await res.json(); setRules(data.rules); }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/categories');
      if (res.ok) { const data = await res.json(); setCategories(data.categories); }
    } catch (err) { console.error(err); }
  };

  const openCreate = () => {
    setEditingRule(null);
    setForm({ categoryId: '', minAmount: '0', maxAmount: '', levelSequence: 'MANAGER', priority: '0', isActive: true });
    setSelectedLevels(['MANAGER']);
    setDialogOpen(true);
  };

  const openEdit = (rule: RuleData) => {
    setEditingRule(rule);
    const levels = rule.levelSequence.split(',');
    setSelectedLevels(levels);
    setForm({
      categoryId: rule.categoryId || '',
      minAmount: rule.minAmount.toString(),
      maxAmount: rule.maxAmount?.toString() || '',
      levelSequence: rule.levelSequence,
      priority: rule.priority.toString(),
      isActive: rule.isActive,
    });
    setDialogOpen(true);
  };

  const toggleLevel = (role: string) => {
    setSelectedLevels(prev => {
      const next = prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role];
      setForm(f => ({ ...f, levelSequence: next.join(',') }));
      return next;
    });
  };

  const moveLevel = (index: number, direction: 'up' | 'down') => {
    const newLevels = [...selectedLevels];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newLevels.length) return;
    [newLevels[index], newLevels[targetIndex]] = [newLevels[targetIndex], newLevels[index]];
    setSelectedLevels(newLevels);
    setForm(f => ({ ...f, levelSequence: newLevels.join(',') }));
  };

  const handleSubmit = async () => {
    try {
      const body = editingRule
        ? { id: editingRule.id, ...form, maxAmount: form.maxAmount || null }
        : { ...form, maxAmount: form.maxAmount || null };
      const res = await fetch('/api/admin/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        toast({ title: editingRule ? 'Rule Updated' : 'Rule Created' });
        fetchRules();
        setDialogOpen(false);
      } else {
        const data = await res.json();
        toast({ title: 'Error', description: data.error, variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to save rule', variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/rules?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast({ title: 'Rule Deleted' });
        fetchRules();
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to delete rule', variant: 'destructive' });
    }
  };

  const formatAmount = (amount: number) => '₹' + amount.toLocaleString('en-IN');

  if (loading) {
    return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-96 w-full" /></div>;
  }

  const defaultRules = rules.filter(r => !r.categoryId);
  const categoryRules = rules.filter(r => r.categoryId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Approval Rules Engine</h1>
          <p className="text-muted-foreground text-sm">Configure dynamic approval workflows — no code changes needed</p>
        </div>
        <Button onClick={openCreate}><Plus className="w-4 h-4 mr-2" />Add Rule</Button>
      </div>

      {/* Info Banner */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4 flex items-start gap-3">
          <Zap className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium">Rule Priority Logic</p>
            <p className="text-xs text-muted-foreground mt-1">
              Category-specific rules (higher priority) override default hierarchy rules. When an expense is submitted, 
              the engine first checks for category-based rules matching the amount range, then falls back to default rules.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Default Rules */}
      <div>
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <Shield className="w-5 h-5" /> Default Hierarchy Rules
        </h2>
        <div className="space-y-3">
          {defaultRules.length === 0 ? (
            <Card className="border-dashed"><CardContent className="py-6 text-center text-muted-foreground text-sm">No default rules</CardContent></Card>
          ) : defaultRules.map(rule => (
            <RuleCard key={rule.id} rule={rule} onEdit={openEdit} onDelete={handleDelete} />
          ))}
        </div>
      </div>

      <Separator />

      {/* Category Rules */}
      <div>
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <Settings2 className="w-5 h-5" /> Category-Based Overrides
        </h2>
        <div className="space-y-3">
          {categoryRules.length === 0 ? (
            <Card className="border-dashed"><CardContent className="py-6 text-center text-muted-foreground text-sm">No category-specific rules</CardContent></Card>
          ) : categoryRules.map(rule => (
            <RuleCard key={rule.id} rule={rule} onEdit={openEdit} onDelete={handleDelete} />
          ))}
        </div>
      </div>

      {/* Rule Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRule ? 'Edit Rule' : 'Create Rule'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Category (leave empty for default rule)</Label>
              <Select value={form.categoryId} onValueChange={v => setForm(f => ({ ...f, categoryId: v === '__none__' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Default Rule (All Categories)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Default Rule (All Categories)</SelectItem>
                  {categories.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Min Amount (₹)</Label>
                <Input type="number" value={form.minAmount} onChange={e => setForm(f => ({ ...f, minAmount: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Max Amount (₹)</Label>
                <Input type="number" value={form.maxAmount} onChange={e => setForm(f => ({ ...f, maxAmount: e.target.value }))} placeholder="Leave empty for no limit" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Priority (higher = takes precedence)</Label>
              <Input type="number" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))} />
              <p className="text-xs text-muted-foreground">Category rules should have higher priority than default rules</p>
            </div>

            <div className="space-y-2">
              <Label>Approval Chain (click to add/remove, drag to reorder)</Label>
              <div className="flex flex-wrap gap-2 mb-3">
                {allRoles.map(role => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleLevel(role)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      selectedLevels.includes(role)
                        ? `${roleColors[role]} ring-2 ring-offset-1 ring-primary/30`
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    }`}
                  >
                    {roleLabels[role]}
                  </button>
                ))}
              </div>
              
              {selectedLevels.length > 0 && (
                <div className="space-y-1">
                  {selectedLevels.map((level, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2">
                      <span className="text-xs font-semibold text-muted-foreground w-5">{idx + 1}.</span>
                      <Badge className={`text-xs ${roleColors[level]}`}>{roleLabels[level]}</Badge>
                      <div className="flex-1" />
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveLevel(idx, 'up')} disabled={idx === 0}>
                        <span className="text-xs">↑</span>
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveLevel(idx, 'down')} disabled={idx === selectedLevels.length - 1}>
                        <span className="text-xs">↓</span>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {editingRule && (
              <div className="flex items-center gap-2">
                <Switch checked={form.isActive} onCheckedChange={v => setForm(f => ({ ...f, isActive: v }))} />
                <Label>Active</Label>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={selectedLevels.length === 0}>
              {editingRule ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RuleCard({ rule, onEdit, onDelete }: { rule: RuleData; onEdit: (rule: RuleData) => void; onDelete: (id: string) => void }) {
  const levels = rule.levelSequence.split(',');

  return (
    <Card className={`hover:shadow-md transition-shadow ${!rule.isActive ? 'opacity-60' : ''}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              {rule.category ? (
                <Badge variant="outline" className="text-xs">{rule.category.name}</Badge>
              ) : (
                <Badge variant="secondary" className="text-xs">Default</Badge>
              )}
              <Badge className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary">Priority: {rule.priority}</Badge>
              {!rule.isActive && <Badge variant="secondary" className="text-[10px]">Inactive</Badge>}
            </div>
            <p className="text-sm font-medium mb-2">
              {rule.minAmount === 0 && !rule.maxAmount ? 'Any Amount' :
               !rule.maxAmount ? `₹${rule.minAmount.toLocaleString('en-IN')}+` :
               rule.minAmount === 0 ? `Up to ₹${rule.maxAmount.toLocaleString('en-IN')}` :
               `₹${rule.minAmount.toLocaleString('en-IN')} – ₹${rule.maxAmount.toLocaleString('en-IN')}`}
            </p>
            <div className="flex items-center gap-1 flex-wrap">
              {levels.map((level, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <ArrowRight className="w-3 h-3 text-muted-foreground" />}
                  <Badge className={`text-[10px] px-1.5 py-0 ${roleColors[level] || 'bg-gray-100'}`}>
                    {roleLabels[level] || level}
                  </Badge>
                </React.Fragment>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(rule)}>
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Rule?</AlertDialogTitle>
                  <AlertDialogDescription>This action cannot be undone. Expenses already using this rule will not be affected.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onDelete(rule.id)}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
