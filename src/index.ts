import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readApiKey } from './dartClient.ts';
import { registerSearchCompany } from './tools/searchCompany.ts';
import { registerListDisclosures } from './tools/listDisclosures.ts';
import { registerGetDisclosure } from './tools/getDisclosure.ts';

readApiKey();

const server = new McpServer({ name: 'dart-mcp', version: '0.1.0' });
registerSearchCompany(server);
registerListDisclosures(server);
registerGetDisclosure(server);

await server.connect(new StdioServerTransport());
