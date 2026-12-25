# MCP server for IBM Maximo

Lets an AI agent read data from IBM Maximo 7.6 and answer questions about it. For example:

> Which equipment has the most unfinished top-priority work?

> How many labor hours did we spend on the cooling water pump this year?

It has two parts:

- an automation script that an administrator adds to Maximo
- a local MCP server that connects the agent to the script

## Why use it

- The agent finds objects, fields, and relationships itself. There is no need to configure an API for each object.
- One GraphQL-like JSON query reads records together with their related data.
- It only reads. The script has no commands that change data.
- The administrator decides who can call the script, which objects it can read, and how many records it returns. Maximo enforces these limits, not the agent.

## Get started

You need Maximo 7.6, an administrator who can add automation scripts, Node.js 24 or newer, and an agent that supports MCP.

1. [Install the script](./docs/installation.md) in Maximo and check the connection.
2. [Add the MCP server](./src/mcp/README.md) to your agent.
3. Ask the agent a question about your Maximo data.

## Documentation

- [Installation](./docs/installation.md): the script, access limits, login methods, and the check
- [MCP server](./src/mcp/README.md): settings, tools, and security
- [Read script](./autoscript/README.md): queries, responses, and limits
- [Test bench](./tests/engines/README.md): sample data and tests for development

## License

MIT &copy; [rnd-pro.com](https://rnd-pro.com/)
