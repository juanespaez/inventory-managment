export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      cost_records: {
        Row: {
          amount: number
          category: string
          created_at: string
          date: string
          id: string
          label: string
          restaurant_id: string
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          date?: string
          id?: string
          label: string
          restaurant_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          date?: string
          id?: string
          label?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_records_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_logs: {
        Row: {
          errors: Json
          file_name: string
          id: string
          imported_at: string
          restaurant_id: string
          rows_imported: number
          template_id: string | null
        }
        Insert: {
          errors?: Json
          file_name: string
          id?: string
          imported_at?: string
          restaurant_id: string
          rows_imported?: number
          template_id?: string | null
        }
        Update: {
          errors?: Json
          file_name?: string
          id?: string
          imported_at?: string
          restaurant_id?: string
          rows_imported?: number
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_logs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "import_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      import_templates: {
        Row: {
          column_mapping: Json
          created_at: string
          file_type: string
          id: string
          name: string
          parsing_rules: Json
          restaurant_id: string
        }
        Insert: {
          column_mapping?: Json
          created_at?: string
          file_type: string
          id?: string
          name: string
          parsing_rules?: Json
          restaurant_id: string
        }
        Update: {
          column_mapping?: Json
          created_at?: string
          file_type?: string
          id?: string
          name?: string
          parsing_rules?: Json
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_templates_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          condition: string | null
          id: string
          min_stock: number
          product_id: string
          quantity: number
          restaurant_id: string
          type: string
          updated_at: string
        }
        Insert: {
          condition?: string | null
          id?: string
          min_stock?: number
          product_id: string
          quantity?: number
          restaurant_id: string
          type?: string
          updated_at?: string
        }
        Update: {
          condition?: string | null
          id?: string
          min_stock?: number
          product_id?: string
          quantity?: number
          restaurant_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          active: boolean
          allergens: string[] | null
          category_id: string | null
          created_at: string
          description: string | null
          emoji: string | null
          id: string
          image_url: string | null
          name: string
          portion_type_id: string | null
          prep_time: number | null
          price: number
          recipe_id: string | null
          restaurant_id: string
          story: string | null
          tags: string[] | null
        }
        Insert: {
          active?: boolean
          allergens?: string[] | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          emoji?: string | null
          id?: string
          image_url?: string | null
          name: string
          portion_type_id?: string | null
          prep_time?: number | null
          price: number
          recipe_id?: string | null
          restaurant_id: string
          story?: string | null
          tags?: string[] | null
        }
        Update: {
          active?: boolean
          allergens?: string[] | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          emoji?: string | null
          id?: string
          image_url?: string | null
          name?: string
          portion_type_id?: string | null
          prep_time?: number | null
          price?: number
          recipe_id?: string | null
          restaurant_id?: string
          story?: string | null
          tags?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "restaurant_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_portion_type_id_fkey"
            columns: ["portion_type_id"]
            isOneToOne: false
            referencedRelation: "restaurant_portion_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          allergy_note: string | null
          created_at: string
          id: string
          menu_item_id: string
          order_id: string
          picky_note: string | null
          qty: number
          restaurant_id: string
          special_price: number | null
          special_price_reason: string | null
          status: string
        }
        Insert: {
          allergy_note?: string | null
          created_at?: string
          id?: string
          menu_item_id: string
          order_id: string
          picky_note?: string | null
          qty?: number
          restaurant_id: string
          special_price?: number | null
          special_price_reason?: string | null
          status?: string
        }
        Update: {
          allergy_note?: string | null
          created_at?: string
          id?: string
          menu_item_id?: string
          order_id?: string
          picky_note?: string | null
          qty?: number
          restaurant_id?: string
          special_price?: number | null
          special_price_reason?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          closed_at: string | null
          created_at: string
          id: string
          restaurant_id: string
          table_id: string
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          id?: string
          restaurant_id: string
          table_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          id?: string
          restaurant_id?: string
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          created_at: string
          id: string
          name: string
          price_per_gram: number | null
          price_per_unit: number | null
          quantity_purchased_kg: number | null
          restaurant_id: string
          status: string
          unit_id: string | null
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          id?: string
          name: string
          price_per_gram?: number | null
          price_per_unit?: number | null
          quantity_purchased_kg?: number | null
          restaurant_id: string
          status?: string
          unit_id?: string | null
        }
        Update: {
          category_id?: string | null
          created_at?: string
          id?: string
          name?: string
          price_per_gram?: number | null
          price_per_unit?: number | null
          quantity_purchased_kg?: number | null
          restaurant_id?: string
          status?: string
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "restaurant_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "restaurant_units"
            referencedColumns: ["id"]
          },
        ]
      }
      providers: {
        Row: {
          address: string | null
          category: string | null
          contact: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          restaurant_id: string
          status: string
        }
        Insert: {
          address?: string | null
          category?: string | null
          contact?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          restaurant_id: string
          status?: string
        }
        Update: {
          address?: string | null
          category?: string | null
          contact?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          restaurant_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "providers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          created_at: string
          date: string
          id: string
          product_id: string
          provider_id: string | null
          quantity: number
          restaurant_id: string
          status: string
          total: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          date?: string
          id?: string
          product_id: string
          provider_id?: string | null
          quantity: number
          restaurant_id: string
          status?: string
          total: number
          unit_price: number
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          product_id?: string
          provider_id?: string | null
          quantity?: number
          restaurant_id?: string
          status?: string
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_ingredients: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          recipe_id: string
          restaurant_id: string
          role: string
          unit_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          recipe_id: string
          restaurant_id: string
          role?: string
          unit_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          recipe_id?: string
          restaurant_id?: string
          role?: string
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "restaurant_units"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          category_id: string | null
          cost_per_plate: number | null
          created_at: string
          id: string
          name: string
          portions: number
          restaurant_id: string
        }
        Insert: {
          category_id?: string | null
          cost_per_plate?: number | null
          created_at?: string
          id?: string
          name: string
          portions?: number
          restaurant_id: string
        }
        Update: {
          category_id?: string | null
          cost_per_plate?: number | null
          created_at?: string
          id?: string
          name?: string
          portions?: number
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "restaurant_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendations: {
        Row: {
          created_at: string
          id: string
          payload: Json
          restaurant_id: string
          type: string
        }
        Insert: {
          created_at?: string
          id?: string
          payload?: Json
          restaurant_id: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: Json
          restaurant_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_categories: {
        Row: {
          created_at: string
          entity_type: string
          id: string
          name: string
          restaurant_id: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          entity_type: string
          id?: string
          name: string
          restaurant_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          entity_type?: string
          id?: string
          name?: string
          restaurant_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_portion_types: {
        Row: {
          created_at: string
          id: string
          name: string
          restaurant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          restaurant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_portion_types_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_units: {
        Row: {
          abbreviation: string
          created_at: string
          id: string
          name: string
          restaurant_id: string
        }
        Insert: {
          abbreviation: string
          created_at?: string
          id?: string
          name: string
          restaurant_id: string
        }
        Update: {
          abbreviation?: string
          created_at?: string
          id?: string
          name?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_units_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      tables: {
        Row: {
          created_at: string
          id: string
          number: number
          restaurant_id: string
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          number: number
          restaurant_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          number?: number
          restaurant_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tables_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          restaurant_id: string
          role: string
        }
        Insert: {
          created_at?: string
          display_name: string
          id: string
          restaurant_id: string
          role: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          restaurant_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      auth_restaurant_id: { Args: never; Returns: string }
      auth_role: { Args: never; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">
type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never
