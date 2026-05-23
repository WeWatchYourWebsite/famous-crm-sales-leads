import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/components/ui/use-toast';
import { Mail, Phone, Building2, Calendar, MessageSquare, Trash2 } from 'lucide-react';
import type { Contact } from './ContactForm';

interface Note {
  id: string;
  body: string;
  created_at: string;
  author_id: string;
  author_name?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  contact: Contact | null;
  ownerName?: string;
}

const statusColors: Record<string, string> = {
  new: 'bg-slate-100 text-slate-700',
  contacted: 'bg-blue-100 text-blue-700',
  qualified: 'bg-indigo-100 text-indigo-700',
  proposal: 'bg-amber-100 text-amber-700',
  won: 'bg-emerald-100 text-emerald-700',
  lost: 'bg-rose-100 text-rose-700',
};

const ContactDetail: React.FC<Props> = ({ open, onClose, contact, ownerName }) => {
  const { user, profile } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNote, setNewNote] = useState('');
  const [loading, setLoading] = useState(false);

  const loadNotes = async () => {
    if (!contact) return;
    const { data: notesData } = await supabase
      .from('notes')
      .select('id, body, created_at, author_id')
      .eq('contact_id', contact.id)
      .order('created_at', { ascending: false });

    if (!notesData) {
      setNotes([]);
      return;
    }
    const authorIds = Array.from(new Set(notesData.map((n) => n.author_id)));
    const { data: profs } = await supabase.from('profiles').select('id, full_name, email').in('id', authorIds);
    const map = new Map<string, string>();
    profs?.forEach((p: any) => map.set(p.id, p.full_name || p.email));
    setNotes(notesData.map((n: any) => ({ ...n, author_name: map.get(n.author_id) || 'Unknown' })));
  };

  useEffect(() => {
    if (open && contact) loadNotes();
  }, [open, contact?.id]);

  const addNote = async () => {
    if (!newNote.trim() || !contact || !user) return;
    setLoading(true);
    const { error } = await supabase.from('notes').insert({
      contact_id: contact.id,
      author_id: user.id,
      body: newNote.trim(),
    });
    setLoading(false);
    if (error) {
      toast({ title: 'Failed to add note', description: error.message, variant: 'destructive' });
    } else {
      setNewNote('');
      loadNotes();
      toast({ title: 'Note added' });
    }
  };

  const deleteNote = async (id: string) => {
    const { error } = await supabase.from('notes').delete().eq('id', id);
    if (error) toast({ title: 'Failed', description: error.message, variant: 'destructive' });
    else loadNotes();
  };

  if (!contact) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-lg">
              {contact.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-xl">{contact.name}</div>
              <div className="flex items-center gap-2 mt-1">
                <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[contact.status] || statusColors.new}`}>
                  {contact.status}
                </span>
                {ownerName && profile?.role === 'manager' && (
                  <span className="text-xs text-slate-500">Owned by {ownerName}</span>
                )}
              </div>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 py-2">
          {contact.email && (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Mail className="w-4 h-4 text-slate-400" />
              <a href={`mailto:${contact.email}`} className="hover:text-blue-600 truncate">{contact.email}</a>
            </div>
          )}
          {contact.phone && (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Phone className="w-4 h-4 text-slate-400" />
              <a href={`tel:${contact.phone}`} className="hover:text-blue-600">{contact.phone}</a>
            </div>
          )}
          {contact.company && (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Building2 className="w-4 h-4 text-slate-400" />
              <span>{contact.company}</span>
            </div>
          )}
          {contact.follow_up_date && (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>Follow-up: {new Date(contact.follow_up_date).toLocaleDateString()}</span>
            </div>
          )}
        </div>

        <div className="border-t pt-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <MessageSquare className="w-4 h-4" /> Notes & Activity ({notes.length})
          </h3>
          <div className="space-y-2 mb-3">
            <Textarea
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Log a call, meeting note, or update..."
              rows={3}
            />
            <Button onClick={addNote} disabled={loading || !newNote.trim()} className="bg-blue-600 hover:bg-blue-700">
              {loading ? 'Adding...' : 'Add Note'}
            </Button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {notes.length === 0 && (
              <p className="text-sm text-slate-500 italic text-center py-4">No notes yet. Add the first one above.</p>
            )}
            {notes.map((note) => (
              <div key={note.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 group">
                <div className="flex justify-between items-start gap-2">
                  <div className="flex-1">
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">{note.body}</p>
                    <p className="text-xs text-slate-500 mt-2">
                      {note.author_name} • {new Date(note.created_at).toLocaleString()}
                    </p>
                  </div>
                  {(note.author_id === user?.id || profile?.role === 'manager') && (
                    <button
                      onClick={() => deleteNote(note.id)}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ContactDetail;
