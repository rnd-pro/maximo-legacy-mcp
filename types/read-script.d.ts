export type FieldType = 'String' | 'Long' | 'Double' | 'Boolean' | 'Date';

export type ConditionValue = string | number | boolean;

export interface Comparison {
  '='?: ConditionValue | null;
  '!='?: ConditionValue | null;
  '<'?: ConditionValue;
  '<='?: ConditionValue;
  '>'?: ConditionValue;
  '>='?: ConditionValue;
  like?: string;
  in?: ConditionValue[];
}

/** All conditions must match. */
export type Conditions = Record<string, ConditionValue | Comparison | null>;

export interface ReadSchema {
  /** A string is raw SQL. The installed script refuses it unless an administrator allows it. */
  $WHERE?: Conditions | string;
  /** Sorts by the listed attributes, in the given order. */
  $ORDER?: Record<string, 'asc' | 'desc'>;
  /** An attribute with its type, or a relationship with a nested schema. */
  [name: string]: FieldType | ReadSchema | Conditions | string | undefined;
}

export interface ReadQuery {
  type: string;
  schema: ReadSchema;
  from?: number;
  /** Zero returns only the count. */
  size?: number;
}

export interface ReadRecord {
  [name: string]: string | number | boolean | null | ReadRecord[];
}

export interface ScriptResponse {
  version: string;
  /** Milliseconds. */
  responseTime: number;
}

export interface ReadResult extends ScriptResponse {
  data: ReadRecord[];
  /** Number of all matching records, regardless of the page. */
  count: number;
  /** Relationships that have more records than returned, such as "asset.children". */
  truncated: string[];
}

export interface AttributeDescription {
  name: string;
  title: string;
  /** The type to use in a query. */
  type: FieldType;
  maxType: string;
  /** Whether the attribute works in "$WHERE" and "$ORDER". */
  searchable: boolean;
  /** Whether a new record needs a value. */
  required: boolean;
}

export interface RelationshipDescription {
  name: string;
  /** The related Maximo object. */
  object: string;
}

export interface ObjectDescription extends ScriptResponse {
  object: string;
  description: string;
  attributes: AttributeDescription[];
  relationships: RelationshipDescription[];
}

export interface ServerStatus extends ScriptResponse {
  maximoVersion: string[];
  engine: 'Rhino' | 'Nashorn';
  javaVersion: string;
  timeZone: string;
  user: string;
}

export interface ScriptStatus extends ServerStatus {
  /** Empty when all objects can be read. */
  allowedObjects: string[];
  allowRawWhere: boolean;
  defaultSize: number;
  maxSize: number;
}

export type ReadErrorCode = 'INVALID_QUERY' | 'NOT_ALLOWED' | 'LIMIT_EXCEEDED' | 'MAXIMO_ERROR' | 'SCRIPT_ERROR';

export interface ScriptFailure extends ScriptResponse {
  error: {
    code: ReadErrorCode;
    message: string;
  };
}
