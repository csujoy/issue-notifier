'use client';

import { useState } from 'react';
import { Plus, Trash2, RefreshCw, GitBranch, AlertCircle } from 'lucide-react';
import { trpc } from '@/lib/trpc/client';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

export default function RepositoriesPage() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [repoUrl, setRepoUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { toast } = useToast();
  const utils = trpc.useUtils();

  // Fetch repositories from database
  const { data: repositories, isLoading } = trpc.github.listRepos.useQuery();

  // Add repository mutation
  const addRepoMutation = trpc.github.addRepo.useMutation({
    onSuccess: () => {
      toast({
        title: 'Repository added',
        description: 'Successfully connected repository',
      });
      utils.github.listRepos.invalidate();
      setIsAddDialogOpen(false);
      setRepoUrl('');
    },
    onError: (error) => {
      toast({
        title: 'Failed to add repository',
        description: error.message,
        variant: 'destructive',
      });
    },
    onSettled: () => {
      setIsSubmitting(false);
    },
  });

  // Remove repository mutation
  const removeRepoMutation = trpc.github.removeRepo.useMutation({
    onSuccess: () => {
      toast({
        title: 'Repository removed',
        description: 'Repository has been disconnected',
      });
      utils.github.listRepos.invalidate();
    },
    onError: (error) => {
      toast({
        title: 'Failed to remove repository',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleAddRepository = () => {
    // Parse GitHub URL or owner/repo format
    let owner = '';
    let name = '';

    const trimmed = repoUrl.trim();

    if (trimmed.includes('github.com')) {
      // URL format: https://github.com/owner/repo
      const match = trimmed.match(/github\.com\/([^\/]+)\/([^\/]+)/);
      if (match) {
        owner = match[1];
        name = match[2].replace(/\.git$/, '');
      }
    } else if (trimmed.includes('/')) {
      // owner/repo format
      const parts = trimmed.split('/');
      owner = parts[0];
      name = parts[1];
    }

    if (!owner || !name) {
      toast({
        title: 'Invalid format',
        description: 'Please enter a valid GitHub repository URL or owner/repo format',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    addRepoMutation.mutate({ owner, name });
  };

  const handleRemoveRepository = (repositoryId: string) => {
    if (confirm('Are you sure you want to remove this repository?')) {
      removeRepoMutation.mutate({ repositoryId });
    }
  };

  const getSyncStatusBadge = (syncStatus: string) => {
    switch (syncStatus) {
      case 'COMPLETED':
        return <Badge variant="default">Synced</Badge>;
      case 'IN_PROGRESS':
        return <Badge variant="secondary">Syncing...</Badge>;
      case 'FAILED':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="outline">Pending</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Repositories</h1>
          <p className="text-muted-foreground mt-1">
            Manage GitHub repositories for issue tracking
          </p>
        </div>

        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Repository
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add GitHub Repository</DialogTitle>
              <DialogDescription>
                Enter a GitHub repository URL or owner/repo format. You need read access to add a repository.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="repo-url">Repository</Label>
                <Input
                  id="repo-url"
                  placeholder="https://github.com/owner/repo or owner/repo"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isSubmitting) {
                      handleAddRepository();
                    }
                  }}
                />
              </div>

              <div className="rounded-lg border bg-muted/50 p-3">
                <p className="text-sm text-muted-foreground">
                  <AlertCircle className="inline h-4 w-4 mr-1" />
                  You can add any repository you have read access to, even if you're not an admin.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsAddDialogOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleAddRepository}
                disabled={isSubmitting || !repoUrl.trim()}
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Adding...
                  </>
                ) : (
                  'Add Repository'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-6 bg-muted rounded w-3/4 mb-2" />
                <div className="h-4 bg-muted rounded w-1/2" />
              </CardHeader>
              <CardContent>
                <div className="h-4 bg-muted rounded w-full mb-2" />
                <div className="h-4 bg-muted rounded w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : repositories && repositories.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {repositories.map((repo) => (
            <Card key={repo.id} className="hover:bg-accent/50 transition-colors">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <GitBranch className="h-4 w-4" />
                      {repo.name}
                    </CardTitle>
                    <CardDescription>{repo.owner}</CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveRepository(repo.id)}
                    disabled={removeRepoMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Status</span>
                  {getSyncStatusBadge(repo.syncStatus)}
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Issues</span>
                  <span className="font-medium">{repo._count?.issues || 0}</span>
                </div>

                {repo.lastSyncAt && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Last synced</span>
                    <span className="text-xs">
                      {new Date(repo.lastSyncAt).toLocaleDateString()}
                    </span>
                  </div>
                )}

                {repo.webhookEnabled && (
                  <Badge variant="outline" className="w-full justify-center">
                    Webhook Active
                  </Badge>
                )}
              </CardContent>

              <CardFooter>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => window.open(`https://github.com/${repo.fullName}`, '_blank')}
                >
                  View on GitHub
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-dashed">
          <CardHeader className="text-center py-12">
            <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-muted flex items-center justify-center">
              <GitBranch className="h-6 w-6 text-muted-foreground" />
            </div>
            <CardTitle>No repositories yet</CardTitle>
            <CardDescription className="max-w-md mx-auto">
              Add your first GitHub repository to start tracking issues and sending email notifications when they're resolved.
            </CardDescription>
          </CardHeader>
          <CardFooter className="justify-center pb-12">
            <Button onClick={() => setIsAddDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Your First Repository
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
