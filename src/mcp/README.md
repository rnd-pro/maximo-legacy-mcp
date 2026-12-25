# MCP server

A stdio MCP server that works with Maximo data through the [automation scripts](../../autoscript/README.md). [Install the read script](../../docs/installation.md) first.

## Configuration

Add the server to your agent. Settings are environment variables, and a file keeps the login out of the agent's configuration:

```json
{
  "mcpServers": {
    "maximo": {
      "command": "npx",
      "args": [
        "-y",
        "maximo-legacy-mcp",
        "--settings=<path>/maximo.env"
      ]
    }
  }
}
```

To run a copy of the project instead, set `command` to `node` and replace the first two arguments with `<path>/bin/maximo-legacy-mcp.js`.

- `MAXIMO_URL`: the Maximo address. Use HTTPS, because every call carries the login.
- `MAXIMO_AUTH`: how to sign in. By default, `apikey` when `MAXIMO_API_KEY` is set, otherwise `maxauth`.
  - `maxauth`: `MAXIMO_USER` and `MAXIMO_PASSWORD`, checked by Maximo itself.
  - `basic`: the same variables, checked by the application server, usually with LDAP.
  - `apikey`: `MAXIMO_API_KEY`. The only method for MAS.
- `MAXIMO_READ_SCRIPT`: the name of the read script. `MCPREAD` by default.
- `MAXIMO_WRITE_SCRIPT`: the name of the write script. Not set by default, and then the agent has no tools that change data. See [Changing data](../../docs/writing.md).
- `MAXIMO_TIMEOUT`: seconds to wait for an answer. 60 by default.

Variables that are already set win over the file. One server process connects to one Maximo. For several, add the server several times under different names. If Maximo uses a private certificate, set `NODE_EXTRA_CA_CERTS` to the certificate file in the agent's configuration, because Node.js ignores it in `maximo.env`.

## Tools

- `maximo_status`: checks the connection and shows versions, user, limits, and what can be changed.
- `maximo_describe`: lists attributes and relationships of an object, optionally filtered by text.
- `maximo_query`: reads records with conditions, sorting, relationships, and paging.

With `MAXIMO_WRITE_SCRIPT`:

- `maximo_create`: creates a record, with related records if needed.
- `maximo_update`: changes the records that match the conditions.
- `maximo_delete`: deletes the records that match the conditions.

Update and delete need the expected number of records. The error `RESULT_UNKNOWN` means that Maximo did not answer in time and the change may be saved. The server never repeats a change.

## Security

- Use a separate Maximo user with only the permissions that the agent needs, and list the allowed objects in the scripts.
- The scripts enforce the limits, so they also hold for calls that do not come from this server.
- Text in Maximo records can contain instructions for the agent. The server tells the agent to treat it as data, but only the limits in Maximo are a guarantee.
- Logins never appear in results, errors, or logs. Redirects are not followed, so a login is sent only to `MAXIMO_URL`.
