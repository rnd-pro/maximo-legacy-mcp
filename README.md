# MCP server for IBM Maximo

Lets an AI agent work with data in IBM Maximo 7.6 and Maximo Manage. For example:

> Which equipment has the most unfinished top-priority work?

> How many labor hours did we spend on the cooling water pump this year?

> Set the priority of work order 1007 to 4 and add a note that the paint is ordered.

It has two parts:

- automation scripts that an administrator adds to Maximo
- a local MCP server that connects the agent to the scripts

## Why use it

- The agent finds objects, fields, and relationships itself. There is no need to configure an API for each object.
- One GraphQL-like JSON query reads records together with their related data.
- Reading and changing data are separate scripts. Without the second one, the agent can only read.
- The administrator decides who can call the scripts, which objects the agent can read, and which it can change. Maximo enforces these limits, not the agent.

## Get started

You need Maximo 7.6 or Maximo Manage in MAS 8 or 9, an administrator who can add automation scripts, Node.js 24 or newer, and an agent that supports MCP.

1. [Install the read script](./docs/installation.md) in Maximo and check the connection.
2. [Add the MCP server](./src/mcp/README.md) to your agent.
3. Add the [Maximo skill](./skills/maximo/SKILL.md). It teaches the agent how Maximo data behaves and how to change it safely:

   ```sh
   npx skills add rnd-pro/maximo-legacy-mcp --skill maximo
   ```

4. Ask the agent a question about your Maximo data.
5. If the agent should also change data, [add the write script](./docs/writing.md).

## Documentation

- [Installation](./docs/installation.md): the read script, access limits, login methods, and the check
- [Changing data](./docs/writing.md): the write script and its limits
- [MCP server](./src/mcp/README.md): settings, tools, and security
- [Agent skill](./skills/maximo/SKILL.md): guidance for agents that work with Maximo
- [Automation scripts](./autoscript/README.md): requests, responses, and settings
- [Test bench](./tests/engines/README.md): sample data and tests for development

## License

MIT &copy; [rnd-pro.com](https://rnd-pro.com/)
