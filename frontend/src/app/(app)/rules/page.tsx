'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { Plus, Trash2, Package, FileCode } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { RuleUploadDialog } from '@/components/rules/RuleUploadDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import { formatRelativeTime, formatBytes } from '@/lib/utils';
import type { YaraRule, HayabusaPackage } from '@/types';
import { toast } from 'sonner';

const fetcher = (url: string) => api.get(url).then((r) => r.data);

export default function RulesPage() {
  const [showUpload, setShowUpload] = useState(false);
  const { data: rules, mutate: mutateRules } = useSWR<YaraRule[]>('/rules', fetcher);
  const { data: packages, mutate: mutatePkg } = useSWR<HayabusaPackage[]>('/hayabusa', fetcher);

  const deleteRule = async (id: string) => {
    if (!confirm('Delete this rule?')) return;
    try {
      await api.delete(`/rules/${id}`);
      toast.success('Rule deleted');
      mutateRules();
    } catch {
      toast.error('Failed to delete rule');
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="Rules & Packages" />
      <main className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* YARA Rules */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileCode className="h-4 w-4 text-primary" />
              YARA Rules
            </CardTitle>
            <Button size="sm" onClick={() => setShowUpload(true)}>
              <Plus className="h-3.5 w-3.5" />
              Upload Rule
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {!rules || rules.length === 0 ? (
              <p className="px-6 pb-6 text-sm text-muted-foreground">No rules uploaded yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-t border-b border-border bg-muted/30">
                  <tr>
                    {['Name', 'Description', 'Uploaded', 'Actions'].map((h) => (
                      <th key={h} className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium">{rule.name}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{rule.description ?? '—'}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{formatRelativeTime(rule.uploaded_at)}</td>
                      <td className="px-4 py-3">
                        <Button size="icon" variant="ghost" onClick={() => deleteRule(rule.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Hayabusa Packages */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Package className="h-4 w-4 text-primary" />
              Hayabusa Packages
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {!packages || packages.length === 0 ? (
              <p className="px-6 pb-6 text-sm text-muted-foreground">No Hayabusa packages uploaded.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-t border-b border-border bg-muted/30">
                  <tr>
                    {['Name', 'Version', 'Size', 'Uploaded By', 'Uploaded'].map((h) => (
                      <th key={h} className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {packages.map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium">{pkg.name}</td>
                      <td className="px-4 py-3"><Badge variant="secondary">{pkg.version ?? '—'}</Badge></td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{formatBytes(pkg.file_size ?? 0)}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{pkg.uploaded_by ?? '—'}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{formatRelativeTime(pkg.uploaded_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </main>

      {showUpload && (
        <RuleUploadDialog onClose={() => setShowUpload(false)} onUploaded={() => mutateRules()} />
      )}
    </div>
  );
}

