# MCP server

A stdio MCP server that reads Maximo data through the [read script](../../autoscript/README.md). [Install the script](../../docs/installation.md) first.

## Configuration

Add the server to your agent. Settings are environment variables, and a file keeps the login out of the agent's configuration:

```json
{
  "mcpServers": {
    "maximo": {
      "command": "node",
      "args": [
        "--env-file=<path>/maximo.env",
        "<path>/bin/maximo-legacy-mcp.js"
      ]
    }
  }
}
```

- `MAXIMO_URL`: the Maximo address. Use HTTPS, because every call carries the login.
- `MAXIMO_AUTH`: how to sign in. By default, `apikey` when `MAXIMO_API_KEY` is set, otherwise `maxauth`.
  - `maxauth`: `MAXIMO_USER` and `MAXIMO_PASSWORD`, checked by Maximo itself.
  - `basic`: the same variables, checked by the application server, usually with LDAP.
  - `apikey`: `MAXIMO_API_KEY`. The only method for MAS.
- `MAXIMO_READ_SCRIPT`: the name of the installed script. `MCPREAD` by default.
- `MAXIMO_TIMEOUT`: seconds to wait for an answer. 60 by default.

One server process connects to one Maximo. For several, add the server several times under different names. If Maximo uses a private certificate, set `NODE_EXTRA_CA_CERTS` to the certificate file in the agent's configuration, because Node.js ignores it in `maximo.env`.

## Tools

- `maximo_status`: checks the connection and shows versions, user, and limits.
- `maximo_describe`: lists attributes and relationships of an object, optionally filtered by text.
- `maximo_query`: reads records with conditions, sorting, relationships, and paging.

## Security

- Use a separate Maximo user with only the permissions that the agent needs, and list the allowed objects in the script.
- The script enforces the limits and refuses writing, so they also hold for calls that do not come from this server.
- Logins never appear in results, errors, or logs. Redirects are not followed, so a login is sent only to `MAXIMO_URL`.
