
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "adaptacoes": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string,"data_aplicacao": string,"descricao": string,"disciplina_id": string | null,"id": string,"trimestre": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"data_aplicacao"?: string,"descricao": string,"disciplina_id"?: string | null,"id"?: string,"trimestre"?: number | null
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"data_aplicacao"?: string,"descricao"?: string,"disciplina_id"?: string | null,"id"?: string,"trimestre"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "adaptacoes_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "adaptacoes_disciplina_id_fkey"
      columns: ["disciplina_id"]
isOneToOne: false
      referencedRelation: "disciplinas"
      referencedColumns: ["id"]
    }
                  ]
                },"aluno_deficiencias": {
                  Row: {
                    "aluno_id": string,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string,"deficiencia_id": string,"id": string,"observacoes": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"deficiencia_id": string,"id"?: string,"observacoes"?: string | null
                  }
                  Update: {
                    "aluno_id"?: string,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"deficiencia_id"?: string,"id"?: string,"observacoes"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "aluno_deficiencias_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "aluno_deficiencias_deficiencia_id_fkey"
      columns: ["deficiencia_id"]
isOneToOne: false
      referencedRelation: "deficiencias"
      referencedColumns: ["id"]
    }
                  ]
                },"aluno_matriculas": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number,"ano_serie_id": string,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string,"id": string,"turma": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo": number,"ano_serie_id": string,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"id"?: string,"turma": string
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number,"ano_serie_id"?: string,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"id"?: string,"turma"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "aluno_matriculas_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "aluno_matriculas_ano_serie_id_fkey"
      columns: ["ano_serie_id"]
isOneToOne: false
      referencedRelation: "anos_series"
      referencedColumns: ["id"]
    }
                  ]
                },"alunos": {
                  Row: {
                    "ano_letivo": number,"ano_serie_id": string,"ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string,"id": string,"nome_completo": string,"observacoes": string | null,"turma": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_letivo": number,"ano_serie_id": string,"ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"id"?: string,"nome_completo": string,"observacoes"?: string | null,"turma": string
                  }
                  Update: {
                    "ano_letivo"?: number,"ano_serie_id"?: string,"ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"id"?: string,"nome_completo"?: string,"observacoes"?: string | null,"turma"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alunos_ano_serie_id_fkey"
      columns: ["ano_serie_id"]
isOneToOne: false
      referencedRelation: "anos_series"
      referencedColumns: ["id"]
    }
                  ]
                },"anos_series": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string | null,"etapa": string,"id": string,"nome": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"etapa": string,"id"?: string,"nome": string,"ordem": number
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"etapa"?: string,"id"?: string,"nome"?: string,"ordem"?: number
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "criado_em": string,"dados_anteriores": Json | null,"dados_novos": Json | null,"esquema": string,"id": string,"operacao": string,"registro_id": string | null,"tabela": string,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"dados_anteriores"?: Json | null,"dados_novos"?: Json | null,"esquema"?: string,"id"?: string,"operacao": string,"registro_id"?: string | null,"tabela": string,"usuario_id"?: string | null
                  }
                  Update: {
                    "criado_em"?: string,"dados_anteriores"?: Json | null,"dados_novos"?: Json | null,"esquema"?: string,"id"?: string,"operacao"?: string,"registro_id"?: string | null,"tabela"?: string,"usuario_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"avaliacao_competencias": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em": string,"atualizado_por": string | null,"competencia_id": string,"criado_em": string,"criado_por": string,"id": string,"nivel_id": string,"observacao": string | null,"trimestre": number
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em"?: string,"atualizado_por"?: string | null,"competencia_id": string,"criado_em"?: string,"criado_por"?: string,"id"?: string,"nivel_id": string,"observacao"?: string | null,"trimestre": number
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number,"atualizado_em"?: string,"atualizado_por"?: string | null,"competencia_id"?: string,"criado_em"?: string,"criado_por"?: string,"id"?: string,"nivel_id"?: string,"observacao"?: string | null,"trimestre"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "avaliacao_competencias_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "avaliacao_competencias_competencia_id_fkey"
      columns: ["competencia_id"]
isOneToOne: false
      referencedRelation: "competencias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "avaliacao_competencias_nivel_id_fkey"
      columns: ["nivel_id"]
isOneToOne: false
      referencedRelation: "niveis_competencia"
      referencedColumns: ["id"]
    }
                  ]
                },"avaliacoes": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number,"aplicada_em": string,"atualizado_em": string,"atualizado_por": string | null,"caminho_arquivo": string,"criado_em": string,"criado_por": string,"descricao": string | null,"disciplina_id": string,"id": string,"nome_arquivo_original": string,"tamanho_bytes": number | null,"tipo_mime": string,"titulo": string,"trimestre": number
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo": number,"aplicada_em"?: string,"atualizado_em"?: string,"atualizado_por"?: string | null,"caminho_arquivo": string,"criado_em"?: string,"criado_por"?: string,"descricao"?: string | null,"disciplina_id": string,"id"?: string,"nome_arquivo_original": string,"tamanho_bytes"?: number | null,"tipo_mime": string,"titulo": string,"trimestre": number
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number,"aplicada_em"?: string,"atualizado_em"?: string,"atualizado_por"?: string | null,"caminho_arquivo"?: string,"criado_em"?: string,"criado_por"?: string,"descricao"?: string | null,"disciplina_id"?: string,"id"?: string,"nome_arquivo_original"?: string,"tamanho_bytes"?: number | null,"tipo_mime"?: string,"titulo"?: string,"trimestre"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "avaliacoes_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "avaliacoes_disciplina_id_fkey"
      columns: ["disciplina_id"]
