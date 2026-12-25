/** Variables that Maximo and its script engines provide to an automation script. */
declare var request: {
  getUserInfo(): any;
};
declare var requestBody: unknown;
declare var Packages: any;
/** Exists only in Nashorn. */
declare var Java: unknown;

/** Shapes shared by the parts of the automation script. */
interface Field {
  name: string;
  type: string;
  maxType: string;
}

interface Column {
  object: string;
  name: string;
  sqlName: string;
  maxType: string;
}

interface Relation {
  name: string;
  selection: Selection;
}

interface Selection {
  path: string;
  where: any;
  order: any;
  fields: Field[];
  relations: Relation[];
  sql: string;
  orderSql: string;
  /** Set after the names were checked against Maximo metadata. */
  ready: boolean;
}
