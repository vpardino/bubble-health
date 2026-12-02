export type Json = string | number | boolean | null | Json[] | { [key:string]:Json|undefined };
// The mobile client only reads owner-filtered aggregates and calls these two RPCs.
export type Database = {
  public:{
    Tables:{training_records:{
      Row:{owner:string;kind:string;id:string;body:Json;version:number;change_no:number;created_at:string;updated_at:string};
      Insert:never;Update:never;Relationships:[];
    }};
    Views:Record<never,never>;
    Functions:{
      apply_change:{Args:{p_owner:string;p_op:string;p_kind:string;p_id:string;p_expected:number;p_body:Json};Returns:Json};
      delete_my_account:{Args:Record<never,never>;Returns:undefined};
    };
    Enums:Record<never,never>;CompositeTypes:Record<never,never>;
  };
};
