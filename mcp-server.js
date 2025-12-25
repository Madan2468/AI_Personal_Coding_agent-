import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { run } from "@openai/agents";
import { codingDuoAgent } from "./codingDuoAgent.js";
/* =========================
   MCP SERVER
========================= */
const server = new Server({
    name: "coding-duo-mcp",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {},
    },
});
/* =========================
   MCP TOOL HANDLERS
========================= */
// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "coding_duo",
                description: "Personal coding buddy for debugging, testing, ideas",
                inputSchema: {
                    type: "object",
                    properties: {
                        input: { type: "string" },
                    },
                    required: ["input"],
                },
            },
        ],
    };
});
// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    if (name !== "coding_duo") {
        throw new Error(`Unknown tool: ${name}`);
    }
    const userInput = args?.input;
    if (typeof userInput !== "string" || !userInput) {
        throw new Error("Missing input");
    }
    const result = await run(codingDuoAgent, userInput);
    return {
        content: [
            {
                type: "text",
                text: result.finalOutput,
            },
        ],
    };
});
/* =========================
   START SERVER
========================= */
async function start() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
start();
