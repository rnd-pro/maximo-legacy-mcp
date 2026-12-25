# Changing data

A second script lets the agent create, update, and delete records. Try it on a test server first. [Install the read script](./installation.md) before this one, because the agent uses it to find records and fields.

## 1. Install the script

```sh
npx -y maximo-legacy-mcp --settings=admin.env install write
```

`admin.env` is the settings file with an administrator login from the installation guide.

Or print it with `script write` and add it by hand with the name `MCPWRITE`, as described for the read script.

## 2. Limit who can call it

Repeat step 4 of the installation guide for `MCPWRITE`, with its own signature option. This way a group can read without being able to change data.

## 3. Allow changes

The script refuses every change until you list objects and actions at its top:

```js
var WRITE_ACCESS = {
  WORKORDER: ['create', 'update'],
  WORKLOG: ['create']
};
```

- The actions are `create`, `update`, and `delete`.
- Related records count too. To add work logs to a work order, `WORKLOG` needs `create`.
- `MAX_CHANGES` limits the records in one request, 20 by default.

## 4. Turn it on

Add the name of the script to `maximo.env`, and run the check. Write script must be `OK` and list your settings. The check changes nothing.

```sh
MAXIMO_WRITE_SCRIPT=MCPWRITE
```

Restart the agent. To turn changes off, remove this line, or empty `WRITE_ACCESS` in Maximo.

## How it protects data

- Update and delete need conditions and the expected number of records. If another number matches, nothing is changed.
- Every request is saved once. If a part of it fails, nothing is saved.
- Maximo checks permissions and business rules as usual, for example required fields and read-only attributes.
- A request is never repeated automatically. If Maximo does not answer, the agent learns that the result is unknown and must read the records first.

Many agents ask before they use a tool that changes data. Keep this question turned on.

The status of work orders and similar records changes through special Maximo functions, which the script does not call. Maximo usually refuses to set such an attribute directly.
