# Read script

A Maximo automation script that reads data with a JSON query. It never changes data. `buildReadScript()` in `src/maximo/script-source.js` joins the parts in this folder into the single source text that Maximo needs. The [installation guide](../docs/installation.md) explains how to add it to Maximo.

The parts are ES5 and use no engine-specific code, because the same text runs in Rhino and Nashorn. `npm run types` checks them against ES5.

## Query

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

## Other actions

- `{ "action": "describe", "type": "workorder" }` lists attributes with the types to use in a query, and relationships. Only attributes marked `searchable` work in `$WHERE` and `$ORDER`.
- `{ "action": "status" }` returns the Maximo version, JavaScript engine, server time zone, user, and script settings.

## Response

- `data`: the records. Empty values are `null`. Date and time values are in UTC, and values without a time or without a date use the server time zone.
- `count`: all matching records, regardless of the page.
- `truncated`: relationships that have more records than returned.
- `version`, `responseTime`: script version and time in milliseconds.

A refused or failed query returns `version` and `error` with `code` and `message`. Codes: `INVALID_QUERY`, `NOT_ALLOWED`, `LIMIT_EXCEEDED`, `MAXIMO_ERROR`, `SCRIPT_ERROR`. The shapes are in `types/read-script.d.ts`.

## Settings

Administrators can change the values at the top of the installed script:

- `ALLOWED_OBJECTS`: the only objects that can be read or described, also through relationships. Empty by default, which allows all objects.
- `ALLOW_RAW_WHERE`: accept SQL text in `$WHERE`. Off by default, because SQL text can reach data that the query does not name, including objects outside `ALLOWED_OBJECTS`.
- `DEFAULT_SIZE`, `MAX_SIZE`, `MAX_FROM`: page size and position.
- `MAX_RELATED`, `MAX_RECORDS`, `MAX_DEPTH`: records per relationship, records per response, and nesting depth. Depth 0 turns relationships off.
- `MAX_LIST`: values in one `in` list.

Encrypted and binary attributes are always refused.
