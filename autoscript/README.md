# Automation scripts

Two Maximo automation scripts that accept JSON requests. The read script never changes data, and the write script works only with what its settings allow. The guides explain how to [install them](../docs/installation.md) and how to [allow changes](../docs/writing.md).

`buildScript()` in `src/maximo/script-source.js` joins the parts into the single source text that Maximo needs. `read/` and `write/` hold what belongs to one script, and `shared/` what both use. The installer finds the settings by the line `// End of settings.`, so keep it.

The parts are ES5 and use no engine-specific code, because the same text runs in Rhino and Nashorn. `npm run types` checks them against ES5.

## Read requests

```json
{
  "type": "workorder",
  "from": 0,
  "size": 20,
  "schema": {
    "$WHERE": {
      "status": "APPR",
      "wopriority": {
        "<=": 2
      }
    },
    "$ORDER": {
      "reportdate": "desc"
    },
    "wonum": "String",
    "reportdate": "Date",
    "asset": {
      "assetnum": "String"
    }
  }
}
```

- `type` is the main object.
- `schema` lists attributes with their types and relationships with nested schemas. Types: `String`, `Long`, `Double`, `Boolean`, `Date`.
- `from` and `size` select the page. Size 0 returns only the count.
- `$WHERE` works at every level. All conditions must match.
- `$ORDER` works at every level. It sorts by the listed attributes, `asc` or `desc`. The unique ID is always added last, so that pages do not overlap.

Conditions:

- A plain value means "equal". `null` means "empty".
- Operators: `=`, `!=`, `<`, `<=`, `>`, `>=`, `like` for text, and `in` with a list. Several operators on one attribute make a range.
- As in SQL, `!=` does not find empty values. Use `{ "!=": null }` to find filled ones.
- Dates are `2026-01-31`, in the server time zone. Times need a zone: `2026-01-31T08:00:00Z` or `+02:00`.

Other actions:

- `{ "action": "describe", "type": "workorder" }` lists attributes with the types to use in a query, and relationships. Only attributes marked `searchable` work in `$WHERE` and `$ORDER`, and `required` ones need a value in every record.
- `{ "action": "status" }` returns the Maximo version, JavaScript engine, server time zone, user, and script settings.

Response:

- `data`: the records. Empty values are `null`. Date and time values are in UTC, and values without a time or without a date use the server time zone.
- `count`: all matching records, regardless of the page.
- `truncated`: relationships that have more records than returned.

## Write requests

```json
{
  "action": "update",
  "type": "workorder",
  "where": {
    "wonum": "1007",
    "status": "APPR"
  },
  "values": {
    "wopriority": 4,
    "worklog": [
      {
        "description": "The paint is ordered"
      }
    ]
  },
  "expectedCount": 1
}
```

- `create` needs `values`, `update` needs `where`, `values`, and `expectedCount`, and `delete` needs `where` and `expectedCount`. There is no default action.
- `where` uses the same conditions as `$WHERE`. If the number of matching records is not `expectedCount`, nothing is changed.
- `values` are set in the given order. `null` clears a value, and a list adds records to a relationship. Existing related records are changed with their own request.
- `{ "action": "status" }` returns the server details and the script settings.

Response:

- `records`: the unique ID and the key attributes of the created, changed, or deleted records.
- `changeCount`: all changed records, including related ones.

Every request is saved once, at the end. After an error, nothing is saved.

## Errors

Every response has `version` and `responseTime`, the script version and the time in milliseconds. A refused or failed request also has `error` with `code` and `message`. Codes: `INVALID_QUERY`, `NOT_ALLOWED`, `LIMIT_EXCEEDED`, `COUNT_MISMATCH`, `MAXIMO_ERROR`, `SCRIPT_ERROR`.

The shapes are in `types/read-script.d.ts` and `types/write-script.d.ts`.

## Read settings

Administrators can change the values at the top of the installed scripts. The read script has:

- `ALLOWED_OBJECTS`: the only objects that can be read or described, also through relationships. Empty by default, which allows all objects.
- `ALLOW_RAW_WHERE`: accept SQL text in `$WHERE`. Off by default, because SQL text can reach data that the query does not name, including objects outside `ALLOWED_OBJECTS`.
- `DEFAULT_SIZE`, `MAX_SIZE`, `MAX_FROM`: page size and position.
- `MAX_RELATED`, `MAX_RECORDS`, `MAX_DEPTH`: records per relationship, records per response, and nesting depth. Depth 0 turns relationships off.
- `MAX_LIST`: values in one `in` list.

## Write settings

- `WRITE_ACCESS`: the objects that can be changed, with their actions `create`, `update`, and `delete`. Empty by default, which refuses every change.
- `MAX_CHANGES`: records that one request can change, including related ones.
- `MAX_LIST`: values in one `in` list.

Both scripts always refuse encrypted and binary attributes.
