import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar as CalIcon, CheckCircle2, AlertCircle, Mail, Phone, Building2, User } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import ContactDetail from './ContactDetail';
import type { Contact } from './ContactForm';

interface Row extends Contact {
  owner_name?: string;
}

type Tab = 'today' | 'week' | 'overdue' | 'upcoming';

const statusColors: Record<string, string> = {
  new: 'bg-slate-100 text-slate-700',
  contacted: 'bg-blue-100 text-blue-700',
  qualified: 'bg-indigo-100 text-indigo-700',
  proposal: 'bg-amber-100 text-amber-700',
  won: 'bg-emerald-100 text-emerald-700',
  lost: 'bg-rose-100 text-rose-700',
};

const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const fmtDateKey = (d: Date) => d.toISOString().slice(0, 10);

const fmtDayLabel = (d: Date) => {
  const today = startOfDay(new Date());
  const target = startOfDay(d);
  const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
};

const FollowUpsView: React.FC = () => {
  const { user, profile } = useAuth();
  const isManager = profile?.role === 'manager';
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('today');
  const [detail, setDetail] = useState<Row | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('contacts')
      .select('*')
      .not('follow_up_date', 'is', null)
      .not('status', 'in', '("won","lost")')
      .order('follow_up_date', { ascending: true });

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      setLoading(false);
      return;
    }
    const list = (data || []) as Contact[];
    const ownerIds = Array.from(new Set(list.map((c) => c.owner_id)));
    let ownerMap = new Map<string, string>();
    if (ownerIds.length > 0) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name, email').in('id', ownerIds);
      profs?.forEach((p: any) => ownerMap.set(p.id, p.full_name || p.email));
    }
    setRows(list.map((c) => ({ ...c, owner_name: ownerMap.get(c.owner_id) || 'Unknown' })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const today = startOfDay(new Date());
  const weekEnd = new Date(today); weekEnd.setDate(weekEnd.getDate() + 7);
  const thirtyEnd = new Date(today); thirtyEnd.setDate(thirtyEnd.getDate() + 30);

  const buckets = useMemo(() => {
    const overdue: Row[] = [];
    const todayList: Row[] = [];
    const weekList: Row[] = [];
    const upcoming: Row[] = [];
    rows.forEach((r) => {
      if (!r.follow_up_date) return;
      const d = startOfDay(new Date(r.follow_up_date));
      if (d < today) overdue.push(r);
      else if (d.getTime() === today.getTime()) { todayList.push(r); weekList.push(r); upcoming.push(r); }
      else if (d <= weekEnd) { weekList.push(r); upcoming.push(r); }
      else if (d <= thirtyEnd) upcoming.push(r);
    });
    return { overdue, today: todayList, week: weekList, upcoming };
  }, [rows]);

  const activeRows = tab === 'today' ? buckets.today : tab === 'week' ? buckets.week : tab === 'overdue' ? buckets.overdue : buckets.upcoming;

  const grouped = useMemo(() => {
    const map = new Map<string, Row[]>();
    activeRows.forEach((r) => {
      const key = fmtDateKey(new Date(r.follow_up_date!));
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [activeRows]);

  const completeFollowUp = async (row: Row) => {
    if (!user) return;
    setCompleting(row.id);
    const noteBody = `Follow-up marked complete on ${new Date().toLocaleDateString()} (was scheduled for ${new Date(row.follow_up_date!).toLocaleDateString()}).`;
    const [{ error: noteErr }, { error: updErr }] = await Promise.all([
      supabase.from('notes').insert({ contact_id: row.id, author_id: user.id, body: noteBody }),
      supabase.from('contacts').update({ follow_up_date: null, updated_at: new Date().toISOString() }).eq('id', row.id),
    ]);
    setCompleting(null);
    if (noteErr || updErr) {
      toast({ title: 'Failed', description: (noteErr || updErr)?.message, variant: 'destructive' });
    } else {
      toast({ title: 'Follow-up completed', description: 'Note added automatically.' });
      load();
    }
  };

  const tabs: { id: Tab; label: string; count: number; icon: React.ReactNode; danger?: boolean }[] = [
    { id: 'today', label: 'Today', count: buckets.today.length, icon: <CalIcon className="w-4 h-4" /> },
    { id: 'week', label: 'This Week', count: buckets.week.length, icon: <CalIcon className="w-4 h-4" /> },
    { id: 'overdue', label: 'Overdue', count: buckets.overdue.length, icon: <AlertCircle className="w-4 h-4" />, danger: true },
    { id: 'upcoming', label: 'Next 30 Days', count: buckets.upcoming.length, icon: <CalIcon className="w-4 h-4" /> },
  ];

  return (
    <div>
      <div className="mb-4">
        <h2 className="text-xl font-bold text-slate-900">Follow-up Agenda</h2>
        <p className="text-sm text-slate-500">Stay on top of your pipeline — grouped by day</p>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition ${
                active
                  ? t.danger
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-blue-600 text-white border-blue-600'
                  : t.danger && t.count > 0
                  ? 'bg-white border-rose-200 text-rose-700 hover:bg-rose-50'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.icon}
              {t.label}
              <span className={`px-1.5 py-0.5 rounded text-xs ${active ? 'bg-white/20' : t.danger && t.count > 0 ? 'bg-rose-100' : 'bg-slate-100'}`}>
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <Card className="p-12 text-center text-slate-500">Loading agenda...</Card>
      ) : grouped.length === 0 ? (
        <Card className="p-12 text-center">
          <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500 mb-3" />
          <h3 className="font-semibold text-slate-900 mb-1">All clear!</h3>
          <p className="text-sm text-slate-500">
            No {tab === 'overdue' ? 'overdue follow-ups' : tab === 'today' ? 'follow-ups scheduled for today' : tab === 'week' ? 'follow-ups this week' : 'upcoming follow-ups in the next 30 days'}.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {grouped.map(([dateKey, items]) => {
            const date = new Date(dateKey);
            const isOverdue = startOfDay(date) < today;
            return (
              <div key={dateKey}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-1 h-6 rounded-full ${isOverdue ? 'bg-rose-500' : startOfDay(date).getTime() === today.getTime() ? 'bg-blue-600' : 'bg-slate-300'}`} />
                  <h3 className="font-semibold text-slate-900">{fmtDayLabel(date)}</h3>
                  <span className="text-xs text-slate-500">{date.toLocaleDateString()}</span>
                  <span className="text-xs text-slate-400">• {items.length} {items.length === 1 ? 'item' : 'items'}</span>
                </div>
                <div className="space-y-2">
                  {items.map((row) => (
                    <Card key={row.id} className="p-4 hover:shadow-md transition cursor-pointer" onClick={() => setDetail(row)}>
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold flex-shrink-0">
                          {row.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-semibold text-slate-900">{row.name}</h4>
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[row.status] || statusColors.new}`}>
                              {row.status}
                            </span>
                            {isOverdue && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-medium">
                                Overdue
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs text-slate-600">
                            {row.company && <span className="flex items-center gap-1"><Building2 className="w-3 h-3" />{row.company}</span>}
                            {row.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{row.email}</span>}
                            {row.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{row.phone}</span>}
                            {isManager && row.owner_name && <span className="flex items-center gap-1"><User className="w-3 h-3" />{row.owner_name}</span>}
                          </div>
                        </div>
                        <div onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={completing === row.id}
                            onClick={() => completeFollowUp(row)}
                            className="text-emerald-700 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"
                          >
                            <CheckCircle2 className="w-4 h-4 mr-1.5" />
                            {completing === row.id ? 'Saving...' : 'Complete'}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ContactDetail
        open={!!detail}
        onClose={() => { setDetail(null); load(); }}
        contact={detail}
        ownerName={detail?.owner_name}
      />
    </div>
  );
};

export default FollowUpsView;
