'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useAppStore } from '@/lib/store';
import { useAuth } from '@/lib/auth-context';
import { Upload, FileText, Check, AlertCircle, Loader2, X, Paperclip } from 'lucide-react';

interface Category {
  id: string;
  name: string;
  icon: string | null;
}

interface ApprovalEntry {
  id: string;
  level: number;
  status: string;
  approver: {
    id: string;
    name: string;
    role: string;
  };
}

interface ExpenseResponse {
  id: string;
  title: string;
  amount: number;
  status: string;
  category: { id: string; name: string; icon: string | null };
  approvals: ApprovalEntry[];
}

const ROLE_LABELS: Record<string, string> = {
  MANAGER: 'Manager Approval',
  SENIOR_MANAGER: 'Senior Manager Approval',
  FINANCE: 'Finance Approval',
  IT_HEAD: 'IT Head Approval',
  HR: 'HR Approval',
};

function getTodayString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SubmitExpensePage() {
  const { toast } = useToast();
  const { setCurrentPage } = useAppStore();
  const { user } = useAuth();

  // Categories
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayString());

  // File upload
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptName, setReceiptName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Success state - approval chain preview
  const [submittedExpense, setSubmittedExpense] = useState<ExpenseResponse | null>(null);

  // Fetch categories on mount
  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await fetch('/api/categories');
        if (res.ok) {
          const data = await res.json();
          setCategories(data.categories || []);
        }
      } catch {
        toast({
          title: 'Error',
          description: 'Failed to load categories',
          variant: 'destructive',
        });
      } finally {
        setCategoriesLoading(false);
      }
    }
    fetchCategories();
  }, [toast]);

  const validate = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = 'Title is required';
    }

    if (!amount || parseFloat(amount) <= 0) {
      newErrors.amount = 'A valid amount greater than ₹0 is required';
    }

    if (!categoryId) {
      newErrors.category = 'Please select a category';
    }

    if (!expenseDate) {
      newErrors.date = 'Date is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [title, amount, categoryId, expenseDate]);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: 'Invalid File Type',
        description: 'Only PDF, JPG, and PNG files are allowed',
        variant: 'destructive',
      });
      e.target.value = '';
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File Too Large',
        description: 'File size must be less than 5MB',
        variant: 'destructive',
      });
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
    setUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', file);

      // Simulate progress since fetch doesn't support upload progress natively
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 15;
        });
      }, 200);

      const res = await fetch('/api/expenses/upload', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (res.ok) {
        const data = await res.json();
        setReceiptUrl(data.url);
        setReceiptName(data.name);
        toast({
          title: 'File Uploaded',
          description: `${file.name} uploaded successfully`,
        });
      } else {
        const data = await res.json();
        toast({
          title: 'Upload Failed',
          description: data.error || 'Failed to upload file',
          variant: 'destructive',
        });
        setSelectedFile(null);
        setReceiptUrl(null);
        setReceiptName(null);
      }
    } catch {
      toast({
        title: 'Upload Error',
        description: 'An error occurred while uploading the file',
        variant: 'destructive',
      });
      setSelectedFile(null);
      setReceiptUrl(null);
      setReceiptName(null);
    } finally {
      setUploading(false);
    }
  }, [toast]);

  const removeFile = useCallback(() => {
    setSelectedFile(null);
    setReceiptUrl(null);
    setReceiptName(null);
    setUploadProgress(0);
  }, []);

  const resetForm = useCallback(() => {
    setTitle('');
    setDescription('');
    setAmount('');
    setCategoryId('');
    setExpenseDate(getTodayString());
    setSelectedFile(null);
    setReceiptUrl(null);
    setReceiptName(null);
    setUploadProgress(0);
    setErrors({});
    setSubmittedExpense(null);
  }, []);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        amount: parseFloat(amount),
        categoryId,
        expenseDate,
        receiptUrl: receiptUrl || undefined,
        receiptName: receiptName || undefined,
      };

      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        setSubmittedExpense(data.expense);
        toast({
          title: 'Expense Submitted',
          description: `"${title}" for ₹${parseFloat(amount).toLocaleString('en-IN')} has been submitted successfully`,
        });
        // Don't reset yet - show the approval chain preview first
      } else {
        const data = await res.json();
        toast({
          title: 'Submission Failed',
          description: data.error || 'Failed to submit expense',
          variant: 'destructive',
        });
      }
    } catch {
      toast({
        title: 'Error',
        description: 'An error occurred while submitting the expense',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  }, [title, description, amount, categoryId, expenseDate, receiptUrl, receiptName, validate, toast]);

  const handleGoToExpenses = useCallback(() => {
    resetForm();
    setCurrentPage('expenses');
  }, [resetForm, setCurrentPage]);

  const handleSubmitAnother = useCallback(() => {
    resetForm();
  }, [resetForm]);

  // Approval chain preview after successful submission
  if (submittedExpense) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-8rem)] p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
              <Check className="h-7 w-7 text-green-600" />
            </div>
            <CardTitle className="text-2xl">Expense Submitted Successfully!</CardTitle>
            <CardDescription>
              Your expense &ldquo;{submittedExpense.title}&rdquo; for ₹{submittedExpense.amount.toLocaleString('en-IN')} has been submitted.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Approval Chain Preview */}
            {submittedExpense.approvals && submittedExpense.approvals.length > 0 ? (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  Approval Chain
                </h3>
                <div className="space-y-2">
                  {submittedExpense.approvals.map((approval, index) => (
                    <div
                      key={approval.id}
                      className="flex items-center gap-3 rounded-lg border p-3 bg-muted/30"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-background text-xs font-bold text-primary">
                        {index + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">
                          {ROLE_LABELS[approval.approver.role] || approval.approver.role}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {approval.approver.name}
                        </p>
                      </div>
                      <Badge
                        variant={approval.status === 'PENDING' ? 'outline' : 'default'}
                        className="shrink-0"
                      >
                        {approval.status}
                      </Badge>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  You will be notified as each approval is processed.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-center">
                <p className="text-sm font-medium text-green-800">
                  This expense was auto-approved — no approvals required.
                </p>
                <p className="text-xs text-green-600 mt-1">
                  The amount is within the auto-approval threshold.
                </p>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button onClick={handleGoToExpenses} className="flex-1">
                View My Expenses
              </Button>
              <Button onClick={handleSubmitAnother} variant="outline" className="flex-1">
                Submit Another Expense
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-8rem)] p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle className="text-2xl">Submit Expense</CardTitle>
          <CardDescription>
            Fill in the details below to submit a new expense for approval.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g., Team lunch at office"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                }}
                aria-invalid={!!errors.title}
                className={errors.title ? 'border-destructive' : ''}
              />
              {errors.title && (
                <p className="text-xs text-destructive flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {errors.title}
                </p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Add any additional details about this expense (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />
            </div>

            {/* Amount & Category in a row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Amount */}
              <div className="space-y-2">
                <Label htmlFor="amount">
                  Amount <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">
                    ₹
                  </span>
                  <Input
                    id="amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
                    }}
                    aria-invalid={!!errors.amount}
                    className={`pl-7 ${errors.amount ? 'border-destructive' : ''}`}
                  />
                </div>
                {errors.amount && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {errors.amount}
                  </p>
                )}
              </div>

              {/* Category */}
              <div className="space-y-2">
                <Label htmlFor="category">
                  Category <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={categoryId}
                  onValueChange={(val) => {
                    setCategoryId(val);
                    if (errors.category) setErrors((prev) => ({ ...prev, category: '' }));
                  }}
                >
                  <SelectTrigger
                    id="category"
                    className={errors.category ? 'border-destructive' : ''}
                    aria-invalid={!!errors.category}
                  >
                    <SelectValue
                      placeholder={categoriesLoading ? 'Loading...' : 'Select category'}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.category && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {errors.category}
                  </p>
                )}
              </div>
            </div>

            {/* Date */}
            <div className="space-y-2">
              <Label htmlFor="expenseDate">
                Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="expenseDate"
                type="date"
                value={expenseDate}
                onChange={(e) => {
                  setExpenseDate(e.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
                }}
                max={getTodayString()}
                aria-invalid={!!errors.date}
                className={errors.date ? 'border-destructive' : ''}
              />
              {errors.date && (
                <p className="text-xs text-destructive flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {errors.date}
                </p>
              )}
            </div>

            {/* Receipt Upload */}
            <div className="space-y-2">
              <Label>Receipt Upload</Label>
              <p className="text-xs text-muted-foreground">
                PDF, JPG, or PNG — Max 5MB
              </p>

              {!selectedFile ? (
                <label
                  htmlFor="receipt-upload"
                  className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/30 px-4 py-8 cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/50"
                >
                  <Upload className="h-8 w-8 text-muted-foreground" />
                  <span className="text-sm font-medium text-muted-foreground">
                    Click to upload receipt
                  </span>
                  <span className="text-xs text-muted-foreground/70">
                    or drag and drop
                  </span>
                  <input
                    id="receipt-upload"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="rounded-lg border bg-muted/30 p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      {selectedFile.type === 'application/pdf' ? (
                        <FileText className="h-5 w-5 text-primary" />
                      ) : (
                        <Paperclip className="h-5 w-5 text-primary" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {uploading ? (
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          <span className="text-xs text-muted-foreground">{uploadProgress}%</span>
                        </div>
                      ) : receiptUrl ? (
                        <Badge variant="default" className="gap-1">
                          <Check className="h-3 w-3" />
                          Uploaded
                        </Badge>
                      ) : null}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={removeFile}
                      disabled={uploading}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Upload progress bar */}
                  {uploading && (
                    <div className="mt-3 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <Button
                type="submit"
                className="w-full"
                disabled={submitting || uploading}
                size="lg"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit Expense'
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
