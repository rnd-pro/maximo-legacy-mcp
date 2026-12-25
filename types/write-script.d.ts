import type { Conditions, ReadErrorCode, ScriptResponse, ServerStatus } from './read-script.js';

/** A list adds records to a relationship. */
export type RecordValue = string | number | boolean | null | RecordValues[];

export type RecordValues = Record<string, RecordValue>;

export interface CreateRequest {
  type: string;
  values: RecordValues;
}

export interface DeleteRequest {
  type: string;
  where: Conditions;
  /** Nothing is changed if another number of records matches. */
  expectedCount: number;
}

export interface UpdateRequest extends DeleteRequest {
  values: RecordValues;
}

export interface ChangeResult extends ScriptResponse {
  /** The unique ID and key attributes of each changed record. */
  records: Record<string, string | number | null>[];
  /** Includes related records. */
  changeCount: number;
}

export interface WriteStatus extends ServerStatus {
  /** Allowed actions by object. */
  writeAccess: Record<string, string[]>;
  maxChanges: number;
}

export type WriteErrorCode = ReadErrorCode | 'COUNT_MISMATCH';