isOneToOne: false
      referencedRelation: "disciplinas"
      referencedColumns: ["id"]
    }
                  ]
                },"competencias": {
                  Row: {
                    "ano_serie_id": string,"ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"codigo": string | null,"criado_em": string,"criado_por": string,"descricao": string,"disciplina_id": string,"id": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_serie_id": string,"ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"codigo"?: string | null,"criado_em"?: string,"criado_por"?: string,"descricao": string,"disciplina_id": string,"id"?: string,"ordem"?: number
                  }
                  Update: {
                    "ano_serie_id"?: string,"ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"codigo"?: string | null,"criado_em"?: string,"criado_por"?: string,"descricao"?: string,"disciplina_id"?: string,"id"?: string,"ordem"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "competencias_ano_serie_id_fkey"
      columns: ["ano_serie_id"]
isOneToOne: false
      referencedRelation: "anos_series"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competencias_disciplina_id_fkey"
      columns: ["disciplina_id"]
isOneToOne: false
      referencedRelation: "disciplinas"
      referencedColumns: ["id"]
    }
                  ]
                },"deficiencias": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string | null,"descricao": string | null,"id": string,"nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"id"?: string,"nome": string
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"id"?: string,"nome"?: string
                  }
                  Relationships: [
                    
                  ]
                },"disciplinas": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"codigo": string | null,"criado_em": string,"criado_por": string | null,"id": string,"nome": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"codigo"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"nome": string,"ordem"?: number
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"codigo"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"nome"?: string,"ordem"?: number
                  }
                  Relationships: [
                    
                  ]
                },"estudos_caso": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number | null,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string,"data_registro": string,"id": string,"texto": string,"titulo": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo"?: number | null,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"data_registro"?: string,"id"?: string,"texto": string,"titulo"?: string | null
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number | null,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"data_registro"?: string,"id"?: string,"texto"?: string,"titulo"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "estudos_caso_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    }
                  ]
                },"niveis_competencia": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string | null,"descricao": string | null,"id": string,"nome": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"id"?: string,"nome": string,"ordem": number
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"id"?: string,"nome"?: string,"ordem"?: number
                  }
                  Relationships: [
                    
                  ]
                },"paee": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"id"?: string
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "paee_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    }
                  ]
                },"pei": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"id"?: string
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pei_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    }
                  ]
                },"relatorios": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string,"dados_retrato": NonNullable<Json>,"id": string,"observacoes": string | null,"tipo": string,"trimestre": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"dados_retrato"?: NonNullable<Json>,"id"?: string,"observacoes"?: string | null,"tipo": string,"trimestre"?: number | null
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string,"dados_retrato"?: NonNullable<Json>,"id"?: string,"observacoes"?: string | null,"tipo"?: string,"trimestre"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "relatorios_aluno_id_fkey"
      columns: ["aluno_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id"]
    }
                  ]
                },"usuarios_autorizados": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string | null,"email": string,"id": string,"nome_exibicao": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"email": string,"id"?: string,"nome_exibicao": string,"usuario_id": string
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"email"?: string,"id"?: string,"nome_exibicao"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "arquivos_sem_registro":
{ Args: { "p_limite"?: number }; Returns: {
              "caminho": string,"criado_em": string
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
