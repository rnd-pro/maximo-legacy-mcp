# Installation

Connects an AI agent to Maximo for reading data. You need:

- Maximo 7.6, or Maximo Manage in MAS 8 or 9
- a Maximo administrator who can use Automation Scripts, Application Designer, and Security Groups
- Node.js 24 or newer on the computer where the agent runs

The commands below use `npx`. In a copy of the project, run `npm ci --omit=dev` once and use `node bin/maximo-legacy-mcp.js` instead of `npx -y maximo-legacy-mcp`.

## 1. Save the connection settings

Create a file `maximo.env` that only you can read, and keep it out of version control:

```sh
MAXIMO_URL=https://maximo.example.com/maximo
MAXIMO_USER=<user>
MAXIMO_PASSWORD="<password>"
```

Keep the quotes. Without them, a password with `#` is cut.

The right login method depends on who checks passwords:

- Maximo itself: the file above is complete.
- The application server, usually with LDAP: add `MAXIMO_AUTH=basic`.
- An API key: replace the user and password with `MAXIMO_API_KEY`. This is the only method for MAS.

An administrator creates API keys:

- In Maximo 7.6, open the Administration Work Center, and then the API Keys subtab of the Integration tab. Versions 7.6.0.9 and 7.6.1.0 have no `/api` address, so [add it first](https://ibm-maximo-dev.github.io/maximo-restapi-documentation/authentication/apikey).
- In MAS, open Administration, and then API Keys. The address has the form `https://<workspace>.manage.<domain>/maximo`.

If Maximo uses a private certificate, set `NODE_EXTRA_CA_CERTS` to the certificate file. Set it in the environment, because Node.js ignores it in `maximo.env`.

## 2. Install the script

With the command, using a second settings file with an administrator login:

```sh
npx -y maximo-legacy-mcp --settings=admin.env install
```

It creates the script `MCPREAD` through the Maximo REST API. It never replaces a script that is not part of this project. Delete `admin.env` when you are done.

Or by hand:

1. Print the script: `npx -y maximo-legacy-mcp script > mcpread.js`
2. Open the Automation Scripts application and select Create > Script. A launch point is not needed.
3. Enter `MCPREAD` as the script name and `javascript` as the script language.
4. Paste the whole text into Source Code and click Create.
5. Make sure that the script is active.

## 3. Create a user for the agent

Use a separate Maximo user in a separate security group. The script reads data as this user, so limit the data in the group:

- The script works with objects, not with applications. Do not rely on application permissions to hide data. Use the Data Restrictions tab in Security Groups.
- A Qualified restriction filters only the main object of a query. The same records can still be read through a relationship. Step 6 explains how to prevent this.

Put the login of this user into `maximo.env`.

## 4. Limit who can call the script

By default, every Maximo user who can sign in can call any automation script. To allow only the agent's group:

1. In Application Designer, open an application that this group may use, for example `WOTRACK`. Select Add/Modify Signature Options and add the option `MCPREAD`.
2. In Security Groups, open the group and select the application on the Applications tab. Grant access to the new option and save the group.
3. In Automation Scripts, open `MCPREAD` and add two variables on the Variables tab. Both have the type `IN` and the binding type `LITERAL`:
   - `authapp` with the value `WOTRACK`
   - `authsigoption` with the value `MCPREAD`

IBM also describes [how to limit calls of all scripts at once](https://ibm-maximo-dev.github.io/maximo-autoscript-documentation/rest/scripthandler).

## 5. Check the installation

```sh
npx -y maximo-legacy-mcp --settings=maximo.env check
```

The command reads only the list of Maximo objects and the record of the script itself. Every line of the report starts with a result:

- `OK`: works.
- `SKIPPED`: this check needs records that are missing or not allowed. The rest is not affected.
- `FAILED`: does not work, and the line says why. The exit code is 1.

If Connection or Read script fails, the other checks do not run. Reasons for a failed Connection:

- The login is not accepted: check the user, the password, and the login method in step 1.
- The user may not run the script: check step 4.
- Maximo has no such script: check the name, the address, and that the script is active.
- Maximo cannot be reached: the message ends with a network or certificate error code.

Then run the command with a user outside the agent's group. Connection must fail, or step 4 is not complete.

The report has no logins and no business data, but error messages can contain the Maximo address.

## 6. Limit the objects

When the check passes, list the objects that the agent needs at the top of the script in Maximo:

```js
var ALLOWED_OBJECTS = [
  'WORKORDER',
  'ASSET'
];
```

The script then refuses all other objects, also through relationships. Every object needs its own entry: `WOACTIVITY` is not included in `WORKORDER`.

The list limits objects, not records. A listed object can be read in full through relationships, even if a Qualified restriction hides some of its records. If the agent may see only some records of an object, also turn relationships off:

```js
var MAX_DEPTH = 0;
```

Run the check again. Allowed objects must be `OK`. Checks that need an object outside the list are `SKIPPED`.

The other [settings](../autoscript/README.md#read-settings) limit the size of queries.

## 7. Connect the agent

Add the [MCP server](../src/mcp/README.md) to your agent. It uses the same `maximo.env`.

Before real use, ask the agent to read a record that it must not see, both directly and through a relationship of another object. If it finds the record, correct steps 3 and 6.

## Update and remove

- To update, run the `install` command again. It keeps your settings in the script. By hand, replace the source code and set your settings again. Then run the check.
- To remove access, delete the script in Automation Scripts and block the agent's user. If you used an API key, delete it too.
