import { supabase } from '../lib/supabase';

export type ContentImportType =
  'kanji' | 'grammar' | 'quiz' | 'reading' | 'listening' | 'flashcards' | 'lesson';

export interface ContentImportBatch {
  id: string;
  content_type: ContentImportType;
  file_name: string | null;
  source_type: 'manual' | 'csv' | 'json' | 'zip';
  total_count: number;
  added_count: number;
  updated_count: number;
  failed_count: number;
  status: 'processing' | 'completed' | 'failed';
  error_details: unknown[];
  created_by: string;
  created_at: string;
  completed_at: string | null;
}

export class ContentImportHistoryService {
  static async list(limit = 50): Promise<ContentImportBatch[]> {
    const { data, error } = await supabase
      .from('content_import_batches')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data || []) as ContentImportBatch[];
  }

  static async record(
    input: Omit<ContentImportBatch, 'id' | 'created_by' | 'created_at' | 'completed_at'> & {
      completed_at?: string | null;
    },
  ) {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) throw new Error('Admin session required');
    const { data, error } = await supabase
      .from('content_import_batches')
      .insert({ ...input, created_by: user.user.id })
      .select('*')
      .single();
    if (error) throw error;
    return data as ContentImportBatch;
  }
}
