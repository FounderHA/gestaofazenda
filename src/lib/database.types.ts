export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      animal_events: {
        Row: {
          animal_id: string
          buyer: string | null
          calf_id: string | null
          cause: string | null
          created_at: string
          created_by: string | null
          dose: string | null
          expected_calving: string | null
          farm_id: string
          id: string
          inseminator: string | null
          kind: string
          medication: string | null
          new_status: string | null
          notes: string | null
          occurred_on: string
          pregnant: boolean | null
          price: number | null
          repro_batch_id: string | null
          semen_id: string | null
          stock_item_id: string | null
          updated_at: string
          updated_by: string | null
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          buyer?: string | null
          calf_id?: string | null
          cause?: string | null
          created_at?: string
          created_by?: string | null
          dose?: string | null
          expected_calving?: string | null
          farm_id: string
          id?: string
          inseminator?: string | null
          kind: string
          medication?: string | null
          new_status?: string | null
          notes?: string | null
          occurred_on: string
          pregnant?: boolean | null
          price?: number | null
          repro_batch_id?: string | null
          semen_id?: string | null
          stock_item_id?: string | null
          updated_at?: string
          updated_by?: string | null
          weight_kg?: number | null
        }
        Update: {
          animal_id?: string
          buyer?: string | null
          calf_id?: string | null
          cause?: string | null
          created_at?: string
          created_by?: string | null
          dose?: string | null
          expected_calving?: string | null
          farm_id?: string
          id?: string
          inseminator?: string | null
          kind?: string
          medication?: string | null
          new_status?: string | null
          notes?: string | null
          occurred_on?: string
          pregnant?: boolean | null
          price?: number | null
          repro_batch_id?: string | null
          semen_id?: string | null
          stock_item_id?: string | null
          updated_at?: string
          updated_by?: string | null
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'animal_events_animal_id_fkey'
            columns: ['animal_id']
            isOneToOne: false
            referencedRelation: 'animals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animal_events_calf_id_fkey'
            columns: ['calf_id']
            isOneToOne: false
            referencedRelation: 'animals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animal_events_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animal_events_repro_batch_id_fkey'
            columns: ['repro_batch_id']
            isOneToOne: false
            referencedRelation: 'repro_batches'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animal_events_semen_id_fkey'
            columns: ['semen_id']
            isOneToOne: false
            referencedRelation: 'semen'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animal_events_semen_id_fkey'
            columns: ['semen_id']
            isOneToOne: false
            referencedRelation: 'semen_balance'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animal_events_stock_item_id_fkey'
            columns: ['stock_item_id']
            isOneToOne: false
            referencedRelation: 'stock_items'
            referencedColumns: ['id']
          },
        ]
      }
      animal_photos: {
        Row: {
          animal_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          is_main: boolean
          path: string
          taken_on: string
          thumb_path: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          is_main?: boolean
          path: string
          taken_on?: string
          thumb_path: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          animal_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          is_main?: boolean
          path?: string
          taken_on?: string
          thumb_path?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'animal_photos_animal_id_fkey'
            columns: ['animal_id']
            isOneToOne: false
            referencedRelation: 'animals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animal_photos_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      animals: {
        Row: {
          birth_date: string | null
          breed_id: string | null
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          father_id: string | null
          father_semen_id: string | null
          id: string
          is_matrix: boolean
          marking_number: string | null
          milk_avg_l: number | null
          mother_id: string | null
          name: string | null
          owner_id: string | null
          repro_status: string | null
          sex: string
          species: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          breed_id?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          father_id?: string | null
          father_semen_id?: string | null
          id?: string
          is_matrix?: boolean
          marking_number?: string | null
          milk_avg_l?: number | null
          mother_id?: string | null
          name?: string | null
          owner_id?: string | null
          repro_status?: string | null
          sex: string
          species?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          birth_date?: string | null
          breed_id?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          father_id?: string | null
          father_semen_id?: string | null
          id?: string
          is_matrix?: boolean
          marking_number?: string | null
          milk_avg_l?: number | null
          mother_id?: string | null
          name?: string | null
          owner_id?: string | null
          repro_status?: string | null
          sex?: string
          species?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'animals_breed_id_fkey'
            columns: ['breed_id']
            isOneToOne: false
            referencedRelation: 'breeds'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animals_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animals_father_id_fkey'
            columns: ['father_id']
            isOneToOne: false
            referencedRelation: 'animals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animals_father_semen_id_fkey'
            columns: ['father_semen_id']
            isOneToOne: false
            referencedRelation: 'semen'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animals_father_semen_id_fkey'
            columns: ['father_semen_id']
            isOneToOne: false
            referencedRelation: 'semen_balance'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animals_mother_id_fkey'
            columns: ['mother_id']
            isOneToOne: false
            referencedRelation: 'animals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'animals_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'owners'
            referencedColumns: ['id']
          },
        ]
      }
      app_events: {
        Row: {
          details: NonNullable<Json>
          event_type: string
          farm_id: string | null
          id: number
          occurred_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          details?: NonNullable<Json>
          event_type: string
          farm_id?: string | null
          id?: never
          occurred_at?: string
          user_id?: string | null
        }
        Update: {
          details?: NonNullable<Json>
          event_type?: string
          farm_id?: string | null
          id?: never
          occurred_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'app_events_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      audit_log: {
        Row: {
          farm_id: string | null
          id: number
          new_data: Json | null
          occurred_at: string
          old_data: Json | null
          operation: string
          record_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          farm_id?: string | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          operation: string
          record_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          farm_id?: string | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          operation?: string
          record_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      breeds: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category_id: string
          competence: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_reason: string | null
          description: string
          farm_id: string
          id: string
          paid_on: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id: string
          competence: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_reason?: string | null
          description: string
          farm_id: string
          id?: string
          paid_on: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          amount?: number
          category_id?: string
          competence?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_reason?: string | null
          description?: string
          farm_id?: string
          id?: string
          paid_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'expenses_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'expense_categories'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'expenses_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      farm_members: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          role: Database['public']['Enums']['farm_role']
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          role: Database['public']['Enums']['farm_role']
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          role?: Database['public']['Enums']['farm_role']
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'farm_members_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'farm_members_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      farms: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          has_milk_tank: boolean
          id: string
          milking_weekdays: number[]
          name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          has_milk_tank?: boolean
          id?: string
          milking_weekdays?: number[]
          name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          has_milk_tank?: boolean
          id?: string
          milking_weekdays?: number[]
          name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      inseminators: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'inseminators_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      milk_entries: {
        Row: {
          corrects_id: string | null
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          kind: string
          liters: number
          notes: string | null
          occurred_on: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          corrects_id?: string | null
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          kind: string
          liters: number
          notes?: string | null
          occurred_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          corrects_id?: string | null
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          kind?: string
          liters?: number
          notes?: string | null
          occurred_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'milk_entries_corrects_id_fkey'
            columns: ['corrects_id']
            isOneToOne: false
            referencedRelation: 'milk_entries'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'milk_entries_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      owners: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          font_size: string
          full_name: string
          id: string
          is_master: boolean
          theme: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email?: string
          font_size?: string
          full_name?: string
          id: string
          is_master?: boolean
          theme?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          font_size?: string
          full_name?: string
          id?: string
          is_master?: boolean
          theme?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      repro_batch_animals: {
        Row: {
          ai_event_id: string | null
          animal_id: string
          batch_id: string
          created_at: string
          created_by: string | null
          diagnosis: string | null
          diagnosis_event_id: string | null
          farm_id: string
          id: string
          removed_on: string | null
          removed_reason: string | null
          semen_id: string | null
          updated_at: string
          updated_by: string | null
          with_bull: boolean
        }
        ComputedFields: never
        Insert: {
          ai_event_id?: string | null
          animal_id: string
          batch_id: string
          created_at?: string
          created_by?: string | null
          diagnosis?: string | null
          diagnosis_event_id?: string | null
          farm_id: string
          id?: string
          removed_on?: string | null
          removed_reason?: string | null
          semen_id?: string | null
          updated_at?: string
          updated_by?: string | null
          with_bull?: boolean
        }
        Update: {
          ai_event_id?: string | null
          animal_id?: string
          batch_id?: string
          created_at?: string
          created_by?: string | null
          diagnosis?: string | null
          diagnosis_event_id?: string | null
          farm_id?: string
          id?: string
          removed_on?: string | null
          removed_reason?: string | null
          semen_id?: string | null
          updated_at?: string
          updated_by?: string | null
          with_bull?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'repro_batch_animals_ai_event_id_fkey'
            columns: ['ai_event_id']
            isOneToOne: false
            referencedRelation: 'animal_events'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_animals_animal_id_fkey'
            columns: ['animal_id']
            isOneToOne: false
            referencedRelation: 'animals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_animals_batch_id_fkey'
            columns: ['batch_id']
            isOneToOne: false
            referencedRelation: 'repro_batches'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_animals_diagnosis_event_id_fkey'
            columns: ['diagnosis_event_id']
            isOneToOne: false
            referencedRelation: 'animal_events'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_animals_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_animals_semen_id_fkey'
            columns: ['semen_id']
            isOneToOne: false
            referencedRelation: 'semen'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_animals_semen_id_fkey'
            columns: ['semen_id']
            isOneToOne: false
            referencedRelation: 'semen_balance'
            referencedColumns: ['id']
          },
        ]
      }
      repro_batch_step_products: {
        Row: {
          created_at: string
          created_by: string | null
          dose_per_animal: number
          farm_id: string
          id: string
          step_id: string
          stock_item_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          dose_per_animal: number
          farm_id: string
          id?: string
          step_id: string
          stock_item_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dose_per_animal?: number
          farm_id?: string
          id?: string
          step_id?: string
          stock_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'repro_batch_step_products_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_step_products_step_id_fkey'
            columns: ['step_id']
            isOneToOne: false
            referencedRelation: 'repro_batch_steps'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_step_products_stock_item_id_fkey'
            columns: ['stock_item_id']
            isOneToOne: false
            referencedRelation: 'stock_items'
            referencedColumns: ['id']
          },
        ]
      }
      repro_batch_steps: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          day: number
          done_at: string | null
          done_by: string | null
          done_on: string | null
          due_on: string
          farm_id: string
          id: string
          kind: string
          name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          day: number
          done_at?: string | null
          done_by?: string | null
          done_on?: string | null
          due_on: string
          farm_id: string
          id?: string
          kind: string
          name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          day?: number
          done_at?: string | null
          done_by?: string | null
          done_on?: string | null
          due_on?: string
          farm_id?: string
          id?: string
          kind?: string
          name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'repro_batch_steps_batch_id_fkey'
            columns: ['batch_id']
            isOneToOne: false
            referencedRelation: 'repro_batches'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batch_steps_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      repro_batches: {
        Row: {
          bull_days_after_ai: number | null
          bull_exposure: boolean
          bull_id: string | null
          created_at: string
          created_by: string | null
          diagnosis_days_after_ai: number
          farm_id: string
          id: string
          inseminator: string | null
          name: string
          notes: string | null
          protocol_id: string | null
          protocol_name: string
          start_date: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          bull_days_after_ai?: number | null
          bull_exposure: boolean
          bull_id?: string | null
          created_at?: string
          created_by?: string | null
          diagnosis_days_after_ai: number
          farm_id: string
          id?: string
          inseminator?: string | null
          name: string
          notes?: string | null
          protocol_id?: string | null
          protocol_name: string
          start_date: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bull_days_after_ai?: number | null
          bull_exposure?: boolean
          bull_id?: string | null
          created_at?: string
          created_by?: string | null
          diagnosis_days_after_ai?: number
          farm_id?: string
          id?: string
          inseminator?: string | null
          name?: string
          notes?: string | null
          protocol_id?: string | null
          protocol_name?: string
          start_date?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'repro_batches_bull_id_fkey'
            columns: ['bull_id']
            isOneToOne: false
            referencedRelation: 'animals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batches_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_batches_protocol_id_fkey'
            columns: ['protocol_id']
            isOneToOne: false
            referencedRelation: 'repro_protocols'
            referencedColumns: ['id']
          },
        ]
      }
      repro_protocol_steps: {
        Row: {
          created_at: string
          created_by: string | null
          day: number
          farm_id: string
          id: string
          is_ai: boolean
          name: string
          protocol_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          day: number
          farm_id: string
          id?: string
          is_ai?: boolean
          name: string
          protocol_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day?: number
          farm_id?: string
          id?: string
          is_ai?: boolean
          name?: string
          protocol_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'repro_protocol_steps_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_protocol_steps_protocol_id_fkey'
            columns: ['protocol_id']
            isOneToOne: false
            referencedRelation: 'repro_protocols'
            referencedColumns: ['id']
          },
        ]
      }
      repro_protocols: {
        Row: {
          active: boolean
          bull_days_after_ai: number | null
          bull_exposure: boolean
          created_at: string
          created_by: string | null
          diagnosis_days_after_ai: number
          farm_id: string
          id: string
          name: string
          notes: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bull_days_after_ai?: number | null
          bull_exposure?: boolean
          created_at?: string
          created_by?: string | null
          diagnosis_days_after_ai?: number
          farm_id: string
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          bull_days_after_ai?: number | null
          bull_exposure?: boolean
          created_at?: string
          created_by?: string | null
          diagnosis_days_after_ai?: number
          farm_id?: string
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'repro_protocols_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      repro_step_products: {
        Row: {
          created_at: string
          created_by: string | null
          dose_per_animal: number
          farm_id: string
          id: string
          step_id: string
          stock_item_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          dose_per_animal: number
          farm_id: string
          id?: string
          step_id: string
          stock_item_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dose_per_animal?: number
          farm_id?: string
          id?: string
          step_id?: string
          stock_item_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'repro_step_products_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_step_products_step_id_fkey'
            columns: ['step_id']
            isOneToOne: false
            referencedRelation: 'repro_protocol_steps'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'repro_step_products_stock_item_id_fkey'
            columns: ['stock_item_id']
            isOneToOne: false
            referencedRelation: 'stock_items'
            referencedColumns: ['id']
          },
        ]
      }
      semen: {
        Row: {
          breed_id: string | null
          bull_name: string
          bull_registry: string | null
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          doses_purchased: number
          farm_id: string
          id: string
          purchase_date: string | null
          supplier: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          breed_id?: string | null
          bull_name: string
          bull_registry?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          doses_purchased: number
          farm_id: string
          id?: string
          purchase_date?: string | null
          supplier?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          breed_id?: string | null
          bull_name?: string
          bull_registry?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          doses_purchased?: number
          farm_id?: string
          id?: string
          purchase_date?: string | null
          supplier?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'semen_breed_id_fkey'
            columns: ['breed_id']
            isOneToOne: false
            referencedRelation: 'breeds'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'semen_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      stock_items: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          ideal_qty: number | null
          last_unit_cost: number | null
          min_qty: number | null
          name: string
          quantity: number
          type_id: string
          unit_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          ideal_qty?: number | null
          last_unit_cost?: number | null
          min_qty?: number | null
          name: string
          quantity?: number
          type_id: string
          unit_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          ideal_qty?: number | null
          last_unit_cost?: number | null
          min_qty?: number | null
          name?: string
          quantity?: number
          type_id?: string
          unit_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'stock_items_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stock_items_type_id_fkey'
            columns: ['type_id']
            isOneToOne: false
            referencedRelation: 'stock_types'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stock_items_unit_id_fkey'
            columns: ['unit_id']
            isOneToOne: false
            referencedRelation: 'units'
            referencedColumns: ['id']
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          invoice_number: string | null
          invoice_path: string | null
          invoice_thumb_path: string | null
          item_id: string
          kind: string
          notes: string | null
          purchase_date: string | null
          quantity: number
          supplier_id: string | null
          unit_cost: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          invoice_number?: string | null
          invoice_path?: string | null
          invoice_thumb_path?: string | null
          item_id: string
          kind: string
          notes?: string | null
          purchase_date?: string | null
          quantity: number
          supplier_id?: string | null
          unit_cost?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          invoice_number?: string | null
          invoice_path?: string | null
          invoice_thumb_path?: string | null
          item_id?: string
          kind?: string
          notes?: string | null
          purchase_date?: string | null
          quantity?: number
          supplier_id?: string | null
          unit_cost?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'stock_movements_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stock_movements_item_id_fkey'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'stock_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stock_movements_supplier_id_fkey'
            columns: ['supplier_id']
            isOneToOne: false
            referencedRelation: 'suppliers'
            referencedColumns: ['id']
          },
        ]
      }
      stock_types: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          active: boolean
          city: string | null
          created_at: string
          created_by: string | null
          document: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          city?: string | null
          created_at?: string
          created_by?: string | null
          document?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          city?: string | null
          created_at?: string
          created_by?: string | null
          document?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      task_materials: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          farm_id: string
          id: string
          provided_at: string | null
          provided_by: string | null
          quantity: number
          stock_item_id: string | null
          task_id: string
          unit_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          farm_id: string
          id?: string
          provided_at?: string | null
          provided_by?: string | null
          quantity: number
          stock_item_id?: string | null
          task_id: string
          unit_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          farm_id?: string
          id?: string
          provided_at?: string | null
          provided_by?: string | null
          quantity?: number
          stock_item_id?: string | null
          task_id?: string
          unit_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'task_materials_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'task_materials_stock_item_id_fkey'
            columns: ['stock_item_id']
            isOneToOne: false
            referencedRelation: 'stock_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'task_materials_task_id_fkey'
            columns: ['task_id']
            isOneToOne: false
            referencedRelation: 'tasks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'task_materials_unit_id_fkey'
            columns: ['unit_id']
            isOneToOne: false
            referencedRelation: 'units'
            referencedColumns: ['id']
          },
        ]
      }
      task_photos: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          path: string
          task_id: string
          thumb_path: string
          update_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          path: string
          task_id: string
          thumb_path: string
          update_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          path?: string
          task_id?: string
          thumb_path?: string
          update_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'task_photos_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'task_photos_task_id_fkey'
            columns: ['task_id']
            isOneToOne: false
            referencedRelation: 'tasks'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'task_photos_update_id_fkey'
            columns: ['update_id']
            isOneToOne: false
            referencedRelation: 'task_updates'
            referencedColumns: ['id']
          },
        ]
      }
      task_updates: {
        Row: {
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          kind: string
          notes: string | null
          task_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          kind: string
          notes?: string | null
          task_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          kind?: string
          notes?: string | null
          task_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'task_updates_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'task_updates_task_id_fkey'
            columns: ['task_id']
            isOneToOne: false
            referencedRelation: 'tasks'
            referencedColumns: ['id']
          },
        ]
      }
      tasks: {
        Row: {
          animal_id: string | null
          assignee_id: string | null
          cancel_reason: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          due_date: string | null
          farm_id: string
          id: string
          priority: string
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          animal_id?: string | null
          assignee_id?: string | null
          cancel_reason?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          due_date?: string | null
          farm_id: string
          id?: string
          priority?: string
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          animal_id?: string | null
          assignee_id?: string | null
          cancel_reason?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          due_date?: string | null
          farm_id?: string
          id?: string
          priority?: string
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'tasks_animal_id_fkey'
            columns: ['animal_id']
            isOneToOne: false
            referencedRelation: 'animals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'tasks_assignee_id_fkey'
            columns: ['assignee_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'tasks_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
      units: {
        Row: {
          abbreviation: string
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          abbreviation: string
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          abbreviation?: string
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      history: {
        Row: {
          details: Json | null
          event_type: string | null
          farm_id: string | null
          id: number | null
          new_data: Json | null
          occurred_at: string | null
          old_data: Json | null
          operation: string | null
          record_id: string | null
          source: string | null
          table_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      semen_balance: {
        Row: {
          doses_left: number | null
          doses_purchased: number
          farm_id: string
          id: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'semen_farm_id_fkey'
            columns: ['farm_id']
            isOneToOne: false
            referencedRelation: 'farms'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Functions: {
      complete_repro_batch_step: { Args: { p_date: string; p_step: string }; Returns: undefined }
      create_repro_batch: { Args: { p_data: Json; p_farm: string; p_id: string }; Returns: string }
      log_app_event: {
        Args: { p_details?: Json; p_event_type: string; p_farm_id?: string }
        Returns: undefined
      }
      log_failed_login: { Args: { p_email: string }; Returns: undefined }
      milk_balance: { Args: { p_farm: string }; Returns: number }
      register_repro_batch_ai: { Args: { p_data: Json; p_date: string; p_step: string }; Returns: undefined }
      register_repro_batch_diagnosis: {
        Args: { p_data: Json; p_date: string; p_step: string }
        Returns: undefined
      }
      save_repro_protocol: { Args: { p_data: Json; p_farm: string; p_id: string }; Returns: string }
      start_repro_batch_bull: { Args: { p_data: Json; p_date: string; p_step: string }; Returns: undefined }
      system_usage: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      farm_role: 'admin' | 'operator'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      farm_role: ['admin', 'operator'],
    },
  },
} as const
