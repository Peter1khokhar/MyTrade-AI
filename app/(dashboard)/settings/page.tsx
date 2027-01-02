'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Lock, PencilLine, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loading, Notice, PageHeader, Row, Section } from '@/components/ui/kit';


interface UserData {
  id: string;
  name: string;
  email: string;
  plan: 'free' | 'pro' | 'premium';
  createdAt: string;
}

export default function SettingsPage() {
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [name, setName] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const fetchUser = async () => {
    try {
      const res = await fetch('/api/user');
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        setName(data.user.name);
      }
    } catch (error) {
      console.error('Failed to fetch user:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUser();
  }, []);

  const handleUpdateProfile = async () => {
    setIsSaving(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/user', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message);
        toast.error(data.message);
        return;
      }

      toast.success('Profile updated!');
      setSuccess('Profile updated successfully');
      fetchUser();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      toast.error('Update failed');
      setError('Update failed');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      setError('New password and confirm password must match');
      return;
    }

    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      setError('Password must be at least 6 characters');
      return;
    }

    setIsSaving(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/user', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message);
        toast.error(data.message);
        return;
      }

      toast.success('Password changed!');
      setSuccess('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      toast.error('Update failed');
      setError('Update failed');
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  if (isLoading) return <Loading />;

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" text="Manage your profile and preferences" />

      {error && <Notice tone="bad">{error}</Notice>}
      {success && <Notice tone="good">{success}</Notice>}

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Section title="Account info" text="Your account details" icon={UserRound}>
            <Row label="Email">{user?.email}</Row>
            <Row label="Plan">
              <span className="flex items-center gap-3">
                <span className="rounded-full bg-primary/15 px-3 py-0.5 text-xs font-semibold capitalize text-primary">{user?.plan || 'free'}</span>
                <Link href="/pricing" className="text-sm font-medium text-primary hover:underline">See plans</Link>
              </span>
            </Row>
            {user?.createdAt && <Row label="Member since">{formatDate(user.createdAt)}</Row>}
            <p className="mt-2 text-xs text-muted-foreground">Email cannot be changed.</p>
          </Section>

          <Section title="Update profile" text="Change your name" icon={PencilLine}>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your name" className="h-11" />
              </div>
              <button type="button" onClick={handleUpdateProfile} disabled={isSaving || name === user?.name} className="btn-primary h-11 px-5">
                {isSaving && <Loader2 className="size-4 animate-spin" />} Save changes
              </button>
            </div>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Change password" text="Update your password" icon={Lock}>
            <div className="space-y-4">
              {(
                [
                  ['currentPassword', 'Current password', currentPassword, setCurrentPassword, 'Old password', 'current-password'],
                  ['newPassword', 'New password', newPassword, setNewPassword, 'New password (min 6 chars)', 'new-password'],
                  ['confirmPassword', 'Confirm new password', confirmPassword, setConfirmPassword, 'New password again', 'new-password'],
                ] as const
              ).map(([id, label, value, set, placeholder, auto]) => (
                <div key={id} className="space-y-2">
                  <Label htmlFor={id}>{label}</Label>
                  <Input id={id} type="password" autoComplete={auto} value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} className="h-11" />
                </div>
              ))}
              <button type="button" onClick={handleUpdatePassword} disabled={isSaving || !currentPassword || !newPassword || !confirmPassword} className="btn-primary h-11 px-5">
                {isSaving && <Loader2 className="size-4 animate-spin" />} Change password
              </button>
            </div>
          </Section>

          <Section title="Security tips" icon={ShieldCheck}>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground marker:text-primary">
              <li>Use a strong password (8+ characters, numbers, symbols)</li>
              <li>Never share your password with anyone</li>
              <li>Change your password regularly</li>
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}
