import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { toast } from '@/components/ui/use-toast';
import { Users, Briefcase } from 'lucide-react';

const AuthPage: React.FC = () => {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'rep' | 'manager'>('rep');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    if (mode === 'signin') {
      const { error } = await signIn(email, password);
      if (error) toast({ title: 'Sign in failed', description: error, variant: 'destructive' });
      else toast({ title: 'Welcome back!' });
    } else {
      if (!fullName.trim()) {
        toast({ title: 'Name required', variant: 'destructive' });
        setLoading(false);
        return;
      }
      const { error } = await signUp(email, password, fullName, role);
      if (error) toast({ title: 'Sign up failed', description: error, variant: 'destructive' });
      else toast({ title: 'Account created!', description: 'You can now sign in.' });
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-8 items-center">
        <div className="hidden md:block space-y-6">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
              <Briefcase className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-slate-900">PipelineCRM</span>
          </div>
          <h1 className="text-4xl font-bold text-slate-900 leading-tight">
            Close more deals.<br />Manage smarter.
          </h1>
          <p className="text-lg text-slate-600">
            A modern CRM built for small sales teams. Track contacts, log notes, set follow-ups, and give your manager full visibility.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-white rounded-lg border border-slate-200">
              <div className="text-2xl font-bold text-blue-600">100%</div>
              <div className="text-sm text-slate-600">Lead visibility</div>
            </div>
            <div className="p-4 bg-white rounded-lg border border-slate-200">
              <div className="text-2xl font-bold text-blue-600">CSV</div>
              <div className="text-sm text-slate-600">Export anytime</div>
            </div>
          </div>
        </div>

        <Card className="p-8 shadow-xl border-slate-200">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">
              {mode === 'signin' ? 'Sign in' : 'Create your account'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {mode === 'signin' ? 'Welcome back to your pipeline' : 'Get started in seconds'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <Label htmlFor="name">Full name</Label>
                <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Jane Doe" required />
              </div>
            )}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required />
            </div>
            {mode === 'signup' && (
              <div>
                <Label>Account type</Label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setRole('rep')}
                    className={`p-3 rounded-lg border text-left transition ${role === 'rep' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}
                  >
                    <Users className="w-4 h-4 mb-1 text-blue-600" />
                    <div className="font-medium text-sm">Sales Rep</div>
                    <div className="text-xs text-slate-500">Manage your leads</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('manager')}
                    className={`p-3 rounded-lg border text-left transition ${role === 'manager' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}
                  >
                    <Briefcase className="w-4 h-4 mb-1 text-blue-600" />
                    <div className="font-medium text-sm">Manager</div>
                    <div className="text-xs text-slate-500">See all team leads</div>
                  </button>
                </div>
              </div>
            )}
            <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700" disabled={loading}>
              {loading ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-600">
            {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
            <button
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
              className="text-blue-600 font-medium hover:underline"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AuthPage;
