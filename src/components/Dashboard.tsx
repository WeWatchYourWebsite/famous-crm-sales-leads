import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import {
  Briefcase, LogOut, Plus, Search, Download, Users, Calendar as CalIcon,
  TrendingUp, AlertCircle, Edit, Trash2, Mail, Phone, List
} from 'lucide-react';

import ContactForm, { type Contact } from './ContactForm';
import ContactDetail from './ContactDetail';
import FollowUpsView from './FollowUpsView';
import { toast } from '@/components/ui/use-toast';


interface ContactRow extends Contact {
  owner_name?: string;
  note_count?: number;
  latest_note?: string;
}

const statusColors: Record<string, string> = {
  new: 'bg-slate-100 text-slate-700',
  contacted: 'bg-blue-100 text-blue-700',
  qualified: 'bg-indigo-100 text-indigo-700',
  proposal: 'bg-amber-100 text-amber-700',
  won: 'bg-emerald-100 text-emerald-700',
  lost: 'bg-rose-100 text-rose-700',
};

const Dashboard: React.FC = () => {
  const { profile, signOut } = useAuth();
  const isManager = profile?.role === 'manager';
  const [view, setView] = useState<'leads' | 'agenda'>('leads');
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [repFilter, setRepFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [detailContact, setDetailContact] = useState<ContactRow | null>(null);

  const loadContacts = async () => {
    setLoading(true);
    const { data: cdata, error } = await supabase
      .from('contacts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast({ title: 'Error loading contacts', description: error.message, variant: 'destructive' });
      setLoading(false);
      return;
    }

    const list = (cdata || []) as Contact[];
    const ownerIds = Array.from(new Set(list.map((c) => c.owner_id)));
    const { data: profs } = await supabase.from('profiles').select('id, full_name, email').in('id', ownerIds);
    const ownerMap = new Map<string, string>();
    profs?.forEach((p: any) => ownerMap.set(p.id, p.full_name || p.email));

    // Note counts + latest note
    const contactIds = list.map((c) => c.id);
    let noteMap = new Map<string, { count: number; latest: string }>();
    if (contactIds.length > 0) {
      const { data: notes } = await supabase
        .from('notes')
        .select('contact_id, body, created_at')
        .in('contact_id', contactIds)
        .order('created_at', { ascending: false });
      notes?.forEach((n: any) => {
        const cur = noteMap.get(n.contact_id);
        if (!cur) noteMap.set(n.contact_id, { count: 1, latest: n.body });
        else noteMap.set(n.contact_id, { count: cur.count + 1, latest: cur.latest });
      });
    }

    setContacts(
      list.map((c) => ({
        ...c,
        owner_name: ownerMap.get(c.owner_id) || 'Unknown',
        note_count: noteMap.get(c.id)?.count || 0,
        latest_note: noteMap.get(c.id)?.latest || '',
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    loadContacts();
  }, []);

  const reps = useMemo(() => {
    const map = new Map<string, string>();
    contacts.forEach((c) => map.set(c.owner_id, c.owner_name || 'Unknown'));
    return Array.from(map.entries());
  }, [contacts]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return contacts.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (repFilter !== 'all' && c.owner_id !== repFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.company || '').toLowerCase().includes(q)
      );
    });
  }, [contacts, search, statusFilter, repFilter]);

  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekFromNow = new Date(today);
    weekFromNow.setDate(weekFromNow.getDate() + 7);
    const overdue = contacts.filter((c) => c.follow_up_date && new Date(c.follow_up_date) < today && c.status !== 'won' && c.status !== 'lost').length;
    const upcoming = contacts.filter((c) => {
      if (!c.follow_up_date) return false;
      const d = new Date(c.follow_up_date);
      return d >= today && d <= weekFromNow;
    }).length;
    const won = contacts.filter((c) => c.status === 'won').length;
    return { total: contacts.length, overdue, upcoming, won };
  }, [contacts]);

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this contact and all its notes?')) return;
    const { error } = await supabase.from('contacts').delete().eq('id', id);
    if (error) toast({ title: 'Error', description: error.message, variant: 'destructive' });
    else {
      toast({ title: 'Contact deleted' });
      loadContacts();
    }
  };

  const exportCSV = () => {
    const headers = ['Name', 'Email', 'Phone', 'Company', 'Status', 'Follow-up Date', 'Owner', 'Notes Count', 'Latest Note', 'Created'];
    const escape = (v: any) => {
      const s = (v ?? '').toString().replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = filtered.map((c) =>
      [c.name, c.email, c.phone, c.company, c.status, c.follow_up_date, c.owner_name, c.note_count, c.latest_note, new Date(c.created_at).toLocaleDateString()].map(escape).join(',')
    );
    const csv = [headers.map(escape).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leads-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'CSV downloaded', description: `${filtered.length} contacts exported` });
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top nav */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <Briefcase className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900">PipelineCRM</h1>
              <p className="text-xs text-slate-500">
                {profile?.full_name} • {isManager ? 'Manager' : 'Sales Rep'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isManager && (
              <Button variant="outline" size="sm" onClick={exportCSV}>
                <Download className="w-4 h-4 mr-2" /> Export CSV
              </Button>
            )}
            <Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-2" /> Add Lead
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide">Total Leads</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <Users className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide">Follow-ups (7d)</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{stats.upcoming}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center">
                <CalIcon className="w-5 h-5 text-indigo-600" />
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide">Overdue</p>
                <p className="text-2xl font-bold text-rose-600 mt-1">{stats.overdue}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-rose-100 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-rose-600" />
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wide">Won Deals</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.won}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-emerald-600" />
              </div>
            </div>
          </Card>
        </div>

        {/* View switcher */}
        <div className="flex gap-2 mb-4 border-b border-slate-200">
          <button
            onClick={() => setView('leads')}
            className={`flex items-center gap-2 px-4 py-2 -mb-px border-b-2 text-sm font-medium transition ${
              view === 'leads' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-4 h-4" /> All Leads
          </button>
          <button
            onClick={() => setView('agenda')}
            className={`flex items-center gap-2 px-4 py-2 -mb-px border-b-2 text-sm font-medium transition ${
              view === 'agenda' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalIcon className="w-4 h-4" /> Agenda
            {(stats.overdue + stats.upcoming) > 0 && (
              <span className="ml-1 text-xs px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                {stats.overdue + stats.upcoming}
              </span>
            )}
          </button>
        </div>

        {view === 'agenda' ? (
          <FollowUpsView />
        ) : (
          <>
            {/* Filters */}
            <Card className="p-4 mb-4">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name, email, or company..."
                    className="pl-9"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 px-3 rounded-md border border-input bg-background text-sm"
                >
                  <option value="all">All statuses</option>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="qualified">Qualified</option>
                  <option value="proposal">Proposal</option>
                  <option value="won">Won</option>
                  <option value="lost">Lost</option>
                </select>
                {isManager && (
                  <select
                    value={repFilter}
                    onChange={(e) => setRepFilter(e.target.value)}
                    className="h-10 px-3 rounded-md border border-input bg-background text-sm"
                  >
                    <option value="all">All reps</option>
                    {reps.map(([id, name]) => (
                      <option key={id} value={id}>{name}</option>
                    ))}
                  </select>
                )}
              </div>
            </Card>

            {/* Table */}
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr className="text-left">
                      <th className="px-4 py-3 font-medium text-slate-600">Contact</th>
                      <th className="px-4 py-3 font-medium text-slate-600 hidden md:table-cell">Company</th>
                      <th className="px-4 py-3 font-medium text-slate-600 hidden lg:table-cell">Contact Info</th>
                      <th className="px-4 py-3 font-medium text-slate-600">Status</th>
                      <th className="px-4 py-3 font-medium text-slate-600 hidden md:table-cell">Follow-up</th>
                      {isManager && <th className="px-4 py-3 font-medium text-slate-600 hidden lg:table-cell">Owner</th>}
                      <th className="px-4 py-3 font-medium text-slate-600 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={7} className="text-center py-12 text-slate-500">Loading...</td></tr>
                    ) : filtered.length === 0 ? (
                      <tr><td colSpan={7} className="text-center py-12 text-slate-500">
                        {contacts.length === 0 ? 'No leads yet. Add your first one!' : 'No leads match your filters.'}
                      </td></tr>
                    ) : filtered.map((c) => {
                      const overdue = c.follow_up_date && new Date(c.follow_up_date) < today && c.status !== 'won' && c.status !== 'lost';
                      return (
                        <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50 transition cursor-pointer" onClick={() => setDetailContact(c)}>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold">
                                {c.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-medium text-slate-900">{c.name}</div>
                                {c.note_count! > 0 && (
                                  <div className="text-xs text-slate-500">{c.note_count} note{c.note_count !== 1 ? 's' : ''}</div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700 hidden md:table-cell">{c.company || '—'}</td>
                          <td className="px-4 py-3 hidden lg:table-cell">
                            <div className="space-y-0.5">
                              {c.email && <div className="flex items-center gap-1 text-xs text-slate-600"><Mail className="w-3 h-3" />{c.email}</div>}
                              {c.phone && <div className="flex items-center gap-1 text-xs text-slate-600"><Phone className="w-3 h-3" />{c.phone}</div>}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[c.status] || statusColors.new}`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 hidden md:table-cell">
                            {c.follow_up_date ? (
                              <span className={`text-xs ${overdue ? 'text-rose-600 font-semibold' : 'text-slate-600'}`}>
                                {new Date(c.follow_up_date).toLocaleDateString()}
                                {overdue && ' (overdue)'}
                              </span>
                            ) : <span className="text-slate-400">—</span>}
                          </td>
                          {isManager && (
                            <td className="px-4 py-3 text-slate-600 hidden lg:table-cell text-xs">{c.owner_name}</td>
                          )}
                          <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => { setEditing(c); setFormOpen(true); }}
                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition"
                                title="Edit"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(c.id)}
                                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filtered.length > 0 && (
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-sm text-slate-600">
                  Showing {filtered.length} of {contacts.length} leads
                </div>
              )}
            </Card>
          </>
        )}
      </main>


      <ContactForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadContacts}
        contact={editing}
      />
      <ContactDetail
        open={!!detailContact}
        onClose={() => setDetailContact(null)}
        contact={detailContact}
        ownerName={detailContact?.owner_name}
      />
    </div>
  );
};

export default Dashboard;
