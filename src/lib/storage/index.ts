import { isSupabaseConfigured } from '../supabase';
import type { DataService } from './DataService';
import { LocalDataService } from './localService';
import { SupabaseDataService } from './supabaseService';

export const dataService: DataService = isSupabaseConfigured
  ? new SupabaseDataService()
  : new LocalDataService();
