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
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      categorias: {
        Row: {
          id: string
          nome: string
          usuario_id: string | null
        }
        Insert: {
          id?: string
          nome: string
          usuario_id?: string | null
        }
        Update: {
          id?: string
          nome?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categorias_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      chatbot_permissoes: {
        Row: {
          chatbot_id: string
          criado_em: string | null
          id: string
          pode_copiar_embed: boolean | null
          pode_editar: boolean | null
          pode_mudar_modos: boolean | null
          pode_mudar_temperatura: boolean | null
          pode_personalizar: boolean | null
          pode_ver_logs: boolean | null
          usuario_id: string
        }
        Insert: {
          chatbot_id: string
          criado_em?: string | null
          id?: string
          pode_copiar_embed?: boolean | null
          pode_editar?: boolean | null
          pode_mudar_modos?: boolean | null
          pode_mudar_temperatura?: boolean | null
          pode_personalizar?: boolean | null
          pode_ver_logs?: boolean | null
          usuario_id: string
        }
        Update: {
          chatbot_id?: string
          criado_em?: string | null
          id?: string
          pode_copiar_embed?: boolean | null
          pode_editar?: boolean | null
          pode_mudar_modos?: boolean | null
          pode_mudar_temperatura?: boolean | null
          pode_personalizar?: boolean | null
          pode_ver_logs?: boolean | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chatbot_permissoes_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chatbot_permissoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      chatbot_resumos_mensais: {
        Row: {
          ano: number
          chatbot_id: string
          criado_em: string
          id: string
          mes: number
          resumo: string
          temas_principais: string[] | null
          total_bbs_consumidos: number
          total_conversas: number
          total_mensagens: number
        }
        Insert: {
          ano: number
          chatbot_id: string
          criado_em?: string
          id?: string
          mes: number
          resumo: string
          temas_principais?: string[] | null
          total_bbs_consumidos?: number
          total_conversas?: number
          total_mensagens?: number
        }
        Update: {
          ano?: number
          chatbot_id?: string
          criado_em?: string
          id?: string
          mes?: number
          resumo?: string
          temas_principais?: string[] | null
          total_bbs_consumidos?: number
          total_conversas?: number
          total_mensagens?: number
        }
        Relationships: [
          {
            foreignKeyName: "chatbot_resumos_mensais_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
        ]
      }
      chatbot_temas: {
        Row: {
          atualizado_em: string
          chatbot_id: string
          contagem: number
          criado_em: string
          id: string
          tema: string
          ultima_ocorrencia: string
        }
        Insert: {
          atualizado_em?: string
          chatbot_id: string
          contagem?: number
          criado_em?: string
          id?: string
          tema: string
          ultima_ocorrencia?: string
        }
        Update: {
          atualizado_em?: string
          chatbot_id?: string
          contagem?: number
          criado_em?: string
          id?: string
          tema?: string
          ultima_ocorrencia?: string
        }
        Relationships: [
          {
            foreignKeyName: "chatbot_temas_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
        ]
      }
      chatbots: {
        Row: {
          about_config: Json | null
          atualizado_em: string | null
          bbs_consumidos: number | null
          bloqueado: boolean | null
          categoria_id: string | null
          criado_em: string | null
          custom_suggestions: string[] | null
          estender_iframe: boolean | null
          icone_url: string | null
          id: string
          iframe_config: Json | null
          modo_conteudos: Json | null
          modos: Json
          n8n_endpoint_url: string | null
          nome: string
          pacote_id: string | null
          response_format: Json | null
          saldo_bbs: number | null
          style_config: Json | null
          system_prompt: string
          temperatura: number | null
          ultimo_consumo: string | null
          url_base: string | null
          usuario_id: string | null
        }
        Insert: {
          about_config?: Json | null
          atualizado_em?: string | null
          bbs_consumidos?: number | null
          bloqueado?: boolean | null
          categoria_id?: string | null
          criado_em?: string | null
          custom_suggestions?: string[] | null
          estender_iframe?: boolean | null
          icone_url?: string | null
          id?: string
          iframe_config?: Json | null
          modo_conteudos?: Json | null
          modos?: Json
          n8n_endpoint_url?: string | null
          nome: string
          pacote_id?: string | null
          response_format?: Json | null
          saldo_bbs?: number | null
          style_config?: Json | null
          system_prompt: string
          temperatura?: number | null
          ultimo_consumo?: string | null
          url_base?: string | null
          usuario_id?: string | null
        }
        Update: {
          about_config?: Json | null
          atualizado_em?: string | null
          bbs_consumidos?: number | null
          bloqueado?: boolean | null
          categoria_id?: string | null
          criado_em?: string | null
          custom_suggestions?: string[] | null
          estender_iframe?: boolean | null
          icone_url?: string | null
          id?: string
          iframe_config?: Json | null
          modo_conteudos?: Json | null
          modos?: Json
          n8n_endpoint_url?: string | null
          nome?: string
          pacote_id?: string | null
          response_format?: Json | null
          saldo_bbs?: number | null
          style_config?: Json | null
          system_prompt?: string
          temperatura?: number | null
          ultimo_consumo?: string | null
          url_base?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chatbots_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chatbots_pacote_id_fkey"
            columns: ["pacote_id"]
            isOneToOne: false
            referencedRelation: "pacotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chatbots_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      codigos_recarga: {
        Row: {
          bbs: number
          chatbot_id: string | null
          codigo: string
          criado_em: string | null
          criado_por: string | null
          id: string
          plano_recarga_id: string
          usado: boolean | null
          usado_em: string | null
          usado_por: string | null
        }
        Insert: {
          bbs: number
          chatbot_id?: string | null
          codigo: string
          criado_em?: string | null
          criado_por?: string | null
          id?: string
          plano_recarga_id: string
          usado?: boolean | null
          usado_em?: string | null
          usado_por?: string | null
        }
        Update: {
          bbs?: number
          chatbot_id?: string | null
          codigo?: string
          criado_em?: string | null
          criado_por?: string | null
          id?: string
          plano_recarga_id?: string
          usado?: boolean | null
          usado_em?: string | null
          usado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "codigos_recarga_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codigos_recarga_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codigos_recarga_plano_recarga_id_fkey"
            columns: ["plano_recarga_id"]
            isOneToOne: false
            referencedRelation: "planos_recarga"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codigos_recarga_usado_por_fkey"
            columns: ["usado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      estatisticas_chatbot: {
        Row: {
          bbs_consumidos: number | null
          chatbot_id: string
          data: string
          id: string
          mensagens_enviadas: number | null
          tokens_usados: number | null
        }
        Insert: {
          bbs_consumidos?: number | null
          chatbot_id: string
          data: string
          id?: string
          mensagens_enviadas?: number | null
          tokens_usados?: number | null
        }
        Update: {
          bbs_consumidos?: number | null
          chatbot_id?: string
          data?: string
          id?: string
          mensagens_enviadas?: number | null
          tokens_usados?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "estatisticas_chatbot_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_recargas: {
        Row: {
          bbs_adicionados: number
          chatbot_id: string
          codigo_recarga_id: string | null
          criado_em: string | null
          id: string
          saldo_anterior: number
          saldo_novo: number
          tipo: string
          usuario_id: string
        }
        Insert: {
          bbs_adicionados: number
          chatbot_id: string
          codigo_recarga_id?: string | null
          criado_em?: string | null
          id?: string
          saldo_anterior: number
          saldo_novo: number
          tipo: string
          usuario_id: string
        }
        Update: {
          bbs_adicionados?: number
          chatbot_id?: string
          codigo_recarga_id?: string | null
          criado_em?: string | null
          id?: string
          saldo_anterior?: number
          saldo_novo?: number
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "historico_recargas_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_recargas_codigo_recarga_id_fkey"
            columns: ["codigo_recarga_id"]
            isOneToOne: false
            referencedRelation: "codigos_recarga"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_recargas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      logs_chatbot: {
        Row: {
          bb_consumido: number | null
          chatbot_id: string | null
          criado_em: string | null
          dominio: string | null
          id: string
          ip_address: string | null
          latencia_ms: number | null
          mensagem: string
          modo: string | null
          origem: Database["public"]["Enums"]["log_origin"]
          resposta: string | null
          sessao_id: string | null
          tokens: number | null
          url_pagina: string | null
          user_agent: string | null
          usuario_id: string | null
        }
        Insert: {
          bb_consumido?: number | null
          chatbot_id?: string | null
          criado_em?: string | null
          dominio?: string | null
          id?: string
          ip_address?: string | null
          latencia_ms?: number | null
          mensagem: string
          modo?: string | null
          origem: Database["public"]["Enums"]["log_origin"]
          resposta?: string | null
          sessao_id?: string | null
          tokens?: number | null
          url_pagina?: string | null
          user_agent?: string | null
          usuario_id?: string | null
        }
        Update: {
          bb_consumido?: number | null
          chatbot_id?: string | null
          criado_em?: string | null
          dominio?: string | null
          id?: string
          ip_address?: string | null
          latencia_ms?: number | null
          mensagem?: string
          modo?: string | null
          origem?: Database["public"]["Enums"]["log_origin"]
          resposta?: string | null
          sessao_id?: string | null
          tokens?: number | null
          url_pagina?: string | null
          user_agent?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "logs_chatbot_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logs_chatbot_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      logs_n8n: {
        Row: {
          chatbot_id: string
          criado_em: string
          dominio: string | null
          erro: string | null
          fallback_ativado: boolean
          id: string
          ip_address: string | null
          latencia_ms: number | null
          mensagem: string
          payload: Json | null
          resposta_json: Json | null
          resposta_texto: string | null
          sessao_id: string | null
          status_http: number | null
          sucesso: boolean
          url_pagina: string | null
          user_agent: string | null
          usuario_id: string | null
        }
        Insert: {
          chatbot_id: string
          criado_em?: string
          dominio?: string | null
          erro?: string | null
          fallback_ativado?: boolean
          id?: string
          ip_address?: string | null
          latencia_ms?: number | null
          mensagem: string
          payload?: Json | null
          resposta_json?: Json | null
          resposta_texto?: string | null
          sessao_id?: string | null
          status_http?: number | null
          sucesso?: boolean
          url_pagina?: string | null
          user_agent?: string | null
          usuario_id?: string | null
        }
        Update: {
          chatbot_id?: string
          criado_em?: string
          dominio?: string | null
          erro?: string | null
          fallback_ativado?: boolean
          id?: string
          ip_address?: string | null
          latencia_ms?: number | null
          mensagem?: string
          payload?: Json | null
          resposta_json?: Json | null
          resposta_texto?: string | null
          sessao_id?: string | null
          status_http?: number | null
          sucesso?: boolean
          url_pagina?: string | null
          user_agent?: string | null
          usuario_id?: string | null
        }
        Relationships: []
      }
      notificacoes: {
        Row: {
          conteudo: string
          criado_em: string | null
          enviado_para: string[] | null
          enviado_por: string | null
          id: string
          titulo: string
        }
        Insert: {
          conteudo: string
          criado_em?: string | null
          enviado_para?: string[] | null
          enviado_por?: string | null
          id?: string
          titulo: string
        }
        Update: {
          conteudo?: string
          criado_em?: string | null
          enviado_para?: string[] | null
          enviado_por?: string | null
          id?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_enviado_por_fkey"
            columns: ["enviado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      pacotes: {
        Row: {
          ativo: boolean | null
          atualizado_em: string | null
          bbs_incluidos: number
          criado_em: string | null
          custo_por_bb: number
          detalhes: string[] | null
          id: string
          nome: string
          preco_kz: number
          tipo: Database["public"]["Enums"]["tipo_pacote"]
        }
        Insert: {
          ativo?: boolean | null
          atualizado_em?: string | null
          bbs_incluidos: number
          criado_em?: string | null
          custo_por_bb: number
          detalhes?: string[] | null
          id?: string
          nome: string
          preco_kz: number
          tipo: Database["public"]["Enums"]["tipo_pacote"]
        }
        Update: {
          ativo?: boolean | null
          atualizado_em?: string | null
          bbs_incluidos?: number
          criado_em?: string | null
          custo_por_bb?: number
          detalhes?: string[] | null
          id?: string
          nome?: string
          preco_kz?: number
          tipo?: Database["public"]["Enums"]["tipo_pacote"]
        }
        Relationships: []
      }
      planos_recarga: {
        Row: {
          ativo: boolean | null
          bbs_incluidos: number
          criado_em: string | null
          custo_por_bb: number
          id: string
          nome: string
          preco_kz: number
          tipo: Database["public"]["Enums"]["tipo_recarga"]
        }
        Insert: {
          ativo?: boolean | null
          bbs_incluidos: number
          criado_em?: string | null
          custo_por_bb: number
          id?: string
          nome: string
          preco_kz: number
          tipo: Database["public"]["Enums"]["tipo_recarga"]
        }
        Update: {
          ativo?: boolean | null
          bbs_incluidos?: number
          criado_em?: string | null
          custo_por_bb?: number
          id?: string
          nome?: string
          preco_kz?: number
          tipo?: Database["public"]["Enums"]["tipo_recarga"]
        }
        Relationships: []
      }
      solicitacoes_chatbot: {
        Row: {
          area_atuacao: string
          atualizado_em: string
          chatbot_id: string | null
          criado_em: string
          descricao_erro: string | null
          descricao_funcional: string
          estilo_visual: string | null
          id: string
          nome_chatbot: string
          observacoes_admin: string | null
          preferencias_comportamento: string | null
          preferencias_integracao: string | null
          respondido_por: string | null
          status: string
          tipo_solicitacao: string
          urgencia: string | null
          usuario_id: string
        }
        Insert: {
          area_atuacao: string
          atualizado_em?: string
          chatbot_id?: string | null
          criado_em?: string
          descricao_erro?: string | null
          descricao_funcional: string
          estilo_visual?: string | null
          id?: string
          nome_chatbot: string
          observacoes_admin?: string | null
          preferencias_comportamento?: string | null
          preferencias_integracao?: string | null
          respondido_por?: string | null
          status?: string
          tipo_solicitacao?: string
          urgencia?: string | null
          usuario_id: string
        }
        Update: {
          area_atuacao?: string
          atualizado_em?: string
          chatbot_id?: string | null
          criado_em?: string
          descricao_erro?: string | null
          descricao_funcional?: string
          estilo_visual?: string | null
          id?: string
          nome_chatbot?: string
          observacoes_admin?: string | null
          preferencias_comportamento?: string | null
          preferencias_integracao?: string | null
          respondido_por?: string | null
          status?: string
          tipo_solicitacao?: string
          urgencia?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_chatbot_chatbot_id_fkey"
            columns: ["chatbot_id"]
            isOneToOne: false
            referencedRelation: "chatbots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_chatbot_respondido_por_fkey"
            columns: ["respondido_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_chatbot_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      usuarios: {
        Row: {
          ativo: boolean | null
          atualizado_em: string | null
          criado_em: string | null
          email: string
          empresa: string | null
          id: string
          nome: string
          senha_hash: string
          tipo: Database["public"]["Enums"]["user_type"]
        }
        Insert: {
          ativo?: boolean | null
          atualizado_em?: string | null
          criado_em?: string | null
          email: string
          empresa?: string | null
          id?: string
          nome: string
          senha_hash: string
          tipo?: Database["public"]["Enums"]["user_type"]
        }
        Update: {
          ativo?: boolean | null
          atualizado_em?: string | null
          criado_em?: string | null
          email?: string
          empresa?: string | null
          id?: string
          nome?: string
          senha_hash?: string
          tipo?: Database["public"]["Enums"]["user_type"]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_update_solicitacao_status: {
        Args: {
          p_observacoes?: string
          p_solicitacao_id: string
          p_status: string
          p_user_id: string
        }
        Returns: {
          atualizado_em: string
          id: string
          observacoes_admin: string
          respondido_por: string
          status: string
        }[]
      }
      admin_upsert_pacote:
        | {
            Args: {
              p_ativo?: boolean
              p_bbs_incluidos: number
              p_custo_por_bb: number
              p_nome: string
              p_pacote_id?: string
              p_preco_kz: number
              p_tipo?: Database["public"]["Enums"]["tipo_pacote"]
              p_user_id: string
            }
            Returns: string
          }
        | {
            Args: {
              p_ativo?: boolean
              p_bbs_incluidos: number
              p_custo_por_bb: number
              p_detalhes?: string[]
              p_nome: string
              p_pacote_id?: string
              p_preco_kz: number
              p_tipo?: Database["public"]["Enums"]["tipo_pacote"]
              p_user_id: string
            }
            Returns: string
          }
      aplicar_recarga: {
        Args: { p_chatbot_id: string; p_codigo: string; p_usuario_id: string }
        Returns: Json
      }
      backfill_chatbot_consumption: {
        Args: { p_chatbot_id: string }
        Returns: Json
      }
      backfill_user_chatbots: { Args: { p_user_id: string }; Returns: Json }
      calcular_custo_kz: { Args: { tokens: number }; Returns: number }
      consumir_bbs: {
        Args: { p_chatbot_id: string; p_tokens_usados: number }
        Returns: Json
      }
      generate_recharge_code: { Args: never; Returns: string }
      get_chatbot_daily_stats: {
        Args: {
          p_chatbot_id: string
          p_end_date?: string
          p_start_date?: string
          p_user_id: string
        }
        Returns: {
          bbs: number
          data: string
          mensagens: number
          tokens: number
        }[]
      }
      get_chatbot_logs: {
        Args: {
          p_chatbot_id: string
          p_end_date?: string
          p_limit?: number
          p_start_date?: string
          p_user_id: string
        }
        Returns: {
          bb_consumido: number
          criado_em: string
          dominio: string
          id: string
          mensagem: string
          modo: string
          origem: string
          resposta: string
          sessao_id: string
          tokens: number
        }[]
      }
      get_chatbot_statistics: {
        Args: {
          p_chatbot_id: string
          p_end_date?: string
          p_start_date?: string
          p_user_id: string
        }
        Returns: {
          bbs_consumidos_total: number
          bloqueado: boolean
          pacote_bbs_incluidos: number
          pacote_nome: string
          pacote_tipo: string
          saldo_atual: number
          total_bbs_consumidos: number
          total_mensagens: number
          total_tokens: number
          ultima_interacao: string
        }[]
      }
      get_current_user_id: { Args: never; Returns: string }
      get_current_user_type: { Args: never; Returns: string }
      get_domain_stats: {
        Args: { chatbot_uuid: string }
        Returns: {
          dominio: string
          latencia_media: number
          total_interacoes: number
          total_tokens: number
          ultimo_uso: string
          usuarios_unicos: number
        }[]
      }
      get_hourly_activity: {
        Args: { end_date: string; start_date: string }
        Returns: {
          hour: string
          users: number
        }[]
      }
      get_user_activity_stats: {
        Args: { end_date: string; start_date: string }
        Returns: {
          avg_duration: number
          conversations: number
          month: string
          users: number
        }[]
      }
      get_user_conversations: {
        Args: {
          p_assistant_type?: string
          p_end_date?: string
          p_start_date?: string
          p_user_id: string
        }
        Returns: {
          last_message_at: string
          message_count: number
          messages: Json
          session_id: string
          started_at: string
          topic: string
        }[]
      }
      get_user_daily_messages: {
        Args: { activity_date: string; user_uuid: string }
        Returns: number
      }
      is_admin_user: { Args: { user_uuid: string }; Returns: boolean }
      recalculate_chatbot_balance: {
        Args: { p_chatbot_id: string }
        Returns: Json
      }
      save_chatbot: {
        Args: { p_chatbot_id?: string; p_payload?: Json; p_user_id: string }
        Returns: {
          about_config: Json | null
          atualizado_em: string | null
          bbs_consumidos: number | null
          bloqueado: boolean | null
          categoria_id: string | null
          criado_em: string | null
          custom_suggestions: string[] | null
          estender_iframe: boolean | null
          icone_url: string | null
          id: string
          iframe_config: Json | null
          modo_conteudos: Json | null
          modos: Json
          n8n_endpoint_url: string | null
          nome: string
          pacote_id: string | null
          response_format: Json | null
          saldo_bbs: number | null
          style_config: Json | null
          system_prompt: string
          temperatura: number | null
          ultimo_consumo: string | null
          url_base: string | null
          usuario_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "chatbots"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_activities: {
        Args: {
          category_filter?: string
          end_date?: string
          search_term?: string
          start_date?: string
          user_id?: string
        }
        Returns: {
          action_type: string
          activity_user_id: string
          assistant_category: string
          assistant_name: string
          avg_session_time: number
          category: string
          created_at: string
          deleted_by_user: Json
          description: string
          email: string
          id: string
          messages_sent: number
          nome_usuario: string
          session_duration: number
          total_conversations: number
          total_messages_day: number
          user_type: Database["public"]["Enums"]["user_role"]
        }[]
      }
      set_current_user_id: { Args: { user_uuid: string }; Returns: undefined }
    }
    Enums: {
      log_origin: "app" | "iframe"
      tipo_pacote: "starter" | "business" | "enterprise"
      tipo_recarga: "sos" | "basic" | "plus" | "max"
      user_role: "admin" | "normal_user"
      user_type: "admin" | "usuario"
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

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      log_origin: ["app", "iframe"],
      tipo_pacote: ["starter", "business", "enterprise"],
      tipo_recarga: ["sos", "basic", "plus", "max"],
      user_role: ["admin", "normal_user"],
      user_type: ["admin", "usuario"],
    },
  },
} as const
